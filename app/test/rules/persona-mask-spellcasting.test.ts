import { describe, expect, it } from 'vitest'
import { PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { draft2024, selection } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const fighter = 'class-2024-fighter'
const subclass = 'subclass-2024-tp-vss-bard-persona'
const masks = ['archmage', 'hierophant', 'faceless', 'angel', 'gladiator']
const owned = (count: number) => masks.slice(0, count).map(mask => `tp-vss-bard-persona-owned-${mask}`)
const worn = (...masks: string[]) => masks.map(mask => `tp-vss-bard-persona-worn-${mask}`)
const choices = (ownedIds: readonly string[], wornIds: readonly string[]) => [selection(PERSONA_OWNED_CHECKPOINT_ID, ownedIds), selection(PERSONA_WORN_CHECKPOINT_ID, wornIds)]
const base = draft2024({ classId: bard, subclassId: subclass, targetLevel: 14, enabledSourceIds: ['source-2024-tp-valdas-spire'] })
const archmageSpells = ['fire-bolt', 'thunderwave', 'scorching-ray', 'lightning-bolt', 'ice-storm', 'wall-of-stone'].map(spell => `spell-2024-${spell}`)
const hierophantSpells = ['spare-the-dying', 'cure-wounds', 'aid', 'revivify', 'death-ward', 'mass-cure-wounds'].map(spell => `spell-2024-${spell}`)

describe('假面学院佩戴常备法术', () => {
  it('收藏不授法；3级大法师限三道常备法术，9级全部生效', () => {
    expect(getAlwaysPreparedSpellIds({ ...base, targetLevel: 3, selections: choices(owned(3), []) })).toEqual([])
    expect(getAlwaysPreparedSpellIds({ ...base, targetLevel: 3, selections: choices(owned(3), worn('archmage')) })).toEqual(archmageSpells.slice(0, 3))
    expect(getAlwaysPreparedSpellIds({ ...base, targetLevel: 9, selections: choices(owned(4), worn('archmage')) })).toEqual(archmageSpells)
    expect(getAlwaysPreparedSpellIds({ ...base, targetLevel: 9, selections: choices(owned(4), worn('hierophant')) })).toEqual(hierophantSpells)
  })
  it('14级可同时佩戴两副，常备法术去重并随改换移除旧授予', () => {
    const draft = { ...base, selections: choices(owned(5), worn('archmage', 'hierophant')) }
    const ids = getAlwaysPreparedSpellIds(draft)
    expect(ids).toEqual([...archmageSpells, ...hierophantSpells])
    expect(new Set(ids).size).toBe(ids.length)
    const changed = { ...draft, selections: choices(owned(5), worn('archmage', 'faceless')) }
    expect(getAlwaysPreparedSpellIds(changed)).toEqual([...archmageSpells, 'spell-2024-disguise-self'])
    expect(getAlwaysPreparedSpellIds({ ...changed, selections: choices(owned(5), worn('faceless')) })).toEqual(['spell-2024-disguise-self'])
  })
  it('关源、错父项、未拥有、错记录、重复和超额均撤销授予', () => {
    const draft = { ...base, selections: choices(owned(5), worn('archmage')) }
    const invalid = [
      { ...draft, enabledSourceIds: [] }, { ...draft, classId: fighter }, { ...draft, subclassId: 'subclass-2024-bard-lore' },
      { ...draft, targetLevel: 2 }, { ...draft, targetLevel: 13 },
      { ...draft, selections: choices(owned(5), worn('archmage', 'archmage')) },
      { ...draft, selections: choices(owned(5), worn('archmage', 'hierophant', 'faceless')) },
      { ...draft, selections: choices(['hierophant', 'faceless', 'angel', 'gladiator', 'devil'].map(mask => `tp-vss-bard-persona-owned-${mask}`), worn('archmage')) },
      { ...draft, selections: [...draft.selections, selection(PERSONA_WORN_CHECKPOINT_ID, worn('hierophant'))] },
      { ...draft, selections: [...draft.selections, selection(PERSONA_OWNED_CHECKPOINT_ID, owned(5))] },
      { ...draft, selections: choices([...owned(5).slice(0, 4), 'bad-owned'], worn('archmage')) },
      { ...draft, selections: [selection(PERSONA_OWNED_CHECKPOINT_ID, worn('archmage'))] },
    ]
    for (const entry of invalid) expect(getAlwaysPreparedSpellIds(entry)).toEqual([])
  })
  it('兼职按吟游诗人等级生效，而非角色总等级', () => {
    const draft = { ...base, classId: fighter, subclassId: undefined, selections: choices(owned(3), worn('archmage')),
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 11 }, { classId: bard, level: 3, subclassId: subclass }], levelOrder: [] } }
    expect(getAlwaysPreparedSpellIds(draft)).toEqual(archmageSpells.slice(0, 3))
    expect(getAlwaysPreparedSpellIds({ ...draft, selections: choices(owned(5), worn('archmage', 'hierophant')) })).toEqual([])
  })
})
