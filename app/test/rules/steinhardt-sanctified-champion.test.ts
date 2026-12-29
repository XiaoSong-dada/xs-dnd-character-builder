import { describe, expect, it } from 'vitest'

import { deriveCharacter } from '@/rules/derive'
import { collectArmorTrainings } from '@/rules/feats'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { getRulesRepository } from '@/rules/repositories'
import { deriveWeaponAttack } from '@/rules/weapon-attacks'
import { draft2024 } from '../fixtures/draft-2024'
import type { CharacterDraft } from '@/types/character'

const source = 'source-2024-tp-steinhardt'
const rogue = 'class-2024-rogue'
const subclass = 'subclass-2024-tp-sh-rogue-radiant-blade'
const featureId = 'tp-sh-rogue-radiant-blade-sanctified-champion'
const draft = draft2024({ classId: rogue, subclassId: subclass, targetLevel: 3, enabledSourceIds: ['source-2024-phb', source] })

function weaponAttack(current: CharacterDraft) {
  const weapon = getRulesRepository(current.ruleset).getEquipment('equipment-2024-greatsword')
  if (!weapon) throw new Error('缺少巨剑规则')
  return deriveWeaponAttack(current, deriveCharacter(current), weapon)
}

describe('光辉之刃崇圣天选固定受训', () => {
  it('游荡者3级获得中甲受训与军用武器熟练，关闭来源或降级即失效', () => {
    const repository = getRulesRepository('5e-2024')
    expect(collectArmorTrainings(draft, repository)).toContain('medium')
    expect(collectArmorTrainings(draft, repository)).not.toContain('shield')
    expect(weaponAttack(draft)?.proficient).toBe(true)
    for (const inactive of [{ ...draft, targetLevel: 2 }, { ...draft, enabledSourceIds: ['source-2024-phb'] }]) {
      expect(collectArmorTrainings(inactive, repository)).not.toContain('medium')
      expect(weaponAttack(inactive)?.proficient).toBe(false)
    }
  })

  it('兼职按游荡者实际等级获得中甲受训及军用武器攻击熟练，非法父职业不授予', () => {
    const wizard = 'class-2024-wizard'
    const mixed = { ...draft, classId: wizard, subclassId: undefined, targetLevel: 9,
      inventory: [{ id: 'scale', itemId: 'equipment-2024-scale-mail', quantity: 1, equippedQuantity: 1, sourceKind: 'adventure' as const }],
      multiclass: { enabled: true, primaryClassId: wizard, classes: [{ classId: wizard, level: 6 }, { classId: rogue, level: 3, subclassId: subclass }], levelOrder: [] } }
    const repository = getRulesRepository('5e-2024')
    expect(listCharacterFeatures(mixed).find(feature => feature.id === featureId)).toMatchObject({ armorTraining: ['medium'], weaponTraining: { categories: ['martial'] } })
    expect(collectArmorTrainings(mixed, repository)).toContain('medium')
    expect(deriveCharacter(mixed).armorClass.value).toBe(16)
    expect(weaponAttack(mixed)).toMatchObject({ proficient: true, attackBonus: 6 })
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: wizard, level: 7 }, { classId: rogue, level: 2, subclassId: subclass }] } }
    const invalidOwner = { ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: wizard, level: 6, subclassId: subclass }, { classId: rogue, level: 3 }] } }
    for (const inactive of [earlier, invalidOwner, { ...mixed, enabledSourceIds: ['source-2024-phb'] }]) {
      expect(listCharacterFeatures(inactive).find(feature => feature.id === featureId)).toBeUndefined()
      expect(collectArmorTrainings(inactive, repository)).not.toContain('medium')
      expect(weaponAttack(inactive)).toMatchObject({ proficient: false, attackBonus: 2 })
    }
  })
})
