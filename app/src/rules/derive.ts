import { hemocraftAbility } from '@/rules/hemocraft'
import { ABILITY_LABELS, formatAbilityModifierLabel } from '@/rules/data/ability-labels'
import { SKILL_IDS } from '@/rules/data/skill-ids'
import { getRulesRepository } from '@/rules/repositories'
import { canBenefitFromShield, getActiveEquippedEquipment } from '@/rules/equipment-state'
import { applyAbilityImprovement, collectFeatSkillSelections, decodeAbilityImprovement, getFeatAbilityCap, isFeatGrantParentActive, isSelectionCheckpointActive, listActiveFeats } from '@/rules/feats'
import { getBackgroundAbilityBonuses, getDraftSpeciesRules, getSpeciesEffectOptions, getSpeciesHitPointBonus, getValidSpeciesChoice } from '@/rules/origins'
import { getSubclassDerivedEffects } from '@/rules/subclass-effects'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { getClassLevel, getClassSubclassId, getPrimaryClassId, getTotalLevel } from '@/rules/multiclass'
import { deriveMulticlassHitPoints, getClassLevelLabel, getHitDiceFaces } from '@/rules/multiclass-session'
import { isSourceEnabled } from '@/rules/source-books'
import { artificerInfusions2014 } from '@/rules/data/artificer-2014'
import { getSpellcastingConfig } from '@/rules/spellcasting'
import { getSpeciesLegacyBenefits } from '@/rules/species-legacy'
import { normalizeManualEdits } from '@/rules/manual-edits'
import type { RaceRule } from '@/types/rules'
import type {
  AbilityKey,
  AbilityScores,
  CharacterDraft,
  DerivedCharacter,
  DerivedCharacterSummary,
  DerivedValue,
  ValueSource,
} from '@/types/character'

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2)
}

export function proficiencyBonus(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4)
}

/**
 * 收集种族固定技能熟练与自选结果（沿 parentRaceId 链叠加，子种族不替换父种族）。
 */
export function collectRaceSkillIds(draft: Pick<CharacterDraft, 'raceId' | 'subraceId' | 'raceSkillChoices' | 'enabledSourceIds'> & Partial<Pick<CharacterDraft, 'ruleset' | 'selections' | 'targetLevel' | 'lineageHistory'>>): readonly string[] {
  const repository = getRulesRepository(draft.ruleset ?? '5e-2014')
  const legacy = getSpeciesLegacyBenefits({ ...draft, ruleset: draft.ruleset ?? '5e-2014' }, repository)
  const ids: string[] = legacy.flatMap((item) => item.skillId ? [item.skillId] : [])
  const visited = new Set<string>()
  const visit = (raceId: string | undefined): void => {
    if (!raceId || visited.has(raceId)) return
    visited.add(raceId)
    const race = repository.getRace(raceId)
    if (!race || !isSourceEnabled(race.sourceIds, draft.enabledSourceIds, repository)) return
    if (race.parentRaceId) visit(race.parentRaceId)
    ids.push(...(race.skillProficiencies ?? []))
    const spec = race.lineage && legacy.length ? undefined : race.skillProficiencyChoices
    const selected = draft.raceSkillChoices ?? []
    if (spec && selected.length === spec.count && new Set(selected).size === selected.length && selected.every((id) => (spec.optionIds ?? SKILL_IDS).includes(id))) ids.push(...selected)
    for (const choice of race.choices ?? []) if (choice.grantsSkillProficiency) ids.push(...(getValidSpeciesChoice({ ...draft, selections: draft.selections ?? [], targetLevel: draft.targetLevel ?? 1 }, repository, choice.id) ?? []))
  }
  visit(draft.subraceId ?? draft.raceId)
  const effects = getSpeciesEffectOptions({ ...draft, selections: draft.selections ?? [], targetLevel: draft.targetLevel ?? 1 }, repository)
  for (const effect of effects) if (effect.skillId) ids.push(effect.skillId)
  return [...new Set(ids)]
}

/** 解析专长授予的豁免熟练：feat-child 子选择中带豁免授予语义的属性（如强健身心）。返回 属性 → 专长名。 */
function collectFeatSavingThrowAbilities(draft: CharacterDraft): Readonly<Partial<Record<AbilityKey, string>>> {
  const repository = getRulesRepository(draft.ruleset)
  const result: Partial<Record<AbilityKey, string>> = {}
  for (const selection of draft.selections) {
    if (selection.invalidatedAt || !selection.checkpointId.startsWith('feat-child:') || !isSelectionCheckpointActive(draft, selection.checkpointId)) continue
    const [, parentCheckpointId, featId, choiceId] = selection.checkpointId.split(':')
    const feat = featId ? repository.getFeat(featId) : undefined
    if (!feat || !isSourceEnabled(feat.sourceIds, draft.enabledSourceIds, repository)) continue
    const parentActive = Boolean(parentCheckpointId && featId && isFeatGrantParentActive(draft, parentCheckpointId, featId))
    if (!parentActive) continue
    if (parentCheckpointId && !isSelectionCheckpointActive(draft, parentCheckpointId)) continue
    const choice = feat.choices?.find((item) => item.id === choiceId && item.grantSavingThrowProficiency)
    if (!choice) continue
    for (const optionId of selection.optionIds) {
      const match = /^feat-bonus-(str|dex|con|int|wis|cha)-1$/.exec(optionId)
      if (match) result[match[1] as AbilityKey] = feat.name
    }
  }
  return result
}

/** 全部 18 项技能 ID（已移至叶子模块，此处转出以保持既有导入路径可用）。 */
export { SKILL_IDS }

function addAbilities(base: AbilityScores, bonus: Partial<AbilityScores>): AbilityScores {
  return {
    str: base.str + (bonus.str ?? 0),
    dex: base.dex + (bonus.dex ?? 0),
    con: base.con + (bonus.con ?? 0),
    int: base.int + (bonus.int ?? 0),
    wis: base.wis + (bonus.wis ?? 0),
    cha: base.cha + (bonus.cha ?? 0),
  }
}

export function getFlexibleBonusRule(race: RaceRule | undefined, subrace: RaceRule | undefined): RaceRule | undefined {
  if (subrace && (subrace.flexibleBonusCount ?? 0) > 0) return subrace
  if (subrace && (subrace.flexibleBonusGroups?.length ?? 0) > 0) return subrace
  if (subrace && (subrace.flexibleBonusAlternatives?.length ?? 0) > 0) return subrace
  return race
}

