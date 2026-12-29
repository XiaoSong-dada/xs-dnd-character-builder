import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { getRulesRepository } from '@/rules/repositories'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-crooked-moon'
const bard = 'class-2024-bard'
const sorcerer = 'class-2024-sorcerer'
const cases = [
  { id: 'tp-cm-bard-whistle-ride-the-rails', classId: bard, subclassId: 'subclass-2024-tp-cm-bard-whistle', level: 6, note: '三环及以上法术位' },
  { id: 'tp-cm-bard-whistle-last-stop', classId: bard, subclassId: 'subclass-2024-tp-cm-bard-whistle', level: 14, note: '七环及以上法术位' },
  { id: 'tp-cm-sorcerer-crimson-sanguine-feast', classId: sorcerer, subclassId: 'subclass-2024-tp-cm-sorcerer-crimson', level: 18, note: '5点术法点' },
]

function character(entry: typeof cases[number], targetLevel = entry.level): CharacterDraft {
  return draft2024({ classId: entry.classId, subclassId: entry.subclassId, targetLevel, enabledSourceIds: [source] })
}

function resources(draft: CharacterDraft) {
  return listSessionResources(draft, deriveCharacter(draft).modifiers)
}

describe('歪曲之月独立长休资源池', () => {
  it.each(cases)('$id 在所属等级获得一次独立使用次数，短休不恢复、长休恢复', (entry) => {
    const draft = character(entry)
    const feature = getRulesRepository('5e-2024').getSubclass(entry.subclassId)?.features.find(item => item.id === entry.id)
    expect(feature?.resource).toMatchObject({ maxByLevel: [1], recovery: 'long-rest', note: expect.stringContaining(entry.note) })
    expect(resources(character(entry, entry.level - 1)).find(item => item.id === entry.id)).toBeUndefined()
    expect(resources({ ...draft, enabledSourceIds: [] }).find(item => item.id === entry.id)).toBeUndefined()
    const available = resources(draft)
    expect(available.filter(item => item.id === entry.id)).toEqual([expect.objectContaining({ max: 1, recovery: 'long-rest' })])
    const initial = createInitialSessionState(draft.id, 20)
    const spent = applyResourceChange(initial, entry.id, 1, 1).state
    expect(spent.resourceUsage).toEqual({ [entry.id]: 1 })
    expect(spent.usedSpellSlots).toEqual(initial.usedSpellSlots)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'short-rest'), entry.id)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, available, 'long-rest'), entry.id)).toBe(0)
  })

  it.each(cases)('$id 兼职按所属职业实际等级解锁', (entry) => {
    const fighter = 'class-2024-fighter'
    const base = character(entry)
    const mixed = { ...base, classId: fighter, subclassId: undefined, targetLevel: entry.level + 1,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 1 }, { classId: entry.classId, level: entry.level, subclassId: entry.subclassId }], levelOrder: [] } }
    expect(resources(mixed).find(item => item.id === entry.id)).toMatchObject({ max: 1 })
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 2 }, { classId: entry.classId, level: entry.level - 1, subclassId: entry.subclassId }] } }
    expect(resources(earlier).find(item => item.id === entry.id)).toBeUndefined()
  })

  it('灵哨学院两个特性各自有一次资源，消费其一不消费另一项或诗人激励', () => {
    const [ride, stop] = cases
    if (!ride || !stop) throw new Error('缺少灵哨学院资源')
    const draft = character(stop)
    expect(resources(draft).filter(item => item.id === ride.id || item.id === stop.id)).toHaveLength(2)
    const spent = applyResourceChange(createInitialSessionState(draft.id, 20), ride.id, 1, 1).state
    expect(getResourceUsed(spent, stop.id)).toBe(0)
    expect(getResourceUsed(spent, 'bard-2024-class-bardic-inspiration')).toBe(0)
  })
})
