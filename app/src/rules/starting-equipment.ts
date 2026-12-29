import { rulesRepository } from '@/rules/repository'
import { addCurrency } from '@/rules/currency'
import { getRulesRepository } from '@/rules/repositories'
import { listCharacterFeatures } from '@/rules/multiclass-features'
import { isSourceEnabled } from '@/rules/source-books'
import type {
  CharacterDraft,
  CurrencyWallet,
  InventoryEntry,
  InventorySourceKind,
  StartingEquipmentSelection,
} from '@/types/character'
import type { EquipmentGrant, EquipmentPickRule, StartingEquipmentOption } from '@/types/rules'
import type { RulesRepository } from '@/types/rules'

export const EMPTY_CURRENCY: CurrencyWallet = { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }

export function getAllowedPickItems(pick: EquipmentPickRule, repository: RulesRepository = rulesRepository) {
  return repository.equipment.filter((item) => {
    if (pick.allowedItemIds?.includes(item.id)) return true
    return Boolean(item.weaponKind && pick.allowedWeaponKinds?.includes(item.weaponKind))
  })
}

function groupComplete(groups: readonly import('@/types/rules').StartingEquipmentGroup[], selections: readonly StartingEquipmentSelection[], repository: RulesRepository): boolean {
  return groups.every((group) => {
    const selection = selections.find((item) => item.groupId === group.id)
    const selectedOption = group.options.find((item) => item.id === selection?.optionId)
    if (!selection || !selectedOption) return false
    if (!selectedOption.pick) return selection.pickedItemIds.length === 0
    if (selection.pickedItemIds.length !== selectedOption.pick.count) return false
    const allowedIds = new Set(getAllowedPickItems(selectedOption.pick, repository).map((item) => item.id))
    return selection.pickedItemIds.every((itemId) => allowedIds.has(itemId))
  })
}

export function startingGoldAlternative(profile: import('@/types/rules').ClassStartingEquipmentRule | undefined, selections: readonly StartingEquipmentSelection[]) {
  if (!profile || !['class-2014-illrigger', 'class-2014-blood-hunter'].includes(profile.classId)) return undefined
  const first = profile.groups[0]
  const picked = selections.find(s => s.groupId === first?.id)
  return first?.options.find(o => o.id === picked?.optionId && o.currency?.gp && !picked.pickedItemIds.length)
}

export function pugilistGamingItem(draft: Partial<Pick<CharacterDraft, 'selections'>>): string | undefined {
  const selected = draft.selections?.find(s => s.checkpointId === 'class-2024-pugilist-gaming-1' && !s.invalidatedAt)
  const index = selected?.optionIds.length === 1 ? /^class-2024-pugilist-game-([0-3])$/.exec(selected.optionIds[0] ?? '')?.[1] : undefined
  return index === undefined ? undefined : ['equipment-2024-dice', 'equipment-2024-dragonchess', 'equipment-2024-playing-cards', 'equipment-2024-three-dragon-ante'][Number(index)]
}

export function isStartingEquipmentComplete(draft: Pick<CharacterDraft, 'classId' | 'startingEquipmentSelections'> & Partial<Pick<CharacterDraft, 'ruleset' | 'backgroundId' | 'backgroundVariantId' | 'selections'>>, repository: RulesRepository = draft.ruleset ? getRulesRepository(draft.ruleset) : rulesRepository): boolean {
  const profile = draft.classId ? repository.getClassStartingEquipment(draft.classId) : undefined
  if (!profile) return false
  if (draft.classId === 'class-2024-pugilist') {
    const equipment = draft.startingEquipmentSelections.find(s => s.groupId === 'pugilist-2024-starting')
    if (equipment?.optionId === 'pugilist-2024-a' && equipment.pickedItemIds[0] !== pugilistGamingItem(draft)) return false
  }
  const backgroundId = draft.backgroundVariantId ?? draft.backgroundId
  const background = backgroundId ? repository.getBackgroundStartingEquipment(backgroundId) : undefined
  return (Boolean(startingGoldAlternative(profile, draft.startingEquipmentSelections)) || groupComplete(profile.groups, draft.startingEquipmentSelections, repository))
    && (!background?.groups || groupComplete(background.groups, draft.startingEquipmentSelections, repository))
}