export function getFlexibleBonusGroups(rule: RaceRule | undefined, optionId: string | undefined): RaceRule['flexibleBonusGroups'] {
  if (!rule?.flexibleBonusAlternatives?.length) return rule?.flexibleBonusGroups
  const option = optionId === undefined ? rule.flexibleBonusAlternatives[0] : rule.flexibleBonusAlternatives.find((item) => item.id === optionId)
  return option?.groups ?? []
}

export function getRaceAbilityBonuses(draft: CharacterDraft): Partial<AbilityScores> {
  const repository = getRulesRepository(draft.ruleset)
  const selectedRace = draft.raceId ? repository.getRace(draft.raceId) : undefined
  const selectedSubrace = draft.subraceId ? repository.getRace(draft.subraceId) : undefined
  const race = selectedRace && isSourceEnabled(selectedRace.sourceIds, draft.enabledSourceIds, repository) ? selectedRace : undefined
  const subrace = selectedSubrace && isSourceEnabled(selectedSubrace.sourceIds, draft.enabledSourceIds, repository) ? selectedSubrace : undefined
  const baseBonuses = subrace?.replacesParentBonuses ? {} : race?.fixedAbilityBonuses ?? {}
  const fixedBonuses: Partial<Record<AbilityKey, number>> = { ...baseBonuses, ...subrace?.fixedAbilityBonuses }
  const flexibleRule = getFlexibleBonusRule(race, subrace)

  const flexibleGroups = getFlexibleBonusGroups(flexibleRule, draft.raceAbilityBonusOptionId)
  const count = flexibleGroups?.reduce((sum, group) => sum + group.count, 0) ?? flexibleRule?.flexibleBonusCount ?? 0
  const allowedKeys: readonly string[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
  if (draft.raceAbilityChoices.length !== count || new Set(draft.raceAbilityChoices).size !== count || draft.raceAbilityChoices.some((key) => !allowedKeys.includes(key) || flexibleRule?.excludedFlexibleAbilityKeys?.includes(key))) return fixedBonuses
  if (flexibleGroups !== undefined) {
    let index = 0
    for (const group of flexibleGroups) {
      for (let i = 0; i < group.count; i++) {
        const key = draft.raceAbilityChoices[index++]
        if (key) fixedBonuses[key] = (fixedBonuses[key] ?? 0) + group.value
      }
    }
  } else {
    const flexibleValue = flexibleRule?.flexibleBonusValue ?? 1
    for (const key of draft.raceAbilityChoices.slice(0, flexibleRule?.flexibleBonusCount ?? 0)) {
      fixedBonuses[key] = (fixedBonuses[key] ?? 0) + flexibleValue
    }
  }
  return fixedBonuses
}

/** 获得时点校验范围：只计入等级严格小于 `belowLevel` 的检查点选择。 */
export interface AbilityDerivationScope {
  readonly belowLevel?: number
  readonly checkpointLevels?: ReadonlyMap<string, number>
}

function selectionLevel(checkpointId: string, scope: AbilityDerivationScope): number | undefined {
  const direct = scope.checkpointLevels?.get(checkpointId)
  if (direct !== undefined) return direct
  if (checkpointId.startsWith('feat-child:')) {
    const parentCheckpointId = checkpointId.split(':')[1]
    return parentCheckpointId ? scope.checkpointLevels?.get(parentCheckpointId) : undefined
  }
  return undefined
}

function applyAbilityImprovements(
  abilities: AbilityScores,
  draft: CharacterDraft,
  ignoredCheckpointId?: string,
  scope: AbilityDerivationScope = {},
): AbilityScores {
  const repository = getRulesRepository(draft.ruleset)
  let improved = { ...abilities }

  for (const selection of draft.selections) {
    if (selection.invalidatedAt || selection.checkpointId === ignoredCheckpointId || !isSelectionCheckpointActive(draft, selection.checkpointId)) continue
    if (scope.belowLevel !== undefined) {
      const level = selectionLevel(selection.checkpointId, scope)
      if (level !== undefined && level >= scope.belowLevel) continue
    }
    if (selection.checkpointId.startsWith('feat-child:')) {
      const [, parentCheckpointId, featId, choiceId] = selection.checkpointId.split(':')
      const parentActive = Boolean(parentCheckpointId && featId && isFeatGrantParentActive(draft, parentCheckpointId, featId))
      const parentOwned = !parentCheckpointId || isSelectionCheckpointActive(draft, parentCheckpointId)
      const feat = featId ? repository.getFeat(featId) : undefined
      if (!parentActive || !parentOwned || !feat || !isSourceEnabled(feat.sourceIds, draft.enabledSourceIds, repository)) continue
      const choice = feat.choices?.find((item) => item.id === choiceId)
      const abilityCap = getFeatAbilityCap(feat, choice)
      for (const optionId of selection.optionIds) {
        const match = /^feat-bonus-(str|dex|con|int|wis|cha)-([12])$/.exec(optionId)
        if (match) {
          const ability = match[1] as AbilityKey
          const amount = Number(match[2])
          improved = { ...improved, [ability]: Math.min(abilityCap, improved[ability] + amount) }
          continue
        }
        if (decodeAbilityImprovement(optionId)) {
          improved = applyAbilityImprovement(improved, optionId, abilityCap)
        }
      }
      continue
    }
    const improvementOptionId = selection.optionIds.find((optionId) => {
      if (!decodeAbilityImprovement(optionId)) return false
      const option = repository.getOption(optionId) ?? repository.getFeat(optionId)
      return !option || isSourceEnabled(option.sourceIds, draft.enabledSourceIds, repository)
    })
    if (improvementOptionId) improved = applyAbilityImprovement(improved, improvementOptionId)
  }

  if (draft.ruleset === '5e-2024' && draft.enabledSourceIds?.includes('source-2024-tp-vtm')) {
    const level = getClassLevel(draft, 'class-2024-kindred')
    const clan = getClassSubclassId(draft, 'class-2024-kindred')
    const result = { ...improved }
    const brujah = clan === 'subclass-2024-kindred-brujah' && level >= 18
    function raise(key: AbilityKey, amount: number, cap = 25) {
      result[key] = Math.max(result[key], Math.min(result[key] + amount, cap))
    }
    if (brujah) raise('str', 4, 30)
    if (level >= 9 && clan === 'subclass-2024-kindred-nosferatu') raise('str', 2)
    if (level >= 9 && clan === 'subclass-2024-kindred-toreador') raise('dex', 2)
    const selected = draft.selections.find(s => !s.invalidatedAt && s.checkpointId === 'class-2024-kindred-awakening-20')?.optionIds ?? []
    const keys = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).filter(k => selected.includes('class-2024-kindred-awaken-' + k))
    if (level >= 20 && selected.length === 4 && keys.length === 4) for (const k of keys) raise(k, 2, k === 'str' && brujah ? 30 : 25)
    return result
  }
  return improved
}

