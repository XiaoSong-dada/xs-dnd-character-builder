import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const classId = 'class-2024-pugilist'
const subclassId = 'subclass-2024-pugilist-vinegar'
const source = 'source-2024-tp-pugilist'
const parent = subclassId + '-tricks'
const ids = ['heelstomper', 'low-blow', 'pocket-sand'].map(slug => parent + '-' + slug)
const draft = draft2024({ classId, subclassId, targetLevel: 6, enabledSourceIds: [source] })

describe('怒雷恶氓腌臜诡技独立计数', () => {
  it('六级三个诡技独立使用一次，各短休或长休恢复', () => {
    const resources = listSessionResources(draft)
    expect(resources.filter(item => item.id.startsWith(parent))).toMatchObject(ids.map(id => ({ id, max: 1, recovery: 'short-rest' })))
    const initial = createInitialSessionState(draft.id, 10)
    const first = applyResourceChange(initial, ids[0]!, 1, 1).state
    expect(ids.map(id => getResourceUsed(first, id))).toEqual([1, 0, 0])
    expect(applyResourceChange(first, ids[0]!, 1, 1)).toEqual({ state: first, clamped: true })
    const all = ids.slice(1).reduce((state, id) => applyResourceChange(state, id, 1, 1).state, first)
    expect(ids.map(id => getResourceUsed(all, id))).toEqual([1, 1, 1])
    expect(ids.map(id => getResourceUsed(applyRestRecovery(all, resources, 'short-rest'), id))).toEqual([0, 0, 0])
    expect(ids.map(id => getResourceUsed(applyRestRecovery(all, resources, 'long-rest'), id))).toEqual([0, 0, 0])
  })

  it('十七级新增两项，五个池分别计数并短休恢复，十六级仍只有原三项', () => {
    const veteran = { ...draft, targetLevel: 17 }
    const allIds = [...ids, parent + '-rabbit-punch', parent + '-sucker-punch']
    expect(listSessionResources({ ...veteran, targetLevel: 16 }).filter(item => item.id.startsWith(parent))).toHaveLength(3)
    const resources = listSessionResources(veteran)
    expect(resources.filter(item => item.id.startsWith(parent))).toMatchObject(allIds.map(id => ({ id, max: 1, recovery: 'short-rest' })))
    const initial = createInitialSessionState(veteran.id, 10)
    const first = applyResourceChange(initial, allIds[3]!, 1, 1).state
    expect(allIds.map(id => getResourceUsed(first, id))).toEqual([0, 0, 0, 1, 0])
    expect(applyResourceChange(first, allIds[3]!, 1, 1)).toEqual({ state: first, clamped: true })
    const all = allIds.filter(id => id !== allIds[3]).reduce((state, id) => applyResourceChange(state, id, 1, 1).state, first)
    expect(allIds.map(id => getResourceUsed(applyRestRecovery(all, resources, 'short-rest'), id))).toEqual([0, 0, 0, 0, 0])
    expect(allIds.map(id => getResourceUsed(applyRestRecovery(all, resources, 'long-rest'), id))).toEqual([0, 0, 0, 0, 0])
    expect(listSessionResources({ ...veteran, enabledSourceIds: [] }).some(item => item.id.startsWith(parent))).toBe(false)
  })

  it('低等级、关源或换子职撤销资源；兼职按实际拳斗士等级', () => {
    for (const invalid of [{ ...draft, targetLevel: 5 }, { ...draft, enabledSourceIds: [] }, { ...draft, subclassId: undefined }]) {
      expect(listSessionResources(invalid).some(item => item.id.startsWith(parent))).toBe(false)
    }
    const fighter = 'class-2024-fighter'
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 10, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 4 }, { classId, level: 6, subclassId }], levelOrder: [] } }
    expect(listSessionResources(mixed).filter(item => item.id.startsWith(parent))).toHaveLength(3)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 5 }, { classId, level: 5, subclassId }] } }
    expect(listSessionResources(below).some(item => item.id.startsWith(parent))).toBe(false)
  })
})
