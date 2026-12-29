import { equipment2024 } from '@/rules/data/equipment-2024'
import type { RuleOption, BackgroundRule, ChoiceCheckpoint, ClassFeature, FeatRule, SpellRule } from '@/types/rules'

const sourceIds = ['source-2024-tp-exploring-eberron'] as const
const artificer = 'class-2024-efa-artificer'
const bard = 'class-2024-bard'
const wizard = 'class-2024-wizard'
const sorcerer = 'class-2024-sorcerer'

// §4919
function spell(slug: string, name: string, englishName: string, classIds: string[], school: string,
  range: string, components: string, duration: string, description: string, level = 0): SpellRule {
  return {
    id: 'spell-2024-tp-ee-' + slug, ruleset: '5e-2024', name, englishName, classIds, school, level,
    ritual: false, castingTime: '动作', range, components, duration, concentration: duration.startsWith('专注'),
    summary: description, description, status: 'selectable', sourceIds,
  }
}

export const eeSpells = [
  spell('aundairs-silent-sanctum', '安黛尔的沉默密室', "Aundair's Silent Sanctum", [artificer, bard, sorcerer, wizard],
    '幻术', '自身', 'S', '专注，最多 1 分钟', '跨越身边 5 尺光环听声时察觉有劣势，抵抗来自另一侧且依赖听觉的效应时豁免有优势。'),
  spell('force-blast', '力能爆', 'Force Blast', [artificer, sorcerer, wizard], '塑能', '180 尺', 'V、S', '立即',
    '以远程法术攻击生物或物件，命中造成 1d8 力场伤害，5、11、17 级各增加 1d8。'),
  spell('magecraft', '魔艺术', 'Magecraft', [artificer, bard, wizard], '预言', '自身', 'V、S、M（工匠或草药工具）',
    '专注，最多 1 分钟', '指定一种工匠或草药工具。用该工具执行操作动作时，属性检定加 1d6。'),
  spell('concussive-burst', '震荡冲击', 'Concussive Burst', [sorcerer, wizard], '塑能', '60 尺', 'V、S', '1 轮',
    '半径 20 尺内体质豁免失败者受 2d4 力场伤害并耳聋至你下回合结束，成功只受半伤。每升一环增加 2d4。', 1),
]

const elf = ['species-2024-elf']
const warforged = ['species-2024-efa-warforged']
const kalashtar = ['species-2024-efa-kalashtar']
const dhakaan = ['species-2024-ee-ghaal-dar', 'species-2024-ee-guul-dar', 'species-2024-ee-golin-dar']

function feat(slug: string, name: string, englishName: string, description: string, requiredRaceIds: string[], abilities?: string[]): FeatRule {
  return {
    id: 'feat-2024-tp-ee-' + slug, name, englishName, ruleset: '5e-2024', description, detail: description,
    category: abilities ? 'general' : 'origin', tags: [abilities ? '通用' : '起源'], status: 'selectable', sourceIds,
    prerequisite: { requiredRaceIds, minimumLevel: abilities ? 4 : undefined },
    choices: abilities ? abilityChoices(abilities) : undefined,
  }
}

function abilityChoices(abilities: string[]) {
  return [{
      id: 'ability', title: '属性提升', description: '选择一项属性提高 1 点，至多 20。', minSelections: 1, maxSelections: 1,
      optionIds: abilities.map(key => 'feat-bonus-' + key + '-1'), abilityBonus: 1, abilityCap: 20,
  }]
}

export const eeToolOptions: RuleOption[] = equipment2024.filter(item => item.category === 'tool').map(item => ({
  id: 'ee-tool-' + item.id, name: item.name, description: item.description, sourceIds, status: 'selectable',
}))

