import { describe, expect, it } from 'vitest'
import { deriveCharacter } from '@/rules/derive'
import { collectArmorTrainings } from '@/rules/feats'
import { PERSONA_OWNED_CHECKPOINT_ID, PERSONA_WORN_CHECKPOINT_ID } from '@/rules/persona-mask-selection'
import { getRulesRepository } from '@/rules/repositories'
import { deriveWeaponAttack } from '@/rules/weapon-attacks'
import type { CharacterDraft } from '@/types/character'
import { draft2024, selection } from '../fixtures/draft-2024'

const bard = 'class-2024-bard'
const wizard = 'class-2024-wizard'
const subclass = 'subclass-2024-tp-vss-bard-persona'
const gladiator = 'tp-vss-bard-persona-worn-gladiator'
const owned = ['gladiator', 'archmage', 'hierophant'].map(mask => `tp-vss-bard-persona-owned-${mask}`)
const choices = (ownedIds: readonly string[], wornIds: readonly string[]) => [selection(PERSONA_OWNED_CHECKPOINT_ID, ownedIds), selection(PERSONA_WORN_CHECKPOINT_ID, wornIds)]
const repository = getRulesRepository('5e-2024')
const base = draft2024({ classId: bard, subclassId: subclass, targetLevel: 3, enabledSourceIds: ['source-2024-tp-valdas-spire'],
  inventory: [{ id: 'shield', itemId: 'equipment-2024-shield', quantity: 1, equippedQuantity: 1, sourceKind: 'legacy' }],
  selections: choices(owned, [gladiator]) })

function weapon(draft: CharacterDraft, name: string) {
  const equipment = repository.getEquipment(`equipment-2024-${name}`)
  if (!equipment) throw new Error(`武器缺失：${name}`)
  return deriveWeaponAttack(draft, deriveCharacter(draft), equipment)
}

function expectTraining(draft: CharacterDraft, expected: boolean) {
  const derived = deriveCharacter(draft)
  expect(collectArmorTrainings(draft, repository).includes('shield')).toBe(expected)
  expect(derived.armorClass.value).toBe(10 + derived.modifiers.dex + (expected ? 2 : 0))
  for (const name of ['longsword', 'longbow']) {
    const attack = weapon(draft, name)
    expect(attack?.proficient).toBe(expected)
    if (!attack) throw new Error(`武器攻击缺失：${name}`)
    expect(attack.attackBonus).toBe(derived.modifiers[attack.ability] + (expected ? derived.proficiencyBonus.value : 0))
  }
  expect(weapon(draft, 'dagger')?.proficient).toBe(true)
}

describe('角斗士人格面具训练', () => {
  it('仅有效佩戴提供军用武器熟练与盾牌AC', () => {
    expectTraining(base, true)
    expectTraining({ ...base, selections: choices(owned, []) }, false)
    expectTraining({ ...base, selections: choices(owned, ['tp-vss-bard-persona-worn-archmage']) }, false)
  })
  it('未拥有、错误记录、关源或等级不足均撤销训练', () => {
    const invalid = [
      { ...base, selections: choices(['angel', 'archmage', 'hierophant'].map(mask => `tp-vss-bard-persona-owned-${mask}`), [gladiator]) },
      { ...base, selections: choices(owned, [gladiator, gladiator]) },
      { ...base, enabledSourceIds: [] }, { ...base, targetLevel: 2 },
    ]
    for (const draft of invalid) expectTraining(draft, false)
  })
  it('兼职中的假面学院仍只按有效佩戴授予训练', () => {
    const mixed = { ...base, classId: wizard, subclassId: undefined, targetLevel: 6,
      multiclass: { enabled: true, primaryClassId: wizard, classes: [{ classId: wizard, level: 3 }, { classId: bard, level: 3, subclassId: subclass }], levelOrder: [] } }
    expectTraining(mixed, true)
    expectTraining({ ...mixed, selections: choices(owned, []) }, false)
  })
})
