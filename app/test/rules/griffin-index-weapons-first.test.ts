import { describe, expect, it } from 'vitest'

import { griffinWeaponsItems2014 } from '@/rules/data/third-party-items-griffin-weapons-2014'

describe('A06 狮鹫索引武器前十项', () => {
  it.each([
    ['ballista-prosthesis', 'uncommon', 'conditional', ['20支弩矢', '伸出时该手不可另作他用']],
    ['weaving-wasp-needles', 'uncommon', 'none', ['任一生物可用动作', '成功束缚后黎明前不能再次束缚']],
    ['chromatic-obsidian-greataxe', 'rare', 'required', ['DC 15体质豁免', '依掷出的6查表']],
    ['dragonbreath-ammunition', 'rare', 'none', ['4d8', '爆炸后弹药销毁']],
    ['dream-saber', 'rare', 'required', ['阻止该伤害', '24小时内免疫']],
    ['medzos-crossbow', 'rare', 'none', ['3d4穿刺伤害', '目标敌对则脚边出现30 GP']],
    ['pennypuncher-slingshot', 'rare', 'none', ['双手攻击', '1铂金币+1d12']],
    ['prototype-thunderberd', 'rare', 'required', ['每充能1d6闪电', '耗尽后d20为1', '10d6穿刺']],
    ['urnblade', 'rare', 'required', ['熟练短剑或长剑', '位于其5尺内', '累加5%损毁概率']],
    ['verax-weapon', 'rare', 'none', ['任意金属军用武器', '攻击检定正常掷骰']],
  ] as const)('%s 的条件和数值保留索引', (slug, rarity, attunement, phrases) => {
    const item = griffinWeaponsItems2014.find((entry) => entry.id === `equipment-2014-tp-gsb2-${slug}`)
    expect(item).toMatchObject({ ruleset: '5e-2014', status: 'index-only', category: 'weapon', magicItemCategory: 'weapon', rarity, attunement })
    if (slug === 'ballista-prosthesis') {
      expect(item?.attunementCondition).toBe('需缺失手或臂的生物')
    }
    for (const phrase of phrases) expect(item?.description).toContain(phrase)
  })
})
