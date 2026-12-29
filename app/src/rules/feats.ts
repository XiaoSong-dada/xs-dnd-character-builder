import { getSpeciesEffectOptions } from '@/rules/origins'
import { getValidPersonaWornIds } from '@/rules/persona-mask-selection'
import { eeReplacement } from '@/rules/data/exploring-eberron-2024'
import {
  ABILITY_KEYS,
  ABILITY_LABELS,
  abilityImprovementOptions2014,
} from '@/rules/data/feats-2014'
import { ABILITY_IMPROVEMENT_OPTION_IDS_2024 } from '@/rules/data/feats-2024'
import { SKILL_IDS } from '@/rules/data/skill-ids'
import { getRulesRepository } from '@/rules/repositories'
import { getClassLevel, getTotalLevel } from '@/rules/multiclass'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { isSourceEnabled } from '@/rules/source-books'
import type { AbilityKey, AbilityScores, CharacterDraft, ManualFeatGrant, RulesetId } from '@/types/character'
import type { ArmorTraining, BackgroundRule, ChoiceCheckpoint, FeatCategory, FeatChoiceSpec, FeatRule, RulesRepository } from '@/types/rules'

export type AbilityImprovementMode = 'single' | 'split'

export interface AbilityImprovementSelection {
  readonly mode: AbilityImprovementMode
  readonly abilities: readonly AbilityKey[]
}

export interface FeatEligibilityContext {
  readonly abilities: AbilityScores
  readonly classId: string
  readonly hasKindredClass?: boolean
  readonly canCastSpells: boolean
  readonly raceId?: string
  readonly subraceId?: string
  readonly raceAliasIds?: readonly string[]
  /** 获得节点等级；2024 条目在缺少等级时视为不满足等级前置。 */
  readonly level?: number
  /** 是否拥有战斗风格特性（职业或子职授予）。 */
  readonly hasFightingStyle?: boolean
  /** 当前护甲训练；提供时优先于 2014 职业映射（2024 使用）。 */
  readonly armorTrainings?: readonly ArmorTraining[]
  /** 已获得的专长 ID（用于 requiredFeatIds 与 excludedFeatTag 前置）。 */
  readonly acquiredFeatIds?: readonly string[]
  /** 已获得专长携带的标签集合（如 dragonmark、wild-talent）。 */
  readonly acquiredFeatTags?: readonly string[]
  /**
   * 角色已获得的不可复选专长来源（featId → 来源标签，如「背景：士兵」「4级属性提升或专长」）。
   * 由 `getFeatEligibilityContext` 计算；不含当前正在选择节点自身的授予，供回看已选项与重复选择提示。
   */
  readonly acquiredFeatSources?: Readonly<Record<string, readonly string[]>>
}

/** 专长授予来源；用于重复选择校验与数值来源解释。 */
export interface FeatGrant {
  readonly instanceId: string
  readonly featId: string
  readonly sourceKind: 'background' | 'species' | 'class' | 'subclass' | 'manual'
  readonly sourceId: string
  readonly checkpointId?: string
}

/** 系统授予使用可重建的稳定实例 ID；手动授予沿用草稿内持久化的 instanceId。 */
export function buildFeatGrantInstanceId(
  sourceKind: Exclude<FeatGrant['sourceKind'], 'manual'>,
  sourceId: string,
  featId: string,
  checkpointId?: string,
): string {
  return `feat-grant:${sourceKind}:${sourceId}:${checkpointId ?? 'fixed'}:${featId}`
}

/** 手动专长的虚拟父检查点；编码 instanceId，避免冒号破坏 feat-child 的稳定分段格式。 */
export function manualFeatParentCheckpointId(instanceId: string): string {
  return `manual-feat-${encodeURIComponent(instanceId)}`
}

function candidateBackgroundFeatCheckpointId(background: BackgroundRule | undefined): string | undefined {
  return background && (background.originFeatOptions?.length || (background.originFeatChoices?.count ?? 0) > 0)
    ? `${background.id}-origin-feat`
    : undefined
}

