import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-crooked-moon'
const rogue = 'class-2024-rogue'
const warlock = 'class-2024-warlock'
const sinner = 'subclass-2024-tp-cm-rogue-sinner'
const fool = 'subclass-2024-tp-cm-warlock-great-fool'
const hex = 'tp-cm-rogue-sinner-hex-slinger'
const joke = 'tp-cm-warlock-great-fool-killing-joke'
const japes = 'tp-cm-warlock-great-fool-jesters-japes'

function character(classId: string, subclassId: string, targetLevel: number, cha: number): CharacterDraft {
  const draft = draft2024({ classId, subclassId, targetLevel, enabledSourceIds: [source] })
  return { ...draft, baseAbilities: { ...draft.baseAbilities, cha } }
}

function resources(draft: CharacterDraft) {
  return listSessionResources(draft, deriveCharacter(draft).modifiers)
}

describe('降咒客、致命玩笑与弄臣戏谑独立资源池', () => {
  it('降咒客3级按魅力调整值，无最低一次限定，短休全回', () => {
    expect(resources(character(rogue, sinner, 2, 16)).find(item => item.id === hex)).toBeUndefined()
    for (const cha of [8, 10]) expect(resources(character(rogue, sinner, 3, cha)).find(item => item.id === hex)).toBeUndefined()
    const draft = character(rogue, sinner, 3, 16)
    const available = resources(draft)
    expect(available.find(item => item.id === hex)).toMatchObject({ max: 3, recovery: 'short-rest' })
    expect(resources({ ...draft, enabledSourceIds: [] }).find(item => item.id === hex)).toBeUndefined()
    const spent = applyResourceChange(createInitialSessionState(draft.id, 20), hex, 2, 3).state
    expect(getResourceUsed(applyRestRecovery(spent, available, 'short-rest'), hex)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'long-rest'), hex)).toBe(0)
  })

  it('致命玩笑3级最低一次，短休只回一次而长休全部回；6级额外独立弄臣戏谑', () => {
    expect(resources(character(warlock, fool, 2, 16)).find(item => item.id === joke)).toBeUndefined()
    expect(resources(character(warlock, fool, 3, 8)).find(item => item.id === joke)).toMatchObject({ max: 1, recovery: 'short-rest', shortRestRecovery: 1 })
    expect(resources(character(warlock, fool, 5, 16)).find(item => item.id === japes)).toBeUndefined()
    const draft = character(warlock, fool, 6, 16)
    const available = resources(draft)
    expect(available.find(item => item.id === joke)).toMatchObject({ max: 3, recovery: 'short-rest', shortRestRecovery: 1 })
    expect(available.find(item => item.id === japes)).toMatchObject({ max: 1, recovery: 'short-rest' })
    expect(resources({ ...draft, enabledSourceIds: [] }).some(item => item.id === joke || item.id === japes)).toBe(false)
    const spentJoke = applyResourceChange(createInitialSessionState(draft.id, 20), joke, 3, 3).state
    expect(getResourceUsed(spentJoke, japes)).toBe(0)
    const spent = applyResourceChange(spentJoke, japes, 1, 1).state
    const short = applyRestRecovery(spent, available, 'short-rest')
    const long = applyRestRecovery(spent, available, 'long-rest')
    expect(getResourceUsed(short, joke)).toBe(2)
    expect(getResourceUsed(short, japes)).toBe(0)
    expect(getResourceUsed(long, joke)).toBe(0)
    expect(getResourceUsed(long, japes)).toBe(0)
  })

  it('兼职按所属职业等级解锁，三类资源各自计数，魅力调整值共用', () => {
    const draft = character(rogue, sinner, 9, 16)
    const mixed = { ...draft, multiclass: { enabled: true, primaryClassId: rogue,
      classes: [{ classId: rogue, level: 3, subclassId: sinner }, { classId: warlock, level: 6, subclassId: fool }], levelOrder: [] } }
    expect(resources(mixed).filter(item => [hex, joke, japes].includes(item.id))).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: hex, max: 3 }), expect.objectContaining({ id: joke, max: 3 }), expect.objectContaining({ id: japes, max: 1 }),
    ]))
    const lower = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: rogue, level: 4, subclassId: sinner }, { classId: warlock, level: 5, subclassId: fool }] } }
    expect(resources(lower).find(item => item.id === japes)).toBeUndefined()
    const lowRogue = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: rogue, level: 2, subclassId: sinner }, { classId: warlock, level: 7, subclassId: fool }] } }
    expect(resources(lowRogue).find(item => item.id === hex)).toBeUndefined()
  })
})
