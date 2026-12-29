import type { ClassResource, RaceFeature, RaceRule, RuleOption, SpeciesSpellGrant } from '@/types/rules'

// A01，CHM 26.09.13 §4880、4882—4884、4956—4957、5287。按本地物种结构登记，属性来自背景。
const holiday = 'source-2024-tp-holiday-adventure-pack'
const steinhardt = 'source-2024-tp-steinhardt'
const floral = 'source-2024-tp-floral-dragons'
const manikin = 'species-2024-tp-manikin'
const scourge = 'species-2024-tp-scourgeborne'
const dragon = 'species-2024-tp-floral-dragonborn'
const pb = Array.from({ length: 20 }, (_, index) => 2 + Math.floor(index / 4))
const once: ClassResource = { maxByLevel: Array(20).fill(1), recovery: 'long-rest' }
const short: ClassResource = { ...once, recovery: 'short-rest' }
const multiple: ClassResource = { maxByLevel: pb, recovery: 'long-rest' }

function option(owner: string, key: string, name: string, description: string, speciesEffect?: RuleOption['speciesEffect']): RuleOption {
  return { id: owner + '-' + key, name, description, sourceIds: [owner === dragon ? floral : steinhardt], status: 'implemented', speciesEffect }
}
const plating = [
  option(manikin, 'infiltrator', '渗透者', 'AC 11 + 敏捷，视作未着甲，隐匿检定优势。', { armor: { base: 11, ability: 'dex' } }),
  option(manikin, 'sentinel-dex', '哨兵（敏捷）', 'AC 13 + 敏捷（最高+2），视为中甲，需相应训练。', { armor: { base: 13, ability: 'dex', cap: 2, training: 'medium' } }),
  option(manikin, 'sentinel-str', '哨兵（力量）', 'AC 13 + 力量（最高+3），视为中甲，需相应训练。', { armor: { base: 13, ability: 'str', cap: 3, training: 'medium' } }),
  option(manikin, 'tormentor', '折磨者', 'AC 16 + 力量（最高+2），视为重甲，需相应训练，隐匿检定劣势。', { armor: { base: 16, ability: 'str', cap: 2, training: 'heavy' } }),
]
const models = [
  option(manikin, 'custodian', '监护者', '脱离擒抱的检定优势，载重按大一级。可用反应与5尺内愿意的目标交换位置并代受攻击。'),
  option(manikin, 'handler', '执行手', '熟练隐匿和易容工具。可内置两把灵巧或轻型近战武器，替换耗时1小时，缴械限制手动判定。', { skillId: 'skill-stealth', toolId: 'equipment-2024-disguise-kit' }),
  option(manikin, 'thespian', '歌剧人偶', '熟练表演。附赠动作连接30尺内自愿可见生物，可用反应利用对方回合剩余移动力。', { skillId: 'skill-performance' }),
]
const alignments = [
  option(scourge, 'good', '善良阵营', '避免或结束魅惑的豁免有优势，威吓检定有劣势，野性肢体造成1d6加力量的穿刺伤害。', { alignment: '善良' }),
  option(scourge, 'evil', '邪恶阵营', '敏捷豁免额外加熟练加值，避免或结束魅惑的豁免有劣势，野性肢体造成1d8加力量的穿刺伤害。', { savingThrowBonus: 'dex', alignment: '邪恶' }),
]
const lineages = [
  option(scourge, 'spider', '蛛孽种', '攀爬30尺，在水中进行属性检定和攻击检定有劣势。'),
  option(scourge, 'beast', '兽孽种', '听嗅察觉优势，令生物浴血时自身受1d4心灵伤害。'),
  option(scourge, 'stag', '鹿孽种', '步行40尺，从倒地起身多耗5尺移动力。', { speed: 40 }),
  option(scourge, 'bat', '蝠孽种', '盲视30尺，范围外依赖视觉的属性检定和攻击检定有劣势。'),
]
const legacies = [
  option(dragon, 'beauty', '绮丽', '熟练游说，抵抗魔法睡眠的豁免有优势。吐息失败者受你魅惑至其下回合结束。', { skillId: 'skill-persuasion' }),
  option(dragon, 'guardian', '守卫', '熟练察觉，抵抗恐慌的豁免有优势。吐息失败者攻击他人有劣势至其下回合结束。', { skillId: 'skill-perception' }),
  option(dragon, 'healer', '医师', '熟练医药，抵抗力竭的豁免有优势。手动为15尺内一名生物治疗吐息豁免失败者总受伤量的一半。', { skillId: 'skill-medicine' }),
  option(dragon, 'poisoner', '毒师', '熟练威吓，抵抗中毒的豁免有优势。吐息失败者中毒至其下回合结束。', { skillId: 'skill-intimidation' }),
  option(dragon, 'waterplant', '水植', '熟练运动，抵抗束缚的豁免有优势。吐息失败者倒地。', { skillId: 'skill-athletics' }),
  option(dragon, 'wildflower', '野芳', '熟练特技，抵抗魅惑的豁免有优势。至少一名吐息目标失败时，移动不引发借机攻击至你下回合结束。', { skillId: 'skill-acrobatics' }),
]
export const partnerSpeciesOptions2024 = [...plating, ...models, ...alignments, ...lineages, ...legacies]