/** 系统／手动授予共用的父实例存活判断，避免已移除手动专长的孤立子选择继续派生。 */
export function isFeatGrantParentActive(draft: CharacterDraft, parentCheckpointId: string, featId: string): boolean {
  if (!isSelectionCheckpointActive(draft, parentCheckpointId)) return false
  if (featId.startsWith('feat-2024-tp-ee-')) return listFeatGrants(draft, getRulesRepository(draft.ruleset))
    .some(g => g.featId === featId && g.checkpointId === parentCheckpointId)
  if (parentCheckpointId.startsWith('manual-feat-')) {
    return (draft.manualEdits?.addedFeats ?? []).some((grant) =>
      manualFeatParentCheckpointId(grant.instanceId) === parentCheckpointId && grant.featId === featId)
  }
  const repository = getRulesRepository(draft.ruleset)
  const background = draft.backgroundId ? repository.getBackground(draft.backgroundId) : undefined
  const isCandidateBackgroundParent = parentCheckpointId === candidateBackgroundFeatCheckpointId(background)
  if (!isCandidateBackgroundParent && !parentCheckpointId.endsWith('-ee-replacement') && draft.selections.some((item) =>
    item.checkpointId === parentCheckpointId && !item.invalidatedAt && item.optionIds.includes(featId))) return true
  // 候选背景的子任务随实际授予生效；固定授予使用没有父选择记录的虚拟检查点。
  return listFeatGrants(draft, repository).some((grant) =>
    grant.sourceKind === 'background'
    && grant.featId === featId
    && (grant.checkpointId === undefined
      ? `${grant.sourceId}-origin-feat` === parentCheckpointId
      : isCandidateBackgroundParent && grant.checkpointId === parentCheckpointId))
}

/** 为每个手动授予实例建立隔离的子选择检查点；同一可重复专长不会共享配置。 */
export function buildManualFeatChoiceCheckpoints(
  grants: readonly ManualFeatGrant[],
  repository: RulesRepository,
  level: number,
): readonly ChoiceCheckpoint[] {
  return grants.flatMap((grant) => {
    const feat = repository.getFeat(grant.featId)
    if (!feat?.choices?.length) return []
    const parentId = manualFeatParentCheckpointId(grant.instanceId)
    return feat.choices.map((choice) => ({
      id: `feat-child:${parentId}:${feat.id}:${choice.id}`,
      level,
      step: 'sheet' as const,
      kind: choice.candidateKind === 'proficient-skills' ? 'expertise' as const : 'feat-feature' as const,
      title: `${feat.name} · ${choice.title}`,
      description: choice.description,
      required: true,
      minSelections: choice.minSelections,
      maxSelections: choice.maxSelections,
      optionIds: choice.optionIds.length > 0
        ? choice.optionIds
        : choice.candidateKind === 'all-skills' || choice.candidateKind === 'proficient-skills'
          ? SKILL_IDS
          : [],
      uniqueGroup: choice.uniqueGroup,
      parentCheckpointId: parentId,
      parentOptionId: feat.id,
      abilityBonus: choice.abilityBonus,
      abilityCap: choice.abilityCap,
      grantSavingThrowProficiency: choice.grantSavingThrowProficiency,
      candidateKind: choice.candidateKind,
      spellGrant: choice.spellGrant,
      spellPool: choice.spellPool,
      selectionCountFrom: choice.selectionCountFrom,
    }))
  })
}

/** 已结构化、可自动生效的专长能力摘要；空数组表示仅展示自然语言效果。 */
export function getFeatStructuredEffectLabels(feat: FeatRule): readonly string[] {
  const labels: string[] = []
  if (feat.choices?.length) labels.push('子选择')
  if (feat.grantedSpells?.length) labels.push('授予法术')
  if (feat.expandedSpellPool?.length) labels.push('扩展法术表')
  if (feat.hitPointBonusPerLevel !== undefined || feat.hitPointBonus !== undefined) labels.push('生命值')
  if (feat.speedBonus !== undefined) labels.push('速度')
  if (feat.armorTraining?.length) labels.push('护甲训练')
  if (feat.grantsAllSkillProficiencies) labels.push('技能熟练')
  return labels
}

const abilityImprovementOptionIds = new Set([
  ...abilityImprovementOptions2014.map((option) => option.id),
  ...ABILITY_IMPROVEMENT_OPTION_IDS_2024,
])

const armorTrainingByCapability: Readonly<Record<string, ArmorTraining>> = {
  'armor-light': 'light',
  'armor-medium': 'medium',
  'armor-heavy': 'heavy',
  shield: 'shield',
}

const capabilityLabels: Readonly<Record<string, string>> = {
  'armor-light': '轻甲熟练',
  'armor-medium': '中甲熟练',
  'armor-heavy': '重甲熟练',
  shield: '盾牌熟练',
  'spellcasting': '能够施放至少一个法术',
  'spellcasting-or-pact': '施法或契约魔法特性',
  'fighting-style': '战斗风格特性',
}

const classCapabilities: Readonly<Record<string, readonly string[]>> = {
  'class-2014-barbarian': ['armor-light', 'armor-medium'],
  'class-2014-artificer': ['armor-light', 'armor-medium'],
  'class-2014-bard': ['armor-light'],
  'class-2014-cleric': ['armor-light', 'armor-medium'],
  'class-2014-druid': ['armor-light', 'armor-medium'],
  'class-2014-fighter': ['armor-light', 'armor-medium', 'armor-heavy', 'shield'],
  'class-2014-paladin': ['armor-light', 'armor-medium', 'armor-heavy', 'shield'],
  'class-2014-ranger': ['armor-light', 'armor-medium'],
  'class-2014-rogue': ['armor-light'],
  'class-2014-warlock': ['armor-light'],
}

