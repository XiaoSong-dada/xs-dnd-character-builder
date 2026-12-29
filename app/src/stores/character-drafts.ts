import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'

import { deriveCharacter, deriveCharacterSummary } from '@/rules/derive'
import { buildTimelineForDraft } from '@/rules/timeline'
import { validateDraft } from '@/rules/validate'
import { validateSpellSelections } from '@/rules/spellcasting'
import { EMPTY_CURRENCY, isStartingEquipmentComplete } from '@/rules/starting-equipment'
import { isOriginStepComplete } from '@/rules/origins'
import { getDefaultEnabledSourceIds } from '@/rules/source-books'
import { getCheckpointSelectionBounds } from '@/rules/feats'
import { getRulesRepository, isRulesetOpen } from '@/rules/repositories'
import { hasBuildChoices } from '@/rules/draft-progress'
import { resolveInitialRuleset } from '@/services/ruleset-preference'
import { EMPTY_MANUAL_EDITS, normalizeManualEdits } from '@/rules/manual-edits'
import { getEffectiveSpellSlots } from '@/rules/spellcasting'
import { reconcileSessionLimits } from '@/rules/session-state'
import { listSessionResources } from '@/rules/session-resources'
import { SessionStateStorageService } from '@/services/session-state-storage'
import { CharacterImportError, CharacterJsonService } from '@/services/character-json'
import { DraftStorageService } from '@/services/draft-storage'
import { CharacterMediaStorageService } from '@/services/character-media-storage'
import { CharacterPackageError, CharacterPackageService, type ParsedCharacterPackage } from '@/services/character-package'
import type {
  AbilityScores,
  CharacterManualEdits,
  CharacterDraft,
  ChoiceSelection,
  DraftStep,
  LegacyDraftRecord,
  RulesetId,
} from '@/types/character'
import type { SessionState } from '@/types/session-state'

const DEFAULT_ABILITIES: AbilityScores = { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha: 10 }

const UNOPENED_RULESET_MESSAGE = '该规则版本的角色尚未开放，暂不能导入。'

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function createCharacterDraft(ruleset: RulesetId): CharacterDraft {
  const now = new Date().toISOString()
  return {
    schemaVersion: 10,
    id: newId(),
    ruleset,
    createdAt: now,
    updatedAt: now,
    targetLevel: 10,
    abilityMethod: 'standard-array',
    enabledSourceIds: getDefaultEnabledSourceIds(ruleset),
    raceAbilityChoices: [],
    backgroundSkillIds: [],
    backgroundToolIds: [],
    languages: [],
    proficiencyReplacements: [],
    baseAbilities: DEFAULT_ABILITIES,
    selections: [],
    startingEquipmentSelections: [],
    inventory: [],
    infusionAssignments: [],
    currency: EMPTY_CURRENCY,
    adventureGold: 0,
    equipmentNeedsReview: false,
    spellSelections: {
      cantripIds: [],
      knownSpellIds: [],
      preparedSpellIds: [],
      spellbookSpellIds: [],
      transcribedSpellIds: [],
      spellbookExtraSpellIds: [],
      spellbookReservedSpellIds: [],
    },
    inactiveSpellSelections: [],
    manualEdits: EMPTY_MANUAL_EDITS,
    name: '',
    alignment: '',
    notes: '',
    currentStep: 'setup',
  }
}

