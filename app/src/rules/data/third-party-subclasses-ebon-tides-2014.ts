import type { RuleOption, SubclassFeature, SubclassFeatureKind, SubclassRule } from '@/types/rules'

/**
 * G3-I2：《黯潮之书》第三方子职（2014 口径，10 条）。
 * 固定授予与独立计数按核验数据结算，条件效果与临时选择手动处理；
 * 来源 `tp-ebon-tides-index` 为第三方合作内容，默认关闭、需 DM 同意。
 *
 * 命名与收录口径：
 * - 子职名与特性名取自 CHM 资料正文（二级标题／粗体标题）写法，等级取资料给出的等级数字；
 * - 牧师一职资料正文二级标题为「监管领域 Keeper Domain」，故登记为「监管领域」
 *   （`.htm` 文件名作「守秘领域」，但正文与目录标题均作「监管领域」，以正文为准）；
 * - 法师一职资料正文二级标题作「暗影 Shadow」，登记为「暗影学派」以与牧师「暗影领域」区分，
 *   `englishName` 取正文英文 `Shadow`；
 * - 术士「遥辉魔法」是《深层魔法》一书的交叉可选项、原书未给出等级，故不登记为特性；
 * - 表格与法术清单只并入对应授予特性的说明，不拆成独立特性。
 */

const EBON_TIDES = ['tp-ebon-tides-index'] as const

const SELECTION_LEVELS: Readonly<Record<string, number>> = {
  barbarian: 3, bard: 3, cleric: 1, druid: 2, fighter: 3, monk: 3,
  paladin: 3, ranger: 3, rogue: 3, sorcerer: 1, warlock: 1, wizard: 2,
}

interface FeatureSeed { readonly slug: string; readonly name: string; readonly englishName: string; readonly level: number; readonly kind: SubclassFeatureKind; readonly summary: string; readonly description: string }
interface SubclassSeed { readonly slug: string; readonly classSlug: string; readonly name: string; readonly englishName: string; readonly summary: string; readonly features: readonly FeatureSeed[] }

