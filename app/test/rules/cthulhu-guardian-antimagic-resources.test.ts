import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const guardian = 'tp-cbt-paladin-guardian-guardian-angel'
const sunder = 'tp-cbt-barbarian-antimagic-sunder-the-weave'
const duel = 'tp-cbt-barbarian-antimagic-dimensional-duel'
const counterspell = 'spell-2024-counterspell'
const banishment = 'spell-2024-banishment'
const paladinDraft = (targetLevel: number) => draft2024({ classId: 'class-2024-paladin', subclassId: 'subclass-2024-tp-cbt-paladin-guardian', targetLevel, enabledSourceIds: [source] })
const barbarianDraft = (targetLevel: number) => draft2024({ classId: 'class-2024-barbarian', subclassId: 'subclass-2024-tp-cbt-barbarian-antimagic', targetLevel, enabledSourceIds: [source] })

describe('守护天使与蔑法道途次数', () => {
  it('守护天使20级独立长休一次，关源失效', () => {
    expect(listSessionResources(paladinDraft(19)).some(item => item.id === guardian)).toBe(false)
    const draft = paladinDraft(20)
    const pools = listSessionResources(draft)
    expect(pools.find(item => item.id === guardian)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), guardian, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), guardian)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), guardian)).toBe(0)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(item => item.id === guardian)).toBe(false)
  })
  it('撕裂织网6级独立短休1、异次元决斗14级力量至少1且长休恢复，狂暴条件不授无条件免费按钮', () => {
    expect(getAlwaysPreparedSpellIds(barbarianDraft(5))).toEqual([])
    expect(getAlwaysPreparedSpellIds(barbarianDraft(6))).toEqual([counterspell])
    expect(listSessionResources(barbarianDraft(6)).find(item => item.id === sunder)).toMatchObject({ max: 1, recovery: 'short-rest' })
    expect(listSessionResources(barbarianDraft(13), { str: 3 }).some(item => item.id === duel)).toBe(false)
    const draft = barbarianDraft(14)
    expect(getAlwaysPreparedSpellIds(draft)).toEqual([counterspell, banishment])
    expect(getSpellFreeCastings(draft).some(grant => [counterspell, banishment].includes(grant.spellId))).toBe(false)
    expect(listSessionResources(draft, { str: -2 }).find(item => item.id === duel)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const pools = listSessionResources(draft, { str: 4 })
    expect(pools.find(item => item.id === duel)).toMatchObject({ max: 4, recovery: 'long-rest' })
    const first = applyResourceChange(createInitialSessionState(draft.id, 10), sunder, 1, 1).state
    const spent = applyResourceChange(first, duel, 2, 4).state
    const short = applyRestRecovery(spent, pools, 'short-rest')
    expect([sunder, duel].map(id => getResourceUsed(short, id))).toEqual([0, 2])
    expect([sunder, duel].map(id => getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), id))).toEqual([0, 0])
  })
  it('兼职按野蛮人等级生效、关源和错父不授法或资源', () => {
    const base = barbarianDraft(14)
    const draft = { ...base, classId: 'class-2024-fighter', subclassId: undefined, targetLevel: 17, multiclass: { enabled: true, primaryClassId: 'class-2024-fighter',
      classes: [{ classId: 'class-2024-fighter', level: 3 }, { classId: 'class-2024-barbarian', level: 14, subclassId: base.subclassId }], levelOrder: [] } }
    expect(getAlwaysPreparedSpellIds(draft)).toEqual([counterspell, banishment])
    const below = { ...draft, multiclass: { ...draft.multiclass, classes: [{ classId: 'class-2024-fighter', level: 4 }, { classId: 'class-2024-barbarian', level: 13, subclassId: base.subclassId }] } }
    expect(getAlwaysPreparedSpellIds(below)).toEqual([counterspell])
    expect(listSessionResources(below).some(item => item.id === duel)).toBe(false)
    for (const invalid of [{ ...draft, enabledSourceIds: [] }, { ...base, classId: 'class-2024-fighter' }]) {
      expect(getAlwaysPreparedSpellIds(invalid)).toEqual([])
      expect(listSessionResources(invalid).some(item => [sunder, duel].includes(item.id))).toBe(false)
    }
  })
})
