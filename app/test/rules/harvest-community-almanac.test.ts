import { describe, expect, it } from 'vitest'

import { deriveCharacter, proficiencyBonus } from '@/rules/derive'
import { buildTimelineForDraft } from '@/rules/timeline'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../fixtures/draft-2024'

const cleric = 'class-2024-cleric'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cm-cleric-harvest'
const source = 'source-2024-tp-crooked-moon'
const checkpointId = 'subclass-feature-tp-cm-cleric-harvest-community-almanac'

function character(targetLevel: number, skillIds = ['skill-nature']): CharacterDraft {
  return draft2024({ classId: cleric, subclassId, targetLevel, enabledSourceIds: [source], selections: [selection(checkpointId, skillIds)] })
}

function proficient(draft: CharacterDraft, skill: string): boolean {
  return deriveCharacter(draft).skills[skill]?.sources.some(item => item.label === '技能熟练' && item.value === proficiencyBonus(draft.targetLevel)) ?? false
}

describe('丰收领域地方历法技能熟练', () => {
  it('牧师3级须从自然与求生选择一项，2级未解锁', () => {
    const draft = character(3)
    expect(buildTimelineForDraft(draft).find(item => item.id === checkpointId)).toMatchObject({
      required: true, minSelections: 1, maxSelections: 1, optionIds: ['skill-nature', 'skill-survival'],
    })
    expect(buildTimelineForDraft(character(2)).find(item => item.id === checkpointId)).toBeUndefined()
    expect(proficient(draft, 'skill-nature')).toBe(true)
    expect(proficient(draft, 'skill-survival')).toBe(false)
    expect(proficient(character(3, ['skill-survival']), 'skill-survival')).toBe(true)
    expect(proficient(character(3, ['skill-survival']), 'skill-nature')).toBe(false)
    expect(proficient(character(3, ['skill-nature', 'skill-survival']), 'skill-nature')).toBe(false)
    expect(proficient(character(3, ['skill-survival', 'skill-nature']), 'skill-survival')).toBe(false)
    expect(proficient(character(3, ['skill-history']), 'skill-history')).toBe(false)
    expect(proficient(character(2), 'skill-nature')).toBe(false)
  })

  it('关闭来源撤销检查点和熟练；兼职按牧师等级解锁，以总等级熟练加值结算', () => {
    const mixed = { ...character(3), classId: fighter, subclassId: undefined, targetLevel: 9,
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 6 }, { classId: cleric, level: 3, subclassId }], levelOrder: [] } }
    expect(buildTimelineForDraft(mixed).find(item => item.id === checkpointId)?.optionIds).toEqual(['skill-nature', 'skill-survival'])
    expect(proficient(mixed, 'skill-nature')).toBe(true)
    const closed = { ...mixed, enabledSourceIds: [] }
    expect(buildTimelineForDraft(closed).find(item => item.id === checkpointId)).toBeUndefined()
    expect(proficient(closed, 'skill-nature')).toBe(false)
    const lowCleric = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 7 }, { classId: cleric, level: 2, subclassId }] } }
    expect(buildTimelineForDraft(lowCleric).find(item => item.id === checkpointId)).toBeUndefined()
    expect(proficient(lowCleric, 'skill-nature')).toBe(false)
  })
})