const seeds: readonly SubclassSeed[] = [
  // ===== 吟游诗人 bard：暗影学院 =====
  {
    slug: 'shadow',
    classSlug: 'bard',
    name: '暗影学院',
    englishName: 'College of Shadow',
    summary: '以光与暗的灰色边界为舞台的吟游学院：用诗人激励骰编织阴影，让盟友获得掩护、让敌人被恐惧攫住。适合偏好控场、支援与心理压迫的吟游诗人。',
    features: [
      {
        slug: 'dancing-shadows',
        name: '舞动之影',
        englishName: 'Dancing Shadows',
        level: 3,
        kind: 'bonus-action',
        summary: '附赠动作消耗诗人激励骰，展开随你移动的阴影领域。',
        description: '以一个附赠动作消耗一枚诗人激励骰，在以你为中心、半径 20 尺的球状区域织出舞动的阴影；区域随你移动，持续 1 分钟，或在你失能、死亡时提前结束。区域内盟友（含你）获得半身掩护；区域外生物对区域内事物作感知（察觉）检定有劣势，且黑暗视觉无法忽视。区域与二环及更低环阶法术的光照重叠时，该法术被解除。',
      },
      {
        slug: 'fear-of-the-dark',
        name: '深暗恐惧',
        englishName: 'Fear of the Dark',
        level: 3,
        kind: 'passive',
        summary: '身处微光或黑暗时，你与盟友抗恐惧有优势、敌人有劣势。',
        description: '3 级起，你对黑暗的深入了解让你能放大其恐怖并安抚同伴，无需动作也没有使用次数限制。当你身处微光光照或黑暗中时，你与任意你可见的盟友对抗恐慌效应时具有优势；同时，任何可以看见你的敌对生物对抗恐慌效应时具有劣势。',
      },
      {
        slug: 'shade-step',
        name: '阴影步',
        englishName: 'Shade Step',
        level: 6,
        kind: 'passive',
        summary: '生物用掉你的诗人激励骰后，可立即传送至多 30 尺。',
        description: '6 级起，阴影会聚拢在你的激励对象周围。当一名生物将你的诗人激励骰加入其属性检定、攻击检定或豁免检定后，它可以立即魔法性地传送至多 30 尺，落在一处它可见的未占据空间；以此方式移动不会引发借机攻击。该效果不消耗你的动作与资源，也不限制每回合使用次数。',
      },
      {
        slug: 'night-music',
        name: '夜曲',
        englishName: 'Night Music',
        level: 14,
        kind: 'reaction',
        summary: '以反应震慑能感知你施法的生物，短休或长休后恢复。',
        description: '14 级起，你施展法术时能以反应把夜之力量与畏怖注入其中，选择至多等于你魅力调整值数量、位于你 60 尺内并能看见或听见你施法的生物。每名目标必须成功通过一次对抗你法术豁免 DC 的魅力豁免，否则陷入恐慌，持续 1 分钟，并可在其每个回合结束时重复豁免，成功则终止该效应。此特性一经使用，须完成短休或长休才能再次使用。',
      },
    ],
  },

  // ===== 德鲁伊 druid：暗影结社 =====
  {
    slug: 'shadow',
    classSlug: 'druid',
    name: '暗影结社',
    englishName: 'Circle of Shadows',
    summary: '把阴影视作自然最纯粹精华的德鲁伊结社，认为万物终将归于黑暗，所以黑暗必须被解读。成员能消耗荒野变形化为影灵形态，并唤醒他人的影子为己作战。',
    features: [
      {
        slug: 'umbral-form',
        name: '影灵形态',
        englishName: 'Umbral Form',
        level: 2,
        kind: 'bonus-action',
        summary: '消耗荒野变形次数，以附赠动作化为烟雾般的影灵。',
        description: '2 级起，以一个附赠动作消耗一次荒野变形次数，可化为烟雾般的影灵形态，持续 10 分钟，或在你失能、死亡、再次使用、无需动作解除时结束。形态下保留自身数据，但能穿过最窄 1 寸的空间而无需跻身；身处微光或黑暗时能以附赠动作躲藏；可见生物近战命中你时，你能以反应造成等于熟练加值的寒冷伤害。',
      },
      {
        slug: 'circle-spells',
        name: '结社法术',
        englishName: 'Circle Spells',
        level: 2,
        kind: 'resource',
        summary: '按等级获得常备结社法术，不占用每日准备上限。',
        description: '2 级起，与暗影能量的联系让你在特定等级获得一批始终准备的法术，且不占据你每日可以准备的法术上限：2 级获得灾祸术与虚假生命，3 级获得黑暗术与黑暗视觉，5 级获得闪烁术与恐惧术，7 级获得艾伐黑触手与高等隐形术，9 级获得寒冰锥与托梦术。即使某个法术原本不在德鲁伊法术列表上，它对你来说仍是德鲁伊法术。',
      },
      {
        slug: 'dark-servant',
        name: '黑暗从者',
        englishName: 'Dark Servant',
        level: 6,
        kind: 'bonus-action',
        summary: '附赠动作唤醒目标影子，化为幽影替你作战。',
        description: '6 级起，以一个附赠动作指定 30 尺内你可见的一名生物，其影子化为使用幽影数据卡的独立生物，在目标 5 尺内出现。幽影与你共享先攻，每回合须冲向目标再攻击；命中不造成伤害，而是令目标下回合前的下次攻击或豁免具有劣势。幽影在自身或目标生命值归 0 或满 5 分钟后消失。使用次数等于感知调整值（至少一次），长休后恢复。',
      },
      {
        slug: 'shadow-mass',
        name: '集聚群影',
        englishName: 'Shadow Mass',
        level: 10,
        kind: 'passive',
        summary: '影灵形态获得飞行与悬浮，并有非魔法物理抗性。',
        description: '10 级起，你的影灵形态变得更加强大：处于影灵形态期间，你获得等于通常速度的飞行速度，且可以悬浮；同时获得对非魔法攻击造成的钝击、挥砍与穿刺伤害的抗性。这些增益只在影灵形态下生效，形态结束时一并失去。',
      },
      {
        slug: 'darkness-falls',
        name: '渊闇降临',
        englishName: 'Darkness Falls',
        level: 14,
        kind: 'action',
        summary: '以动作撑起 15 尺魔法黑暗，短休或长休后恢复。',
        description: '14 级起，以一个动作在以你为中心、半径 15 尺的球状区域撑起魔法黑暗，区域随你移动。创造时可指定任意数量生物看穿它；其他生物即使有黑暗视觉也看不穿，非魔法光照无法照亮。区域维持 1 分钟，或在你失能、接触阳光时结束；与七环及以下法术的光照重叠时，该法术被驱散。此特性一经使用，须完成短休或长休才能再次使用。',
      },
    ],
  },

  // ===== 术士 sorcerer：织光者 =====
  {
    slug: 'lightweaver',
    classSlug: 'sorcerer',
    name: '织光者',
    englishName: 'Light Weaver',
    summary: '力量源自内心光之火花的术士血脉：在最深的黑暗里，总有人天生偏爱光明，每个阴影都有对应的光源。织光者以光移与暗移两种形态在明暗之间施展魔法，护身、灼敌并致盲。',
    features: [
      {
        slug: 'trick-of-the-light',
        name: '光之诡计',
        englishName: 'Trick of the Light',
        level: 1,
        kind: 'passive',
        summary: '可在 60 尺内的魔法或非魔法黑暗中正常视物。',
        description: '1 级起，你可以在黑暗中正常视物，无论该黑暗是魔法黑暗还是非魔法黑暗，距离为 60 尺。这是一项常驻感官，不需要动作、也不需要消耗任何资源。',
      },
      {
        slug: 'flickering-aura',
        name: '闪耀灵光',
        englishName: 'Flickering Aura',
        level: 1,
        kind: 'choice',
        summary: '长休时选择光移或暗移，以动作放出可缩放的灵光。',
        description: '1 级起，你选择自己的魔法属于光移或暗移，并可在长休结束时改变这一选择。光移期间，你能以动作在以自身为中心、半径 15 尺的球状区域放出明亮光照的灵光；灵光持续期间，你能以附赠动作把明亮光照扩大或缩小 5 尺，最大 30 尺、最小 10 尺。暗移期间你获得相同能力，但放出的是非魔法黑暗。',
      },
      {
        slug: 'refraction-shield',
        name: '折曜之盾',
        englishName: 'Refraction Shield',
        level: 6,
        kind: 'bonus-action',
        summary: '附赠动作耗 3 术法点造光盾，反伤近战命中者。',
        description: '6 级起，你能以一个附赠动作消耗 3 点术法点，魔法性地创造一面光之护盾，持续 10 分钟，或在你昏迷时提前消失。光盾生效期间，每当位于你 5 尺内的生物以近战攻击命中你，光盾便闪烁灼热的能量反击：你属于光移时攻击者受到 2d8 光耀伤害，属于暗移时改为受到 2d8 暗蚀伤害。',
      },
      {
        slug: 'aura-magnification',
        name: '灵光增效',
        englishName: 'Aura Magnification',
        level: 14,
        kind: 'passive',
        summary: '灵光升级为阳光或魔法黑暗，并压制同级法术。',
        description: '14 级起，你对光线的操纵变得炉火纯青：光移期间你的闪耀灵光产生阳光，暗移期间则产生魔法黑暗。若灵光区域与由不高于你所能使用的最高环阶法术位造出的光照或黑暗区域重叠，这些法术将被解除。该强化随灵光自动生效，不需要额外动作。',
      },
      {
        slug: 'spell-blind',
        name: '法术致盲',
        englishName: 'Spell Blind',
        level: 18,
        kind: 'action',
        summary: '动作耗 5 术法点强化灵光，持续目盲周围敌人。',
        description: '18 级起，你能以一个动作消耗 5 点术法点增强你的闪耀灵光，持续 1 分钟，或在你失去专注（如同你正在施展专注法术）时提前结束。期间，每名在你 60 尺内开始其回合的敌对生物必须成功进行一次体质豁免，否则陷入目盲，直至灵光结束。',
      },
    ],
  },

  // ===== 武僧 monk：先知宗 =====
  {
    slug: 'oracle',
    classSlug: 'monk',
    name: '先知宗',
    englishName: 'Way of the Prophet',
    summary: '拒绝让智慧被禁锢的武僧宗派，致力于把知识传播给这片土地上所有的种族。成员因神谕或个人责任踏上此路，以根深蒂固的信仰换取社交技艺、气场压制与气的法术。',
    features: [
      {
        slug: 'wise-words',
        name: '智明之语',
        englishName: 'Wise Words',
        level: 3,
        kind: 'passive',
        summary: '获得表演与游说熟练，魅力检定可用感知替代。',
        description: '3 级选择该宗派时，你获得表演和游说技能的熟练。此外，每当你以基于魅力属性的技能进行属性检定时，你能够以感知调整值替代你的魅力调整值。两项收益都是常驻效果，不需要动作或消耗。',
      },
      {
        slug: 'charming-aura',
        name: '魅惑灵光',
        englishName: 'Charming Aura',
        level: 3,
        kind: 'action',
        summary: '以动作消耗气施展魅惑类人、命令术或暗示术。',
        description: '同样在 3 级选择该宗派时，你能以动作消耗气来复制特定法术的效应：消耗 1 点气施展魅惑类人或命令术，或者消耗 2 点气施展暗示术。所施展法术的施法时间、距离与持续时间按其自身规则处理，消耗掉的气在短休或长休后恢复。',
      },
      {
        slug: 'righteous-strike',
        name: '正道打击',
        englishName: 'Righteous Strike',
        level: 6,
        kind: 'resource',
        summary: '徒手命中后耗 1 点气追加光耀或暗蚀伤害，每回合一次。',
        description: '6 级起，当你以徒手打击命中一名目标时，你能消耗 1 点气，使该次攻击额外造成等于你熟练加值的伤害：你属于善良或中立阵营时为光耀伤害，属于邪恶阵营时为暗蚀伤害。你每回合仅可使用一次此特性，消耗的气按气点既定规则恢复。',
      },
      {
        slug: 'blessed-chosen',
        name: '受祝选民',
        englishName: 'Blessed Chosen',
        level: 11,
        kind: 'passive',
        summary: '生命值归零时立即回复，或以动作复活刚死者；每长休一次。',
        description: '11 级起，激励你完成使命的那股力量庇佑着你。若你的生命值降至 0，你立即恢复等于你武僧等级的生命值；或者，你能以一个动作触碰一名死亡不超过 10 分钟的已死生物，令其以等于你武僧等级的生命值复活。无论使用哪种方式，你都必须完成长休才能再次使用该特性。',
      },
      {
        slug: 'force-of-personality',
        name: '人格魅力',
        englishName: 'Force of Personality',
        level: 17,
        kind: 'reaction',
        summary: '以反应作魅力检定，压过对手感知即令其攻击失效。',
        description: '17 级起，每当任意生物在某个回合中首次尝试对你发动攻击时，你能够以反应进行一次魅力（游说或表演）检定。若你的检定总值高于该生物的感知属性值，它本回合无法对你发动攻击，且必须为此次攻击选择新的目标，否则该次攻击被浪费。该特性不消耗气，也没有使用次数限制。',
      },
    ],
  },

  // ===== 法师 wizard：暗影学派 =====
  {
    slug: 'shadow',
    classSlug: 'wizard',
    name: '暗影学派',
    englishName: 'Shadow',
    summary: '接受暗影奥术传承的法师痴迷于暗影之力，他们让一个活着的影子与自身融合，以亲身探索其秘密。学派成员长于黑暗视觉、暗中的防护与借阴影先发制人。',
    features: [
      {
        slug: 'shadow-symbiote',
        name: '暗影共生',
        englishName: 'Shadow Symbiote',
        level: 2,
        kind: 'passive',
        summary: '活影化作第二层皮肤：强化黑暗视觉，但畏惧阳光。',
        description: '2 级起，一个活着的影子与你的身体相结合，如同第二层皮肤一般被你穿着，结合期间持续获得以下效应：60 尺黑暗视觉，若你已拥有黑暗视觉则其范围再提升 60 尺；可以在魔法黑暗中视物，距离为 30 尺；你对阳光很敏感，身处阳光下时你的攻击检定与依赖视觉的感知（察觉）检定具有劣势。',
      },
      {
        slug: 'dark-transfusion',
        name: '黑暗灌注',
        englishName: 'Dark Transfusion',
        level: 2,
        kind: 'bonus-action',
        summary: '附赠动作消耗两枚法术位，换回合计环阶的法术位。',
        description: '2 级起，你能以一个附赠动作向共生体注入能量来转变能量的形态：消耗两枚法术位，恢复一枚环阶不高于这两枚法术位环阶总和的法术位。例如，你可以消耗一枚一环法术位和一枚二环法术位，以恢复一枚三环法术位。',
      },
      {
        slug: 'orb-of-night',
        name: '夜之珠',
        englishName: 'Orb of Night',
        level: 6,
        kind: 'reaction',
        summary: '以反应以魔法黑暗包裹自身，令攻击者承受劣势。',
        description: '6 级起，当一名生物对你进行攻击检定时，你能以反应将自己包裹在半径 10 尺的球状魔法黑暗中，若该生物无法看穿魔法黑暗，其攻击具有劣势；黑暗持续至你的下个回合开始。你必须在知晓攻击命中或失手前决定是否使用该特性。若触发它的生物已经命中过你，则直至你完成长休都无法再对同一攻击者使用该特性。不依赖视觉的生物免疫此特性。',
      },
      {
        slug: 'from-the-shadows',
        name: '潜伏于影',
        englishName: 'From the Shadows',
        level: 10,
        kind: 'passive',
        summary: '在微光或黑暗中掷先攻时，自动对 10 尺外生物躲藏。',
        description: '10 级起，你的暗影共生体为你提供伪装，让你能先发制人、一击制敌。每当你身处微光光照或黑暗中进行先攻掷骰时，你将自动对距离你至少 10 尺的所有生物躲藏；若你移动、发动攻击或施展法术，你将不再躲藏。该效果不需要动作，也不消耗资源。',
      },
      {
        slug: 'second-skin',
        name: '第二皮肤',
        englishName: 'Second Skin',
        level: 14,
        kind: 'passive',
        summary: '身处微光或黑暗时 AC +2，并获得物理伤害抗性。',
        description: '14 级起，你的暗影共生体与你共同承受苦难：若你身处微光光照或黑暗中，你的 AC 获得 +2 加值，且你获得对钝击、穿刺和挥砍伤害的抗性。离开微光环境与黑暗后，这些加值与抗性不再生效。',
      },
    ],
  },

  // ===== 游荡者 rogue：缚影使 =====
  {
    slug: 'shadowbound',
    classSlug: 'rogue',
    name: '缚影使',
    englishName: 'Umbral Binder',
    summary: '有些游荡者只满足于偷窃财宝，缚影使却通过秘仪和典礼把暗影之力束缚于身，用暗影增强自身。他们拥有极佳的黑暗视觉，能在阴影间跳跃、隐形并束缚敌人。',
    features: [
      {
        slug: 'eyes-in-the-dark',
        name: '夜之眸',
        englishName: 'Eyes in the Dark',
        level: 3,
        kind: 'passive',
        summary: '3 级选择此范型时获得 120 尺黑暗视觉，可在极远处黑暗中视物。',
        description: '3 级选择此范型时，你对暗影魔法法则的经验开始影响你的感官：你获得 120 尺黑暗视觉，远超一般种族，可以在极远处的黑暗中视物。该感官为常驻效果，不需要动作或消耗。',
      },
      {
        slug: 'shadow-bind',
        name: '缚影',
        englishName: 'Shadow Bind',
        level: 3,
        kind: 'choice',
        summary: '长休仪式后三选一获得暗影效应，持续 24 小时。',
        description: '3 级起，你能以长休秘仪缚影：在非魔法黑暗中冥想 1 小时，结束三选一，持续 24 小时或再次执行仪式时结束。三种效应（前两种须身处微光或黑暗中）：随移动传送至多速度一半的距离，敏捷（隐匿）检定有优势至回合结束；移动至少速度一半后获 AC 与敏捷豁免 +2 掩护至下回合开始；武器命中时每回合一次追加熟练加值寒冷伤害。',
      },
      {
        slug: 'cloaked-dagger',
        name: '无影之锋',
        englishName: 'Cloaked Dagger',
        level: 9,
        kind: 'passive',
        summary: '在微光或黑暗中攻击 30 尺内目标，无优势也能偷袭。',
        description: '9 级起，阴影将你的锋芒藏起，你获得一种额外的偷袭触发方式：若你位于你攻击的生物 30 尺内，且你身处微光光照或黑暗中，只要此次攻击检定不具有劣势，即使你不具有优势也能够使用偷袭。其他所有关于偷袭的规则依然适用于你。',
      },
      {
        slug: 'black-magic',
        name: '黑暗魔法',
        englishName: 'Black Magic',
        level: 13,
        kind: 'bonus-action',
        summary: '附赠动作无材料施展黑暗术（每长休三次），黑暗中可隐形。',
        description: '13 级起，你可以吸引更多暗影的力量束缚于身。以一个附赠动作，你可以无需材料成分地施展黑暗术；以此方式施展至多三次，当你完成长休时才能再次使用。此外，当你身处微光光照或黑暗区域时，你能够以动作变得隐形，隐形状态持续至你发动攻击、施展法术或身处明亮光照。',
      },
      {
        slug: 'shadow-grasp',
        name: '暗影之攫',
        englishName: 'Shadow Grasp',
        level: 17,
        kind: 'passive',
        summary: '造成偷袭伤害时可迫使目标敏捷豁免，失败则束缚 1 分钟。',
        description: '17 级起，你能够将敌人包裹在能弱化力量的阴影中：当你对生物造成偷袭伤害时，你可以迫使它进行一次敏捷豁免，DC 等于 8 + 你的熟练加值 + 你的敏捷调整值。豁免失败则目标陷入束缚，持续 1 分钟，并可在其每个回合结束时重复豁免，成功即终止该效应。此特性一经使用，直至你完成短休或长休前都无法再次使用。',
      },
    ],
  },

  // ===== 牧师 cleric：监管领域 =====
  {
    slug: 'secrecy',
    classSlug: 'cleric',
    name: '监管领域',
    englishName: 'Keeper Domain',
    summary: '关注社会纽带与有秩序社群的领域：小到冒险者小队、大到整座城市，都需要安全与舒适的条件才能繁荣。监管领域的牧师在领导岗位表现卓越，当家园或伙伴需要保护时总是率先拿起武器。',
    features: [
      {
        slug: 'keeper-domain-spells',
        name: '监管领域法术',
        englishName: 'Keeper Domain Spells',
        level: 1,
        kind: 'resource',
        summary: '按等级获得常备领域法术，不占用每日准备上限。',
        description: '1 级起，你获得一批始终准备的领域法术，且不占据你每日可以准备的法术上限：1 级获得命令术与猎人印记，3 级获得安定心神与守护之链，5 级获得希望信标与灵体卫士，7 级获得防死结界与信仰守卫，9 级获得圣居与拉瑞心灵联结。',
      },
      {
        slug: 'blessed-chosen',
        name: '天选赐福',
        englishName: 'Blessed Chosen',
        level: 1,
        kind: 'reaction',
        summary: '以反应令 30 尺内敌人对你盟友的攻击具有劣势。',
        description: '1 级起，你能够以神圣意志的宣言保护盟友。当位于你 30 尺内、你可见的敌人对一名你的盟友发动攻击时，你能够以反应在攻击命中或失手前，令此次攻击具有劣势。你能使用此特性的次数等于你的感知调整值（至少一次），当你完成长休时重获所有已消耗的使用次数。',
      },
      {
        slug: 'bonus-proficiencies',
        name: '附赠熟练',
        englishName: 'Bonus Proficiencies',
        level: 1,
        kind: 'passive',
        summary: '同样 1 级起获得军用武器熟练与游说技能熟练。',
        description: '同样 1 级起，你获得军用武器的熟练，可以使用各类军用武器作战；此外你还获得游说技能的熟练，进行相关属性检定时可加入熟练加值。两项收益都是常驻效果，不需要选择，也不消耗任何资源。',
      },
      {
        slug: 'divine-initiative',
        name: '引导神力：神圣引导',
        englishName: 'Channel Divinity: Divine Initiative',
        level: 2,
        kind: 'action',
        summary: '动作展示圣徽，给盟友临时生命值并让其立即攻击。',
        description: '2 级起，你可以使用引导神力增强盟友的潜能：以一个动作展示圣徽，选择位于你 60 尺内、至多等于你感知调整值名（至少 1 名）你可见且能看见你的生物，每名目标获得 5 点临时生命值，并可在获得该临时生命值时立即以反应发动一次武器攻击。此临时生命值随等级提升：6 级为 8、8 级为 11、17 级为 14。',
      },
      {
        slug: 'fighting-pit',
        name: '角斗场',
        englishName: 'Fighting Pit',
        level: 6,
        kind: 'reaction',
        summary: '以反应移除你或 30 尺内盟友的魅惑、恐慌、麻痹与震慑。',
        description: '6 级起，你能够作为盟友的后备力量支撑他们：当一个你可见的目标——你自己或一名位于你 30 尺内、你可见的盟友——陷入魅惑、恐慌、麻痹或震慑时，你能以一个反应移除该状态。你能使用该特性的次数等于你的感知调整值（至少 1 次），当你完成长休时重获所有已消耗的使用次数。',
      },
      {
        slug: 'hobbling-strike',
        name: '蹒跚打击',
        englishName: 'Hobbling Strike',
        level: 8,
        kind: 'passive',
        summary: '每回合一次，武器命中后迫使目标力量豁免否则倒地。',
        description: '8 级起，你能将神圣能量注入武器打击：每个你的回合一次，当你以武器攻击命中生物时，目标必须进行一次对抗你法术豁免 DC 的力量豁免，否则应击倒地。当你到达 14 级时，豁免失败的目标速度还会减半，直至你的下个回合开始。',
      },
      {
        slug: 'duty-over-death',
        name: '责不容死',
        englishName: 'Duty Over Death',
        level: 17,
        kind: 'passive',
        summary: '60 尺内盟友生命值归零时保持清醒并回复半血；每休一次。',
        description: '17 级起，你可以运用你的力量将伙伴自死亡中拉回：当一名位于你 60 尺内、你可见的盟友生命值降至 0 且没有被直接杀死时，它保持清醒并恢复等于其生命值上限一半的生命值。你处于失能状态期间无法使用该特性；此特性一经使用，直至你完成短休或长休都无法再次使用。',
      },
    ],
  },

  // ===== 牧师 cleric：暗影领域 =====
  {
    slug: 'shadow',
    classSlug: 'cleric',
    name: '暗影领域',
    englishName: 'Shadow Domain',
    summary: '拥抱笼罩万物之黑暗的领域，操控着区分光明与黑暗的灰色瞬间。暗影领域的牧师行事诡秘，频繁更换效忠对象并偏好秘密工作，擅长隐匿、暗影束缚与强化戏法。',
    features: [
      {
        slug: 'shadow-domain-spells',
        name: '暗影领域法术',
        englishName: 'Shadow Domain Spells',
        level: 1,
        kind: 'resource',
        summary: '按等级获得常备领域法术，不占用每日准备上限。',
        description: '1 级起，你获得一批始终准备的领域法术，且不占据你每日可以准备的法术上限：1 级获得灾祸术与虚假生命，3 级获得目盲术／耳聋术与黑暗术，5 级获得闪烁术与恐惧术，7 级获得艾伐黑触手与高等隐形术，9 级获得寒冰锥与托梦术。',
      },
      {
        slug: 'cover-of-night',
        name: '夜幕将临',
        englishName: 'Cover of Night',
        level: 1,
        kind: 'passive',
        summary: '获得隐匿熟练与 60 尺黑暗视觉，黑暗中可附赠躲藏。',
        description: '1 级选择该领域时，你获得隐匿技能熟练与 60 尺黑暗视觉；若你已拥有黑暗视觉，其范围增加 30 尺。此外，当你身处微光光照或黑暗中时，你能够以附赠动作执行躲藏。前两项为常驻收益，躲藏能力则需消耗你的附赠动作。',
      },
      {
        slug: 'lengthen-shadow',
        name: '阴影延展',
        englishName: 'Lengthen Shadow',
        level: 1,
        kind: 'passive',
        summary: '影子可代你施展触碰法术，触及距离延长至 15 尺。',
        description: '1 级起，你可以操纵影子来延长你的触及范围：当你施展施法距离为触碰的法术时，你的影子可以如同你一般施展该法术，目标必须位于你 15 尺内且你必须能看见目标。即使你所在的区域没有影子，你也可以使用此特性。该效果不消耗额外动作或资源。',
      },
      {
        slug: 'shadow-grasp',
        name: '引导神力：影之擒缚',
        englishName: 'Channel Divinity: Shadow Grasp',
        level: 2,
        kind: 'action',
        summary: '引导神力：动作令 30 尺内目标被自身影子束缚或擒抱。',
        description: '2 级起，你能够令生物的影子转而攻击它自身：以一个动作，选择一名位于你 30 尺内、你可见的生物，该生物必须进行一次力量豁免。豁免失败则该生物被影子束缚，直至你的下个回合结束；豁免成功则其被影子擒抱，直至你的下个回合结束。即使目标所在的区域没有它的影子，你也可以使用此特性。',
      },
      {
        slug: 'fade-to-black',
        name: '隐匿于暗',
        englishName: 'Fade to Black',
        level: 6,
        kind: 'bonus-action',
        summary: '微光或黑暗中附赠动作隐形 1 分钟，次数等于熟练加值。',
        description: '6 级起，你可以将自身隐藏在阴影之中：当你身处微光光照或黑暗中时，以一个附赠动作，你可以魔法地隐形 1 分钟；若你发动攻击或施展法术，此效应提前结束。你能够使用此特性的次数等于你的熟练加值，当你完成长休时重获所有已使用的次数。',
      },
      {
        slug: 'potent-spellcasting',
        name: '强力施法',
        englishName: 'Potent Spellcasting',
        level: 8,
        kind: 'passive',
        summary: '施展牧师戏法造成伤害时，额外加上感知调整值。',
        description: '8 级起，你施展牧师戏法造成伤害时，可以再加上你的感知调整值。该加值对任何造成伤害的牧师戏法都生效，属于常驻增益，不需要动作、也不需要消耗任何资源。',
      },
      {
        slug: 'army-of-shadow',
        name: '暗影军团',
        englishName: 'Army of Shadow',
        level: 17,
        kind: 'passive',
        summary: '使用影之擒缚时可同时影响等于熟练加值名生物。',
        description: '17 级起，你可以同时操纵多个影子：当你使用引导神力：影之擒缚时，你可以影响等于你熟练加值数量的生物，每名目标各自进行力量豁免并结算束缚或擒抱。该增强不需要额外消耗引导神力的使用次数，也没有额外动作需求。',
      },
    ],
  },

  // ===== 野蛮人 barbarian：噬影徒 =====
  {
    slug: 'shade-devourer',
    classSlug: 'barbarian',
    name: '噬影徒',
    englishName: 'Shadow Gnawer',
    summary: '影域的黑暗能量会腐化它所触及的一切，而噬影徒故意吞噬这股原始暗影力量并将其注入体内，由此展现强大的魔法力量。有人为保护他人吸收有害暗影魔法，有人则单纯无法抗拒这份诱惑。',
    features: [
      {
        slug: 'shadow-smoke',
        name: '暗影之霾',
        englishName: 'Shadow Smoke',
        level: 3,
        kind: 'passive',
        summary: '狂暴期间散发 10 尺影霾，其中生物下次攻击具有劣势。',
        description: '3 级起，你狂暴期间会散发出暗影之霾，影霾充斥你 10 尺范围。任何在影霾中开始其回合的生物（你除外）的下一次攻击检定具有劣势。该效果随狂暴自动生效，不需要动作，也不消耗额外资源。',
      },
      {
        slug: 'creeping-fog',
        name: '蔓延之雾',
        englishName: 'Creeping Fog',
        level: 6,
        kind: 'action',
        summary: '以动作传送至多 60 尺，可在传送前后各攻击一次。',
        description: '6 级起，你可以暴散成一片原始暗影的薄雾，然后在其他地方重组：以一个动作，你魔法性地传送至多 60 尺，连同你穿着或携带的任何装备，至一处你可见的未占据空间。你可以在传送前或传送后发动一次近战攻击。',
      },
      {
        slug: 'consume-darkness',
        name: '吞噬众暗',
        englishName: 'Consume Darkness',
        level: 10,
        kind: 'bonus-action',
        summary: '狂暴中于微光或黑暗下以附赠动作回血，每休一次。',
        description: '10 级起，狂暴期间你可以吞噬暗影来恢复活力：若你身处微光光照或黑暗下，你能够以一个附赠动作恢复生命值，数值等于 1d12 + 你的体质调整值；并在该次狂暴的持续时间内（至多 1 分钟），于每个你的回合开始时恢复 1 点生命值。此特性一经使用，直至你完成短休或长休都无法再次使用。',
      },
      {
        slug: 'corrosive-haze',
        name: '腐蚀雾霭',
        englishName: 'Corrosive Haze',
        level: 14,
        kind: 'passive',
        summary: '影霾强化：敌对生物进入或停留须体质豁免否则目盲。',
        description: '14 级起，你的暗影之霾的效果更加强大：任何进入或在影霾中开始其回合的敌对生物必须成功通过一次体质豁免，否则陷入目盲，直至其下个回合开始。豁免 DC 等于 8 + 你的熟练加值 + 你的体质调整值。不依赖视觉的生物免疫此效应。',
      },
    ],
  },

  // ===== 魔契师 warlock：悲伤之母 =====
  {
    slug: 'sorrow',
    classSlug: 'warlock',
    name: '悲伤之母',
    englishName: 'Mother of Sorrows',
    summary: '普世的苦难催生出名为「悲伤之母」的神秘存在，与她结下契约的魔契师试图传播她恶毒的报复。她的赠礼赋予契约者毒素与悲伤之力，用来替她承受过的苦难复仇。',
    features: [
      {
        slug: 'expanded-spell-list',
        name: '扩展法术列表',
        englishName: 'Expanded Spell List',
        level: 1,
        kind: 'resource',
        summary: '每个环阶新增两道可选法术，仍须按规则学习。',
        description: '1 级起，当你学习魔契师法术时，「悲伤之母」为你提供扩展法术列表：一环加入侦测毒性和疾病与致伤术，二环加入衰弱射线与沉默术，三环加入臭云术与汲血之触，四环加入高等隐形术与魅影杀手，五环加入死云术与疫病术。这些法术只是加入你的可选范围，仍需按正常规则学习与施展。',
      },
      {
        slug: 'poison-soul',
        name: '毒之魂',
        englishName: 'Poison Soul',
        level: 1,
        kind: 'passive',
        summary: '1 级起获得毒素亲和：你造成的毒素伤害无视抗性与免疫。',
        description: '1 级起，你获得超自然的毒素亲和力：你造成的毒素伤害忽视抗性和免疫。该效果常驻生效，不需要动作或消耗，使你的毒素伤害不会被目标的抗性或免疫削减。',
      },
      {
        slug: 'venomous-mark',
        name: '猛毒印',
        englishName: 'Venomous Mark',
        level: 1,
        kind: 'bonus-action',
        summary: '附赠动作诅咒 30 尺内目标，法术攻击命中追加 1d6 毒素。',
        description: '同样 1 级起，你能以一个附赠动作诅咒 30 尺内你可见的一名生物，持续 1 分钟；目标或你死亡、或你失能时提前结束。期间每当你以法术攻击命中目标，它额外受到 1d6 毒素伤害（同一法术多次攻击也只造成一次）。若目标在诅咒结束前生命值归 0，你能在随后的回合以附赠动作诅咒新生物；任何时间只有一名生物受影响。',
      },
      {
        slug: 'sickening-revenge',
        name: '病态报偿',
        englishName: 'Sickening Revenge',
        level: 6,
        kind: 'reaction',
        summary: '受伤时以反应毒害伤害者，豁免失败则中毒；每休一次。',
        description: '6 级起，你可以对伤害你的生物进行复仇：当你受到伤害时，你能够以反应毒害伤害你的生物，触发者必须进行一次对抗你魔契师法术豁免 DC 的体质豁免，否则陷入中毒，持续 1 分钟，并可在其每个回合结束时重复豁免，成功则终止该效应。此特性一经使用，直至你完成短休或长休都无法再次使用。',
      },
      {
        slug: 'dark-inoculation',
        name: '黑暗疫苗',
        englishName: 'Dark Inoculation',
        level: 10,
        kind: 'passive',
        summary: '10 级起毒魔法注入体内：免疫疾病、毒素伤害与中毒。',
        description: '10 级起，你的毒魔法已经注入体内：你免疫疾病，免疫毒素伤害，并免疫中毒状态。这些免疫都是常驻效果，不需要动作或消耗，也不会因休息或状态变化而失去。',
      },
      {
        slug: 'touch-of-sorrow',
        name: '悲伤之触',
        englishName: 'Touch of Sorrow',
        level: 14,
        kind: 'passive',
        summary: '攻击命中时可令目标感知豁免，失败则麻痹中毒 24 小时。',
        description: '14 级起，当你以攻击命中生物时，你能够以此特性将你的悲伤注入目标：目标必须进行一次感知豁免，失败则陷入麻痹和中毒，持续 24 小时。生物将维持麻痹状态，直至其受到任何伤害或不再处于中毒状态。你必须完成短休或长休才能再次使用该特性。',
      },
    ],
  },
]