function abilityImprovementPrefix(ruleset: RulesetId): string {
  return ruleset === '5e-2024' ? 'asi-2024' : 'asi'
}

export function encodeAbilityImprovement(
  selection: AbilityImprovementSelection,
  ruleset: RulesetId = '5e-2014',
): string | undefined {
  const prefix = abilityImprovementPrefix(ruleset)
  if (selection.mode === 'single' && selection.abilities.length === 1) {
    return `${prefix}-${selection.abilities[0]}-2`
  }
  if (selection.mode !== 'split' || selection.abilities.length !== 2) return undefined
  const unique = [...new Set(selection.abilities)]
  if (unique.length !== 2) return undefined
  const ordered = [...unique].sort((left, right) => ABILITY_KEYS.indexOf(left) - ABILITY_KEYS.indexOf(right))
  return `${prefix}-${ordered[0]}-${ordered[1]}`
}

export function decodeAbilityImprovement(optionId: string): AbilityImprovementSelection | undefined {
  if (!abilityImprovementOptionIds.has(optionId)) return undefined
  const match = /^asi-(?:2024-)?(str|dex|con|int|wis|cha)-(str|dex|con|int|wis|cha|2)$/.exec(optionId)
  if (!match) return undefined
  const [, first, second] = match as unknown as [string, AbilityKey, AbilityKey | '2']
  return second === '2'
    ? { mode: 'single', abilities: [first] }
    : { mode: 'split', abilities: [first, second] }
}

export function abilityImprovementBonuses(optionId: string): Partial<AbilityScores> {
  const selection = decodeAbilityImprovement(optionId)
  if (!selection) return {}
  return selection.mode === 'single'
    ? { [selection.abilities[0] as AbilityKey]: 2 }
    : Object.fromEntries(selection.abilities.map((ability) => [ability, 1]))
}

export function getAbilityImprovementEligibility(
  abilities: AbilityScores,
  optionId: string,
  abilityCap = 20,
): { available: boolean; reason: string } {
  const bonuses = abilityImprovementBonuses(optionId)
  const exceeded = ABILITY_KEYS.find((ability) => abilities[ability] + (bonuses[ability] ?? 0) > abilityCap)
  return exceeded
    ? { available: false, reason: `${ABILITY_LABELS[exceeded]}提高后会超过${abilityCap}` }
    : { available: true, reason: '' }
}

export function applyAbilityImprovement(abilities: AbilityScores, optionId: string, abilityCap = 20): AbilityScores {
  const bonuses = abilityImprovementBonuses(optionId)
  return Object.fromEntries(ABILITY_KEYS.map((ability) => [
    ability,
    Math.min(abilityCap, abilities[ability] + (bonuses[ability] ?? 0)),
  ])) as unknown as AbilityScores
}

/** 专长属性上限：传奇恩惠 30，其余 20；子选择可单独声明。 */
export function getFeatAbilityCap(feat: FeatRule, choice?: FeatChoiceSpec): number {
  if (choice?.abilityCap !== undefined) return choice.abilityCap
  return feat.category === 'epic-boon' ? 30 : 20
}

