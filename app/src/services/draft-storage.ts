import type {
  AbilityKey,
  CharacterDraft,
  CharacterMedia,
  InactiveSpellBucket,
  InactiveSpellReason,
  InactiveSpellSelection,
  LegacyDraftRecord,
  LineageHistoryEntry,
  SpellSelections,
} from '@/types/character'
import { SESSION_STATES_KEY, SESSION_VIEW_KEY } from '@/services/session-state-storage'
import { draftCandidates, STORAGE_KEY, PREVIOUS_DRAFT_KEYS, readDraftArray, loadLegacyDrafts } from '@/services/draft-records'
import type { ClassSpellSelections } from '@/types/multiclass'
import { EMPTY_CURRENCY } from '@/rules/starting-equipment'
import { inferEnabledSourceIds, normalizeEnabledSourceIds } from '@/rules/source-books'
import { isCustomSourceId } from '@/rules/custom-content'
import { rulesRepository } from '@/rules/repository'
import { EMPTY_MANUAL_EDITS, normalizeManualEdits } from '@/rules/manual-edits'
import { normalizeAbilityDestiny } from '@/rules/abilities'
import { getClassSubclassId, getPrimaryClassId, normalizeMulticlass, rebuildLevelOrder, setClassSubclassId } from '@/rules/multiclass'
import { normalizeSpellSelectionBuckets } from '@/rules/spellcasting'
import { getRulesRepository, isRulesetId } from '@/rules/repositories'

const QUARANTINE_KEY = 'dnd-character-builder:drafts:unsupported:v1'

const SUPPORTED_SCHEMA_VERSIONS = new Set([2, 3, 4, 5, 6, 7, 8, 9, 10])
const MIGRATABLE_SCHEMA_VERSIONS = new Set([2, 3, 4, 5, 6, 7, 8, 9])

interface QuarantinedDraftRecord {
  readonly fingerprint: string
  readonly raw: unknown
  readonly reason: string
  readonly detectedAt: string
}

/** 隔离区写入失败时的暂存条目；saveAll 会回写当前键，避免静默丢失。 */
let pendingRejections: readonly unknown[] = []

function emptySpellSelections(): SpellSelections {
  return {
    cantripIds: [],
    knownSpellIds: [],
    preparedSpellIds: [],
    spellbookSpellIds: [],
    transcribedSpellIds: [],
    spellbookExtraSpellIds: [],
    spellbookReservedSpellIds: [],
  }
}

function normalizeStringIds(value: unknown): readonly string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .filter((item, index, all) => all.indexOf(item) === index)
}

function normalizeSpellSelections(value: unknown): SpellSelections {
  if (!value || typeof value !== 'object') return emptySpellSelections()
  const selections = value as Partial<Record<keyof SpellSelections, unknown>>
  const classSelections = normalizeClassSpellSelections(selections.classSpellSelections)
  return {
    cantripIds: normalizeStringIds(selections.cantripIds),
    knownSpellIds: normalizeStringIds(selections.knownSpellIds),
    preparedSpellIds: normalizeStringIds(selections.preparedSpellIds),
    spellbookSpellIds: normalizeStringIds(selections.spellbookSpellIds),
    transcribedSpellIds: normalizeStringIds(selections.transcribedSpellIds),
    spellbookExtraSpellIds: normalizeStringIds(selections.spellbookExtraSpellIds),
    spellbookReservedSpellIds: normalizeStringIds(selections.spellbookReservedSpellIds),
    ...(classSelections.length > 0 ? { classSpellSelections: classSelections } : {}),
  }
}

/** 按职业归属的法术选择（schema v10）：同职业只保留一条，非法条目不写入。 */
function normalizeClassSpellSelections(value: unknown): readonly ClassSpellSelections[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Partial<ClassSpellSelections>
    if (typeof entry.classId !== 'string' || entry.classId.trim().length === 0 || seen.has(entry.classId)) return []
    seen.add(entry.classId)
    return [{
      classId: entry.classId,
      cantripIds: normalizeStringIds(entry.cantripIds),
      knownSpellIds: normalizeStringIds(entry.knownSpellIds),
      preparedSpellIds: normalizeStringIds(entry.preparedSpellIds),
      spellbookSpellIds: normalizeStringIds(entry.spellbookSpellIds),
    }]
  })
}