/** §5435：长休仪式后只保留本次选定的暗影效果，临时环境和战斗条件由玩家结算。 */
export const ebonTidesShadowBindOptions2014: readonly RuleOption[] = [
  { id: 'tp-ebt-rogue-shadowbound-shadow-bind-step', name: '阴影传送',
    description: '长休期间在非魔法黑暗中冥想至少1小时后选定；持续24小时或再次举行仪式前。身处微光或黑暗时，移动中可传送至多速度一半到可见的同样光照条件的空位，随后敏捷（隐匿）检定有优势直至本回合结束。',
    status: 'selectable', sourceIds: EBON_TIDES },
  { id: 'tp-ebt-rogue-shadowbound-shadow-bind-cover', name: '临时半身掩护',
    description: '长休期间在非魔法黑暗中冥想至少1小时后选定；持续24小时或再次举行仪式前。身处微光或黑暗并移动至少速度一半时，获得半身掩护（AC及敏捷豁免+2）直至下回合开始，手动结算。',
    status: 'selectable', sourceIds: EBON_TIDES },
  { id: 'tp-ebt-rogue-shadowbound-shadow-bind-cold', name: '武器寒冷伤害',
    description: '长休期间在非魔法黑暗中冥想至少1小时后选定；持续24小时或再次举行仪式前。近战或远程武器攻击命中时，每个自己的回合一次，可额外造成等于熟练加值的寒冷伤害。',
    status: 'selectable', sourceIds: EBON_TIDES },
]