export function getFeatEligibility(
  selectedFeat: FeatRule,
  context: FeatEligibilityContext,
): { available: boolean; reasons: readonly string[] } {
  const reasons: string[] = []
  const kindred = context.hasKindredClass ?? context.classId === 'class-2024-kindred'
  if (selectedFeat.id.startsWith('feat-2024-tp-vtm-') && !kindred
    && !(selectedFeat.category === 'bloodline' && context.acquiredFeatIds?.includes('feat-2024-tp-thin-blooded'))) reasons.push('需要血族职业')
  if (selectedFeat.id === 'feat-2024-tp-thin-blooded' && kindred) reasons.push('薄血与血族职业互斥')
  const minimumLevel = selectedFeat.prerequisite?.minimumLevel
  if (minimumLevel !== undefined && (context.level === undefined || context.level < minimumLevel)) {
    reasons.push(`需要${minimumLevel}级`)
  }
  const minimum = selectedFeat.prerequisite?.abilityMinimum
  if (minimum && !minimum.anyOf.some((ability) => context.abilities[ability] >= minimum.score)) {
    reasons.push(`${minimum.anyOf.map((ability) => ABILITY_LABELS[ability]).join('或')}需要达到${minimum.score}`)
  }
  const requiredCapability = selectedFeat.prerequisite?.requiredCapability
  const requiredRaces = selectedFeat.prerequisite?.requiredRaceIds
  if (requiredRaces && !requiredRaces.some((id) => id === context.raceId || context.raceAliasIds?.includes(id))) reasons.push('种族前置不满足')
  const requiredSubraces = selectedFeat.prerequisite?.requiredSubraceIds
  if (requiredSubraces && !requiredSubraces.includes(context.subraceId ?? '')) reasons.push('子种族前置不满足')
  const requiredFeatIds = selectedFeat.prerequisite?.requiredFeatIds
  if (requiredFeatIds?.length && !requiredFeatIds.every((featId) => context.acquiredFeatIds?.includes(featId))) {
    reasons.push('需要先获得对应的前置专长')
  }
  const excludedFeatTag = selectedFeat.prerequisite?.excludedFeatTag
  if (excludedFeatTag && context.acquiredFeatTags?.includes(excludedFeatTag)) {
    reasons.push('不具有其他同类专长')
  }
  // 不可复选专长（含背景、物种、职业与手动授予）：候选阶段与最终查重共用同一来源清单，
  // 让玩家在时间线选择时就看见「已获得」及其来源，而不是等到最终校验才发现重复。
  const acquiredSources = selectedFeat.repeatable ? undefined : context.acquiredFeatSources?.[selectedFeat.id]
  if (acquiredSources?.length) {
    reasons.push(`已获得（${acquiredSources.join('、')}）`)
  }
  if (requiredCapability === 'spellcasting' && !context.canCastSpells) {
    reasons.push(`需要${capabilityLabels.spellcasting}`)
  }
  if (requiredCapability === 'spellcasting-or-pact' && !context.canCastSpells) {
    reasons.push(`需要${capabilityLabels['spellcasting-or-pact']}`)
  }
  if (requiredCapability === 'fighting-style' && !context.hasFightingStyle) {
    reasons.push(`需要${capabilityLabels['fighting-style']}`)
  }
  if (requiredCapability === 'fighting-style') return { available: reasons.length === 0, reasons }
  if (requiredCapability && requiredCapability !== 'spellcasting' && requiredCapability !== 'spellcasting-or-pact') {
    if (context.armorTrainings) {
      const training = armorTrainingByCapability[requiredCapability]
      if (!training || !context.armorTrainings.includes(training)) {
        reasons.push(`需要${capabilityLabels[requiredCapability] ?? requiredCapability}`)
      }
    } else if (!classCapabilities[context.classId]?.includes(requiredCapability)) {
      reasons.push(`需要${capabilityLabels[requiredCapability] ?? requiredCapability}`)
    }
  }
  return { available: reasons.length === 0, reasons }
}

/** 按类别与获得节点等级筛选专长候选池；只返回当前仓库、来源启用且状态可选的条目。 */
export function getFeatPool(
  repository: RulesRepository,
  categories: readonly FeatCategory[],
  options: { readonly level?: number; readonly enabledSourceIds?: readonly string[] } = {},
): readonly FeatRule[] {
  return repository.feats.filter((feat) => {
    const category = feat.category ?? (repository.ruleset === '5e-2014' ? 'general' : undefined)
    if (!category || !categories.includes(category)) return false
    if (feat.status === 'unavailable') return false
    const minimumLevel = feat.prerequisite?.minimumLevel ?? 0
    if (options.level !== undefined && minimumLevel > options.level) return false
    if (options.enabledSourceIds !== undefined && !isSourceEnabled(feat.sourceIds, options.enabledSourceIds, repository)) return false
    return true
  })
}

function grantSourceKind(checkpointId: string): Exclude<FeatGrant['sourceKind'], 'manual'> {
  if (checkpointId.startsWith('race-') || checkpointId.startsWith('species-')) return 'species'
  if (checkpointId.includes('-subclass-') || checkpointId.startsWith('subclass-feature-')) return 'subclass'
  return 'class'
}

/** 起源专长检查点的所有者 id（`<所有者>-origin-feat`）；其它检查点返回 undefined。 */
export function originFeatOwnerId(checkpointId: string): string | undefined {
  const suffix = '-origin-feat'
  return checkpointId.endsWith(suffix) ? checkpointId.slice(0, -suffix.length) : undefined
}

/**
 * 该选择当前是否仍然生效（H1 孤立选择过滤）。
 *
 * 背景与物种的起源专长共用 `<所有者>-origin-feat` 检查点；更换背景或物种后，
 * 旧检查点的选择会残留在 `draft.selections` 中。若不过滤，旧背景授予的专长
 * 会继续计入派生与角色卡，故按「所有者是否仍是当前背景／物种」判定。
 * 专长子选择（`feat-child:<父检查点>:...`）随父检查点一并判定；其它检查点不受影响。
 */
