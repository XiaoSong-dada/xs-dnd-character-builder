import { partnerClass, pool, progression } from '@/rules/data/partner-class-builder'
import { fighterSubclasses2024 } from '@/rules/data/fighter-2024'
import type { ClassRule, SubclassRule } from '@/types/rules'

// CHM §5384—5388。魔典针对特定对象，不给全部检定、豁免与重击常驻加值。
const { identity, option, choice, skills, asi, feature, branch } = partnerClass(2024, 'monster-hunter', 'source-2024-tp-grim-hollow')
const languageIndices = [[0, 1], [2], [3], [4], [4], [5], [2], [0, 6], [7], [8], [8, 1], [2], [0, 6]]
export function grimoireLanguages(targets: readonly string[]): string[] {
  const entries = targets.map(id => creatures.findIndex(item => item.id === id))
  if (entries.length !== 2 || entries.includes(-1) || new Set(entries).size !== 2) return []
  return [...new Set(entries.flatMap(index => languageIndices[index] ?? []))].map(index => languages[index]!.id)
}
const creatures = option('异怪 野兽 天族 构装 龙类 元素 妖精 邪魔 巨人 怪兽 泥怪 植物 亡灵'.split(' ').map((name, i) => [
  'target-' + i, name, '仅对该类目标应用魔典。对应语言为' + ['深渊语或地底通用语', '木族语', '天界语', '龙语', '龙语', '原初语', '木族语', '深渊语或炼狱语', '巨人语', '深潜语', '深潜语或地底通用语', '木族语', '深渊语或炼狱语'][i] + '。',
]))
const languages = option('深渊语 地底通用语 木族语 天界语 龙语 原初语 炼狱语 巨人语 深潜语'.split(' ').map((name, i) => ['tongue-' + i, name, '从初始魔典所研究生物的对应语言中选择。']))
const improvements = option(['伤害抗性', '元素充能', '强化防御', '相位跃迁', '再生', '隐秘'].map((name, i) => [
  'armor-' + i, name, '仅着装自制革甲时生效。' + (i === 3 ? '每长休三次传送60尺。' : i === 4 ? '每长休6d10治疗骰。' : '具体材质和条件效果手动结算。'),
]))
export const monsterHunterOptions = [...creatures, ...languages, ...improvements]
const intel = { recovery: 'long-rest' as const, maxFromAbility: { ability: 'int' as const, minimum: 1 } }
export const monsterHunter: ClassRule = {
  ...identity, status: 'selectable', name: '怪物猎人', englishName: 'Monster Hunter', hitDie: 10, primaryAbilities: ['str', 'dex', 'int'],
  savingThrowAbilities: ['dex', 'int'], armorTraining: ['light', 'medium', 'shield'], weaponTraining: { categories: ['simple', 'martial'] },
  introduction: '用怪物魔典记录猎物习性，掌握反击时机与弱点。狩猎公会传授近身搏斗、残骸利用、捕兽机关或魔法知识。',
  summary: '以研究和反击猎杀特定类型的敌人。', playStyleTags: ['striker', 'utility'],
  checkpoints: [
    skills(3, 'athletics history investigation medicine nature perception religion survival'),
    ...[1, 6, 13].map(l => choice('grimoire', l, '魔典研究对象', creatures.map(o => o.id), l === 1 ? 2 : 1)),
    choice('tongue', 1, '选择初始魔典对应的一门语言', languages.map(o => o.id)),
    choice('mastery', 1, '武器精通', [], 2, { kind: 'weapon-mastery', candidateKind: 'weapon-mastery', selectionCountByLevel: progression(l => l >= 17 ? 5 : l >= 11 ? 4 : l >= 5 ? 3 : 2) }),
    choice('style', 2, '战斗风格', [], 1, { kind: 'fighting-style', featCategories: ['fighting-style'] }),
    ...asi([4, 8, 12, 16, 19]),
  ],
  features: [
    feature(1, 'book', '怪物魔典', '研究两种生物。与研究对象相关的智力、感知检定加熟练，已熟练则加双倍。学一门相应语言。'),
    feature(1, 'mastery', '武器精通', '精通两种武器，5、11、17级各增加一种。'),
    feature(2, 'style', '战斗风格', '选择一项战斗风格专长。'),
    feature(2, 'response', '审慎反应', '六十尺内可见敌人指定攻击目标后，先以反应攻击，失手恢复反应。'),
    feature(5, 'expert', '专家打击', '可将智力调整加入武器和徒手攻击及伤害。武器自动计入正调整值。'),
    feature(6, 'book-6', '怪物魔典提升', '新增一种研究对象，对魔典中的类型19起重击。'),
    feature(9, 'defense', '知识之盾', '应对研究对象时可改用智力豁免。'),
    feature(11, 'extra-attack', '额外攻击', '攻击动作可攻击两次。'),
    feature(13, 'book-13', '怪物魔典提升', '研究第四类生物。'),
    feature(14, 'lair', '巢穴感应', '针对巢穴与区域危险获得豁免优势及抗性，对魔典目标传奇动作也有效。'),
    feature(17, 'aid', '杀手之援', '审慎反应时邀请同伴参与反击。'),
    feature(20, 'grave', '墓葬击', '仅对魔典目标18起重击，重击时可发动致命打击。', { resource: intel }),
  ],
}
export const monsterHunterBranches: readonly SubclassRule[] = [
  branch('carver', '刻肉会', 'Carver Guild', '重甲近战，击破恐惧。', [
    [3, 'armor', '擐甲执锐', '获得重甲受训。', { armorTraining: ['heavy'] }], [3, 'close', '白刃相接', '近战可打破对手平衡。'],
    [7, 'grit', '英勇无畏', '对恐慌豁免有优势，免疫研究对象带来的恐慌。'], [10, 'fear', '以惧还惧', '震慑猎物。'],
    [15, 'redirect', '绝命转向', '提升打击与反击能力。'], [18, 'feet', '步履稳健', '在战场保持平衡。'],
  ]),
  branch('devourer', '吞噬会', 'Devourer Guild', '吞食残骸获得变异。', [
    [3, 'cook', '炼金珍馐', '熟练炼金工具与厨师工具。'],
    [3, 'metabolism', '变质代谢', '安全吞食次数为1加智力调整值，相同变异不能叠加。', { resource: { ...intel, maxFromAbility: { ...intel.maxFromAbility, offset: 1 } } }],
    [7, 'sync', '同步反应', '吞食后更易预测猎物行动。'], [10, 'hunger', '啃噬饕欲', '战斗中汲取精华获得临时生命。', { resource: intel }],
    [15, 'potions', '炼金汤药', '耗时一小时并花费20GP将残骸制成汤药。'], [18, 'taste', '口齿留香', '加强吞食变异效果。'],
  ]),
  branch('trapper', '捕兽会', 'Trapper Guild', '旧索引亦称捕猎会，擅长机关与革甲。', [
    [3, 'sneak', '贼头鬼脑', '获得隐匿与修补工具熟练。', { fixedSkillProficiencies: ['skill-stealth'] }],
    [3, 'gadgets', '捕兽器具', '长休用工具和材料制作两件，也能花一小时与20GP制造一件。'],
    [7, 'ambush', '伏击优势', '强化伏击。'], [10, 'agile', '迅捷反应', '侧身躲避冲锋。'],
    [15, 'hide', '怪物革甲', '选择两项改造，仅着装自制轻甲或中甲时可用。', { requiresChoice: true, minSelections: 2, maxSelections: 2, optionIds: improvements.map(o => o.id) }],
    [18, 'repair', '极速修补', '一分钟内免费制作一件器具。', { resource: pool('long-rest', 2) }],
  ]),
  branch('occultist', '秘学会', 'Occultist Guild', '研究奥术并对抗施法者。', [
    [3, 'acolyte', '神秘信徒', '获得奥秘熟练。', { fixedSkillProficiencies: ['skill-arcana'] }],
    [3, 'casting', '施法', '以智力准备法师法术。'], [3, 'disrupt', '奥术干扰', '对魔典目标的法术豁免有优势。'],
    [7, 'hunter', '巫师猎手', '能施法的类人生物视为魔典目标。'], [10, 'ritual', '秘学知识', '从牧师、德鲁伊或法师表选择两道仪式，14级后可手动替换其中一道为任意表仪式。', { requiresChoice: true, minSelections: 2, maxSelections: 2, candidateKind: 'spell-pool', spellPool: { classIds: ['class-2024-cleric', 'class-2024-druid', 'class-2024-wizard'], ritualOnly: true }, spellGrant: { alwaysPrepared: true, ability: 'int' } }],
    [15, 'aegis', '魔法庇护', '二十尺防护灵光，常备法术反制并可免费施放一次。', { grantedSpells: [{ spellId: 'spell-2024-counterspell', alwaysPrepared: true, ability: 'int', freeCastings: 1, recovery: 'long-rest' }] }],
    [18, 'reaction', '奥术反应', '可以用法术回应攻击。'],
  ], { spellcasting: fighterSubclasses2024.find(s => s.id === 'subclass-2024-fighter-eldritch-knight')?.spellcasting }),
]
