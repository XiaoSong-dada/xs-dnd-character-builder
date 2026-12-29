import { partnerClass, pool, progression } from '@/rules/data/partner-class-builder'
import { SKILL_IDS } from '@/rules/data/skill-ids'
import { equipment2024 } from '@/rules/data/equipment-2024'
import type { ClassRule, SubclassRule } from '@/types/rules'

// CHM §4744—4750。血族是职业，氏族是子职，与物种选择独立。
const { identity, option, choice, skills, asi, feature, branch } = partnerClass(2024, 'kindred', 'source-2024-tp-vtm')
const attributes = option(['力量', '敏捷', '体质', '智力', '感知', '魅力'].map((n, i) => ['awaken-' + ['str', 'dex', 'con', 'int', 'wis', 'cha'][i], n, '上古复苏使该属性提高2。']))
const gifts = option(['驭兽', '蝠耳', '兽爪', '厚皮', '翅膜', '怖颜'].map((n, i) => ['gift-' + i, n, '选择怪物天赋，变形与使用条件手动结算。']))
const greater = option(['劣兽召来', '肿胀之颚', '夜幕相随', '避役之肤', '岩石之躯', '石像鬼翼'].map((n, i) => ['greater-' + i, n, '选择高等怪物天赋，按形态和装备条件手动结算。']))
const works = option(['闪烁', '千里眼', '敞开心扉', '巨星磁力'].map((n, i) => ['work-' + i, n, '完美杰作的可用能力，施展时手动扣除鲜血点。']))
const tools = option(equipment2024.filter(item => item.category === 'tool').map(item => ['tool-' + item.id, item.name, '获得此工具熟练。']))
export const kindredOptions = [...attributes, ...works, ...gifts, ...greater, ...tools]
const pb = { ...pool('short-rest', l => 2 + Math.floor((l - 1) / 4)), usesProficiencyBonus: true }
export const kindred: ClassRule = {
  ...identity, name: '血族', englishName: 'Kindred', status: 'selectable', hitDie: 10, primaryAbilities: ['cha'],
  savingThrowAbilities: ['con', 'cha'], armorTraining: ['light', 'breastplate'], weaponTraining: { categories: ['simple'], martialProperties: ['light'] },
  summary: '以血饲维持生命、驾驭心兽的吸血鬼。', playStyleTags: ['striker', 'utility'],
  introduction: '血族通过吸食鲜血维持生命，以心兽强化行动，传承氏族的天赋与祸根。选择这个职业不会替换角色物种。',
  checkpoints: [
    skills(2, 'athletics deception history intimidation perception persuasion survival stealth'),
    ...[2, 7, 10, 13, 17].map(l => choice('bloodline', l, '血族专长', [], 1, { kind: 'feat', uniqueGroup: undefined, featCategories: ['bloodline'] })),
    ...asi([4, 8, 12, 16, 19]), choice('awakening', 20, '上古复苏提升四项属性', attributes.map(o => o.id), 4),
  ],
  features: [
    feature(1, 'feed', '血饲', '每回合一次吸食自愿、受控或失能的相邻目标。投出6、目标生命上限归零或自愿消耗生命骰时可手动恢复鲜血点。', {
      dicePool: { diceByLevel: progression(l => 2 + Math.floor((l - 1) / 4)), die: 'd6', recovery: 'none' },
    }),
    feature(1, 'beast', '心兽', '附赠动作令所有D20检定获得优势，持续到自己下回合开始。', { resource: pb }),
    feature(1, 'blood', '鲜血点', '血之权能用于愈伤与氏族能力。仅血饲等方式恢复，休息不恢复。无鲜血点时长休只能取得短休收益。', { resource: pool('special', l => 1 + Math.floor(l / 2), '点') }),
    feature(1, 'biology', '血族生态', '黑暗视觉60尺，受火焰和光耀易伤。饮食、死亡与木桩穿心按触发条件手动结算。'),
    feature(2, 'feat', '血族专长', '2、7、10、13、17级分别获得一项血族专长。'),
    feature(5, 'fury', '兽性狂怒', '近战命中可消耗心兽增强武器伤害。'),
    feature(5, 'improved', '血饲强化', '可以附赠动作血饲，逃出你擒抱的检定有劣势。'),
    feature(10, 'will', '吸血鬼之意志', '对抗魅惑和驱散亡灵的豁免有优势。'),
    feature(14, 'efficient', '高效血饲', '血饲骰可以重掷，必须使用新结果。'),
    feature(20, 'ancient', '上古复苏', '选择四项属性各加2，上限25或更高的氏族上限。'),
  ],
}
export const kindredBranches: readonly SubclassRule[] = [
  branch('gangrel', '冈格罗', 'Gangrel', '凭兽形和兽性适应荒野。', [
    [3, 'bane', '冈格罗祸根', '心兽显露出动物特征。'], [3, 'eyes', '心兽之赐', '黑暗视觉240尺，花1鲜血点可长出利爪。'],
    [6, 'feral', '兽性精魂', '可以与野兽心灵沟通。'], [9, 'survive', '生存之赐', '以韧性和融身入石应对险境。'],
    [11, 'body', '肉体掌控', '消耗鲜血点变为野兽，形态独立记录。'], [15, 'command', '号令万兽', '可以施展支配野兽。', { resource: pool('long-rest', 1) }],
    [18, 'protean', '万化之赏', '获得大理石之躯和迷雾形态。'],
  ]),
  branch('lasombra', '勒森魃', 'Lasombra', '驾驭实质化的黑暗。', [
    [3, 'bane', '勒森魃祸根', '难以容忍自身失败。'], [3, 'taste', '浅尝湮灭', '与黑暗交融。'],
    [6, 'shadow', '暗影主宰', '召唤深渊的暗影。'], [9, 'will', '意志之力', '以超自然能力支配他人。'],
    [11, 'strength', '深渊之力', '花2鲜血点使力量临时增加熟练加值。'], [15, 'crush', '碾碎破绽', '惩罚敌人的失误。'], [18, 'form', '暗夜形态', '显现暗夜形态。'],
  ]),
  branch('toreador', '妥芮朵', 'Toreador', '超凡感知与艺术天赋。', [
    [3, 'soul', '艺术家之魂', '获得两项技能熟练，已有则专精。', { requiresChoice: true, grantsChosenSkillProficiency: true, grantsExpertiseInAlreadyProficientChosenSkills: true, minSelections: 2, maxSelections: 2, optionIds: SKILL_IDS }],
    [3, 'tool', '艺术家之魂·工具', '选择一种工具熟练。', { requiresChoice: true, optionIds: tools.map(o => o.id) }],
    [3, 'bane', '妥芮朵祸根', '缺乏美感的环境会令你不适。'], [6, 'feelings', '用情至深', '观察灵光并影响情绪。'],
    [9, 'fast', '生得迅疾，死得美丽', '敏捷提高2，上限25。'], [11, 'visionary', '洞察', '选择三项熟练技能获得专精。', { requiresChoice: true, candidateKind: 'proficient-skills', minSelections: 3, maxSelections: 3 }],
    [15, 'majesty', '倾国倾城', '以超自然魅力游说并庇护自身。'], [18, 'work', '完美杰作', '选择两项增益。', { requiresChoice: true, minSelections: 2, maxSelections: 2, optionIds: works.map(o => o.id) }],
  ]),
  branch('brujah', '布鲁赫', 'Brujah', '以激情与愤怒强化肉体。', [
    [3, 'bane', '布鲁赫祸根', '须约束祖传怒火。'], [3, 'fury', '激战狂怒', '熟练军用武器并精通两种近战武器。', { weaponTraining: { categories: ['martial'] }, requiresChoice: true, candidateKind: 'weapon-mastery', minSelections: 2, maxSelections: 2, weaponMasteryFilter: 'melee' }],
    [6, 'fear', '可怖威仪', '以心兽威慑他人。'], [9, 'fleet', '疾风迅雷', '获得爆发式的速度。'], [11, 'wrath', '炽火燃怒', '燃烧鲜血增强战斗。'],
    [15, 'rouse', '情感激荡', '把热情传给旁人。'], [18, 'might', '孔武有力', '力量提高4，上限30。'],
  ]),
  branch('ventrue', '梵卓', 'Ventrue', '依靠意志支配他人。', [
    [3, 'voice', '权威之声', '以命令与魅惑操纵他人，共用次数。', { resource: pb }], [3, 'bane', '梵卓祸根', '血饲有特定偏好限制。'],
    [6, 'resist', '不容动摇', '抵御精神与肉体伤害。'], [9, 'control', '支配掌控', '以目光引导行动。'], [11, 'mass', '群体操控', '将命令扩展至群体。'],
    [15, 'blood', '血固', '用鲜血增强韧性。'], [18, 'lord', '领主权威', '强化对他人意志的支配。'],
  ]),
  branch('nosferatu', '诺斯费拉图', 'Nosferatu', '隐藏自身并发展怪物天赋。', [
    [3, 'hidden', '众目之隐', '可随意施展易容术，隐形术可免费施展熟练加值次。', { resource: pb }], [3, 'bane', '诺斯费拉图祸根', '可怖外表影响社交。'],
    [6, 'gift', '怪物天赋', '选择两项天赋。', { requiresChoice: true, minSelections: 2, maxSelections: 2, optionIds: gifts.map(o => o.id) }],
    [9, 'strong', '非人伟力', '力量提高2，上限25。'], [11, 'conceal', '匿形', '遮蔽物件与同伴。'],
    [15, 'greater', '高等怪物天赋', '选择一项高等天赋。', { requiresChoice: true, optionIds: greater.map(o => o.id) }],
    [18, 'night', '深夜砰响之魇影', '可施展高等隐形术。', { resource: pb }],
  ]),
]