// §5429—5430、5432—5439。相同的特性键按父职业与子职区分，避免跨条目授予。
const short = { resource: { recovery: 'short-rest', maxByLevel: Array(20).fill(1) } } as const
const wis = { resource: { recovery: 'long-rest', maxFromAbility: { ability: 'wis', minimum: 1 } } } as const
const effects: Readonly<Record<string, Partial<SubclassFeature>>> = {
  'bard/shadow/night-music': short,
  'druid/shadow/dark-servant': wis,
  'druid/shadow/darkness-falls': short,
  'monk/oracle/wise-words': { fixedSkillProficiencies: ['skill-performance', 'skill-persuasion'] },
  'monk/oracle/blessed-chosen': { resource: { recovery: 'long-rest', maxByLevel: Array(20).fill(1) } },
  'rogue/shadowbound/shadow-bind': { requiresChoice: true, optionalChoice: true, minSelections: 0, maxSelections: 1, optionIds: ebonTidesShadowBindOptions2014.map(option => option.id) },
  'rogue/shadowbound/black-magic': { grantedSpells: [{ spellId: 'spell-2014-darkness', freeCastings: 3, recovery: 'long-rest', alwaysPrepared: false }] },
  'rogue/shadowbound/shadow-grasp': short,
  'cleric/secrecy/blessed-chosen': wis,
  'cleric/secrecy/bonus-proficiencies': { fixedSkillProficiencies: ['skill-persuasion'], weaponTraining: { categories: ['martial'] } },
  'cleric/secrecy/fighting-pit': wis,
  'cleric/secrecy/duty-over-death': short,
  'cleric/shadow/cover-of-night': { fixedSkillProficiencies: ['skill-stealth'] },
  'cleric/shadow/fade-to-black': { resource: { recovery: 'long-rest', usesProficiencyBonus: true, maxByLevel: Array.from({ length: 20 }, (_, i) => 2 + Math.floor(i / 4)) } },
  'barbarian/shade-devourer/consume-darkness': short,
  'warlock/sorrow/sickening-revenge': short,
  'warlock/sorrow/touch-of-sorrow': short,
}
const spells = (list: string) => list.split(' ').map(id => 'spell-2014-' + id)
const higherShadow = { 5: spells('blink fear'), 7: spells('evard-s-black-tentacles greater-invisibility'), 9: spells('cone-of-cold dream') }
const prepared: Readonly<Record<string, NonNullable<SubclassRule['alwaysPreparedSpellIdsByLevel']>>> = {
  'druid/shadow': { 2: spells('bane false-life'), 3: spells('darkness darkvision'), ...higherShadow },
  'cleric/shadow': { 1: spells('bane false-life'), 3: spells('blindness-deafness darkness'), ...higherShadow },
  'cleric/secrecy': { 1: spells('command hunter-s-mark'), 3: spells('calm-emotions warding-bond'), 5: spells('beacon-of-hope spirit-guardians'), 7: spells('death-ward guardian-of-faith'), 9: spells('hallow rary-s-telepathic-bond') },
}