function expandGrant(grant: EquipmentGrant, repository: RulesRepository): readonly EquipmentGrant[] {
  const item = repository.getEquipment(grant.itemId)
  if (!item?.contents) return [grant]
  return item.contents.flatMap((content) => expandGrant({
    itemId: content.itemId,
    quantity: content.quantity * grant.quantity,
  }, repository))
}

function optionGrants(option: StartingEquipmentOption, selection: StartingEquipmentSelection, repository: RulesRepository): readonly EquipmentGrant[] {
  return [
    ...option.grants.flatMap((grant) => expandGrant(grant, repository)),
    ...selection.pickedItemIds.map((itemId) => ({ itemId, quantity: 1 })),
  ]
}

function buildEntries(
  sourceKind: Exclude<InventorySourceKind, 'legacy'>,
  sourceId: string,
  grants: readonly EquipmentGrant[],
  previous: readonly InventoryEntry[], repository: RulesRepository,
): InventoryEntry[] {
  const quantities = new Map<string, number>()
  for (const grant of grants.flatMap((item) => expandGrant(item, repository))) {
    quantities.set(grant.itemId, (quantities.get(grant.itemId) ?? 0) + grant.quantity)
  }
  return [...quantities].map(([itemId, quantity]) => {
    const oldEntry = previous.find((entry) => entry.sourceKind === sourceKind && entry.sourceId === sourceId && entry.itemId === itemId)
    return {
      id: `${sourceKind}:${sourceId}:${itemId}`,
      itemId,
      quantity,
      sourceKind,
      sourceId,
      equippedQuantity: Math.min(quantity, oldEntry?.equippedQuantity ?? 0),
    }
  })
}

function applyRecommendedEquipment(entries: readonly InventoryEntry[], repository: RulesRepository, previous: readonly InventoryEntry[]): readonly InventoryEntry[] {
  const equippedIds = new Set(entries.filter((entry) => entry.equippedQuantity > 0).map((entry) => entry.itemId))
  const hasArmor = [...equippedIds].some((id) => repository.getEquipment(id)?.category === 'armor')
  const hasWeapon = [...equippedIds].some((id) => repository.getEquipment(id)?.category === 'weapon')
  let equippedArmor = hasArmor
  let equippedWeapon = hasWeapon

  return entries.map((entry) => {
    const item = repository.getEquipment(entry.itemId)
    const existed = previous.some((old) => old.id === entry.id
      || (old.sourceKind === entry.sourceKind && old.sourceId === entry.sourceId && old.itemId === entry.itemId))
    if (!item?.equippable || entry.equippedQuantity > 0 || existed) return entry
    if (item.category === 'armor' && !equippedArmor) {
      equippedArmor = true
      return { ...entry, equippedQuantity: 1 }
    }
    if (item.category === 'weapon' && !equippedWeapon) {
      equippedWeapon = true
      return { ...entry, equippedQuantity: 1 }
    }
    return entry
  })
}

