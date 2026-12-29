import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const sourceId = 'source-2024-tp-valdas-spire'
const cases = [
  { classId: 'class-2024-druid', subclassId: 'subclass-2024-tp-vss-druid-city', id: 'tp-vss-druid-city-wall-warp', level: 10, max: 1 },
  { classId: 'class-2024-cleric', subclassId: 'subclass-2024-tp-vss-cleric-dragon', id: 'tp-vss-cleric-dragon-legendary-aspect', level: 17, max: 3 },
  { classId: 'class-2024-warlock', subclassId: 'subclass-2024-tp-vss-warlock-future-you', id: 'tp-vss-warlock-future-you-grandfather-paradox', level: 14, max: 1 },
] as const

function character(entry: typeof cases[number], level: number = entry.level): CharacterDraft {
  return draft2024({ classId: entry.classId, subclassId: entry.subclassId, targetLevel: level, enabledSourceIds: [sourceId] })
}

describe('瓦尔达秘密尖塔的长休次数资源', () => {
  it.each(cases)('$id 按实际职业等级解锁、耗尽及长休恢复', entry => {
    const draft = character(entry)
    const resources = listSessionResources(draft)
    expect(resources.find(item => item.id === entry.id)).toMatchObject({ max: entry.max, recovery: 'long-rest' })
    expect(listSessionResources(character(entry, entry.level - 1)).some(item => item.id === entry.id)).toBe(false)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(item => item.id === entry.id)).toBe(false)
    expect(listSessionResources({ ...draft, subclassId: undefined }).some(item => item.id === entry.id)).toBe(false)

    const initial = createInitialSessionState(draft.id, 10)
    const spent = applyResourceChange(initial, entry.id, entry.max, entry.max).state
    expect(applyResourceChange(spent, entry.id, 1, entry.max)).toEqual({ state: spent, clamped: true })
    expect(getResourceUsed(applyRestRecovery(spent, resources, 'short-rest'), entry.id)).toBe(entry.max)
    expect(getResourceUsed(applyRestRecovery(spent, resources, 'long-rest'), entry.id)).toBe(0)
    expect(spent.usedSpellSlots).toEqual(initial.usedSpellSlots)
  })

  it('巨龙领域传奇面相的次数按牧师等级解锁，兼职总等级不会提前授予', () => {
    const fighter = 'class-2024-fighter'
    const entry = cases[1]
    const mixed = { ...character(entry), targetLevel: 19, classId: fighter, subclassId: undefined,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 2 }, { classId: entry.classId, level: 17, subclassId: entry.subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).find(item => item.id === entry.id)?.max).toBe(3)
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 3 }, { classId: entry.classId, level: 16, subclassId: entry.subclassId }] } }
    expect(listSessionResources(earlier).some(item => item.id === entry.id)).toBe(false)
  })
})
