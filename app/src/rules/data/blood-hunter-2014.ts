import { ABILITY_IMPROVEMENT_AND_FEAT_OPTION_IDS } from '@/rules/data/feats-2014'
import { partnerClass, pool, progression } from '@/rules/data/partner-class-builder'
import { spells2014 } from '@/rules/data/spells-2014'
import type { ClassRule, SpellcastingConfig, SubclassRule } from '@/types/rules'

// CHM 26.09.13 §5289—5294。按 2014 默认智力秘法，DM 许可的感知替代不自动开启。
const { identity, option, choice, skills, asi, feature, branch } = partnerClass(2014, 'blood-hunter', 'tp-blood-hunter-index')
const hemocraft = option([
  ['int', '智力', '默认使用智力作为鲜血秘法属性。'],
  ['wis', '感知（需 DM 许可）', '使用感知替代智力计算鲜血秘法能力，兼职仍需智力13。'],
])
const curses = option([
  ['anxious', '焦虑血咒', '加剧焦虑，让威吓目标更容易。'], ['binding', '捆缚血咒', '阻止目标移动，按力量豁免处理。'],
  ['bloated', '胀痛血咒', '以肿胀限制行动并惩罚多次攻击。'], ['exposure', '暴露诅咒', '干扰目标对刚受到的伤害类型的抗性。'],
  ['eyeless', '盲目血咒', '反应消减攻击检定。'], ['puppet', '傀儡血咒', '令倒下的敌人再发动攻击。'],
  ['marked', '印记血咒', '让血仪对标记者造成额外伤害。'], ['muddled', '乱心血咒', '干扰目标维持专注。'],
])
const rites = option([
  ['flame', '烈焰血仪', '附加火焰伤害。'], ['frozen', '冻结血仪', '附加寒冷伤害。'], ['storm', '风暴血仪', '附加闪电伤害。'],
  ['dead', '死亡血仪', '附加暗蚀伤害。', 14], ['oracle', '神谕血仪', '附加心灵伤害。', 14], ['roar', '轰鸣血仪', '附加雷鸣伤害。', 14],
])
const patrons = option(['至高妖精', '邪魔', '旧日支配者', '不朽者', '天界', '咒剑', '深海意志', '巨灵', '死灵'].map((name, index) =>
  ['patron-' + index, name, '决定血仪法器的特殊效果及两项宗主奥秘，按契约手动处理。']))
