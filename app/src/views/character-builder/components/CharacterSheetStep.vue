<script setup lang="ts">
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { getBackgroundToolNames, getEffectiveSpeciesFeatures } from '@/rules/origins'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import AddItemModal from '@/components/AddItemModal.vue'
import AdjustItemModal from '@/components/AdjustItemModal.vue'
import InventoryEquipmentToggle from '@/components/InventoryEquipmentToggle.vue'
import AddManualSpellModal from '@/views/character-builder/components/AddManualSpellModal.vue'
import AddManualFeatModal from '@/views/character-builder/components/AddManualFeatModal.vue'
import ManualFeatConfigModal from '@/views/character-builder/components/ManualFeatConfigModal.vue'
import EditableStatTile from '@/views/character-builder/components/EditableStatTile.vue'
import { SpellbookTranscriptionModal } from '@/features/spellbook-transcription'
import UiModal from '@/components/ui/UiModal.vue'
import UiNotice from '@/components/ui/UiNotice.vue'
import ExpandableOptionCard from '@/components/ui/ExpandableOptionCard.vue'
import ListShell from '@/components/ui/ListShell.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiTabs from '@/components/ui/UiTabs.vue'
import { CharacterMediaEditor, CharacterMediaImage } from '@/features/character-media'
import { ABILITY_LABELS } from '@/rules/data/feats-2014'
import { decodeAbilityImprovement, formatFeatBonusOption, formatFeatGrantSource, getCheckpointSelectionBounds, getFeatStructuredEffectLabels, manualFeatParentCheckpointId, listFeatGrants } from '@/rules/feats'
import { getRulesRepository } from '@/rules/repositories'
import { INCOMPLETE_CUSTOM_CONTENT, type MissingCustomRule } from '@/rules/custom-content-references'
import { listBundleEntries, type collectCharacterContent } from '@/rules/custom-content-package'
import { useRulesRepository } from '@/hooks/useRulesRepository'
import { getClassEntries, getClassLevel, getPrimaryClassId, getTotalLevel } from '@/rules/multiclass'
import { getClassLevelLabel, getMulticlassProficiencyReport } from '@/rules/multiclass-session'
import { getCantripScalingAtLevel, getClassSpellcastingProfiles } from '@/rules/spellcasting'
import { getEquipmentWarnings } from '@/rules/equipment-state'
import { getFloralPassiveEffects } from '@/rules/floral-passive-effects'
import { getSubclassPassiveEffects } from '@/rules/subclass-effects'
import { isSourceEnabled } from '@/rules/source-books'
import { addAdventureItem, decreaseAdventureItem, increaseAdventureItem, removeAdventureItem, toggleInventoryEquipment } from '@/rules/starting-equipment'
import { getAlwaysPreparedSpellIds, getAvailableSpells, getClassSpellSelections, getEffectiveSelectedSpellIds, getEffectiveSpellbookIds, getFixedSpellbookIds, getEffectiveSpellSlots, getMaximumSpellLevel, getMagicalSecretsSpellIds, getRequiredCantripCount, getRequiredSpellbookCount, getRequiredSpellCount, getSpellCandidates, getSpeciesSpellcastingProfiles, getSpellcastingConfig, groupSpellsByLevel, applyClassSpellSelections } from '@/rules/spellcasting'
import { buildTimeline, buildTimelineForDraft } from '@/rules/timeline'
import { useCharacterSheetEditing } from '@/views/character-builder/hooks/useCharacterSheetEditing'
import type { AbilityKey, CharacterDraft, CharacterManualEdits, CharacterMedia, ChoiceSelection, DerivedCharacter, InventoryEntry, ManualAddedSpell, ManualFeatGrant, SpellSelections } from '@/types/character'
import type { ClassFeature, SpellRule } from '@/types/rules'
import { formatSpellLabel } from '@/utils/format-spell-label'

const props = defineProps<{
  draft: CharacterDraft
  derived: DerivedCharacter
  embedded?: boolean
  preparedFileName?: string
  exportingFormat?: 'pdf' | 'xlsx' | 'zip'
  exportNotice?: { readonly tone: 'warning' | 'error' | 'success'; readonly title: string; readonly message: string }
  missingExportContent?: readonly MissingCustomRule[]
  packageContent?: ReturnType<typeof collectCharacterContent>
}>()
const emit = defineEmits<{
  enterSession: []
  downloadInNewTab: []
  export: []
  exportPackage: [includeContent?: boolean]
  exportPdf: []
  exportXlsx: []
  openWorkshopFromExport: []
  adjustLevel: []
  reedit: []
  transformLineage: []
  changeSpellSelections: [value: SpellSelections]
  changeInventory: [inventory: readonly InventoryEntry[]]
  changeAdventureGold: [adventureGold: number]
  changeManualEdits: [manualEdits: CharacterManualEdits]
  changeSelections: [selections: readonly ChoiceSelection[]]
  changeMedia: [media: CharacterMedia | undefined]
}>()
/** 角色卡解析与名称一律使用草稿版本仓库（B09-02）。 */
const repository = useRulesRepository(() => props.draft.ruleset)
const equipmentWarnings = computed(() => getEquipmentWarnings(props.draft, repository.value))
const subclassToolEntries = computed(() => {
  const report = getMulticlassProficiencyReport(props.draft)
  const entries = new Map<string, { id: string; name: string; source: string }>()
  for (const feature of listCharacterFeatures(props.draft, repository.value)) {
    if (!('subclassId' in feature) || !feature.toolProficiencies?.length || feature.status === 'index-only' || feature.status === 'unavailable'
      || !isSourceEnabled(feature.sourceIds, props.draft.enabledSourceIds, repository.value)) continue
    const subclass = repository.value.getSubclass(feature.subclassId)
    const owner = report.sources.find(item => item.classId === subclass?.classId)
    if (!owner) continue
    for (const toolId of feature.toolProficiencies) {
      const tool = repository.value.getEquipment(toolId) ?? repository.value.getOption(toolId)
      if (!tool || !owner.toolProficiencies.includes(toolId)) continue
      const id = `${feature.id}:${toolId}`
      entries.set(id, { id, name: tool.name, source: `${feature.name}（${owner.className}）` })
    }
  }
  return [...entries.values()]
})
const floralEffects = computed(() => getFloralPassiveEffects(props.draft, props.derived))
const subclassPassiveEffects = computed(() => getSubclassPassiveEffects(props.draft, props.derived))
const floralCheckpointId = 'subclass-feature-tp-fgd-druid-blossom-floral-form'
const selectedFloralOption = computed(() => {
  const checkpoint = buildTimelineForDraft(props.draft).find(item => item.id === floralCheckpointId)
  const selections = props.draft.selections.filter(item => item.checkpointId === floralCheckpointId && !item.invalidatedAt)
  const id = selections[0]?.optionIds[0]
  return selections.length === 1 && selections[0]?.optionIds.length === 1 && id && checkpoint?.optionIds.includes(id)
    ? repository.value.getOption(id) : undefined
})
const showMediaEditor = ref(false)
const showAddFeatModal = ref(false)
const configuringManualFeat = ref<ManualFeatGrant>()
const removingManualFeat = ref<ManualFeatGrant>()
const showMoreActions = ref(false)
const moreButtonRef = ref<HTMLButtonElement>()
const morePanelRef = ref<HTMLElement>()

function toggleMoreActions(): void {
  showMoreActions.value = !showMoreActions.value
}

function closeMoreActions(event: Event): void {
  const target = event.target as Node
  if (morePanelRef.value?.contains(target) || moreButtonRef.value?.contains(target)) return
  showMoreActions.value = false
}

function handleMoreKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && showMoreActions.value) {
    showMoreActions.value = false
    moreButtonRef.value?.focus()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', closeMoreActions)
  document.addEventListener('keydown', handleMoreKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', closeMoreActions)
  document.removeEventListener('keydown', handleMoreKeydown)
})
const editing = useCharacterSheetEditing(
  () => props.draft,
  () => props.derived,
  (manualEdits) => emit('changeManualEdits', manualEdits),
)
const activeTab = ref('overview')
const tabs = [
  { id: 'overview', label: '总览' },
  { id: 'combat', label: '战斗' },
  { id: 'features', label: '能力' },
  { id: 'spells', label: '法术' },
  { id: 'items', label: '物品' },
] as const
function abilityLabel(key: string): string {
  return ABILITY_LABELS[key as AbilityKey] ?? key
}
function skillLabel(skillId: string): string {
  return getRulesRepository(props.draft.ruleset).getOption(skillId)?.name ?? skillId
}
/**
 * 数值来源明细（D26）：逐条返回「来源名 ±数值」，并在有来源说明时附上（如「战士 d10 最大值 + 体质调整值」）。
 * 说明区显示与明细弹窗共用这一份数组（R9），不再单独拼一份字符串。
 *
 * TODO(detail-list-overflow)：生命值来源是**逐级一条**（1 级 + 第 2…N 级 + 加成），20 级角色会产生 20+ 条，
 * 明细弹窗因此很长（用户 2026-10-12 决定本轮不处理）。后续若做分组/折叠，从这里或 `StatNote` 入手；
 * 记录见 docs/需求文档/界面优化-时间线徽章与数值说明截断-更新任务.md §6.5 第 2 条。
 */
function sourceDetails(sources: DerivedCharacter['armorClass']['sources']): string[] {
  return sources.map((source) => {
    const base = `${source.label} ${source.value >= 0 ? '+' : ''}${source.value}`
    return source.detail ? `${base} · ${source.detail}` : base
  })
}
function abilityNote(key: AbilityKey): string {
  const modifier = props.derived.modifiers[key]
  const adjustment = editing.manual.value.abilityAdjustments[key]
  return `调整值 ${modifier >= 0 ? '+' : ''}${modifier}${adjustment ? ` · 人工调整 ${adjustment >= 0 ? '+' : ''}${adjustment}` : ''}`
}
/**
 * 职业展示（MC-E03／MC-E05）：格式统一由 `getClassLevelLabel` 定义，与草稿列表、跑团助手、导出同一实现。
 * 单职业为「战士5」；兼职为「战士3 / 游荡者2（5 级角色）」。
 */
const classLevelLabel = computed(() => getClassLevelLabel(props.draft, repository.value))
const identityLine = computed(() => {
  const draft = props.draft
  const entries = getClassEntries(draft)
  const subclassNames = entries
    .map((entry) => (entry.subclassId ? repository.value.getSubclass(entry.subclassId)?.name : undefined))
    .filter((name): name is string => Boolean(name))
  const names = [
    ...subclassNames,
    draft.raceId ? repository.value.getRace(draft.raceId)?.name : undefined,
    draft.subraceId ? repository.value.getRace(draft.subraceId)?.name : undefined,
    draft.backgroundId ? repository.value.getBackground(draft.backgroundId)?.name : undefined,
    draft.backgroundVariantId ? repository.value.getBackground(draft.backgroundVariantId)?.name : undefined,
  ].filter(Boolean)
  return `${classLevelLabel.value} · ${names.join(' · ')}`.replace(/ · $/, '')
})
const spellcastingConfig = computed(() => getSpellcastingConfig(props.draft))
/**
 * 角色卡展示的施法作用域数据（起始职业）：读取口径与法术步骤、跑团助手一致
 * （有分桶读分桶，单职业读顶层）。原先这里直接读顶层数组，遇到「单职业 + 迁移产生的分桶」
 * 的草稿会与法术步骤显示不同的一份数据，准备/取消准备也写不进读取所用的那一份。
 */
