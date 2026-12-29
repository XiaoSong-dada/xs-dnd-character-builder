import { describe, expect, it } from 'vitest'
import { canCastSpellWithSlots, getAlwaysPreparedSpellIds, getEffectiveSelectedSpellIds, getRequiredSpellCount, getSpellcastingConfig, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const ranger = 'class-2024-ranger'
const fighter = 'class-2024-fighter'
const source = 'source-2024-tp-floral-dragons'
const subclassId = 'subclass-2024-tp-fgd-ranger-wildwarden'
const dragon = 'spell-2024-summon-dragon'
const barkskin = 'spell-2024-barkskin'
const draft = draft2024({ classId: ranger, subclassId, targetLevel: 15, enabledSourceIds: [source] })

describe('花卉协作法术位许可', () => {
  it('15级固定授予可用法术位施展召唤龙，不加入常备与普通准备数量', () => {
    const config = getSpellcastingConfig(draft)
    if (!config) throw new Error('游侠无施法配置')
    expect(getEffectiveSelectedSpellIds(draft)).toContain(dragon)
    expect(canCastSpellWithSlots(draft, dragon)).toBe(true)
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain(dragon)
    expect(draft.spellSelections.preparedSpellIds).not.toContain(dragon)
    expect(getRequiredSpellCount(draft, config)).toBe(getRequiredSpellCount({ ...draft, enabledSourceIds: [] }, config))
    expect(getSpellFreeCastings(draft).find(grant => grant.spellId === dragon)).toMatchObject({ count: 1, recovery: 'long-rest' })
    expect(getEffectiveSelectedSpellIds(draft)).not.toContain(barkskin)
    expect(canCastSpellWithSlots(draft, barkskin)).toBe(false)
  })

  it('关闭来源、错误父职业、降级、其他子职均撤销固定许可', () => {
    for (const invalid of [{ ...draft, enabledSourceIds: [] }, { ...draft, targetLevel: 14 }, { ...draft, classId: fighter }, { ...draft, subclassId: undefined }]) {
      expect(getEffectiveSelectedSpellIds(invalid)).not.toContain(dragon)
      expect(canCastSpellWithSlots(invalid, dragon)).toBe(false)
    }
  })

  it('兼职按所属游侠等级而非总等级决定是否可施放', () => {
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 19, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 4 }, { classId: ranger, level: 15, subclassId }], levelOrder: [] } }
    expect(canCastSpellWithSlots(mixed, dragon)).toBe(true)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 5 }, { classId: ranger, level: 14, subclassId }] } }
    expect(canCastSpellWithSlots(below, dragon)).toBe(false)
  })
})