function choice(id: string, title: string, options: readonly RuleOption[]): NonNullable<RaceRule['choices']>[number] {
  return { id, title, description: title, level: 1, step: 'timeline', kind: 'class-choice', required: true, minSelections: 1, maxSelections: 1, optionIds: options.map((item) => item.id) }
}
function grant(slug: string, recovery?: 'short-rest' | 'long-rest'): SpeciesSpellGrant {
  // 本地节日包未指定施法属性，不从职业或其他物种推断攻击和豁免。
  return { spellId: 'spell-2024-' + slug, minimumLevel: 1, alwaysPrepared: true, canCastWithSpellSlots: false, castingNote: '本物种未指定施法属性，涉及属性时请与DM确认。',
    ...(recovery ? { freeCastings: 1, recovery, waivesMaterialComponents: recovery === 'long-rest' } : { atWill: true }) }
}
function species(englishName: string, name: string, source: string, description: string, fields: Partial<RaceRule>): RaceRule {
  return { id: 'species-2024-tp-' + englishName.toLowerCase().replace(/ /g, '-'), ruleset: '5e-2024', name, englishName, summary: description.split('。')[0] + '。', description,
    sourceIds: [source], status: 'implemented', fixedAbilityBonuses: {}, subraceIds: [], recommendedClassIds: [], speed: 30, ...fields }
}
export const partnerSpecies2024: readonly RaceRule[] = [
  species('Hederan', '常春人', holiday, '类人，黑暗视觉60尺，步行30尺。土壤或枝叶形成的困难地形不额外消耗移动力，自然现象造成轻度遮蔽时可尝试躲藏。长休一次免材料、免环位施放兽之联结。', {
    sizeChoices: ['small', 'medium'], darkvision: 60, spellGrants: [grant('legacy-beast-bond', 'long-rest')],
  }),
  species('Snowborn', '雪人裔', holiday, '构装，寒冷抗性，步行30尺。可穿过更大生物但不可停留，挤过小一级空间时速度不受罚。无需饮食、呼吸或睡眠，免疫魔法睡眠，可清醒静止4小时长休。知晓颤栗之触，施法属性由DM裁定。长休一次免材料、免环位施放虚假生命。', {
    sizeChoices: ['small', 'medium'], damageResistances: ['寒冷'], spellGrants: [grant('chill-touch'), grant('false-life', 'long-rest')],
  }),
  species('Canisar', '雪狐人', holiday, '小型类人，步行30尺、掘穴10尺，黑暗视觉120尺。疾走或撤离后本回合临时加速10尺。自然、求生或隐匿选一。短休一次以动作施放神导术。', {
    size: 'small', burrowSpeed: 10, darkvision: 120, skillProficiencyChoices: { count: 1, optionIds: ['skill-nature', 'skill-survival', 'skill-stealth'] }, spellGrants: [grant('guidance', 'short-rest')],
  }),
  species('Tarandus', '驯鹿人', holiday, '中型类人，步行35尺。可用附赠动作开关20尺微光。察觉或求生选一。', {
    size: 'medium', speed: 35, skillProficiencyChoices: { count: 1, optionIds: ['skill-perception', 'skill-survival'] },
  }),
  species('Manikin', '人形', steinhardt, '构装，步行30尺，闪电抗性，免疫中毒状态。无需饮食或呼吸，洞悉检定劣势。护层取代穿戴护甲的AC，盾牌仍适用。按护层判定护甲训练及隐匿，条件效果手动处理。', {
    searchAliases: ['人偶'], sizeChoices: ['small', 'medium'], damageResistances: ['闪电'],
    choices: [choice(manikin + '-plating', '集成镀金护层', plating), choice(manikin + '-model', '服务型号', models)],
  }),
  species('Scourgeborne', '灾孽者', steinhardt, '中型怪兽，步行30尺，免疫改变形态的法术。选择与阵营相符的特性及怪物血系，中立阵营由DM裁定。', {
    size: 'medium', choices: [choice(scourge + '-alignment', '生于疯狂（按阵营选择）', alignments), choice(scourge + '-lineage', '怪物血系', lineages)],
  }),
  species('Floral Dragonborn', '花卉龙裔', floral, '类人，魔法判定时也视为植物，步行30尺。掌握通用语，另选语言需包含龙语。传承决定技能、吐息和状态豁免优势，临时效果手动结算。', {
    sizeChoices: ['small', 'medium'], requiredLanguageSelections: ['龙语'], choices: [choice(dragon + '-legacy', '花卉传承', legacies)],
  }),
]

