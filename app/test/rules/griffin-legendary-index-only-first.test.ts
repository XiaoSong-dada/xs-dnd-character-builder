import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)

describe('A06 §5146 狮鹫传说奇物索引首八件', () => {
  it.each([
    ['bloodmire-soulflame-lantern', 'required', 'varies', ['至少1', '1d12小时冷却', '24小时未献即死']],
    ['crown-of-storms', 'required', 'varies', ['每次变形首次四环', '同回合后续命中重复', '黎明恢复变形']],
    ['deaths-shadow', 'required', 'varies', ['100临时生命值', '距肉身限60尺', '两次死亡豁免失败']],
    ['fell-rider-chariot', 'none', 'action', ['4名中型或更小', '1d4+1天再召', '20%停车风险']],
    ['gorget-of-the-holy-soldier', 'conditional', 'varies', ['职业等级≥10', '光耀抗性', '牧师额外常备通神术', '法师AC13+敏捷或智力']],
    ['guardians-reliquary', 'conditional', 'varies', ['豁免+3，可附赠动作转给触碰目标1分钟', '完全复生术', '义肢失去特殊词条']],
    ['heart-of-damned-intervention', 'conditional', 'varies', ['100尺内禁止魔法通神', 'CR≤6魔鬼', '引导神力换引导邪力']],
    ['indigo-strays-conviction', 'required', 'varies', ['前60尺可穿魔法黑暗', '双8擒抱', '替30尺内目标承担伤害']],
  ] as const)('%s 正确同版索引与摘要', (slug, attunement, itemAction, facts) => {
    const item = get(slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity: 'legendary', status: 'index-only', magicItemCategory: 'wondrous', sourceIds: ['tp-griffin-saddlebag2-index'], attunement, itemAction })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对固定重量与恢复字段', () => {
    expect(get('fell-rider-chariot')?.weightLb).toBe(300)
    expect(get('heart-of-damned-intervention')?.weightLb).toBe(10)
    expect(get('heart-of-damned-intervention')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: ['dawn'] })
    expect(get('crown-of-storms')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: ['dawn'] })
  })
})
