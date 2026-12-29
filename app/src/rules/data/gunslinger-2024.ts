import { partnerClass, pool, progression } from '@/rules/data/partner-class-builder'
import { fighterSubclasses2024 } from '@/rules/data/fighter-2024'
import type { ClassRule, EquipmentRule, RuleOption, SubclassRule } from '@/types/rules'

// CHM §5233—5248，快枪客来自玩家包Ⅱ §5220，和本项目其余玩家包子职共用瓦尔达来源。
const { identity, choice, skills, asi, feature, branch } = partnerClass(2024, 'gunslinger', 'source-2024-tp-valdas-spire')
const short = pool('short-rest', 1)
export const gunslingerOptions: readonly RuleOption[] = []
const base = { ruleset: identity.ruleset, status: 'selectable' as const, classIds: [], attunement: 'none' as const, sourceIds: identity.sourceIds }
export const gunslingerItems: readonly EquipmentRule[] = [
  { ...base, id: 'equipment-2024-tp-vss-revolver', name: '左轮枪', englishName: 'Revolver', equippable: true, category: 'weapon',
    description: '简易远程，枪械、后坐、换弹6、缓速。射程30/120，子弹开火后销毁，手动扣除。',
    weaponKind: 'simple-ranged', damageDice: '2d6', damageType: '穿刺', range: [30, 120], priceCp: 12500, weightLb: 3,
    weaponProperties: ['ammunition', 'firearm'], masteryId: 'mastery-2024-slow' },
  { ...base, id: 'equipment-2024-tp-vss-bullet', name: '枪械子弹', englishName: 'Bullet', equippable: false, category: 'gear',
    description: '瓦尔达枪械弹药。每10枚售价3GP，射击后销毁。', priceCp: 30, weightLb: 0.15 },
]
export const gunslinger: ClassRule = {
  ...identity, status: 'selectable', name: '铳士', englishName: 'Gunslinger', hitDie: 8, primaryAbilities: ['dex'],
  savingThrowAbilities: ['dex', 'cha'], armorTraining: ['light'], weaponTraining: { categories: ['simple'], martialRanged: true },
  introduction: '凭灵敏反应和准确枪法抢占先机，用风险骰应对险境。擅长以远程武器捕捉破绽，造成重击。',
  summary: '以风险骰发动战技，持续压制远处敌人。', playStyleTags: ['striker', 'utility'],
  checkpoints: [
    skills(2, 'acrobatics animal-handling athletics deception insight intimidation perception persuasion sleight-of-hand stealth'),
    choice('style', 1, '战斗风格', [], 1, { kind: 'fighting-style', featCategories: ['fighting-style'] }),
    choice('mastery', 1, '远程武器精通', [], 2, { kind: 'weapon-mastery', candidateKind: 'weapon-mastery', weaponMasteryFilter: 'ranged', selectionCountByLevel: progression(l => l >= 10 ? 4 : l >= 4 ? 3 : 2) }),
    ...asi([4, 8, 12, 16, 19]),
  ],
  features: [
    feature(1, 'style', '战斗风格', '选择战斗风格专长，其近战持握条件可由远程武器满足。'),
    feature(1, 'draw', '快速拔枪', '先攻优势，非双手武器可同时拔出两件。'),
    feature(1, 'mastery', '武器精通', '精通两种远程武器，4、10级各多一种。'),
    feature(2, 'critical', '夺命重弹', '远程攻击19起重击，9级18起，17级17起。'),
    feature(2, 'risk', '风险骰', '短休全回。可发动咬紧牙关、盲射、翻滚闪避、擦掠弹、牛仔精神或千钧一发。战技DC为8加熟练与敏捷调整值。', {
      dicePool: { recovery: 'short-rest', diceByLevel: progression(l => l < 2 ? 0 : l < 6 ? 4 : l < 14 ? 5 : 6),
        dieByLevel: Array.from({ length: 20 }, (_, i) => i < 9 ? 'd8' : i < 17 ? 'd10' : 'd12') },
    }),
    feature(5, 'extra-attack', '额外攻击', '攻击动作可攻击两次。'),
    feature(5, 'gut', '破脏弹', '远程重击可使大型或更小目标减速并攻击劣势，直到取出弹丸或一分钟。'),
    feature(7, 'evasion', '反射闪避', '未失能时，敏捷豁免减半的伤害改为成功免伤、失败减半。'),
    feature(11, 'overkill', '斩尽杀绝', '枪械伤害加入属性调整，原本已加的远程武器额外1d8。'),
    feature(13, 'cheat', '死亡欺诈', '未立即死亡时改留1生命，再回复职业等级的生命。', { resource: short }),
    feature(15, 'gambit', '极险决策', '先攻或重击时手动恢复一枚风险骰。'),
    feature(18, 'deft', '灵巧战技', '每回合获得一次战技专用额外附赠动作。'),
    feature(20, 'headshot', '爆头', '远程重击时终结至多100生命的目标，否则追加10d10，可花三枚风险骰重置。', { resource: short }),
  ],
}
export const gunslingerBranches: readonly SubclassRule[] = [
  branch('agent', '密间客', 'Secret Agent', '特工训练与逃脱。', [
    [3, 'training', '特工训练', '擅长隐藏枪械与隐蔽射击。'], [3, 'parting', '抛下凶弹', '疾走、撤离或回避时可消耗风险骰开火。'],
    [6, 'field', '战场记忆', '野外行动与侦查训练。'], [10, 'exit', '走为上计', '受伤时用反应脱离危险。', { resource: short }], [14, 'kill', '杀戮许可', '伤害可追加一或两枚风险骰。'],
  ]),
  branch('trick', '花枪客', 'Trick Shot', '控制弹道与反弹射击。', [
    [3, 'path', '诡变弹道', '令射弹沿曲线飞行。'], [3, 'ricochet', '跳弹', '失手时用风险骰改变弹道。'],
    [6, 'fancy', '花式枪法', '改善枪械操作。'], [10, 'deflect', '凌弹飞截', '消耗风险骰拦截射弹。'], [14, 'pinball', '连珠弹射', '命中后可向其他目标弹射。', { resource: short }],
  ]),
  branch('deadeye', '死瞳客', 'Deadeye', '隐蔽与精准射击。', [
    [3, 'eye', '鹰眼', '每回合一次失手可加风险骰。'], [3, 'stance', '神射之姿', '卧姿仍能稳定射击。'],
    [6, 'hidden', '无人知处', '改善隐蔽射击。'], [10, 'move', '易地而狙', '遭受攻击落空后可反应起身转移。'], [14, 'focus', '射杀百头', '用攻击动作集中进行一次强化射击。'],
  ]),
  branch('white-hat', '白帽客', 'White Hat', '掩护同伴与控制敌人。', [
    [3, 'law', '布法制律', '消耗风险骰守卫盟友。'], [3, 'aura', '冷目灵光', '散发十尺意志灵光。'], [6, 'hands', '举起手来', '重击时可迫使目标投降。'],
    [10, 'arm', '天网恢恢', '每回合一次远程命中限制目标。'], [14, 'hero', '金星英杰', '强化英勇枪法。'],
  ]),
  branch('roller', '豪赌客', 'High Roller', '以风险换取回报。', [
    [3, 'poker', '扑克脸', '熟练所有赌具并选择技能。', { requiresChoice: true, grantsChosenSkillProficiency: true, optionIds: ['skill-deception', 'skill-insight', 'skill-perception'] }],
    [3, 'dice', '欺天骰', '附赠动作消耗风险骰干预伤害。'], [6, 'risk', '暴虎冯河', '非劣势攻击可以冒险。'],
    [10, 'taker', '行险狂徒', '牛仔精神与千钧一发免风险骰。'], [14, 'double', '所有，或一无所有', '远程重击时可加赌。'],
  ]),
  branch('spellslinger', '魔弹客', 'Spellslinger', '智力施展法师法术。', [
    [3, 'casting', '施法', '以智力施法，远程武器可以作为法器。'], [3, 'bang', '砰！你已经死了', '魔法可以替代枪械。'],
    [6, 'shot', '法术射击', '以施法替换攻击。'], [10, 'counter', '施法反制', '强化对抗施法者的能力。'], [14, 'bullet', '魔弹', '以风险骰强化法术攻击。'],
  ], { spellcasting: fighterSubclasses2024.find(s => s.id === 'subclass-2024-fighter-eldritch-knight')?.spellcasting }),
  branch('pistolero', '快枪客', 'Pistolero', '玩家包Ⅱ，单手速射。', [
    [3, 'close', '抵近射击', '敌人近身不妨碍射击。'], [3, 'hammer', '速拨击发', '消耗风险骰以非双手远程武器速射。'],
    [6, 'disarm', '缴械', '可以缴械替代破脏弹。'], [10, 'showdown', '一决胜负', '先攻时花风险骰拔枪射击。'], [14, 'time', '子弹时间', '每回合一次强化射击。'],
  ]),
]
