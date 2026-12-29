import { describe, expect, it } from 'vitest'
import { rulesRepository as repo } from '@/rules/repository'
import { deriveCharacter } from '@/rules/derive'
import { getRequiredLanguageCount } from '@/rules/languages'
import { getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import { listSessionResources } from '@/rules/session-resources'
import { applyRestRecovery, applyResourceChange } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { draft2024, selection } from '../fixtures/draft-2024'

const legacy = repo.subclasses.filter(s => /^subclass-2014-tp-(tal|gh|gsb2)-/.test(s.id))
function draft(slug: string, level = 20) {
  const branch = legacy.find(s => s.id.endsWith('-' + slug))!
  return draft2024({ ruleset: '5e-2014', classId: branch.classId, subclassId: branch.id, enabledSourceIds: branch.sourceIds, targetLevel: level })
}

describe('A06 三本旧扩展子职', () => {
  it('27子职来源与分级常备均闭合，关书不残留', () => {
    expect(legacy).toHaveLength(27)
    for (const branch of legacy) {
      const d = draft2024({ ruleset: '5e-2014', classId: branch.classId, subclassId: branch.id, enabledSourceIds: branch.sourceIds, targetLevel: 20 })
      const fixed = Object.values(branch.alwaysPreparedSpellIdsByLevel ?? {}).flat()
      for (const id of [...fixed, ...(branch.spellbookSpellIds ?? [])]) expect(repo.getSpell(id), id).toBeDefined()
      expect(getAlwaysPreparedSpellIds(d)).toEqual(expect.arrayContaining(fixed))
      expect(getAlwaysPreparedSpellIds({ ...d, enabledSourceIds: [] }).filter(id => fixed.includes(id))).toEqual([])
      const pools = listSessionResources(d, { wis: 3, cha: 2 })
      for (const f of branch.features.filter(f => f.resource)) expect(pools.some(r => r.id === f.id), f.id).toBe(true)
    }
    expect(getAlwaysPreparedSpellIds(draft('moon', 3))).toHaveLength(4)
    expect(getAlwaysPreparedSpellIds(draft('zeal', 17))).toHaveLength(10)
    expect(getAlwaysPreparedSpellIds(draft('festus', 9))).toHaveLength(10)
    expect(repo.getSubclass(draft('many-headed').subclassId!)?.spellbookSpellIds).toHaveLength(10)
  })
  it('钴魂宗逐次授予语言及技能，已熟练转专精', () => {
    const d = draft('cobalt-soul', 17)
    const options = buildTimelineForDraft(d).filter(cp => cp.id.includes('mystical-erudition'))
    expect(options.map(cp => cp.level)).toEqual([6, 11, 17])
    expect(getRequiredLanguageCount(d, repo)).toBe(3)
    const completed = { ...d, backgroundId: 'background-2014-sage', backgroundSkillIds: ['skill-history'], selections: [
      selection(options[0]!.id, ['skill-history']), selection(options[1]!.id, ['skill-arcana']), selection(options[2]!.id, ['skill-religion']),
    ] }
    const skills = deriveCharacter(completed).skills
    expect(skills['skill-history']?.value).toBe(11)
    expect(skills['skill-arcana']?.value).toBe(5)
    expect(getRequiredLanguageCount({ ...d, enabledSourceIds: [] }, repo)).toBe(0)
    expect(getRequiredLanguageCount({ ...d, targetLevel: 10 }, repo)).toBe(1)
    expect(getRequiredLanguageCount({ ...d, targetLevel: 5 }, repo)).toBe(0)
    expect(deriveCharacter({ ...completed, targetLevel: 10 }).skills['skill-arcana']?.value).toBe(-1)
    expect(deriveCharacter({ ...completed, enabledSourceIds: [] }).skills['skill-history']?.value).toBe(5)
    const repeated = { ...completed, backgroundSkillIds: [], selections: [
      selection(options[0]!.id, ['skill-nature']), selection(options[1]!.id, ['skill-nature']),
    ] }
    expect(deriveCharacter(repeated).skills['skill-nature']?.value).toBe(5)
  })
  it('兼职时使用武僧职业等级计算额外语言', () => {
    const monk = draft('cobalt-soul', 17)
    const fighterId = 'class-2014-fighter'
    const monkId = 'class-2014-monk'
    const multiclass = {
      enabled: true,
      primaryClassId: fighterId,
      levelOrder: [],
      classes: [{ classId: fighterId, level: 11 }, { classId: monkId, subclassId: monk.subclassId, level: 6 }],
    }
    const d = { ...monk, classId: fighterId, subclassId: undefined, multiclass }
    expect(getRequiredLanguageCount(d, repo)).toBe(1)
    expect(buildTimelineForDraft(d).filter(cp => cp.id.includes('mystical-erudition'))).toHaveLength(1)
  })
  it('战技点、灾厄点和跃空按等级成长，短长休分开', () => {
    for (const [slug, level, expected, recovery] of [
      ['breaker', 5, 10, 'long-rest'], ['carrion', 20, 40, 'long-rest'], ['doom-bringer', 13, 5, 'short-rest'], ['steel-falcon', 15, 5, 'short-rest'],
    ] as const) {
      const d = draft(slug, level)
      const resource = listSessionResources(d).find(r => r.id.includes(slug) && r.max === expected)!
      expect(resource.recovery).toBe(recovery)
      const used = applyResourceChange(createInitialSessionState(d.id, 10), resource.id, expected, expected).state
      expect(applyRestRecovery(used, [resource], 'short-rest').resourceUsage?.[resource.id] ?? 0).toBe(recovery === 'long-rest' ? expected : 0)
      expect(applyRestRecovery(used, [resource], 'long-rest').resourceUsage?.[resource.id] ?? 0).toBe(0)
    }
  })
})
