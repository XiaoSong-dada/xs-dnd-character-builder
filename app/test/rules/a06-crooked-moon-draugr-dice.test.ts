import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const fighter = 'class-2024-fighter'
const wizard = 'class-2024-wizard'
const subclassId = 'subclass-2024-tp-cm-fighter-tomb-warden'
const resourceId = 'tp-cm-fighter-tomb-warden-death-knight'
const draft = draft2024({ classId: fighter, subclassId, enabledSourceIds: ['source-2024-tp-crooked-moon'] })

function dice(character: CharacterDraft) {
  return listSessionResources(character).find(resource => resource.id === resourceId)
}

describe('陵墓守卫的尸鬼骰池', () => {
  it('按战士等级增长骰数和骰面，覆盖全部增长节点及表内各等级', () => {
    expect(dice({ ...draft, targetLevel: 2 })).toBeUndefined()
    const expected = [[3, 4, 'd6'], [4, 4, 'd6'], [5, 6, 'd8'], [8, 6, 'd8'], [9, 8, 'd8'], [10, 8, 'd8'],
      [11, 8, 'd10'], [12, 8, 'd10'], [13, 10, 'd10'], [16, 10, 'd10'], [17, 12, 'd12'], [20, 12, 'd12']] as const
    for (const [targetLevel, max, unit] of expected) {
      expect(dice({ ...draft, targetLevel })).toMatchObject({ id: resourceId, max, unit, dice: true, recovery: 'short-rest', shortRestRecovery: 1 })
    }
    expect(dice({ ...draft, targetLevel: 17, enabledSourceIds: [] })).toBeUndefined()
  })

  it('耗尽不能继续消耗，短休补一枚，长休全部恢复', () => {
    const resources = listSessionResources({ ...draft, targetLevel: 9 })
    const initial = createInitialSessionState(draft.id, 10)
    const spent = applyResourceChange(initial, resourceId, 8, 8).state
    expect(applyResourceChange(spent, resourceId, 1, 8)).toEqual({ state: spent, clamped: true })
    const rested = applyRestRecovery(spent, resources, 'short-rest')
    expect(getResourceUsed(rested, resourceId)).toBe(7)
    expect(getResourceUsed(applyRestRecovery(rested, resources, 'long-rest'), resourceId)).toBe(0)
  })

  it('兼职按战士实际等级成长，而不随角色总等级提前增加', () => {
    const mixed = { ...draft, classId: wizard, subclassId: undefined, targetLevel: 17,
      multiclass: { enabled: true, primaryClassId: wizard,
        classes: [{ classId: wizard, level: 12 }, { classId: fighter, level: 5, subclassId }], levelOrder: [] } }
    expect(dice(mixed)).toMatchObject({ max: 6, unit: 'd8' })
    expect(dice({ ...mixed, enabledSourceIds: [] })).toBeUndefined()
  })
})
