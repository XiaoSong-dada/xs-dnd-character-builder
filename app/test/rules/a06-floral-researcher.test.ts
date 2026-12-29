import { describe, expect, it } from 'vitest'
import { deriveCharacter, proficiencyBonus } from '@/rules/derive'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../fixtures/draft-2024'

const ranger = 'class-2024-ranger'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-fgd-ranger-wildwarden'
const sourceId = 'source-2024-tp-floral-dragons'
const checkpointId = 'subclass-feature-tp-fgd-ranger-wildwarden-research-skills'
const collaboration = 'tp-fgd-ranger-wildwarden-floral-collaboration'
const dragon = 'spell-2024-summon-dragon'
const resourceId = `${collaboration}:${dragon}`

const character = (targetLevel: number, skills = ['skill-history']) => draft2024({
  classId: ranger, subclassId, targetLevel, enabledSourceIds: [sourceId], selections: [selection(checkpointId, skills)],
})

function freeDragon(draft: CharacterDraft) {
  return getSpellFreeCastings(draft).filter(grant => grant.sourceId === collaboration)
}

function isHistoryProficient(draft: CharacterDraft) {
  const derived = deriveCharacter(draft)
  return derived.skills['skill-history']?.sources.some(source => source.label === '技能熟练' && source.value === proficiencyBonus(draft.targetLevel)) ?? false
}

describe('巡野客专精研究与花卉协作', () => {
  it('游侠3级具备历史、调查、自然三选一熟练，合法改选才生效', () => {
    const draft = character(3)
    expect(buildTimelineForDraft(draft).find(item => item.id === checkpointId)).toMatchObject({
      required: true, minSelections: 1, maxSelections: 1, optionIds: ['skill-history', 'skill-investigation', 'skill-nature'],
    })
    expect(buildTimelineForDraft(character(2)).find(item => item.id === checkpointId)).toBeUndefined()
    expect(isHistoryProficient(draft)).toBe(true)
    expect(isHistoryProficient(character(3, ['skill-nature']))).toBe(false)
    expect(isHistoryProficient(character(3, ['skill-history', 'skill-nature']))).toBe(false)
    expect(isHistoryProficient({ ...draft, enabledSourceIds: [] })).toBe(false)
    expect(isHistoryProficient(character(2))).toBe(false)
  })

  it('花卉协作在游侠15级授予一项独立免位次数，长休全回且不会加入常备法表', () => {
    const draft = character(15)
    expect(freeDragon(character(14))).toEqual([])
    expect(freeDragon(draft)).toMatchObject([{ spellId: dragon, count: 1, recovery: 'long-rest', ability: 'wis' }])
    expect(getAlwaysPreparedSpellIds(draft)).not.toContain(dragon)
    expect(freeDragon({ ...draft, enabledSourceIds: [] })).toEqual([])
    const resources = listSessionResources(draft, deriveCharacter(draft).modifiers)
    expect(resources.find(resource => resource.id === resourceId)).toMatchObject({ max: 1, recovery: 'long-rest', spellId: dragon })
    const initial = createInitialSessionState(draft.id, 10)
    const spent = applyResourceChange(initial, resourceId, 1, 1).state
    expect(spent.usedSpellSlots).toEqual(initial.usedSpellSlots)
    expect(getResourceUsed(applyRestRecovery(spent, resources, 'short-rest'), resourceId)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, resources, 'long-rest'), resourceId)).toBe(0)
  })

  it('兼职按游侠实际等级授予，技能熟练仍使用角色总等级的熟练加值', () => {
    const mixed = { ...character(15), targetLevel: 19, classId: fighter, subclassId: undefined,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 4 }, { classId: ranger, level: 15, subclassId }], levelOrder: [] } }
    expect(isHistoryProficient(mixed)).toBe(true)
    expect(freeDragon(mixed)).toHaveLength(1)
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 5 }, { classId: ranger, level: 14, subclassId }] } }
    expect(freeDragon(earlier)).toEqual([])
    expect(isHistoryProficient(earlier)).toBe(true)
  })
})

describe('巡野客专精研究的智力检定加值', () => {
  const skills = ['skill-arcana', 'skill-history', 'skill-investigation', 'skill-nature', 'skill-religion']
  const skilled = { ...character(3, []), baseAbilities: { ...character(3).baseAbilities, wis: 18 } }

  it('3级起五项智力技能从同一特性取得感知调整值加值，其他技能、智力调整值及豁免保持原值', () => {
    const atTwo = deriveCharacter({ ...skilled, targetLevel: 2 })
    const atThree = deriveCharacter(skilled)
    for (const id of skills) {
      expect(atThree.skills[id]?.value).toBe((atTwo.skills[id]?.value ?? 0) + 4)
      expect(atThree.skills[id]?.sources).toContainEqual(expect.objectContaining({ label: '专精研究', value: 4 }))
    }
    expect(atThree.modifiers.int).toBe(atTwo.modifiers.int)
    expect(atThree.savingThrows.int).toEqual(atTwo.savingThrows.int)
    expect(atThree.skills['skill-perception']).toEqual(atTwo.skills['skill-perception'])
    expect(atThree.skills['skill-athletics']).toEqual(atTwo.skills['skill-athletics'])
  })

  it('负感知调整值时仍至少加1；关闭来源即失效', () => {
    const lowWis = { ...skilled, baseAbilities: { ...skilled.baseAbilities, wis: 8 } }
    const active = deriveCharacter(lowWis)
    const closed = deriveCharacter({ ...lowWis, enabledSourceIds: [] })
    expect(active.modifiers.wis).toBe(-1)
    for (const id of skills) {
      expect(active.skills[id]?.value).toBe((closed.skills[id]?.value ?? 0) + 1)
      expect(active.skills[id]?.sources).toContainEqual(expect.objectContaining({ label: '专精研究', value: 1 }))
      expect(closed.skills[id]?.sources.some(source => source.label === '专精研究')).toBe(false)
    }
  })

  it('兼职按游侠实际等级触发，不以其他职业累计等级提前获得', () => {
    const mixed = { ...skilled, targetLevel: 8, classId: fighter, subclassId: undefined,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 5 }, { classId: ranger, level: 3, subclassId }], levelOrder: [] } }
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 6 }, { classId: ranger, level: 2, subclassId }] } }
    expect(deriveCharacter(mixed).skills['skill-arcana']?.value).toBe((deriveCharacter(earlier).skills['skill-arcana']?.value ?? 0) + 4)
  })
})
