import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const subclassId = 'subclass-2024-tp-cm-bard-whistle'
const source = 'source-2024-tp-crooked-moon'
const home = 'tp-cm-bard-whistle-homeward-bound'
const ride = 'tp-cm-bard-whistle-ride-the-rails'
const circle = 'spell-2024-teleportation-circle'
const draft = draft2024({ classId: bard, subclassId, targetLevel: 6, enabledSourceIds: [source] })

describe('陌路归途特殊传送次数', () => {
  it('六级独立长休一次，目的地限制手动核对', () => {
    expect(listSessionResources({ ...draft, targetLevel: 5 }).some(item => item.id === home)).toBe(false)
    const resources = listSessionResources(draft)
    expect(resources.find(item => item.id === home)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const state = applyResourceChange(createInitialSessionState(draft.id, 10), home, 1, 1).state
    expect(getResourceUsed(state, ride)).toBe(0)
    expect(applyResourceChange(state, home, 1, 1)).toEqual({ state, clamped: true })
    expect(getResourceUsed(applyRestRecovery(state, resources, 'short-rest'), home)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(state, resources, 'long-rest'), home)).toBe(0)
  })

  it('九级才授予传送法阵常备，不开放无条件免位施法', () => {
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain(circle)
    expect(getAlwaysPreparedSpellIds({ ...draft, targetLevel: 8 })).not.toContain(circle)
    const veteran = { ...draft, targetLevel: 9 }
    expect(getAlwaysPreparedSpellIds(veteran)).toContain(circle)
    expect(getSpellFreeCastings(veteran).some(grant => grant.sourceId === home)).toBe(false)
    expect(listSessionResources({ ...veteran, enabledSourceIds: [] }).some(item => item.id === home)).toBe(false)
    expect(getAlwaysPreparedSpellIds({ ...veteran, enabledSourceIds: [] })).not.toContain(circle)
  })

  it('兼职按吟游诗人实际等级，不提前常备', () => {
    const fighter = 'class-2024-fighter'
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 10, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 4 }, { classId: bard, level: 6, subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).some(item => item.id === home)).toBe(true)
    expect(getAlwaysPreparedSpellIds(mixed)).not.toContain(circle)
  })
})