const inactiveSpellBuckets = new Set<InactiveSpellBucket>([
  'cantripIds', 'knownSpellIds', 'preparedSpellIds', 'spellbookSpellIds',
  'transcribedSpellIds', 'spellbookExtraSpellIds', 'spellbookReservedSpellIds', 'manualAddedSpells',
])
const inactiveSpellReasons = new Set<InactiveSpellReason>([
  'class-changed', 'level-reduced', 'source-removed', 'user-archived',
])

function normalizeInactiveSpellSelections(value: unknown): readonly InactiveSpellSelection[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const entry = item as Partial<InactiveSpellSelection>
    if (typeof entry.id !== 'string' || entry.id.trim().length === 0) return []
    if (typeof entry.spellId !== 'string' || entry.spellId.trim().length === 0) return []
    if (!inactiveSpellBuckets.has(entry.originalBucket as InactiveSpellBucket)) return []
    if (!inactiveSpellReasons.has(entry.reason as InactiveSpellReason)) return []
    if (typeof entry.invalidatedAt !== 'string' || entry.invalidatedAt.trim().length === 0) return []
    return [{
      id: entry.id,
      spellId: entry.spellId,
      originalBucket: entry.originalBucket as InactiveSpellBucket,
      reason: entry.reason as InactiveSpellReason,
      ...(typeof entry.sourceKey === 'string' && entry.sourceKey.trim().length > 0 ? { sourceKey: entry.sourceKey } : {}),
      invalidatedAt: entry.invalidatedAt,
    }]
  }).filter((item, index, all) => all.findIndex((candidate) => candidate.id === item.id) === index)
}

function isDraft(value: unknown): value is CharacterDraft {
  if (!value || typeof value !== 'object') return false
  const draft = value as Partial<CharacterDraft>
  return draft.schemaVersion === 10 && isRulesetId(draft.ruleset) && typeof draft.id === 'string'
}

function normalizeMedia(value: unknown): CharacterMedia | undefined {
  if (!value || typeof value !== 'object') return undefined
  const media = value as Record<string, unknown>
  const normalizeRef = (candidate: unknown) => {
    if (!candidate || typeof candidate !== 'object') return undefined
    const ref = candidate as Record<string, unknown>
    if (typeof ref.mediaId !== 'string' || ref.mimeType !== 'image/webp') return undefined
    if (!Number.isFinite(ref.width) || !Number.isFinite(ref.height)) return undefined
    const base = { mediaId: ref.mediaId, mimeType: 'image/webp' as const, width: Number(ref.width), height: Number(ref.height) }
    return base
  }
  const avatar = normalizeRef(media.avatar)
  const portraitBase = normalizeRef(media.portrait)
  const portraitSource = media.portrait as Record<string, unknown> | undefined
  const portrait = portraitBase && portraitSource ? {
    ...portraitBase,
    focusX: Math.min(1, Math.max(0, Number(portraitSource.focusX) || 0.5)),
    focusY: Math.min(1, Math.max(0, Number(portraitSource.focusY) || 0.5)),
  } : undefined
  return avatar || portrait ? { avatar, portrait } : undefined
}

/** 保留可选内置来源和暂未安装的自定义扩展引用。 */
function normalizeDraftSourceIds(value: unknown, ruleset: CharacterDraft['ruleset']): readonly string[] {
  const ids = Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  return [...new Set([
    ...normalizeEnabledSourceIds(ids, ruleset),
    ...ids.filter(isCustomSourceId),
  ])]
}

/** 2024 背景属性分配：只保留六项属性中 1／2 的整数值。 */
function normalizeBackgroundAbilityAllocation(value: unknown): Readonly<Partial<Record<AbilityKey, number>>> {
  if (!value || typeof value !== 'object') return {}
  const source = value as Record<string, unknown>
  const allocation: Partial<Record<AbilityKey, number>> = {}
  for (const key of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const) {
    const amount = source[key]
    if (amount === 1 || amount === 2) allocation[key] = amount
  }
  return allocation
}

