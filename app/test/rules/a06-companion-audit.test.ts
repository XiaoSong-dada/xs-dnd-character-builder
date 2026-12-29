import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { listSessionResources } from '@/rules/session-resources'
import { getAlwaysPreparedSpellIds } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import { draft2024, selection } from '../fixtures/draft-2024'

describe('A06-C 跨来源配套', () => {
  it('丰收领域仅准备所选阶段的法术，并随牧师降级或关源撤销', () => {
    const checkpointId = 'subclass-feature-tp-cm-cleric-harvest-domain-spells'
    const phases = ['sowing', 'growing', 'reaping'].map(phase => 'tp-cm-cleric-harvest-phase-' + phase)
    const d = draft2024({ classId: 'class-2024-cleric', subclassId: 'subclass-2024-tp-cm-cleric-harvest', targetLevel: 9,
      enabledSourceIds: ['source-2024-tp-crooked-moon'] })
    expect(buildTimelineForDraft(d).find(cp => cp.id === checkpointId)).toMatchObject({ optionIds: phases, minSelections: 1, maxSelections: 1 })
    expect(getAlwaysPreparedSpellIds(d)).toEqual([])
    const groups = [
      ['spell-2024-druidcraft', 'spell-2024-goodberry', 'spell-2024-lesser-restoration', 'spell-2024-tp-crooked-moon-harvest-moonglow', 'spell-2024-death-ward', 'spell-2024-awaken'],
      ['spell-2024-guidance', 'spell-2024-entangle', 'spell-2024-tp-crooked-moon-summer-winds', 'spell-2024-plant-growth', 'spell-2024-tp-crooked-moon-sanctum-of-the-shepherd', 'spell-2024-mass-cure-wounds'],
      ['spell-2024-chill-touch', 'spell-2024-inflict-wounds', 'spell-2024-hold-person', 'spell-2024-tp-crooked-moon-culling-sickle', 'spell-2024-tp-crooked-moon-consuming-pyre', 'spell-2024-tp-crooked-moon-field-of-reaping'],
    ]
    for (const [index, phase] of phases.entries()) {
      const selected = { ...d, selections: [selection(checkpointId, [phase])] }
      const spells = groups[index] ?? []
      expect(getAlwaysPreparedSpellIds(selected)).toEqual(spells)
      for (const id of spells) expect(getRulesRepository('5e-2024').getSpell(id), id).toBeDefined()
      expect(getAlwaysPreparedSpellIds({ ...selected, targetLevel: 4 })).toEqual(spells.slice(0, 3))
      expect(getAlwaysPreparedSpellIds({ ...selected, targetLevel: 2 })).toEqual([])
      expect(getAlwaysPreparedSpellIds({ ...selected, enabledSourceIds: [] })).toEqual([])
    }
    expect(getAlwaysPreparedSpellIds({ ...d, selections: [selection(checkpointId, phases)] })).toEqual([])
  })

  it('2024 配套法术按子职、职业等级及来源登记和撤销', () => {
    const book = 'source-2024-tp-steinhardt'
    const base = draft2024({ classId: 'class-2024-paladin', subclassId: 'subclass-2024-tp-sh-paladin-eldritch-hunt',
      targetLevel: 9, enabledSourceIds: [book] })
    const spectralSlash = 'spell-2024-tp-steinhardt-spectral-slash'
    const spectralFury = 'spell-2024-tp-steinhardt-spectral-fury'
    expect(getAlwaysPreparedSpellIds(base)).toEqual(expect.arrayContaining([spectralSlash, spectralFury]))
    expect(getAlwaysPreparedSpellIds({ ...base, targetLevel: 8 })).toContain(spectralSlash)
    expect(getAlwaysPreparedSpellIds({ ...base, targetLevel: 8 })).not.toContain(spectralFury)
    expect(getAlwaysPreparedSpellIds({ ...base, enabledSourceIds: [] })).not.toContain(spectralSlash)
    expect(getRulesRepository('5e-2014').getSpell(spectralSlash)).toBeUndefined()
  })

  it('恶血猎犬的血戮打击有体质决定的短休资源池', () => {
    const d = draft2024({ classId: 'class-2024-fighter', subclassId: 'subclass-2024-tp-sh-fighter-blood-hound',
      targetLevel: 3, enabledSourceIds: ['source-2024-tp-steinhardt'] })
    const id = 'tp-sh-fighter-blood-hound-blood-strike'
    expect(listSessionResources(d, { con: 2 }).find(r => r.id === id)).toMatchObject({ max: 3, recovery: 'short-rest' })
    expect(listSessionResources(d, { con: -2 }).find(r => r.id === id)?.max).toBe(1)
    expect(listSessionResources({ ...d, enabledSourceIds: [] }, { con: 2 }).some(r => r.id === id)).toBe(false)
  })

  it('罪人选定的戏法随子职有效登记', () => {
    const id = 'spell-2024-tp-crooked-moon-mysterious-presence'
    const d = draft2024({ classId: 'class-2024-rogue', subclassId: 'subclass-2024-tp-cm-rogue-sinner', targetLevel: 3,
      enabledSourceIds: ['source-2024-tp-crooked-moon'], selections: [selection('subclass-feature-tp-cm-rogue-sinner-get-jinxed', [id])] })
    expect(getAlwaysPreparedSpellIds(d)).toContain(id)
    expect(getAlwaysPreparedSpellIds({ ...d, targetLevel: 2 })).not.toContain(id)
  })

  it.each(['5e-2014', '5e-2024'] as const)('%s 第三方子职静态选项与法术均存在', ruleset => {
    const repo = getRulesRepository(ruleset)
    const books = new Set(repo.sources.filter(s => /^(source-2024-)?tp-/.test(s.id)).map(s => s.id))
    const rows = repo.subclasses.filter(row => row.sourceIds.some(id => books.has(id)))
    expect(rows.length).toBeGreaterThan(50)
    for (const row of rows) {
      expect(repo.getClass(row.classId), row.id).toBeDefined()
      for (const id of Object.values(row.alwaysPreparedSpellIdsByLevel ?? {}).flat()) {
        expect(repo.getSpell(id)?.ruleset, row.id + '/' + id).toBe(ruleset)
      }
      for (const feature of row.features) {
        for (const grant of feature.grantedSpells ?? []) expect(repo.getSpell(grant.spellId)?.ruleset, feature.id).toBe(ruleset)
        for (const id of feature.optionIds ?? []) {
          expect(repo.getOption(id) ?? repo.getFeat(id) ?? repo.getEquipment(id) ?? repo.getSpell(id), feature.id + '/' + id).toBeDefined()
        }
      }
    }
  })
  it('故事集野性转化每长休一次，仅在邪术师达到 7 级且开启该书时生效', () => {
    const id = 'invocation-2014-feral-transformation'
    const d = draft2024({ ruleset: '5e-2014', classId: 'class-2014-warlock', targetLevel: 7,
      enabledSourceIds: ['tp-humblewood-tales-index'], selections: [selection('warlock-2014-invocations-7', [id])] })
    expect(listSessionResources(d).filter(r => r.id === id)).toMatchObject([{ max: 1, recovery: 'long-rest' }])
    for (const change of [{ targetLevel: 6 }, { enabledSourceIds: [] }, { classId: 'class-2014-wizard' }, { selections: [] }]) {
      expect(listSessionResources({ ...d, ...change }).some(r => r.id === id)).toBe(false)
    }
  })
})
