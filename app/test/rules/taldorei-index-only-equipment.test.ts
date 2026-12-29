import { describe, expect, it } from 'vitest'
import { taldoreiItems2014 } from '@/rules/data/third-party-items-taldorei-2014'

const prefix = 'equipment-2014-tp-tal-'
const source = 'tp-taldorei-index'
const entries = [
  ['agony', 'weapon', 'weapon', 'legendary', 'conditional'],
  ['armor-of-the-valiant-soul', 'armor', 'armor', 'legendary', 'required'],
  ['cabals-ruin', 'magic', 'wondrous', 'legendary', 'required'],
  ['circlet-of-barbed-vision', 'magic', 'wondrous', 'legendary', 'conditional'],
  ['condemner', 'weapon', 'weapon', 'legendary', 'required'],
  ['deathwalkers-ward', 'armor', 'armor', 'legendary', 'required'],
  ['fenthras', 'weapon', 'weapon', 'legendary', 'required'],
  ['honors-last-stand', 'shield', 'armor', 'legendary', 'conditional'],
  ['kiss-of-the-changebringer', 'magic', 'wondrous', 'legendary', 'required'],
  ['mythcarver', 'weapon', 'weapon', 'legendary', 'conditional'],
  ['plate-of-the-dawnmartyr', 'armor', 'armor', 'legendary', 'required'],
  ['pyremaul', 'weapon', 'weapon', 'legendary', 'required'],
  ['spire-of-conflux', 'magic', 'staff', 'legendary', 'conditional'],
  ['star-razor', 'weapon', 'weapon', 'legendary', 'required'],
  ['titanstone-knuckles', 'magic', 'wondrous', 'legendary', 'required'],
  ['whisper', 'weapon', 'weapon', 'legendary', 'required'],
  ['wraps-of-dyamak', 'magic', 'wondrous', 'legendary', 'conditional'],
  ['cataclysm-bolts', 'weapon', 'weapon', 'very-rare', 'none'],
  ['corecut-dagger', 'weapon', 'weapon', 'very-rare', 'required'],
  ['mirror-of-infinite-transpondence', 'magic', 'wondrous', 'very-rare', 'none'],
  ['graztchar-the-decadent-end', 'weapon', 'weapon', 'legendary', 'required'],
  ['flamefriend-lantern', 'magic', 'wondrous', 'rare', 'conditional'],
] as const

describe('塔尔多雷复杂装备 CHM §4786/4788/4789 核验', () => {
  it.each(entries)('%s 目录字段、版本及索引边界', (slug, category, magicItemCategory, rarity, attunement) => {
    const item = taldoreiItems2014.find(item => item.id === prefix + slug)
    expect(item).toMatchObject({ category, magicItemCategory, rarity, attunement, status: 'index-only', ruleset: '5e-2014', sourceIds: [source] })
    expect(item?.magicBonus).toBeUndefined()
    expect(item?.armorClassBonus).toBeUndefined()
    if (attunement === 'conditional') expect(item?.attunementCondition).toBeTruthy()
  })
  it('火焰之友提灯明确要求魅力检定，仍保留 DM 关系裁定', () => {
    expect(taldoreiItems2014.find(item => item.id === prefix + 'flamefriend-lantern')?.attunementCondition).toContain('DC 10魅力检定')
    expect(taldoreiItems2014.find(item => item.id === prefix + 'flamefriend-lantern')?.attunementCondition).toContain('DM裁定')
    expect(taldoreiItems2014.filter(item => item.status === 'index-only')).toHaveLength(22)
  })
})
