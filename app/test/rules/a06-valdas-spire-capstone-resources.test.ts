import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-valdas-spire'
const cases = [
  ['paladin', 'revelry', 'party-animal', 20, 'long-rest', 1],
  ['monk', 'streetfighter', 'ko', 17, 'short-rest', 0],
  ['warlock', 'future-you', 'it-happened-like-this', 3, 'short-rest', 0],
] as const

describe('瓦尔达高阶与预知次数资源', () => {
  it.each(cases)('%s %s %s 按独立池计数', (classSlug, subclassSlug, featureSlug, level, recovery, afterShortRest) => {
    const classId = 'class-2024-' + classSlug
    const subclassId = 'subclass-2024-tp-vss-' + classSlug + '-' + subclassSlug
    const resourceId = 'tp-vss-' + classSlug + '-' + subclassSlug + '-' + featureSlug
    const draft = draft2024({ classId, subclassId, targetLevel: level, enabledSourceIds: [source] })
    const resources = listSessionResources(draft)
    expect(resources.find(resource => resource.id === resourceId)).toMatchObject({ max: 1, recovery })
    for (const invalid of [{ ...draft, targetLevel: level - 1 }, { ...draft, enabledSourceIds: [] }, { ...draft, subclassId: undefined }]) {
      expect(listSessionResources(invalid).some(resource => resource.id === resourceId)).toBe(false)
    }
    const state = createInitialSessionState(draft.id, 10)
    const used = applyResourceChange(state, resourceId, 1, 1).state
    expect(applyResourceChange(used, resourceId, 1, 1)).toEqual({ state: used, clamped: true })
    expect(getResourceUsed(applyRestRecovery(used, resources, 'short-rest'), resourceId)).toBe(afterShortRest)
    expect(getResourceUsed(applyRestRecovery(used, resources, 'long-rest'), resourceId)).toBe(0)
  })

  it('兼职按实际职业等级解锁，不因总等级提前取得', () => {
    const monk = 'class-2024-monk'
    const fighter = 'class-2024-fighter'
    const subclassId = 'subclass-2024-tp-vss-monk-streetfighter'
    const draft = draft2024({ classId: fighter, targetLevel: 20, enabledSourceIds: [source] })
    const mixed = { ...draft, multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 3 }, { classId: monk, level: 17, subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).some(resource => resource.id === 'tp-vss-monk-streetfighter-ko')).toBe(true)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 4 }, { classId: monk, level: 16, subclassId }] } }
    expect(listSessionResources(below).some(resource => resource.id === 'tp-vss-monk-streetfighter-ko')).toBe(false)
  })
})
