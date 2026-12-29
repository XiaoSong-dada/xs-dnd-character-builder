import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { drakkenheimItems2014 } from '@/rules/data/third-party-items-drakkenheim-2014'

const repo = getRulesRepository('5e-2014')
const prefix = 'equipment-2014-tp-dod-'
const entries = [
  ['ignacious-the-sword-of-burning-truth', 'weapon', 'weapon', 'legendary', 'required'],
  ['crown-authority', 'magic', 'wondrous', 'varies', 'none'],
  ['crown-of-westemar', 'magic', 'wondrous', 'legendary', 'conditional'],
  ['inscrutable-staff', 'magic', 'staff', 'legendary', 'conditional'],
  ['aqua-delerium', 'magic', 'potion', 'rare', 'none'],
  ['aqua-expurgo', 'magic', 'potion', 'rare', 'none'],
  ['bottled-comet', 'magic', 'wondrous', 'rare', 'none'],
  ['comet-smasher', 'weapon', 'weapon', 'very-rare', 'required'],
  ['delerium-crystal-focus', 'magic', 'wondrous', 'rare', 'conditional'],
  ['delerium-forged-blade', 'weapon', 'weapon', 'rare', 'none'],
  ['hardened-delerium-tipped-arrows', 'weapon', 'weapon', 'rare', 'none'],
  ['hazewalker-plate', 'armor', 'armor', 'very-rare', 'none'],
  ['refined-delerium-dust', 'magic', 'wondrous', 'rare', 'none'],
  ['staff-of-contaminated-power', 'magic', 'staff', 'legendary', 'conditional'],
] as const

describe('德拉肯海姆2014 全14项装备索引核验', () => {
  it('按运行时索引顺序固定复核范围', () => {
    const indexed = drakkenheimItems2014.filter(item => item.status === 'index-only')
    expect(indexed).toHaveLength(14)
    expect(indexed.map(item => item.id)).toEqual(entries.map(([slug]) => prefix + slug))
  })

  it.each(entries)('%s 保留同版索引及原文目录字段', (slug, category, magicItemCategory, rarity, attunement) => {
    const item = repo.getEquipment(prefix + slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', status: 'index-only', category, magicItemCategory, rarity, attunement, sourceIds: ['tp-drakkenheim-index'] })
    expect(item?.priceCp).toBeUndefined()
    expect(item?.weightLb).toBeUndefined()
  })

  it('后七项固定条件及不确定恢复字段保持实际口径', () => {
    expect(repo.getEquipment(prefix + 'comet-smasher')?.description).toContain('掷表两次并择一结果')
    const focus = repo.getEquipment(prefix + 'delerium-crystal-focus')
    expect(focus?.description).toContain('每天一次')
    expect(focus?.magicItemUsage).toBeUndefined()
    expect(repo.getEquipment(prefix + 'delerium-forged-blade')).toMatchObject({ magicBonus: 2, stateReferences: ['污染'] })
    expect(repo.getEquipment(prefix + 'hardened-delerium-tipped-arrows')?.magicItemUsage).toEqual({ charged: false, consumable: true, recovery: [] })
    expect(repo.getEquipment(prefix + 'hazewalker-plate')).toMatchObject({ description: expect.stringContaining('穿戴全套且闭合头盔面甲'), stateReferences: ['中毒', '污染'] })
    expect(repo.getEquipment(prefix + 'refined-delerium-dust')?.description).toContain('一盎司')
    expect(repo.getEquipment(prefix + 'staff-of-contaminated-power')).toMatchObject({
      magicBonus: 2, description: expect.stringContaining('恢复2d8+4发'), magicItemUsage: { charged: true, consumable: false, recovery: [] },
    })
  })

  it('已核固定加值、特殊仪式、次数恢复与污染后果可追溯', () => {
    expect(repo.getEquipment(prefix + entries[0][0])).toMatchObject({ magicBonus: 3, description: expect.stringContaining('拔剑时自身施展') })
    expect(repo.getEquipment(prefix + 'crown-authority')?.description).toContain('角色至多同调一件')
    expect(repo.getEquipment(prefix + 'crown-of-westemar')).toMatchObject({ attunementCondition: expect.stringContaining('不同德拉肯海姆信物'), stateReferences: ['目盲', '耳聋'],
      magicItemUsage: { charged: true, consumable: false, recovery: [] } })
    expect(repo.getEquipment(prefix + 'inscrutable-staff')).toMatchObject({ magicBonus: 2, description: expect.stringContaining('黎明补2d10'),
      magicItemUsage: { charged: true, consumable: false, recovery: ['dawn'] } })
    expect(repo.getEquipment(prefix + 'aqua-delerium')?.description).toContain('每恢复一环承受1d12不可减免暗蚀')
    expect(repo.getEquipment(prefix + 'aqua-expurgo')?.description).toContain('若上限降至0即死亡')
    expect(repo.getEquipment(prefix + 'bottled-comet')?.magicItemUsage).toEqual({ charged: false, consumable: true, recovery: [] })
  })
})
