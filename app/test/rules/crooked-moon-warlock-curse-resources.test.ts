import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { getSpellFreeCastings, getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const classId = 'class-2024-warlock'
const source = 'source-2024-tp-crooked-moon'
const cases = [
  ['great-fool', 'mocking-banter', 10, 'short-rest', 0],
  ['horned-king', 'spiteful-curse', 6, 'long-rest', 1],
  ['horned-king', 'crown-of-horns', 10, 'long-rest', 1],
] as const
const character = (slug: string, targetLevel: number) => draft2024({
  classId, subclassId: 'subclass-2024-tp-cm-warlock-' + slug, targetLevel, enabledSourceIds: [source],
})

describe('歪曲之月愚神及角王次数', () => {
  it.each(cases)('%s %s 独立次数及恢复', (slug, feature, level, recovery, afterShortRest) => {
    const id = 'tp-cm-warlock-' + slug + '-' + feature
    const draft = character(slug, level)
    const resources = listSessionResources(draft)
    expect(resources.filter(item => item.id.startsWith(id))).toMatchObject([{ id, max: 1, recovery }])
    const initial = createInitialSessionState(draft.id, 10)
    const used = applyResourceChange(initial, id, 1, 1).state
    expect(applyResourceChange(used, id, 1, 1)).toEqual({ state: used, clamped: true })
    expect(getResourceUsed(applyRestRecovery(used, resources, 'short-rest'), id)).toBe(afterShortRest)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'long-rest'), id)).toBe(0)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(item => item.id === id)).toBe(false)
    expect(listSessionResources({ ...draft, targetLevel: level - 1 }).some(item => item.id === id)).toBe(false)
  })

  it('咒怨三个诅咒共享魅力至少一次的独立长休池', () => {
    const id = 'tp-cm-warlock-horned-king-malediction'
    const spite = 'tp-cm-warlock-horned-king-spiteful-curse'
    const draft = character('horned-king', 6)
    expect(listSessionResources(character('horned-king', 2), { cha: 4 }).some(item => item.id === id)).toBe(false)
    expect(listSessionResources(draft, { cha: -2 }).find(item => item.id === id)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const resources = listSessionResources(draft, { cha: 4 })
    expect(resources.filter(item => item.id.startsWith(id))).toMatchObject([{ id, max: 4, recovery: 'long-rest' }])
    const used = applyResourceChange(createInitialSessionState(draft.id, 10), id, 4, 4).state
    expect(applyResourceChange(used, id, 1, 4)).toEqual({ state: used, clamped: true })
    expect(getResourceUsed(used, spite)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'short-rest'), id)).toBe(4)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'long-rest'), id)).toBe(0)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }, { cha: 4 }).some(item => item.id === id)).toBe(false)
  })

  it('怨毒诅咒依附咒怨的动作，不重复授予普通免位施法；角王冠独立', () => {
    const draft = character('horned-king', 10)
    const spite = 'tp-cm-warlock-horned-king-spiteful-curse'
    const crown = 'tp-cm-warlock-horned-king-crown-of-horns'
    expect(getAlwaysPreparedSpellIds(draft)).toContain('spell-2024-bestow-curse')
    expect(getSpellFreeCastings(draft).some(grant => grant.sourceId === spite)).toBe(false)
    const first = applyResourceChange(createInitialSessionState(draft.id, 10), spite, 1, 1).state
    expect(getResourceUsed(first, crown)).toBe(0)
    expect(first.usedSpellSlots).toEqual({})
    const fighter = 'class-2024-fighter'
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 13, multiclass: { enabled: true, primaryClassId: fighter, classes: [
      { classId: fighter, level: 3 }, { classId, level: 10, subclassId: draft.subclassId },
    ], levelOrder: [] } }
    expect(listSessionResources(mixed).filter(item => [spite, crown].includes(item.id))).toHaveLength(2)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 4 }, { classId, level: 9, subclassId: draft.subclassId }] } }
    expect(listSessionResources(below).filter(item => [spite, crown].includes(item.id)).map(item => item.id)).toEqual([spite])
  })
})
