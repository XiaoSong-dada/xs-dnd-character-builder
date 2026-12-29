import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute, useRouter } from 'vue-router'

import { deriveCharacter, getFlexibleBonusGroups, getFlexibleBonusRule, getRaceAbilityBonuses } from '@/rules/derive'
import { getBackgroundAbilityBonuses, getOriginStepBlockers, isOriginStepComplete } from '@/rules/origins'
import { getRulesRepository } from '@/rules/repositories'
import { isCustomSourceId } from '@/rules/custom-content'
import { describeMissingCustomContent } from '@/features/custom-content/missing-content'
import { useCharacterPackageImport } from '@/features/custom-content/hooks/useCharacterPackageImport'
import { collectCharacterContent } from '@/rules/custom-content-package'
import { listMissingCustomRules } from '@/rules/custom-content-references'
import { useCustomContentStore } from '@/stores/custom-content'
import { getCheckpointSelectionBounds } from '@/rules/feats'
import { areBaseAbilitiesValid, areOriginAbilitiesWithinCap, clampDestinyCount, rollAbilityScoreSets, STANDARD_ARRAY_DEFAULT } from '@/rules/abilities'
import { getDependencyImpact, type DraftChange } from '@/rules/dependency'
import { hasBuildChoices } from '@/rules/draft-progress'
import { isSourceEnabled, normalizeEnabledSourceIds } from '@/rules/source-books'
import { buildTimelineForDraft } from '@/rules/timeline'
import { applyClassSpellSelections, applySpellbookReservationSelection, getSpellcastingScope, isSpellbookReservationCheckpoint, normalizeSpellSelectionBuckets, validateSpellSelections } from '@/rules/spellcasting'
import { getRequiredSpellAutoAddPlan } from '@/rules/option-prerequisites'
import {
  deleteInactiveSpellSelection,
  reconcileSpellSelections,
  restoreInactiveSpellSelection,
} from '@/rules/spell-selection-reconciliation'
import {
  getClassEntries,
  getClassSubclassId,
  getPrimaryClassId,
  getTotalLevel,
  getTotalLevelBounds,
  replaceClass,
  setClassSubclassId,
  setTotalLevel,
} from '@/rules/multiclass'
import { buildStartingEquipmentState, isStartingEquipmentComplete } from '@/rules/starting-equipment'
import { STEP_META, STEP_ORDER } from '@/views/character-builder/steps'
import { useLineageTransformation } from '@/views/character-builder/hooks/useLineageTransformation'
import { CharacterImportError, CharacterJsonService } from '@/services/character-json'
import { CharacterPackageService } from '@/services/character-package'
import { CustomContentStorageService } from '@/services/custom-content-storage'
import { useRulesRepository } from '@/hooks/useRulesRepository'
import { RulesetPreferenceService, resolveInitialRuleset } from '@/services/ruleset-preference'
import { randomIntegerInclusive, secureUint32 } from '@/services/dice-random'
import type { ExportDiagnostic } from '@/features/character-export/build-export-data'
import { useCharacterDraftsStore } from '@/stores/character-drafts'
import { useSessionAssistantStore } from '@/stores/session-assistant'
import { useOwlbearEmbed } from '@/hooks/useOwlbearEmbed'
import { downloadCharacterFile, openCharacterFileDownload } from '@/services/character-file-download'
import type {
  AbilityKey,
  AbilityMethod,
  AbilityScores,
  CharacterDraft,
  CharacterManualEdits,
  CurrencyWallet,
  DependencyImpact,
  DraftStep,
  InventoryEntry,
  InfusionAssignment,
  RulesetId,
  SpellSelections,
  StartingEquipmentSelection,
} from '@/types/character'
import type { ClassLevelEntry } from '@/types/multiclass'
import type { ChoiceCheckpoint } from '@/types/rules'

function isDraftStep(value: unknown): value is DraftStep {
  return typeof value === 'string' && STEP_ORDER.includes(value as DraftStep)
}

/** 时间线选择时对缺失必需法术的处理结果：可补选、或需引导到法术步骤。 */
interface RequiredSpellResolution {
  readonly spellSelections: SpellSelections
  readonly addedSpellNames: readonly string[]
  readonly blockedSpellNames: readonly string[]
}

/** 依赖影响确认弹窗的载荷（需求 §3，决策 D37／D43）。 */
interface PendingChange {
  readonly title: string
  readonly affected: readonly string[]
  readonly explicitAffected: readonly string[]
  readonly impact?: DependencyImpact
  readonly apply: () => void
  /** 「本次变更」摘要（总等级与各职业等级前后、移除与起始职业切换）。 */
  readonly summary?: readonly string[]
  /** 待定草稿：确认前不写库，仅用于在控件与弹窗中显示将要生效的值。 */
  readonly stagedDraft?: CharacterDraft
  /** 弹窗内继续 `±1`（决策 D43）：连续调整共用一个待定变更。 */
  readonly levelAdjust?: {
    readonly level: number
    readonly min: number
    readonly max: number
    readonly apply: (delta: 1 | -1) => void
  }
}