export const useCharacterDraftsStore = defineStore('character-drafts', () => {
  const drafts = ref<CharacterDraft[]>([...DraftStorageService.loadAll()])
  const legacyDrafts = ref<readonly LegacyDraftRecord[]>(DraftStorageService.loadLegacy())
  const activeDraftId = ref<string>()
  const activeDraft = computed(() => drafts.value.find((draft) => draft.id === activeDraftId.value))
  const derivedSummary = computed(() => activeDraft.value ? deriveCharacterSummary(activeDraft.value) : undefined)
  const validationIssues = computed(() => activeDraft.value ? validateDraft(activeDraft.value) : [])
  const completion = computed(() => {
    const draft = activeDraft.value
    if (!draft) return 0
    const timeline = draft.classId ? buildTimelineForDraft(draft) : []
    const timelineComplete = timeline.length > 0 && timeline.every((checkpoint) => {
      const selection = draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)
      const count = selection?.optionIds.length ?? 0
      const bounds = getCheckpointSelectionBounds(draft, checkpoint)
      return count >= bounds.min && count <= bounds.max
    })
    const abilitiesValid = Object.values(draft.baseAbilities).every((score) => score >= 3 && score <= 20)
    const hasErrors = validationIssues.value.some((item) => item.severity === 'error')
    const hasWarnings = validationIssues.value.some((item) => item.severity === 'warning')
    const checks = [
      draft.targetLevel >= 1 && draft.targetLevel <= 20,
      true,
      Boolean(draft.classId),
      isOriginStepComplete(draft, getRulesRepository(draft.ruleset)),
      abilitiesValid,
      timelineComplete,
      isStartingEquipmentComplete(draft) && !draft.equipmentNeedsReview,
      validateSpellSelections(draft),
      Boolean(draft.name.trim()),
      !hasErrors,
      !hasWarnings,
    ]
    return Math.round(checks.filter(Boolean).length * 100 / checks.length)
  })

  // 删除已经按 ID 写入存储，避免自动保存再次覆盖其余角色的原始记录。
  const removedIds = new Set<string>()
  let committedDrafts: string | undefined
  watch(() => drafts.value.slice(), (value, previous) => {
    if (committedDrafts !== undefined) {
      const alreadySaved = committedDrafts === JSON.stringify(value)
      committedDrafts = undefined
      if (alreadySaved) return
    }
    if (removedIds.size) {
      const retained = previous.filter(draft => !removedIds.has(draft.id))
      removedIds.clear()
      // 同一轮还有创建或更新时，仍需保存这些修改。
      if (retained.length === value.length && retained.every((draft, i) => draft === value[i])) return
    }
    DraftStorageService.saveAll(value)
  }, { deep: true })

  function createDraft(ruleset?: RulesetId): CharacterDraft {
    const draft = createCharacterDraft(ruleset ?? resolveInitialRuleset().ruleset)
    drafts.value.push(draft)
    activeDraftId.value = draft.id
    return draft
  }

  /**
   * 改用另一版本时另建角色（B00-04）：不原地转换；原卡完整保留，
   * 只复制与规则版本无关的资料（角色名、图片），构筑字段全部留空。
   */
  function duplicateAsRuleset(ruleset: RulesetId): CharacterDraft | undefined {
    const current = activeDraft.value
    if (!current || current.ruleset === ruleset) return undefined
    const now = new Date().toISOString()
    const draft: CharacterDraft = {
      ...createCharacterDraft(ruleset),
      id: newId(),
      name: current.name,
      createdAt: now,
      updatedAt: now,
      ...(current.media ? { media: current.media } : {}),
    }
    drafts.value.push(draft)
    activeDraftId.value = draft.id
    return draft
  }

  function activateDraft(id: string): boolean {
    if (!drafts.value.some((draft) => draft.id === id)) return false
    activeDraftId.value = id
    return true
  }

  function closeActiveDraft(): void {
    activeDraftId.value = undefined
  }

  function deleteDraft(id: string): boolean {
    if (!drafts.value.some(draft => draft.id === id)) return false
    let mediaIds: string[]
    try {
      mediaIds = DraftStorageService.remove(id, drafts.value)
    } catch {
      return false
    }
    removedIds.add(id)
    drafts.value = drafts.value.filter(draft => draft.id !== id)
    if (mediaIds.length) void CharacterMediaStorageService.removeMany(mediaIds).catch(() => undefined)
    if (activeDraftId.value === id) activeDraftId.value = undefined
    return true
  }

  function updateDraft(patch: Partial<Omit<CharacterDraft, 'id' | 'schemaVersion' | 'ruleset' | 'createdAt'>>): void {
    const index = drafts.value.findIndex((draft) => draft.id === activeDraftId.value)
    if (index < 0) return
    const current = drafts.value[index]
    if (!current) return
    replaceDraft(index, current, { ...current, ...patch, updatedAt: new Date().toISOString() })
  }

  /**
   * 切换活动草稿的规则版本（B00-04）：仅在尚未产生构筑选择时允许；
   * 已有构筑的版本变更走另建流程（B09-03），不在此处原地转换。
   */
  function changeRuleset(ruleset: RulesetId): boolean {
    const index = drafts.value.findIndex((draft) => draft.id === activeDraftId.value)
    if (index < 0) return false
    const current = drafts.value[index]
    if (!current || current.ruleset === ruleset || hasBuildChoices(current)) return false
    replaceDraft(index, current, {
      ...current,
      ruleset,
      enabledSourceIds: getDefaultEnabledSourceIds(ruleset),
      updatedAt: new Date().toISOString(),
    })
    return true
  }

  function replaceDraft(index: number, current: CharacterDraft, next: CharacterDraft): void {
    next = { ...next, manualEdits: normalizeManualEdits(next.manualEdits) }
    const state = SessionStateStorageService.load(current.id)
    if (state) {
      const currentDerived = deriveCharacter(current)
      const nextDerived = deriveCharacter(next)
      // 资源上限随新草稿重算：降级／换职业后钳制已用量并移除失效条目（含免费施法）。
      const resources = listSessionResources(next, nextDerived.modifiers)
      SessionStateStorageService.save(reconcileSessionLimits(
        state,
        currentDerived.hitPoints.value,
        nextDerived.hitPoints.value,
        getEffectiveSpellSlots(next),
        next.ruleset === '5e-2024' ? next.targetLevel : undefined,
        resources,
      ))
    }
    drafts.value[index] = next
  }

  /** 按草稿 id 更新（不改变 activeDraftId）：跑团助手等非车卡流程使用。 */
  function updateDraftById(id: string, patch: Partial<Omit<CharacterDraft, 'id' | 'schemaVersion' | 'ruleset' | 'createdAt'>>): boolean {
    const index = drafts.value.findIndex((draft) => draft.id === id)
    if (index < 0) return false
    const current = drafts.value[index]
    if (!current) return false
    replaceDraft(index, current, { ...current, ...patch, updatedAt: new Date().toISOString() })
    return true
  }

  /** 同时提交跑团状态与时间线选择；回调负责计算完整的新局内状态，返回 undefined 表示拒绝操作。 */
  function commitSessionAndSelections(
    draftId: string,
    update: (draft: CharacterDraft, state: SessionState | undefined) => { selections: CharacterDraft['selections']; state: SessionState } | undefined,
  ): boolean {
    const current = drafts.value.find(draft => draft.id === draftId)
    if (!current) return false
    let previousState: SessionState | undefined
    let result: ReturnType<typeof update>
    try {
      previousState = SessionStateStorageService.load(draftId)
      result = update(current, previousState)
    } catch {
      return false
    }
    if (!result || result.state.draftId !== draftId) return false

    const next = { ...current, selections: result.selections, updatedAt: new Date().toISOString() }
    const nextDrafts = drafts.value.map(draft => draft.id === draftId ? next : draft)
    const snapshot = JSON.stringify(nextDrafts)
    try {
      SessionStateStorageService.save(result.state)
    } catch {
      return false
    }
    try {
      DraftStorageService.saveAll(nextDrafts)
    } catch {
      // localStorage 的单键 setItem 失败时不改变该键，只需恢复已写入的局内状态。
      try {
        if (previousState) SessionStateStorageService.save(previousState)
        else SessionStateStorageService.remove(draftId)
      } catch {
        // 存储可能持续不可用，仍保持 Pinia 中原有草稿。
      }
      return false
    }
    committedDrafts = snapshot
    removedIds.clear()
    drafts.value = nextDrafts
    return true
  }

  function updateManualEdits(manualEdits: CharacterManualEdits): void {
    updateDraft({ manualEdits })
  }

  function setStep(step: DraftStep): void {
    updateDraft({ currentStep: step })
  }

  function saveSelection(checkpointId: string, optionIds: readonly string[]): void {
    const draft = activeDraft.value
    if (!draft) return
    const nextSelection: ChoiceSelection = {
      checkpointId,
      optionIds,
      confirmedAt: new Date().toISOString(),
    }
    updateDraft({
      selections: [...draft.selections.filter((item) => item.checkpointId !== checkpointId), nextSelection],
    })
  }

  function invalidateSelections(checkpointIds: readonly string[], reason: string): void {
    const draft = activeDraft.value
    if (!draft) return
    const timestamp = new Date().toISOString()
    updateDraft({
      selections: draft.selections.map((selection) =>
        checkpointIds.includes(selection.checkpointId)
          ? { ...selection, invalidatedAt: timestamp, invalidatedReason: reason }
          : selection,
      ),
    })
  }

  function importDraft(raw: string): CharacterDraft {
    const imported = CharacterJsonService.importDraft(raw)
    if (!isRulesetOpen(imported.ruleset)) throw new CharacterImportError('ruleset-mismatch', UNOPENED_RULESET_MESSAGE)
    const draft = { ...imported, id: newId(), updatedAt: new Date().toISOString() }
    drafts.value.push(draft)
    activeDraftId.value = draft.id
    return draft
  }

  async function importPackage(file: Blob): Promise<CharacterDraft> {
    return importParsedPackage(await CharacterPackageService.inspect(file))
  }

  async function importParsedPackage(parsed: ParsedCharacterPackage): Promise<CharacterDraft> {
    if (!isRulesetOpen(parsed.draft.ruleset)) throw new CharacterPackageError(UNOPENED_RULESET_MESSAGE)
    const draft = await CharacterPackageService.saveParsed(parsed)
    try {
      DraftStorageService.saveAll([...drafts.value, draft])
    } catch {
      await CharacterMediaStorageService.removeMany(CharacterPackageService.mediaIds(draft.media)).catch(() => undefined)
      throw new CharacterPackageError('无法保存角色草稿，请检查本机存储空间后重试。')
    }
    drafts.value.push(draft)
    activeDraftId.value = draft.id
    return draft
  }

  function exportActiveDraft(): string | undefined {
    return activeDraft.value ? CharacterJsonService.exportDraft(activeDraft.value) : undefined
  }

  function exportLegacyDraft(id: string): void {
    const record = legacyDrafts.value.find((item) => item.id === id)
    if (!record) return
    CharacterJsonService.downloadRaw(JSON.stringify(record.raw, null, 2), `${record.name}-${record.id}-2024-backup.json`)
  }

  return {
    drafts,
    legacyDrafts,
    activeDraftId,
    activeDraft,
    derivedSummary,
    validationIssues,
    completion,
    createDraft,
    changeRuleset,
    duplicateAsRuleset,
    activateDraft,
    closeActiveDraft,
    deleteDraft,
    updateDraft,
    updateDraftById,
    commitSessionAndSelections,
    updateManualEdits,
    setStep,
    saveSelection,
    invalidateSelections,
    importDraft,
    importPackage,
    importParsedPackage,
    exportActiveDraft,
    exportLegacyDraft,
  }
})
