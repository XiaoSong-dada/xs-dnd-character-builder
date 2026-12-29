import { describe, expect, it } from 'vitest'

import { deriveCharacter, proficiencyBonus } from '@/rules/derive'
import { listSessionResources } from '@/rules/session-resources'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'tp-griffin-saddlebag2-index'
const rogue = 'class-2014-rogue'
const fighter = 'class-2014-fighter'
const wizard = 'class-2014-wizard'
const butcher = 'subclass-2014-tp-gsb2-rogue-butcher-doctor'
const wand = 'subclass-2014-tp-gsb2-wizard-ancient-wand'
const fieldSurgeon = 'tp-gsb2-rogue-butcher-doctor-field-surgeon'
const coreWand = 'tp-gsb2-wizard-ancient-wand-core-wand'

const base = draft2024({ ruleset: '5e-2014', classId: rogue, subclassId: butcher, targetLevel: 3, enabledSourceIds: [source, 'phb-2014-index'] })

function medicine(draft: CharacterDraft) {
  return deriveCharacter(draft).skills['skill-medicine']
}

describe('狮鹫鞍包Ⅱ残戮行医与精髓魔杖', () => {
  it('医者3级使此前未熟练者获得医药熟练及专精，原有熟练不叠加额外倍数', () => {
    const skill = medicine(base)
    const pb = proficiencyBonus(base.targetLevel)
    expect(skill?.sources).toContainEqual(expect.objectContaining({ label: '技能熟练', detail: '医者', value: pb }))
    expect(skill?.sources).toContainEqual(expect.objectContaining({ label: '专精', value: pb }))
    const already = { ...base, backgroundId: 'background-2014-hermit', backgroundSkillIds: ['skill-medicine'] }
    expect(medicine(already)?.value).toBe(skill?.value)
    for (const inactive of [{ ...base, targetLevel: 2 }, { ...base, enabledSourceIds: ['phb-2014-index'] }]) {
      expect(medicine(inactive)?.sources.some(item => item.label === '专精' || item.label === '技能熟练')).toBe(false)
    }
  })

  it('兼职按游荡者实际3级解锁，医药专精仍按总等级熟练加值翻倍', () => {
    const mixed = { ...base, classId: fighter, subclassId: undefined, targetLevel: 9,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 6 }, { classId: rogue, level: 3, subclassId: butcher }], levelOrder: [] } }
    const pb = proficiencyBonus(mixed.targetLevel)
    expect(medicine(mixed)?.sources).toContainEqual(expect.objectContaining({ label: '专精', value: pb }))
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 7 }, { classId: rogue, level: 2, subclassId: butcher }] } }
    expect(medicine(earlier)?.sources.some(item => item.label === '专精')).toBe(false)
  })

  it('目标各自冷却的战地医师与特殊积蓄充能的精髓魔杖不误登记为普通满额池', () => {
    const surgeon = { ...base, targetLevel: 9 }
    expect(listSessionResources(surgeon, deriveCharacter(surgeon).modifiers).some(item => item.id === fieldSurgeon)).toBe(false)
    const wandDraft = { ...base, classId: wizard, subclassId: wand, targetLevel: 6 }
    expect(listSessionResources(wandDraft, deriveCharacter(wandDraft).modifiers).some(item => item.id === coreWand)).toBe(false)
  })
})