export function isSelectionCheckpointActive(draft: CharacterDraft, checkpointId: string): boolean {
  const repository = getRulesRepository(draft.ruleset)
  const currentRace = draft.raceId ? repository.getRace(draft.raceId) : undefined
  if (currentRace?.lineage && draft.lineageHistory?.length) {
    const feats = checkpointId.startsWith('manual-feat-')
      ? (draft.manualEdits?.addedFeats ?? []).filter((grant) => manualFeatParentCheckpointId(grant.instanceId) === checkpointId).map((grant) => repository.getFeat(grant.featId))
      : draft.selections.filter((item) => item.checkpointId === checkpointId && !item.invalidatedAt).flatMap((item) => item.optionIds.map((id) => repository.getFeat(id)))
    if (feats.some((feat) => (feat?.prerequisite?.requiredRaceIds && !feat.prerequisite.requiredRaceIds.includes(currentRace.id)) || (feat?.prerequisite?.requiredSubraceIds && !feat.prerequisite.requiredSubraceIds.includes(draft.subraceId ?? '')))) return false
  }
  if (checkpointId.startsWith('manual-feat-')) {
    return (draft.manualEdits?.addedFeats ?? []).some((grant) => manualFeatParentCheckpointId(grant.instanceId) === checkpointId)
  }
  const ownerId = originFeatOwnerId(checkpointId)
  if (ownerId) {
    if (ownerId !== draft.backgroundId && ownerId !== draft.raceId && ownerId !== draft.subraceId) return false
    const repository = getRulesRepository(draft.ruleset)
    const owner = repository.getRace(ownerId) ?? repository.getBackground(ownerId)
    if (!owner || !isSourceEnabled(owner.sourceIds, draft.enabledSourceIds, repository)) return false
    if (ownerId === 'race-2014-custom-lineage') {
      const records = draft.selections.filter((item) => item.checkpointId === checkpointId && !item.invalidatedAt)
      const feat = records.length === 1 && records[0]?.optionIds.length === 1 ? repository.getFeat(records[0].optionIds[0] ?? '') : undefined
      if (!feat || (feat.category ?? 'general') !== 'general' || !isSourceEnabled(feat.sourceIds, draft.enabledSourceIds, repository)) return false
      const key = draft.raceAbilityChoices.length === 1 ? draft.raceAbilityChoices[0] : undefined
      const abilities = { ...draft.baseAbilities }
      if (key && ABILITY_KEYS.includes(key) && abilities[key] + 2 <= 20) abilities[key] += 2
      const config = repository.getSpellcastingConfig(draft)
      return getFeatEligibility(feat, { abilities, classId: draft.classId ?? '', canCastSpells: Boolean(config && config.startsAtLevel <= 1), raceId: draft.raceId, level: 1, acquiredFeatIds: [], acquiredFeatTags: [] }).available
    }
    return true
  }
  if (checkpointId.startsWith('feat-child:')) {
    const parentCheckpointId = checkpointId.split(':')[1]
    if (parentCheckpointId === 'race-2014-custom-lineage-origin-feat') {
      const [, , featId, choiceId] = checkpointId.split(':')
      const choice = featId ? repository.getFeat(featId)?.choices?.find((item) => item.id === choiceId) : undefined
      const records = draft.selections.filter((item) => item.checkpointId === checkpointId && !item.invalidatedAt)
      const ids = records.length === 1 ? records[0]?.optionIds ?? [] : []
      if (!choice || ids.length < choice.minSelections || ids.length > choice.maxSelections || new Set(ids).size !== ids.length) return false
      if (choice.optionIds.length && ids.some((id) => !choice.optionIds.includes(id))) return false
      if ((choice.candidateKind === 'all-skills' || choice.candidateKind === 'proficient-skills') && ids.some((id) => !SKILL_IDS.includes(id))) return false
    }
    return parentCheckpointId ? isSelectionCheckpointActive(draft, parentCheckpointId) : true
  }
  return true
}

