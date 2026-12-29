import { newUaSubclasses } from '@/rules/data/subclasses-new-ua-2024'
import { officialRevisionSubclasses2024 } from '@/rules/data/official-revisions-2024'
import { amonkhetSubclasses2014 } from '@/rules/data/subclasses-amonkhet-2014'
import { exploringEberronSubclasses2024 } from '@/rules/data/subclasses-exploring-eberron-2024'
import { describe, expect, it } from 'vitest'

import { getRulesRepository, OPEN_RULESETS } from '@/rules/repositories'
import { buildTimeline } from '@/rules/timeline'
import type { CharacterDraft } from '@/types/character'
import type { CheckpointKind, SpellPoolSpec } from '@/types/rules'

type RulesetId = CharacterDraft['ruleset']

/** 批次 A：静态选项检查点统一使用可展开卡片（子职选择、子职特性选项、技能、职业选择、专精、战斗风格、注法）。 */
const STATIC_OPTION_KINDS: readonly CheckpointKind[] = [
  'subclass',
  'subclass-feature',
  'skills',
  'class-choice',
  'expertise',
  'fighting-style',
  'infusion',
]

interface CheckpointSample {
  readonly ruleset: RulesetId
  readonly classId: string
  readonly subclassId: string
  readonly id: string
  readonly kind: CheckpointKind
  readonly options: number
  readonly minSelections: number
  readonly maxSelections: number
  readonly required: boolean
  readonly presentation: string | undefined
  readonly candidateKind: string | undefined
  readonly spellPool?: SpellPoolSpec
}

/** 遍历两版规则集 × 全部职业 × 全部子职，采样每个去重检查点。 */
function collectCheckpoints(): readonly CheckpointSample[] {
  const samples = new Map<string, CheckpointSample>()
  for (const ruleset of OPEN_RULESETS) {
    const repository = getRulesRepository(ruleset)
    const enabledSourceIds = repository.sources.map((source) => source.id)
    for (const classRule of repository.classes) {
      const subclasses = repository.subclasses.filter((subclass) => subclass.classId === classRule.id)
      for (const subclass of subclasses) {
        const timeline = buildTimeline(classRule.id, 20, { ruleset, subclassId: subclass.id, enabledSourceIds })
        for (const checkpoint of timeline) {
          if (samples.has(checkpoint.id)) continue
          samples.set(checkpoint.id, {
            ruleset,
            classId: classRule.id,
            subclassId: subclass.id,
            id: checkpoint.id,
            kind: checkpoint.kind,
            options: checkpoint.optionIds.length,
            minSelections: checkpoint.minSelections,
            maxSelections: checkpoint.maxSelections,
            required: checkpoint.required,
            presentation: checkpoint.optionPresentation,
            candidateKind: checkpoint.candidateKind,
            spellPool: checkpoint.spellPool,
          })
        }
      }
    }
  }
  return [...samples.values()]
}

const SAMPLES = collectCheckpoints()
const additions = ['class-2024-kindred', 'class-2024-monster-hunter', 'class-2024-gunslinger', 'class-2024-pugilist', 'class-2014-illrigger', 'class-2014-blood-hunter', 'class-2024-efa-artificer']

