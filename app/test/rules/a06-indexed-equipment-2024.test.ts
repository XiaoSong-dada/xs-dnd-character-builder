import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'

const repo = getRulesRepository('5e-2024')
const entries = [
  ['sh', 'sacrificial-brand', 'magic', 'wondrous', 'varies', 'none', 'steinhardt'],
  ['sh', 'dream-executioner', 'weapon', 'weapon', 'rare', 'required', 'steinhardt'],
  ['sh', 'revelations', 'weapon', 'weapon', 'very-rare', 'conditional', 'steinhardt'],
  ['sh', 'shard-of-moonlight', 'weapon', 'weapon', 'artifact', 'required', 'steinhardt'],
  ['vss', 'memento-mori', 'magic', 'wondrous', 'rare', 'none', 'valdas-spire'],
  ['vss', 'bag-of-cheer', 'magic', 'wondrous', 'very-rare', 'none', 'valdas-spire'],
  ['vss', 'nolzurs-painted-world', 'magic', 'wondrous', 'legendary', 'none', 'valdas-spire'],
  ['vss', 'reapers-ammunition', 'weapon', 'weapon', 'legendary', 'none', 'valdas-spire'],
  ['vss', 'weapon-charms', 'magic', 'wondrous', 'varies', 'conditional', 'valdas-spire'],
] as const

describe('A06 2024 九项装备索引原文核验', () => {
  it.each(entries)('%s %s 保留索引及同版结构事实', (prefix, slug, category, magicItemCategory, rarity, attunement, source) => {
    const item = repo.getEquipment('equipment-2024-tp-' + prefix + '-' + slug)
    expect(item).toMatchObject({ ruleset: '5e-2024', status: 'index-only', category, magicItemCategory, rarity, attunement,
      sourceIds: ['source-2024-tp-' + source] })
    expect(item?.priceCp).toBeUndefined()
  })

  it('未注明同调不补猜要求，有限使用和不可表达的月相保持摘要', () => {
    expect(repo.getEquipment('equipment-2024-tp-sh-sacrificial-brand')?.description).toContain('无同调要求标记')
    expect(repo.getEquipment('equipment-2024-tp-sh-revelations')).toMatchObject({ magicBonus: 1, attunementCondition: expect.stringContaining('力量 15+'), stateReferences: ['目盲', '倒地'] })
    expect(repo.getEquipment('equipment-2024-tp-sh-shard-of-moonlight')).toMatchObject({ magicBonus: 3,
      description: expect.stringContaining('月亮更替时恢复全部'), magicItemUsage: { charged: true, consumable: false, recovery: [] } })
    expect(repo.getEquipment('equipment-2024-tp-vss-memento-mori')?.magicItemUsage).toEqual({ charged: false, consumable: true, recovery: [] })
    expect(repo.getEquipment('equipment-2024-tp-vss-bag-of-cheer')).toMatchObject({ weightLb: 30, magicItemUsage: { charged: false, consumable: false, recovery: ['dawn'] } })
    expect(repo.getEquipment('equipment-2024-tp-vss-weapon-charms')?.description).toContain('不能叠加')
  })
})
