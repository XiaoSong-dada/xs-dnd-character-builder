import { listSessionResources, applyRestRecovery, applyResourceChange } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import { getAlwaysPreparedSpellIds, getSpellFreeCastings } from '@/rules/spellcasting'
import { describe, expect, it } from 'vitest'
import { rulesRepository2024 as repo } from '@/rules/repositories'
import { buildTimeline } from '@/rules/timeline'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { listActiveFeats } from '@/rules/feats'
import { draft2024, selection } from '../fixtures/draft-2024'

const book = 'source-2024-tp-exploring-eberron'
const efa = 'source-2024-efa'
const classId = 'class-2024-efa-artificer'
const enabledSourceIds = [book, efa]
describe('A06-C 探秘艾伯伦', () => {
  it('四道法术按职业区分，七个起源及五个通用专长不重复', () => {
    const spells = repo.spells.filter(spell => spell.sourceIds.includes(book))
    expect(spells).toHaveLength(4)
    expect(spells.filter(spell => spell.classIds.includes(classId))).toHaveLength(3)
    expect(spells.filter(spell => spell.classIds.includes('class-2024-ua-artificer'))).toHaveLength(0)
    const feats = repo.feats.filter(feat => feat.sourceIds.includes(book))
    expect(feats.filter(f => f.category === 'origin')).toHaveLength(7)
    expect(feats.filter(f => f.category === 'general')).toHaveLength(5)
    expect(new Set(feats.map(f => f.id)).size).toBe(12)
    for (const feat of feats) for (const race of feat.prerequisite?.requiredRaceIds ?? []) expect(repo.getRace(race), race).toBeDefined()
  })
  it('20 级主动替换终阶特性，降级、换子职或关书即失效', () => {
    const subclassId = 'subclass-2024-efa-artificer-alchemist'
    const cp = buildTimeline(classId, 20, { ruleset: '5e-2024', subclassId, enabledSourceIds }).find(c => c.id === 'ee-capstone')
    expect(cp?.required).toBe(false)
    const id = cp?.optionIds[0] ?? ''
    const d = draft2024({ classId, subclassId, targetLevel: 20, enabledSourceIds, selections: [selection('ee-capstone', [id])] })
    const features = listCharacterFeatures(d)
    expect(features.some(f => f.name === '完美灵药')).toBe(true)
    expect(features.some(f => f.name === '奇械之魂')).toBe(false)
    for (const changed of [{ enabledSourceIds: [efa] }, { subclassId: 'subclass-2024-efa-artificer-armorer' }, { selections: [] }]) {
      expect(listCharacterFeatures({ ...d, ...changed }).some(f => f.name === '奇械之魂')).toBe(true)
    }
    expect(listCharacterFeatures({ ...d, targetLevel: 19 }).some(f => f.level === 20)).toBe(false)
  })
  it('进阶化形在熟练次数上加一，短休回一，长休回满', () => {
    const raceId = 'species-2024-efa-shifter'
    const d = draft2024({ raceId, classId: 'class-2024-fighter', targetLevel: 5, enabledSourceIds, selections: [
      selection(raceId + '-shifting-choice', [raceId + '-beasthide']),
      selection('class-2024-fighter-feat-4', ['feat-2024-tp-ee-superior-shifting']),
    ] })
    const pool = listSessionResources(d).find(r => r.id === raceId + '-shifting')
    if (!pool) throw new Error('化兽资源缺失')
    expect(pool.max).toBe(4)
    const used = applyResourceChange(createInitialSessionState(d.id, 25), pool.id, 4, 4).state
    expect(applyRestRecovery(used, [pool], 'short-rest').resourceUsage?.[pool.id]).toBe(3)
    expect(applyRestRecovery(used, [pool], 'long-rest').resourceUsage?.[pool.id] ?? 0).toBe(0)
    expect(listSessionResources({ ...d, enabledSourceIds: [efa] }).find(r => r.id === pool.id)?.max).toBe(3)
  })
  it('梦灵链接使用所选属性，谱系法术仅一次免费，换物种解除', () => {
    const feat = 'feat-2024-tp-ee-quori-bond'
    const cp = 'class-2024-fighter-feat-4'
    const child = 'feat-child:' + cp + ':' + feat + ':'
    const spellId = 'spell-2024-suggestion'
    const d = draft2024({ raceId: 'species-2024-efa-kalashtar', classId: 'class-2024-fighter', targetLevel: 4, enabledSourceIds, selections: [
      selection(cp, [feat]), selection(child + 'ability', ['feat-bonus-wis-1']), selection(child + 'lineage', [spellId]),
    ] })
    expect(getAlwaysPreparedSpellIds(d)).toContain(spellId)
    expect(getSpellFreeCastings(d).filter(g => g.spellId === spellId)).toMatchObject([{ count: 1, ability: 'wis', recovery: 'long-rest' }])
    expect(getAlwaysPreparedSpellIds({ ...d, raceId: 'species-2024-human' })).not.toContain(spellId)
    expect(getAlwaysPreparedSpellIds({ ...d, enabledSourceIds: [efa] })).not.toContain(spellId)
  })
  it('特使专员可选新工具和集成工具', () => {
    const backgroundId = 'background-2024-acolyte'
    const feat = 'feat-2024-tp-ee-envoy-specialist'
    const timeline = buildTimeline('class-2024-fighter', 1, { ruleset: '5e-2024', backgroundId, enabledSourceIds,
      raceId: 'species-2024-efa-warforged', selections: [selection(backgroundId + '-ee-replacement', [feat])] })
    const choices = timeline.filter(c => c.parentOptionId === feat)
    expect(choices).toHaveLength(2)
    for (const c of choices) {
      expect(c.optionIds.length).toBeGreaterThan(20)
      for (const id of c.optionIds) expect(repo.getOption(id)?.name).toBeTruthy()
    }
  })
  it('经 DM 同意可替换固定背景专长，来源关闭后恢复原项', () => {
    const backgroundId = 'background-2024-acolyte'
    const original = repo.getBackground(backgroundId)?.originFeatId
    const replacement = 'feat-2024-tp-ee-aereni-expertise'
    const draft = draft2024({ classId: 'class-2024-fighter', raceId: 'species-2024-elf', backgroundId, enabledSourceIds,
      selections: [selection(backgroundId + '-ee-replacement', [replacement])] })
    const active = listActiveFeats(draft, repo).map(f => f.id)
    expect(active).toContain(replacement)
    expect(active).not.toContain(original)
    for (const changes of [{ raceId: 'species-2024-human' }, { enabledSourceIds: [] }]) {
      const restored = listActiveFeats({ ...draft, ...changes }, repo).map(f => f.id)
      expect(restored).not.toContain(replacement)
      expect(restored).toContain(original)
    }
  })
})
