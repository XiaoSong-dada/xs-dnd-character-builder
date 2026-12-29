import { describe, expect, it } from 'vitest'
import { applyPersonaWornIds, replaceOwnedPersonaMask, getPersonaBardLevel, getValidPersonaOwnedIds, getValidPersonaWornIds, PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { draft2024, selection } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const subclass = 'subclass-2024-tp-vss-bard-persona'
const source = 'source-2024-tp-valdas-spire'
const fighter = 'class-2024-fighter'
const owned = ['angel', 'archmage', 'hierophant', 'faceless', 'gladiator'].map(mask => `tp-vss-bard-persona-owned-${mask}`)
const worn = ['archmage', 'hierophant'].map(mask => `tp-vss-bard-persona-worn-${mask}`)
const base = draft2024({ classId: bard, subclassId: subclass, enabledSourceIds: [source], targetLevel: 14 })
const choices = (ownedIds: readonly string[], wornIds: readonly string[]) => [selection(PERSONA_OWNED_CHECKPOINT_ID, ownedIds), selection(PERSONA_WORN_CHECKPOINT_ID, wornIds)]

describe('假面学院有效人格面具选择', () => {
  it.each([[3, 3, 1], [6, 4, 1], [14, 5, 2]])('吟游诗人%i级拥有%i副且佩戴至多%i副', (level, ownedCount, wornCount) => {
    const draft = { ...base, targetLevel: level, selections: choices(owned.slice(0, ownedCount), worn.slice(0, wornCount)) }
    expect(getPersonaBardLevel(draft)).toBe(level)
    expect(getValidPersonaOwnedIds(draft)).toEqual(owned.slice(0, ownedCount))
    expect(getValidPersonaWornIds(draft)).toEqual(worn.slice(0, wornCount))
    expect(getValidPersonaWornIds({ ...draft, selections: choices(owned.slice(0, ownedCount), []) })).toEqual([])
  })

  it('拒绝低等级、关源、错误规则集、父职业及子职，降级后的超额记录不生效', () => {
    const draft = { ...base, selections: choices(owned, worn) }
    for (const invalid of [{ ...draft, targetLevel: 2 }, { ...draft, enabledSourceIds: [] }, { ...draft, classId: fighter },
      { ...draft, subclassId: 'subclass-2024-bard-lore' }, { ...draft, ruleset: '5e-2014' as const }]) {
      expect(getPersonaBardLevel(invalid)).toBe(0)
      expect(getValidPersonaOwnedIds(invalid)).toEqual([])
      expect(getValidPersonaWornIds(invalid)).toEqual([])
    }
    expect(getValidPersonaOwnedIds({ ...draft, targetLevel: 13 })).toEqual([])
    expect(getValidPersonaWornIds({ ...draft, targetLevel: 13 })).toEqual([])
    expect(getValidPersonaWornIds({ ...draft, targetLevel: 13, selections: choices(owned.slice(0, 4), worn) })).toEqual([])
  })

  it('拒绝重复记录、重复面具、未拥有、外来选项、超额及失效记录', () => {
    const draft = { ...base, selections: choices(owned, worn) }
    const badOwned = [owned.slice(0, 4), [...owned, 'tp-vss-bard-persona-owned-devil'], [...owned.slice(0, 4), owned[0] ?? ''], [...owned.slice(0, 4), 'unknown']]
    for (const ids of badOwned) expect(getValidPersonaWornIds({ ...draft, selections: choices(ids, worn) })).toEqual([])
    const badWorn = [['tp-vss-bard-persona-worn-devil'], [worn[0] ?? '', worn[0] ?? ''], ['unknown'], [...worn, 'tp-vss-bard-persona-worn-faceless']]
    for (const ids of badWorn) expect(getValidPersonaWornIds({ ...draft, selections: choices(owned, ids) })).toEqual([])
    expect(getValidPersonaWornIds({ ...draft, selections: [...draft.selections, selection(PERSONA_OWNED_CHECKPOINT_ID, owned)] })).toEqual([])
    expect(getValidPersonaWornIds({ ...draft, selections: [...draft.selections, selection(PERSONA_WORN_CHECKPOINT_ID, worn)] })).toEqual([])
    const inactive = { ...selection(PERSONA_WORN_CHECKPOINT_ID, worn), invalidatedAt: '2026-12-23' }
    expect(getValidPersonaWornIds({ ...draft, selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, owned), inactive] })).toEqual([])
    expect(getValidPersonaWornIds({ ...draft, selections: [...draft.selections, inactive] })).toEqual(worn)
  })

  it('兼职按实际吟游诗人等级而非总等级计算', () => {
    const multiclass = { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 11 }, { classId: bard, level: 3, subclassId: subclass }], levelOrder: [] }
    const draft = { ...base, classId: fighter, subclassId: undefined, multiclass, selections: choices(owned.slice(0, 3), worn.slice(0, 1)) }
    expect(getPersonaBardLevel(draft)).toBe(3)
    expect(getValidPersonaWornIds(draft)).toEqual(worn.slice(0, 1))
    expect(getValidPersonaWornIds({ ...draft, selections: choices(owned, worn) })).toEqual([])
  })
})


