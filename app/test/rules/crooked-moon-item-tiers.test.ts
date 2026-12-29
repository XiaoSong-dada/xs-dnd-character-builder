import { describe, expect, it } from 'vitest'

import { crookedMoonItems2024 } from '@/rules/data/third-party-items-crooked-moon-2024'

describe('A06 歪曲之月寓言遗珍的档位摘要', () => {
  it.each([
    ['cauldron-of-the-vermin-toll-abomination', ['集会恶孽（传说', '至少为大型', '1d8 伤害', '失能 1 分钟']],
    ['eye-of-the-white-worm', ['亵渎现实（极珍稀+', '1d10 心灵伤害', '永续亵渎（传说', '24 小时且免专注']],
    ['hide-of-the-brimstone-behemoth', ['恶毒火免（传说', '火焰免疫', '随机改选范围内其他生物']],
    ['mask-of-lethica-nightborne', ['黑夜女神之恩惠（珍稀+', '魔法与非魔法黑暗及微光下正常视物']],
    ['planchette-of-adela-druskenvald', ['星辉结界（珍稀+', '光耀伤害抗性', '发光 1 分钟', '各 10 尺']],
  ] as const)('%s 保留正确的原书档位与效果', (slug, phrases) => {
    const item = crookedMoonItems2024.find((entry) => entry.id === `equipment-2024-tp-cm-${slug}`)
    expect(item).toMatchObject({
      status: 'index-only',
      rarity: 'varies',
      magicItemCategory: 'wondrous',
      attunement: 'required',
    })
    for (const phrase of phrases) {
      expect(item?.description).toContain(phrase)
    }
  })
})
