import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)

describe('A06 §5150 狮鹫珍稀奇物索引末十件', () => {
  it.each([
    ['orelias-tome-of-beast-familiars', 'conditional', 'varies', ['不占准备数', '2/3–4/5–6/7–8/9环', '额外材料10金币', '同调结束现有魔宠消失']],
    ['power-collar', 'none', 'varies', ['生命值上限加角色等级', '由其反应触发', '2天冷却']],
    ['shadow-tag', 'none', 'action', ['1000尺内', 'DC15魅力豁免', '50%原币重现']],
    ['sovereignseed-satchel', 'none', 'varies', ['黎明生成4颗', '旧种子黎明失效', '载重500磅']],
    ['torrdoks-magnificent-forgery', 'none', 'action', ['边长至多40尺', '24小时', '复制空间无门窗']],
    ['traitors-gauntlet', 'required', 'varies', ['1d8暗蚀', '脱手失效', '不能协助']],
    ['voyage-collar', 'none', 'varies', ['未穿甲时AC+2', '至多8小时', '黎明恢复']],
    ['wayfinder-sphere', 'none', 'action', ['黑暗视觉100尺', '1里内地点', '阻挡时停止']],
    ['wind-up-merchant', 'none', 'action', ['3d12随机', '5分钟或售罄', '24小时后或出售、交易时消失']],
    ['wyrmling-wristlet', 'required', 'action', ['1d6+3颗', '召另一条即消失', '用尽珠子失去魔法']],
  ] as const)('%s 正确同版索引与手动事实', (slug, attunement, itemAction, facts) => {
    const item = get(slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity: 'rare', status: 'index-only', magicItemCategory: 'wondrous', attunement, itemAction, sourceIds: ['tp-griffin-saddlebag2-index'] })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对固定重量、项圈恢复及手链有限使用', () => {
    expect(get('torrdoks-magnificent-forgery')?.weightLb).toBe(20)
    expect(get('wayfinder-sphere')?.weightLb).toBe(5)
    expect(get('wind-up-merchant')?.weightLb).toBe(1)
    expect(get('voyage-collar')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: ['dawn'] })
    expect(get('wyrmling-wristlet')?.magicItemUsage).toEqual({ charged: true, consumable: false, recovery: [] })
  })
})
