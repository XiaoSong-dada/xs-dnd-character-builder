import { conflictingElementalInvocations } from '@/rules/data/villainous-options-2024'
import { getRulesRepository } from '@/rules/repositories'
import { isCustomEntryId } from '@/rules/custom-content'
import { deriveAbilities } from '@/rules/derive'
import { getEquipmentWarnings } from '@/rules/equipment-state'
import { getFeatEligibilityContext } from '@/rules/feat-eligibility'
import {
  collectFeatSkillSelections,
  decodeAbilityImprovement,
  formatFeatGrantOrigin,
  getAbilityImprovementEligibility,
  getCheckpointSelectionBounds,
  getFeatEligibility,
  listFeatGrants,
  type FeatGrant,
} from '@/rules/feats'
import { areBaseAbilitiesValid, areOriginAbilitiesWithinCap, isPointBuyMethod } from '@/rules/abilities'
import { getFlexibleBonusGroups, getFlexibleBonusRule, getRaceAbilityBonuses, SKILL_IDS } from '@/rules/derive'
import { buildTimelineForDraft } from '@/rules/timeline'
import { getOptionPrerequisiteFailures, type OptionPrerequisiteFailure } from '@/rules/option-prerequisites'
import { getAvailableSpells, getCheckpointCandidates, getEffectiveSpellbookIds, getRequiredCantripCount, getRequiredSpellbookCount, getRequiredSpellCount, getSelectedSpellIds, getSpellbookExtraAllowance, getSpellbookExtraCandidates, getSpellcastingConfig, listSpellcastingScopes } from '@/rules/spellcasting'
import { getRequiredLanguageCount } from '@/rules/languages'
import { getBackgroundAllocationIssue, getOriginStepBlockers, getSpeciesProficiencyBlockers, getSpeciesChoiceCheckpoints, getValidSpeciesChoice } from '@/rules/origins'
import { validateWeaponMasterySelection } from '@/rules/weapon-mastery'
import { buildStartingEquipmentState, isStartingEquipmentComplete } from '@/rules/starting-equipment'
import { isSourceEnabled } from '@/rules/source-books'
import { getActiveLineageRecord, getSpeciesLegacyBenefits } from '@/rules/species-legacy'
import { isSelectionCheckpointActive, manualFeatParentCheckpointId } from '@/rules/feats'
import { getClassEntries, getClassLevel, getClassSubclassId, getMaxClassLevel, MAX_CHARACTER_LEVEL, MIN_CHARACTER_LEVEL, MIN_CLASS_LEVEL } from '@/rules/multiclass'
import { getMulticlassPrerequisiteReport } from '@/rules/multiclass-prerequisites'
import { getPersonaBardLevel, getValidPersonaOwnedIds, getValidPersonaWornIds, PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { artificerInfusions2014, getArtificerInfusedItemLimit } from '@/rules/data/artificer-2014'
import { efaPlans } from '@/rules/data/efa-artificer-2024'
import { artificerReplicatePlans2024, getArtificerReplicatedItemLimit2024 } from '@/rules/data/ua-artificer-2024'
import type { AbilityKey, CharacterDraft, ValidationIssue } from '@/types/character'
import type { RulesRepository } from '@/types/rules'

/** 先决失败种类到既有校验问题 ID 前缀的映射（保持旧 ID 稳定，供回归测试与提示定位）。 */
const OPTION_PREREQUISITE_ISSUE_PREFIX: Readonly<Record<OptionPrerequisiteFailure['kind'], string>> = {
  'class-level': 'option-level',
  'required-option': 'option-prerequisite',
  'required-spell': 'option-spell-prerequisite',
}

/**
 * 自定义内容缺失/归档的提示级问题（需求 R6）：不阻断导出与非自定义角色，
 * 只告诉玩家"这个选择目前不生效"，并给出处理建议。
 *
 * 缺失时没有名称可查（内容库是 UI 层状态，`rules` 不能反向依赖），因此用记录 ID 指代。
 */
function getCustomContentIssues(draft: CharacterDraft, repository: RulesRepository): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const visited = new Set<string>()

  const check = (id: string | undefined, kind: 'race' | 'class' | 'subclass' | 'feat' | 'spell' | 'option'): void => {
    if (!id || !isCustomEntryId(id) || visited.has(id)) return
    visited.add(id)
    const rule = kind === 'race'
      ? repository.getRace(id)
      : kind === 'class'
        ? repository.getClass(id)
        : kind === 'subclass'
          ? repository.getSubclass(id)
          : kind === 'spell'
            ? repository.getSpell(id)
            : (repository.getOption(id) ?? repository.getFeat(id))
    if (!rule) {
      issues.push({
        id: `custom-content-missing-${id}`,
        step: 'validation',
        severity: 'warning',
        message: `自定义内容「${id}」在本机内容库中不存在。`,
        resolution: '到内容工坊导入或重新创建该内容；该选择目前保留但不会生效。',
      })
      return
    }
    if (rule.status === 'unavailable') {
      issues.push({
        id: `custom-content-archived-${id}`,
        step: 'validation',
        severity: 'warning',
        message: `自定义内容「${rule.name}」已归档，选择保留但不再生效。`,
        resolution: '在内容工坊恢复该内容，或更换这一项选择。',
      })
    }
  }

  check(draft.raceId, 'race')
  check(draft.subraceId, 'race')
  check(draft.classId, 'class')
  check(draft.subclassId, 'subclass')
  for (const entry of draft.multiclass?.classes ?? []) {
    check(entry.classId, 'class')
    check(entry.subclassId, 'subclass')
  }
  for (const selection of draft.selections ?? []) {
    for (const optionId of selection.optionIds) check(optionId, 'option')
  }
  // 旧草稿与测试夹具可能缺少部分字段，这里按"缺失即空"处理，避免校验器自身抛错。
  const spellSelections = draft.spellSelections
  const spellIdBuckets: readonly (readonly string[])[] = [
    spellSelections?.cantripIds ?? [],
    spellSelections?.knownSpellIds ?? [],
    spellSelections?.preparedSpellIds ?? [],
    spellSelections?.spellbookSpellIds ?? [],
    ...(spellSelections?.classSpellSelections ?? []).flatMap((entry) => [
      entry.cantripIds,
      entry.knownSpellIds,
      entry.preparedSpellIds,
      entry.spellbookSpellIds,
    ]),
  ]
  for (const bucket of spellIdBuckets) {
    for (const spellId of bucket) check(spellId, 'spell')
  }
  for (const inactive of draft.inactiveSpellSelections ?? []) check(inactive.spellId, 'spell')
  for (const grant of draft.manualEdits?.addedFeats ?? []) check(grant.featId, 'feat')
  for (const spell of draft.manualEdits?.addedSpells ?? []) check(spell.spellId, 'spell')
  return issues
}

