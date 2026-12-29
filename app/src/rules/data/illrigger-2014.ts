import { ABILITY_IMPROVEMENT_AND_FEAT_OPTION_IDS } from '@/rules/data/feats-2014'
import { partnerClass, pool, progression } from '@/rules/data/partner-class-builder'
import { THIRD_CASTER_SPELL_SLOTS, thirdCasterMaximumSpellLevels } from '@/rules/data/spell-slots-2014'
import { spells2014 } from '@/rules/data/spells-2014'
import type { ClassRule, SubclassRule } from '@/types/rules'

// CHM §5333—5339。通用禁令在2级选择，其后每次从通用及本契约解锁的列表中选取。
const { identity, option, choice, skills, asi, feature, branch } = partnerClass(2014, 'illrigger', 'tp-illrigger-index')
const mastery = option([
  ['bravado', '傲慢', '未着甲时可用10加敏捷和魅力调整值计算AC，允许盾牌。'],
  ['brutal', '蛮横', '双手持握近战命中后可以推敌5尺并跟进。'],
  ['inexorable', '无阻', '每名邻近敌人使豁免加1，至多加5。'],
  ['lies', '欺诈', '自选近战武器可以魅力攻击，长休可换。'],
  ['lissome', '轻盈', '近战命中后可移动5尺，不触发借机攻击。'],
  ['unfettered', '无拘', '扩大缄印与交移范围，近敌不妨碍远程攻击。'],
])
const groups = [
  '缓弱缄印 凌虐 噬魂夺魄 冥河寂寒 极速惩戒',
  '修罗之链 焱燃通道 门之瞳 陌影之笼 狱势待发 怨仇射击',
  '迪斯的猛攻 磺色闪光 炼狱狂怒 狱视力 流星一条 铁狱 终言 魄劫',
  '谎言面纱 狱影刺客 深黯诅咒', '念动缄印 扼喉 至高迪斯帕特', '红色套话 奸猾鬼谋 无可辩驳',
  '淤秽调换 猩红礼物 血债血偿', '公理缄印 破法者 九狱魔师',
]
const boons = groups.map((names, i) => option(names.split(' ').map((name, j) => [
  'boon-' + i + '-' + j, name, (i < 3 ? '通用禁令' : '契约禁令') + '，按触发条件手动结算缄印与效果。',
  i < 3 ? [2, 7, 13][i] : [7, 13, 18][j],
])))
const languages = option('通用语 矮人语 精灵语 巨人语 侏儒语 地精语 半身人语 兽人语 深渊语 天界语 龙语 深潜语 原初语 木族语 地底通用语'.split(' ').map((n, i) => ['language-' + i, n, '叉舌授予口语，长休可替换一门。']))
const damage = option(['寒冷', '火焰', '暗蚀', '毒素'].map((name, i) => ['damage-' + i, name, '武器命中额外1d8，长休可更换。']))
export const illriggerOptions = [...mastery, ...boons.flat(), ...languages, ...damage]
const short = pool('short-rest', 1)
const long = pool('long-rest', 1)
const pb = pool('long-rest', l => 2 + Math.floor((l - 1) / 4))
export const illrigger: ClassRule = {
  ...identity, name: '邪狱使', englishName: 'Illrigger', status: 'selectable', hitDie: 10,
  primaryAbilities: ['str', 'dex', 'cha'], savingThrowAbilities: ['con', 'cha'],
  armorTraining: ['light', 'medium', 'shield'], weaponTraining: { categories: ['simple', 'martial'] },
  playStyleTags: ['frontline', 'striker', 'utility'], summary: '以缄印惩戒对手的炼狱武士。',
  introduction: '向九狱领主立契的战士，能在敌人身上刻下缄印，选择焚灭缄印的时机来压制敌人或援助盟友。',
  checkpoints: [
    skills(2, 'arcana athletics deception insight intimidation investigation persuasion religion stealth'),
    ...[1, 9].map(level => choice('tongue', level, '叉舌口语', languages.map(o => o.id), level === 1 ? 2 : 1)),
    choice('mastery', 2, '战斗精通', mastery.map(o => o.id)),
    choice('boon', 2, '禁令恩惠', boons[0]!.map(o => o.id)),
    choice('subclass', 3, '极恶之契', [], 1, { kind: 'subclass', optionPresentation: 'expandable' }),
    choice('terror', 11, '骇怖伟力伤害类型', damage.map(o => o.id)),
    ...asi([4, 8, 12, 16, 19], ABILITY_IMPROVEMENT_AND_FEAT_OPTION_IDS),
  ],
  features: [
    feature(1, 'seals', '极恶禁令', '每回合施加一枚缄印，焚灭伤害1d6，5、11、20级各增加1d6，短休恢复。', { resource: pool('short-rest', l => l >= 18 ? 7 : l >= 13 ? 6 : l >= 7 ? 5 : l >= 3 ? 4 : 3, '枚') }),
    feature(1, 'tongue', '叉舌', '掌握炼狱语并自选两门口语，长休可换一门。9级再学一门且判断意图的洞悉有优势。'),
    feature(2, 'mastery', '战斗精通', '选择一项特殊战斗技巧。'),
    feature(2, 'boon', '禁令', '学习禁令恩惠，7、13、18级各增加一项。'),
    feature(3, 'pact', '极恶之契', '选择效忠的领主与契约。'),
    feature(3, 'invoke', '招引狱力', '两种契约能力共用一次，短休恢复。', { resource: short }),
    feature(5, 'extra-attack', '额外攻击', '攻击动作可攻击两次。'),
    feature(6, 'conduit', '炼狱交移', '消耗交移骰转移生命，11级增强。', { resource: pool('long-rest', l => Math.ceil(l / 2), 'd10') }),
    feature(10, 'price', '血之代价', '豁免失败可以手动消耗一枚生命骰补足结果。'),
    feature(11, 'terror', '骇怖伟力', '武器命中增加1d8自选类型伤害。'),
    feature(14, 'superior', '高阶禁令', '满足重获缄印条件时手动补充。', { resource: long }),
    feature(17, 'majesty', '炼狱威仪', '激发炼狱威仪压制敌人。', { resource: long }),
    feature(20, 'master', '九狱之主', '召唤地狱风暴。', { resource: long }),
  ],
}
function covenant(i: number) {
  return [7, 13, 18].map(level => [level, 'boon-' + level, '禁令恩惠', '从通用禁令与本契约的禁令中选择。', {
    requiresChoice: true, uniqueGroup: identity.id + '-boon',
    optionIds: [...boons.slice(0, 3).flat(), ...boons[i]!].filter(o => (o.minimumLevel ?? 1) <= level).map(o => o.id),
  }] as const)
}
const spellNames = new Set("Chill Touch|Bane|Nystul's Magic Aura|Bestow Curse|Aura of Desecration|Dancing Lights|Burning Hands|Augury|Dispel Magic|Banishment|Fire Bolt|Charm Person|Blur|Fear|Blight|Hellfire|Color Spray|Darkness|Fly|Compulsion|Message|Command|Detect Thoughts|Haste|Death Ward|Minor Illusion|Detect Magic|Enthrall|Major Image|Dimension Door|Ray of Frost|Disguise Self|Heat Metal|Mote of Hell|Dominate Beast|Shocking Grasp|Hell's Lash|Hold Person|Phantom Steed|Greater Invisibility|Thaumaturgy|Hellish Rebuke|Infernal Challenge|Remove Curse|Hallucinatory Terrain|Vengeful Blade|Shield|Invisibility|Revivify|Locate Creature|Vicious Mockery|Shield of Faith|Lesser Restoration|Slow|Maligned Weapon|Silent Image|Mirror Image|Phantasmal Killer|Ray of Enfeeblement|Wall of Death|Scorching Ray|Silence|Suggestion".split('|'))
export const illriggerPacts: readonly SubclassRule[] = [
  branch('shadowmaster', '影宗', 'Shadowmaster', '利用阴影与标记暗杀。', [
    [3, 'mark', '死亡印记', '每回合首次攻击受禁生物有优势。'],
    [3, 'strike', '暗袭', '每回合一次对受禁目标追加熟练加值枚d4，招引狱力可以伪装。'],
    ...covenant(3), [11, 'killer', '幽影杀手', '强化暗处猎杀。'], [15, 'doom', '影定之亡', '强化刺杀受禁者的效果。'],
  ]),
  branch('painkiller', '恐惧屠戮者', 'Painkiller', '重甲冲锋与指挥。', [
    [3, 'armor', '迪斯帕特之赐', '获得重甲熟练，招引狱力可指挥战术。', { armorTraining: ['heavy'] }],
    [3, 'devastator', '毁灭使徒', '以动作引动毁灭权能。', { resource: short }], ...covenant(4),
    [11, 'order', '吾令汝命', '反应阻止附近盟友倒下。', { resource: short }],
    [15, 'strike', '终死击', '反应焚印将近战命中改为重击。', { resource: pb }],
  ]),
  branch('hellspeaker', '狱言家', 'Hellspeaker', '魅惑、交易与放逐。', [
    [3, 'blessing', '摩洛克之赐', '选择一项社交技能熟练。', { requiresChoice: true, grantsChosenSkillProficiency: true, optionIds: ['skill-persuasion', 'skill-deception'] }],
    [3, 'charm', '魅惑众敌', '附赠动作施印时可尝试魅惑。', { resource: { recovery: 'long-rest', maxFromAbility: { ability: 'cha', minimum: 1 } } }], ...covenant(5),
    [11, 'stubborn', '寸步不让', '清醒时使周围盟友免疫魅惑。'],
    [11, 'deal', '交易成立', '为盟友提供有代价的交易。', { resource: pb }],
    [15, 'trade', '等价交换', '放逐一名敌人并召来援军。', { resource: long }],
  ]),
  branch('sanguine', '猩红骑士', 'Sanguine Knight', '吸取敌人血液保护队友。', [
    [3, 'blood', '赤血流转', '汲血鼓舞队友。'], [3, 'sense', '苏特赫之赐', '感知生命方位与类型。', { resource: pb }], ...covenant(6),
    [11, 'stroke', '赤血杀法', '保护盟友的同时削弱敌手。'], [15, 'exchange', '灵血交换', '交换血气强化同伴。'],
  ]),
  branch('architect', '筑灭师', 'Architect of Ruin', '以魅力施展限定法术。', [
    [3, 'blessing', '阿斯蒙蒂斯之赐', '获得一项知识技能熟练，叉舌口语也可读写。', { requiresChoice: true, grantsChosenSkillProficiency: true, optionIds: ['skill-arcana', 'skill-history', 'skill-nature', 'skill-religion'] }],
    [3, 'casting', '施法', '按筑灭师表学法术，兼职法术位按职业兼职段落取等级一半向下取整。'],
    [7, 'versatile', '炼狱多面手', '可以戏法替换一次攻击。'], ...covenant(7),
    [11, 'submit', '屈服', '焚灭两枚缄印使受禁者对法术豁免劣势。'],
    [15, 'seals', '邪秽幻变·重获缄印', '以法术位换回缄印。', { resource: long }],
    [15, 'slots', '邪秽幻变·恢复法术位', '消耗缄印恢复法术位。', { resource: long }],
  ], { spellcasting: {
    ruleset: '5e-2014', ability: 'cha', mode: 'known', startsAtLevel: 3,
    cantripsKnownByLevel: progression(l => l < 3 ? 0 : l < 10 ? 2 : 3),
    spellsKnownByLevel: [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
    maxSpellLevelByClassLevel: thirdCasterMaximumSpellLevels, slotsByClassLevel: THIRD_CASTER_SPELL_SLOTS,
    classSpellIds: spells2014.filter(s => spellNames.has(s.englishName)).map(s => s.id),
  } }),
]
