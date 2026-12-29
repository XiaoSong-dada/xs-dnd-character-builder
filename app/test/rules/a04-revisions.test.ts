import { listCharacterFeatures } from '@/rules/multiclass-features'
import { describe, expect, it } from 'vitest'
import { CharacterJsonService } from '@/services/character-json'
import { deriveCharacter } from '@/rules/derive'
import { draft2024, selection } from '../fixtures/draft-2024'
import { rulesRepository2024 as repo } from '@/rules/repositories'
import { efaPlans } from '@/rules/data/efa-artificer-2024'
import { getAlwaysPreparedSpellIds, getMulticlassSpellcastingLevel } from '@/rules/spellcasting'
import { listSessionResources } from '@/rules/session-resources'
import { parseCharacterDraft } from '@/services/draft-storage'
import { isSourceEnabled } from '@/rules/source-books'

const classId = 'class-2024-efa-artificer'
const ua = 'class-2024-ua-artificer'
const efaBook = 'source-2024-efa'
const uaBook = 'source-2024-ua-eberron'

describe('A04 正式奇械师与旧测试版', () => {
  it.each([[], [uaBook], [efaBook], [uaBook, efaBook]].map(enabledSourceIds => ({ enabledSourceIds })))('来源 $enabledSourceIds 不改写旧卡', ({ enabledSourceIds }) => {
    for (const [id, book] of [[classId, efaBook], [ua, uaBook]] as const) {
      const rule = repo.getClass(id)
      expect(rule?.sourceIds).toEqual([book])
      expect(isSourceEnabled(rule?.sourceIds ?? [], enabledSourceIds, repo)).toBe(enabledSourceIds.includes(book))
      const subclassId = id.replace('class-', 'subclass-') + '-cartographer'
      const d = draft2024({ classId: id, subclassId, enabledSourceIds, targetLevel: 9 })
      const loaded = parseCharacterDraft(JSON.parse(JSON.stringify(d)))
      expect(loaded).toMatchObject({ classId: id, subclassId, enabledSourceIds })
      const spells = getAlwaysPreparedSpellIds(d)
      expect(spells.includes('spell-2024-call-lightning')).toBe(id === classId && enabledSourceIds.includes(book))
      expect(spells.includes('spell-2024-haste')).toBe(id === ua && enabledSourceIds.includes(book))
    }
  })
  it('法术与造物均可解析，不借用 UA 法术或装备身份', () => {
    const spells = repo.getClass(classId)?.spellcasting?.classSpellIds ?? []
    expect(spells.filter(id => !id.startsWith('spell-2024-tp-ee-'))).toHaveLength(80)
    expect(spells).not.toContain('spell-2024-mending')
    expect(getAlwaysPreparedSpellIds(draft2024({ classId, enabledSourceIds: [efaBook] }))).toContain('spell-2024-mending')
    for (const id of spells) expect(repo.getSpell(id), id).toBeDefined()
    expect(efaPlans.length).toBeGreaterThanOrEqual(53)
    for (const plan of efaPlans) {
      expect(plan.replicateItemId).not.toContain('-ua-')
      expect(repo.getEquipment(plan.replicateItemId), plan.id).toBeDefined()
    }
    for (const slug of ['alchemist', 'armorer', 'artillerist', 'battle-smith', 'cartographer']) {
      const rule = repo.getSubclass('subclass-2024-efa-artificer-' + slug)
      expect(rule?.classId).toBe(classId)
      expect([...new Set(rule?.features.map(feature => feature.level))]).toEqual([3, 5, 9, 15])
      for (const id of Object.values(rule?.alwaysPreparedSpellIdsByLevel ?? {}).flat()) expect(repo.getSpell(id), id).toBeDefined()
    }
  })
  it('奇数兼职等级向上取整，灵光一闪从 14 级起短休回一次', () => {
    const d = draft2024({ classId, enabledSourceIds: [efaBook], targetLevel: 4,
      multiclass: { enabled: true, levelOrder: [classId, classId, classId, 'class-2024-wizard'], primaryClassId: classId, classes: [{ classId, level: 3 }, { classId: 'class-2024-wizard', level: 1 }] } })
    expect(getMulticlassSpellcastingLevel(d).casterLevel).toBe(3)
    for (const level of [13, 14]) {
      const res = listSessionResources(draft2024({ classId, enabledSourceIds: [efaBook], targetLevel: level }))
        .find(item => item.id.includes('flash-of-genius'))
      expect(res?.recovery).toBe(level < 14 ? 'long-rest' : 'short-rest')
      if (level === 14) expect(res?.shortRestRecovery).toBe(1)
    }
  })
})

