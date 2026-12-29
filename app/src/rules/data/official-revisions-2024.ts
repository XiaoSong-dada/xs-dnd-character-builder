import { spells2024 } from '@/rules/data/spells-2024'
import { clericSubclasses2024 } from '@/rules/data/cleric-2024'
import type { ClassResource, RuleOption, SubclassFeature, SubclassRule } from '@/types/rules'

// 只共享相同的资源上限和构造逻辑。条目、分支与法表均按正式书登记，不改写旧 UA。
const once: ClassResource = { maxByLevel: [1], recovery: 'long-rest' }
const short: ClassResource = { maxByLevel: [1], recovery: 'short-rest' }
function uses(ability: 'int' | 'wis' | 'cha' | 'dex'): ClassResource {
  return { maxFromAbility: { ability, minimum: 1 }, recovery: 'long-rest' }
}

type Feature = Pick<SubclassFeature, 'name' | 'englishName' | 'level' | 'description'> &
  Partial<Omit<SubclassFeature, 'id' | 'sourceIds' | 'subclassId'>>
function trait(level: number, name: string, englishName: string, description: string, fields: Partial<Feature> = {}): Feature {
  return { level, name, englishName, description, ...fields }
}
function pick(optionIds: readonly string[], count = 1): Partial<Feature> {
  return { kind: 'choice', requiresChoice: true, minSelections: count, maxSelections: count, optionIds }
}
function skills(...slugs: string[]): Partial<Feature> {
  return { ...pick(slugs.map(slug => 'skill-' + slug)), grantsChosenSkillProficiency: true }
}
function fromBook(book: string, title: string) {
  return (parent: string, slug: string, name: string, englishName: string, summary: string, features: readonly Feature[],
    prepared: Readonly<Record<number, string>> = {}, spellcasting?: SubclassRule['spellcasting']): SubclassRule => {
    const id = 'subclass-2024-' + book + '-' + parent + '-' + slug
    const sourceIds = ['source-2024-' + book]
    return {
      id, sourceIds, classId: 'class-2024-' + parent, ruleset: '5e-2024', selectionLevel: 3,
      name, englishName, summary: '《' + title + '》' + summary, status: 'selectable', availability: 'player',
      features: features.map((feature): SubclassFeature => ({
        id: id + '-' + feature.englishName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        subclassId: id, sourceIds, kind: 'passive', status: 'selectable', summary: feature.description, ...feature,
      })),
      alwaysPreparedSpellIdsByLevel: Object.fromEntries(Object.entries(prepared)
        .map(([level, list]) => [level, list.split(' ').map(key => 'spell-2024-' + key)])),
      spellcasting,
    }
  }
}

function choices(book: string, prefix: string, rows: readonly (readonly [string, string, string, string?])[]): RuleOption[] {
  return rows.map(([slug, name, description, spell]) => ({
    id: book + '-2024-' + prefix + '-' + slug, sourceIds: ['source-2024-' + book], name, description, status: 'selectable',
    ...(spell ? { grantedSpells: [{ spellId: 'spell-2024-' + spell, ability: 'int' as const, alwaysPrepared: true }] } : {}),
  }))
}
const ids = (options: readonly RuleOption[]) => options.map(option => option.id)
const gods = choices('fr-hf', 'scion', [
  ['bane', '班恩', '心灵抗性与次级幻象。', 'minor-illusion'],
  ['bhaal', '巴尔', '毒素抗性与剑刃防护。', 'blade-ward'],
  ['myrkul', '米尔寇', '暗蚀抗性与颤栗之触。', 'chill-touch'],
])
const tools = choices('fr-hf', 'knowledge', [
  ['alchemist', '炼金工具', '获得炼金工具熟练。'],
  ['brewer', '酿酒工具', '获得酿酒工具熟练。'],
  ['calligrapher', '书法工具', '获得书法工具熟练。'],
  ['carpenter', '木匠工具', '获得木匠工具熟练。'],
  ['cartographer', '制图工具', '获得制图工具熟练。'],
  ['cobbler', '鞋匠工具', '获得鞋匠工具熟练。'],
  ['cook', '厨师工具', '获得厨师工具熟练。'],
  ['glassblower', '玻璃匠工具', '获得玻璃匠工具熟练。'],
  ['jeweler', '珠宝匠工具', '获得珠宝匠工具熟练。'],
  ['leatherworker', '皮匠工具', '获得皮匠工具熟练。'],
  ['mason', '石匠工具', '获得石匠工具熟练。'],
  ['painter', '画家工具', '获得画家工具熟练。'],
  ['potter', '陶匠工具', '获得陶匠工具熟练。'],
  ['smith', '铁匠工具', '获得铁匠工具熟练。'],
  ['tinker', '修补工具', '获得修补工具熟练。'],
  ['weaver', '织布工具', '获得织布工具熟练。'],
  ['woodcarver', '木雕工具', '获得木雕工具熟练。'],
])
const fr = fromBook('fr-hf', '费伦英雄')
const horror = fromBook('rthw', '魔障深藏')


