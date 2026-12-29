import type { RuleSource } from '@/types/character'

const source = (
  id: string,
  shortTitle: string,
  title: string,
  category: RuleSource['category'],
  options: { readonly contentKind?: RuleSource['contentKind']; readonly defaultEnabled?: boolean; readonly url?: string } = {},
): RuleSource => ({
  id,
  shortTitle,
  title,
  ruleset: '5e-2014',
  category,
  selectable: category === 'supplement',
  ...(options.contentKind ? { contentKind: options.contentKind } : {}),
  ...(options.defaultEnabled === false ? { defaultEnabled: false } : {}),
  ...(options.url ? { url: options.url } : {}),
})

/** 当前 5e-2014 可编辑规则仓库的全部出版来源。2024 来源必须留在旧草稿隔离边界之外。 */
export const sources2014: readonly RuleSource[] = [
  source('basic-rules-2014', 'Basic Rules', '2014 Basic Rules / SRD 5.1', 'core', { url: 'https://www.dndbeyond.com/sources/dnd/basic-rules-2014' }),
  source('phb-2014-index', 'PHB', '2014 玩家手册', 'core'),
  source('dmg-2014-index', 'DMG', '2014 地下城主指南', 'supplement'),
  source('eepc-2015-index', 'EEPC', '元素邪恶玩家伴侣', 'supplement', { url: 'https://media.wizards.com/2015/downloads/dnd/EE_PlayersCompanion.pdf' }),
  source('scag-2015-index', 'SCAG', '剑湾冒险者指南', 'supplement'),
  source('vgm-2016-index', 'VGM', '沃罗的怪物指南', 'supplement'),
  source('tortle-2017-index', 'Tortle', '龟人包', 'supplement', { url: 'https://www.dndbeyond.com/sources/tortle' }),
  source('xgte-2017-index', 'XGtE', '珊娜萨的万事指南', 'supplement'),
  source('toa-2017-index', 'ToA', '湮灭之墓', 'supplement', { contentKind: 'official' }),
  source('bgdia-2019-index', 'BGDiA', '博德之门：坠入阿弗纳斯', 'supplement', { contentKind: 'official' }),
  source('muk-index', 'Muk', '与穆克一起冒险', 'supplement', { contentKind: 'official' }),
  source('ggr-2018-index', 'GGR', '拉尼卡公会会长指南', 'supplement'),
  source('mtof-2018-index', 'MToF', '莫登凯恩的敌人全书', 'supplement'),
  source('llok-2018-index', 'LLoK', '夸力许的失落实验室', 'supplement'),
  source('erftlw-2019-index', 'ERftLW', '艾伯伦：战乱后的最后战争', 'supplement'),
  source('ai-2019-index', 'AI', '艾奎兹玄有限责任公司', 'supplement'),
  source('locathah-2019-index', 'LR', '洛卡鱼人的崛起', 'supplement', { contentKind: 'official' }),
  source('gos-2019-index', 'GoS', '盐沼怪谈', 'supplement'),
  source('mot-2020-index', 'MOT', '塞洛斯神话奥德赛', 'supplement'),
  source('idrotf-2020-index', 'IDRotF', '冰风谷：霜少女的雾凇', 'supplement'),
  source('egtw-2020-index', 'EGtW', '荒洲探险者指南', 'supplement'),
  source('tcoe-2020-index', 'TCoE', '塔莎的万事坩埚', 'supplement'),
  source('scc-2021-index', 'SCC', '斯翠海文：混沌课程', 'supplement'),
  source('vrgtr-2021-index', 'VRGtR', '范·里希滕的鸦阁指南', 'supplement'),
  source('ftd-2021-index', 'FTD', '费兹班的巨龙宝库', 'supplement'),
  source('twbtw-2021-index', 'WBtW', '巫光之外的狂野', 'supplement', { contentKind: 'official' }),
  source('dsotdq-2022-index', 'DSotDQ', '龙枪：龙后之影', 'supplement'),
  source('aag-2022-index', 'AAG', '星界冒险者指南', 'supplement'),
  source('motm-2022-index', 'MotM', '魔邓肯出品：多元宇宙的怪物', 'supplement', { contentKind: 'official' }),
  source('bigby-2023-index', 'Bigby', '毕格比的巨人荣光', 'supplement'),
  source('bmt-2023-index', 'BMT', '万象无常书', 'supplement'),
  source('sato-2023-index', 'SatO', '印记城与外域', 'supplement'),
  source('tp-ebon-tides-index', 'EBT', '黯潮之书', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-obojima-index', 'OBO', '胧忆岛', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-crooked-moon-index', 'CM', '歪曲之月', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-cthulhu-torchlight-index', 'CBT', '火炬光下的克苏鲁', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-valdas-spire-index', 'VSS', '瓦尔达的秘密尖塔', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-grim-hollow-guide-index', 'GHPG', '鬼魅幽谷玩家指南 · 族裔与特质', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-grim-hollow-index', 'GH', '鬼魅幽谷', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-drakkenheim-index', 'DoD', '德拉肯海姆', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-humblewood-index', 'HW', '谦卑林', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-blood-hunter-index', 'BH', '血猎手', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-illrigger-index', 'ILL', '邪狱使', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-taldorei-index', 'TAL', '塔尔多雷', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  source('tp-humblewood-tales-index', 'HWT', '谦卑林故事集', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  // ===== G2-E：第三方 2014 写法来源 =====
  source('tp-planshift-index', 'PS', '异界传送 Plane Shift', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  // ===== G3-I2：第三方子职普查新增来源（2014 写法）=====
  source('tp-griffin-saddlebag2-index', 'GSB2', '狮鹫的鞍中珍宝Ⅱ', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  // ===== G3-I3：第三方法术补录新增来源（该书 2024 侧来源为 `source-2024-tp-steinhardt`，两者 ID 独立）=====
  source('tp-steinhardt-index', 'SGtEH', '斯坦哈德的诡怖猎杀指南', 'supplement', { contentKind: 'third-party', defaultEnabled: false }),
  // 注：《花卉龙博考》经复核为 2024 版式（德鲁伊／魔契师子职自 3 级起），来源改登记在 `sources-2024.ts`，
  // 2014 注册表不再保留同名来源，以免同一本书跨两个规则集注册。
]

export const CORE_SOURCE_IDS = sources2014
  .filter((item) => item.category === 'core')
  .map((item) => item.id)

export const SELECTABLE_SOURCE_IDS = sources2014
  .filter((item) => item.selectable)
  .map((item) => item.id)

