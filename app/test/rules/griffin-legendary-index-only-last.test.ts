import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)

describe('A06 §5146 狮鹫传说奇物索引末七件', () => {
  it.each([
    ['life-turner', 'none', 'reaction', ['不超其上限', '1年冷却', '保护3小时']],
    ['lightseers-gaze', 'conditional', 'varies', ['范围外目盲', '感知至少21', 'DC20魅力', '5d10心灵']],
    ['meta-mantle', 'conditional', 'varies', ['延迟3点', '紧急6点', '扩覆2点', '高+10尺']],
    ['quiver-of-elemental-chaos', 'required', 'bonus-action', ['各每日最多5支', '各每日1支', '取出后本回合末失魔法']],
    ['skylit-greaves', 'required', 'action', ['悬浮10分钟', 'DC17力量', '耗2点同时生效']],
    ['tome-of-lost-knowledge', 'conditional', 'varies', ['同调结束清空', 'DC10+环阶', '短休换最多3准备法术']],
    ['underworld-asphodel-regalia', 'conditional', 'action', ['独立次数，黄昏全回', '5倍施法调整值', '一次伤害掷骰']],
  ] as const)('%s 正确同版索引与摘要', (slug, attunement, itemAction, facts) => {
    const item = get(slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity: 'legendary', status: 'index-only', magicItemCategory: 'wondrous', sourceIds: ['tp-griffin-saddlebag2-index'], attunement, itemAction })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对恢复字段与黄昏手动边界', () => {
    expect(get('tome-of-lost-knowledge')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: ['dawn'] })
    expect(get('underworld-asphodel-regalia')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: [] })
  })
})