/** 汇总角色当前实际获得的专长，用于派生、重复校验与来源解释。 */
export function listFeatGrants(draft: CharacterDraft, repository: RulesRepository): readonly FeatGrant[] {
  const grants: FeatGrant[] = []
  const isEligibleEberronFeat = (feat: FeatRule) => !feat.id.startsWith('feat-2024-tp-ee-') ||
    ((feat.prerequisite?.minimumLevel ?? 1) <= draft.targetLevel &&
      (!feat.prerequisite?.requiredRaceIds || (feat.prerequisite.requiredRaceIds.includes(draft.raceId ?? '') &&
        isSourceEnabled(repository.getRace(draft.raceId ?? '')?.sourceIds ?? [], draft.enabledSourceIds, repository))))
  const background = draft.backgroundId ? repository.getBackground(draft.backgroundId) : undefined
  const replacement = eeReplacement(background, draft.raceId, draft.enabledSourceIds, repository.feats)
  const replaced = replacement && draft.selections.some(s => !s.invalidatedAt && s.checkpointId === replacement.id
    && s.optionIds.length === 1 && replacement.optionIds.includes(s.optionIds[0] ?? ''))
  const backgroundCheckpointId = replaced ? replacement.id : candidateBackgroundFeatCheckpointId(background)
  if (background && isSourceEnabled(background.sourceIds, draft.enabledSourceIds, repository)) {
    const chosen = backgroundCheckpointId
      ? draft.selections.find((item) => item.checkpointId === backgroundCheckpointId && !item.invalidatedAt)
      : undefined
    if (chosen) {
      for (const optionId of chosen.optionIds) {
        const feat = repository.getFeat(optionId)
        if (!feat || !isSourceEnabled(feat.sourceIds, draft.enabledSourceIds, repository)) continue
        grants.push({
          instanceId: buildFeatGrantInstanceId('background', background.id, feat.id, backgroundCheckpointId),
          featId: feat.id,
          sourceKind: 'background',
          sourceId: background.id,
          checkpointId: backgroundCheckpointId,
        })
      }
    } else if (background.originFeatId) {
      grants.push({
        instanceId: buildFeatGrantInstanceId('background', background.id, background.originFeatId),
        featId: background.originFeatId,
        sourceKind: 'background',
        sourceId: background.id,
      })
    }
  }
  for (const selection of draft.selections) {
    // 候选背景检查点由上方背景分支统一授予。
    if (selection.invalidatedAt || selection.checkpointId === backgroundCheckpointId || selection.checkpointId.endsWith('-ee-replacement')) continue
    // 孤立选择（换背景／物种后残留的旧起源专长检查点）不再授予。
    if (!isSelectionCheckpointActive(draft, selection.checkpointId)) continue
    for (const optionId of selection.optionIds) {
      const feat = repository.getFeat(optionId)
      if (!feat) continue
      if (!isSourceEnabled(feat.sourceIds, draft.enabledSourceIds, repository)) continue
      if (!isEligibleEberronFeat(feat)) continue
      const sourceKind = grantSourceKind(selection.checkpointId)
      grants.push({
        instanceId: buildFeatGrantInstanceId(sourceKind, selection.checkpointId, feat.id, selection.checkpointId),
        featId: feat.id,
        sourceKind,
        sourceId: selection.checkpointId,
        checkpointId: selection.checkpointId,
      })
    }
  }
  for (const manualGrant of draft.manualEdits?.addedFeats ?? []) {
    if (!isSelectionCheckpointActive(draft, manualFeatParentCheckpointId(manualGrant.instanceId))) continue
    const feat = repository.getFeat(manualGrant.featId)
    if (!feat || !isSourceEnabled(feat.sourceIds, draft.enabledSourceIds, repository)) continue
    if (!isEligibleEberronFeat(feat)) continue
    grants.push({
      instanceId: manualGrant.instanceId,
      featId: feat.id,
      sourceKind: 'manual',
      sourceId: manualGrant.instanceId,
      checkpointId: manualFeatParentCheckpointId(manualGrant.instanceId),
    })
  }
  // 起源专长替代（如贵族／智者背景用狂野天赋替换固定起源专长）：
  // 当背景声明可替代类别且已获得该类别专长时，移除固定起源专长授予。
  const substitutions = background?.originFeatSubstitutions
  if (substitutions?.length) {
    const replaced = grants.some((grant) => {
      const feat = repository.getFeat(grant.featId)
      return Boolean(feat?.category && substitutions.some((item) => item.category === feat.category && feat.sourceIds.some((id) => item.sourceIds.includes(id))))
    })
    if (replaced) {
      const replacedIds = new Set<string>()
      if (background?.originFeatId) replacedIds.add(background.originFeatId)
      const backgroundFeatCheckpoint = background?.originFeatOptions?.length ? `${background.id}-origin-feat` : undefined
      return grants.filter((grant) => !(
        grant.sourceKind === 'background'
        && (replacedIds.has(grant.featId) || (backgroundFeatCheckpoint !== undefined && grant.checkpointId === backgroundFeatCheckpoint))
      ))
    }
  }
  return grants
}

/**
 * 专长授予来源的中文标签（H3）：角色卡、跑团面板与导出共用，
 * 让玩家能看出某条专长来自背景、物种还是职业检查点。
 */
export function formatFeatGrantSource(grant: FeatGrant, repository: RulesRepository): string {
  if (grant.sourceKind === 'manual') return '手动添加'
  if (grant.sourceKind === 'background') {
    const background = repository.getBackground(grant.sourceId)
    return background ? `起源专长 · ${background.name}` : '起源专长'
  }
  if (grant.sourceKind === 'species') return '物种授予'
  if (grant.sourceKind === 'subclass') return '子职选择'
  return '职业选择'
}

/**
 * 重复授予提示中的来源标签：优先给出可定位的节点（如「4级属性提升或专长」）或背景名，
 * 让玩家知道该去哪一处修改已有记录；缺少节点标题时退回通用来源标签。
 */