function normalizeDraft(draft: CharacterDraft): CharacterDraft {
  const multiclass = normalizeMulticlass(draft.multiclass)
  const targetLevel = multiclass
    ? multiclass.classes.reduce((sum, entry) => sum + entry.level, 0)
    : draft.targetLevel
  // 子职兼容字段同样以职业分配为准，但旧版选子职只写顶层 `subclassId`：条目存在后若直接回填，
  // 会把顶层子职清空（刷新即丢子职，施法步骤与时间线一起失效）。这里先把「确实属于起始职业」
  // 的顶层子职认领回条目，再回填；归属校验避免把别的职业的子职串过来。
  let healedMulticlass = multiclass
  let topSubclassId: string | undefined = draft.subclassId
  if (multiclass) {
    const primaryEntry = multiclass.classes.find((entry) => entry.classId === multiclass.primaryClassId)
    const topSubclassBelongsToPrimary = Boolean(topSubclassId)
      && getRulesRepository(draft.ruleset).getSubclass(topSubclassId ?? '')?.classId === multiclass.primaryClassId
    if (!topSubclassBelongsToPrimary) {
      // 顶层子职属于别的职业：按分配为准丢弃，避免回落读侧把它当成起始职业子职。
      topSubclassId = undefined
    }
    const adoptsTopSubclass =
      Boolean(primaryEntry) &&
      !primaryEntry?.subclassId &&
      draft.classId === multiclass.primaryClassId &&
      Boolean(topSubclassId)
    if (adoptsTopSubclass) {
      const adopted = setClassSubclassId({ ...draft, targetLevel, multiclass }, multiclass.primaryClassId, topSubclassId)
      if (adopted.ok) healedMulticlass = adopted.draft.multiclass ?? multiclass
    }
  }
  // 兼容字段归一化：`multiclass` 是职业分配的事实源，`classId`／`subclassId` 必须与**起始职业**一致。
  // 旧版换职业只写 `classId` 不写分配，会留下「高亮是 A、等级卡／时间线是 B」的撕裂卡；
  // 这里在加载时自动修复（与分桶卫生同一思路），否则同一张卡在不同步骤读到不同职业。
  const allocationDraft: CharacterDraft = {
    ...draft,
    subclassId: topSubclassId,
    targetLevel,
    ...(healedMulticlass ? { multiclass: healedMulticlass } : {}),
  }
  const primaryClassId = getPrimaryClassId(allocationDraft)
  const primarySubclassId = primaryClassId ? getClassSubclassId(allocationDraft, primaryClassId) : undefined
  const normalized: CharacterDraft = {
    ...draft,
    classId: primaryClassId,
    subclassId: primarySubclassId,
    targetLevel,
    ...(healedMulticlass ? { multiclass: healedMulticlass } : {}),
    enabledSourceIds: normalizeDraftSourceIds(draft.enabledSourceIds, draft.ruleset),
    backgroundAbilityAllocation: normalizeBackgroundAbilityAllocation(draft.backgroundAbilityAllocation),
    speciesSizeChoice: draft.speciesSizeChoice === 'small' || draft.speciesSizeChoice === 'medium' ? draft.speciesSizeChoice : undefined,
    raceToolChoices: Array.isArray(draft.raceToolChoices) ? draft.raceToolChoices.filter((id): id is string => typeof id === 'string') : undefined,
    abilityDestiny: normalizeAbilityDestiny(draft.abilityDestiny),
    lineageHistory: normalizeLineageHistory(draft.lineageHistory),
    raceAbilityChoices: draft.raceAbilityChoices ?? [],
    raceAbilityBonusOptionId: typeof draft.raceAbilityBonusOptionId === 'string' && draft.raceAbilityBonusOptionId.trim() ? draft.raceAbilityBonusOptionId.trim() : undefined,
    backgroundSkillIds: draft.backgroundSkillIds ?? [],
    backgroundToolIds: draft.backgroundToolIds ?? [],
    languages: draft.languages ?? [],
    proficiencyReplacements: draft.proficiencyReplacements ?? [],
    startingEquipmentSelections: draft.startingEquipmentSelections ?? [],
    inventory: draft.inventory ?? [],
    infusionAssignments: draft.infusionAssignments ?? [],
    currency: draft.currency ?? EMPTY_CURRENCY,
    adventureGold: draft.adventureGold ?? 0,
    equipmentNeedsReview: draft.equipmentNeedsReview ?? false,
    spellSelections: normalizeSpellSelections(draft.spellSelections),
    inactiveSpellSelections: normalizeInactiveSpellSelections(draft.inactiveSpellSelections),
    manualEdits: normalizeManualEdits(draft.manualEdits),
    media: normalizeMedia(draft.media),
  }
  // 分桶卫生（幂等）：单职业草稿回到「顶层数组为准」，并清掉历史遗留／已移除职业的分桶。
  // 旧卡（v10 迁移时给单职业草稿也建了分桶）靠这一步在**加载时自动修复**。
  return { ...normalized, spellSelections: normalizeSpellSelectionBuckets(normalized) }
}

