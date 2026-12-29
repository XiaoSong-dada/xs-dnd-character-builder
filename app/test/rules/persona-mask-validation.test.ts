import { describe, expect, it } from 'vitest'
import { PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { validateDraft } from '@/rules/validate'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const fighter = 'class-2024-fighter'
const subclass = 'subclass-2024-tp-vss-bard-persona'
const source = 'source-2024-tp-valdas-spire'
const owned = (names: string[]) => selection(PERSONA_OWNED_CHECKPOINT_ID, names.map(name => `tp-vss-bard-persona-owned-${name}`))
const worn = (names: string[]) => selection(PERSONA_WORN_CHECKPOINT_ID, names.map(name => `tp-vss-bard-persona-worn-${name}`))
const three = ['angel', 'archmage', 'faceless']
const four = [...three, 'hierophant']
const five = [...four, 'noble']

function character(level: number, masks = three, current: string[] = []): CharacterDraft {
  return draft2024({ classId: bard, subclassId: subclass, targetLevel: level, enabledSourceIds: [source], selections: [owned(masks), worn(current)] })
}

function maskErrors(draft: CharacterDraft) {
  return validateDraft(draft).filter(issue => issue.severity === 'error' && issue.id.includes('persona'))
}

describe('假面学院拥有与佩戴选择的校验', () => {
  it('各等级拥有数量正确，佩戴为空或选择已拥有的面具均合法', () => {
    expect(maskErrors(character(3))).toEqual([])
    expect(maskErrors(character(6, four, ['archmage']))).toEqual([])
    expect(maskErrors(character(14, five, ['archmage', 'hierophant']))).toEqual([])
    const noWearRecord = character(3)
    expect(maskErrors({ ...noWearRecord, selections: [owned(three)] })).toEqual([])
  })

  it('沿用必选数量检查，阻止拥有数量不足或超额', () => {
    for (const [level, masks, required] of [[3, three.slice(0, 2), 3], [6, three, 4], [14, four, 5], [3, four, 3]] as const) {
      const issue = maskErrors(character(level, [...masks]))
      expect(issue).toHaveLength(1)
      expect(issue[0]).toMatchObject({ id: `checkpoint-${PERSONA_OWNED_CHECKPOINT_ID}`, resolution: `需要选择${required}项。` })
    }
  })

  it('识别重复、无效选项和重复拥有记录', () => {
    expect(maskErrors(character(3, ['angel', 'archmage', 'angel'])).map(issue => issue.id)).toContain('persona-owned-invalid')
    expect(maskErrors(character(3, ['angel', 'archmage', 'unknown'])).map(issue => issue.id)).toContain('persona-owned-invalid')
    const normal = character(3)
    expect(maskErrors({ ...normal, selections: [...normal.selections, owned(three)] }).map(issue => issue.id)).toContain('persona-owned-invalid')
  })

  it('识别重复、未拥有、未知和超额佩戴以及重复的空佩戴记录', () => {
    for (const current of [['devil'], ['unknown'], ['archmage', 'faceless']]) {
      expect(maskErrors(character(3, three, current)).map(issue => issue.id)).toEqual(['persona-worn-invalid'])
    }
    expect(maskErrors(character(14, five, ['angel', 'angel'])).map(issue => issue.id)).toEqual(['persona-worn-invalid'])
    const normal = character(3)
    expect(maskErrors({ ...normal, selections: [...normal.selections, worn([])] }).map(issue => issue.id)).toEqual(['persona-worn-invalid'])
  })

  it('兼职按吟游诗人等级、降级或关源的旧选择保留既有来源冲突口径', () => {
    const valid = character(6, four, ['archmage'])
    const mixed = { ...valid, classId: fighter, subclassId: undefined, targetLevel: 14,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 8 }, { classId: bard, level: 6, subclassId: subclass }], levelOrder: [] } }
    expect(maskErrors(mixed)).toEqual([])
    expect(maskErrors({ ...mixed, selections: [owned(five), worn(['archmage', 'faceless'])] }).map(issue => issue.id)).toEqual(expect.arrayContaining([`checkpoint-${PERSONA_OWNED_CHECKPOINT_ID}`, 'persona-worn-invalid']))
    expect(maskErrors({ ...valid, targetLevel: 2 })).toEqual([])
    expect(maskErrors({ ...valid, enabledSourceIds: [] }).every(issue => issue.id.startsWith('source-disabled-'))).toBe(true)
    expect(maskErrors({ ...valid, enabledSourceIds: [] }).length).toBeGreaterThan(0)
  })
})
