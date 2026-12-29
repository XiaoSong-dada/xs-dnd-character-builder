import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { buildTimeline } from '@/rules/timeline'
import { deriveCharacter } from '@/rules/derive'
import { draft2024, selection } from '../fixtures/draft-2024'

const repo = getRulesRepository('5e-2024')
const source = (suffix: string) => 'source-2024-ua-' + suffix
function make(slug: string, targetLevel: number) {
  const sub = repo.getSubclass('subclass-2024-ua-' + slug)
  if (!sub) throw new Error(slug)
  return draft2024({ classId: sub.classId, subclassId: sub.id, enabledSourceIds: sub.sourceIds, targetLevel })
}

describe('A06-A 新版 UA', () => {
  it.each([['villainous-1', 1], ['villainous-2', 3], ['villainous-3', 3], ['underdark-1', 3], ['underdark', 3]] as const)('%s 使用最新修订，独立门禁和等级', (suffix, count) => {
    const book = source(suffix)
    const subs = repo.subclasses.filter(s => s.sourceIds.includes(book))
    expect(subs).toHaveLength(count)
    expect(repo.sources.find(s => s.id === book)?.contentKind).toBe('playtest')
    for (const sub of subs) {
      const d = make(sub.id.slice('subclass-2024-ua-'.length), 20)
      const options = (enabledSourceIds: string[]) => buildTimeline(sub.classId, 3, { ruleset: d.ruleset, enabledSourceIds }).find(c => c.kind === 'subclass')?.optionIds ?? []
      expect(options([])).not.toContain(sub.id)
      expect(options([book])).toContain(sub.id)
      for (const f of sub.features) {
        expect(listCharacterFeatures({ ...d, targetLevel: f.level }).some(x => x.id === f.id)).toBe(true)
        expect(listCharacterFeatures({ ...d, targetLevel: f.level - 1 }).some(x => x.id === f.id)).toBe(false)
        for (const id of f.optionIds ?? []) {
          expect(repo.getOption(id), id).toBeDefined()
          for (const spell of Object.values(repo.getOption(id)?.alwaysPreparedSpellIdsByLevel ?? {}).flat()) expect(repo.getSpell(spell), spell).toBeDefined()
        }
        for (const grant of f.grantedSpells ?? []) expect(repo.getSpell(grant.spellId), grant.spellId).toBeDefined()
      }
      for (const spell of Object.values(sub.alwaysPreparedSpellIdsByLevel ?? {}).flat()) {
        expect(repo.getSpell(spell), spell).toBeDefined()
        expect(getAlwaysPreparedSpellIds(d)).toContain(spell)
        expect(getAlwaysPreparedSpellIds({ ...d, enabledSourceIds: [] })).not.toContain(spell)
      }
    }
  })
  it('§380 是反派二期，§375 修订篇为三期，不按 CHM 章节号排序', () => {
    const names = (book: string) => repo.subclasses.filter(s => s.sourceIds.includes(source(book))).map(s => s.name).sort()
    expect(names('villainous-2')).toEqual(['猛毒武者', '挽歌道途', '原初宗主'].sort())
    expect(names('villainous-3')).toEqual(['泰坦结社', '地狱骑士', '恶魔术法'].sort())
  })
  it('原初宗主的元素决定始终准备，改选、降级、换子职或停用后清理', () => {
    const d = make('warlock-primordial', 5)
    const choice = (element: string) => [selection('subclass-feature-' + d.subclassId + '-elemental-node', ['ua-primordial-' + element])]
    const fire = { ...d, selections: choice('fire') }
    expect(getAlwaysPreparedSpellIds(fire)).toContain('spell-2024-fireball')
    for (const patch of [
      { selections: choice('air') }, { targetLevel: 4 }, { subclassId: undefined }, { enabledSourceIds: [] },
      { selections: [selection('warlock-2024-invocations-5', ['ua-primordial-fire'])] },
      { selections: [selection(fire.selections[0]!.checkpointId, ['ua-primordial-fire', 'ua-primordial-air'])] },
    ]) {
      expect(getAlwaysPreparedSpellIds({ ...fire, ...patch })).not.toContain('spell-2024-fireball')
    }
  })
  it('家族徽记免费施法分级开放', () => {
    const granted = (level: number) => getSpellFreeCastings(make('rogue-house-agent', level), repo).map(x => x.spellId)
    expect(granted(3)).toContain('spell-2024-charm-person')
    expect(granted(4)).not.toContain('spell-2024-suggestion')
    expect(granted(5)).toContain('spell-2024-suggestion')
    expect(granted(9)).toContain('spell-2024-hypnotic-pattern')
  })
  it('自由领域按等级提供敏捷豁免熟练', () => {
    const d = make('cleric-freedom', 6)
    expect(deriveCharacter(d).savingThrows.dex.value - deriveCharacter({ ...d, targetLevel: 5 }).savingThrows.dex.value).toBe(3)
  })
})
