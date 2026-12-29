import { describe, expect, it } from 'vitest'
import { applyPaidResourceRecovery, getPaidRecoveryOptions } from '@/rules/paid-resource-recovery'
import { applyLongRest, createInitialSessionState } from '@/rules/session-state'
import { getResourceUsed } from '@/rules/session-resources'
import { draft2024 } from '../fixtures/draft-2024'

const now = '2026-12-23T00:00:00.000Z'
const vss = 'source-2024-tp-valdas-spire'
const cm = 'source-2024-tp-crooked-moon'
const cbt = 'source-2024-tp-cthulhu-torchlight'
const sh = 'source-2024-tp-steinhardt'
const bard = 'class-2024-bard'
const whistle = 'subclass-2024-tp-cm-bard-whistle'
const ride = 'tp-cm-bard-whistle-ride-the-rails'

describe('特性费用恢复', () => {
  it('守护天使20级只能消耗五环法术位恢复，六环不符合费用', () => {
    const target = 'tp-cbt-paladin-guardian-guardian-angel'
    const draft = draft2024({ classId: 'class-2024-paladin', subclassId: 'subclass-2024-tp-cbt-paladin-guardian', targetLevel: 20, enabledSourceIds: [cbt] })
    const adjusted = { ...draft, manualEdits: { ...draft.manualEdits, spellSlotAdjustments: { 6: 1 } } }
    const state = { ...applyLongRest(createInitialSessionState(draft.id, 10), 10), resourceUsage: { [target]: 1 } }
    expect(getPaidRecoveryOptions(adjusted, state, target).map(option => option.id)).toEqual(['slot:5'])
    expect(applyPaidResourceRecovery(adjusted, state, target, 'slot:6', now)).toBeUndefined()
    const next = applyPaidResourceRecovery(adjusted, state, target, 'slot:5', now)
    expect(next?.usedSpellSlots).toEqual({ 5: 1 })
    expect(next?.resourceUsage?.[target]).toBe(0)
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...adjusted, enabledSourceIds: [] }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...adjusted, targetLevel: 19 }, state, target)).toEqual([])
  })

  it('角之王冠仅以可区分的契约位恢复，普通位与同环重叠拒绝', () => {
    const warlock = 'class-2024-warlock'
    const subclassId = 'subclass-2024-tp-cm-warlock-horned-king'
    const target = 'tp-cm-warlock-horned-king-crown-of-horns'
    const draft = draft2024({ classId: warlock, subclassId, targetLevel: 10, enabledSourceIds: [cm] })
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1 } }
    expect(getPaidRecoveryOptions(draft, state, target)).toEqual([expect.objectContaining({ id: 'pact-slot:5', kind: 'pact-slot' })])
    const next = applyPaidResourceRecovery(draft, state, target, 'pact-slot:5', now)
    expect(next?.usedSpellSlots).toEqual({ 5: 1 })
    expect(next?.resourceUsage?.[target]).toBe(0)
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...draft, targetLevel: 9 }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions(draft, initial, target)).toEqual([])
    expect(getPaidRecoveryOptions(draft, { ...state, usedSpellSlots: { 5: 2 } }, target)).toEqual([])
    const mixed = { ...draft, targetLevel: 18, multiclass: { enabled: true, primaryClassId: warlock,
      classes: [{ classId: warlock, level: 10, subclassId }, { classId: bard, level: 8 }], levelOrder: [] } }
    expect(getPaidRecoveryOptions(mixed, state, target)).toEqual([expect.objectContaining({ id: 'pact-slot:5' })])
    expect(applyPaidResourceRecovery(mixed, state, target, 'slot:4', now)).toBeUndefined()
    const overlapping = { ...mixed, targetLevel: 19, multiclass: { ...mixed.multiclass,
      classes: [{ classId: warlock, level: 10, subclassId }, { classId: bard, level: 9 }] } }
    expect(getPaidRecoveryOptions(overlapping, state, target)).toEqual([])
    expect(applyPaidResourceRecovery(overlapping, state, target, 'pact-slot:5', now)).toBeUndefined()
  })

  it('宿命已定15级终亡印记消耗四环以上法术位恢复一次，死兆星闪仍手动恢复', () => {
    const target = 'tp-cm-ranger-grim-harbinger-sealed-fate'
    const omen = 'tp-cm-ranger-grim-harbinger-omen-of-doom'
    const draft = draft2024({ classId: 'class-2024-ranger', subclassId: 'subclass-2024-tp-cm-ranger-grim-harbinger', targetLevel: 15, enabledSourceIds: [cm] })
    const state = { ...applyLongRest(createInitialSessionState(draft.id, 10), 10), resourceUsage: { [target]: 1, [omen]: 1 } }
    expect(getPaidRecoveryOptions(draft, state, target).map(option => option.id)).toEqual(['slot:4'])
    expect(getPaidRecoveryOptions(draft, state, omen)).toEqual([])
    expect(applyPaidResourceRecovery(draft, state, target, 'slot:3', now)).toBeUndefined()
    const next = applyPaidResourceRecovery(draft, state, target, 'slot:4', now)
    expect(next?.usedSpellSlots).toEqual({ 4: 1 })
    expect(next?.resourceUsage).toEqual({ [target]: 0, [omen]: 1 })
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...draft, targetLevel: 14 }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
  })

  it('脆骨护甲3级可消耗二环或更高法术位恢复，低环及空余不足拒绝', () => {
    const target = 'tp-sh-wizard-bone-brittle-bone-armor'
    const draft = draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-sh-wizard-bone', targetLevel: 5, enabledSourceIds: [sh] })
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1 } }
    expect(getPaidRecoveryOptions(draft, state, target).map(option => option.id)).toEqual(['slot:2', 'slot:3'])
    expect(applyPaidResourceRecovery(draft, state, target, 'slot:1', now)).toBeUndefined()
    const next = applyPaidResourceRecovery(draft, state, target, 'slot:2', now)
    expect(next?.usedSpellSlots).toEqual({ 2: 1 })
    expect(next?.resourceUsage).toEqual({ [target]: 0 })
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions(draft, { ...state, usedSpellSlots: { 2: 3, 3: 2 } }, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, targetLevel: 2 }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
  })

  it('最终审判17级灵体卫士一次免费施法恰耗3神圣点恢复，非独立普通特性池', () => {
    const target = 'tp-sh-rogue-radiant-blade-final-judgement:spell-2024-spirit-guardians'
    const pool = 'tp-sh-rogue-radiant-blade-divine-blessings'
    const base = draft2024({ classId: 'class-2024-rogue', subclassId: 'subclass-2024-tp-sh-rogue-radiant-blade', targetLevel: 17, enabledSourceIds: [sh] })
    const draft = { ...base, baseAbilities: { ...base.baseAbilities, wis: 18 } }
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1, [pool]: 2 } }
    const optionId = 'resource:' + pool
    expect(getPaidRecoveryOptions(draft, state, target)).toEqual([expect.objectContaining({ id: optionId, kind: 'resource', label: '消耗 3 神圣点' })])
    const next = applyPaidResourceRecovery(draft, state, target, optionId, now)
    expect(next?.resourceUsage).toEqual({ [target]: 0, [pool]: 5 })
    expect(next?.usedSpellSlots).toEqual({})
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions(draft, { ...state, resourceUsage: { [target]: 1, [pool]: 3 } }, target)).toEqual([])
    expect(getPaidRecoveryOptions(draft, initial, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, targetLevel: 16 }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions(draft, state, 'tp-sh-rogue-radiant-blade-final-judgement')).toEqual([])
  })

  it('终极飞弹仅消耗一个六环或更高法术位补回', () => {
    const id = 'tp-vss-wizard-magic-missile-giga-missile'
    const draft = draft2024({ classId: 'class-2024-wizard', subclassId: 'subclass-2024-tp-vss-wizard-magic-missile', targetLevel: 14, enabledSourceIds: [vss] })
    const state = { ...createInitialSessionState(draft.id, 10), resourceUsage: { [id]: 1 } }
    expect(getPaidRecoveryOptions(draft, state, id).map(option => option.id)).toEqual(['slot:6', 'slot:7'])
    expect(applyPaidResourceRecovery(draft, state, id, 'slot:5', now)).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, state, id, 'slot:6', now)).toMatchObject({ usedSpellSlots: { 6: 1 }, resourceUsage: { [id]: 0 } })
    expect(applyPaidResourceRecovery(draft, state, id, 'slot:7', now)).toMatchObject({ usedSpellSlots: { 7: 1 }, resourceUsage: { [id]: 0 } })
    const exhausted = { ...state, usedSpellSlots: { 6: 1, 7: 1 } }
    expect(getPaidRecoveryOptions(draft, exhausted, id)).toEqual([])
    expect(applyPaidResourceRecovery(draft, exhausted, id, 'slot:6', now)).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, id)).toEqual([])
  })
  it.each([
    ['druid', 'vss-druid-city', 'tp-vss-druid-city-wall-warp', vss, 10, 3, 1],
    ['cleric', 'vss-cleric-dragon', 'tp-vss-cleric-dragon-legendary-aspect', vss, 17, 2, 2],
    ['bard', 'cm-bard-whistle', ride, cm, 6, 3, 1],
    ['bard', 'cm-bard-whistle', 'tp-cm-bard-whistle-last-stop', cm, 14, 7, 1],
  ] as const)('%s %s %s 消耗一法术位恢复一次', (classSlug, subclassSlug, id, source, level, ring, used) => {
    const draft = draft2024({ classId: 'class-2024-' + classSlug, subclassId: 'subclass-2024-tp-' + subclassSlug, targetLevel: level, enabledSourceIds: [source] })
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [id]: used } }
    expect(getPaidRecoveryOptions(draft, initial, id)).toEqual([])
    expect(getPaidRecoveryOptions(draft, state, id)).toContainEqual(expect.objectContaining({ id: 'slot:' + ring, kind: 'spell-slot', level: ring }))
    expect(getPaidRecoveryOptions(draft, state, id).every(option => (option.level ?? 0) >= ring)).toBe(true)
    const next = applyPaidResourceRecovery(draft, state, id, 'slot:' + ring, now)
    expect(next?.usedSpellSlots[ring]).toBe(1)
    expect(next && getResourceUsed(next, id)).toBe(used - 1)
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(next?.updatedAt).toBe(now)
    expect(state.resourceUsage[id]).toBe(used)
    expect(applyPaidResourceRecovery({ ...draft, enabledSourceIds: [] }, state, id, 'slot:' + ring, now)).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, { ...state, usedSpellSlots: { [ring]: 99 } }, id, 'slot:' + ring, now)).toBeUndefined()
  })

  it.each([
    ['sorcerer', 'cm-sorcerer-crimson', 'tp-cm-sorcerer-crimson-sanguine-feast', cm, 18, 'sorcerer-2024-class-font-of-magic', 5],
    ['monk', 'cbt-monk-skybalance', 'tp-cbt-monk-skybalance-seeker', cbt, 3, 'monk-2024-class-monks-focus', 1],
    ['monk', 'cbt-monk-skybalance', 'tp-cbt-monk-skybalance-cosmic-restoration', cbt, 11, 'monk-2024-class-monks-focus', 4],
  ] as const)('%s %s %s 消耗职业点数恢复一次', (classSlug, subclassSlug, id, source, level, poolId, cost) => {
    const draft = draft2024({ classId: 'class-2024-' + classSlug, subclassId: 'subclass-2024-tp-' + subclassSlug, targetLevel: level, enabledSourceIds: [source] })
    const initial = createInitialSessionState(draft.id, 10)
    const optionId = 'resource:' + poolId
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [id]: 1, [poolId]: level - cost } }
    expect(getPaidRecoveryOptions(draft, state, id)).toEqual([expect.objectContaining({ id: optionId, kind: 'resource', costResourceId: poolId })])
    const next = applyPaidResourceRecovery(draft, state, id, optionId, now)
    expect(next?.resourceUsage).toEqual({ [id]: 0, [poolId]: level })
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, { ...state, resourceUsage: { [id]: 1, [poolId]: level - cost + 1 } }, id, optionId, now)).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, initial, id, optionId, now)).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, id)).toEqual([])
  })

  it('兼职区分非重叠契约位，重叠环不可用于付费', () => {
    const warlock = 'class-2024-warlock'
    const draft = draft2024({ classId: bard, subclassId: whistle, targetLevel: 15, enabledSourceIds: [cm] })
    const mixed = { ...draft, multiclass: { enabled: true, primaryClassId: bard, classes: [{ classId: bard, level: 6, subclassId: whistle }, { classId: warlock, level: 9 }], levelOrder: [] } }
    const state = { ...createInitialSessionState(draft.id, 10), resourceUsage: { [ride]: 1 } }
    expect(getPaidRecoveryOptions(mixed, state, ride)).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'slot:3', kind: 'spell-slot' }),
      expect.objectContaining({ id: 'pact-slot:5', kind: 'pact-slot' }),
    ]))
    expect(applyPaidResourceRecovery(mixed, state, ride, 'pact-slot:5', now)?.usedSpellSlots[5]).toBe(1)
    const overlapping = { ...mixed, targetLevel: 11, multiclass: { ...mixed.multiclass, classes: [{ classId: bard, level: 6, subclassId: whistle }, { classId: warlock, level: 5 }] } }
    expect(getPaidRecoveryOptions(overlapping, state, ride)).toEqual([])
    expect(applyPaidResourceRecovery(overlapping, state, ride, 'slot:3', now)).toBeUndefined()
  })

  it('众臣归位仅接受可区分的契约法术位而非任何普通法术位', () => {
    const warlock = 'class-2024-warlock'
    const subclassId = 'subclass-2024-tp-cbt-warlock-cat-court'
    const target = 'tp-cbt-warlock-cat-court-summon-the-coutriers'
    const draft = draft2024({ classId: warlock, subclassId, targetLevel: 14, enabledSourceIds: [cbt] })
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1 } }
    expect(getPaidRecoveryOptions(draft, initial, target)).toEqual([])
    expect(getPaidRecoveryOptions(draft, state, target)).toEqual([expect.objectContaining({ id: 'pact-slot:5', kind: 'pact-slot', level: 5 })])
    const next = applyPaidResourceRecovery(draft, state, target, 'pact-slot:5', now)
    expect(next?.usedSpellSlots[5]).toBe(1)
    expect(next?.resourceUsage?.[target]).toBe(0)
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, targetLevel: 13 }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions(draft, { ...state, usedSpellSlots: { 5: 3 } }, target)).toEqual([])
    expect(applyPaidResourceRecovery(draft, state, target, 'slot:5', now)).toBeUndefined()

    const mixed = { ...draft, classId: bard, subclassId: undefined, targetLevel: 20, multiclass: { enabled: true, primaryClassId: bard,
      classes: [{ classId: bard, level: 6 }, { classId: warlock, level: 14, subclassId }], levelOrder: [] } }
    expect(getPaidRecoveryOptions(mixed, state, target)).toEqual([expect.objectContaining({ id: 'pact-slot:5' })])
    expect(applyPaidResourceRecovery(mixed, state, target, 'slot:3', now)).toBeUndefined()
    // 通过超出总等级限制的异常草稿验证共享环拒绝，两职业仍满足子职等级。
    const shared = { ...mixed, targetLevel: 23, multiclass: { ...mixed.multiclass,
      classes: [{ classId: bard, level: 9 }, { classId: warlock, level: 14, subclassId }] } }
    expect(getPaidRecoveryOptions(shared, state, target)).toEqual([])
    expect(applyPaidResourceRecovery(shared, state, target, 'pact-slot:5', now)).toBeUndefined()
  })

  it('派对嗨客只消耗严格五环法术位，六环与更高不提供候选', () => {
    const target = 'tp-vss-paladin-revelry-party-animal'
    const draft = draft2024({ classId: 'class-2024-paladin', subclassId: 'subclass-2024-tp-vss-paladin-revelry', targetLevel: 20, enabledSourceIds: [vss] })
    const adjusted = { ...draft, manualEdits: { ...draft.manualEdits, spellSlotAdjustments: { 6: 1, 7: 1 } } }
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1 } }
    expect(getPaidRecoveryOptions(adjusted, state, target)).toEqual([expect.objectContaining({ id: 'slot:5', kind: 'spell-slot', level: 5 })])
    expect(applyPaidResourceRecovery(adjusted, state, target, 'slot:6', now)).toBeUndefined()
    expect(applyPaidResourceRecovery(adjusted, state, target, 'slot:7', now)).toBeUndefined()
    const next = applyPaidResourceRecovery(adjusted, state, target, 'slot:5', now)
    expect(next?.usedSpellSlots).toEqual({ 5: 1 })
    expect(next?.resourceUsage?.[target]).toBe(0)
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions(adjusted, initial, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...adjusted, enabledSourceIds: [] }, state, target)).toEqual([])
  })

  it('K.O. 补回一次消耗恰好5点功力，余额不足时拒绝', () => {
    const target = 'tp-vss-monk-streetfighter-ko'
    const pool = 'monk-2024-class-monks-focus'
    const draft = draft2024({ classId: 'class-2024-monk', subclassId: 'subclass-2024-tp-vss-monk-streetfighter', targetLevel: 17, enabledSourceIds: [vss] })
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1, [pool]: 12 } }
    expect(getPaidRecoveryOptions(draft, state, target)).toEqual([expect.objectContaining({ id: 'resource:' + pool, kind: 'resource' })])
    const next = applyPaidResourceRecovery(draft, state, target, 'resource:' + pool, now)
    expect(next?.resourceUsage).toEqual({ [target]: 0, [pool]: 17 })
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(applyPaidResourceRecovery(draft, { ...state, resourceUsage: { [target]: 1, [pool]: 13 } }, target, 'resource:' + pool, now)).toBeUndefined()
    expect(getPaidRecoveryOptions(draft, initial, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
  })

  it('飞弹护盾接受三环以上普通或可区别的契约位，扣除其一并恢复次数', () => {
    const target = 'tp-vss-wizard-magic-missile-shield-of-missiles'
    const wizard = 'class-2024-wizard'
    const subclassId = 'subclass-2024-tp-vss-wizard-magic-missile'
    const draft = draft2024({ classId: wizard, subclassId, targetLevel: 10, enabledSourceIds: [vss] })
    const initial = createInitialSessionState(draft.id, 10)
    const state = { ...applyLongRest(initial, 10), resourceUsage: { [target]: 1 } }
    expect(getPaidRecoveryOptions(draft, state, target).map(option => option.id)).toEqual(['slot:3', 'slot:4', 'slot:5'])
    const next = applyPaidResourceRecovery(draft, state, target, 'slot:3', now)
    expect(next?.usedSpellSlots).toEqual({ 3: 1 })
    expect(next?.resourceUsage?.[target]).toBe(0)
    expect(next?.lastRestSnapshot).toBeUndefined()
    expect(getPaidRecoveryOptions({ ...draft, enabledSourceIds: [] }, state, target)).toEqual([])
    expect(getPaidRecoveryOptions({ ...draft, targetLevel: 9 }, state, target)).toEqual([])
    expect(applyPaidResourceRecovery(draft, state, target, 'slot:2', now)).toBeUndefined()
    const mixed = { ...draft, targetLevel: 19, multiclass: { enabled: true, primaryClassId: wizard,
      classes: [{ classId: wizard, level: 10, subclassId }, { classId: 'class-2024-warlock', level: 9 }], levelOrder: [] } }
    expect(getPaidRecoveryOptions(mixed, state, target).map(option => option.id)).toEqual(['slot:3', 'slot:4'])
    // 以人工减少普通五环位的合法草稿验证只剩契约五环时可明确计费。
    const unambiguous = { ...mixed, manualEdits: { ...mixed.manualEdits, spellSlotAdjustments: { 5: -2 } } }
    expect(getPaidRecoveryOptions(unambiguous, state, target).map(option => option.id)).toEqual(['slot:3', 'slot:4', 'pact-slot:5'])
    expect(applyPaidResourceRecovery(unambiguous, state, target, 'pact-slot:5', now)?.usedSpellSlots[5]).toBe(1)
    expect(applyPaidResourceRecovery(mixed, state, target, 'pact-slot:5', now)).toBeUndefined()
  })
})
