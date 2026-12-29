import { describe, expect, it } from 'vitest'

import { griffinWeaponsItems2014 } from '@/rules/data/third-party-items-griffin-weapons-2014'

describe('A06 狮鹫索引武器后八项', () => {
  it.each([
    ['arc-of-the-alicorn', 'very-rare', 'required', undefined, ['90尺飞行速度至本回合结束', '远程攻击时可耗1充能']],
    ['blood-moon-blade', 'very-rare', 'required', undefined, ['小型或更大生物', '来自本剑以外的魔法治疗减半']],
    ['hour-and-minute', 'very-rare', 'required', undefined, ['魅力对抗', '下回合开始且无结束惩罚']],
    ['phoenix-rocket-sword', 'very-rare', 'required', undefined, ['3d6火焰', '每额外充能再加1d6', '每充能1d6钝击']],
    ['royal-blade-of-amphibios', 'very-rare', 'required', undefined, ['3充能黎明全部恢复', '持续至该回合结束']],
    ['gladius-of-the-everfighter', 'legendary', 'conditional', '需战士', ['动作如潮每回合仍限一次']],
    ['violet-kings-promise', 'legendary', 'conditional', '需吟游诗人、牧师、圣武士或游侠', ['一环或更高法术攻击未命中', '驳回按每消耗1充能']],
    ['hatred-the-wrathful-edge', 'artifact', 'conditional', '需斧认定有价值的生物', ['本击额外伤害的临时生命值', '首次狂暴', '至多6名目标造成4d6']],
  ] as const)('%s 的档位、同调及效果', (slug, rarity, attunement, condition, phrases) => {
    const item = griffinWeaponsItems2014.find((entry) => entry.id === `equipment-2014-tp-gsb2-${slug}`)
    expect(item).toMatchObject({ ruleset: '5e-2014', status: 'index-only', category: 'weapon', magicItemCategory: 'weapon', rarity, attunement })
    expect(item?.attunementCondition).toBe(condition)
    for (const phrase of phrases) expect(item?.description).toContain(phrase)
  })
})
