import type { RuleOption, SubclassFeature, SubclassRule } from '@/types/rules'

// 《探秘艾伯伦》第六章 §4924：六项均不限制种族。§4913 为可选终阶变体，不叠加给所有奇械师。
const sourceIds = ['source-2024-tp-exploring-eberron']
type Feature = Pick<SubclassFeature, 'level' | 'name' | 'englishName' | 'description'> & Partial<SubclassFeature>
function f(level: number, name: string, englishName: string, description: string, fields: Partial<SubclassFeature> = {}): Feature {
  return { level, name, englishName, description, ...fields }
}
function subclass(parent: string, slug: string, name: string, englishName: string, summary: string, features: Feature[], spells: Record<number, string> = {}): SubclassRule {
  const id = 'subclass-2024-tp-ee-' + parent + '-' + slug
  return {
    id, classId: 'class-2024-' + parent, ruleset: '5e-2024', name, englishName, summary, selectionLevel: 3,
    sourceIds, status: 'implemented', availability: 'player',
    alwaysPreparedSpellIdsByLevel: Object.fromEntries(Object.entries(spells).map(([level, list]) => [level, list.split(' ').map(s => 'spell-2024-' + s)])),
    features: features.map(feature => ({
      id: id + '-' + feature.englishName.toLowerCase().replace(/[^a-z]+/g, '-'), subclassId: id,
      summary: feature.description, kind: 'passive', status: 'implemented', sourceIds, ...feature,
    })),
  }
}

export const manifestBlowOptions: readonly RuleOption[] = ([
  ['forged-heart', '铸心', '每回合一次，徒手命中追加一枚武艺骰的同类伤害。'],
  ['nightmare-shroud', '魇幕', '魔法动作消耗 2 点功力，30 尺内指定生物感知豁免，失败受三枚武艺骰心灵伤害并恐慌至你下回合结束，成功伤害减半。'],
  ['travelers-blade', '游锋', '每回合一次，徒手命中可同时造成伤害和擒抱，擒抱时视为有一只空手。'],
  ['weretouched', '兽痕', '自己回合徒手第二次命中同一目标时，可消耗至多 3 点功力，每点追加一枚武艺骰的同类伤害。'],
] as const).map(([slug, name, description]) => ({ id: 'ee-manifest-' + slug, name, description, sourceIds, status: 'implemented' }))