const spellScopeSelections = computed(() => getClassSpellSelections(props.draft, props.draft.classId ?? ''))
const fixedSpellbookIds = computed(() => getFixedSpellbookIds(props.draft, props.draft.classId ?? ''))
const effectiveSpellbookIds = computed(() => getEffectiveSpellbookIds(props.draft, props.draft.classId ?? ''))
const fixedExtraSpellbookCount = computed(() => fixedSpellbookIds.value.filter(id => !spellScopeSelections.value.spellbookSpellIds.includes(id)).length)
const speciesSpellcastingProfiles = computed(() => getSpeciesSpellcastingProfiles(props.draft, props.derived))
const spellSlots = computed(() => getEffectiveSpellSlots(props.draft))
const editableSpellSlots = computed(() => Array.from({ length: 9 }, (_, index) => ({
  level: index + 1,
  count: spellSlots.value.find((slot) => slot.level === index + 1)?.count ?? 0,
})))
const spellSlotsLabel = computed(() => {
  if (!spellSlots.value.length) return ''
  // 兼职可能同时存在通用池与契约池（MC-D02）：两池分别展示，不能只显示第一个。
  const parts = spellSlots.value.map((slot) => slot.pact
    ? `契约：${slot.count} 个 ${slot.level} 环（短休恢复）`
    : `${slot.level}环×${slot.count}`)
  const hasPact = spellSlots.value.some((slot) => slot.pact)
  return hasPact ? `法术位 ${parts.join(' · ')}` : parts.join(' · ')
})
const manualSpellIds = computed(() => new Set(editing.manual.value.addedSpells.map((item) => item.spellId)))
/**
 * 每职业施法属性（MC-D02）：兼职时每个施法职业各自给出法术攻击／DC 与最高环级。
 * 单职业只有一行，与顶部「法术攻击／法术豁免 DC」重复，因此界面只在兼职时展示。
 */
const classSpellcastingProfiles = computed(() => getClassSpellcastingProfiles(props.draft))
const cantripSpells = computed(() => getEffectiveSelectedSpellIds(props.draft)
  .filter((id) => !manualSpellIds.value.has(id))
  .map((id) => repository.value.getSpell(id))
  .filter((spell): spell is SpellRule => Boolean(spell) && spell?.level === 0))

/**
 * 戏法成长标注（MC-E03 接入 MC-D05）：按**角色总等级**给出当前生效的成长值。
 * 未登记成长规则的戏法不显示成长行（决策 D12），也不写「无成长」。
 */
const totalLevel = computed(() => getTotalLevel(props.draft) || props.draft.targetLevel)
const cantripScalingNotes = computed(() => new Map(
  cantripSpells.value.flatMap((spell) => {
    const scaling = getCantripScalingAtLevel(props.draft.ruleset, spell.id, totalLevel.value)
    if (!scaling || scaling.isBase) return []
    const parts = [
      scaling.dice ? `当前 ${scaling.dice}` : '',
      scaling.count !== undefined ? `当前 ${scaling.count} 道` : '',
      scaling.die ? `当前 ${scaling.die}` : '',
      scaling.note ?? '',
    ].filter(Boolean)
    return parts.length > 0 ? [[spell.id, `按角色总等级 ${totalLevel.value} 级：${parts.join('；')}`] as const] : []
  }),
))
const preparedOrKnownSpells = computed(() => {
  return getEffectiveSelectedSpellIds(props.draft)
    .filter((id) => !manualSpellIds.value.has(id))
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell) && (spell?.level ?? 0) > 0)
})
const manualAddedSpells = computed(() => editing.manual.value.addedSpells
  .map((entry) => ({ entry, spell: repository.value.getSpell(entry.spellId) }))
  .filter((item): item is { entry: ManualAddedSpell; spell: SpellRule } => Boolean(item.spell)))
const existingSpellIds = computed(() => [...new Set([
  ...spellScopeSelections.value.cantripIds,
  ...spellScopeSelections.value.knownSpellIds,
  ...spellScopeSelections.value.preparedSpellIds,
  ...effectiveSpellbookIds.value,
  ...getMagicalSecretsSpellIds(props.draft),
  ...getAlwaysPreparedSpellIds(props.draft),
  ...editing.manual.value.addedSpells.map((item) => item.spellId),
])])
const showManualSpellModal = ref(false)
const spellbookSpells = computed(() => {
  if (spellcastingConfig.value?.mode !== 'spellbook') return []
  return effectiveSpellbookIds.value
    .filter((id) => !manualSpellIds.value.has(id))
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell))
})
const requiredCantripCount = computed(() => (spellcastingConfig.value ? getRequiredCantripCount(props.draft, spellcastingConfig.value) : 0))
const requiredSpellCount = computed(() => (spellcastingConfig.value ? getRequiredSpellCount(props.draft, spellcastingConfig.value) : 0))
const requiredSpellbookCount = computed(() => (spellcastingConfig.value ? getRequiredSpellbookCount(props.draft, spellcastingConfig.value) : 0))
const spellbookExtraIds = computed(() => spellScopeSelections.value.spellbookExtraSpellIds ?? [])
/** 升级名额内的法术数：排除抄录与子职额外入书。 */
const normalSpellbookCount = computed(() => spellScopeSelections.value.spellbookSpellIds
  .filter((id) => !spellScopeSelections.value.transcribedSpellIds.includes(id) && !spellbookExtraIds.value.includes(id)).length)
/** 已准备 / 已掌握法术按环级分组（戏法由 cantripSpells 单独展示）。 */
const spellGroups = computed(() => {
  return groupSpellsByLevel(preparedOrKnownSpells.value, props.draft.ruleset)
})
const preparedOrKnownLabel = computed(() => (spellcastingConfig.value?.mode === 'prepared' || spellcastingConfig.value?.mode === 'spellbook' ? '已准备' : '已掌握'))
/** 候选池：prepared 职业可选未准备的法术（1 环起）。 */
const preparedCandidates = computed(() => {
  const config = spellcastingConfig.value
  if (!config) return []
  return getSpellCandidates(props.draft, config).prepared
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell))
})
/** 法师候选准备：法术书中未准备（长休可换入准备）。 */
const wizardPrepareFromBook = computed(() => {
  const config = spellcastingConfig.value
  if (!config) return []
  return getSpellCandidates(props.draft, config).prepareFromBook
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell))
})
/** 法师候选写入：职业池中未写入法术书（升级时可扩充入书，只读展示）。 */
const wizardWriteToBook = computed(() => {
  const config = spellcastingConfig.value
  if (!config) return []
  return getSpellCandidates(props.draft, config).writeToBook
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell))
})
/** U01：法术书相关列表统一按环级升序 + 同环规则表顺序展示；草稿存储顺序不变。 */
const wizardPrepareFromBookGroups = computed(() => groupSpellsByLevel(wizardPrepareFromBook.value, props.draft.ruleset))
const spellbookGroups = computed(() => groupSpellsByLevel(spellbookSpells.value, props.draft.ruleset))
const wizardWriteToBookGroups = computed(() => groupSpellsByLevel(wizardWriteToBook.value, props.draft.ruleset))
/** 候选按环级分组。 */
const preparedCandidateGroups = computed(() => {
  const config = spellcastingConfig.value
  if (!config) return []
  const maximumLevel = getMaximumSpellLevel(config, props.draft.targetLevel)
  return Array.from({ length: maximumLevel }, (_, index) => index + 1)
    .map((level) => ({ level, spells: preparedCandidates.value.filter((spell) => spell.level === level) }))
    .filter((group) => group.spells.length)
})
/** 第三块"全部职业法术"（prepared 模式只读参考）：已学戏法 + 全部可达 1+ 环职业法术。 */
const allPreparedSpells = computed(() => {
  const config = spellcastingConfig.value
  if (!config || config.mode !== 'prepared') return []
  const knownCantrips = spellScopeSelections.value.cantripIds
    .map((id) => repository.value.getSpell(id))
    .filter((spell): spell is SpellRule => Boolean(spell))
  const leveled = getAvailableSpells(props.draft, config).filter((spell) => spell.level > 0)
  return [...knownCantrips, ...leveled]
})
/** 第三块法术按环级分组（戏法组为 0 环，置顶）。 */
const allPreparedSpellGroups = computed(() => {
  const byLevel = new Map<number, SpellRule[]>()
  for (const spell of allPreparedSpells.value) {
    const list = byLevel.get(spell.level) ?? []
    list.push(spell)
    byLevel.set(spell.level, list)
  }
  return [...byLevel.entries()]
    .sort((left, right) => left[0] - right[0])
    .map(([level, spells]) => ({ level, spells }))
})
const hasCandidates = computed(() => preparedCandidates.value.length > 0 || wizardPrepareFromBook.value.length > 0 || wizardWriteToBook.value.length > 0)
const hasSpellContent = computed(() => hasSelectedSpells.value || hasCandidates.value)
/** 仅 prepared / spellbook 模式支持在角色卡切换准备（2014 规则长休可换）。 */
const canTogglePrepared = computed(() => spellcastingConfig.value?.mode === 'prepared' || spellcastingConfig.value?.mode === 'spellbook')
/** 已准备数量是否未达上限（决定候选项是否可准备）。 */
const canPrepareMore = computed(() => spellScopeSelections.value.preparedSpellIds.length < requiredSpellCount.value)
/** 点击切换准备状态：已准备项取消准备；候选项在未满时加入准备。 */
function togglePrepare(id: string): void {
  if (!canTogglePrepared.value) return
  const current = spellScopeSelections.value.preparedSpellIds
  if (!current.includes(id) && spellcastingConfig.value?.mode === 'spellbook' && !effectiveSpellbookIds.value.includes(id)) return
  const next = current.includes(id)
    ? current.filter((spellId) => spellId !== id)
    : canPrepareMore.value
      ? [...current, id]
      : current
  if (next === current) return
  // 写回与读取同一份数据（规则层判定分桶/顶层），避免「界面读分桶、写入落顶层」而看不到效果。
  emit('changeSpellSelections', applyClassSpellSelections(props.draft, props.draft.classId ?? '', {
    ...spellScopeSelections.value,
    preparedSpellIds: next,
  }))
}
/** 抄录法术书（仅 spellbook 模式）：弹层开关与可选预选法术。 */
const showTranscribeModal = ref(false)
const transcribePreselectId = ref<string>()
function openTranscribe(spellId?: string): void {
  if (spellId && effectiveSpellbookIds.value.includes(spellId)) return
  transcribePreselectId.value = spellId
  showTranscribeModal.value = true
}
/** 法术是否通过抄录获得（展示"抄录"徽标与来源）。 */
function isTranscribedSpell(id: string): boolean {
  return spellScopeSelections.value.transcribedSpellIds.includes(id)
}
const hasSelectedSpells = computed(() => cantripSpells.value.length > 0 || preparedOrKnownSpells.value.length > 0 || spellbookSpells.value.length > 0 || magicalSecretsSpells.value.length > 0)

