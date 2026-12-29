import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const rogue = 'class-2024-rogue'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cbt-rogue-shadowstalker'
const source = 'source-2024-tp-cthulhu-torchlight'
const prefix = 'tp-cbt-rogue-shadowstalker-'
const motes = `${prefix}shadow-motes`
const succor = `${prefix}shadowed-succor`
const shadow = `${prefix}true-shadow`
const draft = (level: number) => draft2024({ classId: rogue, subclassId, targetLevel: level, enabledSourceIds: [source] })
const pools = (character: CharacterDraft) => listSessionResources(character).filter(resource => resource.id.startsWith(prefix))

describe('暗影潜行者固定资源', () => {
  it.each([3, 6, 9, 13, 17, 20])('幽影尘埃上限等于游荡者%i级', level => {
    expect(pools(draft(level)).find(resource => resource.id === motes)).toMatchObject({ max: level, recovery: 'long-rest', unit: '点' })
  })
  it('3/9/17级分别解锁对应池，暗影之门不另建资源', () => {
    expect(pools(draft(2))).toEqual([])
    expect(pools(draft(3)).map(resource => resource.id)).toEqual([motes])
    expect(pools(draft(8)).map(resource => resource.id)).toEqual([motes])
    expect(pools(draft(9)).map(resource => resource.id)).toEqual([motes, succor])
    expect(pools(draft(16)).map(resource => resource.id)).toEqual([motes, succor])
    expect(pools(draft(17))).toMatchObject([{ id: motes, max: 17 }, { id: succor, max: 1, recovery: 'long-rest' }, { id: shadow, max: 1, recovery: 'long-rest' }])
  })
  it('三类池独立记账；短休不恢复、长休全部恢复、手动击倒回充1点', () => {
    const character = draft(17)
    const resources = pools(character)
    const initial = createInitialSessionState(character.id, 10)
    const usedMotes = applyResourceChange(initial, motes, 4, 17).state
    const recoverMote = applyResourceChange(usedMotes, motes, -1, 17).state
    expect(getResourceUsed(recoverMote, motes)).toBe(3)
    expect(getResourceUsed(recoverMote, succor)).toBe(0)
    expect(getResourceUsed(recoverMote, shadow)).toBe(0)
    const usedSuccor = applyResourceChange(recoverMote, succor, 1, 1).state
    const spent = applyResourceChange(usedSuccor, shadow, 1, 1).state
    const short = applyRestRecovery(spent, resources, 'short-rest')
    expect([motes, succor, shadow].map(id => getResourceUsed(short, id))).toEqual([3, 1, 1])
    const long = applyRestRecovery(spent, resources, 'long-rest')
    expect([motes, succor, shadow].map(id => getResourceUsed(long, id))).toEqual([0, 0, 0])
  })
  it('兼职按游荡者等级解锁，关源或错误父职业撤销', () => {
    const mixed = { ...draft(9), classId: fighter, subclassId: undefined, targetLevel: 18, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 9 }, { classId: rogue, level: 9, subclassId }], levelOrder: [] } }
    expect(pools(mixed)).toMatchObject([{ id: motes, max: 9 }, { id: succor, max: 1 }])
    expect(pools({ ...mixed, enabledSourceIds: [] })).toEqual([])
    expect(pools({ ...draft(17), classId: fighter })).toEqual([])
  })
})
