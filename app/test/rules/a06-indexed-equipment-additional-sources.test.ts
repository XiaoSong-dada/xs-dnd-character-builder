import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'

const entries = [
  ['5e-2014', 'equipment-2014-tp-hw-feathered-helm', 'magic', 'wondrous', 'rare', 'required', 'tp-humblewood-index'],
  ['5e-2014', 'equipment-2014-tp-hw-necronomicon-ex-corvis', 'magic', 'wondrous', 'artifact', 'required', 'tp-humblewood-index'],
  ['5e-2014', 'equipment-2014-tp-gh-ardor', 'weapon', 'weapon', 'artifact', 'conditional', 'tp-grim-hollow-index'],
  ['5e-2014', 'equipment-2014-tp-gh-zeal', 'weapon', 'weapon', 'artifact', 'conditional', 'tp-grim-hollow-index'],
  ['5e-2014', 'equipment-2014-tp-ill-bloodsbane', 'magic', 'potion', 'very-rare', 'none', 'tp-illrigger-index'],
  ['5e-2024', 'equipment-2024-tp-vtm-kindred-vitae', 'magic', 'potion', 'uncommon', 'none', 'source-2024-tp-vtm'],
] as const
const classic = getRulesRepository('5e-2014')
const current = getRulesRepository('5e-2024')

describe('A06 其它来源六项装备索引核验', () => {
  it.each(entries)('%s %s 保留索引与原文目录字段', (ruleset, id, category, magicItemCategory, rarity, attunement, source) => {
    const item = getRulesRepository(ruleset).getEquipment(id)
    expect(item).toMatchObject({ ruleset, status: 'index-only', category, magicItemCategory, rarity, attunement, sourceIds: [source] })
    expect(item?.priceCp).toBeUndefined()
    expect(item?.weightLb).toBeUndefined()
  })

  it('羽冠的分支、古鸦禁咒依照各自触发恢复及诅咒边界', () => {
    expect(classic.getEquipment('equipment-2014-tp-hw-feathered-helm')).toMatchObject({
      magicItemUsage: { charged: true, consumable: false, recovery: ['dawn'] }, description: expect.stringContaining('d20出20可再用一次不耗充能'),
    })
    expect(classic.getEquipment('equipment-2014-tp-hw-necronomicon-ex-corvis')).toMatchObject({
      stateReferences: ['力竭'], description: expect.stringContaining('仅五环以上移除诅咒可提前解除'),
    })
  })

  it('两件神器有独立同调前置及五道不同法术各黎明恢复', () => {
    const ardor = classic.getEquipment('equipment-2014-tp-gh-ardor')
    const zeal = classic.getEquipment('equipment-2014-tp-gh-zeal')
    for (const item of [ardor, zeal]) {
      expect(item).toMatchObject({ magicBonus: 3, itemAction: 'varies', stateReferences: ['魅惑', '恐慌', '麻痹', '中毒', '震慑'],
        magicItemUsage: { charged: false, consumable: false, recovery: ['dawn'] } })
    }
    expect(ardor?.attunementCondition).toContain('邪恶')
    expect(zeal?.attunementCondition).toContain('善良')
    expect(ardor?.description).toContain('焚云术')
    expect(zeal?.description).toContain('英雄气概')
  })

  it('血毒和绯血记实际一次性机制及目标条件', () => {
    const bloodsbane = classic.getEquipment('equipment-2014-tp-ill-bloodsbane')
    const vitae = current.getEquipment('equipment-2024-tp-vtm-kindred-vitae')
    for (const item of [bloodsbane, vitae]) expect(item?.magicItemUsage).toEqual({ charged: false, consumable: true, recovery: [] })
    expect(bloodsbane).toMatchObject({ description: expect.stringContaining('龙葵精油：麻痹1分钟'), stateReferences: ['麻痹', '魅惑'] })
    expect(vitae).toMatchObject({ description: expect.stringContaining('接下来一年内，对抗亡灵造成的魅惑或恐慌'), stateReferences: ['魅惑', '恐慌'] })
  })
})