const prototypeCharges = [0, 0, 1, 1, 3, 3, 3, 3, 5, 5, 5, 5, 7, 7, 9, 9, 11, 11, 11, 13]
const maverickLists = ['class-2024-efa-artificer', 'class-2024-wizard', 'class-2024-cleric']
export const exploringEberronSubclasses2024 = [
  // §4912
  subclass('bard', 'dirge-singer', '挽歌咏者学院', 'College of the Dirge Singer', '以战歌传承历史并指挥队友，亦译挽歌吟者学院。', [
    f(3, '广域激励', 'Broad Inspiration', '获得神导术，不占戏法名额。给予激励骰时，可将同一次激励同时赋给范围内另一目标。'),
    f(3, '历史守护者', 'Keeper of History', '获得历史和表演熟练，已熟练的对应技能改为专精。', { skillProficiencyOrExpertise: ['skill-history', 'skill-performance'] }),
    f(6, '指挥之音', 'Commanding Voice', '回合内执行攻击或魔法动作时，至多两名受你激励的生物可消耗激励骰用反应攻击，命中时加骰值伤害。'),
    f(14, '战歌昂扬', 'Battle Hymn', '附赠动作开唱，至下回合开始前，30 尺内能听见的盟友在属性检定和豁免中加 1d4。', { kind: 'bonus-action' }),
  ], { 3: 'guidance' }),
  // §4917
  subclass('druid', 'forged', '锻形结社', 'Circle of the Forged', '以金属和元素强化荒野变形。形态收益仅在变形期间手动应用。', [
    f(3, '铜皮铁肤', 'Skin of Steel', '野兽挑战等级上限为职业等级除以三向下取整。变形中可用 15 + 感知调整值代替较低的 AC，并获得毒素抗性与构装韧性。'),
    f(3, '锻形结社法术', 'Circle of the Forged Spells', '随职业等级始终准备结社法术。'),
    f(6, '元素注能', 'Elementally Imbued', '变形攻击可改为酸、冷、火或闪电伤害。每回合一次，命中可耗法术位追加每环 1d6、至多 5d6 的元素伤害，并由目标作体质豁免抵抗对应状态。'),
    f(10, '精金外壳', 'Adamantine Hide', '变形期间抵抗钝击、穿刺、挥砍。被命中或须豁免时可用反应消耗荒野变形次数变形。', { kind: 'reaction' }),
    f(14, '至臻构装', 'Construction Perfection', '变形 AC 下限改为 16 + 感知调整值，免疫毒素伤害以及魅惑、恐慌、麻痹、石化、中毒。'),
  ], { 3: 'blade-ward identify mirror-image', 5: 'haste', 7: 'fire-shield', 9: 'animate-objects' }),
  // §4918，三级武相按每次激活临时选，六级武相昭显才是持久选择。
  subclass('monk', 'living-weapon', '易戎武者', 'Warrior of the Living Weapon', '消耗功力短暂改变躯体，六级选择一项固定的武相昭显。', [
    f(3, '武相', 'Martial Form', '回合开始花费 1 点功力显化武相，持续至多十分钟。每次从铸心推敌、魇幕恐慌、游锋延伸触及、兽痕获取临时生命中选择一种，手动结算。'),
    f(3, '易锋化击', 'Mutable Strike', '徒手伤害可在钝击、穿刺、挥砍中切换。'),
    f(6, '武相昭显', 'Manifest Blow', '选择一种固定的武相强化。', {
      kind: 'choice', requiresChoice: true, optionIds: manifestBlowOptions.map(o => o.id), optionLabels: Object.fromEntries(manifestBlowOptions.map(o => [o.id, o.name])),
    }),
    f(11, '应势化躯', 'Reflexive Adaptation', '返本还元可额外移除目盲、耳聋或受擒。短休可降低一级力竭，长休可清空力竭。', { shortRestExhaustionReduction: 1, clearsExhaustionOnLongRest: true }),
    f(17, '圆成武相', 'Perfect Form', '显化时可另付 3 点功力，期间疾风连击的徒手攻击有优势，回合开始恢复一枚武艺骰生命，AC 加 2。'),
  ]),
  // §4920
  subclass('cleric', 'mind', '心灵领域', 'Mind Domain', '用意识链接保护盟友，干扰敌方豁免。', [
    f(3, '心灵领域法术', 'Mind Domain Spells', '随牧师等级始终准备心灵领域法术。'),
    f(3, '心灵反冲', 'Psychic Feedback', '用反应和一次引导神力干扰 30 尺内可见目标的感知豁免，使其具有劣势。由 DM 判定反应时机。', { kind: 'reaction' }),
    f(3, '心灵之力', 'Psychic Force', '可将牧师法术的光耀伤害改为心灵伤害；对一个目标的心灵法术伤害可加魅力调整值。'),
    f(6, '格式塔锚点', 'Gestalt Anchor', '未失能时，你与 10 尺内盟友的智力、感知、魅力豁免加 2。失能时手动移除此加值。', { savingThrowBonuses: { int: 2, wis: 2, cha: 2 } }),
    f(17, '扭曲现实', 'Bend Reality', '30 尺内可见盟友豁免失败时，可将其骰面替换为 20 后重算。', { resource: { maxByLevel: Array(20).fill(1), recovery: 'short-rest' } }),
  ], { 3: 'dissonant-whispers command detect-thoughts mind-spike', 5: 'clairvoyance fear', 7: 'confusion phantasmal-killer', 9: 'synaptic-static telekinesis' }),
  // §4914、4915，均挂正式 EFA。
  subclass('efa-artificer', 'forge-adept', '锻造师', 'Forge Adept', '以强锋之刃协同盟友作战，魔法武器可使用智力。', [
    f(3, '工具熟练', 'Tool Proficiency', '获得铁匠工具熟练，已熟练则改选另一种工匠工具，制作武器时间减半。'),
    f(3, '锻造师法术', 'Forge Adept Spells', '随奇械师等级始终准备锻造师法术。'),
    f(3, '战斗准备', 'Battle Ready', '接受军用武器训练，熟练武器可作法器。使用魔法武器时，可手动改以智力进行攻击和伤害检定。', { weaponTraining: { categories: ['martial'] } }),
    f(3, '强锋之刃', "Ghaal'Shaarat", '以铁匠工具绑定武器，强锋之刃的攻击和伤害加值至少为 +1。绑定、投掷和返回效果手动记录。'),
    f(5, '额外攻击', 'Extra Attack', '攻击动作可进行两次攻击。'),
    f(9, '战争符文', 'Runes of War', '强锋加值下限为 +2。持握时可用魔法动作展开一分钟的 30 尺灵光，范围内己方武器与徒手命中追加 1d4 所选元素伤害。', { kind: 'action', resource: { maxFromAbility: { ability: 'int', minimum: 1 }, recovery: 'long-rest' } }),
    f(15, '完美武器', 'Perfect Weapon', '强锋加值下限为 +3，可暂转给 AC。持握时追加 1d6 元素伤害、抵抗心灵伤害并免疫魅惑与恐慌，手动结算。'),
  ], { 3: 'armor-of-agathys shield-of-faith', 5: 'spiritual-weapon warding-bond', 9: 'beacon-of-hope remove-curse', 13: 'death-ward fire-shield', 17: 'banishing-smite wall-of-force' }),
  subclass('efa-artificer', 'maverick', '鬼才', 'Maverick', '借用其他职业法术，长休时消耗奥术充能制作原型。', [
    f(3, '工具熟练', 'Tool Proficiency', '获得修补工具熟练，已熟练则改选另一种工匠工具。制作魔法物品的时间减半。'),
    f(3, '鬼才法术·戏法', 'Maverick Cantrip', '从奇械师、牧师、法师列表学习一道智力戏法。', { kind: 'choice', requiresChoice: true, candidateKind: 'spell-pool', spellPool: { level: 0, classIds: maverickLists }, spellGrant: { ability: 'int', alwaysPrepared: true } }),
    f(3, '鬼才法术·额外准备', 'Maverick Spells', '按熟练加值额外准备奇械师、牧师或法师法术，按奇械师等级限制环阶。', { kind: 'choice', requiresChoice: true, candidateKind: 'spell-pool', spellPool: { classIds: maverickLists }, spellGrant: { ability: 'int', alwaysPrepared: true }, selectionsByProficiency: true }),
    f(3, '奥术原型', 'Arcane Prototype', '长休后手持修补工具制作原型，法术每环耗一点充能，使用时免法术位与材料。原型数量与最高环阶按职业等级手动记录。', { kind: 'resource', resource: { maxByLevel: prototypeCharges, recovery: 'long-rest', unit: '点' } }),
    f(5, '性能微调', 'Fine Tuning', '持修补工具施放奇械师法术时，一次伤害掷骰可加智力调整值。'),
    f(9, '逐步改进', 'Work in Progress', '短休后可将一个已准备法术换成奇械师、牧师或法师法术。'),
    f(15, '最终突破', 'Final Breakthrough', '短休可替换原型中的同环法术，使用或同调物品时可忽略职业、种族、法术和等级要求。'),
  ]),
]