// §4926、4931。保留两项既有背景授予的 ID。
export const eeFeats: readonly FeatRule[] = [
  { ...feat('aereni-expertise', '艾伦诺专精', 'Aereni Expertise', '选择一项技能，同时获得熟练和专精。', elf),
    choices: [{ id: 'expertise', title: '艾伦诺专精', description: '选择一项技能。', candidateKind: 'all-skills',
      optionIds: [], minSelections: 1, maxSelections: 1, grantsExpertise: true }] },
  { ...feat('envoy-specialist', '特使专员', 'Envoy Specialist', '任选一种工具获得熟练，再集成一种熟练工具。有空手时可使用，相关检定加 1d4。', warforged),
    choices: [
      { id: 'tool', title: '特使专员 · 工具熟练', description: '选择一种工具获得熟练。', optionIds: eeToolOptions.map(o => o.id), minSelections: 1, maxSelections: 1 },
      { id: 'integrated', title: '特使专员 · 集成工具', description: '选择一种你已熟练的工具，可与新获得的工具相同。其他熟练来源请与 DM 核对。', optionIds: eeToolOptions.map(o => o.id), minSelections: 1, maxSelections: 1 },
    ] },
  feat('kheshdar-training', '静默训练', "Khesh’dar Training", '获得隐匿熟练与专精，躲藏检定 DC 降至 10。', dhakaan),
  feat('thoughtsinger', '念歌者', 'Thoughtsinger', '共享心灵链接中的信息，允许成员互相通信，并可远距离协助盟友攻击。', kalashtar),
  feat('uul-dhakaan', '达坎之梦', 'Uul Dhakaan', '获得心灵伤害抗性，在清醒梦中与导师联系。长休后的线索由 DM 决定。', dhakaan),
  feat('aereni-half-life', '艾伦诺半生者', 'Aereni Half-Life', '死亡豁免有优势，抵抗暗蚀与光耀伤害。法术的暗蚀伤害可以改为光耀。', elf, ['int', 'wis']),
  feat('changeling-metamorphosis', '幻身易形', 'Changeling Metamorphosis', '护甲等级 +1。每次变形可选水生、60 尺黑暗视觉或可用敏捷的 1d6 天生武器。', ['species-2024-efa-changeling'], ['con', 'dex']),
  feat('juggernaut-plating', '金刚护甲', 'Juggernaut Plating', '活着时身穿的护甲不能被非自愿效应指定。所受重击改为普通命中。', warforged, ['str', 'con']),
  { ...feat('quori-bond', '梦灵链接', 'Quori Bond', '谱系的技能检定 +1d4 与常备法术（长休免费一次，使用所提升属性）：杜乌洛拉威吓与疯狂冠冕，哈沙拉克游说与暗示术，卡拉拉克察觉与心灵尖刺，特苏科拉威吓与心灵伤害版粉碎音波。', kalashtar, ['int', 'wis', 'cha']),
    choices: [...abilityChoices(['int', 'wis', 'cha']), {
        id: 'lineage', title: '梦灵谱系', description: '杜乌洛拉选疯狂冠冕，哈沙拉克选暗示术，卡拉拉克选心灵尖刺，特苏科拉选粉碎音波。',
        minSelections: 1, maxSelections: 1, optionIds: ['spell-2024-crown-of-madness', 'spell-2024-suggestion', 'spell-2024-mind-spike', 'spell-2024-shatter'],
        spellGrant: { alwaysPrepared: true, freeCastings: 1, recovery: 'long-rest' as const },
    }] },
  feat('superior-shifting', '进阶化形', 'Superior Shifting', '回合开始可直接化形，持续 10 分钟。增加一次化形上限，短休恢复一次，长休回满。', ['species-2024-efa-shifter'], ['str', 'dex', 'wis']),
]

export function eeReplacement(background: BackgroundRule | undefined, raceId: string | undefined,
  enabled: readonly string[] | undefined, feats: readonly FeatRule[]): ChoiceCheckpoint | undefined {
  if (!background?.originFeatId || background.originFeatOptions?.length || background.originFeatChoices?.count
    || !enabled?.includes(sourceIds[0])) return
  const optionIds = feats.filter(f => f.sourceIds.includes(sourceIds[0]) && f.category === 'origin'
    && f.id !== background.originFeatId && (!f.prerequisite?.requiredRaceIds || f.prerequisite.requiredRaceIds.includes(raceId ?? ''))).map(f => f.id)
  if (optionIds.length) return {
    id: background.id + '-ee-replacement', level: 1, step: 'timeline', kind: 'feat', title: '可选替换背景起源专长',
    description: '须经 DM 许可。留空保留原背景专长。', required: false, minSelections: 0, maxSelections: 1, optionIds,
  }
}

// §4913
function capstone(slug: string, name: string, englishName: string, description: string): ClassFeature & { owner: string } {
  const partner = slug === 'forge-adept' || slug === 'maverick'
  return {
    id: 'ee-capstone-' + slug, level: 20, classId: artificer, name, englishName, description, summary: description,
    owner: 'subclass-2024-' + (partner ? 'tp-ee-' : '') + 'efa-artificer-' + slug,
    kind: 'passive', status: 'selectable', sourceIds,
    resource: slug === 'alchemist' ? undefined : slug === 'forge-adept'
      ? { maxFromAbility: { ability: 'int', minimum: 1 }, recovery: 'long-rest' }
      : { maxByLevel: [1], recovery: 'long-rest' },
  }
}

export const eeCapstones = [
  capstone('alchemist', '完美灵药', 'Perfected Elixirs', '长休制作灵药时额外得到万能与元气各一瓶。前者恢复全部生命并清除状态或复活一小时内死者，后者提供 8 小时韧性、气魄及 50 尺飞行。'),
  capstone('armorer', '充能超载', 'Overcharge', '魔法动作释放长 100 尺宽 15 尺射线，造成 30d6 伤害，敏捷豁免成功减半。依装甲型号分别造成力场、雷鸣或闪电伤害。'),
  capstone('artillerist', '注能炮台', 'Infused Cannon', '魔法动作令一至两座炮台各选一次 5d6 火焰锥、5d6 力场爆发或近距恢复 25 生命并解除指定状态。可消耗五环位重置。'),
  capstone('battle-smith', '钢铁尖兵', 'Steel Vanguard', '持铁匠工具以魔法动作强化守卫一分钟。每次多重攻击可撕扯四次，获得飞行、50 临时生命及无限奥能震荡。可消耗五环位重置。'),
  capstone('cartographer', '逍遥自在', 'Travel Anywhere', '持自制地图时施展异界之门免材料，长休免费一次，可精确定位，持续 10 分钟且伤害不打断专注。'),
  capstone('forge-adept', '传奇神兵', 'Weapon of Legend', '持强锋之刃时战争灵光常驻，敌人在其中开始回合时承受额外伤害。附赠动作可转换类型或消耗次数提升至 2d6 一分钟。'),
  capstone('maverick', '惊世奇才', 'Improved Genius', '以魔法动作直接施展一道至多八环的法术，免除施法要求。'),
]

export function eeCapstoneFor(classId: string, subclassId: string | undefined, enabled?: readonly string[]) {
  if (classId === artificer && enabled?.includes(sourceIds[0]) && enabled.includes('source-2024-efa'))
    return eeCapstones.find(f => f.owner === subclassId)
}
