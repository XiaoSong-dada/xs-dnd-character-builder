import { describe, expect, it } from 'vitest'

import { lingeringEffectOptions2014 } from '@/rules/data/third-party-subclasses-obojima-2014'
import { deriveCharacter } from '@/rules/derive'
import { getRulesRepository } from '@/rules/repositories'
import { getCheckpointCandidates } from '@/rules/spellcasting'
import { buildTimelineForDraft } from '@/rules/timeline'
import { validateDraft } from '@/rules/validate'
import { draft2024, selection } from '../fixtures/draft-2024'

const source = 'tp-obojima-index'
const barbarian = 'class-2014-barbarian'
const subclass = 'subclass-2014-tp-obojima-barbarian-brewed'
const checkpointId = 'subclass-feature-tp-obojima-barbarian-brewed-lingering-effects'
const prefix = 'tp-obojima-barbarian-brewed-lingering-effects-'
const draft = draft2024({ ruleset: '5e-2014', classId: barbarian, subclassId: subclass, targetLevel: 10, enabledSourceIds: [source] })
const states = ['blinded', 'charmed', 'exhaustion', 'frightened', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned']
const names = ['目盲', '魅惑', '力竭', '恐慌', '麻痹', '石化', '中毒', '倒地', '束缚', '震慑']

describe('腹酿道途长时药效', () => {
  it('十项明确条件选项在2014仓库可解析，描述保障豁免优势、长期但可长休更换', () => {
    expect(lingeringEffectOptions2014.map(option => option.id)).toEqual(states.map(state => prefix + state))
    expect(lingeringEffectOptions2014.map(option => option.name)).toEqual(names)
    const repository = getRulesRepository('5e-2014')
    for (const option of lingeringEffectOptions2014) {
      expect(repository.getOption(option.id)).toEqual(option)
      expect(option.description).toContain(`对抗${option.name}状态的豁免检定具有优势`)
      expect(option.description).toContain('狂暴以外也生效')
      expect(option.description).toContain('完成长休时可改选状态')
      expect(getRulesRepository('5e-2024').getOption(option.id)).toBeUndefined()
    }
  })

  it('10级必选一个，9级和关闭来源不出现合法候选，选择不改变固定豁免加值', () => {
    const checkpoint = buildTimelineForDraft(draft).find(item => item.id === checkpointId)
    if (!checkpoint) throw new Error('无长时药效检查点')
    expect(checkpoint).toMatchObject({ level: 10, required: true, minSelections: 1, maxSelections: 1 })
    expect(getCheckpointCandidates(draft, checkpoint)).toEqual(states.map(state => prefix + state))
    expect(getCheckpointCandidates(draft, checkpoint)).not.toContain(prefix + 'deafened')
    expect(buildTimelineForDraft({ ...draft, targetLevel: 9 }).find(item => item.id === checkpointId)).toBeUndefined()
    expect(buildTimelineForDraft({ ...draft, enabledSourceIds: [] }).find(item => item.id === checkpointId)).toBeUndefined()
    const selected = { ...draft, selections: [selection(checkpointId, [prefix + 'poisoned'])] }
    expect(validateDraft(selected).some(issue => issue.id === `checkpoint-${checkpointId}`)).toBe(false)
    expect(validateDraft(draft).some(issue => issue.id === `checkpoint-${checkpointId}`)).toBe(true)
    expect(validateDraft({ ...draft, selections: [selection(checkpointId, [prefix + 'poisoned', prefix + 'charmed'])] }).some(issue => issue.id === `checkpoint-${checkpointId}`)).toBe(true)
    expect(deriveCharacter(selected).savingThrows).toEqual(deriveCharacter(draft).savingThrows)
  })

  it('兼职按实际野蛮人10级解锁，不按角色总等级提前出现', () => {
    const fighter = 'class-2014-fighter'
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 13,
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 3 }, { classId: barbarian, level: 10, subclassId: subclass }], levelOrder: [] } }
    expect(buildTimelineForDraft(mixed).find(item => item.id === checkpointId)?.optionIds).toEqual(states.map(state => prefix + state))
    expect(buildTimelineForDraft({ ...mixed, enabledSourceIds: [] }).find(item => item.id === checkpointId)).toBeUndefined()
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 4 }, { classId: barbarian, level: 9, subclassId: subclass }] } }
    expect(buildTimelineForDraft(earlier).find(item => item.id === checkpointId)).toBeUndefined()
  })
})
