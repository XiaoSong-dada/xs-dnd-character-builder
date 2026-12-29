import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)

describe('A06 §5149 狮鹫极珍稀奇物索引首十一件', () => {
  it.each([
    ['archivists-key', 'none', 'action', ['法术结束后24小时冷却']],
    ['camillas-quicksilver-mirror', 'required', 'action', ['共3次黎明全回', '最多存3个倒影']],
    ['carrion-shroud', 'required', 'bonus-action', ['体质+2（最高20）', '额外1d6暗蚀', '黄昏恢复']],
    ['circlet-of-the-sharpened-mind', 'conditional', 'varies', ['智力17或更高', '至少5000金币', '1d8+智力力场']],
    ['cloche-of-surprise-treats', 'none', 'action', ['骰值两倍', '冷却天数等于本次骰值']],
    ['deathly-diadem', 'required', 'varies', ['仅一个是/否/也许问题', '兼为亡灵', '神圣干预解除']],
    ['dragon-horn-pauldron', 'required', 'reaction', ['AC+1', '红/黄铜/金火焰', '白/银寒冷', '成功则完全免除']],
    ['fools-lamp', 'none', 'action', ['通晓传奇识破', '掷10触发两项', '每次解除一项']],
    ['gloves-of-mimicry', 'conditional', 'varies', ['法攻+8', '仅本次受击AC+5', '3d4心灵及3d4力场']],
    ['green-knights-vow', 'required', 'varies', ['三环炼狱叱喝DC15', '每额外1点升一环', '互斥同调']],
    ['heartless-cage-pendant', 'required', 'reaction', ['传奇动作生物免疫', '60尺内召12骷髅', '笼坠毁坏']],
  ] as const)('%s 正确同版索引与摘要', (slug, attunement, itemAction, facts) => {
    const item = get(slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity: 'very-rare', status: 'index-only', magicItemCategory: 'wondrous', sourceIds: ['tp-griffin-saddlebag2-index'], attunement, itemAction })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对镜子重量、恢复元字段及头环同调门槛', () => {
    expect(get('camillas-quicksilver-mirror')?.weightLb).toBe(1)
    expect(get('camillas-quicksilver-mirror')?.magicItemUsage).toEqual({ charged: true, consumable: false, recovery: ['dawn'] })
    expect(get('carrion-shroud')?.magicItemUsage?.recovery).toEqual([])
    expect(get('circlet-of-the-sharpened-mind')?.attunementCondition).toBe('限智力至少17的生物')
  })
})
