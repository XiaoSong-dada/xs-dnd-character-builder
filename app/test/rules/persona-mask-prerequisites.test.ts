import { describe, expect, it } from 'vitest'
import { getOptionPrerequisiteFailures } from '@/rules/option-prerequisites'
import { PERSONA_OWNED_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { getRulesRepository } from '@/rules/repositories'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const fighter = 'class-2024-fighter'
const subclass = 'subclass-2024-tp-vss-bard-persona'
const repository = getRulesRepository('5e-2024')
const ownedId = (name: string) => `tp-vss-bard-persona-owned-${name}`
const owned = (names: string[]) => selection(PERSONA_OWNED_CHECKPOINT_ID, names.map(ownedId))
const names = ['angel', 'archmage', 'faceless']
const draft = draft2024({ classId: bard, subclassId: subclass, targetLevel: 3, enabledSourceIds: ['source-2024-tp-valdas-spire'], selections: [owned(names)] })

function failures(name: string, character: CharacterDraft = draft) {
  const option = repository.getOption(`tp-vss-bard-persona-worn-${name}`)
  if (!option) throw new Error('未登记面具候选')
  return getOptionPrerequisiteFailures(option, { draft: character, repository, classId: bard })
}

describe('人格面具佩戴候选的拥有先决', () => {
  it('仅有效拥有的面具解锁候选', () => {
    expect(failures('archmage')).toEqual([])
    expect(failures('devil')).toMatchObject([{ kind: 'required-option', message: '需要先选择魔鬼' }])
  })

  it('冒充其他检查点的拥有ID和未选满的拥有集合不能解锁佩戴', () => {
    expect(failures('devil', { ...draft, selections: [...draft.selections, selection('other-checkpoint', [ownedId('devil')])] })).toMatchObject([{ kind: 'required-option' }])
    expect(failures('archmage', { ...draft, selections: [owned(names.slice(0, 2))] })).toMatchObject([{ kind: 'required-option' }])
  })

  it('关闭来源、降到解锁等级以下或重复拥有记录时均不能解锁', () => {
    expect(failures('archmage', { ...draft, enabledSourceIds: [] })).toMatchObject([{ kind: 'required-option' }])
    expect(failures('archmage', { ...draft, targetLevel: 2 })).toMatchObject([{ kind: 'required-option' }])
    expect(failures('archmage', { ...draft, selections: [...draft.selections, owned(names)] })).toMatchObject([{ kind: 'required-option' }])
  })

  it('兼职按吟游诗人等级判断拥有数量', () => {
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 14,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 11 }, { classId: bard, level: 3, subclassId: subclass }], levelOrder: [] } }
    expect(failures('archmage', mixed)).toEqual([])
    expect(failures('archmage', { ...mixed, selections: [owned([...names, 'devil'])] })).toMatchObject([{ kind: 'required-option' }])
  })

  it('其他选项的通用依赖继续读取普通活动记录', () => {
    const option = repository.getOption(`tp-vss-bard-persona-worn-archmage`)
    if (!option) throw new Error('未登记面具候选')
    const ordinary = { ...option, id: 'probe-ordinary-option' }
    expect(getOptionPrerequisiteFailures(ordinary, {
      draft: { ...draft, selections: [selection('other-checkpoint', [ownedId('archmage')])] }, repository,
    })).toEqual([])
  })
})
