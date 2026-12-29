import type { ChoiceCheckpoint, ClassResource, RaceFeature, RaceRule, RuleOption } from '@/types/rules'
import type { CharacterDraft } from '@/types/character'

// §5378，属性由族裔提供 +2/+1，登记在 2014，独立于旧玩家包。传统搭配仅是建议。
const sourceIds = ['tp-grim-hollow-guide-index']
const prefix = 'race-2014-tp-ghpg-'
const pb = Array.from({ length: 20 }, (_, i) => 2 + Math.floor(i / 4))
const resources: Record<string, ClassResource> = {
  pb: { maxByLevel: pb, recovery: 'long-rest' },
  twice: { maxByLevel: pb.map(n => n * 2), recovery: 'long-rest' },
  long: { maxByLevel: Array(20).fill(1), recovery: 'long-rest' },
  short: { maxByLevel: Array(20).fill(1), recovery: 'short-rest' },
}
type Trait = readonly [slug: string, base: string, upgrade: string, effect: string, extra: string, firstPool?: string, secondPool?: string]
const combat: readonly Trait[] = [
  ['awaken', '觉醒心智', '二次觉醒', '自动抵御魔法造成的失能、震慑与昏迷，生命归零除外。', '智感魅豁免有优势。'],
  ['critical', '绝妙重击', '极限重击', '近战重击追加一枚武器伤害骰。', '可令武器基础骰及额外骰取最大值。', '', 'pb'],
  ['control', '战场掌控', '战场统治', '进入你触及范围的生物引发借机攻击。', '可令借机攻击具有优势。', '', 'pb'],
  ['brave', '一勇当先', '勇呼百应', '抵抗恐慌的豁免有优势。', '反应使能看见或听见你的盟友抵抗恐慌有优势。', '', 'pb'],
  ['breath', '吐息武器', '强化吐息', '选酸冷火电毒雷之一和 30 尺线或 15 尺锥，魔法动作，敏捷豁免对体质 DC，1d8，5/11/17 级各加一骰，成功半伤。', '增加一组不同的吐息，次数独立。每长休一次可令一名目标豁免劣势。', 'pb', 'pb'],
  ['center', '专注集中', '集中扩散', '附赠动作令下回合前一次攻击或属性检定有优势。', '成功时可让 30 尺内一名生物获得同类优势。', 'pb'],
  ['charge', '冲锋攻击', '狂怒冲锋', '直线接近 20 尺后近战命中，附赠动作可用同一武器追击。', '本回合冲锋后的攻击具有优势。', '', 'pb'],
  ['cover', '生物掩体', '轻小掩体', '较大生物提供半身掩护时即可躲藏。', '同体型生物提供的半身掩护也适用。'],
  ['resistance', '伤害抗性', '伤害免疫', '在酸、冷、火、电、毒、雷中指定一种抗性。', '反应将该抗性临时改免疫，恢复时点由 DM 裁定。'],
  ['divine', '神圣血咒', '血咒学者', '30 尺内盟友受治疗时消耗一枚生命骰增加治疗量。', '你也恢复该骰值生命。'],
  ['drain', '汲命攻击', '敲骨吸髓', '需天生攻击。徒手命中获得伤害值的临时生命。', '还可降低目标生命上限。', '', 'pb'],
  ['motion', '敌动我动', '动察入微', '对上回合结束后移动者，反应使攻击或对应豁免有优势。', '也可用于 30 尺内盟友。', 'pb'],
  ['first', '先发打击', '强力打击', '命中尚未行动者加 2d6。', '额外伤害可取最大值。', 'pb', 'long'],
  ['mind', '心如磐石', '坚定不移', '抵抗魅惑有优势。', '反应使失败的抗魅惑豁免成功。', '', 'long'],
  ['reserve', '厚积薄发', '后劲十足', '受伤时反应，获得熟练加值枚 d6 临时生命。', '可重掷所有 1 与 2。', 'pb'],
  ['hunt', '猎手本能', '无情本能', '攻击或伤害检定可追加一枚 d8。', '用于攻击且未命中时保留该骰。', 'pb'],
  ['larger', '以小搏大', '大上加大', '命中大一级的目标可追加熟练加值伤害。', '适用更大体型。', 'twice'],
  ['light', '轻甲受训', '轻甲专精', '获得轻甲训练。', '穿轻甲时 AC 加一。'],
  ['lucky', '天命眷顾', '命运主宰', 'D20 骰面为 1 时可重掷，采用新结果。', '该重掷具有优势。', 'pb'],
  ['magic', '抗魔之护', '延伸之护', '指定一种属性，对抗魔法时此项豁免具有优势。', '追加一种新属性。每长休一次，非熟练魔法豁免失败可反应重掷。'],
  ['distract', '招敌引袭', '敌疲我扰', '影响动作干扰 10 尺内看见你的敌人，攻击受影响者有优势。', '其中一名敌人对你盟友攻击有劣势。', 'pb'],
  ['medium', '中甲受训', '重甲受训', '获得中甲训练。', '获得重甲训练。'],
  ['roar', '骇人咆哮', '无双咆哮', '附赠动作恐吓 10 尺内能听见者，感知豁免对体质 DC。', '可令指定目标该次豁免劣势。'],
  ['shove', '一推直前', '推不可当', '近战命中后附赠动作推开至多大一级的目标 10 尺，力敏豁免。', '目标该豁免有劣势。'],
  ['natural', '天生攻击', '迅捷打击', '徒手伤害 1d6 加力量或敏捷调整值，钝穿挥任选。', '可附赠动作徒手打击。', '', 'pb'],
  ['phase', '遁入虚相', '虚相共鸣', '附赠动作虚化一分钟，被攻击时对方有劣势，可穿越其他生物。', '可延伸至 10 尺内盟友。', 'pb'],
  ['pack', '集群猎手', '集群领袖', '反应使 10 尺内盟友攻击或豁免有优势。', '范围 30 尺，检定失败不耗次数。', 'pb'],
  ['tactics', '集群战术', '集群本能', '回合开始时，反应使攻击邻接未失能盟友的可见敌人有优势。', '无需反应。'],
  ['bastion', '人体要塞', '移动堡垒', '魔法动作固守，AC 加四，力体豁免优势，敏捷豁免劣势，不能移动、专注或正常行动。', '固守时可移动并使用附赠动作。'],
  ['psychic', '心坚魂韧', '心魂壁垒', '心灵伤害抗性。', '反应令抵抗心灵伤害的失败豁免成功。', '', 'long'],
  ['initiative', '抢占先机', '稳操胜机', '先攻加入熟练加值。', '先攻骰面不足 10 时可视作 10。'],
  ['slip', '疾影潜行', '闪身匿踪', '可附赠动作躲藏，仍需满足掩护条件。', '该次隐匿有优势。'],
  ['reach', '长臂打击', '长臂借机', '触及增加 5 尺，借机攻击除外。', '借机攻击同样适用。'],
  ['endure', '死战不屈', '生机不绝', '生命归零但未即死时改为一点。', '触发后可用生命骰恢复生命。', 'long'],
  ['response', '无情反击', '致命反击', '受到触及内生物伤害可反应近战反击。', '反击有优势。', 'pb'],
  ['skirmish', '游斗战术', '进退自如', '被你命中的敌人本回合对你借机攻击有劣势。', '命中后本回合可免费撤离。'],
  ['slippery', '滑不溜丢', '金蝉脱壳', '逃脱擒抱的运动与特技有优势。', '反应改失败为成功。', '', 'long'],
  ['stalwart', '战意不竭', '战意满盈', '近战命中时反应获得熟练加值枚 d4 临时生命。', '临时生命可取最大值。', 'pb'],
  ['boon', '恰逢吉时', '吉星高照', '豁免失败可反应加 1d4。', '改为 1d8。', 'pb'],
  ['tenacity', '不屈不挠', '不死续行', '死亡豁免有优势。', '归零但未即死时保持清醒，继续死亡豁免且无法稳定。'],
  ['life', '生命触碰', '生命活力', '暗蚀伤害抗性。', '反应令抵抗暗蚀伤害的失败豁免成功。', '', 'long'],
  ['toughness', '坚韧不拔', '百折不回', '每级生命上限加一。', '每级再加一，抗上限降低豁免有优势。'],
  ['unchecked', '无拘无束', '自在不羁', '抵抗束缚有优势。', '反应改失败为成功。', '', 'long'],
  ['weapon', '武器英才', '武器专家', '选三种武器熟练。', '再选三种新武器熟练，一种熟练武器伤害加一。'],
  ['protected', '防护周全', '护身掩体', '未穿甲时基础 AC 可用 13 加敏捷调整值。', '反应强化敏捷豁免或防护远程攻击。', '', 'twice'],
]
const exploration: readonly Trait[] = [
  ['amphibious', '水陆两栖', '自水而生', '可水下呼吸。', '完全浸没时属性检定与豁免可获得优势。', '', 'pb'],
  ['artifice', '奇艺专精', '能工巧匠', '熟练修补工具，10 分钟与 10 GP 材料制作简易装置。', '用时降至一分钟，并能制造战斗装置。'],
  ['artificial', '匠造形体', '自我修复', '无需饮食、睡眠或呼吸，长休需静止八小时。', '修复术可消耗生命骰恢复骰值加体质调整值，至少一点。', '', 'pb'],
  ['burst', '极速爆发', '狂热节拍', '本回合速度加 30 尺。', '本回合不引发借机攻击。', 'pb'],
  ['climb', '攀爬者', '壁行者', '攀爬速度等于步行速度。', '可徒手离墙、倒挂并可附赠动作攀爬疾走。', '', 'pb'],
  ['darkvision', '黑暗视觉', '强化黑视', '黑暗视觉 60 尺。', '黑暗视觉扩大至 120 尺。'],
  ['driver', '驾驶员', '老司机', '获得领航工具熟练，驾驶检定有优势。', '每轮一次免驾驶检定所需动作。'],
  ['environment', '环境意识', '适应意识', '选择环境，强化当地勘察、觅食与追踪。', '另选新环境，相关检定可获得优势。'],
  ['ethereal', '隐入以太', '以太聚焦', '魔法动作进入以太位面一分钟，不能干涉物质位面。', '期间感知检定有优势。'],
  ['sleep', '枕戈待旦', '梦中警戒', '睡眠中仍可正常察觉。', '睡眠期间保持警戒。'],
  ['fade', '销身遁形', '匿影无踪', '附赠动作躲藏，可在缺乏遮蔽时短暂隐形。', '检定有优势，隐形延至下回合结束。', 'pb'],
  ['fleet', '轻捷步伐', '齐步生风', '速度增加 5 尺。', '速度再增加 5 尺，可暂时分享速度增益。'],
  ['help', '援助之手', '助战之策', '可附赠动作协助属性检定。', '可附赠动作协助攻击。'],
  ['breath-hold', '屏住呼吸', '无尽长息', '可屏息一小时。', '可屏息八小时。'],
  ['navigation', '内置导航', '导航专家', '可辨北，导航、追踪与避免迷路检定有优势。', '一次失败可转为成功。', '', 'long'],
  ['weather', '寒暑无惧', '寒暑不侵', '抵抗严寒与酷热体质豁免有优势。', '豁免自动成功。'],
  ['sight', '目不可遏', '视不可屈', '抵抗目盲有优势。', '反应改失败为成功。', '', 'long'],
  ['meditate', '冥想之息', '复苏之息', '清醒冥想四小时抵八小时睡眠。', '只需两小时，长休后可给一次 D20 检定加 1d6。', '', 'long'],
  ['camouflage', '融景匿形', '浑然天成', '选择环境，身处其中躲藏有优势。', '追加新环境并可分享隐蔽增益。'],
  ['movement', '地行无阻', '齐步同行', '选择环境，忽略其中非魔法困难地形，追踪你有劣势。', '追加新环境，可附赠动作让同伴受益。'],
  ['pass', '见隙穿身', '穿行无碍', '可穿过体型至少大一级的生物空间。', '穿越该空间不视为困难地形。'],
  ['poison', '抗毒之躯', '百毒不侵', '抵抗中毒有优势。', '反应改失败为成功。', '', 'long'],
  ['nap', '高效小憩', '极复小憩', '短休睡一小时可降低一级力竭并恢复一枚生命骰。', '另恢复一份通常长休回充的资源，手动选择。'],
  ['power', '天生神力', '势不可当', '载重与推拉举按大一型，小型可用熟练重型武器。', '被你徒手推撞者的豁免有劣势。'],
  ['ears', '耳聪闻明', '闻声不屈', '抵抗耳聋有优势。', '反应改失败为成功。', '', 'long'],
  ['shroud', '荒野蔽衣', '天衣无缝', '处于天然轻度遮蔽时可以躲藏。', '此类隐匿有优势。'],
  ['jump', '拔地而起', '飞跃绝尘', '无需助跑可跳远 20 尺或跳高 10 尺，不超过速度。', '上限改为 30 和 15 尺，跳跃可免一次借机攻击。', '', 'long'],
  ['steady', '屹立不倒', '立地生根', '抵抗倒地有优势。', '可反应稳住身体。'],
  ['squeeze', '柔若无骨', '全速跻身', '可穿过小两级空间。', '穿过小一级空间不再减速。'],
  ['swim', '游泳者', '速泳者', '游泳速度等于步行速度。', '游泳中可附赠动作疾走。'],
  ['tireless', '不知疲倦', '精力充沛', '获得或消除力竭相关豁免有优势。', '反应改失败为成功。', '', 'long'],
]
const skills = [
  ['animal-handling', '动物伙伴', '动物盟友', '驯兽'], ['athletics', '健将之魂', '健将意志', '运动'],
  ['medicine', '天生医者', '战斗医生', '医药'], ['insight', '洞若观火', '明察秋毫', '洞悉'],
  ['nature', '天人相接', '天人合一', '自然'], ['deception', '乐意效愚', '诈欺大师', '欺瞒'],
  ['history', '拥抱过去', '深藏学识', '历史'], ['intimidation', '强硬威势', '恐怖威势', '威吓'],
  ['performance', '天才演员', '叹为观止', '表演'], ['perception', '生得感应', '透穿感知', '察觉'],
  ['stealth', '隐匿本能', '精于隐藏', '隐匿'], ['acrobatics', '本能身法', '特技专家', '特技'],
  ['survival', '求生老手', '生存决意', '求生'], ['arcana', '一魔千悟', '博览魔史', '奥秘'],
  ['investigation', '明察善断', '抽丝剥茧', '调查'], ['religion', '一秉虔心', '心虔志诚', '宗教'],
  ['sleight-of-hand', '巧手无痕', '偷天窃日', '巧手'], ['persuasion', '能言善辩', '舌灿金莲', '游说'],
] as const
const roleplay: readonly Trait[] = [
  ...skills.map(([slug, name, second, label]): Trait => [slug, name, second, '获得' + label + '熟练。', '可令' + label + '检定具有优势。', '', 'twice']),
  ['artisan', '匠人精神', '臻注匠心', '选择一种工匠工具熟练。', '另选一种新工具，相关检定可获得优势。'],
  ['listener', '八面玲珑', '长袖善舞', '交谈一分钟尝试魅惑非敌对生物一小时，感知豁免对魅力 DC。', '魅惑延长至八小时。'],
  ['craft', '匠人之眼', '匠人之谋', '鉴定物件时强化历史检定。', '可进一步提升与制作相关的检定。'],
  ['dream', '梦中行走', '秘密之梦', '休息时借梦境获取知识，回忆传闻或知识有优势。', '可借洞悉检定从梦中获知秘密，内容由 DM 决定。', '', 'short'],
  ['improvise', '即兴手艺', '手艺大师', '用熟练工具、适当材料和设备临时制作简单物件。', '物件价值上限提高至 50 GP。'],
  ['improviser', '即兴发挥', '样样精通', '附赠动作临时获得一项未熟练技能或工具熟练一小时。', '相关检定可获得优势。', 'long', 'pb'],
  ['instrument', '乐器奏师', '演奏名家', '选择两种乐器熟练。', '另选两种新乐器，演奏检定可获得优势。'],
  ['spell', '咒法通识', '术法学者', '选任意戏法并确定所属法表及施法属性。', '另选不同戏法或同表一环法术，后者每长休免费一次，拥有对应职业时始终准备。'],
  ['expertise', '技艺精专', '精益求精', '指定一项已熟练的技能或工具获得专精。', '另选新项目，可强化相关检定。'],
  ['voice', '自然之声', '原初之音', '与野兽植物简单交流。', '对其使用影响动作的检定有优势。'],
  ['polyglot', '百语精通', '辞令专家', '学习两门语言。', '另选两门语言，使用所学语言进行影响检定可获得优势。'],
  ['prowess', '出神入化', '登峰造极', '熟练技能检定前可再次加入熟练加值。', '使用该特质时可重掷，采用新结果。', 'pb'],
  ['healer', '异常愈师', '再生愈师', '长休恢复严重创伤，可接续断肢。', '可再生受损肢体，依战役伤残规则手动结算。'],
]
const repeatLimits: Readonly<Record<string, number>> = {
  breath: 9, magic: 6, weapon: 9, artisan: 9, instrument: 5, spell: 9, expertise: 9, polyglot: 9,
  environment: 9, camouflage: 9, movement: 9,
}
const fixedEffects: Record<string, RuleOption['speciesEffect']> = {
  light: { armorTraining: 'light' }, medium: { armorTraining: 'medium' }, 'medium-2': { armorTraining: 'heavy' },
  'light-2': { lightArmorBonus: 1 },
  toughness: { hitPointsPerLevel: 1 }, 'toughness-2': { hitPointsPerLevel: 1 },
  fleet: { speedBonus: 5 }, 'fleet-2': { speedBonus: 5 },
  initiative: { initiativeProficiency: true }, protected: { unarmoredBase: 13 },
  artifice: { toolId: 'tinkers-tools' }, driver: { toolId: 'navigators-tools' },
  ...Object.fromEntries(skills.map(([slug]) => [slug, { skillId: 'skill-' + slug }])),
}
const tiers = new Map<string, { prerequisite?: string; resource?: ClassResource }>()
function options(category: string, traits: readonly Trait[]): RuleOption[] {
  return traits.flatMap(([slug, base, upgrade, effect, extra, firstPool, secondPool]) => {
    const root = 'ghpg-' + slug
    return Array.from({ length: repeatLimits[slug] ?? 2 }, (_, i) => {
      const suffix = i ? '-' + (i + 1) : ''
      const id = root + suffix
      const prerequisite = i ? root + (i === 1 ? '' : '-' + i) : slug === 'drain' ? 'ghpg-natural' : undefined
      const resource = resources[(i ? secondPool : firstPool) ?? '']
      tiers.set(id, { prerequisite, resource })
      const label = i && ['artifice', 'help', 'power'].includes(slug) ? '战斗' : category
      const name = i ? base + ' · ' + upgrade + (i > 1 ? ' ×' + (i + 1) : '') : base
      return { id, name: '【' + label + '】' + name, sourceIds, status: 'selectable' as const,
        description: (i ? extra : effect) + (resource ? '次数见跑团资源。' : ''), speciesEffect: fixedEffects[slug + suffix] }
    })
  })
}
const traits = [...options('战斗', combat), ...options('探索', exploration), ...options('扮演', roleplay)]
export const guideOptions: readonly RuleOption[] = [
  ...traits,
  { id: 'ghpg-normal', name: '标准速度', description: '步行 30 尺，选择八项特质。', sourceIds, status: 'implemented' },
  { id: 'ghpg-slow', name: '减速换特质', description: '步行 25 尺，选择九项特质。', sourceIds, status: 'implemented', speciesEffect: { speed: 25 } },
]
const groups = [
  ['human', '人类', 'Human', 'medium', '绝妙重击、先发打击、武器英才、援助之手、内置导航、匠人精神、求生老手、出神入化'],
  ['gnome', '侏儒', 'Gnome', 'small', '抗魔之护、疾影潜行、奇艺专精、黑暗视觉、销身遁形、咒法通识、技艺精专、自然之声'],
  ['halfling', '半身人', 'Halfling', 'small', '一勇当先、生物掩体、天命眷顾、援助之手、见隙穿身、高效小憩、匠人精神、拥抱过去'],
  ['dwarf', '矮人', 'Dwarf', 'medium', '伤害抗性、坚韧不拔、武器英才、黑暗视觉、抗毒之躯、屹立不倒、匠人精神、匠人之眼'],
  ['elf', '精灵', 'Elf', 'medium', '觉醒心智、心如磐石、武器英才、黑暗视觉、冥想之息、荒野蔽衣、生得感应、咒法通识'],
  ['dragonborn', '龙裔', 'Dragonborn', 'medium', '吐息武器、伤害抗性、骇人咆哮、黑暗视觉、地行无阻、天生神力、强硬威势、一秉虔心'],
  ['dreamer', '沉梦裔', 'Dreamer', 'medium', '抢占先机、战意不竭、黑暗视觉、援助之手、高效小憩、梦中行走、即兴发挥、生得感应'],
  ['grudgel', '宿怨裔', 'Grudgel', 'medium', '战场掌控、专注集中、黑暗视觉、天生神力、不知疲倦、匠人精神、即兴手艺、咒法通识'],
  ['laneshi', '苍浪裔', 'Laneshi', 'medium', '觉醒心智、心坚魂韧、水陆两栖、黑暗视觉、游泳者、动物伙伴、咒法通识、自然之声'],
  ['ogresh', '智人魔', 'Ogresh', 'medium', '敌动我动、心如磐石、环境意识、地行无阻、天生神力、八面玲珑、洞若观火、能言善辩'],
  ['accursed', '受诅之徒', 'Accursed', 'both', '无固定传统，自行组合'],
  ['arisen', '苏生之人', 'Arisen', 'both', '抗魔之护、不屈不挠、坚韧不拔、匠造形体、寒暑无惧、拥抱过去、一魔千悟、异常愈师'],
  ['dhampir', '半血裔', 'Dhampir', 'both', '汲命攻击、天生攻击、防护周全、攀爬者、黑暗视觉、乐意效愚、咒法通识、术法学者'],
  ['disembodied', '无形之灵', 'Disembodied', 'both', '抗魔之护、招敌引袭、遁入虚相、隐入以太、寒暑无惧、一魔千悟、咒法通识、术法学者'],
  ['downcast', '谪天使', 'Downcast', 'medium', '神圣血咒、生命触碰、寒暑无惧、冥想之息、不知疲倦、咒法通识、术法学者、一秉虔心'],
  ['wechselkind', '枉替之子', 'Wechselkind', 'small', '生物掩体、抗魔之护、匠造形体、援助之手、见隙穿身、咒法通识、术法学者、本能身法'],
  ['wulven', '唤狼之嗣', 'Wulven', 'both', '猎手本能、天生攻击、集群猎手、极速爆发、攀爬者、健将之魂、生得感应、自然之声'],
] as const

