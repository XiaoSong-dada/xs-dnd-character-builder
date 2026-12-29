import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)

describe('A06 狮鹫 §5147 多档位奇物及 §5151 神器', () => {
  it.each([
    ['abjurers-bangle', 'varies', 'none', ['非普通30、珍稀75、极珍稀120', '溢出由佩戴者承受', '永久失去魔法']],
    ['hoarders-haul', 'varies', 'none', ['250/500/750磅', 'DC13/15/16', '无/3d6/6d6', '悬浮高20尺']],
    ['masks-of-the-sacred-beasts', 'varies', 'required', ['1分钟改同调', '游泳30尺、屏息10分钟', '力量+2上限20', '7d8+30暗蚀', '至多一具受控木乃伊']],
    ['the-griffons-saddlebag', 'artifact', 'none', ['超载随机散落星光位面', '8充能黎明回1d6+2', '额外法术由DM授予', '两个鞍包互置会共同返回']],
  ] as const)('%s 正确同版索引与型号事实', (slug, rarity, attunement, facts) => {
    const item = get(slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity, status: 'index-only', magicItemCategory: 'wondrous', sourceIds: ['tp-griffin-saddlebag2-index'], attunement })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对恒定重量与神器充能', () => {
    expect(get('hoarders-haul')?.weightLb).toBe(5)
    expect(get('the-griffons-saddlebag')?.weightLb).toBe(3)
    expect(get('the-griffons-saddlebag')?.magicItemUsage).toEqual({ charged: true, consumable: false, recovery: ['dawn'] })
  })
})
