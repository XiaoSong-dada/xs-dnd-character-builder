/**
 * 子职派生效果（纵向切片）。
 *
 * 子职特性对派生数值（HP、AC、攻击、伤害、法术攻击、法术 DC、速度）的影响
 * 统一从这里读取。只对"可核验、来源明确"的条目返回效果；570 条 `index-only`
 * 特性保持零效果，不参与自动计算（遵守内容与版权约定）。
 *
 * 本模块保持框架无关、无副作用：不读取 DOM、路由或存储。
 */
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { getRulesRepository } from '@/rules/repositories'
import { isSourceEnabled } from '@/rules/source-books'
import type { CharacterDraft, DerivedCharacter } from '@/types/character'

export interface SubclassDerivedEffects {
  readonly hitPointBonus: number
  readonly armorClassBonus: number
  readonly attackBonus: number
  readonly damageBonus: number
  readonly spellAttackBonus: number
  readonly spellSaveDcBonus: number
  readonly speedBonus: number
  /** 子职未着甲时的基础护甲公式（如龙族体魄的 13 + 敏捷调整值）；undefined 表示不覆盖默认公式。 */
  readonly armorClassBase?: number
}

/** 已选择的常驻子职效果，供角色卡与跑团助手共同显示。 */
export function getSubclassPassiveEffects(draft: CharacterDraft, derived: DerivedCharacter) {
  const repository = getRulesRepository(draft.ruleset)
  const features = listCharacterFeatures(draft, repository)
    .filter(feature => isSourceEnabled(feature.sourceIds, draft.enabledSourceIds, repository))
  const effects: { id: string; name: string; description: string }[] = []
  const occult = features.find(feature => feature.id === 'tp-cm-wizard-occultist-occult-presence')
  const selections = draft.selections.filter(selection => selection.checkpointId === 'subclass-feature-tp-cm-wizard-occultist-occult-presence' && !selection.invalidatedAt)
  const selectedId = selections[0]?.optionIds[0]
  const option = selectedId && repository.getOption(selectedId)
  if (occult && 'subclassId' in occult && selections.length === 1 && selections[0]?.optionIds.length === 1
    && option && occult.optionIds?.includes(option.id) && isSourceEnabled(option.sourceIds, draft.enabledSourceIds, repository)) {
    effects.push({
      id: option.id,
      name: `${occult.name} · ${option.name}`,
      description: option.id === 'tp-cm-occult-presence-spatial-domination' ? `飞行速度 ${derived.speed.value} 尺，可以悬浮` : option.description,
    })
  }
  for (const [featureId, description] of [
    ['tp-vss-warlock-future-you-expect-an-ambush', '先攻掷骰具有优势'],
    ['tp-cm-sorcerer-crimson-scarlet-vigor', '暗蚀伤害抗性'],
    ['tp-cm-ranger-grim-harbinger-grave-bond', '暗蚀伤害抗性'],
    ['tp-tal-druid-blight-incarnation-of-corruption', '暗蚀伤害抗性'],
  ] as const) {
    const feature = features.find(item => item.id === featureId)
    if (feature) effects.push({ id: feature.id, name: feature.name, description })
  }
  return effects
}

export const ZERO_SUBCLASS_EFFECTS: SubclassDerivedEffects = {
  hitPointBonus: 0,
  armorClassBonus: 0,
  attackBonus: 0,
  damageBonus: 0,
  spellAttackBonus: 0,
  spellSaveDcBonus: 0,
  speedBonus: 0,
}

/**
 * 按子职返回派生效果。targetLevel 用于按等级的加成（如龙族体魄每级 +1 生命值）。
 * 新条目只有在官方文本核验通过后登记（`status: 'implemented'` 的子职特性）。
 */
export function getSubclassDerivedEffects(subclassId: string | undefined, targetLevel = 1): SubclassDerivedEffects {
  if (!subclassId) return ZERO_SUBCLASS_EFFECTS
  switch (subclassId) {
    case 'subclass-2014-sorcerer-draconic-bloodline':
      // 龙族体魄（PHB 2014 / SRD 5.1）：未着甲时基础护甲 13 + 敏捷调整值；每个术士等级 +1 生命值。
      return { ...ZERO_SUBCLASS_EFFECTS, armorClassBase: 13, hitPointBonus: targetLevel }
    case 'subclass-2024-sorcerer-draconic-sorcery':
      // 龙族体魄（2024）：3 级起生命值上限 +3，此后每级 +1（等级 ≥3 时等于职业等级）；未着甲 AC 由 SubclassRule.unarmoredDefense 处理。
      return { ...ZERO_SUBCLASS_EFFECTS, hitPointBonus: targetLevel >= 3 ? targetLevel : 0 }
    default:
      return ZERO_SUBCLASS_EFFECTS
  }
}
