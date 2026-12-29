import type { BackgroundFeature, BackgroundRule } from '@/types/rules'

// A02：章节号对应本地 2026.09.13 版索引。技能 ID 与物品 ID 分开，工具任选项使用装备库 ID。
export const artisanTools2014 = [
  'alchemists-supplies', 'brewers-supplies', 'calligraphers-supplies', 'carpenters-tools', 'cartographers-tools',
  'cobblers-tools', 'cooks-utensils', 'glassblowers-tools', 'jewelers-tools', 'leatherworkers-tools', 'masons-tools',
  'painters-supplies', 'potters-tools', 'smiths-tools', 'tinkers-tools', 'weavers-tools', 'woodcarvers-tools',
]
export const carnivalTools2014 = ['disguise-kit', 'lute', 'bagpipes', 'drum', 'dulcimer', 'flute', 'horn', 'lyre', 'pan-flute', 'shawm', 'viol']

interface Entry {
  slug: string
  name: string
  englishName: string
  source: string
  skills: string[]
  languages: number
  tools?: string[]
  optionalTools?: string[]
  restrictedLanguages?: string[]
  expandedSpellPool?: string[]
  summary: string
  equipment: string
  feature: [string, string, string]
  classes: string[]
}

const entries: Entry[] = [
  { // §2961 析米克联合，背景段与公会法术表
    slug: 'simic-scientist', name: '析米克科学家', englishName: 'Simic Scientist', source: 'ggr-2018-index',
    skills: ['arcana', 'medicine'], languages: 2, classes: ['wizard', 'druid'],
    summary: '奥秘、医药，两门语言。施法职业可使用析米克公会扩展法术表。',
    equipment: '公会徽章、研究笔记、书写用品、研究样本、油与酸、普通服装、10 GP。',
    feature: ['研究者', 'Researcher', '遇到魔法或科学难题时，可向 DM 询问适合查阅的资料或专家。能否取得答案取决于调查过程。'],
    expandedSpellPool: [
      'acid-splash', 'druidcraft', 'detect-poison-and-disease', 'expeditious-retreat', 'jump', 'alter-self',
      'enhance-ability', 'enlarge-reduce', 'gaseous-form', 'water-breathing', 'wind-wall', 'freedom-of-movement',
      'polymorph', 'creation',
    ].map(id => 'spell-2014-' + id),
  },
  { // §3333
    slug: 'faceless', name: '假面人', englishName: 'Faceless', source: 'bgdia-2019-index',
    skills: ['deception', 'intimidation'], tools: ['tool-disguise-kit'], languages: 1, classes: ['rogue', 'bard'],
    summary: '欺瞒、威吓，熟练易容工具，任选一门语言。',
    equipment: '易容工具、戏服、10 GP。',
    feature: ['双重人格', 'Dual Personalities', '以公开身份掩护真实经历。若有人目睹你切换身份，或掌握了两者的联系，伪装效果由 DM 裁定。'],
  },
  { // §3373，§3378 为生物数据卡
    slug: 'witchlight-hand', name: '巫光雇工', englishName: 'Witchlight Hand', source: 'twbtw-2021-index',
    skills: ['performance', 'sleight-of-hand'], optionalTools: carnivalTools2014, languages: 1, classes: ['bard', 'rogue'],
    summary: '表演、巧手，任选易容工具或一种乐器，另选一门语言。',
    equipment: '易容工具或乐器、纸牌、制服或戏服、妖精荒野饰品、8 GP。',
    feature: ['嘉年华班底', 'Carnival Fixture', '在巫光嘉年华可享简朴食宿，并在不干扰演出的前提下免费参观。可与 DM 商定一名在园内陪伴你的朋友。'],
  },
  { // §3557
    slug: 'anthropologist', name: '人类学家', englishName: 'Anthropologist', source: 'toa-2017-index',
    skills: ['insight', 'religion'], languages: 2, classes: ['cleric', 'bard'],
    summary: '洞悉、宗教，两门语言。善于观察陌生文化。',
    equipment: '日记、墨水与笔、旅行服装、纪念饰品、10 GP。',
    feature: ['老练的语言学家', 'Adept Linguist', '观察陌生类人生物彼此交流至少一天后，可借助词语和手势做基本沟通。此能力不会永久增加语言熟练。'],
  },
  { // §3596
    slug: 'archaeologist', name: '考古学家', englishName: 'Archaeologist', source: 'toa-2017-index',
    skills: ['history', 'survival'], optionalTools: ['cartographers-tools', 'navigators-tools'], languages: 1, classes: ['ranger', 'wizard'],
    summary: '历史、求生，制图或领航工具任选一项，另选一门语言。',
    equipment: '遗迹地图匣、牛眼提灯、矿镐、旅行服装、铲子、双人帐篷、出土饰品、25 GP。',
    feature: ['历史学识', 'Historical Knowledge', '能辨识遗迹的用途和已知建造族群，并为年代超过一世纪的艺术品估价。细节由 DM 提供。'],
  },
  { // §4792
    slug: 'reformed-cultist', name: '前邪教徒', englishName: 'Reformed Cultist', source: 'tp-taldorei-index',
    skills: ['deception', 'religion'], languages: 1, classes: ['warlock', 'cleric'],
    summary: '欺瞒、宗教，一门语言。第三方背景，需 DM 同意。',
    equipment: '旧教派圣徽、祭袍、普通服装、15 GP。',
    feature: ['堕落教义', 'Fell Teachings', '选定一位过去信奉的叛神并记入笔记。回忆该信仰的教义时，智力（宗教）检定有优势，由 DM 判断是否适用。'],
  },
  { // §5857
    slug: 'celebrity-adventurers-scion', name: '名人冒险家的子孙', englishName: "Celebrity Adventurer's Scion", source: 'ai-2019-index',
    skills: ['perception', 'performance'], tools: ['tool-disguise-kit'], languages: 2, classes: ['bard', 'rogue'],
    summary: '察觉、表演，熟练易容工具，任选两门语言。',
    equipment: '易容工具、高档服装、30 GP。',
    feature: ['攀亲带故', 'Name Dropping', '有机会借助家族声望获得熟人引荐、食宿或小额帮助。具体回应由 DM 决定。'],
  },
  { // §5872
    slug: 'plaintiff', name: '起诉人', englishName: 'Plaintiff', source: 'ai-2019-index',
    skills: ['medicine', 'persuasion'], optionalTools: artisanTools2014, languages: 1, classes: ['bard', 'cleric'],
    summary: '医药、游说，任选一种工匠工具与一门语言。',
    equipment: '一套工匠工具、高档服装、20 GP。',
    feature: ['法律术语', 'Legalese', '熟悉当地法律程序，可尝试以专业用语说服或唬住外行。具体检定和结果由 DM 裁定。'],
  },
  { // §5924
    slug: 'haunted-one', name: '噩梦缠身', englishName: 'Haunted One', source: 'vrgtr-2021-index',
    skills: ['arcana', 'investigation', 'religion', 'survival'], languages: 2, classes: ['warlock', 'ranger'],
    restrictedLanguages: ['深渊语', '天界语', '深潜语', '龙语', '炼狱语', '原初语', '木族语', '地底通用语'],
    summary: '奥秘、调查、宗教、求生中选两项。两门语言中至少一门须符合限定列表。',
    equipment: '怪物猎手套装、恐怖饰品、普通服装、1 SP。',
    feature: ['黑暗之心', 'Heart of Darkness', '你的经历使普通人愿意在自身安全允许时提供帮助，甚至共同面对威胁。能争取到哪些支持由 DM 判断。'],
  },
  { // §5932
    slug: 'investigator', name: '调查员', englishName: 'Investigator', source: 'vrgtr-2021-index',
    skills: ['insight', 'investigation', 'perception'], tools: ['tool-disguise-kit', 'tool-thieves-tools'], languages: 0, classes: ['rogue', 'ranger'],
    summary: '洞悉、调查、察觉中选两项，熟练易容和盗贼工具。',
    equipment: '放大镜、旧案证物、普通服装、10 GP。',
    feature: ['官方调查', 'Official Inquiry', '调查案件时可尝试接触有关人员、进入相关地点或请人传话。实际权限和阻碍由 DM 判断。'],
  },
]