export function useCharacterBuilderPage() {
  const route = useRoute()
  const router = useRouter()
  const owlbearEmbed = useOwlbearEmbed(route)
  const embedQuery = () => owlbearEmbed.value ? { embed: 'owlbear' } : {}
  const customContentStore = useCustomContentStore()
  const store = useCharacterDraftsStore()
  const { drafts, legacyDrafts, activeDraft, derivedSummary, validationIssues, completion } = storeToRefs(store)
  const lineageTransformation = useLineageTransformation(activeDraft, store.updateDraft)
  const deleteError = ref('')
  const importError = ref('')
  const importNotice = ref('')
  const workshopReturnNotice = ref('')
  /** 新建默认版本（按本设备偏好解析，B00-02）；起点页 hero 与第一页共用。 */
  const defaultRuleset = ref<RulesetId>(resolveInitialRuleset().ruleset)
  /** 记忆版本尚未开放时的回退说明（Q-B09-1：第一页内联提示）。 */
  const rulesetFallbackNotice = ref<RulesetId>()
  /** 已有构筑时改用另一版本的待确认目标（B00-04：另建，不原地转换）。 */
  const rulesetRebuild = ref<RulesetId>()
  /** 按草稿版本取仓库（B09-02）：绑定、名称与校验均不得使用固定 2014 仓库。 */
  const repositoryFor = (draft: { readonly ruleset: RulesetId } | undefined) => getRulesRepository(draft?.ruleset ?? defaultRuleset.value)

  /**
   * 从内容工坊返回（`?enableSource=<id>`）：把刚保存的自定义扩展并入当前草稿的来源，
   * 让玩家回到第 2 步就能直接看到新内容（需求 Q14）。只加不删，不触发确认弹窗。
   */
  function applyWorkshopReturn(): void {
    const { enableSource, ...query } = route.query
    if (typeof enableSource !== 'string' || !isCustomSourceId(enableSource)) return
    const targetId = typeof query.draft === 'string' ? query.draft : undefined
    if (owlbearEmbed.value && (!targetId || !store.activateDraft(targetId))) {
      store.closeActiveDraft()
      workshopReturnNotice.value = '原角色草稿已不存在，请从列表选择角色。'
      void router.replace({ name: 'character-builder', query: embedQuery() })
      return
    }
    const draft = activeDraft.value
    if (draft && !draft.enabledSourceIds.includes(enableSource)) {
      store.updateDraft({
        enabledSourceIds: normalizeEnabledSourceIds([...draft.enabledSourceIds, enableSource], draft.ruleset),
      })
    }
    void router.replace({ name: 'character-builder', query })
  }
  const exportingFormat = ref<'pdf' | 'xlsx' | 'zip'>()
  const preparedFile = ref<File>()
  watch(() => activeDraft.value?.id, () => { preparedFile.value = undefined })
  const exportNotice = ref<{ readonly tone: 'warning' | 'error' | 'success'; readonly title: string; readonly message: string }>()
  const pendingChange = ref<PendingChange>()
  const reactiveRepository = useRulesRepository(() => activeDraft.value?.ruleset ?? defaultRuleset.value)
  const derived = computed(() => {
    const draft = activeDraft.value
    if (draft) {
      void reactiveRepository.value
      return deriveCharacter(draft)
    }
  })
  const missingExportContent = computed(() => activeDraft.value ? listMissingCustomRules(activeDraft.value, reactiveRepository.value) : [])
  const packageContent = computed(() => {
    const draft = activeDraft.value
    return draft ? collectCharacterContent(draft, customContentStore.bundleOf(draft.ruleset)) : undefined
  })
  const packageImport = useCharacterPackageImport((draft) => {
    syncRoute(draft)
    importNotice.value = missingNoticeOf(draft)
  }, (message) => { importError.value = message })
  /**
   * 第 3 步职业卡高亮：以职业分配解析出的**起始职业**为准。
   *
   * 不能直接用 `activeDraft.classId`：历史卡片可能已被旧缺陷写成「`classId` 与职业分配不一致」的
   * 撕裂态，此时高亮会与等级卡读数分叉（见 docs/rules.md 的职业字段一致性约定）。
   */
  const selectedClassId = computed(() => {
    const draft = activeDraft.value
    return draft ? getPrimaryClassId(draft) : undefined
  })
  const raceAbilityBonuses = computed(() => {
    const draft = activeDraft.value
    if (!draft) return {}
    return {
      ...getRaceAbilityBonuses(draft),
      ...getBackgroundAbilityBonuses(draft, getRulesRepository(draft.ruleset)),
    }
  })
  const raceFlexibleCount = computed(() => {
    const draft = activeDraft.value
    if (!draft) return 0
    const race = draft.raceId ? repositoryFor(draft).getRace(draft.raceId) : undefined
    const subrace = draft.subraceId ? repositoryFor(draft).getRace(draft.subraceId) : undefined
    const flexibleRule = getFlexibleBonusRule(race, subrace)
    return getFlexibleBonusGroups(flexibleRule, draft.raceAbilityBonusOptionId)?.reduce((sum, group) => sum + group.count, 0)
      ?? flexibleRule?.flexibleBonusCount ?? 0
  })
  const raceFlexibleGroups = computed(() => {
    const draft = activeDraft.value
    if (!draft) return undefined
    const race = draft.raceId ? repositoryFor(draft).getRace(draft.raceId) : undefined
    const subrace = draft.subraceId ? repositoryFor(draft).getRace(draft.subraceId) : undefined
    return getFlexibleBonusGroups(getFlexibleBonusRule(race, subrace), draft.raceAbilityBonusOptionId)
  })
  const raceFlexibleAlternatives = computed(() => {
    const draft = activeDraft.value
    if (!draft) return undefined
    const race = draft.raceId ? repositoryFor(draft).getRace(draft.raceId) : undefined
    const subrace = draft.subraceId ? repositoryFor(draft).getRace(draft.subraceId) : undefined
    return getFlexibleBonusRule(race, subrace)?.flexibleBonusAlternatives
  })
  const excludedRaceAbilityChoices = computed(() => {
    const draft = activeDraft.value
    if (!draft) return []
    const race = draft.raceId ? repositoryFor(draft).getRace(draft.raceId) : undefined
    const subrace = draft.subraceId ? repositoryFor(draft).getRace(draft.subraceId) : undefined
    return subrace?.excludedFlexibleAbilityKeys ?? race?.excludedFlexibleAbilityKeys ?? []
  })
  const step = computed(() => activeDraft.value?.currentStep ?? 'setup')
  const stepMeta = computed(() => STEP_META[step.value])
  const stepNumber = computed(() => Math.max(1, STEP_ORDER.indexOf(step.value) + 1))
  const timelineComplete = computed(() => {
    const draft = activeDraft.value
    if (!draft?.classId) return false
    const classRule = getRulesRepository(draft.ruleset).getClass(draft.classId)
    if (classRule?.status !== 'implemented') return true
    const timeline = buildTimelineForDraft(draft)
    return timeline.length > 0 && timeline.every((checkpoint) => {
      const selection = draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)
      const bounds = getCheckpointSelectionBounds(draft, checkpoint)
      const count = selection?.optionIds.length ?? 0
      return count >= bounds.min && count <= bounds.max
    })
  })
  /** 起源步骤未完成原因（与门禁同源，供起源页提示）。 */
  const originBlockers = computed(() => {
    const draft = activeDraft.value
    return draft ? getOriginStepBlockers(draft, repositoryFor(draft)) : []
  })
  /**
   * 第 3 步继续条件（决策 D6）：分配已完成即可继续，不要求玩家重做一次选择。
   * 未选职业时，只要总等级合法（分配控件已把总等级设为各职业等级之和）即可继续。
   */
  const allocationComplete = computed(() => {
    const draft = activeDraft.value
    if (!draft) return false
    const entries = getClassEntries(draft)
    const total = entries.reduce((sum, entry) => sum + entry.level, 0)
    if (total < 1 || total > 20) return false
    if (entries.length === 0) return true
    if (entries.some((entry) => entry.level < 1)) return false
    return total === draft.targetLevel
  })
  const canContinue = computed(() => {
    const draft = activeDraft.value
    if (!draft) return false
    if (step.value === 'class') return allocationComplete.value
    if (step.value === 'sources') return true
    // 起源完成判定与起源页提示、完成校验同源（B09-07）；不再使用 2014 的 background.languageChoices。
    if (step.value === 'origin') return isOriginStepComplete(draft, repositoryFor(draft))
    if (step.value === 'abilities') {
      return draft.raceAbilityChoices.length === raceFlexibleCount.value
        && areBaseAbilitiesValid(draft.baseAbilities, draft.abilityMethod, draft.ruleset)
        && areOriginAbilitiesWithinCap(draft.baseAbilities, raceAbilityBonuses.value)
    }
    if (step.value === 'timeline') return timelineComplete.value
    if (step.value === 'equipment') {
      return isStartingEquipmentComplete(draft) && !draft.equipmentNeedsReview
    }
    if (step.value === 'spells') return validateSpellSelections(draft)
    if (step.value === 'identity') return Boolean(draft.name.trim())
    if (step.value === 'validation') return !validationIssues.value.some((issue) => issue.severity === 'error')
    return true
  })

  function syncRoute(draft: CharacterDraft): void {
    void router.replace({ name: 'character-builder', query: { ...embedQuery(), draft: draft.id, step: draft.currentStep } })
  }

  function enterSession(): void {
    if (!owlbearEmbed.value || !activeDraft.value) return
    useSessionAssistantStore().selectDraft(activeDraft.value.id)
    void router.push({ name: 'session-assistant', query: embedQuery() })
  }

  function createDraft(): void {
    const resolved = resolveInitialRuleset()
    syncRoute(store.createDraft(resolved.ruleset))
    defaultRuleset.value = resolved.ruleset
    rulesetFallbackNotice.value = resolved.fellBack ? resolved.preferred : undefined
  }

  /** 第一页显式选择版本（B00-02）：无构筑可直接改；已有构筑走另建确认（B00-04）。 */
  function updateRuleset(value: RulesetId): void {
    const draft = store.activeDraft
    if (!draft || draft.ruleset === value) return
    if (hasBuildChoices(draft)) {
      rulesetRebuild.value = value
      return
    }
    if (!store.changeRuleset(value)) return
    RulesetPreferenceService.savePreferredRuleset(value)
    defaultRuleset.value = value
    rulesetFallbackNotice.value = undefined
  }

  /** 确认另建：新建目标版本角色并切换；原卡完整保留，不复制版本相关选择（Q-B09-2）。 */
  function confirmRulesetRebuild(): void {
    const value = rulesetRebuild.value
    if (!value) return
    rulesetRebuild.value = undefined
    const draft = store.duplicateAsRuleset(value)
    if (!draft) return
    RulesetPreferenceService.savePreferredRuleset(value)
    defaultRuleset.value = value
    rulesetFallbackNotice.value = undefined
    syncRoute(draft)
  }

  function cancelRulesetRebuild(): void {
    rulesetRebuild.value = undefined
  }

  function dismissRulesetFallbackNotice(): void {
    rulesetFallbackNotice.value = undefined
  }

  function openDraft(id: string): void {
    if (store.activateDraft(id) && store.activeDraft) {
      workshopReturnNotice.value = ''
      syncRoute(store.activeDraft)
    } else {
      workshopReturnNotice.value = '这份草稿无法打开，请从列表选择其他角色。'
    }
  }

  function returnToStart(): void {
    store.closeActiveDraft()
    void router.replace({ name: 'character-builder', query: embedQuery() })
  }

  function deleteDraft(id: string): void {
    const deletingActiveDraft = store.activeDraftId === id
    deleteError.value = ''
    if (!store.deleteDraft(id)) {
      deleteError.value = '请检查浏览器本地存储是否可用，刷新页面后重试。'
      return
    }
    if (deletingActiveDraft) void router.replace({ name: 'character-builder', query: embedQuery() })
  }

  /** 导入成功后：角色引用了本机不存在的自定义内容时给出提示（需求 R9）。 */
  function missingNoticeOf(draft: NonNullable<typeof store.activeDraft>): string {
    return describeMissingCustomContent(draft, (id) => Boolean(customContentStore.findEntry(draft.ruleset, id))).message
  }

  function importDraft(raw: string): void {
    try {
      importError.value = ''
      importNotice.value = ''
      const draft = store.importDraft(raw)
      syncRoute(draft)
      importNotice.value = missingNoticeOf(draft)
    } catch (error) {
      importError.value = error instanceof CharacterImportError ? error.message : '无法导入角色文件。'
    }
  }

  function setStep(next: DraftStep): void {
    store.setStep(next)
    if (store.activeDraft) syncRoute(store.activeDraft)
  }

  function nextStep(): void {
    if (!canContinue.value) return
    const next = STEP_ORDER[Math.min(STEP_ORDER.length - 1, STEP_ORDER.indexOf(step.value) + 1)]
    if (next) setStep(next)
  }

  function previousStep(): void {
    const previous = STEP_ORDER[Math.max(0, STEP_ORDER.indexOf(step.value) - 1)]
    if (previous) setStep(previous)
  }

  function requestChange(
    change: DraftChange,
    title: string,
    apply: () => void,
    additionalAffected: readonly string[] = [],
    options: {
      readonly alwaysConfirm?: boolean
      /** 等级／分配类变更的待定态：变更摘要、待定草稿与弹窗内续调（需求 §3，决策 D37／D43）。 */
      readonly staged?: () => Pick<PendingChange, 'summary' | 'stagedDraft' | 'levelAdjust'>
    } = {},
  ): void {
    const draft = activeDraft.value
    if (!draft) return
    const impact = getDependencyImpact(draft, change)
    const affected = [
      ...impact.invalidated.filter((checkpointId) =>
        draft.selections.some((selection) => selection.checkpointId === checkpointId && !selection.invalidatedAt)),
      ...additionalAffected,
    ]
    if (!affected.length && !options.alwaysConfirm) {
      apply()
      // 无需确认的变更会直接生效：此前挂着的待定变更已被取代，必须一并清掉，
      // 否则弹窗会停留在旧的待定值上（例如在确认弹窗里把等级调回已提交值）。
      pendingChange.value = undefined
      return
    }
    pendingChange.value = {
      title,
      affected,
      explicitAffected: additionalAffected,
      impact,
      apply,
      ...options.staged?.(),
    }
  }

  function confirmPendingChange(): void {
    const pending = pendingChange.value
    if (!pending) return
    pending.apply()
    pendingChange.value = undefined
  }

  function cancelPendingChange(): void {
    pendingChange.value = undefined
  }

  /** 待定草稿（决策 D37）：确认前由控件显示，确认或取消后清空。 */
  const stagedAllocationDraft = computed(() => pendingChange.value?.stagedDraft)
  /** 确认弹窗内的等级续调句柄（决策 D43）。 */
  const stagedLevelAdjust = computed(() => pendingChange.value?.levelAdjust)

  function updateSetup(targetLevel: number, abilityMethod: AbilityMethod): void {
    const draft = activeDraft.value
    const abilityPatch = draft
      && abilityMethod === 'standard-array'
      && !areBaseAbilitiesValid(draft.baseAbilities, 'standard-array', draft.ruleset)
      ? { baseAbilities: STANDARD_ARRAY_DEFAULT }
      : {}
    if (!draft || targetLevel === draft.targetLevel) {
      store.updateDraft({ targetLevel, abilityMethod, ...abilityPatch })
      return
    }
    const change = { kind: 'target-level', value: targetLevel } as const
    const archivedSpellCount = targetLevel < draft.targetLevel
      ? reconcileSpellSelections(draft, {
          nextClassId: draft.classId,
          nextSubclassId: draft.subclassId,
          nextTargetLevel: targetLevel,
          reason: 'level-reduced',
          invalidatedAt: new Date().toISOString(),
        }).archived.length
      : 0
    requestChange(change, '修改目标等级', () => {
      const impact = getDependencyImpact(draft, change)
      const spellReconciliation = targetLevel < draft.targetLevel
        ? reconcileSpellSelections(draft, {
            nextClassId: draft.classId,
            nextSubclassId: draft.subclassId,
            nextTargetLevel: targetLevel,
            reason: 'level-reduced',
            invalidatedAt: new Date().toISOString(),
          })
        : undefined
      store.invalidateSelections(impact.invalidated, `目标等级调整为${targetLevel}级`)
      store.updateDraft({
        targetLevel,
        abilityMethod,
        ...abilityPatch,
        ...(spellReconciliation ? {
          spellSelections: spellReconciliation.spellSelections,
          inactiveSpellSelections: spellReconciliation.inactiveSpellSelections,
        } : {}),
      })
    }, archivedSpellCount > 0 ? [`${archivedSpellCount} 项高等级法术将移入停用记录`] : [])
  }

  /** 角色完成后升级/降级引导条：升级提示补全新检查点，降级提示复查失效选择。 */
  const levelAdjustNotice = ref<{ tone: 'success' | 'warning'; message: string; step?: DraftStep }>()

  function buildLevelAdjustNotice(
    direction: 'up' | 'down',
    targetLevel: number,
    impact: DependencyImpact,
    archivedSpellCount = 0,
  ): { tone: 'success' | 'warning'; message: string; step?: DraftStep } {
    if (direction === 'up') {
      const added = impact.added ?? []
      const spellUpdates = impact.spellUpdates ?? []
      if (added.length === 0 && spellUpdates.length === 0) {
        return { tone: 'success', message: `等级已提升至 ${targetLevel} 级，派生数值已更新。` }
      }
      const message = added.length > 0
        ? `等级提升至 ${targetLevel} 级，请完成新增检查点：${added.map((item) => item.title).join('、')}${spellUpdates.length ? `；${spellUpdates.join('、')}` : ''}`
        : `等级提升至 ${targetLevel} 级，请完成：${spellUpdates.join('、')}`
      return {
        tone: 'success',
        message,
        step: added.length > 0 ? 'timeline' : 'spells',
      }
    }
    const invalidated = impact.invalidatedDetails ?? []
    const reviews = impact.reviews ?? []
    const parts = [
      ...invalidated.map((item) => item.title),
      ...(archivedSpellCount > 0 ? [`${archivedSpellCount} 项高等级法术已移入停用记录`] : []),
      ...reviews,
    ]
    return {
      tone: 'warning',
      message: parts.length
        ? `等级降至 ${targetLevel} 级，需复查：${parts.join('、')}`
        : `等级已降至 ${targetLevel} 级，派生数值已更新。`,
      step: archivedSpellCount > 0 ? 'spells' : 'timeline',
    }
  }

  /**
   * 角色卡调整后的引导（需求 §3，决策 D28—D30／D44）。
   *
   * 只在有待办项时写引导条（没有待补／待复查项就清掉上一条过期提示）；
   * **升级且存在待办项时直接跳到对应步骤**（timeline 优先于 spells），不再要求用户再点一次引导条；
   * 降级只提示复查、不跳转（避免把正在看角色卡的用户带走）。
   */
  function guideLevelAdjust(
    direction: 'up' | 'down',
    targetLevel: number,
    impact: DependencyImpact,
    archivedSpellCount: number,
    options: { readonly navigate?: boolean } = {},
  ): void {
    const notice = buildLevelAdjustNotice(direction, targetLevel, impact, archivedSpellCount)
    levelAdjustNotice.value = notice.step ? notice : undefined
    if (notice.step && direction === 'up' && options.navigate !== false) setStep(notice.step)
  }

  function dismissLevelAdjustNotice(): void {
    levelAdjustNotice.value = undefined
  }

  /** 角色完成后重新编辑：智能定位到需要处理的步骤，否则进入属性步骤。 */
  function startReedit(): void {
    const draft = activeDraft.value
    if (!draft) return
    if (!draft.classId) {
      setStep('setup')
      return
    }
    const timeline = buildTimelineForDraft(draft)
    const hasInvalidated = draft.selections.some((selection) => Boolean(selection.invalidatedAt))
    const hasIncompleteCheckpoint = timeline.some((checkpoint) => {
      const selection = draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)
      const bounds = getCheckpointSelectionBounds(draft, checkpoint)
      const count = selection?.optionIds.length ?? 0
      return count < bounds.min || count > bounds.max
    })
    if (hasInvalidated || hasIncompleteCheckpoint) {
      setStep('timeline')
      return
    }
    if (!validateSpellSelections(draft)) {
      setStep('spells')
      return
    }
    setStep('abilities')
  }

  /**
   * 应用职业与等级分配（MC-E02，决策 D2／D5／D6）。
   *
   * 由第 1 步、第 3 步与角色卡弹窗共用的 `ClassAllocationControl` 提交：
   * 走 `class-allocation` 依赖变更（旧分配 vs 新分配两条时间线求差），
   * 降级与移除职业时把失效选择标记失效、并把法术按归属归档到停用历史，不静默删除。
   *
   * 引导（需求 §3，决策 D28—D30／D44）：在角色卡步骤提交后必须把新增检查点／复查项告诉用户，
   * 并在**升级且有待办项时直接跳到对应步骤**；`navigate: false` 只用于内部需要「只提示不跳转」的场景。
   */
  function applyClassAllocation(nextDraft: CharacterDraft, options: { readonly navigate?: boolean } = {}): void {
    const draft = activeDraft.value
    if (!draft) return
    const classes = nextDraft.multiclass?.classes ?? []
    if (classes.length === 0) return
    const beforeTotal = draft.targetLevel
    const afterTotal = classes.reduce((sum, entry) => sum + entry.level, 0)
    const change = {
      kind: 'class-allocation',
      classes,
      levelOrder: nextDraft.multiclass?.levelOrder,
      enabled: nextDraft.multiclass?.enabled,
      primaryClassId: nextDraft.multiclass?.primaryClassId,
    } as const
    const beforeIds = new Set(getClassEntries(draft).map((entry) => entry.classId))
    const afterIds = new Set(classes.map((entry) => entry.classId))
    const removedClasses = [...beforeIds].filter((id) => !afterIds.has(id))
    // 起始职业（SC-A03）：取 `primaryClassId` 而不是 `classes[0]`——两者在允许切换起始职业后不再等价，
    // 而 `draft.classId`／`subclassId` 是装备步骤、兼容读取与导出共同依赖的字段。
    const primaryClassId = nextDraft.multiclass?.primaryClassId ?? classes[0]?.classId
    const nextPrimary = classes.find((entry) => entry.classId === primaryClassId) ?? classes[0]
    const primaryChanged = primaryClassId !== undefined && primaryClassId !== getPrimaryClassId(draft)
    const additionalAffected: string[] = []
    if (removedClasses.length > 0) {
      additionalAffected.push(`已移除职业：${removedClasses.map((id) => repositoryFor(draft).getClass(id)?.name ?? id).join('、')}`)
    }
    if (afterTotal < beforeTotal) additionalAffected.push('法术位与已知／准备法术（超出新等级的将移入停用记录）')
    const subclassChanged = getClassEntries(draft)
      .some((entry) => classes.find((item) => item.classId === entry.classId)?.subclassId !== entry.subclassId)
    if (subclassChanged) additionalAffected.push('子职及其特性选择')
    // 更换起始职业会改变 1 级生命值、起始装备与豁免熟练：确认摘要里必须显式列出。
    if (primaryChanged) additionalAffected.push('起始职业（1 级生命值、起始装备、豁免熟练）')

    requestChange(change, '调整职业与等级分配', () => {
      const impact = getDependencyImpact(draft, change)
      const targetSubclassId = nextPrimary?.subclassId
      const spellReconciliation = afterTotal < beforeTotal || removedClasses.length > 0
        ? reconcileSpellSelections(draft, {
            nextClassId: nextPrimary?.classId,
            nextSubclassId: targetSubclassId,
            nextTargetLevel: afterTotal,
            // 兼职口径（MC-D04）：按各职业自己的作用域核对，并把归属职业写进 sourceKey。
            nextMulticlass: nextDraft.multiclass,
            removedClassIds: removedClasses,
            reason: afterTotal < beforeTotal ? 'level-reduced' : 'source-removed',
            invalidatedAt: new Date().toISOString(),
          })
        : undefined
      const { subclassId: _previousSubclassId, ...rest } = draft
      const nextDraftForStorage: CharacterDraft = {
        ...rest,
        multiclass: nextDraft.multiclass,
        classId: nextPrimary?.classId,
        ...(targetSubclassId ? { subclassId: targetSubclassId } : {}),
        targetLevel: afterTotal,
        ...(spellReconciliation ? {
          spellSelections: spellReconciliation.spellSelections,
          inactiveSpellSelections: spellReconciliation.inactiveSpellSelections,
        } : {}),
      }
      store.updateDraft({
        ...nextDraftForStorage,
        // 分桶卫生：职业数变化后立刻回到自洽形态（单职业回顶层数组、裁掉已移除职业的分桶），
        // 否则会出现「界面读分桶、写入落顶层」而法术加删无效（见更新任务 §6.3）。
        spellSelections: normalizeSpellSelectionBuckets(nextDraftForStorage),
      })
      // 先写入新分配、再标记失效：`rest.selections` 是变更前的快照，顺序反过来会把
      // `invalidateSelections` 刚写下的 `invalidatedAt` 覆盖掉（实施期发现的既有缺陷，见更新任务 §6.3）。
      store.invalidateSelections(impact.invalidated, '职业与等级分配已调整')
      // 角色卡上的调整必须给出补全引导（需求 §3，决策 D28—D30）：
      // 第 1／3 步属于线性流程，后面本就会走到第 6 步，因此不在此处提示、也不跳转。
      if (step.value !== 'sheet') return
      const navigate = options.navigate ?? true
      if (primaryChanged) {
        const before = getPrimaryClassId(draft)
        levelAdjustNotice.value = {
          tone: 'warning',
          message: `已更换起始职业：${before ? repositoryFor(draft).getClass(before)?.name ?? before : '无'} → ${repositoryFor(draft).getClass(primaryClassId)?.name ?? primaryClassId}。1 级生命值与豁免熟练已按新起始职业重算；起始装备需在装备步骤重新选择。`,
          step: 'equipment',
        }
        // TODO(primary-class-equipment): 起始装备不会随起始职业变更重算（需求 §7.2），
        // 是否清空重建或标记需复核需单独决策；当前只在引导条里指向装备步骤。
        if (navigate) setStep('equipment')
        return
      }
      guideLevelAdjust(
        afterTotal >= beforeTotal ? 'up' : 'down',
        afterTotal,
        impact,
        spellReconciliation?.archived.length ?? 0,
        { navigate },
      )
    }, additionalAffected, {
      // 没有任何实际变化（例如滑杆松手回原位、重复点选当前值）：不弹确认，直接按原样应用，
      // 顺带让「没有待办项就清空过期引导条」的既有行为继续成立。
      alwaysConfirm: !isSameAllocation(draft, nextDraft),
      staged: () => ({
        summary: allocationSummary(draft, nextDraft, primaryChanged, removedClasses),
        stagedDraft: nextDraft,
        levelAdjust: buildStagedLevelAdjust(nextDraft, options),
      }),
    })
  }

  /** 分配前后是否完全一致（职业集合、各自等级与子职、兼职开关、起始职业）。 */
  function isSameAllocation(draft: CharacterDraft, nextDraft: CharacterDraft): boolean {
    const key = (entries: readonly ClassLevelEntry[]): string =>
      entries.map((entry) => `${entry.classId}:${entry.level}:${entry.subclassId ?? ''}`).join('|')
    return key(getClassEntries(draft)) === key(getClassEntries(nextDraft))
      && Boolean(draft.multiclass?.enabled) === Boolean(nextDraft.multiclass?.enabled)
      && getPrimaryClassId(draft) === (nextDraft.multiclass?.primaryClassId ?? getClassEntries(nextDraft)[0]?.classId)
  }

  /**
   * 「本次变更」摘要（需求 §3.1，决策 D37／D41）：总等级与各职业等级的前后变化、
   * 移除的职业与起始职业切换；明细与失效清单仍由确认弹窗的既有分区承担。
   */
  function allocationSummary(
    draft: CharacterDraft,
    nextDraft: CharacterDraft,
    primaryChanged: boolean,
    removedClassIds: readonly string[],
  ): readonly string[] {
    const name = (classId: string): string => repositoryFor(draft).getClass(classId)?.name ?? classId
    const beforeEntries = getClassEntries(draft)
    const beforeTotal = beforeEntries.reduce((sum, entry) => sum + entry.level, 0)
    const afterTotal = getClassEntries(nextDraft).reduce((sum, entry) => sum + entry.level, 0)
    const lines: string[] = [
      beforeTotal === afterTotal ? `总等级 ${afterTotal}（不变）` : `总等级 ${beforeTotal} → ${afterTotal}`,
    ]
    for (const entry of getClassEntries(nextDraft)) {
      const previous = beforeEntries.find((item) => item.classId === entry.classId)?.level
      if (previous === undefined) lines.push(`${name(entry.classId)} 新增 ${entry.level} 级`)
      else if (previous !== entry.level) lines.push(`${name(entry.classId)} ${previous} → ${entry.level} 级`)
    }
    for (const classId of removedClassIds) {
      const previous = beforeEntries.find((item) => item.classId === classId)?.level
      lines.push(previous === undefined ? `${name(classId)} 移除` : `${name(classId)} ${previous} → 移除`)
    }
    if (primaryChanged) {
      lines.push(`起始职业：${name(getPrimaryClassId(draft) ?? '')} → ${name(nextDraft.multiclass?.primaryClassId ?? '')}`)
    }
    return lines
  }

  /** 弹窗内继续 `±1` 的句柄（需求 §3.1.1，决策 D43）：重建同一个待定变更，弹窗不关闭。 */
  function buildStagedLevelAdjust(
    staged: CharacterDraft,
    options: { readonly navigate?: boolean },
  ): NonNullable<PendingChange['levelAdjust']> {
    const bounds = getTotalLevelBounds(staged)
    return {
      level: getTotalLevel(staged),
      min: bounds.min,
      max: bounds.max,
      apply: (delta) => {
        const result = setTotalLevel(staged, getTotalLevel(staged) + delta)
        if (!result.ok) return
        applyClassAllocation(result.draft, options)
      },
    }
  }

  /** 确认弹窗内的 `±1`（决策 D43）；由页面模板调用，避免模板里做可选链判断。 */
  function adjustStagedLevel(delta: 1 | -1): void {
    pendingChange.value?.levelAdjust?.apply(delta)
  }

  /**
   * 第 1 步的等级分配：未选职业时只改目标等级（走轻量的 `target-level` 路径），已选职业时走分配变更。
   */
  function applyAllocationFromSetup(nextDraft: CharacterDraft, abilityMethod: AbilityMethod): void {
    const draft = activeDraft.value
    if (!draft) return
    if (getClassEntries(nextDraft).length === 0) {
      updateSetup(Math.max(1, nextDraft.targetLevel ?? 1), abilityMethod)
      return
    }
    if (abilityMethod === draft.abilityMethod) {
      applyClassAllocation(nextDraft)
      return
    }
    store.updateDraft({ abilityMethod })
    applyClassAllocation(nextDraft)
  }

  /**
   * 等级类变更的提交（滑杆、`＋/－`、等级表格选值；需求 §3／§5）。
   *
   * 与结构类变更（增删职业、起始职业、关闭兼职）走同一个 `class-allocation` 影响计算与确认弹窗
   * （决策 D37：一律「选值 → 确认 → 应用」），**升级后直接跳到需要处理的步骤**（决策 D44，修订 D29／D43：
   * 不再要求用户再点一次引导条）；降级仍只出复查引导条、不跳转。
   */
  function applyTotalLevel(nextDraft: CharacterDraft, abilityMethod?: AbilityMethod): void {
    const draft = activeDraft.value
    if (!draft) return
    if (getClassEntries(nextDraft).length === 0) {
      updateSetup(Math.max(1, nextDraft.targetLevel ?? 1), abilityMethod ?? draft.abilityMethod)
      return
    }
    applyClassAllocation(nextDraft)
  }

  /**
   * 换职业（第 3 步职业卡点选）。
   *
   * 语义（归档需求 §6.2）：**整体替换**——所选职业承载原总等级并成为起始职业，旧职业作废、
   * 职业分配（`multiclass`）同步重建为单一条目，装备按新起始职业重建，法术整体移入停用记录。
   *
   * 守卫用 `getPrimaryClassId` 而不是 `draft.classId`：历史卡片可能存在「`classId` 与分配不一致」的
   * 撕裂态（旧实现只写 `classId`），按分配解析才能保证点选当前起始职业时不被误判为「无变化」。
   */
  function selectClass(classId: string): void {
    const draft = activeDraft.value
    if (!draft || getPrimaryClassId(draft) === classId) return
    const next = replaceClass(draft, classId)
    if (!next.ok) return
    const change = { kind: 'class', value: classId } as const
    const previousClasses = getClassEntries(draft)
    const total = getTotalLevel(next.draft)
    const hadSpells = Object.values(draft.spellSelections).some((ids) => ids.length > 0)
    const nextClassName = repositoryFor(draft).getClass(classId)?.name ?? classId
    requestChange(change, '更换职业', () => {
      const impact = getDependencyImpact(draft, change)
      const spellReconciliation = reconcileSpellSelections(draft, {
        nextClassId: classId,
        nextSubclassId: undefined,
        nextTargetLevel: total,
        // 兼职口径（MC-D04）：被作废的职业按各自作用域归档法术，停用记录能看出是哪个职业丢的。
        nextMulticlass: next.draft.multiclass,
        removedClassIds: previousClasses.map((entry) => entry.classId).filter((id) => id !== classId),
        reason: 'class-changed',
        invalidatedAt: new Date().toISOString(),
      })
      const equipment = buildStartingEquipmentState({ ...next.draft, startingEquipmentSelections: [] })
      const stored: CharacterDraft = {
        ...next.draft,
        // `updateDraft` 是浅合并：`replaceClass` 用解构移除了 `subclassId`，不显式写回就不会被清掉。
        subclassId: undefined,
        startingEquipmentSelections: [],
        inventory: equipment.inventory,
        currency: equipment.currency,
        equipmentNeedsReview: false,
        spellSelections: spellReconciliation.spellSelections,
        inactiveSpellSelections: spellReconciliation.inactiveSpellSelections,
      }
      // 先写入（`stored` 携带变更前的 selections 快照）、再标记失效：顺序反了会把
      // `invalidateSelections` 刚写下的 `invalidatedAt` 覆盖掉（与 `applyClassAllocation` 同一原因）。
      store.updateDraft({ ...stored, spellSelections: normalizeSpellSelectionBuckets(stored) })
      store.invalidateSelections(impact.invalidated, '更换职业后需要重新确认')
    }, [
      ...(previousClasses.length > 1
        ? [`职业与等级分配（将重建为单一职业：${nextClassName} ${total} 级）`]
        : []),
      ...(draft.inventory.some((entry) => entry.sourceKind === 'class') ? ['职业起始装备'] : []),
      ...(hadSpells ? ['法术选择（将移入停用记录，可在法术步骤查看）'] : []),
    ])
  }

  function sourceChangeAffectedContent(draft: CharacterDraft, enabledSourceIds: readonly string[]): readonly string[] {
    const affected: string[] = []
    const repository = repositoryFor(draft)
    const add = (label: string, rule: { readonly sourceIds: readonly string[] } | undefined): void => {
      if (rule && !isSourceEnabled(rule.sourceIds, enabledSourceIds, repository)) affected.push(label)
    }
    add(`职业：${draft.classId ? repositoryFor(draft).getClass(draft.classId)?.name ?? draft.classId : ''}`, draft.classId ? repositoryFor(draft).getClass(draft.classId) : undefined)
    add(`子职：${draft.subclassId ? repositoryFor(draft).getSubclass(draft.subclassId)?.name ?? draft.subclassId : ''}`, draft.subclassId ? repositoryFor(draft).getSubclass(draft.subclassId) : undefined)
    add(`种族：${draft.raceId ? repositoryFor(draft).getRace(draft.raceId)?.name ?? draft.raceId : ''}`, draft.raceId ? repositoryFor(draft).getRace(draft.raceId) : undefined)
    add(`子种族：${draft.subraceId ? repositoryFor(draft).getRace(draft.subraceId)?.name ?? draft.subraceId : ''}`, draft.subraceId ? repositoryFor(draft).getRace(draft.subraceId) : undefined)
    add(`背景：${draft.backgroundId ? repositoryFor(draft).getBackground(draft.backgroundId)?.name ?? draft.backgroundId : ''}`, draft.backgroundId ? repositoryFor(draft).getBackground(draft.backgroundId) : undefined)
    add(`背景变体：${draft.backgroundVariantId ? repositoryFor(draft).getBackground(draft.backgroundVariantId)?.name ?? draft.backgroundVariantId : ''}`, draft.backgroundVariantId ? repositoryFor(draft).getBackground(draft.backgroundVariantId) : undefined)
    for (const selection of draft.selections.filter((item) => !item.invalidatedAt)) {
      for (const optionId of selection.optionIds) {
        const option = repositoryFor(draft).getOption(optionId)
        add(`选择：${option?.name ?? optionId}`, option)
      }
    }
    const spellIds = Object.values(draft.spellSelections).flat()
    for (const spellId of new Set(spellIds)) {
      const spell = repositoryFor(draft).getSpell(spellId)
      add(`法术：${spell?.name ?? spellId}`, spell)
    }
    for (const entry of draft.inventory) {
      const item = repositoryFor(draft).getEquipment(entry.itemId)
      add(`物品：${item?.name ?? entry.itemId}`, item)
    }
    return [...new Set(affected.filter((item) => !item.endsWith('：')))]
  }

  /** 跳转到内容工坊：带上来源步骤的规则集与返回标记（保存扩展后自动回到这里）。 */
  function openWorkshop(): void {
    const draft = activeDraft.value
    void router.push({
      name: 'workshop',
      query: {
        ...embedQuery(),
        from: 'character-builder',
        ruleset: draft?.ruleset ?? defaultRuleset.value,
        ...(owlbearEmbed.value && draft ? { draft: draft.id, step: 'sources' } : {}),
      },
    })
  }

  function openWorkshopFromExport(): void {
    const draft = activeDraft.value
    if (!draft) return
    void router.push({
      name: 'workshop',
      query: { ...embedQuery(), from: 'character-builder', ruleset: draft.ruleset, draft: draft.id, step: 'sheet' },
    })
  }

  function updateSources(sourceIds: readonly string[]): void {
    const draft = activeDraft.value
    if (!draft) return
    const normalized = normalizeEnabledSourceIds(sourceIds, draft.ruleset)
    if (normalized.length === draft.enabledSourceIds.length && normalized.every((id) => draft.enabledSourceIds.includes(id))) return
    const affected = sourceChangeAffectedContent(draft, normalized)
    const apply = () => store.updateDraft({ enabledSourceIds: normalized })
    if (!affected.length) {
      apply()
      return
    }
    pendingChange.value = { title: '调整扩展书', affected, explicitAffected: [], apply }
  }

  function selectRace(id: string): void {
    const draft = activeDraft.value
    if (!draft || draft.raceId === id) return
    const change = { kind: 'race', value: id } as const
    requestChange(change, '更换种族', () => {
      const impact = getDependencyImpact(draft, change)
      store.invalidateSelections(impact.invalidated, '更换种族后需要重新确认')
      store.updateDraft({ raceId: id, subraceId: undefined, raceAbilityChoices: [], raceAbilityBonusOptionId: undefined, raceSkillChoices: [], raceToolChoice: undefined, raceToolChoices: undefined })
    })
  }

  function selectSubrace(id: string | undefined): void {
    const draft = activeDraft.value
    if (!draft || draft.subraceId === id) return
    const change = { kind: 'subrace', value: id } as const
    requestChange(change, '更换子种族', () => {
      const impact = getDependencyImpact(draft, change)
      store.invalidateSelections(impact.invalidated, '更换子种族后需要重新确认')
      store.updateDraft({ subraceId: id, raceAbilityChoices: [], raceAbilityBonusOptionId: undefined, raceSkillChoices: [], raceToolChoice: undefined, raceToolChoices: undefined })
    })
  }

  function selectBackground(id: string): void {
    const draft = activeDraft.value
    const background = repositoryFor(draft).getBackground(id)
    if (!draft || draft.backgroundId === id) return
    const change = { kind: 'background', value: id, previousValue: draft.backgroundId } as const
    const apply = () => {
      // 换背景后旧背景的起源专长选择不再适用（H1）：先标失效，再写入新背景。
      const impact = getDependencyImpact(draft, change)
      store.invalidateSelections(impact.invalidated, '更换背景后需要重新确认起源专长')
      const previousId = draft.backgroundVariantId ?? draft.backgroundId
      const previousGroups = previousId ? repositoryFor(draft).getBackgroundStartingEquipment(previousId)?.groups : undefined
      const startingEquipmentSelections = draft.startingEquipmentSelections.filter(selection => !previousGroups?.some(group => group.id === selection.groupId))
      const equipment = buildStartingEquipmentState({ ...draft, backgroundId: id, backgroundVariantId: undefined, startingEquipmentSelections })
      store.updateDraft({
        backgroundId: id,
        startingEquipmentSelections,
        backgroundVariantId: undefined,
        backgroundSkillIds: background?.skillIds ?? [],
        backgroundToolIds: background?.toolIds ?? [],
        languages: [],
        inventory: equipment.inventory,
        currency: equipment.currency,
      })
    }
    requestChange(
      change,
      '更换背景',
      apply,
      draft.inventory.some((entry) => entry.sourceKind === 'background') ? ['背景固定装备与起始金币'] : [],
    )
  }

  function selectBackgroundVariant(id: string | undefined): void {
    const draft = activeDraft.value
    if (!draft || draft.backgroundVariantId === id) return
    const equipment = buildStartingEquipmentState({ ...draft, backgroundVariantId: id })
    store.updateDraft({
      backgroundVariantId: id,
      inventory: equipment.inventory,
      currency: equipment.currency,
    })
  }

  /**
   * 时间线写入前补选缺失的必需戏法。
   *
   * 典型场景：第一次车卡时法术步骤在时间线之后，邪术师选「苦痛魔爆」时还没选「魔能爆」。
   * 若职业戏法名额仍有余量，直接把必需戏法写进该职业的法术选择，让当前点击一次完成；
   * 名额不足或必需法术不是可选戏法时不写入，返回阻塞项，由调用方引导到法术步骤调整。
   */
  function resolveRequiredSpellsForTimelineSelection(
    draft: CharacterDraft,
    checkpoint: ChoiceCheckpoint | undefined,
    previousOptionIds: readonly string[],
    nextOptionIds: readonly string[],
  ): RequiredSpellResolution {
    const repository = repositoryFor(draft)
    const addedOptionIds = nextOptionIds.filter((optionId) => !previousOptionIds.includes(optionId))
    const addedSpellNames: string[] = []
    const blockedSpellNames: string[] = []
    let currentDraft = draft
    for (const optionId of addedOptionIds) {
      const option = repository.getOption(optionId) ?? repository.getFeat(optionId)
      if (!option?.requiredSpellIds?.length) continue
      const plan = getRequiredSpellAutoAddPlan(option, {
        draft: currentDraft,
        repository,
        classId: checkpoint?.classId,
      })
      if (plan.blockedSpellIds.length > 0) {
        blockedSpellNames.push(...plan.blockedSpellIds.map((id) => repository.getSpell(id)?.name ?? id))
        continue
      }
      if (plan.autoAddSpellIds.length === 0 || !plan.classId) continue
      const scope = getSpellcastingScope(currentDraft, plan.classId)
      if (!scope) {
        blockedSpellNames.push(...plan.autoAddSpellIds.map((id) => repository.getSpell(id)?.name ?? id))
        continue
      }
      const spellSelections = applyClassSpellSelections(currentDraft, plan.classId, {
        ...scope.selections,
        cantripIds: [...scope.selections.cantripIds, ...plan.autoAddSpellIds],
      })
      currentDraft = { ...currentDraft, spellSelections }
      addedSpellNames.push(...plan.autoAddSpellIds.map((id) => repository.getSpell(id)?.name ?? id))
    }
    if (blockedSpellNames.length > 0) {
      return { spellSelections: draft.spellSelections, addedSpellNames: [], blockedSpellNames }
    }
    return { spellSelections: currentDraft.spellSelections, addedSpellNames, blockedSpellNames }
  }

  function saveTimelineSelection(checkpointId: string, optionIds: readonly string[]): void {
    const current = activeDraft.value
    if (!current) return
    const checkpoint = buildTimelineForDraft(current).find((item) => item.id === checkpointId)
    const previousOptionIds = current.selections
      .find((item) => item.checkpointId === checkpointId && !item.invalidatedAt)?.optionIds ?? []
    const requiredSpells = resolveRequiredSpellsForTimelineSelection(current, checkpoint, previousOptionIds, optionIds)
    if (requiredSpells.blockedSpellNames.length > 0) {
      levelAdjustNotice.value = {
        tone: 'warning',
        message: `戏法名额已满或需手动补选${requiredSpells.blockedSpellNames.join('、')}：请先在法术步骤调整，再返回时间线选择「${checkpoint?.title ?? '该祈唤'}」。`,
        step: 'spells',
      }
      setStep('spells')
      return
    }
    if (requiredSpells.spellSelections !== current.spellSelections) {
      store.updateDraft({ spellSelections: requiredSpells.spellSelections })
    }
    if (isSpellbookReservationCheckpoint(checkpointId)) {
      const reconciled = applySpellbookReservationSelection(activeDraft.value ?? current, checkpointId, optionIds)
      store.updateDraft(reconciled)
    } else {
      store.saveSelection(checkpointId, optionIds)
    }
    if (requiredSpells.addedSpellNames.length > 0) {
      levelAdjustNotice.value = {
        tone: 'success',
        message: `已自动习得戏法${requiredSpells.addedSpellNames.join('、')}；如需更换戏法，可在法术步骤调整。`,
        step: 'spells',
      }
    }
    const draft = activeDraft.value
    if (!draft?.classId) return
    if (checkpoint?.kind !== 'subclass') return
    // 子职必须同时写「职业分配条目」与「起始职业兼容字段」：第 8 步施法作用域、时间线子职特性
    // 都按条目读，只写顶层会让奥法骑士等子职级施法被判为「无需配置法术」（rules.md 字段一致性）。
    const classId = checkpoint.classId ?? draft.classId
    const next = setClassSubclassId(draft, classId, optionIds[0])
    if (!next.ok) return
    const primaryClassId = getPrimaryClassId(next.draft)
    store.updateDraft({
      ...next.draft,
      classId: primaryClassId,
      subclassId: primaryClassId ? getClassSubclassId(next.draft, primaryClassId) : undefined,
    })
  }

  function updateEquipment(
    startingEquipmentSelections: readonly StartingEquipmentSelection[],
    inventory: readonly InventoryEntry[],
    currency: CurrencyWallet,
  ): void {
    store.updateDraft({
      startingEquipmentSelections,
      inventory,
      currency,
      equipmentNeedsReview: false,
    })
  }

  function updateInventory(inventory: readonly InventoryEntry[]): void {
    store.updateDraft({ inventory })
  }

  function updateInfusions(infusionAssignments: readonly InfusionAssignment[]): void {
    store.updateDraft({ infusionAssignments })
  }

  function updateAdventureGold(adventureGold: number): void {
    store.updateDraft({ adventureGold })
  }

  function updateSpells(value: SpellSelections): void {
    store.updateDraft({ spellSelections: value })
  }

  function restoreInactiveSpell(inactiveId: string): void {
    const draft = activeDraft.value
    if (!draft) return
    const restored = restoreInactiveSpellSelection(draft, inactiveId)
    if (restored) store.updateDraft(restored)
  }

  function deleteInactiveSpell(inactiveId: string): void {
    const draft = activeDraft.value
    if (!draft) return
    store.updateDraft({ inactiveSpellSelections: deleteInactiveSpellSelection(draft, inactiveId) })
  }

  async function importPackage(file: File): Promise<void> {
    importError.value = ''
    importNotice.value = ''
    await packageImport.open(file)
  }

  function updateManualEdits(value: CharacterManualEdits): void {
    store.updateManualEdits(value)
  }

  function updateIdentity(value: Pick<CharacterDraft, 'name' | 'alignment' | 'notes'>): void {
    store.updateDraft(value)
  }

  function updateAbilities(value: AbilityScores): void {
    store.updateDraft({ baseAbilities: value })
  }

  /**
   * 第 5 步「自定义属性」的天命掷骰。
   *
   * 随机源从 `services/dice-random` 注入，`rules/abilities` 保持框架无关；
   * 「天命次数」与「掷出的数组」都作为原始选择写进草稿，刷新与 JSON／ZIP 往返后仍在。
   */
  const destinyCount = computed(() => activeDraft.value?.abilityDestiny?.count ?? 1)
  const destinyRolls = computed<readonly (readonly number[])[]>(
    () => activeDraft.value?.abilityDestiny?.rolls ?? [],
  )
  const destinyError = ref('')

  function rollDestiny(count: number): readonly (readonly number[])[] | undefined {
    try {
      destinyError.value = ''
      return rollAbilityScoreSets(count, (minimum, maximum) => randomIntegerInclusive(minimum, maximum, secureUint32))
    } catch (error) {
      destinyError.value = error instanceof Error
        ? `${error.message}请刷新页面后重试；当前结果沿用上一次记录。`
        : '生成天命随机点数失败，请刷新页面后重试。'
      return undefined
    }
  }

  function updateDestinyCount(value: number): void {
    const count = clampDestinyCount(value)
    const rolls = rollDestiny(count)
    store.updateDraft({ abilityDestiny: { count, ...(rolls ? { rolls } : {}) } })
  }

  /** 次数不变时重掷：用于「重新掷骰」，也用于重新打开草稿时补齐缺失的掷骰结果。 */
  function rerollDestiny(): void {
    updateDestinyCount(destinyCount.value)
  }

  // 打开草稿或进入第 5 步时，若记录了天命次数但还没有掷骰结果（例如换设备后首次打开），补掷一次。
  watch([step, destinyCount, destinyRolls], () => {
    if (step.value !== 'abilities') return
    if (activeDraft.value?.abilityMethod !== 'custom') return
    if (destinyRolls.value.length > 0) return
    rerollDestiny()
  }, { immediate: true })

  function updateRaceAbilityChoices(value: readonly AbilityKey[]): void {
    store.updateDraft({ raceAbilityChoices: value })
  }

  function updateRaceAbilityBonusOption(id: string): void {
    if (!raceFlexibleAlternatives.value?.some((option) => option.id === id)) return
    store.updateDraft({ raceAbilityBonusOptionId: id })
  }

  function exportDraft(): void {
    const draft = activeDraft.value
    if (!draft || exportingFormat.value) return
    if (owlbearEmbed.value) {
      exportNotice.value = undefined
      downloadInEmbed([CharacterJsonService.exportDraft(draft)], `${draft.name.trim() || 'dnd-character'}-${draft.id}.json`, 'application/json')
      return
    }
    CharacterJsonService.downloadDraft(draft)
  }

  function downloadInEmbed(parts: BlobPart[], name: string, type: string): void {
    const file = new File(parts, name, { type })
    preparedFile.value = file
    downloadCharacterFile(file)
  }

  function downloadInNewTab(): void {
    if (!preparedFile.value || openCharacterFileDownload(preparedFile.value)) return
    exportNotice.value = { tone: 'error', title: '无法打开下载页', message: '请允许弹出窗口后重试。' }
  }

  async function exportPackage(includeContent = false): Promise<void> {
    const draft = activeDraft.value
    if (!draft || exportingFormat.value) return
    exportingFormat.value = 'zip'
    preparedFile.value = undefined
    exportNotice.value = undefined
    try {
      const selection = includeContent ? packageContent.value : undefined
      const payload = selection?.count
        ? CustomContentStorageService.exportJson({ ...customContentStore.state, [draft.ruleset]: selection.bundle }, draft.ruleset)
        : undefined
      if (owlbearEmbed.value) {
        const bytes = await CharacterPackageService.build(draft, payload)
        downloadInEmbed([bytes as BlobPart], `${draft.name.trim() || 'dnd-character'}-${draft.id}.zip`, 'application/zip')
      } else {
        await CharacterPackageService.download(draft, payload)
      }
      exportNotice.value = {
        tone: selection?.missing.length ? 'warning' : 'success',
        title: '完整角色包导出完成',
        message: selection?.missing.length ? `角色包已下载。本机缺少 ${selection.missing.length} 项自定义内容。`
          : payload ? `角色包已下载，含 ${selection?.count} 项自定义内容。` : '角色包已生成并开始下载。',
      }
    } catch (error) {
      exportNotice.value = { tone: 'error', title: '角色包导出失败', message: exportErrorMessage(error) }
    } finally {
      exportingFormat.value = undefined
    }
  }

  function diagnosticSummary(diagnostics: readonly ExportDiagnostic[]): string {
    const warnings = [...new Set(diagnostics.filter((item) => item.severity === 'warning').map((item) => item.message))]
    return warnings.length ? warnings.join('；') : ''
  }

  function blockingMessage(diagnostics: readonly ExportDiagnostic[]): string | undefined {
    const first = diagnostics.find((item) => item.severity === 'error')
    return first?.message
  }

  function exportErrorMessage(error: unknown): string {
    return error instanceof Error && error.message ? error.message : '导出失败，请稍后重试。'
  }

  /** PDF 角色卡导出：统一模型 → 三页 AcroForm 模板 → 诊断 → 下载。 */
  async function exportPdf(): Promise<void> {
    const draft = activeDraft.value
    const currentDerived = derived.value
    if (!draft || !currentDerived || exportingFormat.value) return
    exportingFormat.value = 'pdf'
    preparedFile.value = undefined
    exportNotice.value = undefined
    try {
      const [{ buildCharacterExportModel }, { buildCharacterSheetPdf, downloadPdf }] = await Promise.all([
        import('@/features/character-export/build-export-data'),
        import('@/services/export-pdf'),
      ])
      const model = buildCharacterExportModel(draft, currentDerived)
      const modelBlocker = blockingMessage(model.diagnostics)
      if (modelBlocker) throw new Error(modelBlocker)
      const result = await buildCharacterSheetPdf(model)
      const blocker = blockingMessage(result.diagnostics)
      if (blocker) throw new Error(blocker)
      const filename = `${draft.name.trim() || 'dnd-character'}-dnd5e.pdf`
      if (owlbearEmbed.value) downloadInEmbed([result.bytes as BlobPart], filename, 'application/pdf')
      else await downloadPdf(result.bytes, filename)
      const warning = diagnosticSummary(result.diagnostics)
      exportNotice.value = warning ? { tone: 'warning', title: 'PDF 已导出，但有内容省略', message: warning } : { tone: 'success', title: 'PDF 导出完成', message: '三页角色卡已生成并开始下载。' }
    } catch (error) {
      exportNotice.value = { tone: 'error', title: 'PDF 导出失败', message: exportErrorMessage(error) }
    } finally {
      exportingFormat.value = undefined
    }
  }

  async function exportXlsx(): Promise<void> {
    const draft = activeDraft.value
    const currentDerived = derived.value
    if (!draft || !currentDerived || exportingFormat.value) return
    exportingFormat.value = 'xlsx'
    preparedFile.value = undefined
    exportNotice.value = undefined
    try {
      const [{ buildCharacterExportModel }, { downloadXlsx, fillCharacterSheetTemplate, loadCharacterSheetTemplate }] = await Promise.all([
        import('@/features/character-export/build-export-data'),
        import('@/services/export-xlsx'),
      ])
      const model = buildCharacterExportModel(draft, currentDerived)
      const modelBlocker = blockingMessage(model.diagnostics)
      if (modelBlocker) throw new Error(modelBlocker)
      const templateId = draft.ruleset === '5e-2024' ? '2024' : '2014'
      const template = await loadCharacterSheetTemplate(templateId)
      const result = fillCharacterSheetTemplate(template, model, templateId)
      const blocker = blockingMessage(result.diagnostics)
      if (blocker) throw new Error(blocker)
      const filename = `${draft.name.trim() || 'dnd-character'}-dnd5e.xlsx`
      if (owlbearEmbed.value) downloadInEmbed([result.bytes as BlobPart], filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      else downloadXlsx(result.bytes, filename)
      const warning = diagnosticSummary(result.diagnostics)
      exportNotice.value = warning ? { tone: 'warning', title: 'XLSX 已导出，但有内容省略', message: warning } : { tone: 'success', title: 'XLSX 导出完成', message: '自动计算角色卡已校验并开始下载。' }
    } catch (error) {
      exportNotice.value = { tone: 'error', title: 'XLSX 导出失败', message: exportErrorMessage(error) }
    } finally {
      exportingFormat.value = undefined
    }
  }

  onMounted(() => {
    const draftId = typeof route.query.draft === 'string' ? route.query.draft : undefined
    if (draftId && store.activateDraft(draftId)) {
      const routeStep = route.query.step
      if (isDraftStep(routeStep) && routeStep !== store.activeDraft?.currentStep) store.setStep(routeStep)
    } else if (draftId) {
      store.closeActiveDraft()
      workshopReturnNotice.value = '这份草稿无法打开，请从列表选择其他角色。'
    }
    applyWorkshopReturn()
  })

  watch(
    () => [route.query.draft, route.query.step] as const,
    ([draftId, routeStep]) => {
      if (typeof draftId === 'string' && draftId !== store.activeDraftId) store.activateDraft(draftId)
      if (isDraftStep(routeStep) && routeStep !== store.activeDraft?.currentStep) store.setStep(routeStep)
    },
  )

  return {
    missingExportContent,
    packageContent,
    packageImport,
    openWorkshopFromExport,
    owlbearEmbed,
    enterSession,
    workshopReturnNotice,
    preparedFile,
    downloadInNewTab,
    title: '辅助车卡',
    lineageTransformation,
    drafts,
    legacyDrafts,
    activeDraft,
    derived,
    selectedClassId,
    raceAbilityBonuses,
    raceFlexibleCount,
    raceFlexibleGroups,
    raceFlexibleAlternatives,
    excludedRaceAbilityChoices,
    derivedSummary,
    validationIssues,
    completion,
    deleteError,
    importError,
    importNotice,
    exportingFormat,
    exportNotice,
    pendingChange,
    step,
    stepMeta,
    stepNumber,
    canContinue,
    originBlockers,
    createDraft,
    defaultRuleset,
    rulesetFallbackNotice,
    rulesetRebuild,
    dismissRulesetFallbackNotice,
    updateRuleset,
    confirmRulesetRebuild,
    cancelRulesetRebuild,
    openDraft,
    returnToStart,
    deleteDraft,
    importDraft,
    importPackage,
    nextStep,
    previousStep,
    setStep,
    updateSetup,
    applyClassAllocation,
    applyAllocationFromSetup,
    applyTotalLevel,
    updateSources,
    openWorkshop,
    selectClass,
    selectRace,
    selectSubrace,
    selectBackground,
    selectBackgroundVariant,
    saveTimelineSelection,
    updateEquipment,
    updateInventory,
    updateInfusions,
    updateAdventureGold,
    updateSpells,
    restoreInactiveSpell,
    deleteInactiveSpell,
    updateManualEdits,
    updateIdentity,
    updateAbilities,
    destinyCount,
    destinyRolls,
    destinyError,
    updateDestinyCount,
    rerollDestiny,
    updateRaceAbilityChoices,
    updateRaceAbilityBonusOption,
    exportDraft,
    exportPackage,
    exportPdf,
    exportXlsx,
    exportLegacyDraft: store.exportLegacyDraft,
    confirmPendingChange,
    cancelPendingChange,
    stagedAllocationDraft,
    stagedLevelAdjust,
    adjustStagedLevel,
    levelAdjustNotice,
    dismissLevelAdjustNotice,
    startReedit,
    updateDraft: store.updateDraft,
  } as const
}
