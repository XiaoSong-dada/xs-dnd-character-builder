import { partnerClass, pool } from '@/rules/data/partner-class-builder'
import type { ClassRule, SubclassRule } from '@/types/rules'

// CHM §4887—4889、4896—4899。猎犬共用主人锐气，不创建第二个职业资源池。
const { identity, option, choice, skills, asi, feature, branch } = partnerClass(2024, 'pugilist', 'source-2024-tp-pugilist')
const gaming = option(['骰子', '龙棋', '纸牌', '三龙牌'].map((name, i) => ['game-' + i, name, '取得熟练，装备方案A应选相同赌具。']))
const deals = option([['cloak', '暗影斗篷', '隐形术每短休一次。'], ['mask', '千颜面具', '随意施展易容术。'], ['walk', '异界漫步', '迷踪步每短休一次。']])
export const pugilistOptions = [...gaming, ...deals]
const short = pool('short-rest', 1)
const long = pool('long-rest', 1)
export const pugilist: ClassRule = {
  ...identity, status: 'selectable', name: '拳斗士', englishName: 'Pugilist', hitDie: 10,
  primaryAbilities: ['str'], savingThrowAbilities: ['str', 'con'], armorTraining: ['light'], weaponTraining: { categories: ['simple'] },
  introduction: '在后巷与擂台上练就的近战斗士。用徒手攻击和临时武器压制敌人，遭受打击时能重振锐气、扭转战局。',
  summary: '靠拳斗骰与锐气持续近战。', playStyleTags: ['frontline', 'striker'],
  checkpoints: [
    skills(2, 'acrobatics athletics deception intimidation perception sleight-of-hand stealth'),
    choice('gaming', 1, '赌具熟练', gaming.map(o => o.id)), ...asi([4, 8, 12, 16, 19]),
  ],
  features: [
    feature(1, 'fists', '拳斗', '熟练临时武器。不持盾且无甲或轻甲，徒手或只用简易近战、临时武器时可附赠徒手攻击，伤害骰1d8。'),
    feature(1, 'chin', '钢颚铁护', '未持盾且无甲或轻甲时，基础AC可用12加体质调整值。'),
    feature(2, 'moxie', '锐气', '用于振奋精神、左右开弓和寓攻于走，短休恢复。', { resource: pool('short-rest', l => l === 20 ? 12 : 1 + Math.floor(l / 2), '点') }),
    feature(2, 'bloodied', '浴血奋战', '触发后手动恢复锐气与临时生命。', { resource: short }),
    feature(2, 'swagger', '傲然致胜', '消耗锐气补强力量、敏捷、体质或魅力检定，仍失败返还且休息前不能再用。'),
    feature(3, 'heavy', '重磅巨拳', '徒手命中可同时擒抱或推撞。'),
    feature(4, 'dig', '反求诸己', '十分钟物理抗性与力竭保护，可通过获得力竭手动重置。', { resource: long }),
    feature(5, 'extra-attack', '额外攻击', '攻击动作可攻击两次，拳斗骰提升为1d10。'),
    feature(5, 'haymaker', '万钧痛击', '徒手或拳斗武器攻击可发动强力打击。'),
    feature(6, 'force', '锐不可当', '徒手或临时武器可改为力场伤害。'),
    feature(7, 'down', '一线胜机', '浴血时强化浴血奋战。', { resource: long }),
    feature(9, 'school', '披荆斩棘', '每回合一次命中追加1d12或换取控制。'),
    feature(10, 'hercules', '海格力斯', '载重和跳跃距离翻倍，徒手命中物件重击。'),
    feature(10, 'shake', '甩脱重担', '回合开始移除一级力竭或一种指定状态。', { resource: long }),
    feature(11, 'die-11', '拳斗骰提升', '拳斗骰提升为1d12。'),
    feature(13, 'deeper', '求己入圣', '强化反求诸己和披荆斩棘。', { resource: pool('long-rest', l => l >= 20 ? 2 : 1) }),
    feature(14, 'unbreakable', '坚不可摧', '力量、敏捷和体质豁免有优势，失败可消耗锐气重掷。'),
    feature(15, 'pugnacious', '好勇斗狠', '先攻时可减少力竭并手动恢复三项能力。', { resource: long }),
    feature(17, 'die-17', '拳斗骰提升', '拳斗骰提升为2d6。'),
    feature(18, 'spirit', '斗战之魂', '生命值降至零且未立即死亡时可挽回败势。', { resource: long }),
    feature(20, 'peak', '巅峰状态', '力量体质各加2，上限23。长休清空力竭，短休恢复40生命。', { clearsExhaustionOnLongRest: true }),
  ],
}
export const pugilistBranches: readonly SubclassRule[] = [
  branch('vinegar', '怒雷恶氓', 'Piss and Vinegar', '用侮辱与诡技打乱对手。', [
    [3, 'attitude', '恶劣态度', '提升威吓能力。', { skillProficiencyOrExpertise: ['skill-intimidation'] }],
    [3, 'salute', '咸涩礼敬', '用言语挑衅敌人。'], [6, 'tricks', '腌臜诡技', '踩脚、偷桃、抛沙各自短休或长休恢复一次；每回合总计只能使用一种腌臜诡技，目标与条件手动结算。'],
    [6, 'tricks-heelstomper', '踩脚', '徒手打击或拳斗武器造成伤害时，目标敏捷豁免失败速度降为0，持续1分钟，回合结束重复豁免。', { resource: { ...short, note: '每回合总计只能使用一种腌臜诡技；触发及豁免手动确认。' } }],
    [6, 'tricks-low-blow', '偷桃', '徒手打击或拳斗武器造成伤害时，目标力量豁免失败则对其攻击具有优势，直至你下回合结束。', { resource: { ...short, note: '每回合总计只能使用一种腌臜诡技；触发及豁免手动确认。' } }],
    [6, 'tricks-pocket-sand', '抛沙', '以附赠动作向10尺内目标抛沙，其体质豁免失败则目盲，直至其下回合结束。', { resource: { ...short, note: '每回合总计只能使用一种腌臜诡技；目标及豁免手动确认。' } }],
    [11, 'cuss', '老而为贼', '附赠动作选择30尺内能看见或听见你的目标，至多拳斗士等级数量；感知豁免失败受一枚拳斗骰加体质调整值的心灵伤害，且至你下回合开始对其他生物攻击劣势。短休或长休恢复，也可耗3点锐气恢复一次。', { resource: { ...short, note: '可耗3点锐气恢复；目标、豁免及伤害由玩家结算。' } }], [17, 'dirtier', '龌龊诡技', '额外解锁后脑兔击、混球暗袭，各短休或长休恢复一次；仍与原三种腌臜诡技共用每回合总计一次的限制。'],
    [17, 'tricks-rabbit-punch', '后脑兔击', '徒手打击或拳斗武器命中时，目标失去心灵抗性且豁免具有劣势，直至你下回合结束。', { resource: { ...short, note: '每回合总计只能使用一种腌臜诡技；触发及目标状态手动确认。' } }],
    [17, 'tricks-sucker-punch', '混球暗袭', '徒手打击或拳斗武器命中时可改为重击，伤害骰改为掷三次累加。', { resource: { ...short, note: '每回合总计只能使用一种腌臜诡技；命中及伤害手动确认。' } }],
  ]),
  branch('dread', '惧恶之手', 'Hand of Dread', '利用体质施展黑暗魔法。', [
    [3, 'cantrip', '黑暗魔法·戏法', '选两道魔契师戏法，以体质施法。', { requiresChoice: true, candidateKind: 'spell-pool', minSelections: 2, maxSelections: 2, spellPool: { level: 0, classIds: ['class-2024-warlock'] }, spellGrant: { alwaysPrepared: true, ability: 'con' } }],
    [3, 'spell', '黑暗魔法·一环', '常备一道一环法术，长休免费一次。', { requiresChoice: true, candidateKind: 'spell-pool', spellPool: { level: 1, classIds: ['class-2024-warlock'] }, spellGrant: { alwaysPrepared: true, ability: 'con', freeCastings: 1, recovery: 'long-rest' } }],
    [3, 'hand', '惧恶之手', '攻击时激活魔手。', { resource: short }],
    [6, 'deal', '魔鬼交易', '选择一种能力，长休可替换。', { requiresChoice: true, optionIds: deals.map(o => o.id) }],
    [11, 'growth', '怪谬赘生', '惧恶之手可使体型变大。'], [17, 'fountain', '内脏喷泉', '释放惧恶力量。', { resource: long }],
  ]),
  branch('circle', '方圆擂尊', 'Squared Circle', '精于擒抱与摔投。', [
    [3, 'ground', '地面技', '近身强化擒抱。'], [3, 'muscle', '大肌霸', '选择擂台技能。', { requiresChoice: true, grantsChosenSkillProficiency: true, optionIds: ['skill-athletics', 'skill-acrobatics'] }],
    [6, 'shield', '肉盾', '用受擒目标阻挡伤害。'], [11, 'weight', '重磅拳手', '强化推撞与擒抱。'], [17, 'finish', '利落收尾', '终结受擒目标，成功后长休恢复。', { resource: long }],
  ]),
  branch('hound', '犬师拳狩', 'Dog and Hound', '与一只猎犬共同战斗。', [
    [3, 'best', '拳手最好的朋友', '附赠动作指挥猎犬。花2锐气令其一分钟后满血复活，长休可换犬。生命与状态单独记录。'],
    [3, 'share', '土狗锐气', '共用拳斗士锐气，猎犬分享临时生命、攻击或机动增益。'],
    [6, 'attack', '协同攻击', '与猎犬配合攻击同一敌人。'], [11, 'friend', '猎犬最好的朋友', '强化人犬配合。'],
    [17, 'chain', '彻底疯狂', '猎犬获得职业等级五倍临时生命与速度增益。', { resource: long }],
  ]),
  branch('science', '甜蜜科学', 'Sweet Science', '化解攻击并反击。', [
    [3, 'bare', '裸拳拳手', '徒手攻击19或20重击。'], [3, 'counter', '交叉反击', '以反应减免1d10加力量调整值与拳斗士等级的伤害，再按条件反击。'],
    [6, 'combo', '连击制造者', '连续命中加强攻势。'], [11, 'break', '连击破坏者', '改善交叉反击效果。'], [17, 'ko', 'K.O.', '使用终结反击。', { resource: short }],
  ]),
  branch('saint', '街角圣徒', 'Street Saint', '结合祝福、疗愈与拳斗。', [
    [3, 'channel', '引导神力', '独立使用拳斗士引导神力，短休恢复。', { resource: short }],
    [3, 'heal', '圣疗', '治疗同伴或消耗5点移除中毒。', { resource: pool('long-rest', l => 3 * l, '点') }],
    [6, 'resolve', '磨难成圣', '遭受重创时借神力坚持。', { resource: long }], [11, 'aura', '抗性灵光', '以灵光保护附近同伴。', { resource: long }],
    [17, 'holy', '神圣之手', '每回合一次强化拳击。'],
  ]),
]
