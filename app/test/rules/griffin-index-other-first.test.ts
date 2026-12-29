import { describe, expect, it } from 'vitest'

import { griffinWeaponsItems2014 } from '@/rules/data/third-party-items-griffin-weapons-2014'
import { griffinAccessoriesItems2014 } from '@/rules/data/third-party-items-griffin-accessories-2014'

const equipment = [...griffinWeaponsItems2014, ...griffinAccessoriesItems2014]

describe('A06 狮鹫非奇物索引前九件', () => {
  it.each([
    ['armor-of-icarus', 'rare', 'armor', 'required', ['不引发借机攻击', '水平滑翔']],
    ['heavy-golem-armor', 'rare', 'armor', 'conditional', ['仅力量不足19时提高至19', '黎明恢复一次']],
    ['mourningsteel-half-plate', 'legendary', 'armor', 'required', ['DC17', '7天一次', '各自黄昏恢复一次']],
    ['tarrasque-plate', 'legendary', 'armor', 'required', ['AC+1', '掷出6']],
    ['quick-change-ring', 'rare', 'ring', 'none', ['1小时绑定', '只能取至脚边']],
    ['bloodmire-rod-of-the-witch-doctor', 'rare', 'rod', 'conditional', ['每黄昏恢复', '每回合首次近战命中额外1d10']],
    ['rod-of-the-magicycle', 'rare', 'rod', 'none', ['直行600尺', '归零后5日内不可用']],
    ['reliquary-of-holy-memories', 'varies', 'rod', 'conditional', ['可作魔法硬头锤', '同调期间']],
    ['morath-scepter-of-the-soul-vortex', 'artifact', 'rod', 'conditional', ['魔契师法攻和DC+3', '将类人降至0时恢复1充能']],
  ] as const)('%s 保持正确索引元字段及条件', (slug, rarity, category, attunement, phrases) => {
    const item = equipment.find((entry) => entry.id === `equipment-2014-tp-gsb2-${slug}`)
    expect(item).toMatchObject({ ruleset: '5e-2014', status: 'index-only', rarity, magicItemCategory: category, attunement })
    for (const phrase of phrases) expect(item?.description).toContain(phrase)
    if (slug === 'bloodmire-rod-of-the-witch-doctor') expect(item?.magicItemUsage?.recovery).toEqual([])
  })
})
