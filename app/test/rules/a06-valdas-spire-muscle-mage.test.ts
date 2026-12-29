import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const barbarian = 'class-2024-barbarian'
const subclassId = 'subclass-2024-tp-vss-barbarian-muscle-mage'
const prefix = 'tp-vss-barbarian-muscle-mage-spells'
const ids = ['burning-hands', 'magic-missile', 'shield'].map(slug => prefix + '-' + slug)
const draft = draft2024({ classId: barbarian, subclassId, targetLevel: 6, enabledSourceIds: ['source-2024-tp-valdas-spire'] })

describe('肌肉法师拟法术独立计数', () => {
  it('六级三项各有独立长休一次资源，不作为真正法术授予', () => {
    const resources = listSessionResources(draft)
    expect(resources.filter(resource => resource.id.startsWith(prefix))).toMatchObject(ids.map(id => ({ id, max: 1, recovery: 'long-rest' })))
    expect(getAlwaysPreparedSpellIds(draft)).toEqual([])
    expect(getSpellFreeCastings(draft)).toEqual([])
    const initial = createInitialSessionState(draft.id, 10)
    const first = applyResourceChange(initial, ids[0]!, 1, 1).state
    expect(ids.map(id => getResourceUsed(first, id))).toEqual([1, 0, 0])
    expect(applyResourceChange(first, ids[0]!, 1, 1)).toEqual({ state: first, clamped: true })
    const spent = ids.slice(1).reduce((state, id) => applyResourceChange(state, id, 1, 1).state, first)
    expect(ids.map(id => getResourceUsed(applyRestRecovery(spent, resources, 'short-rest'), id))).toEqual([1, 1, 1])
    expect(ids.map(id => getResourceUsed(applyRestRecovery(spent, resources, 'long-rest'), id))).toEqual([0, 0, 0])
  })

  it('来源、子职、实际野蛮人等级无效时三个池均撤销', () => {
    for (const invalid of [{ ...draft, targetLevel: 5 }, { ...draft, enabledSourceIds: [] }, { ...draft, subclassId: undefined }]) {
      expect(listSessionResources(invalid).some(resource => resource.id.startsWith(prefix))).toBe(false)
    }
    const fighter = 'class-2024-fighter'
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 10, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 4 }, { classId: barbarian, level: 6, subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).filter(resource => resource.id.startsWith(prefix))).toHaveLength(3)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 5 }, { classId: barbarian, level: 5, subclassId }] } }
    expect(listSessionResources(below).some(resource => resource.id.startsWith(prefix))).toBe(false)
  })
})