export function deriveAbilities(
  draft: CharacterDraft,
  ignoredCheckpointId?: string,
  scope?: AbilityDerivationScope,
): AbilityScores {
  const repository = getRulesRepository(draft.ruleset)
  const originAbilities = addAbilities(
    addAbilities(draft.baseAbilities, getRaceAbilityBonuses(draft)),
    getBackgroundAbilityBonuses(draft, repository),
  )
  const improved = applyAbilityImprovements(originAbilities, draft, ignoredCheckpointId, scope)
  if (draft.ruleset === '5e-2024' && draft.enabledSourceIds?.includes('source-2024-tp-pugilist') && getClassLevel(draft, 'class-2024-pugilist') === 20) {
    return { ...improved, str: Math.max(improved.str, Math.min(improved.str + 2, 23)), con: Math.max(improved.con, Math.min(improved.con + 2, 23)) }
  }
  return improved
}

function derived(value: number, sources: readonly ValueSource[]): DerivedValue<number> {
  return { value, sources }
}

function withManualAdjustment(value: DerivedValue<number>, adjustment: number | undefined, field: string): DerivedValue<number> {
  if (!adjustment) return value
  return derived(value.value + adjustment, [...value.sources, {
    id: `manual-${field}`,
    label: '人工调整',
    value: adjustment,
    detail: adjustment > 0 ? `人工增加 ${adjustment}` : `人工减少 ${Math.abs(adjustment)}`,
  }])
}