/** 魔法奥秘法术（来自时间线检查点选择，不计入已知法术上限）。 */
const magicalSecretsSpells = computed(() => getMagicalSecretsSpellIds(props.draft)
  .filter((id) => !manualSpellIds.value.has(id))
  .map((id) => repository.value.getSpell(id))
  .filter((spell): spell is SpellRule => Boolean(spell)))

function manualSpellDestinationLabel(entry: ManualAddedSpell): string {
  const labels = {
    known: '已掌握',
    'pact-known': '契约已掌握',
    'prepared-list': '额外准备列表',
    spellbook: '法术书',
    granted: '人工获得',
  } as const
  return `${labels[entry.destination]}${entry.prepared ? ' · 已准备' : ''}`
}

function isAlsoNormallyAcquired(spellId: string): boolean {
  return spellScopeSelections.value.cantripIds.includes(spellId)
    || spellScopeSelections.value.knownSpellIds.includes(spellId)
    || spellScopeSelections.value.preparedSpellIds.includes(spellId)
    || effectiveSpellbookIds.value.includes(spellId)
    || getMagicalSecretsSpellIds(props.draft).includes(spellId)
    || getAlwaysPreparedSpellIds(props.draft).includes(spellId)
}

/** 已选选择类选项的详情条目（超魔、战技与其余子职选项、法术精通/招牌法术等）：供能力页签"已选选项详情"区块展示。 */
const selectedOptionEntries = computed(() => {
  const draft = props.draft
  if (!draft.classId) return []
  // TODO(multiclass-timeline-scope): 本处、`featureChoiceLabel()` 与 `featAndAsiEntries()` 仍按
  // 「单职业 + 总等级」展开时间线（需求 §7.3），兼职时职业级检查点会按总等级判定，待单独批次复核。
  const timeline = buildTimeline(draft.classId, draft.targetLevel, { subraceId: draft.subraceId, subclassId: draft.subclassId, enabledSourceIds: draft.enabledSourceIds, selections: draft.selections, manualFeatGrants: draft.manualEdits?.addedFeats ?? [], ruleset: draft.ruleset, raceId: draft.raceId, backgroundId: draft.backgroundId })
  const choiceCheckpointIds = [
    ...(classInfo.value?.features ?? []).flatMap((feature) => feature.checkpointIds ?? []),
    ...(subclassInfo.value?.features ?? [])
      .filter((feature) => feature.requiresChoice)
      .map((feature) => `subclass-feature-${feature.id}`),
  ]
  const entries: {
    id: string
    name: string
    caption: string
    detail?: string
    expandedLabel: string
  }[] = []
  for (const checkpointId of choiceCheckpointIds) {
    if (checkpointId === floralCheckpointId) continue
    if (!timeline.some((item) => item.id === checkpointId)) continue
    const selection = draft.selections.find((item) => item.checkpointId === checkpointId && !item.invalidatedAt)
    const repository = getRulesRepository(draft.ruleset)
    for (const optionId of selection?.optionIds ?? []) {
      const spell = repository.getSpell(optionId)
      if (spell) {
        entries.push({ id: optionId, name: spell.name, caption: formatSpellLabel(spell), detail: spell.description, expandedLabel: '法术效果' })
        continue
      }
      const option = repository.getOption(optionId)
      if (option) {
        entries.push({
          id: optionId,
          name: option.name,
          caption: option.englishName ?? '',
          detail: option.description,
          expandedLabel: optionId.startsWith('metamagic-') ? '超魔效果' : '选项详情',
        })
        continue
      }
      // 武器精通等选择保存的是装备 ID：显示武器名与精通词条。
      const equipment = repository.getEquipment(optionId)
      if (equipment) {
        const mastery = equipment.masteryId ? repository.getWeaponMastery(equipment.masteryId) : undefined
        entries.push({
          id: optionId,
          name: equipment.name,
          caption: mastery?.name ?? equipment.englishName,
          detail: mastery ? `${mastery.name}（${mastery.englishName}）：${mastery.summary}` : equipment.description,
          expandedLabel: '物品详情',
        })
      }
    }
  }
  return entries
})

/** 选择类特性的完成度徽标：关联检查点已完成显示"已选择 N 项"，否则"需选择 N/M"。 */
function featureChoiceLabel(feature: ClassFeature): string {
  const checkpointIds = feature.checkpointIds ?? []
  if (checkpointIds.length === 0) return '需选择'
  const draft = props.draft
  if (!draft.classId) return '需选择'
  const timeline = buildTimeline(draft.classId, draft.targetLevel, { subraceId: draft.subraceId, subclassId: draft.subclassId, enabledSourceIds: draft.enabledSourceIds, selections: draft.selections, manualFeatGrants: draft.manualEdits?.addedFeats ?? [], ruleset: draft.ruleset, raceId: draft.raceId, backgroundId: draft.backgroundId })
  const unlocked = checkpointIds
    .map((checkpointId) => timeline.find((item) => item.id === checkpointId))
    .filter((checkpoint): checkpoint is NonNullable<typeof checkpoint> => Boolean(checkpoint))
  const total = unlocked.reduce((sum, checkpoint) => sum + getCheckpointSelectionBounds(draft, checkpoint).min, 0)
  const done = unlocked.reduce((sum, checkpoint) => sum
    + (draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)?.optionIds.length ?? 0), 0)
  return total === 0 ? '需选择' : done >= total ? `已选择 ${total} 项` : `需选择 ${done}/${total}`
}
function isPreparedSpell(id: string): boolean {
  return spellScopeSelections.value.preparedSpellIds.includes(id)
}
/** 物品页签：已装备（equippedQuantity > 0）与全部物品栏条目。 */
const equippedEntries = computed(() => props.draft.inventory.filter((entry) => entry.equippedQuantity > 0))
function toggleEquipment(entryId: string): void {
  emit('changeInventory', toggleInventoryEquipment(props.draft.inventory, entryId, repository.value))
}
function equipmentName(itemId: string): string {
  return repository.value.getEquipment(itemId)?.name ?? itemId
}
function equipmentSummary(itemId: string): string {
  const equipment = repository.value.getEquipment(itemId)
  return equipment?.damageDice ? `${equipment.damageDice} ${equipment.damageType}伤害` : ''
}
/** 添加物品弹窗开关。 */
const showAddItemModal = ref(false)
function handleAddItem(payload: { itemId: string; quantity: number; equip: boolean }): void {
  // 防御：非可装备物品（如自定义物品）不允许装备。
  const equip = payload.equip && Boolean(repository.value.getEquipment(payload.itemId)?.equippable)
  const inventory = addAdventureItem(props.draft.inventory, props.draft.id, {
    itemId: payload.itemId,
    quantity: payload.quantity,
    equip,
  })
  emit('changeInventory', inventory)
  showAddItemModal.value = false
}
/** 数量调整弹窗：目标条目与开关。 */
const showAdjustItemModal = ref(false)
const adjustEntryId = ref('')
const adjustEntry = computed(() => props.draft.inventory.find((entry) => entry.id === adjustEntryId.value))
function openAdjustItem(entry: InventoryEntry): void {
  adjustEntryId.value = entry.id
  showAdjustItemModal.value = true
}
function handleAdjustItem(payload: { action: 'decrease' | 'increase' | 'remove'; count: number }): void {
  const entry = adjustEntry.value
  if (!entry) return
  let inventory = props.draft.inventory
  if (payload.action === 'remove') {
    inventory = removeAdventureItem(inventory, entry.id)
  } else if (payload.action === 'decrease') {
    inventory = decreaseAdventureItem(inventory, entry.id, payload.count)
  } else {
    inventory = increaseAdventureItem(inventory, entry.id, payload.count)
  }
  emit('changeInventory', inventory)
  showAdjustItemModal.value = false
}
/** 非冒险物品的来源徽标文案（不提供数量调整）。 */
function inventorySourceLabel(entry: InventoryEntry): string {
  return entry.sourceKind === 'class' || entry.sourceKind === 'background' ? '起始装备' : '旧草稿'
}
/** 已持有物品的来源是否已全部关闭：保留物品与派生，仅提示（B07-05）。 */
function isFromClosedSource(itemId: string): boolean {
  const equipment = repository.value.getEquipment(itemId)
  if (!equipment) return false
  return !isSourceEnabled(equipment.sourceIds, props.draft.enabledSourceIds, repository.value)
}
/** 金币调整：操作冒险净增金币（adventureGold），持有总额 = currency.gp + adventureGold。 */
const currencyInput = ref('')
const currencyError = ref('')
function applyCurrency(mode: 'add' | 'set' | 'decrease'): void {
  const raw = currencyInput.value.trim()
  if (!/^-?\d+$/.test(raw)) {
    currencyError.value = '请输入整数金币数'
    return
  }
  const value = Number(raw)
  const startingGold = props.draft.currency.gp
  // decrease 对输入值取绝对值作为扣减量（手机端无需输入负号）；输入 0 不产生变化。
  const nextGold = mode === 'add'
    ? props.draft.adventureGold + value
    : mode === 'set'
      ? value - startingGold
      : props.draft.adventureGold - Math.abs(value)
  if (startingGold + nextGold < 0) {
    currencyError.value = '金币不能为负'
    return
  }
  emit('changeAdventureGold', nextGold)
  currencyInput.value = ''
  currencyError.value = ''
}
const classInfo = computed(() => {
  const classId = props.draft.classId
  if (!classId) return undefined
  const classRule = getRulesRepository(props.draft.ruleset).getClass(classId)
  if (!classRule) return undefined
  // 角色卡只展示**该职业自己的等级**已解锁的特性（更高等级的特性不显示）。
  const classLevel = getClassLevel(props.draft, classId) || props.draft.targetLevel
  const features = listCharacterFeatures(props.draft).filter((f): f is ClassFeature => 'classId' in f && f.classId === classRule.id)
    .filter((feature) => feature.level <= classLevel)
  return { classRule, features }
})

/** 多职业时的逐职业信息（MC-E03）：每个职业各自显示等级、子职与已解锁特性。 */
const classInfos = computed(() => {
  const repository = getRulesRepository(props.draft.ruleset)
  return getClassEntries(props.draft).flatMap((entry) => {
    const classRule = repository.getClass(entry.classId)
    if (!classRule) return []
    const subclass = entry.subclassId ? repository.getSubclass(entry.subclassId) : undefined
    return [{
      classId: entry.classId,
      classLevel: entry.level,
      classRule,
      subclass,
      isPrimary: entry.classId === getPrimaryClassId(props.draft),
      features: listCharacterFeatures(props.draft).filter((f): f is ClassFeature => 'classId' in f && f.classId === classRule.id).filter((feature) => feature.level <= entry.level),
      subclassFeatures: (subclass?.features ?? []).filter((feature) => feature.level <= entry.level),
    }]
  })
})
/**
 * 专长与属性提升条目（H3）：生效专长与规则层 `listFeatGrants` 同源，
 * 使背景固定授予／候选列表／任选池三类起源专长、以及物种与职业授予的专长
 * 都出现在角色卡上并可读完整效果；属性提升仍来自草稿选择（`asi-*` 与 `feat-bonus-*`）。
 */
