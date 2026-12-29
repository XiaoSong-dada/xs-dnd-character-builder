import { describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const sourceId = 'source-2024-tp-valdas-spire'
const bard = 'class-2024-bard'
const paladin = 'class-2024-paladin'
const warlock = 'class-2024-warlock'
const fighter = 'class-2024-fighter'

const cases = [
  { classId: bard, subclassId: 'subclass-2024-tp-vss-bard-persona', id: 'tp-vss-bard-persona-virtuoso-skill', level: 6 },
  { classId: paladin, subclassId: 'subclass-2024-tp-vss-paladin-revelry', id: 'tp-vss-paladin-revelry-merrymaker', level: 15 },
  { classId: warlock, subclassId: 'subclass-2024-tp-vss-warlock-future-you', id: 'tp-vss-warlock-future-you-fewer-scars', level: 6 },
] as const

function character(entry: typeof cases[number], cha: number, level: number = entry.level): CharacterDraft {
  return draft2024({ classId: entry.classId, subclassId: entry.subclassId, targetLevel: level, enabledSourceIds: [sourceId],
    baseAbilities: { str: 15, dex: 14, con: 13, int: 8, wis: 12, cha } })
}

function resource(draft: CharacterDraft, id: string) {
  return listSessionResources(draft, deriveCharacter(draft).modifiers).find(item => item.id === id)
}

describe('瓦尔达秘密尖塔的子职次数资源', () => {
  it.each(cases)('$id 按所属职业解锁及恢复资源', entry => {
    const draft = character(entry, 18)
    const fixed = entry.classId === warlock
    const max = fixed ? 2 : 4
    const timing = fixed ? 'short-rest' : 'long-rest'
    expect(resource(draft, entry.id)).toMatchObject({ max, recovery: timing })
    expect(resource(character(entry, 8), entry.id)?.max).toBe(fixed ? 2 : 1)
    expect(resource(character(entry, 18, entry.level - 1), entry.id)).toBeUndefined()
    expect(resource({ ...draft, enabledSourceIds: [] }, entry.id)).toBeUndefined()
    expect(resource({ ...draft, subclassId: undefined }, entry.id)).toBeUndefined()

    const resources = listSessionResources(draft, deriveCharacter(draft).modifiers)
    const initial = createInitialSessionState(draft.id, 10)
    const spent = applyResourceChange(initial, entry.id, max, max).state
    expect(applyResourceChange(spent, entry.id, 1, max)).toEqual({ state: spent, clamped: true })
    const shortRest = applyRestRecovery(spent, resources, 'short-rest')
    expect(getResourceUsed(shortRest, entry.id)).toBe(fixed ? 1 : max)
    expect(getResourceUsed(applyRestRecovery(shortRest, resources, 'long-rest'), entry.id)).toBe(0)
  })

  it('兼职按职业实际等级启用次数，而非角色总等级', () => {
    const entry = cases[2]
    const draft = character(entry, 18)
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 10,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 4 }, { classId: warlock, level: 6, subclassId: entry.subclassId }], levelOrder: [] } }
    expect(resource(mixed, entry.id)).toMatchObject({ max: 2, shortRestRecovery: 1 })
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 5 }, { classId: warlock, level: 5, subclassId: entry.subclassId }] } }
    expect(resource(earlier, entry.id)).toBeUndefined()
  })
})
