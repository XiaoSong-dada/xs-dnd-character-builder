import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const prefix = 'equipment-2014-tp-gsb2-'
const entries = [
  ['ball-of-wild-earth', '狂野泥球', 'Ball of Wild Earth', 'none', '15 生命值'],
  ['candy-xorn', '石鼎糖', 'Candy Xorn', 'none', '2d6+3'],
  ['cleaning-cube', '清洁方块', 'Cleaning Cube', 'none', '6磅'],
  ['foxfire-charm', '狐火护符', 'Foxfire Charm', 'none', '100尺'],
  ['griffon-coinpouch', '狮鹫钱袋', 'Griffon Coinpouch', 'none', '1000枚硬币'],
  ['hat-of-osnomnosis', '求知若渴之帽', 'Hat of Osnomnosis', 'conditional', '仅当纸上记载法术时'],
  ['magnificent-pocket-vanity', '华丽的袖珍化妆镜', 'Magnificent Pocket Vanity', 'none', '实际体型不变'],
  ['tea-weird', '茶诡', 'Tea Weird', 'none', '至少1盎司水回满生命'],
  ['whispergust-mote', '私语风之尘', 'Whispergust Mote', 'none', '5生命值'],
] as const

describe('狮鹫鞍包Ⅱ §5148 普通索引奇物', () => {
  it.each(entries)('%s 同版目录字段与已核摘要，保留索引边界', (slug, name, englishName, attunement, evidence) => {
    const item = griffinWondrousItems2014.find(item => item.id === prefix + slug)
    expect(item).toMatchObject({ name, englishName, attunement, ruleset: '5e-2014', category: 'magic', magicItemCategory: 'wondrous', rarity: 'common', status: 'index-only', sourceIds: ['tp-griffin-saddlebag2-index'] })
    expect(item?.description).toContain(evidence)
    expect(item?.magicBonus).toBeUndefined()
    expect(item?.armorClassBonus).toBeUndefined()
    expect(item?.armorBase).toBeUndefined()
  })
  it('两个物品固定重量，动态重量的清洁方块仅保留文本', () => {
    expect(griffinWondrousItems2014.find(item => item.id === prefix + 'foxfire-charm')?.weightLb).toBe(0.5)
    expect(griffinWondrousItems2014.find(item => item.id === prefix + 'griffon-coinpouch')?.weightLb).toBe(1)
    expect(griffinWondrousItems2014.find(item => item.id === prefix + 'cleaning-cube')?.weightLb).toBeUndefined()
    expect(griffinWondrousItems2014.filter(item => item.status === 'index-only' && item.rarity === 'common')).toHaveLength(9)
  })
})