const featAndAsiEntries = computed(() => {
  const draft = props.draft
  const repository = getRulesRepository(draft.ruleset)
  const timeline = draft.classId
    ? buildTimeline(draft.classId, draft.targetLevel, { subraceId: draft.subraceId, subclassId: draft.subclassId, enabledSourceIds: draft.enabledSourceIds, selections: draft.selections, manualFeatGrants: draft.manualEdits?.addedFeats ?? [], ruleset: draft.ruleset, raceId: draft.raceId, backgroundId: draft.backgroundId })
    : []
  const entries: {
    id: string
    level: number
    label: string
    summary?: string
    detail?: string
    sourceLabel?: string
    sourceKind?: 'system' | 'manual'
    instanceId?: string
    incomplete?: boolean
    structuredLabels?: readonly string[]
  }[] = []
  const seen = new Set<string>()
  // 1) 生效专长：背景／物种／职业／子职授予 + 时间线选择。
  for (const grant of listFeatGrants(draft, repository)) {
    const feat = repository.getFeat(grant.featId)
    const seenKey = feat?.repeatable ? grant.instanceId : grant.featId
    if (!feat || seen.has(seenKey)) continue
    seen.add(seenKey)
    const checkpoint = grant.checkpointId ? timeline.find((item) => item.id === grant.checkpointId) : undefined
    const childCheckpoints = grant.sourceKind === 'manual'
      ? timeline.filter((item) => item.parentCheckpointId === manualFeatParentCheckpointId(grant.instanceId))
      : []
    const incomplete = childCheckpoints.some((item) => {
      const count = draft.selections.find((selection) => selection.checkpointId === item.id && !selection.invalidatedAt)?.optionIds.length ?? 0
      const bounds = getCheckpointSelectionBounds(draft, item)
      return count < bounds.min || count > bounds.max
    })
    entries.push({
      id: grant.sourceKind === 'manual' ? grant.instanceId : feat.id,
      level: grant.sourceKind === 'background' || grant.sourceKind === 'species' ? 1 : checkpoint?.level ?? 1,
      label: `${feat.name} · ${feat.englishName}`,
      summary: feat.description,
      detail: feat.detail,
      sourceLabel: formatFeatGrantSource(grant, repository),
      sourceKind: grant.sourceKind === 'manual' ? 'manual' : 'system',
      instanceId: grant.sourceKind === 'manual' ? grant.instanceId : undefined,
      incomplete,
      structuredLabels: getFeatStructuredEffectLabels(feat),
    })
  }
  // 2) 属性提升与专长自带属性提升子选项（仍来自草稿选择）。
  for (const selection of draft.selections) {
    if (selection.invalidatedAt) continue
    const checkpoint = timeline.find((item) => item.id === selection.checkpointId)
    for (const optionId of selection.optionIds) {
      const bonusLabel = formatFeatBonusOption(repository, optionId)
      if (bonusLabel) {
        // 专长自带属性提升子选项（feat-child 检查点）：显示“专长名 · 智力 +1”（B09-09）。
        const parentName = checkpoint?.parentOptionId
          ? repository.getFeat(checkpoint.parentOptionId)?.name
          : undefined
        entries.push({
          id: optionId,
          level: checkpoint?.level ?? 1,
          label: parentName ? `${parentName} · ${bonusLabel}` : bonusLabel,
          detail: repository.getOption(optionId)?.description,
        })
      } else if (optionId.startsWith('asi-')) {
        const improvement = decodeAbilityImprovement(optionId)
        if (!improvement) continue
        const text = improvement.mode === 'single'
          ? `属性提升（${ABILITY_LABELS[improvement.abilities[0]]}+2）`
          : `属性提升（${improvement.abilities.map((ability) => `${ABILITY_LABELS[ability]}+1`).join('、')}）`
        entries.push({ id: optionId, level: checkpoint?.level ?? 1, label: text })
      }
    }
  }
  return entries.sort((left, right) => left.level - right.level)
})

