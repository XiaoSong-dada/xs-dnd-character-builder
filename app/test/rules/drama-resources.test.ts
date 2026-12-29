import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const bard = 'class-2024-bard'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cbt-bard-drama'
const source = 'source-2024-tp-cthulhu-torchlight'
const sourcePrefix = 'tp-cbt-bard-drama-'
const spell = 'spell-2024-disguise-self'
const disguiseSource = `${sourcePrefix}one-life-many-roles`
const disguise = `${disguiseSource}:${spell}`
const stage = `${sourcePrefix}stage-direction`
const finale = `${sourcePrefix}grand-finale`
const draft = (level: number) => draft2024({ classId: bard, subclassId, targetLevel: level, enabledSourceIds: [source] })
const resources = (value: CharacterDraft, cha = 3) => listSessionResources(value, { cha }).filter(item => item.id.startsWith(sourcePrefix))

describe('戏剧学院特性使用次数', () => {
  it('3级百面人生一次免位易容术，独立短休或长休恢复，非始终准备', () => {
    expect(resources(draft(2))).toEqual([])
    expect(resources(draft(3))).toMatchObject([{ id: disguise, max: 1, recovery: 'short-rest', spellId: spell }])
    expect(getSpellFreeCastings(draft(3)).find(grant => grant.sourceId === disguiseSource)).toMatchObject({ spellId: spell, ability: 'cha', count: 1, recovery: 'short-rest' })
    expect(getAlwaysPreparedSpellIds(draft(3))).not.toContain(spell)
    expect(resources({ ...draft(3), enabledSourceIds: [] })).toEqual([])
  })
  it('6级舞台指导按魅力调整值且至少一次，14级谢幕绝唱固定一次', () => {
    expect(resources(draft(5)).some(item => item.id === stage)).toBe(false)
    expect(resources(draft(6), -2).find(item => item.id === stage)).toMatchObject({ max: 1, recovery: 'long-rest' })
    expect(resources(draft(6), 4).find(item => item.id === stage)).toMatchObject({ max: 4, recovery: 'long-rest' })
    expect(resources(draft(13)).some(item => item.id === finale)).toBe(false)
    expect(resources(draft(14)).find(item => item.id === finale)).toMatchObject({ max: 1, recovery: 'long-rest' })
  })
  it('实际扣除三个资源后短休仅恢复百面人生，长休全部恢复', () => {
    const current = draft(14)
    const pools = resources(current)
    const spent = pools.reduce((state, pool) => applyResourceChange(state, pool.id, 1, pool.max).state, createInitialSessionState(current.id, 10))
    const rested = applyRestRecovery(spent, pools, 'short-rest')
    expect([disguise, stage, finale].map(id => getResourceUsed(rested, id))).toEqual([0, 1, 1])
    expect([disguise, stage, finale].map(id => getResourceUsed(applyRestRecovery(rested, pools, 'long-rest'), id))).toEqual([0, 0, 0])
  })
  it('兼职按吟游诗人等级，错误父项或关源撤销全部资源', () => {
    const mixed = { ...draft(14), classId: fighter, subclassId: undefined, targetLevel: 17, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 3 }, { classId: bard, level: 14, subclassId }], levelOrder: [] } }
    expect(resources(mixed).map(item => item.id)).toEqual(expect.arrayContaining([disguise, stage, finale]))
    const below = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 11 }, { classId: bard, level: 6, subclassId }] } }
    expect(resources(below).map(item => item.id)).toEqual(expect.arrayContaining([disguise, stage]))
    expect(resources(below).some(item => item.id === finale)).toBe(false)
    expect(resources({ ...mixed, enabledSourceIds: [] })).toEqual([])
    expect(resources({ ...draft(14), classId: fighter })).toEqual([])
  })
})