export function deriveCharacter(draft: CharacterDraft): DerivedCharacter {
  const repository = getRulesRepository(draft.ruleset)
  const manual = normalizeManualEdits(draft.manualEdits)
  const systemAbilities = deriveAbilities(draft)
  const abilityKeys: readonly AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha']
  const abilities = Object.fromEntries(abilityKeys.map((key) => [key, systemAbilities[key] + (manual.abilityAdjustments[key] ?? 0)])) as unknown as AbilityScores
  const modifiers = Object.fromEntries(abilityKeys.map((key) => [key, abilityModifier(abilities[key])])) as Record<AbilityKey, number>
  const systemProficiency = proficiencyBonus(getTotalLevel(draft) || draft.targetLevel)
  const proficiency = systemProficiency + manual.proficiencyBonusAdjustment
  const selectedClass = draft.classId ? repository.getClass(draft.classId) : undefined
  const classRule = selectedClass && isSourceEnabled(selectedClass.sourceIds, draft.enabledSourceIds, repository) ? selectedClass : undefined
  const selectedSubclass = draft.subclassId ? repository.getSubclass(draft.subclassId) : undefined
  const subclassId = selectedSubclass && isSourceEnabled(selectedSubclass.sourceIds, draft.enabledSourceIds, repository) ? selectedSubclass.id : undefined
  const subclassEffects = getSubclassDerivedEffects(subclassId, draft.targetLevel)
  const subclassFeatures = listCharacterFeatures(draft, repository).filter(feature => 'subclassId' in feature)
  const incarnationOfCorruption = subclassFeatures.find(feature => feature.id === 'tp-tal-druid-blight-incarnation-of-corruption')
  const corruptionArmorBonus = incarnationOfCorruption ? 2 : 0
  const selectedRace = draft.raceId ? repository.getRace(draft.raceId) : undefined
  const selectedSubrace = draft.subraceId ? repository.getRace(draft.subraceId) : undefined
  const race = selectedRace && isSourceEnabled(selectedRace.sourceIds, draft.enabledSourceIds, repository) ? selectedRace : undefined
  const subrace = selectedSubrace && isSourceEnabled(selectedSubrace.sourceIds, draft.enabledSourceIds, repository) ? selectedSubrace : undefined
  const activeFeats = listActiveFeats(draft, repository)
  const featHitPointBonus = activeFeats.reduce((sum, feat) => sum + (feat.hitPointBonusPerLevel ?? 0) * draft.targetLevel + (feat.hitPointBonus ?? 0), 0)
  const speciesHitPointBonus = getSpeciesHitPointBonus(draft, repository)
  const featHitPointNames = activeFeats
    .filter((feat) => (feat.hitPointBonusPerLevel ?? 0) > 0 || (feat.hitPointBonus ?? 0) > 0)
    .map((feat) => feat.name)
  const featSpeedBonus = activeFeats.reduce((sum, feat) => sum + (feat.speedBonus ?? 0), 0)
  const featSpeedNames = activeFeats.filter((feat) => (feat.speedBonus ?? 0) > 0).map((feat) => feat.name)
  // 兼职口径（MC-B03）：起始职业 1 级最大值只算一次，后续每级按**所升职业**的后续升级生命值。
  const hitPointDetail = deriveMulticlassHitPoints(draft, abilities.con)
  const hp = hitPointDetail.total
    + subclassEffects.hitPointBonus
    + featHitPointBonus
    + speciesHitPointBonus
  const equippedItems = getActiveEquippedEquipment(draft, repository)
  const speciesOptions = getSpeciesEffectOptions(draft, repository)
  const optionBase = speciesOptions.find(o => o.unarmoredBase)?.unarmoredBase
  const naturalArmorOwner = getDraftSpeciesRules(draft, repository).find((item) => item.naturalArmor || optionBase)
  const naturalArmor = naturalArmorOwner?.naturalArmor ?? (optionBase ? { base: optionBase, requiresUnarmored: true, addsDexterity: true, forbidsArmor: false } : undefined)
  const plating = speciesOptions.find((item) => item.armor)
  const equippedArmor = (naturalArmor?.forbidsArmor || plating ? [] : equippedItems)
    .find((item) => item?.category === 'armor')
  const equippedShield = equippedItems
    .find((item) => item?.category === 'shield')
  const activeInfusions = draft.classId === 'class-2014-artificer'
    ? (draft.infusionAssignments ?? []).flatMap((assignment) => {
      const entry = draft.inventory.find((item) => item.id === assignment.inventoryEntryId && item.equippedQuantity > 0)
      const item = entry ? repository.getEquipment(entry.itemId) : undefined
      const infusion = artificerInfusions2014.find((candidate) => candidate.id === assignment.infusionId)
      const known = draft.selections.some((selection) => !selection.invalidatedAt && selection.optionIds.includes(assignment.infusionId))
      return entry && item && infusion && known && infusion.minimumLevel <= draft.targetLevel
        && isSourceEnabled(infusion.sourceIds, draft.enabledSourceIds, repository)
        && infusion.eligibleCategories.some((category) => category === item.category)
        ? [{ assignment, entry, item, infusion }]
        : []
    })
    : []
  const infusionBonusFor = (itemId: string | undefined): number => {
    const active = activeInfusions.find((record) => record.item?.id === itemId)
    if (!active?.infusion.magicBonus) return 0
    return draft.targetLevel >= 10 && ['infusion-2014-enhanced-defense', 'infusion-2014-enhanced-weapon', 'infusion-2014-enhanced-arcane-focus'].includes(active.infusion.id)
      ? 2
      : active.infusion.magicBonus
  }
  const hasHeavyArmor = equippedArmor?.id === 'chain-mail'
  const hasShield = Boolean(equippedShield)
  const subclassRule = subclassId && selectedSubclass?.classId === classRule?.id && selectedSubclass && getClassLevel(draft, selectedSubclass.classId) >= selectedSubclass.selectionLevel ? selectedSubclass : undefined
  const bravado = draft.ruleset === '5e-2014' && draft.enabledSourceIds?.includes('tp-illrigger-index')
    && getClassLevel(draft, 'class-2014-illrigger') >= 2 && draft.selections.some(s => !s.invalidatedAt
      && s.checkpointId === 'class-2014-illrigger-mastery-2' && s.optionIds.includes('class-2014-illrigger-bravado'))
  const unarmoredDefense = classRule?.unarmoredDefense ?? subclassRule?.unarmoredDefense ?? (bravado ? { ability: 'cha' as const, allowsShield: true } : undefined)
  const unarmoredDefenseSourceName = bravado ? '傲慢' : classRule?.unarmoredDefense ? classRule.name : subclassRule?.unarmoredDefense ? subclassRule.name : undefined
  const barbarianUnarmored = draft.classId === 'class-2014-barbarian' && !equippedArmor
  const monkUnarmored = draft.classId === 'class-2014-monk' && !equippedArmor && !hasShield
  let baseArmor = equippedArmor
    ? (equippedArmor.armorBase ?? 10) + (equippedArmor.addsDexterityToArmor
      ? Math.min(modifiers.dex, equippedArmor.armorDexterityCap ?? Number.POSITIVE_INFINITY)
      : 0)
    : unarmoredDefense && !equippedArmor && (unarmoredDefense.allowsShield || !hasShield)
      ? 10 + modifiers.dex + modifiers[unarmoredDefense.ability]
      : barbarianUnarmored
        ? 10 + modifiers.dex + modifiers.con
        : monkUnarmored
          ? 10 + modifiers.dex + modifiers.wis
          : subclassEffects.armorClassBase
            ? subclassEffects.armorClassBase + modifiers.dex
            : 10 + modifiers.dex
  const ironChin = draft.ruleset === '5e-2024' && draft.enabledSourceIds?.includes('source-2024-tp-pugilist')
    && getClassLevel(draft, 'class-2024-pugilist') >= 1 && !hasShield && !plating?.armor?.training
    && (!equippedArmor || ['equipment-2024-padded-armor', 'equipment-2024-leather-armor', 'equipment-2024-studded-leather-armor'].includes(equippedArmor.id))
    && 12 + modifiers.con >= baseArmor
  if (ironChin) baseArmor = 12 + modifiers.con
  const defenseStyle = draft.selections.some((item) => !item.invalidatedAt && item.optionIds.some((id) => {
    if (id !== 'style-defense') return false
    const option = repository.getOption(id)
    return !option || isSourceEnabled(option.sourceIds, draft.enabledSourceIds, repository)
  }))
  const shieldBenefitAllowed = canBenefitFromShield(draft, repository)
  const shieldBonus = shieldBenefitAllowed ? equippedShield?.armorClassBonus ?? 0 : 0
  const armorOnlyInfusion = infusionBonusFor(equippedArmor?.id)
  const naturalArmorMagicBonus = naturalArmor && equippedArmor ? equippedArmor.magicBonus ?? 0 : 0
  const defenseStyleBonus = defenseStyle && Boolean(equippedArmor || plating?.armor?.training) ? 1 : 0
  let usesPlating = false
  if (plating?.armor) {
    const { base, ability, cap } = plating.armor
    const platingValue = base + Math.min(modifiers[ability], cap ?? Infinity)
    usesPlating = Boolean(plating.armor.training) || platingValue >= baseArmor
    if (usesPlating) baseArmor = platingValue
  }
  const naturalArmorValue = naturalArmor && !(naturalArmor.requiresUnarmored && equippedArmor) ? naturalArmor.base + (naturalArmor.addsDexterity ? modifiers.dex : 0) : undefined
  const usesNaturalArmor = naturalArmorValue !== undefined && naturalArmorValue >= baseArmor
  if (usesNaturalArmor && naturalArmorValue !== undefined) {
    baseArmor = naturalArmorValue
  }
  const armorInfusionBonus = armorOnlyInfusion + (shieldBenefitAllowed ? infusionBonusFor(equippedShield?.id) : 0)
  const hardenedSkin = activeFeats.some(f => f.id === 'feat-2024-tp-ee-changeling-metamorphosis') ? 1 : 0
  const lightArmorTrait = equippedArmor && ['padded-armor', 'leather-armor', 'studded-leather'].includes(equippedArmor.id)
    ? speciesOptions.find(item => item.lightArmorBonus) : undefined
  const speciesArmorBonus = (lightArmorTrait?.lightArmorBonus ?? 0) + getDraftSpeciesRules(draft, repository).reduce((total, race) => total + (race.armorClassBonus ?? 0), 0)
  const armorClass = baseArmor + shieldBonus + armorInfusionBonus + naturalArmorMagicBonus + defenseStyleBonus + subclassEffects.armorClassBonus + speciesArmorBonus + hardenedSkin + corruptionArmorBonus
  const selectedClassSkillIds = (classRule?.checkpoints ?? [])
    .filter((checkpoint) => checkpoint.kind === 'skills')
    .flatMap((checkpoint) => draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)?.optionIds ?? [])
  // 种族熟练：沿父链收集固定项 + 自选结果（子种族不替换父种族熟练）。
  const raceSkillIds = collectRaceSkillIds(draft)
  const background = draft.backgroundId ? repository.getBackground(draft.backgroundId) : undefined
  const backgroundSkillIds = background && isSourceEnabled(background.sourceIds, draft.enabledSourceIds, repository) ? draft.backgroundSkillIds : []
  const featSkillSelection = collectFeatSkillSelections(draft, repository)
  const proficientSkillIds = new Set([...backgroundSkillIds, ...selectedClassSkillIds, ...raceSkillIds, ...featSkillSelection.proficiencies])
  const subclassSkills = new Map<string, string>()
  const subclassExpertise = new Set<string>()
  const chosenSubclassSkillsByGroup = new Map<string, Set<string>>()
  for (const feature of subclassFeatures) {
    for (const id of feature.fixedSkillProficiencies ?? []) {
      proficientSkillIds.add(id)
      subclassSkills.set(id, feature.name)
    }
    if (feature.id === 'subclass-2024-kindred-toreador-visionary') {
      const selected = draft.selections.find(s => !s.invalidatedAt && s.checkpointId === 'subclass-feature-' + feature.id)
      for (const id of selected?.optionIds ?? []) if (proficientSkillIds.has(id)) subclassExpertise.add(id)
    }
    if (feature.grantsChosenSkillProficiency) {
      const selection = draft.selections.find(item => item.checkpointId === 'subclass-feature-' + feature.id && !item.invalidatedAt)
      const chosen = selection?.optionIds ?? []
      const group = feature.uniqueGroup ? chosenSubclassSkillsByGroup.get(feature.uniqueGroup) ?? new Set<string>() : undefined
      if (chosen.length === (feature.maxSelections ?? 1) && new Set(chosen).size === chosen.length
        && chosen.every(id => feature.optionIds?.includes(id) && !group?.has(id))) {
        for (const id of chosen) {
          if (feature.grantsExpertiseInAlreadyProficientChosenSkills && proficientSkillIds.has(id)) subclassExpertise.add(id)
          proficientSkillIds.add(id)
          subclassSkills.set(id, feature.name)
          group?.add(id)
        }
        if (feature.uniqueGroup && group) chosenSubclassSkillsByGroup.set(feature.uniqueGroup, group)
      }
    }
    for (const id of feature.skillExpertise ?? []) {
      subclassExpertise.add(id)
      proficientSkillIds.add(id)
      subclassSkills.set(id, feature.name)
    }
    for (const id of feature.skillProficiencyOrExpertise ?? []) {
      if (proficientSkillIds.has(id)) subclassExpertise.add(id)
      proficientSkillIds.add(id)
      subclassSkills.set(id, feature.name)
    }
  }
  for (const skillId of featSkillSelection.conditional) {
    if (proficientSkillIds.has(skillId)) {
      featSkillSelection.expertise.add(skillId)
    } else {
      featSkillSelection.proficiencies.add(skillId)
      proficientSkillIds.add(skillId)
    }
  }
  if (featSkillSelection.allSkills) {
    for (const skillId of SKILL_IDS) proficientSkillIds.add(skillId)
  }
  const subclassFeatureExpertiseIds = (() => {
    return subclassFeatures.filter(feature => feature.grantsExpertiseInChosenSkills).flatMap(feature => {
      const chosen = draft.selections.find(s => !s.invalidatedAt && s.checkpointId === 'subclass-feature-' + feature.id)?.optionIds ?? []
      if (new Set(chosen).size !== chosen.length || chosen.length !== (feature.maxSelections ?? 1)) return []
      return chosen.filter(id => !feature.optionIds?.length || feature.optionIds.includes(id))
    })
  })()
  const expertiseIds = new Set([
    ...(classRule?.checkpoints ?? [])
      .filter((checkpoint) => checkpoint.kind === 'expertise')
      .flatMap((checkpoint) => draft.selections.find((item) => item.checkpointId === checkpoint.id && !item.invalidatedAt)?.optionIds ?? []),
    ...featSkillSelection.expertise,
    ...subclassFeatureExpertiseIds,
    ...subclassExpertise,
  ])
  const featSavingThrowAbilities = collectFeatSavingThrowAbilities(draft)
  const skillAbilities: Readonly<Record<string, AbilityKey>> = {
    'skill-acrobatics': 'dex',
    'skill-animal-handling': 'wis',
    'skill-arcana': 'int',
    'skill-athletics': 'str',
    'skill-deception': 'cha',
    'skill-history': 'int',
    'skill-insight': 'wis',
    'skill-intimidation': 'cha',
    'skill-investigation': 'int',
    'skill-medicine': 'wis',
    'skill-nature': 'int',
    'skill-perception': 'wis',
    'skill-performance': 'cha',
    'skill-persuasion': 'cha',
    'skill-religion': 'int',
    'skill-sleight-of-hand': 'dex',
    'skill-stealth': 'dex',
    'skill-survival': 'wis',
  }
  // 兼职口径（MC-B02）：豁免熟练只来自**起始职业**——兼职条目不含任何豁免熟练。
  const primaryClassId = getPrimaryClassId(draft)
  const primaryClassRule = primaryClassId ? repository.getClass(primaryClassId) : undefined
  const primarySavingThrowAbilities = primaryClassRule?.savingThrowAbilities ?? []
  const savingThrowClassName = primaryClassRule?.name ?? classRule?.name ?? ''
  const bloodLevel = draft.ruleset === '5e-2014' && draft.enabledSourceIds?.includes('tp-blood-hunter-index')
    ? getClassLevel(draft, 'class-2014-blood-hunter') : 0
  const bloodSpeed = (bloodLevel >= 10 ? 5 : 0) + (bloodLevel >= 7 && getClassSubclassId(draft, 'class-2014-blood-hunter') === 'subclass-2014-blood-hunter-lycan' ? 10 : 0)
  const savingThrows = Object.fromEntries(abilityKeys.map((key) => {
    const featSavingName = featSavingThrowAbilities[key]
    const subclassSave = subclassFeatures.find(f => f.savingThrowProficiency === key)
    const proficient = primarySavingThrowAbilities.includes(key) || Boolean(featSavingName) || Boolean(subclassSave)
    const extraSave = speciesOptions.find((item) => item.savingThrowBonus === key)
    const bonuses = subclassFeatures.flatMap(feature => {
      const value = feature.savingThrowBonuses?.[key]
      return value ? [{ id: feature.id + '-' + key, label: feature.name, detail: feature.summary, value }] : []
    })
    if (bloodLevel >= 10 && ['str', 'dex', 'con'].includes(key)) {
      bonuses.push({ id: key + '-save-blood', label: '黑暗增幅', detail: '秘法属性调整值，至少为1', value: Math.max(1, modifiers[hemocraftAbility(draft)]) })
    }
    return [key, withManualAdjustment(derived(modifiers[key] + (proficient ? proficiency : 0) + (extraSave ? proficiency : 0) + bonuses.reduce((sum, bonus) => sum + bonus.value, 0), [
      ...bonuses,
      ...(extraSave ? [{ id: key + '-save-species', label: extraSave.sourceName, detail: extraSave.name, value: proficiency }] : []),
      { id: `${key}-save-ability`, label: '属性调整值', value: modifiers[key], detail: `${ABILITY_LABELS[key]} ${abilities[key]}` },
      ...(primarySavingThrowAbilities.includes(key) ? [{ id: `${key}-save-proficiency`, label: '职业豁免熟练', value: proficiency, detail: savingThrowClassName ? `起始职业：${savingThrowClassName}` : '' }] : []),
      ...(subclassSave && !featSavingName && !primarySavingThrowAbilities.includes(key) ? [{ id: key + '-subclass-save', label: subclassSave.name, value: proficiency, detail: subclassSave.summary }] : []),
      ...(featSavingName ? [{ id: `${key}-save-feat-proficiency`, label: '专长豁免熟练', value: proficiency, detail: featSavingName }] : []),
    ]), manual.savingThrowAdjustments[key], `save-${key}`)]
  })) as Record<AbilityKey, DerivedValue<number>>
  const researchSkills = subclassFeatures.find(feature => feature.id === 'tp-fgd-ranger-wildwarden-research-skills')
  const anatomicalExpert = subclassFeatures.find(feature => feature.id === 'tp-sh-wizard-bone-anatomical-expert')
  const skills = Object.fromEntries(Object.entries(skillAbilities).map(([skillId, ability]) => {
    const proficient = proficientSkillIds.has(skillId)
    const expertise = expertiseIds.has(skillId)
    const researchBonus = researchSkills && ability === 'int' ? Math.max(1, modifiers.wis) : 0
    const anatomyBonus = anatomicalExpert && ['skill-medicine', 'skill-survival'].includes(skillId) ? Math.max(1, modifiers.int) : 0
    return [skillId, withManualAdjustment(derived(modifiers[ability] + (proficient ? proficiency : 0) + (expertise ? proficiency : 0) + researchBonus + anatomyBonus, [
      { id: `${skillId}-ability`, label: formatAbilityModifierLabel(ability), value: modifiers[ability], detail: `属性 ${abilities[ability]}` },
      ...(proficient ? [{
        id: `${skillId}-proficiency`,
        label: '技能熟练',
        value: proficiency,
        detail: subclassSkills.get(skillId) ?? (featSkillSelection.proficiencies.has(skillId) ? '来自专长' : backgroundSkillIds.includes(skillId) ? '来自背景' : raceSkillIds.includes(skillId) ? '来自种族' : '来自职业'),
      }] : []),
      ...(expertise ? [{
        id: `${skillId}-expertise`,
        label: '专精',
        value: proficiency,
        detail: '熟练加值再增加一次',
      }] : []),
      ...(researchBonus && researchSkills ? [{
        id: `${researchSkills.id}:${skillId}`,
        label: researchSkills.name,
        value: researchBonus,
        detail: '智力检定额外加感知调整值（至少 +1）',
      }] : []),
      ...(anatomyBonus && anatomicalExpert ? [{
        id: `${anatomicalExpert.id}:${skillId}`,
        label: anatomicalExpert.name,
        value: anatomyBonus,
        detail: '医药与求生检定额外加智力调整值（至少 +1）',
      }] : []),
    ]), manual.skillAdjustments[skillId], skillId)]
  }))
  const speedOption = speciesOptions.find((item) => item.speed)
  const raceSpeed = (speedOption?.speed ?? subrace?.speed ?? race?.speed ?? 30) + speciesOptions.reduce((sum, o) => sum + (o.speedBonus ?? 0), 0)
  const monkLevel = getClassLevel(draft, draft.ruleset === '5e-2024' ? 'class-2024-monk' : 'class-2014-monk')
  const classSpeedBonus = draft.classId === 'class-2014-barbarian' && draft.targetLevel >= 5 && !hasHeavyArmor
    ? 10
    : monkLevel >= 2 && !equippedArmor && !plating?.armor?.training && !hasShield
      ? monkLevel >= 18 ? 30 : monkLevel >= 14 ? 25 : monkLevel >= 10 ? 20 : monkLevel >= 6 ? 15 : 10
      : 0
  const speed = raceSpeed + bloodSpeed + classSpeedBonus + subclassEffects.speedBonus + featSpeedBonus
  const spellcasting = getSpellcastingConfig(draft)
  const spellAbilityModifier = spellcasting ? modifiers[spellcasting.ability] : undefined

  const proficiencyValue = withManualAdjustment(
    derived(systemProficiency, [{ id: 'level-proficiency', label: '熟练加值', value: systemProficiency, detail: `${draft.targetLevel}级角色` }]),
    manual.proficiencyBonusAdjustment,
    'proficiency',
  )
  const hitPoints = withManualAdjustment(derived(hp, [
    {
      id: 'class-hit-die',
      label: '起始职业 1 级生命值',
      value: hitPointDetail.firstLevel,
      detail: `${getPrimaryClassId(draft) ? repository.getClass(getPrimaryClassId(draft) as string)?.name ?? '起始职业' : '未选择职业'} d${hitPointDetail.firstLevel - modifiers.con} 最大值 + 体质调整值`,
    },
    ...hitPointDetail.perLevel.map((fixed, index) => ({
      id: `class-hit-die-level-${index + 2}`,
      label: `第 ${index + 2} 级生命值`,
      value: fixed + modifiers.con,
      detail: `${repository.getClass(hitPointDetail.levelClassIds[index + 1] ?? '')?.name ?? '职业'} d${getHitDiceFaces(draft)[index + 1] ?? 8} 后续升级生命值（${fixed}） + 体质调整值`,
    })),
    ...(subclassEffects.hitPointBonus !== 0 ? [{ id: 'subclass-hit-points', label: '子职生命加成', value: subclassEffects.hitPointBonus, detail: draft.subclassId ? `${repository.getSubclass(draft.subclassId)?.name ?? '子职'}特性` : '来自子职特性' }] : []),
    ...(featHitPointBonus !== 0 ? [{ id: 'feat-hit-points', label: '专长生命加成', value: featHitPointBonus, detail: featHitPointNames.join('、') }] : []),
    ...(speciesHitPointBonus !== 0 ? [{ id: 'species-hit-points', label: '物种生命加成', value: speciesHitPointBonus, detail: '每级最大生命值增加' }] : []),
  ]), manual.derivedAdjustments.hitPoints, 'hit-points')
  const armorClassValue = withManualAdjustment(derived(armorClass, [
    {
      id: 'armor-base',
      label: ironChin && !usesPlating && !usesNaturalArmor ? '钢颚铁护' : usesPlating && plating ? plating.name : (usesNaturalArmor ? `${naturalArmorOwner?.name}天生护甲` : equippedArmor?.name ?? (unarmoredDefense ? `${unarmoredDefenseSourceName ?? ''}无甲防御` : barbarianUnarmored ? '野蛮人无甲防御' : monkUnarmored ? '武僧无甲防御' : subclassEffects.armorClassBase ? '子职护甲公式' : '基础护甲')),
      value: baseArmor,
      detail: ironChin && !usesPlating && !usesNaturalArmor ? '12 + 体质调整值' : usesPlating && plating ? plating.description : usesNaturalArmor ? `${naturalArmor?.base}${naturalArmor?.addsDexterity ? ' + 敏捷调整值' : '（不加敏捷）'}` : equippedArmor
        ? equippedArmor.description
        : unarmoredDefense && !equippedArmor && (unarmoredDefense.allowsShield || !hasShield)
          ? `10 + 敏捷调整值 + ${formatAbilityModifierLabel(unarmoredDefense.ability)}`
          : barbarianUnarmored
            ? '10 + 敏捷调整值 + 体质调整值'
            : monkUnarmored
              ? '10 + 敏捷调整值 + 感知调整值'
              : subclassEffects.armorClassBase
                ? `${subclassEffects.armorClassBase} + 敏捷调整值`
                : '10 + 敏捷调整值',
    },
    ...(hasShield ? [{ id: 'shield', label: equippedShield?.name ?? '盾牌', value: shieldBonus, detail: shieldBenefitAllowed ? '已手动装备' : '未受盾牌训练，不计入 AC' }] : []),
    ...(defenseStyleBonus ? [{ id: 'defense-style', label: '防御战斗风格', value: defenseStyleBonus, detail: '合法护甲公式的穿甲收益' }] : []),
    ...(armorInfusionBonus ? [{ id: 'artificer-enhanced-defense', label: '奇械师灌注', value: armorInfusionBonus, detail: '已绑定并装备的强化防御物品' }] : []),
    ...(naturalArmorMagicBonus ? [{ id: 'natural-armor-magic-bonus', label: equippedArmor?.name ?? '魔法护甲', value: naturalArmorMagicBonus, detail: '合法穿戴护甲的魔法AC加值，仅加一次' }] : []),
    ...(subclassEffects.armorClassBonus !== 0 ? [{ id: 'subclass-armor-class', label: '子职护甲加成', value: subclassEffects.armorClassBonus, detail: draft.subclassId ? `${repository.getSubclass(draft.subclassId)?.name ?? '子职'}特性` : '来自子职特性' }] : []),
    ...(incarnationOfCorruption ? [{ id: incarnationOfCorruption.id, label: incarnationOfCorruption.name, value: corruptionArmorBonus, detail: '常驻 +2 AC' }] : []),
    ...(hardenedSkin ? [{ id: 'hardened-skin', label: '幻身易形', value: hardenedSkin, detail: '厚实表皮' }] : []),
    ...(speciesArmorBonus !== 0 ? [{ id: 'species-armor-class', label: '物种护甲加成', value: speciesArmorBonus, detail: lightArmorTrait?.name ?? getDraftSpeciesRules(draft, repository).filter((race) => race.armorClassBonus).map((race) => race.name).join('、') }] : []),
  ]), manual.derivedAdjustments.armorClass, 'armor-class')
  const initiativeRace = getDraftSpeciesRules(draft, repository).find((race) => race.initiativeProficiency || speciesOptions.some(o => o.initiativeProficiency))
  const initiativeValue = withManualAdjustment(derived(modifiers.dex + (initiativeRace ? proficiency : 0), [
    { id: 'dex-initiative', label: '敏捷调整值', value: modifiers.dex, detail: `敏捷 ${abilities.dex}` },
    ...(initiativeRace ? [{ id: `${initiativeRace.id}-initiative`, label: '种族先攻熟练', value: proficiency, detail: initiativeRace.name }] : []),
  ]), manual.derivedAdjustments.initiative, 'initiative')
  const referenceAttack = (ability: 'str' | 'dex', adjustment: number | undefined, sourceId: string) => withManualAdjustment(derived(proficiency + modifiers[ability], [
    { id: 'attack-proficiency', label: '熟练加值', value: proficiency, detail: '熟练武器参考，不含具体武器加值' },
    { id: `attack-${ability}`, label: formatAbilityModifierLabel(ability), value: modifiers[ability], detail: `属性 ${abilities[ability]}` },
  ]), adjustment, sourceId)
  const referenceDamage = (ability: 'str' | 'dex', adjustment: number | undefined, sourceId: string) => withManualAdjustment(derived(modifiers[ability], [
    { id: `damage-${ability}`, label: formatAbilityModifierLabel(ability), value: modifiers[ability], detail: `属性 ${abilities[ability]}` },
  ]), adjustment, sourceId)
  const attackValue = referenceAttack('str', manual.derivedAdjustments.attackBonus, 'attack')
  const damageValue = referenceDamage('str', manual.derivedAdjustments.attackDamageBonus, 'damage')
  const dexterityAttackValue = referenceAttack('dex', manual.derivedAdjustments.dexterityAttackBonus, 'dexterity-attack')
  const dexterityDamageValue = referenceDamage('dex', manual.derivedAdjustments.dexterityAttackDamageBonus, 'dexterity-damage')
  const speedValue = withManualAdjustment(derived(speed, [
    ...(bloodSpeed ? [{ id: 'blood-speed', label: '血猎手', detail: '黑暗增幅或追猎者造诣', value: bloodSpeed }] : []),
    {
    id: 'race-speed', label: '种族速度', value: raceSpeed, detail: speedOption ? speedOption.name : subrace?.speed ? subrace.name : race?.name ?? '默认',
  }, ...(classSpeedBonus ? [{ id: 'class-speed', label: '职业移动加值', value: classSpeedBonus, detail: classRule?.name ?? '' }] : []), ...(subclassEffects.speedBonus !== 0 ? [{ id: 'subclass-speed', label: '子职移动加值', value: subclassEffects.speedBonus, detail: '来自子职特性' }] : []), ...(featSpeedBonus !== 0 ? [{ id: 'feat-speed', label: '专长移动加值', value: featSpeedBonus, detail: featSpeedNames.join('、') }] : [])]), manual.derivedAdjustments.speed, 'speed')
  const passivePerception = withManualAdjustment(derived(10 + (skills['skill-perception']?.value ?? 0), [
    { id: 'passive-base', label: '被动基础', value: 10, detail: '固定基础值' },
    { id: 'passive-perception-skill', label: '察觉加值', value: skills['skill-perception']?.value ?? 0, detail: '来自察觉技能' },
  ]), manual.derivedAdjustments.passivePerception, 'passive-perception')
  const hasManualSpellAttack = manual.derivedAdjustments.spellAttackBonus !== undefined
  const hasManualSpellDc = manual.derivedAdjustments.spellSaveDc !== undefined
  const baseSpellAttack = spellcasting && spellAbilityModifier !== undefined && draft.targetLevel >= spellcasting.startsAtLevel
    ? derived(proficiency + spellAbilityModifier + subclassEffects.spellAttackBonus, [
      { id: 'spell-attack-proficiency', label: '熟练加值', value: proficiency, detail: `${draft.targetLevel}级角色` },
      { id: 'spell-attack-ability', label: formatAbilityModifierLabel(spellcasting.ability), value: spellAbilityModifier, detail: '职业施法属性' },
      ...(subclassEffects.spellAttackBonus !== 0 ? [{ id: 'subclass-spell-attack', label: '子职法术攻击加成', value: subclassEffects.spellAttackBonus, detail: '来自子职特性' }] : []),
    ])
    : hasManualSpellAttack ? derived(0, [{ id: 'manual-spell-base', label: '人工施法基础', value: 0, detail: '当前职业无系统施法能力' }]) : undefined
  const baseSpellDc = spellcasting && spellAbilityModifier !== undefined && draft.targetLevel >= spellcasting.startsAtLevel
    ? derived(8 + proficiency + spellAbilityModifier + subclassEffects.spellSaveDcBonus, [
      { id: 'spell-dc-base', label: '法术豁免基础', value: 8, detail: '固定基础值' },
      { id: 'spell-dc-proficiency', label: '熟练加值', value: proficiency, detail: `${draft.targetLevel}级角色` },
      { id: 'spell-dc-ability', label: formatAbilityModifierLabel(spellcasting.ability), value: spellAbilityModifier, detail: '职业施法属性' },
      ...(subclassEffects.spellSaveDcBonus !== 0 ? [{ id: 'subclass-spell-dc', label: '子职法术DC加成', value: subclassEffects.spellSaveDcBonus, detail: '来自子职特性' }] : []),
    ])
    : hasManualSpellDc ? derived(0, [{ id: 'manual-spell-dc-base', label: '人工施法基础', value: 0, detail: '当前职业无系统施法能力' }]) : undefined

  return {
    abilities,
    modifiers,
    proficiencyBonus: proficiencyValue,
    hitPoints,
    armorClass: armorClassValue,
    initiative: initiativeValue,
    attackBonus: attackValue,
    attackDamageBonus: damageValue,
    dexterityAttackBonus: dexterityAttackValue,
    dexterityAttackDamageBonus: dexterityDamageValue,
    ...(baseSpellAttack ? { spellAttackBonus: withManualAdjustment(baseSpellAttack, manual.derivedAdjustments.spellAttackBonus, 'spell-attack') } : {}),
    ...(baseSpellDc ? { spellSaveDc: withManualAdjustment(baseSpellDc, manual.derivedAdjustments.spellSaveDc, 'spell-dc') } : {}),
    speed: speedValue,
    passivePerception,
    savingThrows,
    skills,
  }
}

export function deriveCharacterSummary(draft: CharacterDraft): DerivedCharacterSummary {
  const repository = getRulesRepository(draft.ruleset)
  const values = deriveCharacter(draft)
  const classLabel = getClassLevelLabel(draft, repository)
  return {
    level: draft.targetLevel,
    className: draft.classId ? repository.getClass(draft.classId)?.name : undefined,
    ...(classLabel ? { classLabel } : {}),
    proficiencyBonus: `+${values.proficiencyBonus.value}`,
    hitPoints: values.hitPoints.value,
    armorClass: values.armorClass.value,
    initiative: values.initiative.value >= 0 ? `+${values.initiative.value}` : `${values.initiative.value}`,
    speed: values.speed.value,
  }
}