export const ebonTidesSubclasses2014: readonly SubclassRule[] = seeds.map((seed) => {
  const id = `subclass-2014-tp-ebt-${seed.classSlug}-${seed.slug}`
  const features: readonly SubclassFeature[] = seed.features.map((feature) => ({
    id: `tp-ebt-${seed.classSlug}-${seed.slug}-${feature.slug}`,
    subclassId: id,
    name: feature.name,
    englishName: feature.englishName,
    level: feature.level,
    summary: feature.summary,
    description: feature.description,
    kind: feature.kind,
    ...effects[seed.classSlug + '/' + seed.slug + '/' + feature.slug],
    status: 'selectable',
    sourceIds: EBON_TIDES,
  }))
  return {
    id,
    classId: `class-2014-${seed.classSlug}`,
    ruleset: '5e-2014',
    name: seed.name,
    englishName: seed.englishName,
    selectionLevel: SELECTION_LEVELS[seed.classSlug] ?? 3,
    summary: seed.summary,
    status: 'selectable',
    availability: 'player',
    sourceIds: EBON_TIDES,
    features,
    alwaysPreparedSpellIdsByLevel: prepared[seed.classSlug + '/' + seed.slug],
    spellbookSpellIds: seed.slug === 'sorrow' ? spells('detect-poison-and-disease inflict-wounds ray-of-enfeeblement silence stinking-cloud vampiric-touch greater-invisibility phantasmal-killer cloudkill contagion') : undefined,
  }
})