export function validateDraft(draft: CharacterDraft): readonly ValidationIssue[] {
  const repository = getRulesRepository(draft.ruleset)
  const issues: ValidationIssue[] = [...getEquipmentWarnings(draft, repository), ...getCustomContentIssues(draft, repository)]
  const lineageRecord = getActiveLineageRecord(draft, repository)
  if (lineageRecord && getSpeciesLegacyBenefits(draft, repository).length !== lineageRecord.retainedKeys.length) issues.push({ id: 'lineage-legacy-inactive', step: 'origin', severity: 'warning', message: '部分先祖遗产缺少有效资料或来源已停用，原选择保留但不生效。', resolution: '启用原种族来源；没有有效遗产时请补选两项技能。' })
  if (lineageRecord) {
    for (const grant of draft.manualEdits?.addedFeats ?? []) if (!isSelectionCheckpointActive(draft, manualFeatParentCheckpointId(grant.instanceId))) issues.push({ id: `lineage-feat-inactive-${grant.instanceId}`, step: 'timeline', severity: 'warning', message: `专长「${repository.getFeat(grant.featId)?.name ?? grant.featId}」不满足转化后的种族前置，记录保留但不生效。`, resolution: '复查专长前置条件。' })
  }
  const requireEnabled = (
    id: string,
    step: ValidationIssue['step'],
    label: string,
    rule: { readonly sourceIds: readonly string[] } | undefined,
  ): void => {
    if (rule && !isSourceEnabled(rule.sourceIds, draft.enabledSourceIds, repository)) {
      issues.push({
        id: `source-disabled-${id}`,
        step,
        severity: 'error',
        message: `${label}的来源扩展书已关闭。`,
        resolution: '在第 2 步重新启用对应扩展书，或更换该选择。',
      })
    }
  }
  requireEnabled(draft.classId ?? 'class', 'class', `职业“${draft.classId ? repository.getClass(draft.classId)?.name ?? draft.classId : ''}”`, draft.classId ? repository.getClass(draft.classId) : undefined)
  requireEnabled(draft.subclassId ?? 'subclass', 'timeline', `子职“${draft.subclassId ? repository.getSubclass(draft.subclassId)?.name ?? draft.subclassId : ''}”`, draft.subclassId ? repository.getSubclass(draft.subclassId) : undefined)
  requireEnabled(draft.raceId ?? 'race', 'origin', `种族“${draft.raceId ? repository.getRace(draft.raceId)?.name ?? draft.raceId : ''}”`, draft.raceId ? repository.getRace(draft.raceId) : undefined)
  requireEnabled(draft.subraceId ?? 'subrace', 'origin', `子种族“${draft.subraceId ? repository.getRace(draft.subraceId)?.name ?? draft.subraceId : ''}”`, draft.subraceId ? repository.getRace(draft.subraceId) : undefined)
  requireEnabled(draft.backgroundId ?? 'background', 'origin', `背景“${draft.backgroundId ? repository.getBackground(draft.backgroundId)?.name ?? draft.backgroundId : ''}”`, draft.backgroundId ? repository.getBackground(draft.backgroundId) : undefined)
  requireEnabled(draft.backgroundVariantId ?? 'background-variant', 'origin', `背景变体“${draft.backgroundVariantId ? repository.getBackground(draft.backgroundVariantId)?.name ?? draft.backgroundVariantId : ''}”`, draft.backgroundVariantId ? repository.getBackground(draft.backgroundVariantId) : undefined)
  for (const selection of draft.selections.filter((item) => !item.invalidatedAt)) {
    for (const optionId of selection.optionIds) {
      const option = repository.getOption(optionId) ?? repository.getFeat(optionId)
      requireEnabled(`${selection.checkpointId}-${optionId}`, 'timeline', `选择“${option?.name ?? optionId}”`, option)
    }
  }
  for (const entry of draft.inventory) {
    const item = repository.getEquipment(entry.itemId)
    requireEnabled(`item-${entry.id}`, 'equipment', `物品“${item?.name ?? entry.itemId}”`, item)
  }
  if (!draft.classId) issues.push({ id: 'class-required', step: 'class', severity: 'error', message: '尚未选择职业。', resolution: '返回职业步骤选择一个职业。' })
  if (!draft.backgroundId || !draft.raceId) issues.push({ id: 'origin-required', step: 'origin', severity: 'error', message: '角色起源尚未完成。', resolution: draft.ruleset === '5e-2024' ? '选择物种与背景。' : '选择种族和背景。' })
  if (!draft.name.trim()) issues.push({ id: 'name-required', step: 'identity', severity: 'error', message: '角色还没有名字。', resolution: '填写角色姓名。' })
  if (draft.classId && !isStartingEquipmentComplete(draft)) {
    issues.push({
      id: 'starting-equipment-incomplete',
      step: 'equipment',
      severity: 'error',
      message: '职业起始装备选择尚未完成。',
      resolution: '返回装备步骤，完成每一个必选装备组。',
    })
  }
  if (draft.equipmentNeedsReview) {
    issues.push({
      id: 'equipment-review-required',
      step: 'equipment',
      severity: 'error',
      message: '这份旧草稿的起始装备需要按2014规则重新确认。',
      resolution: '完成职业装备分支后，旧物品仍会保留为迁移记录。',
    })
  }
  if (draft.inventory.some((entry) =>
    (entry.sourceKind !== 'adventure' && !repository.getEquipment(entry.itemId))
    || entry.quantity < 1
    || entry.equippedQuantity < 0
    || entry.equippedQuantity > entry.quantity,
  )) {
    issues.push({
      id: 'inventory-invalid',
      step: 'equipment',
      severity: 'error',
      message: '物品栏包含未知物品、无效数量或超量装备。',
      resolution: '返回装备步骤重新生成物品栏，并检查穿戴数量。',
    })
  }
  const duplicateEntryIds = draft.inventory.map((entry) => entry.id)
  if (new Set(duplicateEntryIds).size !== duplicateEntryIds.length) {
    issues.push({ id: 'inventory-entry-duplicate', step: 'equipment', severity: 'error', message: '物品栏来源记录发生重复。', resolution: '返回装备步骤重新确认装备。' })
  }
  const infusionActive = draft.classId === 'class-2014-artificer'
    && Boolean(isSourceEnabled(repository.getClass(draft.classId)?.sourceIds ?? [], draft.enabledSourceIds, repository))
  if (getClassLevel(draft, 'class-2024-kindred') && listFeatGrants(draft, repository).some(g => g.featId === 'feat-2024-tp-thin-blooded')) {
    issues.push({ id: 'kindred-thin-blood-conflict', step: 'timeline', severity: 'error', message: '薄血角色不能获得血族职业等级。', resolution: '请更换薄血专长或移除血族等级。' })
  }
  const efa = getClassLevel(draft, 'class-2024-efa-artificer') > 0
  const artificerId = efa ? 'class-2024-efa-artificer' : 'class-2024-ua-artificer'
  const artificerLevel = getClassLevel(draft, artificerId)
  const replicateActive = artificerLevel > 0 && isSourceEnabled(repository.getClass(artificerId)?.sourceIds ?? [], draft.enabledSourceIds, repository)
  if (efa && getClassLevel(draft, 'class-2024-ua-artificer') > 0) {
    issues.push({ id: 'artificer-edition-conflict', step: 'timeline', severity: 'error', message: '奇械师的正式版与游玩测试版不能重复兼职。', resolution: '请只保留一个版本的奇械师。' })
  }
  const infusionAssignments = draft.infusionAssignments ?? []
  if (infusionAssignments.length > 0 && !infusionActive && !replicateActive) {
    issues.push({ id: 'infusions-inactive', step: 'equipment', severity: 'warning', message: '奇械师灌注／仿制绑定已保留，但当前职业或来源不允许它们生效。', resolution: '重新选择奇械师并启用对应来源后会自动恢复。' })
  }
  if (infusionActive) {
    const knownIds = new Set(draft.selections
      .filter((selection) => selection.checkpointId.startsWith('artificer-2014-infusions-') && !selection.invalidatedAt)
      .flatMap((selection) => selection.optionIds))
    if (infusionAssignments.length > getArtificerInfusedItemLimit(draft.targetLevel)) {
      issues.push({ id: 'infusion-limit', step: 'equipment', severity: 'error', message: '同时生效的灌注超过当前奇械师等级上限。', resolution: `当前最多生效 ${getArtificerInfusedItemLimit(draft.targetLevel)} 项灌注。` })
    }
    const infusionIds = infusionAssignments.map((assignment) => assignment.infusionId)
    const itemEntryIds = infusionAssignments.map((assignment) => assignment.inventoryEntryId)
    if (new Set(infusionIds).size !== infusionIds.length) issues.push({ id: 'infusion-duplicate', step: 'equipment', severity: 'error', message: '同一项灌注被重复启用。', resolution: '每项已知灌注最多存在一个生效绑定。' })
    if (new Set(itemEntryIds).size !== itemEntryIds.length) issues.push({ id: 'infusion-item-duplicate', step: 'equipment', severity: 'error', message: '同一件物品不能承载多项灌注。', resolution: '为重复绑定的灌注更换物品。' })
    for (const assignment of infusionAssignments) {
      const infusion = artificerInfusions2014.find((item) => item.id === assignment.infusionId)
      const entry = draft.inventory.find((item) => item.id === assignment.inventoryEntryId)
      const item = entry ? repository.getEquipment(entry.itemId) : undefined
      if (!infusion || !knownIds.has(assignment.infusionId)) {
        issues.push({ id: `infusion-not-known-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: `灌注“${infusion?.name ?? assignment.infusionId}”尚未掌握或因降级失效。`, resolution: '返回时间线检查已知灌注。' })
      } else if (infusion.minimumLevel > draft.targetLevel) {
        issues.push({ id: `infusion-level-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: `灌注“${infusion.name}”的等级前置不满足。`, resolution: `需要奇械师 ${infusion.minimumLevel} 级。` })
      }
      if (!entry || !item) {
        issues.push({ id: `infusion-item-missing-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: '灌注绑定的物品已被删除或无法解析。', resolution: '保留的绑定已停止应用；请选择新的合法物品。' })
      } else if (infusion && !infusion.eligibleCategories.some((category) => category === item.category)) {
        issues.push({ id: `infusion-item-category-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: `“${infusion.name}”不能应用于“${item.name}”。`, resolution: '选择符合物品注法类别的条目。' })
      }
    }
  }
  if (replicateActive) {
    const knownPlanIds = new Set(draft.selections
      .filter((selection) => selection.checkpointId.startsWith(efa ? 'efa-artificer-2024-plans-' : 'artificer-2024-plans-') && !selection.invalidatedAt)
      .flatMap((selection) => selection.optionIds))
    const plans = efa ? efaPlans : artificerReplicatePlans2024
    const extraArmor = efa && artificerLevel >= 9 && getClassSubclassId(draft, artificerId) === 'subclass-2024-efa-artificer-armorer'
      && infusionAssignments.some(({ infusionId }) => plans.some(plan => plan.id === infusionId && repository.getEquipment(plan.replicateItemId)?.magicItemCategory === 'armor'))
    const limit = getArtificerReplicatedItemLimit2024(artificerLevel) + Number(extraArmor)
    if (infusionAssignments.length > limit) {
      issues.push({ id: 'replicate-limit', step: 'equipment', severity: 'error', message: '同时存在的仿制魔法物品超过当前奇械师等级上限。', resolution: `当前最多同时存在 ${limit} 件仿制魔法物品。` })
    }
    const planIds = infusionAssignments.map((assignment) => assignment.infusionId)
    const itemEntryIds = infusionAssignments.map((assignment) => assignment.inventoryEntryId)
    if (new Set(planIds).size !== planIds.length) issues.push({ id: 'replicate-duplicate', step: 'equipment', severity: 'error', message: '同一个仿制方案被重复使用。', resolution: '每件仿制物品必须基于不同的已知方案。' })
    if (new Set(itemEntryIds).size !== itemEntryIds.length) issues.push({ id: 'replicate-item-duplicate', step: 'equipment', severity: 'error', message: '同一件物品不能承载多个仿制绑定。', resolution: '为重复绑定的仿制方案更换物品。' })
    for (const assignment of infusionAssignments) {
      const planRule = plans.find((item) => item.id === assignment.infusionId)
      const entry = draft.inventory.find((item) => item.id === assignment.inventoryEntryId)
      const item = entry ? repository.getEquipment(entry.itemId) : undefined
      if (!planRule || !knownPlanIds.has(assignment.infusionId)) {
        issues.push({ id: `replicate-not-known-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: `仿制方案“${planRule?.name ?? assignment.infusionId}”尚未掌握或因降级失效。`, resolution: '返回时间线检查已知仿制方案。' })
      } else if (planRule.minimumLevel > artificerLevel) {
        issues.push({ id: `replicate-level-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: `仿制方案“${planRule.name}”的等级前置不满足。`, resolution: `需要奇械师 ${planRule.minimumLevel} 级。` })
      }
      if (!entry || !item) {
        issues.push({ id: `replicate-item-missing-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: '仿制绑定对应的物品已被删除或无法解析。', resolution: '保留的绑定已停止应用；请重新创造或选择该方案对应的魔法物品。' })
      } else if (planRule && item.id !== planRule.replicateItemId) {
        issues.push({ id: `replicate-item-mismatch-${assignment.infusionId}`, step: 'equipment', severity: 'error', message: `物品“${item.name}”与方案“${planRule.name}”不匹配。`, resolution: '绑定到该方案可创造的魔法物品条目。' })
      }
    }
  }
  if (draft.classId && draft.backgroundId && isStartingEquipmentComplete(draft) && !draft.equipmentNeedsReview) {
    const expected = buildStartingEquipmentState(draft, false)
    const expectedKeys = expected.inventory
      .filter((entry) => entry.sourceKind !== 'legacy')
      .map((entry) => `${entry.sourceKind}:${entry.sourceId}:${entry.itemId}:${entry.quantity}`)
      .sort()
    const actualKeys = draft.inventory
      .filter((entry) => entry.sourceKind !== 'legacy')
      .map((entry) => `${entry.sourceKind}:${entry.sourceId}:${entry.itemId}:${entry.quantity}`)
      .sort()
    if (expectedKeys.join('|') !== actualKeys.join('|') || draft.currency.gp !== expected.currency.gp || draft.currency.sp !== expected.currency.sp) {
      issues.push({
        id: 'starting-equipment-out-of-sync',
        step: 'equipment',
        severity: 'error',
        message: '物品栏或起始金币与当前职业、背景选择不一致。',
        resolution: '返回装备步骤重新确认一次当前选择。',
      })
    }
  }
  const raceAbilityBonuses = getRaceAbilityBonuses(draft)
  if (!areBaseAbilitiesValid(draft.baseAbilities, draft.abilityMethod, draft.ruleset)) {
    issues.push({
      id: 'ability-method-invalid',
      step: 'abilities',
      severity: 'error',
      message: '基础属性不符合所选生成方式。',
      resolution: draft.abilityMethod === 'standard-array'
        ? '恰好使用15、14、13、12、10、8各一次。'
        : isPointBuyMethod(draft.abilityMethod)
          ? draft.ruleset === '5e-2024' || draft.abilityMethod === 'official-point-buy'
            ? '官方购点：基础值范围8—15，9—13每提高1点消耗1点，14与15每提高1点消耗2点，总花费不得超过27点。'
            : '自由购点团规：基础值范围8—20，每提高1点消耗1点，总花费不得超过27点。'
          : '将每项基础属性保持在3—20。',
    })
  }
  if (!areOriginAbilitiesWithinCap(draft.baseAbilities, raceAbilityBonuses)) {
    issues.push({
      id: 'origin-ability-cap-exceeded',
      step: 'abilities',
      severity: 'error',
      message: '种族或子种族加成后的属性超过20。',
      resolution: '返回属性步骤降低对应基础值，或调整可选的种族属性加成。',
    })
  }

  const race = draft.raceId ? repository.getRace(draft.raceId) : undefined
  const subrace = draft.subraceId ? repository.getRace(draft.subraceId) : undefined
  // 起源类问题统一由 getOriginStepBlockers 判定（B09-07），此处只负责映射为校验条目。
  const originBlockers = getOriginStepBlockers(draft, repository)
  if (originBlockers.some((blocker) => blocker.id === 'subrace-required')) {
    issues.push({ id: 'subrace-required', step: 'origin', severity: 'error', message: `${race?.name ?? ''}需要选择子种族。`, resolution: '在种族卡片下选择一个子种族。' })
  }
  if (originBlockers.some((blocker) => blocker.id === 'subrace-mismatch')) {
    issues.push({ id: 'subrace-mismatch', step: 'origin', severity: 'error', message: '所选子种族不属于当前种族。', resolution: '重新选择当前种族的子种族。' })
  }
  const flexibleRule = getFlexibleBonusRule(race, subrace)
  if (flexibleRule?.flexibleBonusAlternatives?.length && draft.raceAbilityBonusOptionId !== undefined
    && !flexibleRule.flexibleBonusAlternatives.some((option) => option.id === draft.raceAbilityBonusOptionId)) {
    issues.push({ id: 'race-ability-option', step: 'abilities', severity: 'error', message: '种族属性加值方案不属于当前种族。', resolution: '重新选择当前种族允许的属性加值方案。' })
  }
  const flexibleTotalCount = getFlexibleBonusGroups(flexibleRule, draft.raceAbilityBonusOptionId)?.reduce((sum, group) => sum + group.count, 0)
    ?? flexibleRule?.flexibleBonusCount ?? 0
  if (
    flexibleTotalCount !== draft.raceAbilityChoices.length
    || draft.raceAbilityChoices.length !== new Set(draft.raceAbilityChoices).size
  ) {
    issues.push({ id: 'race-ability-choice', step: 'abilities', severity: 'error', message: '种族自选属性加值尚未完成。', resolution: `选择${flexibleTotalCount}项不同属性。` })
  }
  if (draft.raceAbilityChoices.some((key) => flexibleRule?.excludedFlexibleAbilityKeys?.includes(key))) {
    issues.push({
      id: 'race-ability-excluded',
      step: 'abilities',
      severity: 'error',
      message: '种族自选属性包含规则不允许的属性。',
      resolution: '半精灵的两项自选属性不能再次选择魅力。',
    })
  }
  const requiredLanguages = getRequiredLanguageCount(draft, repository)
  if (originBlockers.some((blocker) => blocker.id === 'background-languages')) {
    issues.push({
      id: 'background-languages',
      step: 'origin',
      severity: 'error',
      message: '语言选择尚未完成。',
      resolution: originBlockers.find((blocker) => blocker.id === 'background-languages')?.resolution ?? `请选择${requiredLanguages}种不同的额外语言。`,
    })
  }
  for (const blocker of originBlockers.filter((item) => item.id.startsWith('background-tool-choice')
    || item.id === 'background-skill-choice' || item.id === 'background-languages-restricted'
    || item.id === 'language-invalid' || item.id === 'language-rare-count')) {
    issues.push({
      id: blocker.id,
      step: 'origin',
      severity: 'error',
      message: blocker.message,
      resolution: blocker.resolution,
    })
  }
  if (draft.ruleset === '5e-2024') {
    const allocationIssue = getBackgroundAllocationIssue(draft, repository)
    if (originBlockers.some((blocker) => blocker.id === 'background-ability-allocation')) {
      issues.push({
        id: 'background-ability-allocation',
        step: 'abilities',
        severity: 'error',
        message: '背景属性加值分配不合法。',
        resolution: allocationIssue,
      })
    }
  }

  if (originBlockers.some((blocker) => blocker.id === 'species-size-required')) {
    issues.push({ id: 'species-size-required', step: 'origin', severity: 'error',
      message: draft.ruleset === '5e-2024' ? '物种需要选择体型。' : '种族需要选择体型。', resolution: '选择小型或中型。' })
  }

  if (draft.classId) {
    const classRule = repository.getClass(draft.classId)
    if (classRule?.status === 'index-only') {
      issues.push({
        id: 'class-index-only',
        step: 'class',
        severity: 'warning',
        message: `“${classRule.name}”当前只有2014规则索引。`,
        resolution: '可以继续生成预览草稿，但不能标记为资料完整角色。',
      })
    }
    const spellcasting = getSpellcastingConfig(draft)
    // 兼职（MC-F02）：逐职业核对法术选择，错误带归属职业与可执行的修正指引。
    if (getClassEntries(draft).length > 1) {
      for (const scope of listSpellcastingScopes(draft)) {
        if (scope.classLevel < scope.config.startsAtLevel) continue
        const selections = scope.selections
        const scopeAvailable = getAvailableSpells(draft, scope.config, scope)
        const scopeAvailableIds = new Set(scopeAvailable.filter((spell) => spell.level > 0).map((spell) => spell.id))
        const scopeCantripIds = new Set(scopeAvailable.filter((spell) => spell.level === 0).map((spell) => spell.id))
        const scopeSelectedIds = getSelectedSpellIds(draft, scope.config, scope)
        const scopeRequired = getRequiredSpellCount(draft, scope.config, scope)
        const scopeRequiredCantrips = getRequiredCantripCount(draft, scope.config, scope)
        const scopeLabel = `${scope.className}（${scope.classLevel}级）`
        if (scopeSelectedIds.length !== scopeRequired) {
          issues.push({
            id: `spell-count-${scope.classId}`,
            step: 'spells',
            severity: 'error',
            message: `${scopeLabel}的法术选择尚未完成：已选 ${scopeSelectedIds.length} 个，需要 ${scopeRequired} 个。`,
            resolution: `回到第 8 步，切到「… · ${scope.className}」任务继续选择；兼职时每个职业的列表独立计数。`,
          })
        }
        const scopeUnavailable = scopeSelectedIds.filter((id) => !scopeAvailableIds.has(id))
        if (scopeUnavailable.length > 0) {
          const names = scopeUnavailable.map((id) => repository.getSpell(id)?.name ?? id).join('、')
          const maxLevel = scope.config.maxSpellLevelByClassLevel?.[scope.classLevel - 1] ?? 0
          issues.push({
            id: `unavailable-spell-${scope.classId}`,
            step: 'spells',
            severity: 'error',
            message: `${scopeLabel}的法术列表包含该职业当前无法使用的法术：${names}。`,
            resolution: `这些法术超出了${scope.className}在 ${scope.classLevel} 级能用的最高环级（${maxLevel} 环）；请移除它们，或提高${scope.className}的等级。`,
          })
        }
        if (scopeRequiredCantrips > 0 && selections.cantripIds.length !== scopeRequiredCantrips) {
          issues.push({
            id: `cantrip-count-${scope.classId}`,
            step: 'spells',
            severity: 'error',
            message: `${scopeLabel}的戏法选择尚未完成：已选 ${selections.cantripIds.length} 个，需要 ${scopeRequiredCantrips} 个。`,
            resolution: `在第 8 步的「选择戏法 · ${scope.className}」任务里补齐。`,
          })
        }
        if (selections.cantripIds.some((id) => !scopeCantripIds.has(id))) {
          issues.push({
            id: `unavailable-cantrip-${scope.classId}`,
            step: 'spells',
            severity: 'error',
            message: `${scopeLabel}的戏法列表包含该职业无法选择的戏法。`,
            resolution: `只保留${scope.className}法术列表中的戏法。`,
          })
        }
      }
    }
    if (spellcasting && draft.targetLevel >= spellcasting.startsAtLevel && getClassEntries(draft).length <= 1) {
      const selectedSpellIds = getSelectedSpellIds(draft, spellcasting)
      const requiredCount = getRequiredSpellCount(draft, spellcasting)
      const availableSpells = getAvailableSpells(draft, spellcasting)
      const availableIds = new Set(availableSpells.filter((spell) => spell.level > 0).map((spell) => spell.id))
      const cantripIds = new Set(availableSpells.filter((spell) => spell.level === 0).map((spell) => spell.id))
      const requiredCantrips = getRequiredCantripCount(draft, spellcasting)
      const requiredSpellbook = getRequiredSpellbookCount(draft, spellcasting)
      if (selectedSpellIds.length !== requiredCount) {
        issues.push({
          id: 'spell-count',
          step: 'spells',
          severity: 'error',
          message: `${classRule?.name ?? '角色'}的法术选择尚未完成。`,
          resolution: `需要${spellcasting.mode === 'prepared' ? '准备' : '掌握'}${requiredCount}个法术。`,
        })
      }
      if (selectedSpellIds.length !== new Set(selectedSpellIds).size) {
        issues.push({ id: 'duplicate-spell', step: 'spells', severity: 'error', message: '法术列表中存在重复项。', resolution: '每个法术只能选择一次。' })
      }
      if (selectedSpellIds.some((id) => !availableIds.has(id))) {
        issues.push({ id: 'unavailable-spell', step: 'spells', severity: 'error', message: '法术列表中包含当前等级或职业不可用的法术。', resolution: '返回法术步骤重新选择。' })
      }
      if (
        requiredCantrips > 0
        && (
        draft.spellSelections.cantripIds.length !== requiredCantrips
        || draft.spellSelections.cantripIds.some((id) => !cantripIds.has(id))
        )
      ) {
        issues.push({ id: 'cantrip-count', step: 'spells', severity: 'error', message: '戏法选择尚未完成或包含不可用项。', resolution: `需要选择${requiredCantrips}个当前职业戏法。` })
      }
      const requiredCantripSpellIds = spellcasting.requiredCantripSpellIds ?? []
      const missingRequiredCantrips = requiredCantripSpellIds.filter((id) => !draft.spellSelections.cantripIds.includes(id))
      if (missingRequiredCantrips.length > 0 && draft.spellSelections.cantripIds.length > 0) {
        const names = missingRequiredCantrips.map((id) => repository.getSpell(id)?.name ?? id).join('、')
        issues.push({
          id: 'required-cantrip-missing',
          step: 'spells',
          severity: 'warning',
          message: `子职要求包含的戏法“${names}”尚未选择。`,
          resolution: '诡术师的戏法必须包含法师之手；可在法术步骤补齐（提示级，不阻断草稿保存）。',
        })
      }
      // 抄录与子职额外入书的法术不计入升级名额：非抄录、非额外法术至少达到 requiredSpellbook。
      const transcribedBookIds = draft.spellSelections.transcribedSpellIds
      const extraBookIds = draft.spellSelections.spellbookExtraSpellIds ?? []
      const nonTranscribedBookCount = draft.spellSelections.spellbookSpellIds
        .filter((id) => !transcribedBookIds.includes(id) && !extraBookIds.includes(id)).length
      if (
        spellcasting.mode === 'spellbook'
        && (
          nonTranscribedBookCount < requiredSpellbook
          || draft.spellSelections.spellbookSpellIds.some((id) => !availableIds.has(id))
          || selectedSpellIds.some((id) => !getEffectiveSpellbookIds(draft, draft.classId ?? '').includes(id))
        )
      ) {
        issues.push({ id: 'spellbook-count', step: 'spells', severity: 'error', message: '法术书内容尚未完成，或准备了不在书中的法术。', resolution: `法术书需要包含至少${requiredSpellbook}个当前可用法师法术（抄录与额外入书不计入）。` })
      }
      if (spellcasting.mode === 'spellbook') {
        const extraAllowance = getSpellbookExtraAllowance(draft, spellcasting)
        const extraCandidates = new Set(getSpellbookExtraCandidates(draft, spellcasting).map((spell) => spell.id))
        const invalidExtras = extraBookIds.filter((id) =>
          !draft.spellSelections.spellbookSpellIds.includes(id)
          || !extraCandidates.has(id)
          || transcribedBookIds.includes(id),
        )
        if (extraBookIds.length > extraAllowance || invalidExtras.length > 0) {
          issues.push({
            id: 'spellbook-extra-invalid',
            step: 'spells',
            severity: 'error',
            message: '子职额外入书选择不符合规则。',
            resolution: `最多可额外入书${extraAllowance}道限定学派的法师法术，且必须同时在法术书中。`,
          })
        }
      }
      if (
        spellcasting.mode === 'spellbook'
        && draft.spellSelections.transcribedSpellIds.some((id) =>
          !draft.spellSelections.spellbookSpellIds.includes(id) || !availableIds.has(id),
        )
      ) {
        issues.push({ id: 'spellbook-transcription-invalid', step: 'spells', severity: 'error', message: '抄录记录包含不在法术书中或当前不可用的法术。', resolution: '返回角色卡法术页签检查抄录记录。' })
      }
    }
    for (const checkpoint of getSpeciesChoiceCheckpoints(draft, repository)) {
      const records = draft.selections.filter((item) => item.checkpointId === checkpoint.id)
      if (records.length && !getValidSpeciesChoice(draft, repository, checkpoint.id)) {
        issues.push({ id: `species-choice-invalid-${checkpoint.id}`, step: checkpoint.step, severity: 'error', message: `「${checkpoint.title}」包含失效、重复或不合法的选择。`, resolution: '从当前候选重新确认；原始记录保留，但不会授予收益。' })
      }
    }
    const timeline = buildTimelineForDraft(draft)
    const checkpointLevels = new Map(timeline.map((checkpoint) => [checkpoint.id, checkpoint.level]))
    const timelineCheckpointIds = new Set(timeline.map((checkpoint) => checkpoint.id))
    const isV2024 = repository.ruleset === '5e-2024'
    const personaLevel = getPersonaBardLevel(draft)
    if (personaLevel) {
      const ownedRecords = draft.selections.filter(item => item.checkpointId === PERSONA_OWNED_CHECKPOINT_ID && !item.invalidatedAt)
      const ownedIds = ownedRecords[0]?.optionIds ?? []
      const ownedCount = ownedIds.length
      const expectedOwned = personaLevel >= 14 ? 5 : personaLevel >= 6 ? 4 : 3
      // 必选数量沿用时间线检查点；同样数量但包含重复、错误 ID 或多条活动记录时仍须报错。
      if (ownedRecords.length > 1 || new Set(ownedIds).size !== ownedCount || (ownedCount === expectedOwned && getValidPersonaOwnedIds(draft).length !== expectedOwned)) {
        issues.push({ id: 'persona-owned-invalid', step: 'timeline', severity: 'error', message: '人格面具的拥有记录包含重复或无效的选择。', resolution: `重新确认 ${expectedOwned} 副不同的人格面具。` })
      }
      const wornRecords = draft.selections.filter(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID && !item.invalidatedAt)
      const wornIds = wornRecords[0]?.optionIds ?? []
      const wornCount = wornIds.length
      const maxWorn = personaLevel >= 14 ? 2 : 1
      let wornIssue: string | undefined
      if (wornRecords.length > 1) wornIssue = '存在多条活动佩戴记录。'
      else if (new Set(wornIds).size !== wornCount) wornIssue = '同一面具被重复佩戴。'
      else if (wornCount > maxWorn) wornIssue = `当前等级至多可以佩戴 ${maxWorn} 副面具。`
      else if (getValidPersonaWornIds(draft).length !== wornCount) wornIssue = '佩戴选择包含未拥有或无效的面具。'
      if (wornIssue) {
        issues.push({ id: 'persona-worn-invalid', step: 'timeline', severity: 'error', message: wornIssue, resolution: `仅从当前拥有的面具中选择至多 ${maxWorn} 副不同面具佩戴，也可以留空。` })
      }
    }
    for (const checkpoint of timeline) {
      const selection = draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)
      const count = selection?.optionIds.length ?? 0
      const bounds = getCheckpointSelectionBounds(draft, checkpoint)
      if (checkpoint.required && (count < bounds.min || count > bounds.max)) {
        const manualFeatChoice = checkpoint.parentCheckpointId?.startsWith('manual-feat-') === true
        issues.push({
          id: `checkpoint-${checkpoint.id}`,
          step: checkpoint.step,
          severity: manualFeatChoice ? 'warning' : 'error',
          message: `${checkpoint.level}级「${checkpoint.title}」尚未完成。`,
          resolution: manualFeatChoice
            ? `返回角色卡能力页配置手动专长，需要选择${bounds.min === bounds.max ? bounds.min : `${bounds.min}—${bounds.max}`}项。`
            : `需要选择${bounds.min === bounds.max ? bounds.min : `${bounds.min}—${bounds.max}`}项。`,
        })
      }
      if (isV2024 && checkpoint.candidateKind === 'weapon-mastery' && selection) {
        // 武器精通：非法候选由通用候选检查处理（含近战限定）；此处只补充重复选择校验。
        const masteryIssues = validateWeaponMasterySelection(repository, selection, bounds.min, draft.enabledSourceIds)
          .filter((message) => message === '同一种武器不能重复选择。')
        for (const message of masteryIssues) {
          issues.push({
            id: `weapon-mastery-${checkpoint.id}`,
            step: checkpoint.step,
            severity: 'error',
            message,
            resolution: '从当前规则版本的武器中重新选择武器精通。',
          })
        }
      }
      if (isV2024 && checkpoint.candidateKind && selection) {
        const candidates = new Set(getCheckpointCandidates(draft, checkpoint))
        for (const optionId of selection.optionIds) {
          if (candidates.has(optionId)) continue
          issues.push({
            id: `checkpoint-candidate-${checkpoint.id}-${optionId}`,
            step: checkpoint.step,
            severity: 'error',
            message: `${checkpoint.level}级「${checkpoint.title}」包含当前不可选的条目。`,
            resolution: '移除该条目并重新从候选池选择。',
          })
        }
      }
      // 2024：前置按获得节点校验，不使用最终属性。
      const abilitiesBefore = isV2024
        ? deriveAbilities(draft, checkpoint.id, { belowLevel: checkpoint.level, checkpointLevels })
        : deriveAbilities(draft, checkpoint.id)
      for (const optionId of selection?.optionIds ?? []) {
        const option = repository.getOption(optionId) ?? repository.getFeat(optionId)
        // 选项先决（等级／依赖选项／依赖法术）与候选卡共用同一套判定：
        // `minimumLevel` 是**所属职业等级**，兼职时不能用角色总等级。
        if (option && checkpoint.id !== PERSONA_WORN_CHECKPOINT_ID) {
          for (const failure of getOptionPrerequisiteFailures(option, {
            draft,
            repository,
            classId: checkpoint.classId,
          })) {
            issues.push({
              id: `${OPTION_PREREQUISITE_ISSUE_PREFIX[failure.kind]}-${checkpoint.id}-${optionId}`,
              step: checkpoint.step,
              severity: 'error',
              message: `「${option.name}」${failure.message}。`,
              resolution: failure.resolution,
            })
          }
        }
        const featBonus = /^feat-bonus-(str|dex|con|int|wis|cha)-([12])$/.exec(optionId)
        if (featBonus) {
          const ability = featBonus[1] as keyof ReturnType<typeof deriveAbilities>
          const amount = Number(featBonus[2])
          const abilityCap = checkpoint.abilityCap ?? 20
          if (abilitiesBefore[ability] + amount > abilityCap) {
            issues.push({
              id: `feat-ability-cap-${checkpoint.id}-${optionId}`,
              step: checkpoint.step,
              severity: 'error',
              message: `${checkpoint.level}级「${option?.name ?? optionId}」无法应用。`,
              resolution: `专长属性提高后会超过${abilityCap}。`,
            })
          }
        }
        const abilityImprovement = decodeAbilityImprovement(optionId)
        if (abilityImprovement) {
          const eligibility = getAbilityImprovementEligibility(abilitiesBefore, optionId, checkpoint.abilityCap ?? 20)
          if (!eligibility.available) {
            issues.push({
              id: `ability-improvement-${checkpoint.id}-${optionId}`,
              step: checkpoint.step,
              severity: 'error',
              message: `${checkpoint.level}级「${option?.name ?? optionId}」无法应用。`,
              resolution: eligibility.reason,
            })
          }
        }
        const selectedFeat = repository.getFeat(optionId)
        if (selectedFeat && draft.classId) {
          // 重复授予由时间线统一查重（见下方 feat-duplicate-*）：逐节点前置校验不重复报「已获得」，
          // 避免同一问题既算前置不满足又算重复取得。
          const eligibility = getFeatEligibility(
            selectedFeat,
            getFeatEligibilityContext(draft, {
              checkpointId: checkpoint.id,
              checkpointLevel: checkpoint.level,
              ignoreFeatAcquisition: true,
            }),
          )
          if (!eligibility.available) {
            issues.push({
              id: `feat-prerequisite-${checkpoint.id}-${optionId}`,
              step: checkpoint.step,
              severity: 'error',
              message: `${checkpoint.level}级「${selectedFeat.name}」不满足前置条件。`,
              resolution: eligibility.reasons.join('；'),
            })
          }
        }
        if (isV2024 && checkpoint.grantSavingThrowProficiency) {
          const saveMatch = /^feat-bonus-(str|dex|con|int|wis|cha)-1$/.exec(optionId)
          const classRule = draft.classId ? repository.getClass(draft.classId) : undefined
          if (saveMatch && classRule?.savingThrowAbilities.includes(saveMatch[1] as AbilityKey)) {
            issues.push({
              id: `feat-save-proficiency-${checkpoint.id}-${optionId}`,
              step: checkpoint.step,
              severity: 'error',
              message: `「${checkpoint.title}」不能选择已经拥有豁免熟练的属性。`,
              resolution: '选择一项尚无豁免熟练的属性。',
            })
          }
        }
        if (option?.status === 'index-only') {
          issues.push({
            id: `index-only-${checkpoint.id}-${optionId}`,
            step: checkpoint.step,
            severity: 'warning',
            message: `「${option.name}」目前只有规则索引。`,
            resolution: '角色可以预览，但需要DM确认具体效果。',
          })
        } else if (option?.status === 'selectable') {
          issues.push({
            id: `selectable-${checkpoint.id}-${optionId}`,
            step: checkpoint.step,
            severity: 'warning',
            message: `「${option.name}」可以选择，但包含需要桌面裁定的情境效果。`,
            resolution: '结构化选择与可表达派生会自动处理，其余效果请参照来源摘要。',
          })
        }
      }
    }
    // 已选条目的检查点可能因调整职业等级而从当前时间线消失（如邪术师 9 → 8 级）：
    // 正常变更会把选择标记失效，但导入草稿或旧数据未必有标记。这里对不在时间线中的
    // 有效选择再按先决复核一次，保证「已有角色失去前置」时能点名受影响的祈唤。
    for (const selection of draft.selections) {
      if (selection.invalidatedAt || timelineCheckpointIds.has(selection.checkpointId) || selection.checkpointId === PERSONA_WORN_CHECKPOINT_ID) continue
      for (const optionId of selection.optionIds) {
        const option = repository.getOption(optionId) ?? repository.getFeat(optionId)
        if (!option) continue
        for (const failure of getOptionPrerequisiteFailures(option, { draft, repository })) {
          issues.push({
            id: `${OPTION_PREREQUISITE_ISSUE_PREFIX[failure.kind]}-${selection.checkpointId}-${optionId}`,
            step: 'timeline',
            severity: 'error',
            message: `「${option.name}」${failure.message}。`,
            resolution: failure.resolution,
          })
        }
      }
    }
    // 不可复选专长查重对 2014 与 2024 同口径：与时间线候选禁用共用 `listFeatGrants`、
    // 可复选标记与来源标签，旧记录里的重复授予也能指出需要修改的节点。
    const byFeat = new Map<string, FeatGrant[]>()
    for (const grant of listFeatGrants(draft, repository)) {
      const list = byFeat.get(grant.featId) ?? []
      list.push(grant)
      byFeat.set(grant.featId, list)
    }
    const titleById = new Map(timeline.map((checkpoint) => [
      checkpoint.id,
      `${checkpoint.level}级${checkpoint.title}`,
    ]))
    for (const [featId, list] of byFeat) {
      const feat = repository.getFeat(featId)
      if (!feat || feat.repeatable || list.length <= 1) continue
      const labels = list.map((grant) => formatFeatGrantOrigin(grant, repository, titleById))
      issues.push({
        id: `feat-duplicate-${featId}`,
        step: 'timeline',
        severity: 'error',
        message: `不可复选专长「${feat.name}」被重复取得（${labels.join('、')}）。`,
        resolution: '更换其中一处来源；背景、物种与职业授予的同一专长只能取得一次。',
      })
    }
    if (isV2024 && conflictingElementalInvocations(draft.selections
      .filter(item => !item.invalidatedAt && timelineCheckpointIds.has(item.checkpointId) && item.checkpointId.startsWith('class-2024-warlock-invocations-'))
      .flatMap(item => item.optionIds))) {
      issues.push({ id: 'ua-elemental-invocation-conflict', step: 'timeline', severity: 'error',
        message: '元素转化只能选择一次，元素满溢不能重复选择同种伤害。', resolution: '更换重复的祈唤或元素。' })
    }
    for (const group of new Set(timeline.map((checkpoint) => checkpoint.uniqueGroup).filter((value): value is string => Boolean(value)))) {
      const selectedIds = timeline
        .filter((checkpoint) => checkpoint.uniqueGroup === group)
        .flatMap((checkpoint) => draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)?.optionIds ?? [])
      if (new Set(selectedIds).size !== selectedIds.length) {
        issues.push({ id: `duplicate-option-group-${group}`, step: 'timeline', severity: 'error', message: '同一唯一选项组在不同等级重复选择了条目。', resolution: '每次新增选项都必须选择该组中尚未掌握的条目。' })
      }
    }
    const classSkillIds = timeline
      .filter((checkpoint) => checkpoint.kind === 'skills')
      .flatMap((checkpoint) => draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)?.optionIds ?? [])
    const unresolvedDuplicates = classSkillIds.filter((skillId) =>
      draft.backgroundSkillIds.includes(skillId)
      && !draft.proficiencyReplacements.some((replacement) =>
        replacement.kind === 'skill' && replacement.duplicateId === skillId && replacement.replacementId !== skillId,
      ),
    )
    if (unresolvedDuplicates.length) {
      issues.push({
        id: 'duplicate-skill-proficiency',
        step: 'timeline',
        severity: 'error',
        message: '职业与背景重复提供了同一项技能熟练。',
        resolution: '选择另一项职业技能，或记录一项同类熟练替换。',
      })
    }
    const expertiseIds = timeline
      .filter((checkpoint) => checkpoint.kind === 'expertise')
      .flatMap((checkpoint) => draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)?.optionIds ?? [])
    if (new Set(expertiseIds).size !== expertiseIds.length) {
      issues.push({
        id: 'duplicate-expertise',
        step: 'timeline',
        severity: 'error',
        message: '不同等级重复选择了同一项专精。',
        resolution: '6级专精必须选择尚未拥有专精的熟练项。',
      })
    }
    const proficientIds = new Set([...classSkillIds, ...draft.backgroundSkillIds, 'tool-thieves-tools'])
    if (isV2024) {
      const featSkills = collectFeatSkillSelections(draft, repository)
      for (const skillId of featSkills.proficiencies) proficientIds.add(skillId)
      if (featSkills.allSkills) {
        for (const skillId of SKILL_IDS) proficientIds.add(skillId)
      }
    }
    if (expertiseIds.some((optionId) => !proficientIds.has(optionId))) {
      issues.push({
        id: 'expertise-without-proficiency',
        step: 'timeline',
        severity: 'error',
        message: '专精选择中包含尚未熟练的技能。',
        resolution: '只能从职业或背景已提供的技能熟练中选择，盗贼工具也可以选择。',
      })
    }
  }
  issues.push(...validateSubclassSelections(draft))
  issues.push(...validateMulticlassAllocation(draft))
  issues.push(...validateRaceSkillChoices(draft))
  return issues
}

/** 校验种族自选技能/工具熟练：数量、选项合法性、吉斯洋基技能/工具互斥。 */
function validateRaceSkillChoices(draft: CharacterDraft): readonly ValidationIssue[] {
  const repository = getRulesRepository(draft.ruleset)
  const issues: ValidationIssue[] = []
  const race = draft.subraceId
    ? repository.getRace(draft.subraceId)
    : draft.raceId
      ? repository.getRace(draft.raceId)
      : undefined
  if (!race) return issues
  const isGithyanki = race.id === 'race-2014-gith-githyanki'
  // 物种熟练的错误级判定统一来自规则层（B09-07）；此处只映射为校验条目。
  for (const blocker of getSpeciesProficiencyBlockers(draft, repository)) {
    issues.push({ id: blocker.id, step: 'origin', severity: 'error', message: blocker.message, resolution: blocker.resolution })
  }
  if (race.toolProficiencyChoices && !race.toolProficiencyChoices.required && !isGithyanki && !draft.raceToolChoice) {
    // 工具熟练不参与派生，未选仅提示（不阻塞角色完成）。
    issues.push({
      id: 'race-tool-choice-missing',
      step: 'origin',
      severity: 'warning',
      message: `${race.name}可自选一种工具熟练。`,
      resolution: '在起源步骤选择工具（仅记录与展示，不影响数值）。',
    })
  }
  return issues
}

/**
 * 子职选择校验（MC-C04）。
 *
 * 兼职时按**职业配对**校验：每个职业各自的子职必须属于该职业，
 * 并且要求该职业的等级（不是总等级）达到子职解锁等级。
 */
export function validateSubclassSelections(draft: CharacterDraft): readonly ValidationIssue[] {
  const repository = getRulesRepository(draft.ruleset)
  const issues: ValidationIssue[] = []
  const entries = getClassEntries(draft)
  const pairs = entries.length > 0
    ? entries.map((entry) => ({ classId: entry.classId, subclassId: entry.subclassId, classLevel: entry.level }))
    : draft.classId && draft.subclassId
      ? [{ classId: draft.classId, subclassId: draft.subclassId, classLevel: draft.targetLevel }]
      : []
  for (const pair of pairs) {
    if (!pair.subclassId) continue
    const subclass = repository.getSubclass(pair.subclassId)
    if (!subclass) {
      issues.push({ id: 'subclass-unknown', step: 'timeline', severity: 'error', message: '所选子职不存在。', resolution: '返回时间线重新选择子职。' })
      continue
    }
    if (subclass.classId !== pair.classId) {
      const ownerName = repository.getClass(subclass.classId)?.name ?? subclass.classId
      const holderName = repository.getClass(pair.classId)?.name ?? pair.classId
      issues.push({
        id: `subclass-class-mismatch-${pair.classId}`,
        step: 'timeline',
        severity: 'error',
        message: `“${subclass.name}”属于${ownerName}，不能作为${holderName}的子职。`,
        resolution: `为${holderName}选择本职业的子职，或把该子职改挂到${ownerName}。`,
      })
    }
    // 兼职口径：按**该职业自己的等级**判断解锁（单职业下与总等级相等）。
    const effectiveLevel = entries.length > 0 ? pair.classLevel : draft.targetLevel
    if (effectiveLevel < subclass.selectionLevel) {
      const className = repository.getClass(pair.classId)?.name ?? pair.classId
      issues.push({
        id: `subclass-level-too-early-${pair.classId}`,
        step: 'timeline',
        severity: 'error',
        message: `“${subclass.name}”需要${className}达到${subclass.selectionLevel}级才能选择（当前${effectiveLevel}级）。`,
        resolution: `提高${className}的等级，或移除该子职选择。`,
      })
    }
    if (subclass.status === 'index-only') {
      issues.push({ id: `subclass-index-only-${pair.classId}`, step: 'timeline', severity: 'warning', message: `“${subclass.name}”目前只有规则索引。`, resolution: '可以继续生成预览草稿，但不能标记为资料完整角色。' })
    }
    const features = subclass.features
    for (const feature of features) {
      if (!feature.requiresChoice || ((feature.optionIds?.length ?? 0) === 0 && (feature.featCategories?.length ?? 0) === 0)) continue
      // 未解锁等级的特性不校验（与时间线检查点按各职业等级过滤一致）。
      if (feature.level > effectiveLevel) continue
      const min = feature.minSelections ?? 1
      const max = feature.maxSelections ?? 1
      const checkpointId = `subclass-feature-${feature.id}`
      // 面具数量由时间线按当前吟游诗人等级验证，额外合法性由 validateDraft 统一处理。
      if (checkpointId === PERSONA_OWNED_CHECKPOINT_ID || checkpointId === PERSONA_WORN_CHECKPOINT_ID) continue
      const count = draft.selections
        .find((item) => item.checkpointId === checkpointId && !item.invalidatedAt)
        ?.optionIds.length ?? 0
      if (count < min) {
        issues.push({
          id: `subclass-feature-choice-${feature.id}`,
          step: 'timeline',
          severity: 'warning',
          message: `子职特性「${feature.name}」需要选择${min === max ? min : `${min}—${max}`}项。`,
          resolution: '完成子职特性选择后角色资料才完整。',
        })
      } else if (count > max) {
        issues.push({
          id: `subclass-feature-exclusive-${feature.id}`,
          step: 'timeline',
          severity: 'error',
          message: max === 1
            ? `子职特性「${feature.name}」的选项互斥。`
            : `子职特性「${feature.name}」最多只能选择 ${max} 项。`,
          resolution: max === 1 ? '每个特性只能选择其中一项。' : `请移除多余选项，仅保留 ${max} 项。`,
        })
      }
    }
  }
  return issues
}

/** 兼职分配与先决校验（MC-C04）：总等级一致性、等级范围、职业先决。 */
export function validateMulticlassAllocation(draft: CharacterDraft): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const state = draft.multiclass
  if (!state || state.classes.length === 0) return issues
  const total = state.classes.reduce((sum, entry) => sum + entry.level, 0)
  if (total !== draft.targetLevel) {
    issues.push({
      id: 'multiclass-total-mismatch',
      step: 'class',
      severity: 'error',
      message: `总等级与各职业等级之和不一致（总等级 ${draft.targetLevel}，职业合计 ${total}）。`,
      resolution: '回到第 1 步或第 3 步重新分配职业等级。',
    })
  }
  if (total < MIN_CHARACTER_LEVEL || total > MAX_CHARACTER_LEVEL) {
    issues.push({
      id: 'multiclass-total-out-of-range',
      step: 'class',
      severity: 'error',
      message: `角色总等级必须在 ${MIN_CHARACTER_LEVEL}—${MAX_CHARACTER_LEVEL} 之间，当前为 ${total}。`,
      resolution: '调整职业等级分配。',
    })
  }
  const maxClassLevel = getMaxClassLevel(draft)
  for (const entry of state.classes) {
    if (entry.level < MIN_CLASS_LEVEL || entry.level > maxClassLevel) {
      issues.push({
        id: `multiclass-class-level-${entry.classId}`,
        step: 'class',
        severity: 'error',
        message: `“${repositoryName(draft, entry.classId)}”的等级必须在 ${MIN_CLASS_LEVEL}—${maxClassLevel} 之间，当前为 ${entry.level}。`,
        resolution: '调整该职业的等级；要移除该职业请把等级降到 0。',
      })
    }
  }
  if (!state.classes.some((entry) => entry.classId === state.primaryClassId)) {
    issues.push({
      id: 'multiclass-primary-missing',
      step: 'class',
      severity: 'error',
      message: '起始职业不在当前职业列表中。',
      resolution: '重新指定起始职业（承载 1 级生命值、起始装备与豁免熟练）。',
    })
  }
  // 先决：所有职业都必须满足；未登记先决的职业只给提示级问题（决策 D8）。
  const report = getMulticlassPrerequisiteReport(draft)
  for (const result of report.results) {
    if (result.status === 'pending') {
      issues.push({
        id: `multiclass-prerequisite-pending-${result.classId}`,
        step: 'class',
        severity: 'warning',
        message: result.reasons[0] ?? `「${result.className}」的兼职先决条件尚未登记。`,
        resolution: '与 DM 确认该职业的兼职属性要求。',
      })
      continue
    }
    if (result.status === 'unmet') {
      issues.push({
        id: `multiclass-prerequisite-${result.classId}`,
        step: 'class',
        severity: 'error',
        message: result.reasons[0] ?? `不满足「${result.className}」的兼职先决条件。`,
        resolution: '返回第 5 步提高对应基础属性，或改选其他职业。',
      })
    }
  }
  return issues
}

function repositoryName(draft: CharacterDraft, classId: string): string {
  return getRulesRepository(draft.ruleset).getClass(classId)?.name ?? classId
}