/** §6446—6455 */
const faerun: readonly SubclassRule[] = [
  fr('bard', 'moon', '皓月学院', 'College of the Moon', '用月光和诗人激励为盟友疗伤与转移。', [
    trait(3, '明月激励', 'Moon Inspiration', '给予激励时可隐形并传送至 30 尺内。每回合一次，法术治疗可耗激励骰增加等量治疗并使目标暂时加速 10 尺。'),
    trait(3, '原初学识', 'Primal Lore', '习得德鲁伊语及一项技能。', skills('animal-handling', 'insight', 'medicine', 'nature', 'perception', 'survival')),
    trait(3, '原初学识·戏法', 'Druid Cantrip', '选择一道德鲁伊戏法，升级可替换。', { ...pick([]), candidateKind: 'spell-pool', spellPool: { level: 0, classIds: ['class-2024-druid'] }, spellGrant: { alwaysPrepared: true } }),
    trait(6, '月光祝福', 'Blessing of the Moonlights', '长休一次强化月华之光，敌人豁免失败可让 60 尺内可见生物恢复 2d4 生命，施法仍需法术位。', { resource: once }),
    trait(14, '暮色辉光', 'Eventide Splendor', '激励对象也可隐形并反应传送，月辉治疗可改掷 d6 免耗激励骰。'),
  ], { 6: 'moonbeam' }),
  fr('fighter', 'banneret', '旗将', 'Banneret', '以回气、动作如潮和不屈支援同伴。', [
    trait(3, '骑士礼节', 'Knightly Envoy', '选一技能、一门语言。可用魅力仪式施展通晓语言，长休后可换成近期接触的语言。', { ...skills('insight', 'intimidation', 'performance', 'persuasion'), languageChoices: 1 }),
    trait(3, '群体恢复', 'Group Recovery', '回气时让 30 尺内至多魅力调整值名盟友（至少一名）各恢复 1d4 加战士等级，短休恢复。', { resource: short }),
    trait(7, '团体战术', 'Team Tactics', '群体恢复目标到你的下回合开始前进行 D20 检定有优势。'),
    trait(10, '集结如潮', 'Rallying Surge', '动作如潮时可指挥 30 尺内盟友用反应移动或攻击，人数按魅力调整值，至少一名。'),
    trait(15, '同筑坚城', 'Shared Resilience', '反应消耗不屈，使 60 尺内可见盟友重掷失败的豁免并加战士等级。', { kind: 'reaction' }),
    trait(18, '振军将帅', 'Inspiring Commander', '支援范围提高到 60 尺，免疫魅惑和恐慌。'),
  ]),
  fr('paladin', 'noble-genies', '巨灵贵族之誓', 'Oath of the Noble Genies', '以元素斩和可变抗性保护队伍。', [
    trait(3, '元素斩', 'Elemental Smite', '至圣斩后可耗引导神力，选择束缚、传送、火焰或击退效果。'),
    trait(3, '巨灵法术', 'Genie Spells', '随圣武士等级始终准备巨灵法术。'),
    trait(3, '巨灵流光', 'Genie Splendor', '选一技能。未着甲时可取 10 加敏捷和魅力调整值作为 AC，允许盾牌。', skills('acrobatics', 'intimidation', 'performance', 'persuasion')),
    trait(7, '元素守御灵光', 'Aura of Elemental Shielding', '灵光赋予强酸、寒冷、火焰、闪电或雷鸣抗性，回合开始可换。'),
    trait(15, '元素叱喝', 'Elemental Rebuke', '反应使命中伤害减半，攻击者受 2d10 加魅力的元素伤害，敏捷豁免成功减半。', { kind: 'reaction', resource: uses('cha') }),
    trait(20, '巨灵贵胄', 'Noble Scion', '附赠动作启动 10 分钟飞行和反应改判，五环位可重置。', { kind: 'bonus-action', resource: once }),
  ], { 3: 'elementalism chromatic-orb thunderous-smite', 5: 'mirror-image phantasmal-force', 9: 'fly gaseous-form', 13: 'conjure-minor-elementals summon-elemental', 17: 'banishing-smite contact-other-plane' }),
  fr('cleric', 'knowledge', '知识领域', 'Knowledge Domain', '擅长知识技能及预言。', [
    trait(3, '知识祝福·工具', 'Blessing of Knowledge Tools', '任选一种工匠工具熟练。', pick(ids(tools))),
    trait(3, '知识祝福·专精', 'Blessing of Knowledge Skills', '选两项技能获得熟练与专精。', { ...pick(['skill-arcana', 'skill-history', 'skill-nature', 'skill-religion'], 2), grantsChosenSkillProficiency: true, grantsExpertiseInChosenSkills: true }),
    trait(3, '知识领域法术', 'Knowledge Domain Spells', '按牧师等级始终准备知识领域法术。'),
    trait(3, '思维魔法', 'Mind Magic', '耗一次引导神力，免环位和材料施展准备好的领域预言法术。'),
    trait(6, '无拘心智', 'Unfettered Mind', '60 尺心灵感应，获得智力豁免熟练，已有时改选缺少的豁免。', { savingThrowProficiency: 'int' }),
    trait(17, '神圣预知', 'Divine Foreknowledge', '附赠动作获得一小时 D20 检定优势，可耗六环以上法术位重置。', { resource: once }),
  ], { 3: 'mind-spike command comprehend-languages detect-magic identify detect-thoughts', 5: 'dispel-magic nondetection tongues', 7: 'arcane-eye banishment confusion', 9: 'legend-lore scrying synaptic-static' }),
  fr('rogue', 'scion-of-the-three', '三神门徒', 'Scion of the Three', '选定神祇并追击浴血目标。', [
    trait(3, '嗜血', 'Bloodthirst', '30 尺内敌人受伤后浴血，反应传送至其身边近战攻击。17 级起短休恢复一次。', { kind: 'reaction', resource: { ...uses('int'), shortRestFromLevel: 17, shortRestRecovery: 1 } }),
    trait(3, '敬怖之忠', 'Dread Allegiance', '选神祇获得抗性与智力戏法，长休可改。', pick(ids(gods))),
    trait(9, '袭杀恐惧', 'Strike Fear', '诡诈打击耗 1d6，感知豁免失败使敌恐慌，对其攻击有优势。'),
    trait(13, '恶毒灵光', 'Aura of Malevolence', '嗜血传送的起点或终点 10 尺内指定生物受等同智力调整值的神祇属性伤害，无视抗性。'),
    trait(17, '恐怖化身', 'Dread Incarnate', '偷袭伤害骰 1 或 2 可改为 3，短休回复一次嗜血。'),
  ]),
  fr('ranger', 'winter-walker', '凛冬行者', 'Winter Walker', '在严寒中追猎和反击。', [
    trait(3, '冻原探索者', 'Frigid Explorer', '寒冷抗性，忽略目标寒冷抗性。每个目标每回合一次武器命中追加 1d4 寒冷，11 级升至 1d6。'),
    trait(3, '冬猎霜寒', 'Hunter Rime', '猎人印记给予 1d10 加游侠等级的临时生命，目标不能撤离。'),
    trait(3, '凛冬行者法术', 'Winter Walker Spells', '按游侠等级始终准备凛冬法术。'),
    trait(7, '凝冻之魂', 'Fortifying Soul', '使至多感知调整值名可见生物（至少一名）各恢复 1d10 加游侠等级，一小时内抗恐慌豁免有优势。', { resource: once }),
    trait(11, '寒心复仇', 'Chilling Retribution', '被命中时反应令攻击者感知豁免，失败震慑且速度为零。', { kind: 'reaction', resource: uses('wis') }),
    trait(15, '冰结恶灵', 'Frozen Haunt', '随猎人印记启动，免疫寒冷、擒抱、倒地、束缚，获得 15 尺寒冷光环。法术位重置门槛与 DM 确认。', { resource: once }),
  ], { 3: 'ice-knife', 5: 'hold-person', 9: 'remove-curse', 13: 'ice-storm', 17: 'cone-of-cold' }),
  fr('sorcerer', 'spellfire', '咒火术法', 'Spellfire Sorcery', '运用术法点强化咒火。', [
    trait(3, '咒火迸发', 'Spellfire Burst', '自己回合用魔法动作或附赠动作消耗术法点时，至多一次给予临时生命或释放光耀。'),
    trait(3, '咒火法术', 'Spellfire Spells', '按术士等级始终准备咒火法术。'),
    trait(6, '汲纳法术', 'Absorb Spells', '常备法术反制，目标豁免失败重获 1d4 术法点。'),
    trait(14, '砥砺咒火', 'Honed Spellfire', '临时生命加术士等级，光耀伤害升至 1d8。'),
    trait(18, '咒火冠冕', 'Crown of Spellfire', '随先天术法启动，获得飞行、生命骰减伤和魔法闪避，可消耗 5 术法点重置。', { resource: once }),
  ], { 3: 'cure-wounds guiding-bolt lesser-restoration scorching-ray', 5: 'aura-of-vitality dispel-magic', 6: 'counterspell', 7: 'fire-shield wall-of-fire', 9: 'greater-restoration flame-strike' }),
  fr('wizard', 'bladesinger', '剑咏者', 'Bladesinger', '在不穿甲持盾时发动剑歌。', [
    trait(3, '剑歌', 'Bladesong', '无甲无盾时附赠动作开始剑歌，持续一分钟。智力强化防御、武器和专注，移速 +10 尺，奥术回想恢复一次。', { kind: 'bonus-action', resource: uses('int') }),
    trait(3, '战歌训练', 'Training in War and Song', '熟练非双手且非重型近战军用武器，熟练近战武器可作法器。选一技能。', skills('acrobatics', 'athletics', 'performance', 'persuasion')),
    trait(6, '额外攻击', 'Extra Attack', '攻击动作可攻击两次，一次可换为动作法师戏法。'),
    trait(10, '守御之歌', 'Song of Defense', '剑歌期间可用反应耗位，减伤为环阶的五倍。', { kind: 'reaction' }),
    trait(14, '胜利之歌', 'Song of Victory', '施展动作法术后可用附赠动作攻击一次。', { kind: 'bonus-action' }),
  ]),
]

