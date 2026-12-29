import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-crooked-moon'
const sorcerer = 'class-2024-sorcerer'
const ranger = 'class-2024-ranger'
const crimson = 'subclass-2024-tp-cm-sorcerer-crimson'
const harbinger = 'subclass-2024-tp-cm-ranger-grim-harbinger'
const blood = 'tp-cm-sorcerer-crimson-blood-well'
const omen = 'tp-cm-ranger-grim-harbinger-omen-of-doom'
const sealed = 'tp-cm-ranger-grim-harbinger-sealed-fate'
const bloodFeast = 'tp-cm-sorcerer-crimson-sanguine-feast'
const crimsonDraft = (targetLevel: number) => draft2024({ classId: sorcerer, subclassId: crimson, targetLevel, enabledSourceIds: [source] })
const grimDraft = (targetLevel: number) => draft2024({ classId: ranger, subclassId: harbinger, targetLevel, enabledSourceIds: [source] })

describe('血源、死兆星闪与宿命已定次数', () => {
  it('猩红术士3级单份血源，长休恢复，共享使用不生成重复池', () => {
    expect(listSessionResources(crimsonDraft(2)).some(item => item.id === blood)).toBe(false)
    const draft = crimsonDraft(18)
    const pools = listSessionResources(draft)
    expect(pools.filter(item => item.id.startsWith('tp-cm-sorcerer-crimson-')).map(item => item.id)).toEqual([blood, bloodFeast])
    expect(pools.find(item => item.id === blood)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), blood, 1, 1).state
    expect(getResourceUsed(spent, bloodFeast)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), blood)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), blood)).toBe(0)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(item => item.id === blood)).toBe(false)
  })
  it('死兆星闪3级按感知最低1，短休或长休回满；宿命已定15级独立长休1', () => {
    expect(listSessionResources(grimDraft(2), { wis: 4 }).some(item => item.id === omen)).toBe(false)
    expect(listSessionResources(grimDraft(3), { wis: -2 }).find(item => item.id === omen)).toMatchObject({ max: 1, recovery: 'short-rest' })
    expect(listSessionResources(grimDraft(14), { wis: 4 }).some(item => item.id === sealed)).toBe(false)
    const draft = grimDraft(15)
    const pools = listSessionResources(draft, { wis: 4 })
    expect(pools.find(item => item.id === omen)).toMatchObject({ max: 4, recovery: 'short-rest' })
    expect(pools.find(item => item.id === sealed)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const usedOmen = applyResourceChange(createInitialSessionState(draft.id, 10), omen, 3, 4).state
    expect(getResourceUsed(usedOmen, sealed)).toBe(0)
    const spent = applyResourceChange(usedOmen, sealed, 1, 1).state
    const short = applyRestRecovery(spent, pools, 'short-rest')
    expect([omen, sealed].map(id => getResourceUsed(short, id))).toEqual([0, 1])
    expect([omen, sealed].map(id => getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), id))).toEqual([0, 0])
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }, { wis: 4 }).some(item => [omen, sealed].includes(item.id))).toBe(false)
  })
  it('兼职按实际职业等级同时授予血源和死兆星闪，宿命已定需游侠15级', () => {
    const draft = { ...crimsonDraft(3), targetLevel: 18, multiclass: { enabled: true, primaryClassId: sorcerer,
      classes: [{ classId: sorcerer, level: 3, subclassId: crimson }, { classId: ranger, level: 15, subclassId: harbinger }], levelOrder: [] } }
    const pools = listSessionResources(draft, { wis: 2 })
    expect(pools.find(item => item.id === blood)?.max).toBe(1)
    expect(pools.find(item => item.id === omen)?.max).toBe(2)
    expect(pools.find(item => item.id === sealed)?.max).toBe(1)
    const below = { ...draft, multiclass: { ...draft.multiclass, classes: [{ classId: sorcerer, level: 4, subclassId: crimson }, { classId: ranger, level: 14, subclassId: harbinger }] } }
    expect(listSessionResources(below).some(item => item.id === sealed)).toBe(false)
    expect(listSessionResources(below).some(item => item.id === omen)).toBe(true)
  })
})
