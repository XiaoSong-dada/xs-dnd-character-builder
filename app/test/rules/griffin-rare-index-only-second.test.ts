import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

describe('A06 §5150 狮鹫珍稀奇物索引第二组十一件', () => {
  it.each([
    ['dragonband', 'none', 'action', ['10d6', '青铜闪电', '银寒冷']],
    ['dune-cowl', 'none', 'varies', ['日照敏感', '60尺内意念控制', '7天冷却']],
    ['gi-of-shifting-seasons', 'conditional', 'varies', ['耗至少1气', '最低15', '日间户外+3']],
    ['golem-sapper', 'none', 'action', ['DC降2（最低10）', '每24小时未用恢复2']],
    ['homeroot', 'none', 'varies', ['DC15察觉', '树桩100生命值', '8小时修满']],
    ['homeward-boots', 'required', 'action', ['原法阵被清除则失败', '仍可重置目的地']],
    ['horatios-impossible-ship-in-a-bottle', 'none', 'varies', ['50×15尺', '10年', '原船货物']],
    ['lifes-flower-restorative', 'conditional', 'varies', ['10花', '耗3花恢复5生命值', '黎明恢复一次']],
    ['lightscreen-hover-boots', 'required', 'varies', ['最高10尺光墙', '下回合开始', '1d4小时冷却']],
    ['mourningsteel-war-banner', 'required', 'varies', ['20尺内召', 'DC25运动', '共享先攻']],
    ['nightmare-flask', 'none', 'action', ['每24小时一次', '不降至1以下', 'DC17感知']],
  ] as const)('%s 正确同版索引与手动事实', (slug, attunement, itemAction, facts) => {
    const item = griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity: 'rare', status: 'index-only', magicItemCategory: 'wondrous', attunement, itemAction, sourceIds: ['tp-griffin-saddlebag2-index'] })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对固定重量、义肢花朵充能和毁瓶消耗', () => {
    const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)
    expect(get('golem-sapper')?.weightLb).toBe(0.5)
    expect(get('horatios-impossible-ship-in-a-bottle')?.weightLb).toBe(1)
    expect(get('mourningsteel-war-banner')?.weightLb).toBe(7)
    expect(get('lifes-flower-restorative')?.magicItemUsage).toEqual({ charged: true, consumable: false, recovery: ['dawn'] })
    expect(get('nightmare-flask')?.magicItemUsage).toEqual({ charged: false, consumable: true, recovery: [] })
  })
})