/** §6882—6889 */
const modifications = choices('rthw', 'companion', [
  ['arcana', '魔导', '借伴兵位置施法，强化塑能与死灵伤害。'], ['ferocity', '凶残', '横扫伤害骰升至 d6。'],
  ['bloated', '肿胀', '变为大型，击退目标并强化自爆。'], ['gaunt', '枯瘦', '加速、攀爬并恐吓附近敌人。'], ['moist', '湿滑', '游泳与挤过缝隙，受击可反伤。'],
])
const ravenloft: readonly SubclassRule[] = [
  horror('bard', 'spirits', '精魂学院', 'College of Spirits', '透过牌具与精魂沟通。', [
    trait(3, '通灵师', 'Channeler', '习得 60 尺神导术并熟练纸牌。纸牌等通灵物件可作法器。'),
    trait(3, '彼岸之魂', 'Spirits from Beyond', '给予诗人激励时投骰，手动按精魂表处理额外效果。'),
    trait(6, '超能通灵', 'Empowered Channeling', '每回合一次，耗位诗人法术可给治疗或伤害加 1d6。灵体卫士每长休可免费一次。', { grantedSpells: [{ spellId: 'spell-2024-spirit-guardians', freeCastings: 1, recovery: 'long-rest' }] }),
    trait(6, '灵体显现', 'Spiritual Manifestation', '可调整灵体卫士，使范围内盟友和自己获得半掩护。', { resource: short }),
    trait(14, '非凡联结', 'Mystical Connection', '精魂表投两次选一，同点时可任意选。'),
  ], { 3: 'guidance', 6: 'spirit-guardians' }),
  horror('efa-artificer', 'reanimator', '苏生师', 'Reanimator', '用奇械技艺复苏和改造伴兵，须启用奇械锻炉。', [
    trait(3, '苏生师法术', 'Reanimator Spells', '按奇械师等级始终准备苏生师法术。'),
    trait(3, '苏生师技艺', 'Reanimator Skill Set', '熟练炼金工具，已有则换其他工匠工具。维生术可改为回复职业等级生命并造成范围闪电伤害。', { resource: { maxFromAbility: { ability: 'int', minimum: 0 }, recovery: 'long-rest' } }),
    trait(3, '苏生伴兵', 'Reanimated Companion', '用工匠工具创造一名伴兵，长休或耗位可重置。伴兵的行动和生命手动记录。', { resource: once }),
    trait(5, '怪异改造', 'Strange Modifications', '创造伴兵时选一项改造。', { ...pick(ids(modifications.slice(0, 2))), uniqueGroup: 'rthw-modifications' }),
    trait(9, '强化苏生', 'Improved Reanimation', '伴兵自爆升为 4d4，暗蚀伤害无视抗性。'),
    trait(9, '骇惧改造', 'Macabre Modifications', '增加第二项改造，加入三种新选项。', { ...pick(ids(modifications)), uniqueGroup: 'rthw-modifications' }),
    trait(15, '精纯苏生', 'Refined Reanimation', '增加第三项改造，反应牺牲伴兵可恢复其当前生命值。每长休用工具免费施展死者复活一次。', { ...pick(ids(modifications)), uniqueGroup: 'rthw-modifications', grantedSpells: [{ spellId: 'spell-2024-raise-dead', freeCastings: 1, recovery: 'long-rest' }] }),
  ], { 3: 'spare-the-dying false-life witch-bolt', 5: 'blindness-deafness enhance-ability', 9: 'animate-dead lightning-bolt', 13: 'blight death-ward', 17: 'antilife-shell raise-dead' }),
  horror('sorcerer', 'shadow', '幽影术法', 'Shadow Sorcery', '操纵幽暗并召唤阴影野兽。', [
    trait(3, '幽影法术', 'Shadow Spells', '按术士等级始终准备幽影法术。'),
    trait(3, '幽影之威', 'Power of Shadow', '获得 120 尺黑暗视觉。濒死时成功豁免可恢复魅力调整值加术士等级的生命，成功后长休恢复。', { resource: once }),
    trait(6, '凶兆之兽', 'Beasts of Ill Omen', '附赠动作消耗 3 术法点施展野兽召唤术，令近旁敌人对你的法术豁免有劣势。'),
    trait(14, '幽影漫步', 'Shadow Walk', '附赠动作在微光与黑暗之间传送至多 120 尺。', { kind: 'bonus-action' }),
    trait(18, '幽冥形态', 'Umbral Form', '随先天术法化为虚体，对力场和光耀以外伤害有抗性。可耗 6 术法点重置。', { resource: once }),
  ], { 3: 'bane inflict-wounds darkness pass-without-trace', 5: 'hunger-of-hadar nondetection', 7: 'greater-invisibility phantasmal-killer', 9: 'contagion creation' }),
  horror('ranger', 'hollow-warden', '幽邃戍卫', 'Hollow Warden', '借宿敌次数化身荒野恐惧。', [
    trait(3, '幽邃戍卫魔法', 'Hollow Warden Magic', '按游侠等级始终准备戍卫法术。'),
    trait(3, '荒野之怒', 'Wrath of the Wild', '附赠动作消耗一次宿敌，变身一分钟，AC +1，11 级升为 +2。可反击并恐吓敌人。'),
    trait(7, '渴血予力', 'Hungering Might', '体质豁免加感知调整值（至少 1）。变身时每回合一次浴血命中恢复 1d10 加感知调整值。'),
    trait(11, '枯朽残虐', 'Rot and Violence', '变身后武器命中可追加削弱或缓速精通。'),
    trait(15, '亘古凶威', 'Ancient Might', '免疫力竭，命中恐慌目标追加感知调整值。变身濒死时可回复两倍游侠等级生命，四环以上法术位可重置。', { resource: once }),
  ], { 3: 'wrathful-smite', 5: 'alter-self', 9: 'phantom-steed', 13: 'dominate-beast', 17: 'steel-wind-strike' }),
  horror('rogue', 'phantom', '鬼魅', 'Phantom', '以偷袭唤起亡者残响。', [
    trait(3, '墓冢哀嚎', 'Wails from the Grave', '自己回合造成偷袭后，可对首个目标周围的第二个目标造成暗蚀伤害。', { resource: uses('dex') }),
    trait(3, '亡者余声', 'Whispers of the Dead', '休息后可临时借用一项未熟练的技能或工具。更换时移除旧项，当前选择手动记录。'),
    trait(9, '逝者遗物', 'Tokens of the Departed', '持有灵魂饰品上限按 9、13、17 级为 2、3、4，长休补到两件，手动登记。'),
    trait(9, '死亡之声', 'Voice of Death', '短休一次免费施展死者交谈，可选饰品为目标。', { grantedSpells: [{ spellId: 'spell-2024-speak-with-dead', ability: 'dex', freeCastings: 1, recovery: 'short-rest' }] }),
    trait(13, '幽灵漫步', 'Ghost Walk', '附赠动作化作幽魂十分钟，10 尺悬浮飞行，可毁一饰品重置。', { resource: once }),
    trait(17, '死亡之友', 'Death Friend', '哀嚎同时伤害两个目标，无饰品时投先攻获得一件。'),
  ]),
  horror('cleric', 'grave', '坟墓领域', 'Grave Domain', '保护浴血者，引导生死之力。', [
    trait(3, '坟墓领域法术', 'Grave Domain Spells', '按牧师等级始终准备领域法术。'),
    trait(3, '生死轮回', 'Circle of Mortality', '为生命值为零的生物施法治疗时治疗骰取最大值。'),
    trait(3, '往墓之途', 'Path to the Grave', '附赠动作消耗引导神力诅咒目标，命中时可提前结束以追加暗蚀或光耀伤害。'),
    trait(6, '死门哨卫', 'Sentinel at Death Door', '反应减半自己或 60 尺内浴血目标受到的攻击伤害，并取消重击触发。', { resource: uses('wis') }),
    trait(17, '司命神使', 'Divine Reaper', '引导神力强化符合条件的死灵或领域法术。死亡触发的治疗可耗六环以上法术位重置。', { resource: short }),
  ], { 3: 'spare-the-dying detect-evil-and-good false-life gentle-repose ray-of-enfeeblement', 5: 'revivify vampiric-touch', 7: 'blight death-ward', 9: 'dispel-evil-and-good raise-dead' }),
  horror('warlock', 'undead', '死灵宗主', 'Undead Patron', '以战栗形态恐吓敌人并抵御死亡。', [
    trait(3, '死灵法术', 'Undead Spells', '按魔契师等级始终准备死灵法术。'),
    trait(3, '战栗形态', 'Form of Dread', '附赠动作变身一分钟，获得临时生命、免疫恐慌，命中可使目标恐慌。', { resource: uses('cha') }),
    trait(6, '坟冢之触', 'Grave Touched', '强化暗蚀魔法，免除饮食、呼吸和睡眠需求。'),
    trait(10, '死疽躯壳', 'Necrotic Husk', '获得暗蚀抗性，濒死反击后可恢复两倍职业等级生命并增加一级力竭。', { resource: short }),
    trait(14, '超凡战栗', 'Superior Dread', '形态内悬浮飞行且具物理三抗，特定咒法和死灵法术可免成分，有价或消耗材料除外。'),
  ], { 3: 'bane ray-of-sickness blindness-deafness phantasmal-force', 5: 'speak-with-dead summon-undead', 7: 'greater-invisibility phantasmal-killer', 9: 'antilife-shell cloudkill' }),
]