export function buildStartingEquipmentState(
  draft: Pick<CharacterDraft, 'classId' | 'backgroundId' | 'backgroundVariantId' | 'startingEquipmentSelections' | 'inventory'> & Partial<Pick<CharacterDraft, 'ruleset' | 'selections' | 'subclassId' | 'multiclass' | 'enabledSourceIds' | 'targetLevel'>>,
  autoEquip = true, repository: RulesRepository = draft.ruleset ? getRulesRepository(draft.ruleset) : rulesRepository,
): { inventory: readonly InventoryEntry[]; currency: CurrencyWallet } {
  const classProfile = draft.classId ? repository.getClassStartingEquipment(draft.classId) : undefined
  const goldAlternative = startingGoldAlternative(classProfile, draft.startingEquipmentSelections)
  const classGrants: EquipmentGrant[] = goldAlternative ? [] : [...(classProfile?.fixedGrants ?? [])]
  let currency = EMPTY_CURRENCY

  if (goldAlternative) currency = addCurrency(currency, goldAlternative.currency ?? {})
  for (const group of goldAlternative ? [] : classProfile?.groups ?? []) {
    const selection = draft.startingEquipmentSelections.find((item) => item.groupId === group.id)
    const selectedOption = group.options.find((item) => item.id === selection?.optionId)
    if (selection && selectedOption) {
      const gaming = selectedOption.id === 'pugilist-2024-a' ? pugilistGamingItem(draft) : undefined
      const active = selectedOption.id === 'pugilist-2024-a' ? { ...selection, pickedItemIds: gaming ? [gaming] : [] } : selection
      classGrants.push(...optionGrants(selectedOption, active, repository))
      currency = addCurrency(currency, selectedOption.currency ?? {})
    }
  }

  const backgroundSourceId = draft.backgroundVariantId ?? draft.backgroundId
  const backgroundProfile = backgroundSourceId
    ? repository.getBackgroundStartingEquipment(backgroundSourceId)
    : undefined
  const backgroundGrants: EquipmentGrant[] = [...(backgroundProfile?.grants ?? [])]
  if (backgroundProfile?.gp) currency = addCurrency(currency, { gp: backgroundProfile.gp })
  if (backgroundProfile?.sp) currency = addCurrency(currency, { sp: backgroundProfile.sp })
  for (const group of backgroundProfile?.groups ?? []) {
    const selection = draft.startingEquipmentSelections.find((item) => item.groupId === group.id)
    const selectedOption = group.options.find((item) => item.id === selection?.optionId)
    if (selection && selectedOption) {
      backgroundGrants.push(...optionGrants(selectedOption, selection, repository))
      currency = addCurrency(currency, selectedOption.currency ?? {})
    }
  }
  const communityAlmanac = repository.ruleset === '5e-2024' && draft.ruleset === '5e-2024'
    ? listCharacterFeatures({ ...draft, ruleset: draft.ruleset, enabledSourceIds: draft.enabledSourceIds ?? [] }, repository)
      .find(feature => feature.id === 'tp-cm-cleric-harvest-community-almanac'
        && isSourceEnabled(feature.sourceIds, draft.enabledSourceIds ?? [], repository))
    : undefined
  const generated = [
    ...(draft.classId ? buildEntries('class', draft.classId, classGrants, draft.inventory, repository) : []),
    ...(communityAlmanac ? buildEntries('class', communityAlmanac.id, [{ itemId: 'equipment-2024-herbalism-kit', quantity: 1 }], draft.inventory, repository) : []),
    ...(backgroundSourceId && backgroundProfile
      ? buildEntries('background', backgroundSourceId, backgroundGrants, draft.inventory, repository)
      : []),
    ...draft.inventory.filter((entry) => entry.sourceKind === 'legacy'),
    // 冒险获得物品由角色卡添加，重新编辑换职业/背景时保留（不静默删除）。
    ...draft.inventory.filter((entry) => entry.sourceKind === 'adventure'),
  ]

  return {
    inventory: autoEquip ? applyRecommendedEquipment(generated, repository, draft.inventory) : generated,
    currency,
  }
}

export function updateEquippedQuantity(
  inventory: readonly InventoryEntry[],
  entryId: string,
  equippedQuantity: number,
): readonly InventoryEntry[] {
  return inventory.map((entry) => entry.id === entryId
    ? { ...entry, equippedQuantity: Math.max(0, Math.min(entry.quantity, equippedQuantity)) }
    : entry)
}