export const guideRaces: readonly RaceRule[] = groups.map(([slug, name, englishName, size, tradition], i) => {
  const id = prefix + slug
  const pace = size !== 'medium' || slug === 'dwarf'
  const summary = (i < 6 ? '常见' : i < 10 ? '稀有' : '怪诞') + '族裔，类人生物，任选八项传承特质。'
  const special = slug === 'dwarf' ? '重甲不降低速度。' : slug === 'laneshi' ? '游泳速度 30 尺。' : ''
  const description = summary + special + '步行 30 尺。' + (pace ? (size === 'both' ? '小型时' : '') + '可减速 5 尺换一项特质。' : '')
    + '不同属性分别加 2 和 1，语言与 DM 协商。传统建议：' + tradition + '。'
  const common = { level: 1, step: 'timeline', kind: 'class-choice', required: true } as const
  return {
    id, name: name + '（鬼魅幽谷族裔）', englishName, summary, description, sourceIds, ruleset: '5e-2014', status: 'selectable',
    fixedAbilityBonuses: {}, flexibleBonusGroups: [{ count: 1, value: 2 }, { count: 1, value: 1 }],
    speed: 30, ...(slug === 'laneshi' ? { swimSpeed: 30 } : {}), subraceIds: [], recommendedClassIds: [],
    ...(size === 'both' ? { sizeChoices: ['small', 'medium'] as const } : { size }),
    choices: [
      ...(pace ? [{ ...common, required: false, id: id + '-pace', title: '族裔速度', description: '选择是否以速度换取额外特质。', minSelections: 1, maxSelections: 1, optionIds: ['ghpg-normal', 'ghpg-slow'], defaultOptionIds: ['ghpg-normal'] }] : []),
      { ...common, id: id + '-traits', title: '传承特质', description: '三类自由组合，先选基础再选强化，每次占一项。具体武器、工具、环境、法术与条件效果手记。传统建议：' + tradition,
        minSelections: 8, maxSelections: 8, optionIds: traits.map(t => t.id) },
    ],
  }
})
export const guideFeatures: readonly RaceFeature[] = guideRaces.map(race => ({
  id: race.id + '-heritage', name: '族裔与特质', englishName: 'Heritage', raceId: race.id, level: 1, kind: 'passive',
  summary: race.summary, description: race.description, status: 'selectable', sourceIds,
}))

