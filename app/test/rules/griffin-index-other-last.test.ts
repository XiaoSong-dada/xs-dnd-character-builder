import { describe, expect, it } from 'vitest'
import { griffinAccessoriesItems2014 } from '@/rules/data/third-party-items-griffin-accessories-2014'

describe('A06 狮鹫法杖、魔杖、药水及卷轴索引', () => {
  it.each([
    ['nimbus-first-staff-of-the-thunderbirds', 'staff', 'artifact', 'required', true, ['1d6钝击', '各有可叠加8充能', '20级取得全部词条']],
    ['wand-of-the-frostrose', 'wand', 'rare', 'conditional', true, ['1–3充能', '3d8穿刺及3d6寒冷', '1d6+1']],
    ['arista-wand-of-the-spire', 'wand', 'artifact', 'conditional', true, ['黎明全回', '20级法师取得全部', '9/13级']],
    ['sreams-stoppered-oasis', 'potion', 'rare', 'none', false, ['24小时', '长休额外恢复1d4生命骰']],
    ['orostead-iced-tea', 'potion', 'varies', 'none', false, ['6+1d4口', '每位至多五环', '掷7']],
    ['scroll-of-the-jester', 'scroll', 'rare', 'none', false, ['专注至多1分钟', '120尺', '最后一个消失']],
  ] as const)('%s 保持同版索引和已核事实', (slug, magicItemCategory, rarity, attunement, equippable, phrases) => {
    const item = griffinAccessoriesItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', status: 'index-only', magicItemCategory, rarity, attunement, equippable, sourceIds: ['tp-griffin-saddlebag2-index'] })
    for (const phrase of phrases) expect(item?.description).toContain(phrase)
    if (!equippable) expect(item?.magicItemUsage).toMatchObject({ consumable: true })
    if (slug === 'arista-wand-of-the-spire') expect(item?.itemAction).toBe('action')
  })
})
