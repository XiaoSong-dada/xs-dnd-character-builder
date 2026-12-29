import { describe, expect, it } from 'vitest'
import { buildStartingEquipmentState } from '@/rules/starting-equipment'
import { validateDraft } from '@/rules/validate'
import type { CharacterDraft } from '@/types/character'
import { draft2024 } from '../fixtures/draft-2024'

const cleric = 'class-2024-cleric'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cm-cleric-harvest'
const sourceId = 'tp-cm-cleric-harvest-community-almanac'
const itemId = 'equipment-2024-herbalism-kit'
const draft = draft2024({ classId: cleric, subclassId, targetLevel: 3, enabledSourceIds: ['source-2024-tp-crooked-moon'],
  startingEquipmentSelections: [{ groupId: 'cleric-2024-starting', optionId: 'cleric-2024-b', pickedItemIds: [] }] })
const fixed = (value: CharacterDraft) => buildStartingEquipmentState(value).inventory.filter(entry => entry.sourceKind === 'class' && entry.sourceId === sourceId)

describe('地方历法取得草药工具', () => {
  it('金币起始方案也仅取得一套，反复重建不叠加', () => {
    const first = buildStartingEquipmentState(draft)
    expect(first.currency.gp).toBe(110)
    expect(first.inventory).toContainEqual({ id: `class:${sourceId}:${itemId}`, sourceKind: 'class', sourceId, itemId, quantity: 1, equippedQuantity: 0 })
    expect(buildStartingEquipmentState({ ...draft, ...first })).toEqual(first)
  })
  it('关源、低于牧师3级、错误父职业或换子职仅移除固定来源工具', () => {
    const adventure = { id: 'adventure-kit', sourceKind: 'adventure' as const, itemId, quantity: 2, equippedQuantity: 0 }
    const generated = buildStartingEquipmentState({ ...draft, inventory: [adventure] })
    const stored = { ...draft, ...generated }
    for (const invalid of [{ ...stored, targetLevel: 2 }, { ...stored, enabledSourceIds: [] }, { ...stored, classId: fighter }, { ...stored, subclassId: undefined }]) {
      const rebuilt = buildStartingEquipmentState(invalid)
      expect(rebuilt.inventory.filter(entry => entry.itemId === itemId)).toEqual([adventure])
    }
  })
  it('兼职以牧师自身等级决定是否生成', () => {
    const mixed = { ...draft, classId: fighter, subclassId: undefined, targetLevel: 8,
      multiclass: { enabled: true, primaryClassId: fighter, classes: [{ classId: fighter, level: 5 }, { classId: cleric, level: 3, subclassId }], levelOrder: [] } }
    expect(fixed(mixed)).toHaveLength(1)
    expect(fixed({ ...mixed, multiclass: { ...mixed.multiclass, classes: [{ classId: fighter, level: 6 }, { classId: cleric, level: 2, subclassId }] } })).toEqual([])
  })
  it('装备一致性校验期待同一固定来源，重新确认后通过', () => {
    const withBackground = { ...draft, backgroundId: 'background-2024-acolyte', startingEquipmentSelections: [...draft.startingEquipmentSelections, { groupId: 'background-2024-acolyte-starting', optionId: 'background-2024-acolyte-b', pickedItemIds: [] }] }
    const rebuilt = buildStartingEquipmentState(withBackground)
    const saved = { ...withBackground, ...rebuilt }
    expect(validateDraft(saved).some(issue => issue.id === 'starting-equipment-out-of-sync')).toBe(false)
    // 保留相同重建输入，单独丢失固定工具应触发原库存一致性校验。
    expect(validateDraft({ ...saved, inventory: saved.inventory.filter(entry => entry.sourceId !== sourceId) }).some(issue => issue.id === 'starting-equipment-out-of-sync')).toBe(true)
  })
})
