import { describe, expect, it } from 'vitest'
import { CharacterJsonService } from '@/services/character-json'
import { collectArmorTrainings } from '@/rules/feats'
import { validateDraft } from '@/rules/validate'
import { listSessionResources } from '@/rules/session-resources'
import { getRulesRepository } from '@/rules/repositories'
import { getEffectiveSpeciesFeatures, getValidSpeciesChoice } from '@/rules/origins'
import { buildTimelineForDraft } from '@/rules/timeline'
import { deriveCharacter } from '@/rules/derive'
import { draft2024, selection } from '../fixtures/draft-2024'

const repo = getRulesRepository('5e-2014')
const source = 'tp-grim-hollow-guide-index'
const base = ['toughness', 'toughness-2', 'fleet', 'initiative', 'perception', 'darkvision', 'protected', 'darkvision-2'].map(x => 'ghpg-' + x)
function make(slug: string, choices = base, slow = false) {
  const raceId = 'race-2014-tp-ghpg-' + slug
  return draft2024({ ruleset: '5e-2014', raceId, classId: 'class-2014-fighter', subclassId: undefined, targetLevel: 3,
    enabledSourceIds: [source], speciesSizeChoice: 'small', selections: [
      selection(raceId + '-traits', choices), ...(slow ? [selection(raceId + '-pace', ['ghpg-slow'])] : []),
    ] })
}
const valid = (d: ReturnType<typeof make>) => getValidSpeciesChoice(d, repo, d.raceId + '-traits')
describe('A06-B 鬼魅幽谷玩家指南', () => {
  it.each(['human', 'accursed'])('%s 八项自由组合，强化占名额，往返和来源隔离', slug => {
    const d = make(slug)
    expect(valid(CharacterJsonService.importDraft(CharacterJsonService.exportDraft(d)))).toEqual(base)
    expect(valid({ ...d, enabledSourceIds: [] })).toBeUndefined()
    expect(valid({ ...d, raceId: 'race-2014-tp-ghpg-elf' })).toBeUndefined()
    const a = deriveCharacter(d)
    const b = deriveCharacter({ ...d, selections: [] })
    expect(a.hitPoints.value - b.hitPoints.value).toBe(6)
    expect(a.initiative.value - b.initiative.value).toBe(2)
    expect(a.speed.value).toBe(35)
    expect(a.skills['skill-perception']!.value - b.skills['skill-perception']!.value).toBe(2)
    expect(getEffectiveSpeciesFeatures(d, repo).some(f => f.description.includes('120'))).toBe(true)
    for (const ids of [base.slice(1), [...base, 'ghpg-brave'], [...base.slice(1), 'ghpg-brave'], [...base.slice(1), base[1]!], [...base.slice(0, 7), 'ghpg-drain']]) {
      expect(valid(make(slug, ids))).toBeUndefined()
    }
  })
  it('小型可用减速换第九项，改中型失效，矮人例外', () => {
    const ids = [...base, 'ghpg-brave']
    const d = make('accursed', ids, true)
    expect(valid(d)).toEqual(ids)
    expect(deriveCharacter(d).speed.value).toBe(30)
    expect(valid({ ...d, speciesSizeChoice: 'medium' })).toBeUndefined()
    expect(valid(make('human', ids, true))).toBeUndefined()
    expect(valid(make('dwarf', ids, true))).toEqual(ids)
    expect(buildTimelineForDraft(d).find(c => c.id.endsWith('-traits'))?.maxSelections).toBe(9)
  })
  it('多选上限、资源、训练与改选校验', () => {
    const ids = ['light', 'medium', 'medium-2', 'natural', 'drain', 'breath', 'breath-2', 'breath-3'].map(x => 'ghpg-' + x)
    const d = { ...make('elf', ids), classId: 'class-2014-wizard' }
    expect(valid(d)).toEqual(ids)
    expect(collectArmorTrainings(d, repo)).toEqual(expect.arrayContaining(['light', 'medium', 'heavy']))
    expect(listSessionResources(d).filter(r => r.name.includes('吐息')).map(r => r.max)).toEqual([2, 2, 2])
    const invalid = { ...make('elf', [...ids.slice(0, 5), 'ghpg-magic-7', ...ids.slice(6)]), classId: 'class-2014-wizard' }
    expect(collectArmorTrainings(invalid, repo)).not.toContain('heavy')
    expect(validateDraft(invalid).some(i => i.id.startsWith('species-choice-invalid-'))).toBe(true)
    expect(validateDraft(d).filter(i => i.severity === 'error' && i.id.includes('ghpg-elf'))).toEqual([])
  })
  it('17 个族裔与 107 项基础特质独立于玩家包及 2024', () => {
    const races = repo.races.filter(r => r.sourceIds.includes(source))
    expect(races).toHaveLength(17)
    for (const race of races) {
      const d = { ...make('human', []), raceId: race.id }
      expect(buildTimelineForDraft(d).find(c => c.id === race.id + '-traits')?.optionIds).toHaveLength(106)
      expect(getRulesRepository('5e-2024').getRace(race.id)).toBeUndefined()
      expect(race.flexibleBonusGroups?.map(x => x.value)).toEqual([2, 1])
    }
    expect(repo.races.filter(r => r.sourceIds.includes('tp-grim-hollow-index') && r.englishName === 'The Disembodied')).toHaveLength(1)
  })
})