type Draft = Pick<CharacterDraft, 'selections' | 'speciesSizeChoice'>
export function guideChoice(race: RaceRule, choice: ChoiceCheckpoint, draft: Draft): ChoiceCheckpoint | undefined {
  if (!race.id.startsWith(prefix)) return choice
  const canSlow = race.size === 'small' || Boolean(race.sizeChoices && draft.speciesSizeChoice === 'small') || race.id === prefix + 'dwarf'
  if (choice.id.endsWith('-pace')) return canSlow ? choice : undefined
  const pace = draft.selections.filter(s => !s.invalidatedAt && s.checkpointId === race.id + '-pace')
  const slow = canSlow && pace.length === 1 && pace[0]?.optionIds.length === 1 && pace[0].optionIds[0] === 'ghpg-slow'
  const chosen = new Set(draft.selections.find(s => !s.invalidatedAt && s.checkpointId === choice.id)?.optionIds)
  const count = slow ? 9 : 8
  return { ...choice, title: '传承特质（选 ' + count + ' 项）', minSelections: count, maxSelections: count,
    optionIds: choice.optionIds.filter(id => {
      const required = tiers.get(id)?.prerequisite
      return !required || chosen.has(required) || chosen.has(id)
    }) }
}
export function validGuideTiers(ids: readonly string[]): boolean {
  return ids.every(id => {
    const required = tiers.get(id)?.prerequisite
    return !required || ids.includes(required)
  })
}
export function guideResource(id: string) { return tiers.get(id)?.resource }