function normalizeLineageHistory(value: unknown): readonly LineageHistoryEntry[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const record = item as Partial<LineageHistoryEntry>
    const origin = record.origin
    if (typeof record.targetRaceId !== 'string' || typeof record.transformedAt !== 'string' || typeof record.level !== 'number' || !origin || typeof origin.raceId !== 'string') return []
    const strings = (ids: unknown): readonly string[] => Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
    const selections = Array.isArray(origin.selections) ? origin.selections.filter((selection) => selection && typeof selection.checkpointId === 'string' && Array.isArray(selection.optionIds) && selection.optionIds.every((id: unknown) => typeof id === 'string')) : []
    return [{ targetRaceId: record.targetRaceId, transformedAt: record.transformedAt, level: record.level, retainedKeys: strings(record.retainedKeys), origin: { ...origin, sourceIds: strings(origin.sourceIds), raceAbilityChoices: Array.isArray(origin.raceAbilityChoices) ? origin.raceAbilityChoices : [], raceSkillChoices: strings(origin.raceSkillChoices), selections, languages: strings(origin.languages), raceToolChoices: origin.raceToolChoices === undefined ? undefined : strings(origin.raceToolChoices) } }]
  })
}

/** 依据旧草稿的单职业字段合成兼职结构（schema v10 迁移用）。 */
function buildMigratedMulticlass(draft: Record<string, unknown>): CharacterDraft['multiclass'] {
  const classId = typeof draft.classId === 'string' && draft.classId.trim().length > 0 ? draft.classId : undefined
  if (!classId) return undefined
  const rawLevel = Number(draft.targetLevel)
  const level = Number.isFinite(rawLevel) ? Math.min(19, Math.max(1, Math.trunc(rawLevel))) : 1
  const subclassId = typeof draft.subclassId === 'string' && draft.subclassId.trim().length > 0 ? draft.subclassId : undefined
  const classes = [{ classId, level, ...(subclassId ? { subclassId } : {}) }]
  return {
    enabled: false,
    primaryClassId: classId,
    classes,
    levelOrder: rebuildLevelOrder(classes),
  }
}

/**
 * 把顶层法术数组复制为按职业归属的存储形态（消费方归 MC-D04）。
 *
 * **只有真正的兼职草稿（职业数 > 1）才建分桶**：单职业仍以顶层数组为准
 * （`rules/spellcasting.ts` 的读取约定）。此前对所有有 `classId` 的旧草稿都建分桶，
 * 导致单职业卡「读分桶、写顶层」，法术加删全部无效。
 */
function buildMigratedClassSpellSelections(
  draft: Record<string, unknown>,
  multiclass: CharacterDraft['multiclass'],
): readonly ClassSpellSelections[] {
  const classId = typeof draft.classId === 'string' && draft.classId.trim().length > 0 ? draft.classId : undefined
  if (!classId) return []
  if (!multiclass || multiclass.classes.length <= 1) return []
  const selections = draft.spellSelections
  if (!selections || typeof selections !== 'object') return []
  const source = selections as Partial<Record<keyof SpellSelections, unknown>>
  if (Array.isArray(source.classSpellSelections) && source.classSpellSelections.length > 0) return []
  return [{
    classId,
    cantripIds: normalizeStringIds(source.cantripIds),
    knownSpellIds: normalizeStringIds(source.knownSpellIds),
    preparedSpellIds: normalizeStringIds(source.preparedSpellIds),
    spellbookSpellIds: normalizeStringIds(source.spellbookSpellIds),
  }]
}