const formulas = option([
  ['deftness', '灵敏', '改善敏捷检定，削弱感知。'], ['conversant', '精通', '改善智力检定，削弱魅力。'],
  ['embers', '余烬', '抗火焰，畏寒冷。'], ['gelid', '凛冽', '抗寒冷，畏火焰。'],
  ['impermeable', '不穿', '抗穿刺，畏挥砍。'], ['shielded', '庇护', '抗挥砍，畏钝击。'], ['unbreakable', '不破', '抗钝击，畏穿刺。'],
  ['potency', '潜能', '提高力量与上限，敏捷豁免劣势。'], ['celerity', '迅捷', '提高敏捷与上限，感知豁免劣势。'],
  ['sagacity', '睿智', '提高智力与上限，魅力豁免劣势。'], ['alluring', '幻惑', '魅力检定优势，先攻劣势。'],
  ['mobile', '流动', '对抗行动限制，力量检定劣势。'], ['nighteye', '夜视', '增强黑暗视觉，畏日光。'],
  ['rapidity', '急速', '提高移动速度，智力检定劣势。'], ['vermillion', '红莲', '额外一次血咒，死亡豁免劣势。'],
  ['reconstruction', '再生', '低生命值时自愈，速度降低。', 7], ['aether', '升腾', '短暂飞行，力量敏捷检定劣势。', 11],
  ['cruelty', '残虐', '可追加武器攻击，心智豁免劣势。', 11], ['precision', '精准', '扩大重击范围，力量豁免劣势。', 11],
])
export const bloodHunterOptions = [...hemocraft, ...curses, ...rites, ...patrons, ...formulas]
const maledict = (level: number) => level >= 17 ? 4 : level >= 13 ? 3 : level >= 6 ? 2 : 1
const short = pool('short-rest', 1)
const long = pool('long-rest', 1)
export const bloodHunter: ClassRule = {
  ...identity, name: '血猎手', englishName: 'Blood Hunter', status: 'selectable', hitDie: 10,
  introduction: '将猎杀技巧和鲜血秘法结合的武者，能以自身生命为代价强化武器与诅咒，并通过圣约发展不同的狩猎方式。',
  summary: '以鲜血驱动诅咒和武器仪式，擅长追踪超自然敌人。', primaryAbilities: ['str', 'dex'], savingThrowAbilities: ['dex', 'int'],
  armorTraining: ['light', 'medium', 'shield'], weaponTraining: { categories: ['simple', 'martial'] }, playStyleTags: ['frontline', 'striker', 'utility'],
  checkpoints: [
    choice('subclass', 3, '选择血猎手圣约', [], 1, { kind: 'subclass', optionPresentation: 'expandable' }),
    choice('hemocraft', 1, '鲜血秘法属性', hemocraft.map(item => item.id)),
    skills(3, 'acrobatics arcana athletics history insight investigation religion survival'),
    ...[1, 6, 10, 14, 18].map(level => choice('curse', level, '学习一项血咒', curses.map(item => item.id))),
    choice('style', 2, '选择战斗风格', ['style-archery', 'style-dueling', 'style-great-weapon', 'style-two-weapon'], 1, { kind: 'fighting-style', uniqueGroup: 'fighting-style' }),
    ...[2, 7, 14].map(level => choice('rite', level, '学习一项猩红仪式', rites.filter(item => (item.minimumLevel ?? 1) <= level).map(item => item.id))),
    ...asi([4, 8, 12, 16, 19], ABILITY_IMPROVEMENT_AND_FEAT_OPTION_IDS),
  ],
  features: [
    feature(1, 'bane', '猎人之苦', '熟练炼金工具。追踪妖精、邪魔或亡灵与回忆其资料有优势。秘法DC为8加熟练与秘法属性调整值。'),
    feature(1, 'maledict', '鲜血恶戾', '选择血咒，短休恢复。增幅需手动扣除一枚秘法骰的生命值。骰为d4，5级d6、9级d8、17级d10。', { resource: pool('short-rest', maledict) }),
    feature(2, 'style', '战斗风格', '选择一种武器专精风格，不可重复。'),
    feature(2, 'rite', '猩红仪式', '附赠动作手动扣一枚秘法骰生命值，使一把武器获得魔法属性与一枚秘法骰额外伤害，持续至休息。'),
    feature(3, 'order', '血猎手圣约', '加入一个圣约并获得对应能力。'),
    feature(5, 'extra-attack', '额外攻击', '攻击动作可进行两次攻击。'),
    feature(6, 'brand', '惩戒烙印', '血仪命中时标记目标，追踪其方向并在其伤及你或近旁同伴时反伤。', { resource: short }),
    feature(9, 'psychometry', '阴暗灵卜', '追溯邪恶物件或地点的历史检定有优势。'),
    feature(10, 'augmentation', '黑暗增幅', '步行速度增加5尺，力量、敏捷、体质豁免加秘法属性调整值，至少加1。'),
    feature(13, 'tether', '束缚烙印', '烙印伤害翻倍并限制疾走、传送和跨位面移动。'),
    feature(14, 'soul', '刚毅灵魂', '对抗魅惑和恐慌的豁免有优势。'),
    feature(20, 'mastery', '胸有成竹', '每回合可重掷一枚秘法骰择一使用，血仪武器重击手动恢复一次鲜血恶戾。'),
  ],
}
const maxSpellLevel = progression(level => level < 3 ? 0 : 1 + Math.floor((level - 1) / 6))
const pact: SpellcastingConfig = {
  ruleset: '5e-2014', mode: 'pact', ability: 'int', startsAtLevel: 3,
  maxSpellLevelByClassLevel: maxSpellLevel,
  pactSlotsByClassLevel: maxSpellLevel.map((rank, index) => [rank === 0 ? 0 : index < 5 ? 1 : 2, rank]),
  cantripsKnownByLevel: progression(level => level < 3 ? 0 : level < 10 ? 2 : 3),
  spellsKnownByLevel: progression(level => level < 3 ? 0 : level === 20 ? 11 : Math.ceil(level / 2)),
  classSpellIds: spells2014.filter(spell => spell.classIds.includes('class-2014-warlock')).map(spell => spell.id),
}
export const bloodHunterOrders: readonly SubclassRule[] = [
  branch('lycan', '化狼圣约', 'Order of the Lycan', '混种变形与近身捕猎。', [
    [3, 'senses', '增强感官', '依赖听嗅的察觉有优势。'],
    [3, 'hybrid', '混种变形', '短休恢复，18级后无限次。形态、嗜血和临时攻防手动结算。', { resource: pool('short-rest', l => l >= 18 ? 0 : l >= 11 ? 2 : 1) }],
    [7, 'stalker', '追猎者造诣', '步行速度提高10尺，跳跃和混种打击改善。'],
    [11, 'advanced', '高等变形', '混种状态下受伤严重时能再生。'],
    [15, 'voracious', '饕餮烙印', '控制嗜血与攻击烙印目标时有优势。'],
    [18, 'mastery', '精通混种变形', '变形不再限次，可持续到主动解除，额外学会怒号血咒。'],
  ]),
  branch('ghostslayer', '弑灵圣约', 'Order of the Ghostslayer', '用光耀血仪追猎亡灵。', [
    [3, 'dawn', '破晓血仪', '额外获得光耀血仪，强化对抗亡灵的能力。'],
    [3, 'specialist', '鲜血恶戾', '诅咒专家额外提供一次使用次数，并可诅咒无血生物。', { resource: pool('short-rest', l => maledict(l) + 1) }],
    [7, 'step', '以太步', '暂时穿过生物与障碍，15级起可使用两次。', { resource: pool('short-rest', l => l >= 15 ? 2 : 1) }],
    [11, 'sundering', '分离烙印', '血仪对已烙印的目标造成更强伤害。'],
    [15, 'exorcist', '驱魔血咒', '额外学会驱魔血咒，帮助同伴摆脱邪恶影响。'],
    [18, 'revival', '血仪重生', '被打至零生命值而未立即死亡时，可结束血仪保留一点生命值。'],
  ]),
  branch('profane-soul', '渎魂圣约', 'Order of the Profane Soul', '通过宗主契约获得施法能力。', [
    [3, 'patron', '异界宗主', '选择契约来源，活跃血仪武器可作为法器。', { requiresChoice: true, optionIds: patrons.map(item => item.id) }],
    [3, 'magic', '契约魔法', '使用秘法属性施放邪术师列表中的法术，短休恢复契约位。'],
    [7, 'frenzy', '神秘狂乱', '动作施放戏法后可用附赠动作攻击。'],
    [7, 'revealed', '奥秘揭示', '用契约位施展宗主授予的法术，每长休一次。', { resource: long }],
    [11, 'scar', '衰弱伤痕', '已烙印目标更难抵抗你的契约魔法。'],
    [15, 'unsealed', '奥秘显露', '每长休一次免环位施展额外宗主法术。', { resource: long }],
    [18, 'souleater', '噬魂血咒', '额外学会噬魂血咒。'],
  ], { spellcasting: pact }),
  branch('mutant', '突变圣约', 'Order of the Mutant', '配制带有副作用的诱变剂。', [
    [3, 'mutagens', '诱变剂', '休息后重新配制，临时效果与副作用手动结算。', { resource: pool('short-rest', l => l >= 15 ? 3 : l >= 7 ? 2 : 1, '瓶') }],
    ...[3, 7, 11, 15, 18].map(level => [level, 'formula-' + level, '炼金公式', '选择新的诱变剂配方。', {
      requiresChoice: true, minSelections: level === 3 ? 4 : 1, maxSelections: level === 3 ? 4 : 1, uniqueGroup: 'blood-hunter-formulas',
      optionIds: formulas.filter(item => (item.minimumLevel ?? 1) <= level).map(item => item.id),
    }] as const),
    [7, 'metabolism', '奇异代谢', '免疫毒素伤害与中毒，可暂时压制一种诱变剂副作用。', { resource: long }],
    [11, 'axiom', '真理烙印', '让烙印目标难以借变形或隐形藏匿。'],
    [15, 'corrosion', '腐蚀血咒', '额外学会腐蚀血咒。'],
    [18, 'exalted', '高等突变', '可用附赠动作替换一种生效中的诱变剂。', { resource: { recovery: 'long-rest', maxFromAbility: { ability: 'int', minimum: 1 } } }],
  ]),
]