describe('A04 三书正式子职', () => {
  it.each([['fr-hf', 8], ['rthw', 7], ['au', 8]] as const)('%s 仅按当前来源授予可解析的子职与法术', (book, count) => {
    const source = 'source-2024-' + book
    const rows = repo.subclasses.filter(row => row.sourceIds.includes(source))
    expect(rows).toHaveLength(count)
    for (const row of rows) {
      expect(repo.getClass(row.classId)).toBeDefined()
      expect(row.selectionLevel).toBe(3)
      expect(row.id).not.toContain('-ua-')
      expect(new Set(row.features.map(feature => feature.id)).size).toBe(row.features.length)
      for (const feature of row.features) {
        expect(feature.sourceIds).toEqual([source])
        expect(feature.subclassId).toBe(row.id)
        for (const id of feature.optionIds ?? []) expect(repo.getOption(id), id).toBeDefined()
      }
      for (const id of Object.values(row.alwaysPreparedSpellIdsByLevel ?? {}).flat()) expect(repo.getSpell(id), id).toBeDefined()
    }
  })
  it('苏生师父项、秘术武者施法和旗将身份独立', () => {
    expect(repo.getSubclass('subclass-2024-rthw-efa-artificer-reanimator')?.classId).toBe(classId)
    expect(repo.getSubclass('subclass-2024-ua-artificer-reanimator')?.classId).toBe(ua)
    expect(repo.getSubclass('subclass-2024-fr-hf-fighter-banneret')?.features.some(f => f.name === '群体恢复')).toBe(true)
    expect(repo.getSubclass('subclass-2024-au-monk-mystic-arts')?.spellcasting?.ability).toBe('wis')
    expect(repo.getSubclass('subclass-2024-ua-monk-tattoo-warrior')?.spellcasting).toBeUndefined()
  })
})

describe('A04 57 子职 × 四来源 × 四等级的旧卡恢复', () => {
  it.each([
    ['efa', 'ua-eberron', 10], ['fr-hf', 'ua-fr-subclasses', 16],
    ['rthw', 'ua-horror', 14], ['au', 'ua-arcane', 17],
  ] as const)('%s 与 %s 不会互相替代', (book, testBook, total) => {
    const official = 'source-2024-' + book
    const playtest = 'source-2024-' + testBook
    const rows = repo.subclasses.filter(row => row.sourceIds.some(id => id === official || id === playtest))
    expect(rows).toHaveLength(total)
    for (const row of rows) {
      const parentBooks = book === 'rthw' ? [efaBook, uaBook] : []
      for (const sources of [[], [official], [playtest], [official, playtest]]) {
        const enabledSourceIds = [...parentBooks, ...sources]
        const option = row.features.find(f => f.optionIds?.length)
        const selections = option ? [selection('subclass-feature-' + option.id, option.optionIds?.slice(0, option.minSelections ?? 1) ?? [])] : []
        const saved = draft2024({ classId: row.classId, subclassId: row.id, enabledSourceIds, targetLevel: 3, selections })
        const imported = CharacterJsonService.importDraft(CharacterJsonService.exportDraft(saved))
        expect(imported.selections).toEqual(saved.selections)
        expect(imported.subclassId).toBe(row.id)
        expect(deriveCharacter(imported).armorClass).toEqual(deriveCharacter(saved).armorClass)
        for (const targetLevel of [2, 3, 6, 20]) {
          const draft = { ...imported, targetLevel }
          const loaded = parseCharacterDraft(JSON.parse(JSON.stringify(draft)))
          if (!loaded) throw new Error(row.id)
          expect(loaded.subclassId).toBe(row.id)
          expect(loaded.selections).toEqual(selections)
          expect(listSessionResources(loaded)).toEqual(listSessionResources({ ...saved, targetLevel }))
          expect(loaded.enabledSourceIds).toEqual(enabledSourceIds)
          expect(getAlwaysPreparedSpellIds(loaded)).toEqual(getAlwaysPreparedSpellIds(draft))
          const active = row.sourceIds.some(id => sources.includes(id))
          const expected = row.features.filter(f => active && f.level <= targetLevel).map(f => f.id).sort()
          const features = listCharacterFeatures(loaded).filter(f => 'subclassId' in f).map(f => f.id).sort()
          expect(features, row.id).toEqual(expected)
        }
      }
    }
  })
})