export const additionalBackgrounds2014: readonly BackgroundRule[] = entries.map(entry => {
  const skills = entry.skills.map(id => 'skill-' + id)
  return {
    id: 'background-2014-' + entry.slug, name: entry.name, englishName: entry.englishName, ruleset: '5e-2014',
    status: 'implemented', sourceIds: [entry.source], variantIds: [], summary: entry.summary,
    description: [entry.summary, entry.feature[0] + '。' + entry.feature[2], '起始装备含' + entry.equipment].join(''),
    featureName: entry.feature[0], skillIds: skills.length === 2 ? skills : [],
    skillChoices: skills.length > 2 ? { count: 2, optionIds: skills } : undefined,
    toolIds: entry.tools ?? [], languageChoices: entry.languages, requiredLanguageOptions: entry.restrictedLanguages,
    toolChoices: entry.optionalTools ? { count: 1, optionIds: entry.optionalTools } : undefined,
    expandedSpellPool: entry.expandedSpellPool, recommendedClassIds: entry.classes.map(id => 'class-2014-' + id),
  }
})

export const additionalBackgroundFeatures2014: readonly BackgroundFeature[] = [
  ...entries.map((entry): BackgroundFeature => ({
    id: 'background-2014-' + entry.slug + '-feature', backgroundId: 'background-2014-' + entry.slug,
    name: entry.feature[0], englishName: entry.feature[1], summary: entry.feature[2], description: entry.feature[2],
    level: 1, kind: 'passive', status: 'implemented', sourceIds: [entry.source],
  })),
  {
    id: 'background-2014-simic-scientist-spells', backgroundId: 'background-2014-simic-scientist',
    name: '公会法术', englishName: 'Guild Spells', level: 1, kind: 'passive', status: 'implemented', sourceIds: ['ggr-2018-index'],
    summary: '施法或契约魔法职业可从析米克公会法术表选法术。',
    description: '各施法职业按各自能使用的环阶获得额外候选，仍须按职业规则选择、抄录或准备。',
  },
]