export function formatFeatGrantOrigin(
  grant: FeatGrant,
  repository: RulesRepository,
  checkpointTitles?: ReadonlyMap<string, string>,
): string {
  if (grant.sourceKind === 'background') {
    const background = repository.getBackground(grant.sourceId)
    return background ? `背景：${background.name}` : '背景'
  }
  if (grant.sourceKind === 'manual') return '手动添加'
  const title = grant.checkpointId ? checkpointTitles?.get(grant.checkpointId) : undefined
  return title ?? formatFeatGrantSource(grant, repository)
}

/**
 * 汇总「已获得且不可复选」的专长来源（featId → 来源标签，同来源去重）。
 * 时间线候选禁用与最终查重共用；可复选专长不参与，故不会阻止合法的再次选择。
 */
export function listAcquiredFeatSources(
  grants: readonly FeatGrant[],
  repository: RulesRepository,
  checkpointTitles?: ReadonlyMap<string, string>,
): Readonly<Record<string, readonly string[]>> {
  const sources: Record<string, string[]> = {}
  for (const grant of grants) {
    const feat = repository.getFeat(grant.featId)
    if (!feat || feat.repeatable) continue
    const label = formatFeatGrantOrigin(grant, repository, checkpointTitles)
    const labels = sources[grant.featId] ?? (sources[grant.featId] = [])
    if (!labels.includes(label)) labels.push(label)
  }
  return sources
}

/** 角色当前生效的专长条目（按授予顺序去重）。 */
export function listActiveFeats(draft: CharacterDraft, repository: RulesRepository): readonly FeatRule[] {
  const seen = new Set<string>()
  const feats: FeatRule[] = []
  for (const grant of listFeatGrants(draft, repository)) {
    if (seen.has(grant.featId)) continue
    const feat = repository.getFeat(grant.featId)
    if (!feat) continue
    seen.add(grant.featId)
    feats.push(feat)
  }
  return feats
}

/** 专长授予的技能熟练、专精与“未熟练则熟练／已熟练则专精”选择。 */
export interface FeatSkillSelections {
  readonly proficiencies: Set<string>
  readonly expertise: Set<string>
  readonly conditional: readonly string[]
  readonly allSkills: boolean
}

export function collectFeatSkillSelections(draft: CharacterDraft, repository: RulesRepository): FeatSkillSelections {
  // 2014 同类专长保持既有派生行为（B04 不改变 2014）；仅 2024 接入技能熟练与专精派生。
  if (repository.ruleset !== '5e-2024') {
    return { proficiencies: new Set(), expertise: new Set(), conditional: [], allSkills: false }
  }
  const proficiencies = new Set<string>()
  const expertise = new Set<string>()
  const conditional: string[] = []
  const active = listActiveFeats(draft, repository)
  if (active.some(f => f.id === 'feat-2024-tp-aquatic-adaptation')) proficiencies.add('skill-athletics')
  if (active.some(f => f.id === 'feat-2024-tp-ee-kheshdar-training')) {
    proficiencies.add('skill-stealth')
    expertise.add('skill-stealth')
  }
  const allSkills = active.some((feat) => feat.grantsAllSkillProficiencies === true)
  for (const selection of draft.selections) {
    if (selection.invalidatedAt || !selection.checkpointId.startsWith('feat-child:') || !isSelectionCheckpointActive(draft, selection.checkpointId)) continue
    const [, parentCheckpointId, featId, choiceId] = selection.checkpointId.split(':')
    const feat = featId ? repository.getFeat(featId) : undefined
    if (!feat) continue
    const parentActive = Boolean(parentCheckpointId && featId && isFeatGrantParentActive(draft, parentCheckpointId, featId))
    if (!parentActive) continue
    if (parentCheckpointId && !isSelectionCheckpointActive(draft, parentCheckpointId)) continue
    const choice = feat.choices?.find((item) => item.id === choiceId)
    if (!choice) continue
    for (const optionId of selection.optionIds) {
      if (!optionId.startsWith('skill-')) continue
      if (choice.candidateKind === 'proficient-skills') {
        expertise.add(optionId)
        continue
      }
      if (choice.candidateKind !== 'all-skills') continue
      if (choice.grantsExpertise) expertise.add(optionId)
      if (choice.expertiseIfProficient) conditional.push(optionId)
      else proficiencies.add(optionId)
    }
  }
  return { proficiencies, expertise, conditional, allSkills }
}