describe('时间线静态选项检查点的可展开口径（批次 A）', () => {
  it('静态选项种类且候选非空时一律标为 expandable', () => {
    const targets = SAMPLES.filter((sample) => STATIC_OPTION_KINDS.includes(sample.kind) && sample.options > 0)
    expect(targets.length).toBeGreaterThan(150)
    for (const sample of targets) {
      expect(sample.presentation, `${sample.ruleset} ${sample.id}`).toBe('expandable')
    }
  })

  it('子职选择在两版规则集全部职业上均可展开', () => {
    const subclassCheckpoints = SAMPLES.filter((sample) => sample.kind === 'subclass')
    // 2014 十三个职业 + 2024 十四个职业（含 UA）
    expect(subclassCheckpoints.filter(s => !additions.includes(s.classId))).toHaveLength(27)
    expect(subclassCheckpoints.filter(s => additions.includes(s.classId)).map(s => s.classId).sort()).toEqual([...additions].sort())
    for (const sample of subclassCheckpoints) {
      expect(sample.options, sample.id).toBeGreaterThan(0)
      expect(sample.presentation, sample.id).toBe('expandable')
    }
  })

  it('子职特性选项检查点在两版规则集上均可展开', () => {
    const featureCheckpoints = SAMPLES.filter((sample) => sample.kind === 'subclass-feature' && sample.options > 0)
    const newBranches = [...newUaSubclasses, ...officialRevisionSubclasses2024, ...amonkhetSubclasses2014, ...exploringEberronSubclasses2024].map(s => s.id)
    const addedLegacyChoices = new Map([
      ['subclass-feature-tp-tal-monk-cobalt-soul-mystical-erudition', 5],
      ['subclass-feature-tp-tal-monk-cobalt-soul-mystical-erudition-11', 5],
      ['subclass-feature-tp-tal-monk-cobalt-soul-mystical-erudition-17', 5],
      ['subclass-feature-tp-cm-rogue-sinner-get-jinxed', 5],
      ['subclass-feature-tp-cm-cleric-harvest-domain-spells', 3],
      ['subclass-feature-tp-fgd-druid-blossom-floral-form', 21],
    ])
    const legacyCheckpoints = featureCheckpoints.filter(s => !additions.includes(s.classId) && !newBranches.includes(s.subclassId))
    const personaChoices = new Map([
      ['subclass-feature-tp-vss-bard-persona-persona-masks', { options: 9, required: true, minSelections: 5, maxSelections: 5 }],
      ['subclass-feature-tp-vss-bard-persona-worn-masks', { options: 9, required: false, minSelections: 0, maxSelections: 2 }],
    ])
    const researchChoice = 'subclass-feature-tp-fgd-ranger-wildwarden-research-skills'
    const communityAlmanac = 'subclass-feature-tp-cm-cleric-harvest-community-almanac'
    const occultPresence = 'subclass-feature-tp-cm-wizard-occultist-occult-presence'
    const restChoices2014 = new Map([
      ['subclass-feature-tp-ebt-rogue-shadowbound-shadow-bind', { options: 3, required: false, minSelections: 0, maxSelections: 1 }],
      ['subclass-feature-tp-obojima-barbarian-brewed-lingering-effects', { options: 10, required: true, minSelections: 1, maxSelections: 1 }],
    ])
    expect(new Map(legacyCheckpoints.filter(s => addedLegacyChoices.has(s.id)).map(s => [s.id, s.options]))).toEqual(addedLegacyChoices)
    expect(new Map(legacyCheckpoints.filter(s => personaChoices.has(s.id)).map(s => [s.id, {
      options: s.options, required: s.required, minSelections: s.minSelections, maxSelections: s.maxSelections,
    }]))).toEqual(personaChoices)
    expect(legacyCheckpoints.filter(s => s.id === researchChoice)).toMatchObject([
      { id: researchChoice, options: 3, required: true, minSelections: 1, maxSelections: 1 },
    ])
    expect(legacyCheckpoints.filter(s => s.id === communityAlmanac)).toMatchObject([
      { id: communityAlmanac, options: 2, required: true, minSelections: 1, maxSelections: 1 },
    ])
    expect(legacyCheckpoints.filter(s => s.id === occultPresence)).toMatchObject([
      { id: occultPresence, options: 3, required: true, minSelections: 1, maxSelections: 1 },
    ])
    expect(new Map(legacyCheckpoints.filter(s => restChoices2014.has(s.id)).map(s => [s.id, {
      options: s.options, required: s.required, minSelections: s.minSelections, maxSelections: s.maxSelections,
    }]))).toEqual(restChoices2014)
    expect(legacyCheckpoints.filter(s => !addedLegacyChoices.has(s.id) && !personaChoices.has(s.id) && !restChoices2014.has(s.id) && s.id !== researchChoice && s.id !== communityAlmanac && s.id !== occultPresence)).toHaveLength(58)
    expect(featureCheckpoints.filter(s => newBranches.includes(s.subclassId) && !additions.includes(s.classId)).length).toBeGreaterThanOrEqual(9)
    expect(featureCheckpoints.some(s => s.classId === 'class-2014-blood-hunter')).toBe(true)
    for (const sample of featureCheckpoints) {
      expect(sample.presentation, sample.id).toBe('expandable')
    }
  })

  it('能力提升与专长检查点不标注，继续由 FeatChoicePanel 渲染', () => {
    const abilityCheckpoints = SAMPLES.filter((sample) => sample.kind === 'ability-improvement')
    expect(abilityCheckpoints.length).toBeGreaterThan(100)
    for (const sample of abilityCheckpoints) {
      expect(sample.presentation, sample.id).toBeUndefined()
    }
  })

  it('动态候选池保持各自渲染路径，不标注', () => {
    const dynamicCheckpoints = SAMPLES.filter((sample) => Boolean(sample.candidateKind))
    expect(dynamicCheckpoints.length).toBeGreaterThan(10)
    expect(dynamicCheckpoints.find(s => s.id === 'subclass-feature-tp-sh-rogue-radiant-blade-saintly-revelations'))
      .toMatchObject({ candidateKind: 'spell-pool', options: 0, maxSelections: 2 })
    expect(dynamicCheckpoints.find(s => s.id === 'subclass-feature-tp-cm-wizard-occultist-forbidden-knowledge'))
      .toMatchObject({ candidateKind: 'spell-pool', options: 0, required: true, minSelections: 1, maxSelections: 1, spellPool: { level: 1, classIds: ['class-2024-warlock'] } })
    expect(dynamicCheckpoints.find(s => s.id === 'subclass-feature-tp-cm-wizard-occultist-reality-tear'))
      .toMatchObject({ candidateKind: 'spell-pool', options: 0, required: true, minSelections: 1, maxSelections: 1, spellPool: { maximumLevel: 3, includeCantrips: false, classIds: ['class-2024-warlock'] } })
    for (const sample of dynamicCheckpoints) {
      expect(sample.options, sample.id).toBe(0)
      expect(sample.presentation, sample.id).toBeUndefined()
    }
  })

  it('2014 子职检查点在数据文件显式声明（Q1-A）', () => {
    const repository = getRulesRepository('5e-2014')
    for (const classRule of repository.classes) {
      const checkpoint = (classRule.checkpoints ?? []).find((item) => item.kind === 'subclass')
      expect(checkpoint, classRule.id).toBeDefined()
      expect(checkpoint?.optionPresentation, classRule.id).toBe('expandable')
    }
  })
})