/** v2—v9 统一迁移入口（输出 schema v10）；v2—v7 仅支持 2014，v8 起支持两版。 */
export function migrateDraftToV10(value: unknown): CharacterDraft | undefined {
  if (!value || typeof value !== 'object') return undefined
  const draft = value as Record<string, unknown>
  const oldVersion = Number(draft.schemaVersion)
  if (!MIGRATABLE_SCHEMA_VERSIONS.has(oldVersion) || typeof draft.id !== 'string') return undefined
  if (oldVersion < 8 && draft.ruleset !== '5e-2014') return undefined
  if (oldVersion >= 8 && !isRulesetId(draft.ruleset)) return undefined
  const inventoryItemIds = oldVersion === 2 && Array.isArray(draft.inventoryItemIds)
    ? draft.inventoryItemIds.filter((item): item is string => typeof item === 'string')
    : []
  const equippedItemIds = new Set(oldVersion === 2 && Array.isArray(draft.equippedItemIds)
    ? draft.equippedItemIds.filter((item): item is string => typeof item === 'string')
    : [])
  const quantityById = new Map<string, number>()
  for (const itemId of inventoryItemIds) quantityById.set(itemId, (quantityById.get(itemId) ?? 0) + 1)
  const migratedInventory = oldVersion === 2
    ? [...quantityById].map(([itemId, quantity]) => ({
      id: `legacy:${draft.id}:${itemId}`,
      itemId,
      quantity,
      sourceKind: 'legacy' as const,
      sourceId: draft.id as string,
      equippedQuantity: equippedItemIds.has(itemId) ? 1 : 0,
    }))
    : (draft.inventory as CharacterDraft['inventory'] | undefined) ?? []
  const enabledSourceIds = oldVersion >= 5
    ? normalizeDraftSourceIds(
        draft.enabledSourceIds,
        oldVersion >= 8 && isRulesetId(draft.ruleset) ? draft.ruleset : '5e-2014',
      )
    : inferEnabledSourceIds({
      ...draft,
      inventory: migratedInventory,
    } as unknown as Partial<CharacterDraft>, rulesRepository)
  const { preferences: _preferences, inventoryItemIds: _inventoryItemIds, equippedItemIds: _equippedItemIds, ...rest } = draft
  const multiclass = buildMigratedMulticlass(draft)
  const classSpellSelections = buildMigratedClassSpellSelections(draft, multiclass)
  const spellSelections = (rest.spellSelections && typeof rest.spellSelections === 'object')
    ? { ...(rest.spellSelections as Record<string, unknown>), ...(classSpellSelections.length > 0 ? { classSpellSelections } : {}) }
    : rest.spellSelections
  return normalizeDraft({
    ...rest,
    schemaVersion: 10,
    ...(spellSelections ? { spellSelections } : {}),
    ...(multiclass ? { multiclass } : {}),
    currentStep: draft.currentStep === 'preferences' ? 'sources' : draft.currentStep,
    enabledSourceIds,
    startingEquipmentSelections: oldVersion === 2 ? [] : draft.startingEquipmentSelections,
    inventory: migratedInventory,
    infusionAssignments: oldVersion >= 5 ? draft.infusionAssignments : [],
    currency: oldVersion === 2 ? EMPTY_CURRENCY : draft.currency,
    adventureGold: oldVersion === 2 ? 0 : draft.adventureGold,
    equipmentNeedsReview: oldVersion === 2 ? true : draft.equipmentNeedsReview,
    manualEdits: oldVersion >= 6 ? draft.manualEdits : EMPTY_MANUAL_EDITS,
    media: oldVersion >= 7 ? draft.media : undefined,
    inactiveSpellSelections: oldVersion >= 9 ? draft.inactiveSpellSelections : [],
  } as unknown as CharacterDraft)
}

/** 当前键与导入共用的解析入口：v10 规范化，v2—v9 迁移。 */
export function parseCharacterDraft(value: unknown): CharacterDraft | undefined {
  if (isDraft(value)) return normalizeDraft(value)
  return migrateDraftToV10(value)
}

/** 兼容旧调用名；统一返回当前 v10 草稿。 */
export const migrateDraftToV9 = migrateDraftToV10
export const migrateDraftToV8 = migrateDraftToV10
export const migrateDraftToV7 = migrateDraftToV10
export const migrateDraftToV6 = migrateDraftToV10
export const migrateDraftToV5 = migrateDraftToV10

/** 无法解析条目的中文原因；与 JSON 导入提示保持一致。 */
function draftFailureReason(value: unknown): string {
  if (!value || typeof value !== 'object') return '角色数据不是有效对象。'
  const candidate = value as Record<string, unknown>
  const schemaVersion = Number(candidate.schemaVersion)
  if (!SUPPORTED_SCHEMA_VERSIONS.has(schemaVersion)) return '角色文件版本不受支持。'
  const ruleset = candidate.ruleset
  if (typeof ruleset !== 'string' || ruleset.length === 0) return '角色文件缺少有效的规则版本。'
  if (!isRulesetId(ruleset)) return `不支持的规则版本：${ruleset}。`
  if (schemaVersion < 8 && ruleset === '5e-2024') return '该文件是旧版 2024 草稿格式，暂不支持导入；请保留原文件作为备份。'
  return '角色文件缺少必要字段。'
}

function isQuarantinedRecord(value: unknown): value is QuarantinedDraftRecord {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<QuarantinedDraftRecord>
  return typeof record.fingerprint === 'string'
    && typeof record.reason === 'string'
    && typeof record.detectedAt === 'string'
    && 'raw' in record
}

