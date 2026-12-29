import type { ClassResource, SubclassFeature, SubclassRule } from '@/types/rules'

// Plane Shift: Amonkhet，CHM §345–349。§348 明确使用玩家手册知识领域。
const sourceIds = ['tp-planshift-index']
const wisdom: ClassResource = { maxFromAbility: { ability: 'wis', minimum: 1 }, recovery: 'long-rest' }
type Feature = Pick<SubclassFeature, 'level' | 'name' | 'englishName' | 'description'> & Partial<SubclassFeature>
function f(level: number, name: string, englishName: string, description: string, fields: Partial<SubclassFeature> = {}): Feature {
  return { level, name, englishName, description, ...fields }
}
const heavy = f(1, '附赠熟练项', 'Bonus Proficiency', '获得重甲训练。', { armorTraining: ['heavy'] })
const strike = f(8, '神圣打击', 'Divine Strike', '自己回合一次，武器命中可追加同类型伤害 1d8，牧师 14 级起为 2d8。')
function domain(slug: string, name: string, summary: string, spells: string[], features: Feature[]): SubclassRule {
  const id = 'subclass-2014-tp-ps-cleric-' + slug
  const englishName = slug.charAt(0).toUpperCase() + slug.slice(1) + ' Domain'
  return {
    id, classId: 'class-2014-cleric', ruleset: '5e-2014', name, englishName, summary, selectionLevel: 1,
    sourceIds, status: 'implemented', availability: 'player',
    alwaysPreparedSpellIdsByLevel: Object.fromEntries(spells.map((pair, i) => [i * 2 + 1, pair.split(' ').map(s => 'spell-2014-' + s)])),
    features: [f(1, '领域法术', 'Domain Spells', '在牧师等级 1、3、5、7、9 级各额外准备两道法术，不占准备名额。'), ...features].map(feature => ({
      id: id + '-' + feature.englishName.toLowerCase().replace(/[^a-z]+/g, '-'), subclassId: id,
      summary: feature.description, kind: 'passive', status: 'implemented', sourceIds, ...feature,
    })),
  }
}

export const amonkhetSubclasses2014 = [
  domain('strength', '力量领域', '罗纳斯的牧师可用引导神力增强自己或同伴的力量检定。', [
    'divine-favor shield-of-faith', 'enhance-ability protection-from-poison', 'haste protection-from-energy',
    'dominate-beast stoneskin', 'destructive-wave insect-plague',
  ], [
    heavy,
    f(1, '力量圣徒·技能', 'Acolyte of Strength Skill', '驯兽、运动、自然、求生中选择一项熟练。', {
      kind: 'choice', requiresChoice: true, optionIds: ['skill-animal-handling', 'skill-athletics', 'skill-nature', 'skill-survival'], grantsChosenSkillProficiency: true,
    }),
    f(1, '力量圣徒·戏法', 'Acolyte of Strength Cantrip', '习得一道德鲁伊戏法。', {
      kind: 'choice', requiresChoice: true, candidateKind: 'spell-pool', spellPool: { level: 0, classIds: ['class-2014-druid'] }, spellGrant: { alwaysPrepared: true },
    }),
    f(2, '引导神力·力量的壮举', 'Feat of Strength', '力量攻击、属性检定或豁免掷骰后，结果公布前可消耗一次引导神力加 10。'),
    f(6, '引导神力·罗纳斯之佑', "Rhonas's Blessing", '也能花费一次引导神力，给 30 尺内角色的力量攻击、属性检定或豁免加 10。'),
    strike,
    f(17, '战斗化身', 'Avatar of Battle', '抵抗非魔法武器的钝击、穿刺和挥砍伤害，结算时核对来源。'),
  ]),
  domain('solidarity', '团结领域', '欧柯塔的牧师可在协助队友时进攻，并用引导神力分配治疗。', [
    'bless guiding-bolt', 'aid warding-bond', 'beacon-of-hope crusader-s-mantle', 'aura-of-life guardian-of-faith', 'circle-of-power mass-cure-wounds',
  ], [
    heavy,
    f(1, '守望相助', "Solidarity's Action", '用协助动作帮助盟友攻击后，可附赠动作进行一次武器攻击。', { kind: 'bonus-action', resource: wisdom }),
    f(2, '引导神力·维持生命', 'Preserve Life', '动作消耗一次引导神力，在 30 尺内分配总计牧师等级五倍的治疗，至多恢复至各自上限一半。亡灵和构装无效。', { kind: 'action' }),
    f(6, '引导神力·欧柯塔之佑', "Oketra's Blessing", '30 尺内可见生物攻击掷骰后、结算前，反应消耗一次引导神力使结果加 10。', { kind: 'reaction' }),
    strike,
    f(17, '极效治疗', 'Supreme Healing', '通过法术掷骰治疗时，治疗骰一律取最大值。'),
  ]),
  domain('zeal', '热忱领域', '哈佐蕾的牧师擅长军用武器和爆发伤害。领域法术火焰护盾限温暖护盾。', [
    'searing-smite thunderous-smite', 'magic-weapon shatter', 'haste fireball', 'fire-shield freedom-of-movement', 'destructive-wave flame-strike',
  ], [
    f(1, '附赠熟练项', 'Bonus Proficiencies', '获得军用武器与重甲训练。火焰护盾只可选择温暖护盾。', { armorTraining: ['heavy'], weaponTraining: { categories: ['martial'] } }),
    f(1, '狂信侍僧', 'Priest of Zeal', '执行攻击动作后，可用附赠动作再进行一次武器攻击。', { kind: 'bonus-action', resource: wisdom }),
    f(2, '引导神力·引领热忱', 'Consuming Fervor', '消耗一次引导神力，让此次火焰或雷鸣伤害骰取最大值。'),
    f(6, '轰雷打击', 'Resounding Strike', '雷鸣伤害可把大型或更小的目标推远 10 尺。'),
    strike,
    f(17, '荣光圣焰', 'Blaze of Glory', '被可见敌人击至零生命时，可用反应移近并以优势反击，命中额外造成 5d10 武器伤害和 5d10 火焰伤害，再结算倒地或死亡。', { kind: 'reaction', resource: { maxByLevel: Array(20).fill(1), recovery: 'long-rest' } }),
  ]),
  domain('ambition', '野心领域', '芭图的牧师以闪光防身，以幻象分身迷惑敌人。', [
    'bane disguise-self', 'mirror-image ray-of-enfeeblement', 'bestow-curse vampiric-touch', 'death-ward dimension-door', 'dominate-person modify-memory',
  ], [
    f(1, '守御闪光', 'Warding Flare', '反应使 30 尺内可见敌人对你的攻击具有劣势，免疫目盲者不受影响。', { kind: 'reaction', resource: wisdom }),
    f(2, '引导神力·召唤分身', 'Invoke Duplicity', '动作消耗一次引导神力，在 30 尺内制造可供施法的分身，专注至多一分钟。附赠动作移动分身，双方夹击条件由 DM 判断。', { kind: 'action' }),
    f(6, '引导神力·幽影斗篷', 'Cloak of Shadows', '动作消耗一次引导神力，隐形至自己下回合结束，攻击或施法提前结束。', { kind: 'action' }),
    f(8, '强力施法', 'Potent Spellcasting', '牧师戏法伤害加感知调整值。'),
    f(17, '精通分身', 'Improved Duplicity', '同一次召唤可创建至多四个分身，并可用一个附赠动作同时操控它们。'),
  ]),
]