describe('人格面具佩戴和持有替换', () => {
  const now = '2026-12-23'
  const newOwned = 'tp-vss-bard-persona-owned-devil'
  const historical = { ...selection(PERSONA_WORN_CHECKPOINT_ID, ['tp-vss-bard-persona-worn-angel']), invalidatedAt: now }
  const other = selection('other', ['something'])
  const draft = { ...base, selections: [...choices(owned, worn), historical, other] }

  it('有效佩戴保持其他选择和历史；允许全部摘下，拒绝重复/未拥有/超额', () => {
    const changed = applyPersonaWornIds(draft, ['tp-vss-bard-persona-worn-faceless'], now)
    expect(changed?.selections).toContain(historical)
    expect(changed?.selections).toContain(other)
    if (!changed) throw new Error('佩戴失败')
    expect(getValidPersonaWornIds(changed)).toEqual(['tp-vss-bard-persona-worn-faceless'])
    const cleared = applyPersonaWornIds(changed, [], now)
    expect(cleared?.selections).toContainEqual({ checkpointId: PERSONA_WORN_CHECKPOINT_ID, optionIds: [], confirmedAt: now })
    expect(applyPersonaWornIds(draft, [worn[0] ?? '', worn[0] ?? ''], now)).toBeUndefined()
    expect(applyPersonaWornIds(draft, ['tp-vss-bard-persona-worn-devil'], now)).toBeUndefined()
    expect(applyPersonaWornIds(draft, [...worn, 'tp-vss-bard-persona-worn-faceless'], now)).toBeUndefined()
    const middle = { ...draft, targetLevel: 6, selections: choices(owned.slice(0, 4), []) }
    expect(applyPersonaWornIds(middle, worn, now)).toBeUndefined()
  })

  it('只替换一副并摘掉被替换的面具，其他佩戴及历史原样保留', () => {
    const oldOwned = 'tp-vss-bard-persona-owned-archmage'
    const oldHistory = { ...selection(PERSONA_OWNED_CHECKPOINT_ID, owned), invalidatedAt: now }
    const changed = replaceOwnedPersonaMask({ ...draft, selections: [...draft.selections, oldHistory] }, oldOwned, newOwned, now)
    if (!changed) throw new Error('替换失败')
    expect(getValidPersonaOwnedIds(changed)).toEqual(owned.map(id => id === oldOwned ? newOwned : id))
    expect(getValidPersonaWornIds(changed)).toEqual(['tp-vss-bard-persona-worn-hierophant'])
    expect(changed.selections).toContain(oldHistory)
    expect(changed.selections).toContain(historical)
    expect(changed.selections).toContain(other)
    const unaffected = replaceOwnedPersonaMask(draft, 'tp-vss-bard-persona-owned-angel', newOwned, now)
    if (!unaffected) throw new Error('替换失败')
    expect(getValidPersonaWornIds(unaffected)).toEqual(worn)
    expect(replaceOwnedPersonaMask(draft, oldOwned, 'tp-vss-bard-persona-owned-hierophant', now)).toBeUndefined()
    expect(replaceOwnedPersonaMask(draft, newOwned, oldOwned, now)).toBeUndefined()
    expect(replaceOwnedPersonaMask(draft, oldOwned, 'unknown', now)).toBeUndefined()
    expect(replaceOwnedPersonaMask({ ...draft, selections: [...draft.selections, selection(PERSONA_WORN_CHECKPOINT_ID, worn)] }, oldOwned, newOwned, now)).toBeUndefined()
  })

  it('兼职适用自身吟游诗人等级和来源限制', () => {
    const mixed = { ...draft, classId: fighter, subclassId: undefined, multiclass: { enabled: true, primaryClassId: fighter,
      classes: [{ classId: fighter, level: 11 }, { classId: bard, level: 3, subclassId: subclass }], levelOrder: [] }, selections: choices(owned.slice(0, 3), worn.slice(0, 1)) }
    expect(applyPersonaWornIds(mixed, worn, now)).toBeUndefined()
    expect(applyPersonaWornIds(mixed, [], now)).toBeDefined()
    expect(replaceOwnedPersonaMask(mixed, 'tp-vss-bard-persona-owned-archmage', newOwned, now)).toBeDefined()
    const disabled = { ...mixed, enabledSourceIds: [] }
    expect(applyPersonaWornIds(disabled, [], now)).toBeUndefined()
    expect(replaceOwnedPersonaMask(disabled, 'tp-vss-bard-persona-owned-archmage', newOwned, now)).toBeUndefined()
  })
})
