import { describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { listSessionResources, applyRestRecovery, applyResourceChange, getResourceUsed } from '@/rules/session-resources'
import { applyLongRest, createInitialSessionState, spendHitDice, undoHitDiceSpend } from '@/rules/session-state'
import { getPaidRecoveryOptions, applyPaidResourceRecovery } from '@/rules/paid-resource-recovery'
import { getSubclassPassiveEffects } from '@/rules/subclass-effects'
import { buildTimelineForDraft } from '@/rules/timeline'
import { draft2024, selection } from '../fixtures/draft-2024'

const cm = 'source-2024-tp-crooked-moon'
const sh = 'source-2024-tp-steinhardt'
const pugilist = 'source-2024-tp-pugilist'
const now = '2026-12-23T00:00:00.000Z'

describe('A06 剩余确定性资源、选择及固定加值', () => {
  it.each([
    ['wizard', 'occultist', 'beyond-space', 14, 'long-rest', 1],
    ['warlock', 'horned-king', 'witch-mark', 3, 'long-rest', 1],
    ['warlock', 'horned-king', 'gather-the-coven', 14, 'short-rest', 0],
  ] as const)('%s %s %s 的独立主人池与恢复', (classSlug, subclassSlug, feature, targetLevel, recovery, afterShort) => {
    const id = `tp-cm-${classSlug}-${subclassSlug}-${feature}`
    const draft = draft2024({ classId: 'class-2024-' + classSlug, subclassId: `subclass-2024-tp-cm-${classSlug}-${subclassSlug}`, targetLevel, enabledSourceIds: [cm] })
    const pools = listSessionResources(draft)
    expect(pools.find(pool => pool.id === id)).toMatchObject({ max: 1, recovery })
    const spent = applyResourceChange(createInitialSessionState(draft.id, 10), id, 1, 1).state
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'short-rest'), id)).toBe(afterShort)
    expect(getResourceUsed(applyRestRecovery(spent, pools, 'long-rest'), id)).toBe(0)
    expect(listSessionResources({ ...draft, enabledSourceIds: [] }).some(pool => pool.id === id)).toBe(false)
    expect(listSessionResources({ ...draft, targetLevel: targetLevel - 1 }).some(pool => pool.id === id)).toBe(false)
  })

  it('玄秘显现三选一的当前被动效果按合法选择、实际等级和来源生效', () => {
    const checkpoint = 'subclass-feature-tp-cm-wizard-occultist-occult-presence'
    const ids = ['alien-consciousness', 'cosmic-resistance', 'spatial-domination'].map(slug => 'tp-cm-occult-presence-' + slug)
    const draft = draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-cm-wizard-occultist', targetLevel: 10, enabledSourceIds: [cm] })
    const effects = (current: typeof draft) => getSubclassPassiveEffects(current, deriveCharacter(current))
    expect(buildTimelineForDraft(draft).find(item => item.id === checkpoint)).toMatchObject({ optionIds: ids, minSelections: 1, maxSelections: 1, required: true })
    for (const id of ids) {
      const selected = { ...draft, selections: [selection(checkpoint, [id])] }
      expect(effects(selected)).toMatchObject([{ id }])
      expect(effects({ ...selected, targetLevel: 9 })).toEqual([])
      expect(effects({ ...selected, enabledSourceIds: [] })).toEqual([])
    }
    expect(effects({ ...draft, selections: [selection(checkpoint, ids.slice(0, 2))] })).toEqual([])
    expect(effects({ ...draft, selections: [selection(checkpoint, ['skill-arcana'])] })).toEqual([])
    const spatial = { ...draft, selections: [selection(checkpoint, [ids[2]])] }
    expect(effects(spatial)[0]?.description).toContain(`${deriveCharacter(spatial).speed.value} 尺`)
    const mixed = { ...spatial, classId: 'class-2024-fighter', subclassId: undefined, targetLevel: 12, multiclass: { enabled: true, primaryClassId: 'class-2024-fighter', classes: [{ classId: 'class-2024-fighter', level: 2 }, { classId: draft.classId, subclassId: draft.subclassId, level: 10 }], levelOrder: [] } }
    expect(effects(mixed)).toMatchObject([{ id: ids[2] }])
  })

  it('解剖专家医药、求生无条件获得至少1的智力加值，骨骼条件专精不自动生效', () => {
    const base = draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-sh-wizard-bone', targetLevel: 3, enabledSourceIds: [sh] })
    for (const int of [8, 18]) {
      const draft = { ...base, baseAbilities: { ...base.baseAbilities, int } }
      const derived = deriveCharacter(draft)
      for (const skill of ['skill-medicine', 'skill-survival']) {
        expect(derived.skills[skill]?.sources).toContainEqual(expect.objectContaining({ label: '解剖专家', value: int === 8 ? 1 : 4 }))
        expect(derived.skills[skill]?.sources.some(source => source.label === '专精')).toBe(false)
        expect(deriveCharacter({ ...draft, enabledSourceIds: [] }).skills[skill]?.sources.some(source => source.label === '解剖专家')).toBe(false)
        expect(deriveCharacter({ ...draft, targetLevel: 2 }).skills[skill]?.sources.some(source => source.label === '解剖专家')).toBe(false)
      }
      expect(derived.skills['skill-perception']?.sources.some(source => source.label === '解剖专家')).toBe(false)
    }
  })

  it('2014枯朽结社14级腐败化身增加2 AC并展示暗蚀抗性，变形条件不额外叠加', () => {
    const druid = 'class-2014-druid'
    const subclassId = 'subclass-2014-tp-tal-druid-blight'
    const draft = draft2024({ ruleset: '5e-2014', classId: druid, subclassId, targetLevel: 14, enabledSourceIds: ['tp-taldorei-index'] })
    const active = deriveCharacter(draft)
    const closed = deriveCharacter({ ...draft, enabledSourceIds: [] })
    expect(active.armorClass.value).toBe(closed.armorClass.value + 2)
    expect(active.armorClass.sources).toContainEqual(expect.objectContaining({ label: '腐败化身', value: 2 }))
    expect(getSubclassPassiveEffects(draft, active)).toContainEqual(expect.objectContaining({ name: '腐败化身', description: '暗蚀伤害抗性' }))
    expect(deriveCharacter({ ...draft, targetLevel: 13 }).armorClass.sources.some(source => source.label === '腐败化身')).toBe(false)
    const mixed = { ...draft, classId: 'class-2014-fighter', subclassId: undefined, targetLevel: 16, multiclass: { enabled: true, primaryClassId: 'class-2014-fighter', classes: [{ classId: 'class-2014-fighter', level: 2 }, { classId: druid, subclassId, level: 14 }], levelOrder: [] } }
    expect(deriveCharacter(mixed).armorClass.sources).toContainEqual(expect.objectContaining({ label: '腐败化身', value: 2 }))
  })

  it('老而为贼和六种酷刑技法各按明确费用原子恢复', () => {
    const cuss = 'subclass-2024-pugilist-vinegar-cuss'
    const moxie = 'pugilist-2024-class-moxie'
    const fist = draft2024({ classId: 'class-2024-pugilist', subclassId: 'subclass-2024-pugilist-vinegar', targetLevel: 11, enabledSourceIds: [pugilist] })
    const fistState = { ...createInitialSessionState(fist.id, 10), resourceUsage: { [cuss]: 1, [moxie]: 2 } }
    expect(applyPaidResourceRecovery(fist, fistState, cuss, 'resource:' + moxie, now)?.resourceUsage).toEqual({ [cuss]: 0, [moxie]: 5 })
    expect(applyPaidResourceRecovery(fist, { ...fistState, resourceUsage: { [cuss]: 1, [moxie]: 4 } }, cuss, 'resource:' + moxie, now)).toBeUndefined()
    const ranger = draft2024({ classId: 'class-2024-ranger', subclassId: 'subclass-2024-tp-sh-ranger-torture', targetLevel: 3, enabledSourceIds: [sh] })
    const enemy = 'ranger-2024-class-favored-enemy'
    for (const slug of ['combing', 'enucleation', 'hamstringing', 'nerve-scraping', 'throat-chop', 'tympanic-rupture']) {
      const id = 'tp-sh-ranger-torture-torturer-techniques-' + slug
      const initial = { ...createInitialSessionState(ranger.id, 10), resourceUsage: { [id]: 2, [enemy]: 1 } }
      expect(applyPaidResourceRecovery(ranger, initial, id, 'resource:' + enemy, now)?.resourceUsage).toEqual({ [id]: 1, [enemy]: 2 })
      expect(applyPaidResourceRecovery(ranger, { ...initial, resourceUsage: { [id]: 2, [enemy]: 2 } }, id, 'resource:' + enemy, now)).toBeUndefined()
      expect(applyPaidResourceRecovery({ ...ranger, enabledSourceIds: [] }, initial, id, 'resource:' + enemy, now)).toBeUndefined()
    }
  })

  it('14级沸血用生命骰恢复血源，兼容旧池和分骰面，且不回血或撤回旧快照', () => {
    const id = 'tp-cm-sorcerer-crimson-blood-well'
    const sorcerer = 'class-2024-sorcerer'
    const draft = draft2024({ classId: sorcerer, subclassId: 'subclass-2024-tp-cm-sorcerer-crimson', targetLevel: 14, enabledSourceIds: [cm] })
    const base = { ...applyLongRest(createInitialSessionState(draft.id, 20, 14), 20), currentHp: 5, resourceUsage: { [id]: 1 } }
    expect(getPaidRecoveryOptions(draft, base, id).map(option => option.id)).toEqual(['hit-die'])
    const restored = applyPaidResourceRecovery(draft, base, id, 'hit-die', now)
    expect(restored).toMatchObject({ currentHp: 5, hitDice: { total: 14, spent: 1 }, resourceUsage: { [id]: 0 } })
    expect(restored?.lastRestSnapshot).toBeUndefined()
    expect(restored?.lastHitDiceSnapshot).toBeUndefined()
    const priorSpend = spendHitDice(base, { count: 1, outcomes: [2], conModifier: 1, maxHp: 20 })
    expect(priorSpend.lastHitDiceSnapshot).toBeDefined()
    const afterPaid = applyPaidResourceRecovery(draft, priorSpend, id, 'hit-die', now)
    expect(afterPaid?.currentHp).toBe(priorSpend.currentHp)
    expect(afterPaid?.hitDice?.spent).toBe(2)
    if (!afterPaid) throw new Error('沸血支付失败')
    expect(undoHitDiceSpend(afterPaid)).toBe(afterPaid)
    expect(applyPaidResourceRecovery({ ...draft, targetLevel: 13 }, base, id, 'hit-die', now)).toBeUndefined()
    expect(applyPaidResourceRecovery({ ...draft, enabledSourceIds: [] }, base, id, 'hit-die', now)).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, { ...base, hitDice: { total: 14, spent: 14 } }, id, 'hit-die', now)).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, { ...base, resourceUsage: {} }, id, 'hit-die', now)).toBeUndefined()
    const mixed = { ...draft, targetLevel: 16, multiclass: { enabled: true, primaryClassId: sorcerer, classes: [{ classId: sorcerer, subclassId: draft.subclassId, level: 14 }, { classId: 'class-2024-fighter', level: 2 }], levelOrder: [] } }
    const grouped = { ...base, hitDice: { total: 16, spent: 1, byDie: { 6: { total: 14, spent: 1 }, 10: { total: 2, spent: 0 } } } }
    expect(getPaidRecoveryOptions(mixed, grouped, id).map(option => option.id)).toEqual(['hit-die:6', 'hit-die:10'])
    expect(applyPaidResourceRecovery(mixed, grouped, id, 'hit-die:10', now)?.hitDice).toEqual({ total: 16, spent: 2, byDie: { 6: { total: 14, spent: 1 }, 10: { total: 2, spent: 1 } } })
    expect(applyPaidResourceRecovery(mixed, grouped, id, 'hit-die:8', now)).toBeUndefined()
    expect(grouped.hitDice.spent).toBe(1)
  })
})