function newManualFeatInstanceId(): string {
  return `manual-feat-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`}`
}
function addManualFeat(featId: string): void {
  const feat = repository.value.getFeat(featId)
  if (!feat) return
  const current = editing.manual.value
  if (!feat.repeatable && listFeatGrants(props.draft, repository.value).some((grant) => grant.featId === featId)) return
  const grant: ManualFeatGrant = { instanceId: newManualFeatInstanceId(), featId, addedAt: new Date().toISOString() }
  emit('changeManualEdits', { ...current, addedFeats: [...current.addedFeats, grant] })
  showAddFeatModal.value = false
  if (feat.choices?.length) configuringManualFeat.value = grant
}
function configureManualFeat(instanceId: string | undefined): void {
  configuringManualFeat.value = props.draft.manualEdits?.addedFeats.find((grant) => grant.instanceId === instanceId)
}
function openRemoveManualFeat(instanceId: string | undefined): void {
  removingManualFeat.value = props.draft.manualEdits?.addedFeats.find((grant) => grant.instanceId === instanceId)
}
function saveManualFeatSelection(checkpointId: string, optionIds: readonly string[]): void {
  const next: ChoiceSelection = { checkpointId, optionIds, confirmedAt: new Date().toISOString() }
  emit('changeSelections', [...props.draft.selections.filter((selection) => selection.checkpointId !== checkpointId), next])
}
function confirmRemoveManualFeat(): void {
  const grant = removingManualFeat.value
  if (!grant) return
  const parentId = manualFeatParentCheckpointId(grant.instanceId)
  emit('changeManualEdits', { ...editing.manual.value, addedFeats: editing.manual.value.addedFeats.filter((item) => item.instanceId !== grant.instanceId) })
  emit('changeSelections', props.draft.selections.filter((selection) => !selection.checkpointId.startsWith(`feat-child:${parentId}:`)))
  if (configuringManualFeat.value?.instanceId === grant.instanceId) configuringManualFeat.value = undefined
  removingManualFeat.value = undefined
}
function removalEffectText(): string {
  const feat = removingManualFeat.value ? repository.value.getFeat(removingManualFeat.value.featId) : undefined
  return feat ? getFeatStructuredEffectLabels(feat).join('、') || '仅展示说明' : '仅展示说明'
}
function resetManualEdits(): void {
  emit('changeSelections', props.draft.selections.filter((selection) => !selection.checkpointId.startsWith('feat-child:manual-feat-')))
  editing.resetAll()
}
const subclassInfo = computed(() => {
  const subclassId = props.draft.subclassId
  if (!subclassId) return undefined
  const subclass = getRulesRepository(props.draft.ruleset).getSubclass(subclassId)
  if (!subclass) return undefined
  // 角色卡只展示当前等级已解锁的特性（更高等级的特性不显示）。
  const features = subclass.features
    .filter((feature) => feature.level <= props.draft.targetLevel)
  return { subclass, features }
})
/** 基础种族特性（按等级过滤；子种族特性单独分组展示）。 */
const raceInfo = computed(() => {
  const raceId = props.draft.raceId
  if (!raceId) return undefined
  const race = repository.value.getRace(raceId)
  if (!race) return undefined
  const features = getEffectiveSpeciesFeatures(props.draft, repository.value, raceId, props.derived)
  return { race, features }
})
/** 子种族特性（仅子种族自身条目，父项特性不重复展示）。 */
const subraceInfo = computed(() => {
  const subraceId = props.draft.subraceId
  if (!subraceId || subraceId === props.draft.raceId) return undefined
  const race = repository.value.getRace(subraceId)
  if (!race) return undefined
  const features = getEffectiveSpeciesFeatures(props.draft, repository.value, subraceId, props.derived)
  return { race, features }
})
/** 背景特性（变体背景沿用父背景特性条目）。 */
const backgroundInfo = computed(() => {
  const backgroundId = props.draft.backgroundId ?? props.draft.backgroundVariantId
  if (!backgroundId) return undefined
  const background = repository.value.getBackground(backgroundId)
  if (!background) return undefined
  const ownerId = background.parentBackgroundId ?? backgroundId
  const features = getRulesRepository(props.draft.ruleset).getBackgroundFeatures(ownerId)
  return { background, features, tools: getBackgroundToolNames(props.draft, repository.value) }
})
/**
 * 存在失效选择或未完成的时间线检查点时，角色卡标记为"待补全"。
 *
 * 兼职口径（需求 §5，决策 D32）：用 `buildTimelineForDraft` 与「重新编辑」「最终校验」同源，
 * 否则缺口只来自非起始职业时（例如战士4/游荡者1 缺游荡者技能）徽标会漏报。
 */
const needsReview = computed(() => {
  const draft = props.draft
  const hasInvalidated = draft.selections.some((item) => Boolean(item.invalidatedAt))
  if (!draft.classId) return hasInvalidated
  const timeline = buildTimelineForDraft(props.draft)
  const incomplete = timeline.some((checkpoint) => {
    const selection = draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)
    return (selection?.optionIds.length ?? 0) < checkpoint.minSelections
  })
  return hasInvalidated || incomplete
})
/** 导出：菜单弹层；PDF/XLSX 走模板填充下载（hook 处理）。 */
const showExportMenu = ref(false)
const pendingExport = ref<'pdf' | 'xlsx'>()
const includePackageContent = ref(false)
const packageEntries = computed(() => props.packageContent ? listBundleEntries(props.packageContent.bundle) : [])
function closeExportMenu(): void {
  showExportMenu.value = false
  pendingExport.value = undefined
  includePackageContent.value = false
}
function openMissingContentWorkshop(): void {
  closeExportMenu()
  emit('openWorkshopFromExport')
}
function handleExportJson(): void {
  if (!props.embedded) closeExportMenu()
  emit('export')
}
function handleExportPackage(): void {
  if (includePackageContent.value) emit('exportPackage', true)
  else emit('exportPackage')
}
function handleDocumentExport(format: 'pdf' | 'xlsx', confirmed = false): void {
  if (props.missingExportContent?.length && !confirmed) {
    pendingExport.value = format
    return
  }
  pendingExport.value = undefined
  if (format === 'pdf') emit('exportPdf')
  else emit('exportXlsx')
}
</script>

<template>
  <section class="character-sheet">
    <UiNotice v-if="draft.ruleset === '5e-2024'" tone="info" title="2024 支持">
      2024 车卡、跑团资源结算与导出已可用；魔法物品为自由添加、仅索引条目不可加入；兼职（多职业）已支持，生物／召唤数据不在本轮。
    </UiNotice>
    <header :class="{ 'character-sheet__header--media': draft.media?.avatar || draft.media?.portrait }">
      <div class="character-sheet__header-content" :class="{ 'character-sheet__header-content--portrait': draft.media?.portrait }">
        <CharacterMediaImage v-if="draft.media?.avatar" class="character-sheet__avatar" :media-id="draft.media.avatar.mediaId" :alt="`${draft.name || '角色'}头像`" />
        <div>
          <span>规则预览 · {{ draft.ruleset }}</span>
          <h2>{{ draft.name || '未命名角色' }}</h2>
          <p>{{ identityLine }}</p>
          <div v-if="draft.classId" class="character-sheet__header-actions">
            <UiBadge v-if="needsReview" tone="warning">待补全</UiBadge>
            <button type="button" class="character-sheet__level-button" @click="$emit('adjustLevel')">调整等级</button>
            <button type="button" class="character-sheet__level-button" @click="editing.editMode.value = !editing.editMode.value">{{ editing.editMode.value ? '完成编辑' : '编辑角色卡' }}</button>
            <template v-if="editing.editMode.value">
              <button
                ref="moreButtonRef"
                type="button"
                class="character-sheet__level-button"
                :aria-expanded="showMoreActions"
                aria-controls="character-sheet-more-actions"
                @click="toggleMoreActions"
              >更多{{ showMoreActions ? ' ▴' : ' ▾' }}</button>
              <div v-if="showMoreActions" id="character-sheet-more-actions" ref="morePanelRef" class="character-sheet__more-panel">
                <button type="button" class="character-sheet__more-action" @click="showMediaEditor = true; showMoreActions = false">编辑角色形象</button>
                <button v-if="draft.ruleset === '5e-2014'" type="button" class="character-sheet__more-action" @click="$emit('transformLineage'); showMoreActions = false">血统转化</button>
                <button v-if="editing.hasEdits.value" type="button" class="character-sheet__more-action character-sheet__more-action--danger" @click="editing.showResetConfirm.value = true; showMoreActions = false">恢复系统默认</button>
              </div>
            </template>
          </div>
        </div>
      </div>
      <CharacterMediaImage v-if="draft.media?.portrait" class="character-sheet__portrait" :media-id="draft.media.portrait.mediaId" decorative :focus-x="draft.media.portrait.focusX" :focus-y="draft.media.portrait.focusY" />
    </header>
    <UiTabs v-model="activeTab" :items="tabs" />
    <UiNotice v-for="issue in equipmentWarnings" :key="issue.id" tone="warning" title="装备提示">
      {{ issue.message }} {{ issue.resolution }}
    </UiNotice>
    <div v-if="activeTab === 'overview'" class="character-sheet__stats">
      <EditableStatTile label="护甲等级" :value="derived.armorClass.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.armorClass.sources)" @commit="editing.commitDerived('armorClass', $event)" />
      <EditableStatTile label="最大生命值" :value="derived.hitPoints.value" :minimum="1" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.hitPoints.sources)" @commit="editing.commitDerived('hitPoints', $event)" />
      <EditableStatTile label="先攻" :value="derived.initiative.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.initiative.sources)" @commit="editing.commitDerived('initiative', $event)" />
      <EditableStatTile label="速度" :value="derived.speed.value" :minimum="0" suffix="尺" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.speed.sources)" @commit="editing.commitDerived('speed', $event)" />
      <EditableStatTile label="熟练加值" :value="derived.proficiencyBonus.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.proficiencyBonus.sources)" @commit="editing.commitProficiency" />
      <EditableStatTile v-for="(value, key) in derived.abilities" :key="key" :label="abilityLabel(String(key))" :value="value" :minimum="1" :edit-mode="editing.editMode.value" :details="[abilityNote(key)]" @commit="editing.commitAbility(key, $event)" />
    </div>
    <div v-else-if="activeTab === 'combat'" class="character-sheet__panel">
      <h3>主要武器</h3>
      <div class="character-sheet__combat-stats">
        <EditableStatTile label="武器命中加值" :value="derived.attackBonus.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.attackBonus.sources)" @commit="editing.commitDerived('attackBonus', $event)" />
        <EditableStatTile label="武器伤害加值" :value="derived.attackDamageBonus.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.attackDamageBonus.sources)" @commit="editing.commitDerived('attackDamageBonus', $event)" />
      </div>
      <h3>使用灵巧武器</h3>
      <div class="character-sheet__combat-stats">
        <EditableStatTile label="武器命中加值" :value="derived.dexterityAttackBonus.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.dexterityAttackBonus.sources)" @commit="editing.commitDerived('dexterityAttackBonus', $event)" />
        <EditableStatTile label="武器伤害加值" :value="derived.dexterityAttackDamageBonus.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.dexterityAttackDamageBonus.sources)" @commit="editing.commitDerived('dexterityAttackDamageBonus', $event)" />
      </div>
    </div>
    <div v-else-if="activeTab === 'features'" class="character-sheet__derived">
      <section>
        <h3>豁免</h3>
        <div>
          <EditableStatTile
            v-for="(value, key) in derived.savingThrows"
            :key="key"
            :label="abilityLabel(String(key))"
            :value="value.value"
            :edit-mode="editing.editMode.value"
            :details="sourceDetails(value.sources)"
            @commit="editing.commitSavingThrow(key, $event)"
          />
        </div>
      </section>
      <section>
        <h3>技能</h3>
        <div>
          <EditableStatTile
            v-for="(value, key) in derived.skills"
            :key="key"
            :label="skillLabel(String(key))"
            :value="value.value"
            :edit-mode="editing.editMode.value"
            :details="sourceDetails(value.sources)"
            @commit="editing.commitSkill(String(key), $event)"
          />
        </div>
      </section>
      <section>
        <h3>被动察觉</h3>
        <div><EditableStatTile label="被动察觉" :value="derived.passivePerception.value" :edit-mode="editing.editMode.value" :details="sourceDetails(derived.passivePerception.sources)" @commit="editing.commitDerived('passivePerception', $event)" /></div>
      </section>
      <section v-if="floralEffects.length || selectedFloralOption" class="character-sheet__subclass-features" aria-label="花型与感知">
        <header class="character-sheet__subclass-features-header"><h3>花型与感知</h3></header>
        <ListShell>
          <ExpandableOptionCard v-for="effect in floralEffects" :key="effect.id" :title="effect.name" :description="effect.description" />
          <ExpandableOptionCard v-if="selectedFloralOption" :title="`当前花型 · ${selectedFloralOption.name}`" :description="selectedFloralOption.description" />
        </ListShell>
      </section>
      <section v-if="subclassToolEntries.length" class="character-sheet__subclass-features" aria-label="职业工具熟练">
        <header class="character-sheet__subclass-features-header"><h3>职业工具熟练</h3></header>
        <p v-for="entry in subclassToolEntries" :key="entry.id">{{ entry.name }} · {{ entry.source }}</p>
      </section>
      <section v-if="subclassPassiveEffects.length" class="character-sheet__subclass-features" aria-label="子职常驻效果">
        <header class="character-sheet__subclass-features-header"><h3>子职常驻效果</h3></header>
        <ListShell>
          <ExpandableOptionCard v-for="effect in subclassPassiveEffects" :key="effect.id" :title="effect.name" :description="effect.description" />
        </ListShell>
      </section>
      <!-- 职业特性（MC-E03）：兼职时按职业分区，每个职业只显示**该职业等级**已解锁的特性 -->
      <section v-if="classInfos.length">
        <section
          v-for="info in classInfos"
          :key="info.classId"
          v-show="info.features.length"
          class="character-sheet__subclass-features"
        >
          <header class="character-sheet__subclass-features-header">
            <h3>
              职业特性 · {{ info.classRule.name }}{{ info.classLevel }} 级
              <template v-if="info.isPrimary">（起始职业）</template>
            </h3>
            <span v-if="info.features.some((feature) => feature.status === 'index-only')" class="character-sheet__subclass-features-note">仅索引 · 未核验</span>
            <span v-else-if="info.features.some((feature) => feature.status === 'selectable')" class="character-sheet__subclass-features-note">可选择 · 情境效果按摘要处理</span>
          </header>
          <ListShell>
            <ExpandableOptionCard
              v-for="feature in info.features"
              :key="feature.id"
              :title="feature.name"
              :description="`${feature.level}级 · ${feature.englishName}`"
              expanded-label="特性详情"
            >
              <template #suffix>
                <template v-if="feature.requiresChoice">
                  <em class="character-sheet__feature-choice">{{ featureChoiceLabel(feature) }}</em>
                </template>
              </template>
              <template #expanded>{{ feature.description }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </section>
        <p v-if="!classInfos.some((info) => info.features.length)" class="character-sheet__empty-features">该职业在当前等级暂无已登记特性。</p>
      </section>
      <!-- 子职特性（MC-E03）：兼职时每个职业各自展示自己的子职 -->
      <template v-for="info in classInfos.filter((item) => item.subclass)" :key="`subclass-${info.classId}`">
        <section v-if="info.subclassFeatures.length" class="character-sheet__subclass-features">
          <header class="character-sheet__subclass-features-header">
            <h3>子职特性 · {{ info.subclass?.name }}（{{ info.classRule.name }}{{ info.classLevel }} 级）</h3>
            <span v-if="info.subclassFeatures.some((feature) => feature.status === 'index-only')" class="character-sheet__subclass-features-note">仅索引 · 未核验</span>
            <span v-else-if="info.subclassFeatures.some((feature) => feature.status === 'selectable')" class="character-sheet__subclass-features-note">可选择 · 情境效果按摘要处理</span>
          </header>
          <ListShell>
            <ExpandableOptionCard
              v-for="feature in info.subclassFeatures"
              :key="feature.id"
              :title="feature.name"
              :description="`${feature.level}级 · ${feature.englishName}`"
              expanded-label="特性详情"
            >
              <template #suffix>
                <em v-if="feature.requiresChoice" class="character-sheet__feature-choice">需选择</em>
              </template>
              <template #expanded>{{ feature.description }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </section>
        <p v-else class="character-sheet__empty-features">该子职在当前等级暂无已登记特性。</p>
      </template>
      <p v-if="!classInfos.some((info) => info.subclass)" class="character-sheet__empty-features">尚未选择子职，完成时间线步骤后这里会展示子职特性。</p>
      <template v-if="raceInfo">
        <section v-if="raceInfo.features.length" class="character-sheet__subclass-features">
          <header class="character-sheet__subclass-features-header">
            <h3>种族特性 · {{ raceInfo.race.name }}</h3>
          </header>
          <ListShell>
            <ExpandableOptionCard
              v-for="feature in raceInfo.features"
              :key="feature.id"
              :title="feature.name"
              :description="`${feature.level}级 · ${feature.englishName}`"
              expanded-label="特性详情"
            >
              <template #expanded>{{ feature.description }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </section>
      </template>
      <template v-if="subraceInfo">
        <section v-if="subraceInfo.features.length" class="character-sheet__subclass-features">
          <header class="character-sheet__subclass-features-header">
            <h3>种族特性 · {{ subraceInfo.race.name }}</h3>
          </header>
          <ListShell>
            <ExpandableOptionCard
              v-for="feature in subraceInfo.features"
              :key="feature.id"
              :title="feature.name"
              :description="`${feature.level}级 · ${feature.englishName}`"
              expanded-label="特性详情"
            >
              <template #expanded>{{ feature.description }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </section>
      </template>
      <template v-if="backgroundInfo">
        <section v-if="backgroundInfo.features.length" class="character-sheet__subclass-features">
          <header class="character-sheet__subclass-features-header">
            <h3>背景特性 · {{ backgroundInfo.background.name }}</h3>
          </header>
          <p v-if="backgroundInfo.tools.length">背景工具熟练 · {{ backgroundInfo.tools.join('、') }}</p>
          <ListShell>
            <ExpandableOptionCard
              v-for="feature in backgroundInfo.features"
              :key="feature.id"
              :title="feature.name"
              :description="`${feature.level}级 · ${feature.englishName}`"
              expanded-label="特性详情"
            >
              <template #expanded>{{ feature.description }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </section>
      </template>
      <section v-if="featAndAsiEntries.length || editing.editMode.value" class="character-sheet__subclass-features">
        <header class="character-sheet__subclass-features-header">
          <h3>专长与属性提升 · {{ featAndAsiEntries.length }}</h3>
          <button v-if="editing.editMode.value" type="button" class="character-sheet__spell-action" @click="showAddFeatModal = true">添加专长</button>
        </header>
        <UiNotice v-if="editing.editMode.value" tone="info" title="手动专长的生效范围">已结构化效果会自动计入角色数据；仅有说明文本的效果只展示，不推断数值。</UiNotice>
        <ListShell v-if="featAndAsiEntries.length">
          <ExpandableOptionCard
            v-for="entry in featAndAsiEntries"
            :key="entry.id"
            :title="entry.label"
            :description="[`${entry.level}级`, entry.summary].filter(Boolean).join(' · ')"
            expanded-label="专长效果"
          >
            <template #suffix>
              <UiBadge v-if="entry.sourceLabel" tone="primary">{{ entry.sourceLabel }}</UiBadge>
              <UiBadge v-if="entry.sourceKind === 'manual' && entry.incomplete" tone="warning">待配置</UiBadge>
              <UiBadge v-else-if="entry.sourceKind === 'manual' && entry.structuredLabels?.length" tone="success">结构化效果已生效</UiBadge>
              <UiBadge v-else-if="entry.sourceKind === 'manual'" tone="neutral">仅展示</UiBadge>
              <span v-if="editing.editMode.value && entry.sourceKind === 'manual'" class="character-sheet__feat-actions">
                <button v-if="entry.structuredLabels?.includes('子选择')" type="button" class="character-sheet__spell-action" @click.stop="configureManualFeat(entry.instanceId)">{{ entry.incomplete ? '继续配置' : '修改配置' }}</button>
                <button type="button" class="character-sheet__spell-action character-sheet__spell-action--danger" @click.stop="openRemoveManualFeat(entry.instanceId)">移除</button>
              </span>
            </template>
            <template v-if="entry.detail" #expanded><p>{{ entry.detail }}</p><p v-if="entry.sourceKind === 'manual' && !entry.structuredLabels?.length" class="character-sheet__manual-feat-warning">部分效果仅供查阅，未自动计入角色数据。</p></template>
          </ExpandableOptionCard>
        </ListShell>
      </section>
      <section v-if="selectedOptionEntries.length" class="character-sheet__subclass-features">
        <header class="character-sheet__subclass-features-header">
          <h3>已选选项详情</h3>
        </header>
        <ListShell>
          <ExpandableOptionCard
            v-for="entry in selectedOptionEntries"
            :key="entry.id"
            :title="entry.name"
            :description="entry.caption"
            :expanded-label="entry.expandedLabel"
          >
            <template v-if="entry.detail" #expanded>{{ entry.detail }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </section>
      <p v-else-if="draft.classId" class="character-sheet__empty-features">尚未选择专长或属性提升。</p>
    </div>
    <div v-else-if="activeTab === 'spells'" class="character-sheet__spells">
      <div class="character-sheet__spell-stats">
        <EditableStatTile label="法术攻击" :value="derived.spellAttackBonus?.value ?? 0" :edit-mode="editing.editMode.value" :details="derived.spellAttackBonus ? sourceDetails(derived.spellAttackBonus.sources) : ['当前职业无施法能力']" @commit="editing.commitDerived('spellAttackBonus', $event)" />
        <EditableStatTile label="法术豁免 DC" :value="derived.spellSaveDc?.value ?? 0" :minimum="0" :edit-mode="editing.editMode.value" :details="derived.spellSaveDc ? sourceDetails(derived.spellSaveDc.sources) : ['当前职业无施法能力']" @commit="editing.commitDerived('spellSaveDc', $event)" />
      </div>
      <p v-if="spellSlots.length && !editing.editMode.value" class="character-sheet__spell-slots">法术位：{{ spellSlotsLabel }}</p>
      <!-- 每职业施法属性（MC-D02）：兼职时法术攻击／DC 按归属职业分别给出 -->
      <section v-if="classSpellcastingProfiles.length > 1" class="character-sheet__spell-section">
        <h4>各职业施法属性</h4>
        <p v-for="profile in classSpellcastingProfiles" :key="profile.classId">
          {{ profile.className }}{{ profile.classLevel }} 级 · {{ abilityLabel(profile.ability) }} · 法术攻击 {{ profile.attackBonus >= 0 ? '+' : '' }}{{ profile.attackBonus }} · 法术豁免 DC {{ profile.saveDc }} · 最高 {{ profile.maxSpellLevel }} 环
          <template v-if="profile.pact"><br>契约魔法：法术位按{{ profile.className }}自身等级单独结算（短休恢复）。</template>
        </p>
      </section>
      <section v-if="speciesSpellcastingProfiles.length" class="character-sheet__spell-section">
        <h4>种族施法</h4>
        <p v-for="profile in speciesSpellcastingProfiles" :key="profile.id">
          {{ profile.sourceName }} · {{ abilityLabel(profile.ability) }} · 法术攻击 {{ profile.attackBonus >= 0 ? '+' : '' }}{{ profile.attackBonus }} · 法术豁免 DC {{ profile.saveDc }}
          <template v-if="profile.materialFreeSpellIds.length"><br>无需材料成分（种族施放）：{{ profile.materialFreeSpellIds.map((id) => repository.getSpell(id)?.name ?? id).join('、') }}</template>
          <template v-if="profile.castingNotes.length"><br>{{ profile.castingNotes.join('；') }}</template>
        </p>
      </section>
      <section v-if="editing.editMode.value" class="character-sheet__spell-section">
        <h4>法术位总量</h4>
        <div class="character-sheet__slot-editor">
          <EditableStatTile v-for="slot in editableSpellSlots" :key="slot.level" :label="`${slot.level}环`" :value="slot.count" :minimum="0" :edit-mode="true" @commit="editing.commitSpellSlot(slot.level, $event)" />
        </div>
      </section>
      <section v-if="editing.editMode.value || manualAddedSpells.length" class="character-sheet__spell-section">
        <div class="character-sheet__spell-section-header">
          <h4>人工添加法术 · {{ manualAddedSpells.length }}</h4>
          <button v-if="editing.editMode.value" type="button" class="character-sheet__spell-action" @click="showManualSpellModal = true">添加法术</button>
        </div>
        <ListShell v-if="manualAddedSpells.length">
          <ExpandableOptionCard v-for="item in manualAddedSpells" :key="item.entry.spellId" :title="item.spell.name" :description="`${formatSpellLabel(item.spell)} · ${manualSpellDestinationLabel(item.entry)}`" expanded-label="法术效果">
            <template #suffix>
              <UiBadge tone="success">{{ isAlsoNormallyAcquired(item.entry.spellId) ? '系统获得 + 人工添加' : '人工添加' }}</UiBadge>
              <button v-if="editing.editMode.value" type="button" class="character-sheet__spell-action" @click="editing.removeSpell(item.entry.spellId)">移除</button>
            </template>
            <template #expanded>{{ item.spell.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
        <p v-else>尚未人工添加法术。</p>
      </section>
      <template v-if="hasSpellContent">
        <section v-if="cantripSpells.length" class="character-sheet__spell-section">
          <h4>戏法 · {{ spellcastingConfig ? spellScopeSelections.cantripIds.length : cantripSpells.length }}<template v-if="spellcastingConfig"> / {{ requiredCantripCount }}</template></h4>
          <ListShell>
            <ExpandableOptionCard
              v-for="spell in cantripSpells"
              expanded-label="法术效果"
              :key="spell.id"
              :title="spell.name"
              :description="cantripScalingNotes.get(spell.id) ?? spell.englishName"
            >
              <template v-if="spell.description" #expanded>{{ spell.description }}</template>
            </ExpandableOptionCard>
          </ListShell>
        </section>
        <section v-if="preparedOrKnownSpells.length" class="character-sheet__spell-section">
          <h4>{{ preparedOrKnownLabel }} · {{ preparedOrKnownSpells.length }}<template v-if="spellcastingConfig"> / {{ requiredSpellCount }}</template></h4>
          <ListShell>
            <div v-for="group in spellGroups" :key="group.level" class="character-sheet__spell-level">
              <h5>{{ group.level }}环 · 已选 {{ group.spells.length }}</h5>
              <ExpandableOptionCard
                v-for="spell in group.spells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix>
                  <button v-if="canTogglePrepared" type="button" class="character-sheet__spell-action" @click="togglePrepare(spell.id)">取消准备</button>
                </template>
                <template v-if="spell.description" #expanded>{{ spell.description }}</template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
        <section v-if="magicalSecretsSpells.length" class="character-sheet__spell-section">
          <h4>魔法奥秘 · {{ magicalSecretsSpells.length }}</h4>
          <ListShell>
            <div class="character-sheet__spell-level">
              <ExpandableOptionCard
                v-for="spell in magicalSecretsSpells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix><UiBadge tone="success">魔法奥秘</UiBadge></template>
                <template v-if="spell.description" #expanded>{{ spell.description }}</template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
        <section v-if="preparedCandidates.length" class="character-sheet__spell-section">
          <h4>未准备法术 · {{ preparedCandidates.length }}</h4>
          <ListShell>
            <div v-for="group in preparedCandidateGroups" :key="group.level" class="character-sheet__spell-level">
              <h5>{{ group.level }}环 · {{ group.spells.length }} 个未准备</h5>
              <ExpandableOptionCard
                v-for="spell in group.spells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix>
                  <button type="button" class="character-sheet__spell-action" :disabled="!canPrepareMore" @click="togglePrepare(spell.id)">
                    {{ canPrepareMore ? '准备' : '已满' }}
                  </button>
                </template>
                <template v-if="spell.description" #expanded>{{ spell.description }}</template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
        <section v-if="allPreparedSpells.length" class="character-sheet__spell-section">
          <h4>全部职业法术 · {{ allPreparedSpells.length }}</h4>
          <ListShell>
            <div v-for="group in allPreparedSpellGroups" :key="group.level" class="character-sheet__spell-level">
              <h5>{{ group.level === 0 ? '戏法' : `${group.level}环` }} · {{ group.spells.length }}</h5>
              <ExpandableOptionCard
                v-for="spell in group.spells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix>
                  <em v-if="isPreparedSpell(spell.id)" class="character-sheet__spell-badge">已准备</em>
                </template>
                <template v-if="spell.description" #expanded>{{ spell.description }}</template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
        <section v-if="wizardPrepareFromBook.length" class="character-sheet__spell-section">
          <h4>未准备法术 · {{ wizardPrepareFromBook.length }}（法术书中未准备）</h4>
          <ListShell>
            <div v-for="group in wizardPrepareFromBookGroups" :key="group.level" class="character-sheet__spell-level">
              <h5>{{ group.level }}环 · {{ group.spells.length }} 个未准备</h5>
              <ExpandableOptionCard
                v-for="spell in group.spells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix>
                  <button type="button" class="character-sheet__spell-action" :disabled="!canPrepareMore" @click="togglePrepare(spell.id)">
                    {{ canPrepareMore ? '准备' : '已满' }}
                  </button>
                </template>
                <template v-if="spell.description" #expanded>{{ spell.description }}</template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
        <section v-if="spellbookSpells.length" class="character-sheet__spell-section">
          <div class="character-sheet__spell-section-header">
            <h4>法术书 · {{ normalSpellbookCount }} / {{ requiredSpellbookCount }}{{ spellScopeSelections.transcribedSpellIds.length ? `（抄录 ${spellScopeSelections.transcribedSpellIds.length}）` : '' }}{{ spellbookExtraIds.length ? `（子职额外 ${spellbookExtraIds.length}）` : '' }}{{ fixedExtraSpellbookCount ? `（固定额外入书 ${fixedExtraSpellbookCount}）` : '' }}</h4>
            <button v-if="spellcastingConfig?.mode === 'spellbook'" type="button" class="character-sheet__spell-action" aria-label="抄录法术书" @click="openTranscribe()">抄录法术</button>
          </div>
          <ListShell>
            <div v-for="group in spellbookGroups" :key="group.level" class="character-sheet__spell-level">
              <h5>{{ group.level }}环 · {{ group.spells.length }} 个</h5>
              <ExpandableOptionCard
                v-for="spell in group.spells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix>
                  <em v-if="isPreparedSpell(spell.id)" class="character-sheet__spell-badge">已准备</em>
                  <em v-if="isTranscribedSpell(spell.id)" class="character-sheet__spell-badge">抄录</em>
                  <em v-if="fixedSpellbookIds.includes(spell.id)" class="character-sheet__spell-badge">固定入书</em>
                  <em class="character-sheet__spell-badge">在书中</em>
                </template>
                <template v-if="spell.description" #expanded>
                  <p>{{ spell.description }}</p>
                  <p v-if="isTranscribedSpell(spell.id)" class="character-sheet__spell-source">
                    通过抄录获得：费用 {{ spell.level * 50 }} GP（每环级 50 GP）。
                  </p>
                </template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
        <section v-if="wizardWriteToBook.length" class="character-sheet__spell-section">
          <h4>未写入法术书 · {{ wizardWriteToBook.length }}（可抄录扩充）</h4>
          <ListShell>
            <div v-for="group in wizardWriteToBookGroups" :key="group.level" class="character-sheet__spell-level">
              <h5>{{ group.level }}环 · {{ group.spells.length }} 个</h5>
              <ExpandableOptionCard
                v-for="spell in group.spells"
                expanded-label="法术效果"
                :key="spell.id"
                :title="spell.name"
                :description="formatSpellLabel(spell)"
              >
                <template #suffix>
                  <button type="button" class="character-sheet__spell-action" :aria-label="`抄录${spell.name}`" @click="openTranscribe(spell.id)">抄录</button>
                </template>
                <template v-if="spell.description" #expanded>{{ spell.description }}</template>
              </ExpandableOptionCard>
            </div>
          </ListShell>
        </section>
      </template>
      <p v-else>当前没有需要展示的法术。</p>
    </div>
    <div v-else-if="activeTab === 'items'" class="character-sheet__panel">
      <header class="character-sheet__items-header">
        <h3>已装备</h3>
        <button type="button" class="character-sheet__add-item" @click="showAddItemModal = true">添加物品</button>
      </header>
      <div v-if="equippedEntries.length" class="character-sheet__item-list">
        <ListShell>
          <ExpandableOptionCard
            v-for="entry in equippedEntries"
            :key="entry.id"
            :title="equipmentName(entry.itemId)"
            :description="equipmentSummary(entry.itemId)"
            expanded-label="装备详情"
          >
            <template #suffix>
              <span class="character-sheet__item-qty">×{{ entry.equippedQuantity }}</span>
              <InventoryEquipmentToggle :entry="entry" :equipment="repository.getEquipment(entry.itemId)" @toggle="toggleEquipment" />
              <em v-if="entry.sourceKind !== 'adventure'" class="character-sheet__item-source">{{ inventorySourceLabel(entry) }}</em>
              <em v-if="isFromClosedSource(entry.itemId)" class="character-sheet__item-source character-sheet__item-source--closed">来源已关闭</em>
              <button v-if="entry.sourceKind === 'adventure'" type="button" class="character-sheet__spell-action" @click="openAdjustItem(entry)">调整</button>
            </template>
            <template #expanded>{{ repository.getEquipment(entry.itemId)?.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </div>
      <p v-else>尚未装备物品</p>
      <h3>物品栏</h3>
      <div v-if="draft.inventory.length" class="character-sheet__item-list">
        <ListShell>
          <ExpandableOptionCard
            v-for="entry in draft.inventory"
            :key="entry.id"
            :title="equipmentName(entry.itemId)"
            :description="equipmentSummary(entry.itemId)"
            expanded-label="装备详情"
          >
            <template #suffix>
              <span class="character-sheet__item-qty">×{{ entry.quantity }}</span>
              <InventoryEquipmentToggle :entry="entry" :equipment="repository.getEquipment(entry.itemId)" @toggle="toggleEquipment" />
              <em v-if="entry.sourceKind !== 'adventure'" class="character-sheet__item-source">{{ inventorySourceLabel(entry) }}</em>
              <em v-if="isFromClosedSource(entry.itemId)" class="character-sheet__item-source character-sheet__item-source--closed">来源已关闭</em>
              <button v-if="entry.sourceKind === 'adventure'" type="button" class="character-sheet__spell-action" @click="openAdjustItem(entry)">调整</button>
            </template>
            <template #expanded>{{ repository.getEquipment(entry.itemId)?.description }}</template>
          </ExpandableOptionCard>
        </ListShell>
      </div>
      <p v-else>尚无物品</p>
      <section class="character-sheet__coins">
        <header>
          <h3>金币</h3>
          <strong>{{ draft.currency.gp + draft.adventureGold }} GP</strong>
        </header>
        <div class="character-sheet__coin-actions">
          <input v-model="currencyInput" type="text" inputmode="numeric" placeholder="输入金币数" aria-label="金币调整数值" />
          <button type="button" @click="applyCurrency('add')">添加</button>
          <button type="button" @click="applyCurrency('decrease')">减少</button>
          <button type="button" @click="applyCurrency('set')">设置</button>
        </div>
        <p v-if="currencyError" class="character-sheet__coin-error">{{ currencyError }}</p>
        <small>起始金币 {{ draft.currency.gp }} GP，可随冒险增减</small>
      </section>
    </div>
    <div v-else class="character-sheet__panel"><h3>{{ tabs.find((tab) => tab.id === activeTab)?.label }}</h3><p>该部分将在对应职业与施法批次继续扩展。</p></div>
    <SpellbookTranscriptionModal
      :open="showTranscribeModal"
      :draft="draft"
      :preselect-spell-id="transcribePreselectId"
      @close="showTranscribeModal = false"
    />
    <AddManualSpellModal
      :open="showManualSpellModal"
      :mode="editing.spellMode.value"
      :existing-ids="existingSpellIds"
      :ruleset="draft.ruleset"
      @close="showManualSpellModal = false"
      @add="editing.addSpell"
    />
    <AddManualFeatModal :open="showAddFeatModal" :draft="draft" @close="showAddFeatModal = false" @add="addManualFeat" />
    <ManualFeatConfigModal :open="Boolean(configuringManualFeat)" :draft="draft" :grant="configuringManualFeat" @close="configuringManualFeat = undefined" @select="saveManualFeatSelection" />
    <AddItemModal :draft="draft" :open="showAddItemModal" :enabled-source-ids="draft.enabledSourceIds" :ruleset="draft.ruleset" @close="showAddItemModal = false" @add="handleAddItem" />
    <AdjustItemModal
      v-if="adjustEntry"
      :open="showAdjustItemModal"
      :item-name="equipmentName(adjustEntry.itemId)"
      :quantity="adjustEntry.quantity"
      :equipped-quantity="adjustEntry.equippedQuantity"
      @close="showAdjustItemModal = false"
      @adjust="handleAdjustItem"
    />
    <div class="character-sheet__footer">
      <button type="button" class="character-sheet__export" :disabled="Boolean(exportingFormat)" @click="showExportMenu = true">{{ exportingFormat ? '正在导出…' : '导出' }}</button>
      <button type="button" class="character-sheet__export character-sheet__export--secondary" @click="$emit('reedit')">重新编辑</button>
      <button v-if="embedded" type="button" class="character-sheet__export" @click="$emit('enterSession')">进入跑团</button>
    </div>
    <UiModal :open="showMediaEditor" title="编辑角色形象" @close="showMediaEditor = false">
      <CharacterMediaEditor :draft="draft" @change="$emit('changeMedia', $event)" />
    </UiModal>
    <UiModal :open="showExportMenu" title="导出角色" @close="closeExportMenu">
      <div class="character-sheet__export-menu">
        <template v-if="pendingExport">
          <UiNotice tone="warning" :title="INCOMPLETE_CUSTOM_CONTENT">继续导出时，文件内会列出受影响的字段。</UiNotice>
          <ul>
            <li v-for="item in missingExportContent" :key="item.id">{{ item.label }}（{{ item.id }}）。待核对：{{ item.affected }}。</li>
          </ul>
          <button type="button" class="character-sheet__export-menu-item" @click="openMissingContentWorkshop">前往内容工坊导入</button>
          <button type="button" class="character-sheet__export-menu-item" @click="handleDocumentExport(pendingExport, true)">仍然导出 {{ pendingExport === 'pdf' ? 'PDF' : 'XLSX' }}</button>
          <button type="button" class="character-sheet__export-menu-item" @click="pendingExport = undefined">返回导出选项</button>
        </template>
        <template v-else>
          <UiNotice v-if="exportNotice" :tone="exportNotice.tone" :title="exportNotice.title">{{ exportNotice.message }}</UiNotice>
          <button v-if="preparedFileName" type="button" class="character-sheet__export-menu-item" @click="$emit('downloadInNewTab')">在新标签页下载 {{ preparedFileName }}</button>
          <button type="button" class="character-sheet__export-menu-item" :disabled="Boolean(exportingFormat)" @click="handleDocumentExport('pdf')">{{ exportingFormat === 'pdf' ? '正在生成 PDF…' : '导出 PDF 角色卡' }}</button>
          <button type="button" class="character-sheet__export-menu-item" :disabled="Boolean(exportingFormat)" @click="handleDocumentExport('xlsx')">{{ exportingFormat === 'xlsx' ? '正在生成 XLSX…' : '导出 XLSX 自动计算卡' }}</button>
          <button type="button" class="character-sheet__export-menu-item" :disabled="Boolean(exportingFormat)" @click="handleExportJson">导出 JSON 数据文件（不含图片）</button>
          <label v-if="packageEntries.length || packageContent?.missing.length" class="character-sheet__package-option">
            <input v-model="includePackageContent" type="checkbox" :disabled="Boolean(exportingFormat)" />
            附带此角色所需的自定义内容
          </label>
          <template v-if="includePackageContent && packageContent">
            <p>将附带 {{ packageEntries.length }} 项自定义内容。</p>
            <ul v-if="packageEntries.length">
              <li v-for="entry in packageEntries" :key="entry.id">{{ entry.name }}</li>
            </ul>
            <UiNotice v-if="packageContent.missing.length" tone="warning" title="本机缺少部分自定义内容">
              以下 {{ packageContent.missing.length }} 项内容无法附带。
            </UiNotice>
            <ul v-if="packageContent.missing.length">
              <li v-for="id in packageContent.missing" :key="id">{{ id }}</li>
            </ul>
          </template>
          <button type="button" class="character-sheet__export-menu-item" :disabled="Boolean(exportingFormat)" @click="handleExportPackage">{{ exportingFormat === 'zip' ? '正在生成角色包…' : '导出完整角色包（含图片）' }}</button>
        </template>
      </div>
    </UiModal>
    <UiModal :open="editing.showResetConfirm.value" title="恢复系统默认" @close="editing.showResetConfirm.value = false">
      <p>这会清除全部人工数值调整、人工添加法术和手动专长（含其配置），但不会删除正常车卡选择、抄录法术、装备或跑团状态。</p>
      <template #footer>
        <button type="button" class="character-sheet__export character-sheet__export--secondary" @click="editing.showResetConfirm.value = false">取消</button>
        <button type="button" class="character-sheet__export" @click="resetManualEdits">确认恢复</button>
      </template>
    </UiModal>
    <UiModal :open="Boolean(removingManualFeat)" title="移除手动专长" @close="removingManualFeat = undefined">
      <p>移除“{{ repository.getFeat(removingManualFeat?.featId ?? '')?.name ?? '该专长' }}”后，将同时失去其结构化效果与本实例的子选择：{{ removalEffectText() }}。</p>
      <template #footer>
        <button type="button" class="character-sheet__export character-sheet__export--secondary" @click="removingManualFeat = undefined">取消</button>
        <button type="button" class="character-sheet__export" @click="confirmRemoveManualFeat">确认移除</button>
      </template>
    </UiModal>
  </section>
</template>

<style scoped lang="scss">
.character-sheet {
  display: grid;
  gap: 0.9rem;

  > header {
    position: relative;
    padding: 1rem;
    border: 1px solid #dfc49a;
    border-radius: var(--radius-lg);
    background: linear-gradient(125deg, var(--color-gold-soft), var(--color-surface));
    overflow: hidden;

    span { color: var(--color-success); font-size: 0.7rem; font-weight: 700; }
    h2 { margin: 0.4rem 0 0; }
    p { margin: 0.25rem 0 0; color: var(--color-text-muted); font-size: 0.8rem; }
  }

  &__stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }

  &__combat-stats, &__slot-editor {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  &__header--media { min-height: 9rem; }

  &__header-content { position: relative; z-index: 2; display: flex; align-items: center; gap: 0.8rem; &--portrait { max-width: 72%; } }
  &__avatar { width: 4.5rem; height: 4.5rem; flex: none; border: 2px solid var(--color-surface); border-radius: 50%; object-fit: cover; }
  &__portrait { position: absolute; z-index: 1; inset: 0 0 0 auto; width: 45%; height: 100%; object-fit: cover; mask-image: linear-gradient(to right, transparent, #000 40%); opacity: 0.9; }

  &__panel {
    padding: 1rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);

    h3 { margin: 0; font-size: 0.85rem; }
    p, small { color: var(--color-text-muted); }
  }

  &__derived {
    display: grid;
    gap: 1rem;

    section {
      display: grid;
      gap: 0.5rem;

      h3 { margin: 0; }

      > div {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 0.5rem;
      }
    }
  }

  &__spells {
    display: grid;
    gap: 0.75rem;
  }

  &__spell-slots {
    margin: 0;
    color: var(--color-primary);
    font-weight: 600;
  }

  &__spell-section {
    display: grid;
    gap: 0.6rem;
    padding: 0.9rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);

    h4 { margin: 0; }
  }

  &__spell-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  &__spell-level {
    display: grid;
    gap: 0.6rem;

    h5 { margin: 0.15rem 0 0; color: var(--color-text-muted); font-size: 0.72rem; }
  }

  &__spell-action {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 2.25rem;
    padding: 0 0.7rem;
    border: 1px solid var(--color-primary);
    border-radius: var(--radius-md);
    color: var(--color-primary);
    background: var(--color-surface);
    font-size: 0.7rem;
    font-weight: 700;

    &:disabled {
      border-color: var(--color-border);
      color: var(--color-text-muted);
      background: var(--color-surface);
    }

    &--danger { border-color: var(--color-error); color: var(--color-error); }
  }

  &__spell-badge {
    padding: 0.05rem 0.4rem;
    border: 1px solid var(--color-primary);
    border-radius: 999px;
    color: var(--color-primary);
    font-size: 0.62rem;
    font-style: normal;
    white-space: nowrap;
  }

  &__spell-source {
    margin: 0.4rem 0 0;
    color: var(--color-text-muted);
    font-size: 0.68rem;
  }

  &__items-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.6rem;
  }

  &__add-item {
    min-height: 2.75rem;
    padding: 0 1.1rem;
    border: 1px solid var(--color-primary);
    border-radius: var(--radius-md);
    color: var(--color-surface);
    background: var(--color-primary);
    font-size: 0.8rem;
    font-weight: 700;
    white-space: nowrap;
  }

  &__coins {
    display: grid;
    gap: 0.6rem;
    margin-top: 0.8rem;
    padding: 0.75rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-background);

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;

      h3 {
        margin: 0;
        font-size: 0.85rem;
      }

      strong {
        color: var(--color-primary);
        font-size: 1rem;
      }
    }

    small {
      color: var(--color-text-muted);
    }
  }

  &__coin-actions {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    gap: 0.5rem;

    input {
      min-height: 2.75rem;
      min-width: 0;
      padding: 0 0.7rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      background: var(--color-surface);
    }

    button {
      min-height: 2.75rem;
      min-width: 4.5rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-md);
      color: var(--color-primary);
      background: var(--color-surface);
      font-size: 0.75rem;
      font-weight: 700;
    }
  }

  &__coin-error {
    margin: 0;
    color: var(--color-danger, #c0392b);
    font-size: 0.72rem;
  }

  &__item-qty {
    color: var(--color-text-muted);
    font-size: 0.8rem;
    font-weight: 700;
  }

  &__item-source {
    padding: 0.05rem 0.4rem;
    border: 1px solid var(--color-border);
    border-radius: 999px;
    color: var(--color-text-muted);
    font-size: 0.62rem;
    font-style: normal;
    white-space: nowrap;

    &--closed {
      border-color: var(--color-warning);
      color: var(--color-warning);
    }
  }

  &__spell-stats {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }

  &__export {
    min-height: 3rem;
    border: 0;
    border-radius: var(--radius-md);
    color: white;
    background: var(--color-primary);
    font-weight: 700;

    &:disabled { cursor: wait; opacity: 0.65; }
  }

  &__export-menu { display: grid; gap: 0.5rem; overflow-wrap: anywhere; }
  &__package-option { display: flex; align-items: center; gap: 0.5rem; min-height: 2.75rem; }

  &__export-menu-item {
    min-height: 3rem;
    padding: 0 1rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    color: var(--color-primary);
    background: var(--color-surface);
    font-weight: 700;
    text-align: left;

    &:disabled { cursor: wait; opacity: 0.6; }
  }

  &__footer { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }

  &__export--secondary { color: var(--color-primary); background: var(--color-surface); border: 1px solid var(--color-border); }

  &__header-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; margin-top: 0.6rem; }

  &__level-button,
  &__more-action { min-height: 2.25rem; padding: 0 0.7rem; border: 1px solid var(--color-primary); border-radius: var(--radius-md); color: var(--color-primary); background: var(--color-surface); font-size: 0.75rem; font-weight: 700; white-space: nowrap; }

  &__more-panel { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.35rem; width: 100%; }
  &__more-action--danger { color: var(--color-error); border-color: currentColor; }

  &__subclass-features { display: grid; gap: 0.5rem; }
  &__subclass-features-header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
  &__subclass-features-header h3 { margin: 0; font-size: 0.85rem; }
  &__subclass-features-note { padding: 0.1rem 0.45rem; border-radius: 999px; color: var(--color-warning, #b58900); background: rgba(181, 137, 0, 0.12); font-size: 0.66rem; white-space: nowrap; }
  &__empty-features { color: var(--color-text-muted); font-size: 0.78rem; }
  &__feature-list { margin: 0; padding: 0; list-style: none; }
  &__feature { display: flex; gap: 0.6rem; padding: 0.45rem 0; border-bottom: 1px solid var(--color-border); }
  &__feature:last-child { border-bottom: 0; }
  &__feature-level { align-self: center; flex: none; padding: 0.1rem 0.5rem; border-radius: 999px; color: white; background: var(--color-primary); font-size: 0.66rem; font-weight: 700; line-height: 1.2; }
  &__feature > div { display: grid; gap: 0.2rem; min-width: 0; }
  &__feature strong { font-size: 0.8rem; }
  &__feature strong small { color: var(--color-text-muted); font-weight: 400; }
  &__feature-choice { margin-left: 0.3rem; padding: 0.05rem 0.4rem; border: 1px solid var(--color-primary); border-radius: 999px; color: var(--color-primary); font-size: 0.62rem; font-style: normal; vertical-align: 0.1em; }
  &__feature-selected { margin-left: 0.3rem; color: var(--color-text-muted); font-size: 0.68rem; line-height: 1.5; }
  &__feat-actions { display: inline-flex; flex-wrap: wrap; gap: 0.35rem; }
  &__manual-feat-warning { color: var(--color-warning); font-weight: 700; }
  &__feature p { margin: 0; color: var(--color-text-muted); font-size: 0.72rem; line-height: 1.45; }
}
</style>