export function toggleInventoryEquipment(
  inventory: readonly InventoryEntry[],
  entryId: string,
  repository: RulesRepository,
): readonly InventoryEntry[] {
  const entry = inventory.find((item) => item.id === entryId)
  if (!entry || entry.quantity < 1 || !repository.getEquipment(entry.itemId)?.equippable) return inventory
  return updateEquippedQuantity(inventory, entryId, entry.equippedQuantity > 0 ? 0 : 1)
}

/** 添加冒险物品的入参。 */
export interface AdventureItemInput {
  readonly itemId: string
  /** 添加数量（≥1）。 */
  readonly quantity: number
  /** 是否直接装备（非可装备物品由调用方保证 equip=false）。 */
  readonly equip: boolean
}

/**
 * 向物品栏添加冒险获得物品：同 itemId 的 adventure 条目已存在时合并数量，
 * 否则新建 adventure 条目（不合并进职业/背景起始装备条目，避免污染其数量）；
 * 恒满足 equippedQuantity ≤ quantity。
 */
export function addAdventureItem(
  inventory: readonly InventoryEntry[],
  draftId: string,
  input: AdventureItemInput,
): readonly InventoryEntry[] {
  const { itemId, quantity, equip } = input
  if (quantity < 1) return inventory
  const existing = inventory.find((entry) => entry.itemId === itemId && entry.sourceKind === 'adventure')
  if (!existing) {
    return [
      ...inventory,
      {
        id: `adventure:${draftId}:${itemId}:${Date.now()}`,
        itemId,
        quantity,
        sourceKind: 'adventure',
        sourceId: 'adventure',
        equippedQuantity: equip ? quantity : 0,
      },
    ]
  }
  return inventory.map((entry) => {
    if (entry.id !== existing.id) return entry
    const nextQuantity = entry.quantity + quantity
    const nextEquipped = equip ? Math.min(nextQuantity, entry.equippedQuantity + quantity) : entry.equippedQuantity
    return { ...entry, quantity: nextQuantity, equippedQuantity: nextEquipped }
  })
}

/**
 * 移除指定的冒险获得物品条目（按 entry.id 精确匹配）；非 adventure 条目不可删除，原样返回。
 */
export function removeAdventureItem(
  inventory: readonly InventoryEntry[],
  entryId: string,
): readonly InventoryEntry[] {
  const target = inventory.find((entry) => entry.id === entryId)
  if (!target || target.sourceKind !== 'adventure') return inventory
  return inventory.filter((entry) => entry.id !== entryId)
}

/**
 * 将冒险获得物品数量减少 count（≥ 1）；装备数量同步收缩，恒满足 equippedQuantity ≤ quantity；
 * 数量减至 0 或以下时移除整条；非 adventure 条目原样返回。
 */
export function decreaseAdventureItem(
  inventory: readonly InventoryEntry[],
  entryId: string,
  count: number,
): readonly InventoryEntry[] {
  if (count < 1) return inventory
  const target = inventory.find((entry) => entry.id === entryId)
  if (!target || target.sourceKind !== 'adventure') return inventory
  const nextQuantity = target.quantity - count
  if (nextQuantity <= 0) return inventory.filter((entry) => entry.id !== entryId)
  return inventory.map((entry) =>
    entry.id === entryId
      ? { ...entry, quantity: nextQuantity, equippedQuantity: Math.min(entry.equippedQuantity, nextQuantity) }
      : entry,
  )
}

/**
 * 向冒险获得物品条目追加 count（≥ 1），等价于添加弹窗的同条目合并逻辑；
 * 仅增加物品栏数量，不改变装备数量（如需装备可另行装备/卸下）；非 adventure 条目原样返回。
 */
export function increaseAdventureItem(
  inventory: readonly InventoryEntry[],
  entryId: string,
  count: number,
): readonly InventoryEntry[] {
  if (count < 1) return inventory
  const target = inventory.find((entry) => entry.id === entryId)
  if (!target || target.sourceKind !== 'adventure') return inventory
  return inventory.map((entry) =>
    entry.id === entryId ? { ...entry, quantity: entry.quantity + count } : entry,
  )
}
