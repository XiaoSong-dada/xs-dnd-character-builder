import { describe, expect, it } from 'vitest'
import { getAlwaysPreparedSpellIds, getCheckpointCandidates, getSpellFreeCastings } from '@/rules/spellcasting'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { buildTimelineForDraft } from '@/rules/timeline'
import { draft2024, selection } from '../fixtures/draft-2024'

const wizard = 'class-2024-wizard'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cm-wizard-occultist'
const source = 'source-2024-tp-crooked-moon'
const checkpointId = 'subclass-feature-tp-cm-wizard-occultist-reality-tear'
const valid = ['spell-2024-hex', 'spell-2024-misty-step', 'spell-2024-counterspell']
const draft = draft2024({ classId: wizard, subclassId, targetLevel: 6, enabledSourceIds: [source] })

describe('神秘学者·现实撕裂', () => {
  it.each(valid)('六级允许一至三环 %s 常备与一次长休免费', spell => {
    const chosen = { ...draft, selections: [selection(checkpointId, [spell])] }
    const checkpoint = buildTimelineForDraft(chosen).find(item => item.id === checkpointId)
    if (!checkpoint) throw new Error('缺少现实撕裂')
    expect(getCheckpointCandidates(chosen, checkpoint)).toEqual(expect.arrayContaining(valid))
    expect(getCheckpointCandidates(chosen, checkpoint)).not.toContain('spell-2024-blight')
    expect(getAlwaysPreparedSpellIds(chosen)).toContain(spell)
    expect(getSpellFreeCastings(chosen).filter(grant => grant.sourceId === checkpointId)).toMatchObject([{ spellId: spell, count: 1, recovery: 'long-rest', ability: 'int' }])
    const pools = listSessionResources(chosen)
    const resource = `${checkpointId}:${spell}`
    const spent = applyResourceChange(createInitialSessionState(chosen.id, 10), resource, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), resource)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), resource)).toBe(0)
  })
  it('四环、非魔契师、跨版、戏法、多选及重复记录一并拒绝', () => {
    const high = { ...draft, targetLevel: 9 }
    for (const options of [['spell-2024-blight'], ['spell-2024-fireball'], ['spell-2014-hex'], ['spell-2024-eldritch-blast'], valid.slice(0, 2)]) {
      const chosen = { ...high, selections: [selection(checkpointId, options)] }
      expect(getAlwaysPreparedSpellIds(chosen)).toEqual([])
      expect(getSpellFreeCastings(chosen).filter(grant => grant.sourceId === checkpointId)).toEqual([])
    }
    const duplicate = { ...high, selections: [selection(checkpointId, valid.slice(0, 1)), selection(checkpointId, valid.slice(1, 2))] }
    expect(getAlwaysPreparedSpellIds(duplicate)).toEqual([])
    expect(getSpellFreeCastings(duplicate).filter(grant => grant.sourceId === checkpointId)).toEqual([])
  })
  it('法师6/5级边界、关源、错父及兼职等级有效性', () => {
    const selected = { ...draft, selections: [selection(checkpointId, valid.slice(2, 3))] }
    const mixed = { ...selected, classId: fighter, subclassId: undefined, targetLevel: 10, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 4 }, { classId: wizard, level: 6, subclassId }], levelOrder: [] } }
    expect(getAlwaysPreparedSpellIds(mixed)).toContain(valid[2])
    expect(getSpellFreeCastings(mixed).some(grant => grant.sourceId === checkpointId)).toBe(true)
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 5 }, { classId: wizard, level: 5, subclassId }] } }
    for (const invalid of [{ ...selected, targetLevel: 5 }, { ...selected, enabledSourceIds: [] }, { ...selected, classId: fighter }, below]) {
      expect(buildTimelineForDraft(invalid).some(item => item.id === checkpointId)).toBe(false)
      expect(getAlwaysPreparedSpellIds(invalid)).toEqual([])
      expect(getSpellFreeCastings(invalid).filter(grant => grant.sourceId === checkpointId)).toEqual([])
    }
  })
})
