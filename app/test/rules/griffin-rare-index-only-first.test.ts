import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

describe('A06 §5150 狮鹫珍稀奇物索引首十项', () => {
  it.each([
    ['amulet-of-the-lycanthrope', 'required', ['黄昏或12小时', '+1d8暗蚀', '咬击效应DC+3']],
    ['bandolier-of-the-elements', 'required', ['未命中或未立即投出则返回', '恢复1d6把']],
    ['bartenders-armistice', 'none', ['DC15感知豁免', 'AC15/25生命值', '10%可再用']],
    ['belt-of-the-hell-hound', 'required', ['成功半伤，黎明恢复', '累加10%概率']],
    ['bracers-of-the-iron-octopus', 'required', ['构装（AC+2）', '60尺内意念指挥', '归零则护腕毁坏']],
    ['chimeric-collar', 'none', ['30尺内可见联结生物', '2d10+4临时生命值', '或用原多重攻击']],
    ['cottage-chest', 'none', ['40×65尺', '室内无人', '各墙60生命值']],
    ['cube-of-teleportation', 'none', ['3磅', '印章面独立生成10尺直径目的地法阵']],
    ['deathloop-watch', 'required', ['累加25%', '三块全部破裂']],
    ['doom-bloom', 'none', ['1d6+1天枯萎', '24小时冷却', '每分钟10%']],
  ] as const)('%s 保持正确同版索引元字段和事实', (slug, attunement, phrases) => {
    const item = griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', status: 'index-only', rarity: 'rare', magicItemCategory: 'wondrous', attunement, sourceIds: ['tp-griffin-saddlebag2-index'] })
    for (const phrase of phrases) expect(item?.description).toContain(phrase)
    if (slug === 'cube-of-teleportation') expect(item?.weightLb).toBe(3)
    if (slug === 'belt-of-the-hell-hound' || slug === 'chimeric-collar') {
      expect(item?.magicItemUsage).toMatchObject({ charged: false, recovery: ['dawn'] })
    }
    if (slug === 'chimeric-collar') expect(item?.itemAction).toBe('varies')
  })
})