/** 角色当前护甲训练：职业授予 + 已生效专长授予。 */
export function collectArmorTrainings(draft: CharacterDraft, repository: RulesRepository): readonly ArmorTraining[] {
  const trainings = new Set<ArmorTraining>()
  if (getValidPersonaWornIds(draft).includes('tp-vss-bard-persona-worn-gladiator')) trainings.add('shield')
  for (const effect of getSpeciesEffectOptions(draft, repository)) if (effect.armorTraining) trainings.add(effect.armorTraining)
  const classRule = draft.classId ? repository.getClass(draft.classId) : undefined
  if (classRule && isSourceEnabled(classRule.sourceIds, draft.enabledSourceIds, repository)) {
    for (const training of classRule.armorTraining ?? []) trainings.add(training)
  }
  for (const feat of listActiveFeats(draft, repository)) {
    for (const training of feat.armorTraining ?? []) trainings.add(training)
  }
  // 选择类特性可附带训练（如 2024 牧师圣职·保护者）。
  for (const selection of draft.selections) {
    if (selection.invalidatedAt) continue
    for (const optionId of selection.optionIds) {
      const option = repository.getOption(optionId)
      if (!option || !isSourceEnabled(option.sourceIds, draft.enabledSourceIds, repository)) continue
      for (const training of option.armorTraining ?? []) trainings.add(training)
    }
  }
  // 子职特性可授予训练（如 2024 勇气学院·战争训练）。
  for (const feature of listCharacterFeatures(draft, repository)) {
    if (!('subclassId' in feature) || !isSourceEnabled(feature.sourceIds, draft.enabledSourceIds, repository)) continue
    for (const training of feature.armorTraining ?? []) trainings.add(training)
  }
  return [...trainings]
}

/** 职业是否在指定等级前授予战斗风格特性（用于战斗风格专长前置）。 */
export function classHasFightingStyle(
  repository: RulesRepository,
  classId: string | undefined,
  level: number,
): boolean {
  if (!classId) return false
  const classRule = repository.getClass(classId)
  return Boolean(classRule?.checkpoints.some((checkpoint) => checkpoint.kind === 'fighting-style' && checkpoint.level <= level))
}

/**
 * 检查点动态选择数量：默认取 min/max；声明按熟练加值时取当前熟练加值。
 *
 * 兼职口径（MC-B05）：
 * - `selectionCountFrom: 'proficiency-bonus'` 按**角色总等级**的熟练加值（2014 与 2024 同）。
 * - `selectionCountByLevel` 是**职业等级表**（如 2024 战士武器精通 3／4／5／6），
 *   检查点带 `classId` 时取该职业等级，否则退回总等级（单职业草稿两者相等）。
 */
export function getCheckpointSelectionBounds(
  draft: CharacterDraft,
  checkpoint: ChoiceCheckpoint,
): { readonly min: number; readonly max: number } {
  if (checkpoint.selectionCountFrom === 'proficiency-bonus') {
    const bonus = 2 + Math.floor((Math.max(1, getTotalLevel(draft) || draft.targetLevel) - 1) / 4)
    return { min: bonus, max: bonus }
  }
  if (checkpoint.selectionCountByLevel?.length) {
    const classLevel = checkpoint.classId ? getClassLevel(draft, checkpoint.classId) : 0
    const effectiveLevel = classLevel > 0 ? classLevel : getTotalLevel(draft) || draft.targetLevel
    const level = Math.min(Math.max(1, Math.trunc(effectiveLevel)), checkpoint.selectionCountByLevel.length)
    const count = Math.max(0, checkpoint.selectionCountByLevel[level - 1] ?? 0)
    return { min: count, max: count }
  }
  return { min: checkpoint.minSelections, max: checkpoint.maxSelections }
}

/** 解析专长自带属性提升子选项（`feat-bonus-<ability>-<1|2>`）。 */
export function decodeFeatBonusOption(optionId: string): { readonly ability: AbilityKey; readonly amount: number } | undefined {
  const match = /^feat-bonus-(str|dex|con|int|wis|cha)-([12])$/.exec(optionId)
  if (!match) return undefined
  return { ability: match[1] as AbilityKey, amount: Number(match[2]) }
}

/**
 * 专长属性提升子选项的显示标签（如“智力 +1”）；非该类型返回 undefined。
 * 时间线子检查点、角色卡与导出统一使用，避免再显示原始 ID（B09-09）。
 */
export function formatFeatBonusOption(repository: RulesRepository, optionId: string): string | undefined {
  const decoded = decodeFeatBonusOption(optionId)
  if (!decoded) return undefined
  return repository.getOption(optionId)?.name || `${ABILITY_LABELS[decoded.ability]} +${decoded.amount}`
}

/** 解析专长子选择中的属性提升选择（`feat-bonus-<ability>-1`），用于授予法术的施法属性。 */
export function getFeatChosenAbility(
  draft: CharacterDraft,
  parentCheckpointId: string | undefined,
  featId: string,
): AbilityKey | undefined {
  if (!parentCheckpointId) return undefined
  const selection = draft.selections.find((item) =>
    item.checkpointId === `feat-child:${parentCheckpointId}:${featId}:ability` && !item.invalidatedAt)
  if (selection && !isSelectionCheckpointActive(draft, selection.checkpointId)) return undefined
  for (const optionId of selection?.optionIds ?? []) {
    const decoded = decodeFeatBonusOption(optionId)
    if (decoded) return decoded.ability
  }
  return undefined
}