/** §658—666。领域只复用核心牧师的法术表，不授予牧师特性。 */
const arcane = fromBook('au', '启封奥秘')
const companions = choices('au', 'vestige', [
  ['celestial', '天族', '伙伴造成光耀伤害。'], ['fiend', '邪魔', '伙伴造成火焰伤害。'], ['undead', '亡灵', '伙伴造成暗蚀伤害。'],
])
const domains: RuleOption[] = clericSubclasses2024.map(domain => ({
  id: 'au-2024-vestige-' + domain.id.slice('subclass-2024-cleric-'.length), name: domain.name,
  sourceIds: ['source-2024-au'], status: 'selectable', description: '按魔契师等级准备' + domain.name + '的法术。',
  alwaysPreparedSpellIdsByLevel: domain.alwaysPreparedSpellIdsByLevel,
}))
const shots = choices('au', 'shot', [
  ['banish', '放逐弹', '心灵伤害，魅力豁免失败暂时放逐。'], ['beguile', '欺诈弹', '心灵伤害，感知豁免失败魅惑。'],
  ['burst', '爆裂弹', '目标周围 10 尺力场伤害。'], ['enfeeble', '虚弱弹', '暗蚀伤害，体质豁免失败中毒。'],
  ['grasp', '缠绕弹', '挥砍伤害，力量豁免失败束缚。'], ['pierce', '穿梭弹', '30 尺直线穿刺，无视掩护。'],
  ['seek', '追踪弹', '追踪近期见过的目标并造成力场伤害。'], ['shadow', '遮影弹', '心灵伤害，感知豁免失败目盲。'],
])
const lore = choices('au', 'lore', [
  ['druidcraft', '德鲁伊伎俩', '以智力施法。', 'druidcraft'], ['prestidigitation', '魔法伎俩', '以智力施法。', 'prestidigitation'],
])
function wizardSpells(level: number, count: number): Partial<Feature> {
  return { ...pick([], count), candidateKind: 'spell-pool', spellPool: { level, classIds: ['class-2024-wizard'] }, spellGrant: { alwaysPrepared: true } }
}
function savant(school: string, english: string): Feature {
  return trait(3, school + '学者', english + ' Savant', '免费抄录两道不高于二环的本学派法术，之后每解锁新环阶可再抄录一道可施展的本学派法术。在法术书手动记录。')
}
const arcana: readonly SubclassRule[] = [
  arcane('fighter', 'arcane-archer', '魔射手', 'Arcane Archer', '为使用弹药的远程攻击附加魔法效果。', [
    trait(3, '魔射学识', 'Arcane Archer Lore', '选择智力戏法，获得奥秘与自然熟练。重复技能改从战士列表选择。', pick(ids(lore))),
    trait(3, '奥术射击', 'Arcane Shot', '每回合一次，DC 为 8 加智力调整值与熟练加值。初始 d6，10、15、18 级升为 d8、d10、d12。', { ...pick(ids(shots), 2), uniqueGroup: 'au-shots', resource: { ...uses('int'), recovery: 'short-rest' } }),
    trait(7, '曲线射击', 'Curving Shot', '失手后可改射原目标附近另一名射程内目标。'),
    trait(7, '注魔弹', 'Magical Ammunition', '可在战斗外用弹药产生独特魔法效果，按场景手动处理。'),
    trait(10, '有箭无患', 'Ever Ready Shot', '掷先攻时可恢复一次奥术射击。'),
    trait(15, '不屈传送', 'Indomitable Teleport', '使用不屈豁免成功时可传送 60 尺。'),
    trait(18, '宗师射术', 'Masterful Shots', '可见敌人攻击失手后以反应远离半速并远程反击。'),
    ...[7, 10, 15, 18].map(level => trait(level, '新增奥术射击', 'Arcane Shot ' + level, '增加一种射击选项，可更换原有选项。', { ...pick(ids(shots)), uniqueGroup: 'au-shots' })),
  ]),
  arcane('monk', 'mystic-arts', '秘术武者', 'Warrior of the Mystic Arts', '用感知施展术士法术。', [
    trait(3, '施法', 'Spellcasting', '从术士法表选择戏法和准备法术，施法属性为感知。'),
    trait(6, '秘法战斗风格', 'Mystic Fighting Style', '攻击动作中的一次徒手打击可换为动作术士戏法。'),
    trait(6, '秘法武功', 'Mystic Focus', '手动转换法术位与功力，创造一至四环位分别耗 2、3、5、6 点，须达到对应环阶。'),
    trait(11, '凝神击', 'Focused Strike', '震慑拳目标至你的下一回合开始前对你的法术豁免有劣势。'),
    trait(17, '精通秘法战斗风格', 'Improved Mystic Fighting Style', '疾风连击中可将两次打击改为一、二环动作术士法术。'),
  ], {}, {
    ruleset: '5e-2024',
    mode: 'prepared',
    ability: 'wis',
    startsAtLevel: 3,
    preparedCountByLevel: [0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13],
    cantripsKnownByLevel: [0, 0, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    maxSpellLevelByClassLevel: [0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4],
    slotsByClassLevel: [[], [], [2], [3], [3], [3], [4, 2], [4, 2], [4, 2], [4, 3], [4, 3], [4, 3], [4, 3, 2], [4, 3, 2], [4, 3, 2], [4, 3, 3], [4, 3, 3], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 1]],
    classSpellIds: spells2024.filter((spell) => spell.classIds.includes('class-2024-sorcerer')).map((spell) => spell.id),
  }),
  arcane('cleric', 'arcana', '奥秘领域', 'Arcana Domain', '通过引导神力调整魔法。', [
    trait(3, '奥秘领域法术', 'Arcana Domain Spells', '按牧师等级始终准备领域法术。'),
    trait(3, '调整魔法', 'Modify Magic', '消耗一次引导神力，给予目标临时生命或削弱豁免。'),
    trait(3, '奥秘学者', 'Student of Arcana', '获得奥秘或牧师可选技能之一。', skills('arcana', 'history', 'insight', 'medicine', 'persuasion', 'religion')),
    trait(3, '奥秘学者·戏法', 'Wizard Cantrips', '学两道法师戏法，升级可替换一道。', wizardSpells(0, 2)),
    trait(6, '驱法复原', 'Dispelling Recovery', '耗位治疗或解除状态时可附加解除魔法。消耗引导神力也可重置。', { resource: short }),
    ...[6, 7, 8, 9].map(level => trait(17, '奥术精通·' + level + '环', 'Arcane Mastery ' + level, '选择一道法师法术始终准备，升级可换同环法术。', wizardSpells(level, 1))),
  ], { 3: 'detect-magic magic-missile magic-weapon nystul-s-magic-aura', 5: 'counterspell dispel-magic', 7: 'arcane-eye leomund-s-secret-chest', 9: 'bigby-s-hand teleportation-circle' }),
  arcane('warlock', 'vestige', '契灵宗主', 'Vestige Patron', '选择一名契灵伙伴及其神力领域。', [
    trait(3, '契灵伙伴', 'Vestige Companion', '选择伙伴类型，附赠动作可指挥它行动。神圣之力每日一次，6 级起短休或秘法回流也可重置。', { ...pick(ids(companions)), resource: { ...once, shortRestFromLevel: 6 } }),
    trait(3, '契灵法术', 'Vestige Spells', '选一个牧师领域，其法术按魔契师等级始终准备。', pick(ids(domains))),
    trait(6, '契灵神威', 'Vestige Power', '在伙伴 30 尺内可共享其抗性。'),
    trait(10, '契灵复苏', 'Vestige Recovery', '反应耗一次契约位，令濒死伙伴回满并传送 30 尺。', { resource: once }),
    trait(14, '拟态生命', 'Semblance of Life', '90 尺内伙伴可变为对应灵魄一小时，临时生命耗尽提前结束。', { resource: once }),
  ]),
  arcane('wizard', 'conjurer', '咒法师', 'Conjurer', '传送并强化召唤生物。', [
    savant('咒法', 'Conjuration'),
    trait(3, '王车易位', 'Benign Transposition', '附赠动作传送 30 尺或与自愿的中型及更小生物换位。', { resource: uses('int') }),
    trait(6, '远距易位', 'Distant Transposition', '距离升至 60 尺，可耗三环以上法术位恢复一次。'),
    trait(6, '强韧召唤', 'Durable Summons', '耗位咒法召唤或创造的生物获得两倍法师等级临时生命，在此期间获得部分抗性。'),
    trait(10, '潜神咒唤', 'Focused Conjuration', '伤害不会打断咒法专注。'),
    trait(14, '裂分召唤', 'Splintered Summons', '特定召唤法术可召两名灵魄，可耗五环以上法术位重置。', { resource: once }),
  ]),
  arcane('wizard', 'enchanter', '惑控师', 'Enchanter', '干扰心智与记忆。', [
    savant('惑控', 'Enchantment'),
    trait(3, '惑心善言', 'Enchanting Conversationalist', '选一技能熟练，相关检定另加智力调整值，至少 +1。', skills('deception', 'intimidation', 'persuasion')),
    trait(3, '催眠仪态', 'Hypnotic Presence', '魔法动作魅惑 10 尺内生物，感知豁免。', { resource: uses('int') }),
    trait(6, '分裂惑控', 'Split Enchantment', '耗位施展可升环增目标的惑控法术时有效环阶 +1。', { resource: { maxFromAbility: { ability: 'int', minimum: 0 }, recovery: 'long-rest' } }),
    trait(10, '本能魅惑', 'Instinctive Charm', '反应尝试令命中的攻击转移，耗位施展惑控法术可重置。', { resource: once }),
    trait(14, '改写记忆', 'Alter Memories', '用法术位魅惑目标后可以隐瞒魅惑并尝试修改记忆。'),
  ]),
  arcane('wizard', 'necromancer', '死灵师', 'Necromancer', '借法术书强化亡灵。', [
    savant('死灵', 'Necromancy'),
    trait(3, '死灵魔典', 'Necromancy Spellbook', '暗蚀抗性，法术书加入寻获魔宠，符合条件时可治疗亡灵。'),
    trait(6, '坟冢之力', 'Grave Power', '持书时奥术回想可降低一级力竭，法师法术及特性的暗蚀伤害无视抗性。'),
    trait(6, '亡灵仆役', 'Undead Thralls', '常备活化死尸，每长休一次免费施展，持书强化亡灵生命与伤害。', { resource: once }),
    trait(10, '收割亡灵', 'Harvest Undead', '可用反应牺牲受控亡灵恢复法师等级的生命。'),
    trait(14, '死之尊主', 'Death Master', '持书可给附近自造亡灵临时生命或触发死亡爆裂，非受控者需反应及五环以上法术位。'),
  ], { 6: 'animate-dead' }),
  arcane('wizard', 'transmuter', '变化师', 'Transmuter', '制作变化师之石并强化形态。', [
    savant('变化', 'Transmutation'),
    trait(3, '变化师之石', 'Transmuter Stone', '制石时选黑暗视觉、抗性或速度，耗位施展变化法术可换，手动记持有者与效果。'),
    trait(3, '妙法化形', 'Wondrous Alteration', '始终准备变身术并强化各形态，长休一次免费施展。', { resource: once }),
    trait(6, '强力变化', 'Empowered Transmutation', '耗位施展不含攻击与豁免的变化法术时可升一环。', { resource: uses('int') }),
    trait(10, '强效之石', 'Potent Stone', '制石可选两项，抗性可重复但类型须不同，另可选强化体格或震颤感知。'),
    trait(10, '变形生物', 'Shape Shifter', '常备变形术，长休一次免费施展。每长休一次可强化自我变形。', { resource: once }),
    trait(14, '变化宗师', 'Master Transmutation', '耗石施展高级变化或复原，可消耗七环以上法术位保留石头。'),
  ], { 3: 'alter-self', 10: 'polymorph' }),
]

export const officialRevisionOptions2024 = [...gods, ...tools, ...modifications, ...domains, ...companions, ...shots, ...lore]
export const officialRevisionSubclasses2024 = [...faerun, ...ravenloft, ...arcana]