function fingerprintOf(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

/** 隔离保留无法解析的当前键条目；写入失败时留在内存，由 saveAll 回写当前键。 */
function quarantineRejected(entries: readonly unknown[]): void {
  if (entries.length === 0) return
  try {
    const stored = readDraftArray(QUARANTINE_KEY).filter(isQuarantinedRecord)
    const fingerprints = new Set(stored.map((record) => record.fingerprint))
    const detectedAt = new Date().toISOString()
    const additions = entries.flatMap((raw) => {
      const fingerprint = fingerprintOf(raw)
      if (fingerprints.has(fingerprint)) return []
      fingerprints.add(fingerprint)
      return [{ fingerprint, raw, reason: draftFailureReason(raw), detectedAt }]
    })
    if (additions.length > 0) localStorage.setItem(QUARANTINE_KEY, JSON.stringify([...stored, ...additions]))
    pendingRejections = []
  } catch {
    pendingRejections = entries
  }
}

export const DraftStorageService = {
  loadAll(): readonly CharacterDraft[] {
    const current: CharacterDraft[] = []
    const rejected: unknown[] = []
    for (const entry of readDraftArray(STORAGE_KEY)) {
      const draft = parseCharacterDraft(entry)
      if (draft) current.push(draft)
      else rejected.push(entry)
    }
    quarantineRejected(rejected)
    const seenIds = new Set(current.map((draft) => draft.id))
    // 已保存的 v10 ID 本身就是迁移成功的标记，旧副本不再参与转换。
    for (const entry of draftCandidates(seenIds, PREVIOUS_DRAFT_KEYS)) {
      const draft = migrateDraftToV10(entry)
      if (draft) {
        seenIds.add(draft.id)
        current.push(draft)
      }
    }
    return current
  },
  remove(id: string, drafts: readonly CharacterDraft[]): string[] {
    const removedMedia = new Set<string>()
    const retainedMedia = new Set<string>()
    function collectMedia(record: unknown): void {
      if (!record || typeof record !== 'object') return
      const draft = record as Partial<CharacterDraft>
      const ids = draft.id === id ? removedMedia : retainedMedia
      for (const ref of [draft.media?.avatar, draft.media?.portrait]) {
        if (typeof ref?.mediaId === 'string' && ref.mediaId) ids.add(ref.mediaId)
      }
    }
    // 同时保护尚未自动保存的修改和被新版覆盖的历史引用。
    drafts.forEach(collectMedia)

    // 只过滤目标记录，避免规范化重写其他角色或丢失无法解析的字段。
    const changes: { key: string; before: string; after: string }[] = []
    for (const key of [...PREVIOUS_DRAFT_KEYS, SESSION_STATES_KEY, SESSION_VIEW_KEY, STORAGE_KEY]) {
      const before = localStorage.getItem(key)
      if (before === null) continue
      const data: unknown = JSON.parse(before)
      if (key === SESSION_VIEW_KEY) {
        if (data && typeof data === 'object' && 'selectedDraftId' in data && data.selectedDraftId === id) {
          changes.push({ key, before, after: JSON.stringify({ ...data, selectedDraftId: undefined, activeTab: 'overview' }) })
        }
        continue
      }
      if (!Array.isArray(data)) throw new Error('角色存储格式异常')
      if (key !== SESSION_STATES_KEY) data.forEach(collectMedia)
      const field = key === SESSION_STATES_KEY ? 'draftId' : 'id'
      const remaining = data.filter(item => item?.[field] !== id)
      if (remaining.length !== data.length) changes.push({ key, before, after: JSON.stringify(remaining) })
    }

    // localStorage 不支持跨键事务。先准备全部变更，最后提交当前键。
    const written: typeof changes = []
    try {
      for (const change of changes) {
        localStorage.setItem(change.key, change.after)
        written.push(change)
      }
    } catch (error) {
      for (const change of written.reverse()) localStorage.setItem(change.key, change.before)
      throw error
    }
    pendingRejections = pendingRejections.filter(item => !(item && typeof item === 'object' && 'id' in item && item.id === id))
    return [...removedMedia].filter(key => !retainedMedia.has(key))
  },
  loadLegacy(): readonly LegacyDraftRecord[] {
    return loadLegacyDrafts()
  },
  saveAll(drafts: readonly CharacterDraft[]): void {
    const payload: readonly unknown[] = pendingRejections.length > 0 ? [...drafts, ...pendingRejections] : drafts
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  },
  clear(): void {
    localStorage.removeItem(STORAGE_KEY)
  },
}