function trait(id: string, key: string, name: string, description: string, fields: Partial<RaceFeature> = {}): RaceFeature {
  const owner = partnerSpecies2024.find((item) => item.id === id)
  if (!owner) throw new Error('未登记物种 ' + id)
  return { id: id + '-' + key, raceId: id, name, englishName: key, level: 1, kind: 'passive', summary: description, description, sourceIds: owner.sourceIds, status: 'implemented', ...fields }
}
const required = (checkpointId: string, optionId?: string) => ({ checkpointId, optionId })
const growth = pb.map((value, index) => index < 4 ? 1 : value)
export const partnerSpeciesFeatures2024: readonly RaceFeature[] = [
  ...partnerSpecies2024.map((item) => trait(item.id, 'traits', '物种特质', item.description)),
  trait('species-2024-tp-canisar', 'jaws', '尖牙利齿', '徒手命中可改为穿刺伤害。', { naturalAttack: { ability: 'str', damageDice: '1d4' } }),
  trait('species-2024-tp-tarandus', 'hooves', '蹄技', '徒手命中可改为钝击伤害。', { naturalAttack: { ability: 'str', damageDice: '1d4' } }),
  trait('species-2024-tp-tarandus', 'antlers', '角之御', '用反应使对近战攻击的AC临时+2，持续至下回合开始，手动判定。', { kind: 'reaction', resource: short }),
  trait(manikin, 'intercept', '监护者换位', '反应代替自愿目标受击，长休恢复。', { kind: 'reaction', resource: multiple, selectionRequirement: required(manikin + '-model', manikin + '-custodian') }),
  trait(manikin, 'threads', '歌剧人偶牵丝', '附赠动作建立连接，短休或长休恢复。', { kind: 'bonus-action', resource: short, selectionRequirement: required(manikin + '-model', manikin + '-thespian') }),
  ...alignments.map((option, index) => trait(scourge, 'limbs-' + index, '野性肢体', '徒手命中可改为穿刺伤害。', { naturalAttack: { ability: 'str', damageDice: index ? '1d8' : '1d6' }, selectionRequirement: required(scourge + '-alignment', option.id) })),
  ...lineages.map((option, index) => trait(scourge, 'gift-' + option.id, option.name + '血系能力', [
    '可在困难表面和天花板免检定攀爬，按累计分钟使用。',
    '以附赠动作徒手攻击触及内目标，命中后手动恢复等同所造成伤害的生命值。',
    '直线移动至少20尺后同回合近战命中，可令对手力量豁免，失败则倒地并允许你立即用附赠动作近战攻击。',
    '附赠动作获得本回合30尺飞行，结束时若无支撑会坠落。',
  ][index] + ' 5级起上限为熟练加值。', {
    level: 3, kind: index === 1 || index === 3 ? 'bonus-action' : 'resource', saveDc: index === 2 ? { ability: 'str' } : undefined,
    selectionRequirement: required(scourge + '-lineage', option.id), resource: { maxByLevel: growth, recovery: index === 3 ? 'short-rest' : 'long-rest', unit: index ? '次' : '分钟' },
  })),
  trait(dragon, 'breath', '花卉吐息', '攻击动作替换一次攻击，15尺锥内体质豁免，失败受魔法挥砍并触发传承效果，成功只受半伤。', {
    kind: 'action', saveDc: { ability: 'cha' }, resource: multiple, selectionRequirement: required(dragon + '-legacy'),
    damageByLevel: [{ level: 1, dice: '1d8' }, { level: 5, dice: '2d8' }, { level: 11, dice: '3d8' }, { level: 17, dice: '4d8' }],
  }),
  trait(dragon, 'blossom', '龙之绽放', '附赠动作激活1分钟，回合开始时手动恢复1d4生命。攻击者须通过魅力豁免，否则需改选目标。', {
    level: 5, kind: 'bonus-action', saveDc: { ability: 'cha' }, resource: once, selectionRequirement: required(dragon + '-legacy'),
  }),
]
