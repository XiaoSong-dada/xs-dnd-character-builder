import { describe, expect, it } from 'vitest'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { draft2024 } from '../fixtures/draft-2024'

const source = 'source-2024-tp-cthulhu-torchlight'
const hero = 'tp-cbt-fighter-hero-heroic-effort'
const presence = 'tp-cbt-fighter-hero-bolstering-presence'
const seeker = 'tp-cbt-monk-skybalance-seeker'
const restoration = 'tp-cbt-monk-skybalance-cosmic-restoration'
const monk = 'class-2024-monk'
const subclassId = 'subclass-2024-tp-cbt-monk-skybalance'
const sky = (level: number) => draft2024({ classId: monk, subclassId, targetLevel: level, enabledSourceIds: [source] })
const magic = 'spell-2024-detect-magic'
const languages = 'spell-2024-comprehend-languages'

describe('英雄壮举与天衡武者固定次数', () => {
  it('英雄壮举独立拥有魅力次数且至少1，长休恢复不随激励之仪提升', () => {
    const fighter = draft2024({ classId: 'class-2024-fighter', subclassId: 'subclass-2024-tp-cbt-fighter-hero', targetLevel: 15, enabledSourceIds: [source] })
    expect(listSessionResources({ ...fighter, targetLevel: 2 }).some(item => item.id === hero)).toBe(false)
    expect(listSessionResources(fighter, { cha: -2 }).find(item => item.id === hero)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const pools = listSessionResources(fighter, { cha: 4 })
    expect(pools.find(item => item.id === hero)).toMatchObject({ max: 4, recovery: 'long-rest' })
    expect(pools.find(item => item.id === presence)).toMatchObject({ max: 4, recovery: 'short-rest' })
    const first = applyResourceChange(createInitialSessionState(fighter.id, 10), hero, 1, 4).state
    expect(getResourceUsed(first, presence)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(first, pools, 'short-rest'), hero)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(first, pools, 'long-rest'), hero)).toBe(0)
  })
  it('天衡武者3级两法术常备且共享一次免位资源，不创建逐法术重复次数', () => {
    expect(getAlwaysPreparedSpellIds(sky(2))).toEqual([])
    expect(getAlwaysPreparedSpellIds(sky(3))).toEqual([magic, languages])
    const pools = listSessionResources(sky(3))
    expect(pools.filter(item => item.id.startsWith(seeker))).toMatchObject([{ id: seeker, max: 1, recovery: 'long-rest' }])
    expect(getSpellFreeCastings(sky(3)).filter(grant => [magic, languages].includes(grant.spellId))).toEqual([])
    const spent = applyResourceChange(createInitialSessionState(sky(3).id, 10), seeker, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), seeker)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), seeker)).toBe(0)
    expect(listSessionResources(sky(2)).some(item => item.id === seeker)).toBe(false)
  })
  it('寰宇复元11级独立长休一次，与探寻者相互独立', () => {
    expect(listSessionResources(sky(10)).some(item => item.id === restoration)).toBe(false)
    const draft = sky(11)
    const pools = listSessionResources(draft)
    expect(pools.find(item => item.id === restoration)).toMatchObject({ max: 1, recovery: 'long-rest' })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), restoration, 1, 1).state
    expect(getResourceUsed(spent, seeker)).toBe(0)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), restoration)).toBe(1)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), restoration)).toBe(0)
  })
  it('兼职根据武僧实际等级，关源撤销常备法术和两项次数', () => {
    const draft = { ...sky(11), classId: 'class-2024-fighter', subclassId: undefined, targetLevel: 16, multiclass: { enabled: true, primaryClassId: 'class-2024-fighter',
      classes: [{ classId: 'class-2024-fighter', level: 5 }, { classId: monk, level: 11, subclassId }], levelOrder: [] } }
    expect(getAlwaysPreparedSpellIds(draft)).toEqual([magic, languages])
    expect(listSessionResources(draft).some(item => item.id === restoration)).toBe(true)
    const below = { ...draft, multiclass: { ...draft.multiclass, classes: [{ classId: 'class-2024-fighter', level: 6 }, { classId: monk, level: 10, subclassId }] } }
    expect(listSessionResources(below).some(item => item.id === restoration)).toBe(false)
    const disabled = { ...draft, enabledSourceIds: [] }
    expect(getAlwaysPreparedSpellIds(disabled)).toEqual([])
    expect(listSessionResources(disabled).some(item => [seeker, restoration].includes(item.id))).toBe(false)
  })
})
