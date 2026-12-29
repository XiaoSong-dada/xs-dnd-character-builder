<script setup lang="ts">
import { computed } from 'vue'

import ExpandableOptionCard from '@/components/ui/ExpandableOptionCard.vue'
import ListShell from '@/components/ui/ListShell.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiNotice from '@/components/ui/UiNotice.vue'
import { useRulesRepository } from '@/hooks/useRulesRepository'
import { getClassEntries } from '@/rules/multiclass'
import { getEquipmentWarnings } from '@/rules/equipment-state'
import { artificerInfusions2014, getArtificerInfusedItemLimit } from '@/rules/data/artificer-2014'
import {
  buildStartingEquipmentState,
  getAllowedPickItems,
  pugilistGamingItem,
  startingGoldAlternative,
  isStartingEquipmentComplete,
  updateEquippedQuantity,
} from '@/rules/starting-equipment'
import type {
  CharacterDraft,
  CurrencyWallet,
  InventoryEntry,
  StartingEquipmentSelection,
  InfusionAssignment,
} from '@/types/character'

const props = defineProps<{ draft: CharacterDraft }>()
const rulesRepository = useRulesRepository(() => props.draft.ruleset)
const equipmentWarnings = computed(() => getEquipmentWarnings(props.draft, rulesRepository.value))
const emit = defineEmits<{
  change: [
    selections: readonly StartingEquipmentSelection[],
    inventory: readonly InventoryEntry[],
    currency: CurrencyWallet,
  ]
  infusions: [assignments: readonly InfusionAssignment[]]
}>()

const classProfile = computed(() =>
  props.draft.classId ? rulesRepository.value.getClassStartingEquipment(props.draft.classId) : undefined)
/** 兼职标记（MC-E04）：用于提示起始装备只来自起始职业。 */
const hasMultipleClasses = computed(() => getClassEntries(props.draft).length > 1)
const backgroundProfile = computed(() =>
  props.draft.backgroundVariantId || props.draft.backgroundId
    ? rulesRepository.value.getBackgroundStartingEquipment(props.draft.backgroundVariantId ?? props.draft.backgroundId!)
    : undefined)
const goldAlternative = computed(() => startingGoldAlternative(classProfile.value, props.draft.startingEquipmentSelections))
const complete = computed(() => isStartingEquipmentComplete(props.draft))
const backgroundEntries = computed(() => props.draft.inventory.filter((entry) => entry.sourceKind === 'background'))
const knownInfusionIds = computed(() => props.draft.selections
  .filter((selection) => selection.checkpointId.startsWith('artificer-2014-infusions-') && !selection.invalidatedAt)
  .flatMap((selection) => selection.optionIds))
const knownInfusions = computed(() => artificerInfusions2014.filter((infusion) => knownInfusionIds.value.includes(infusion.id)))
const infusedItemLimit = computed(() => getArtificerInfusedItemLimit(props.draft.targetLevel))

function infusionAssignment(infusionId: string): InfusionAssignment | undefined {
  return props.draft.infusionAssignments.find((assignment) => assignment.infusionId === infusionId)
}

function legalInfusionEntries(infusionId: string): readonly InventoryEntry[] {
  const infusion = artificerInfusions2014.find((item) => item.id === infusionId)
  if (!infusion) return []
  return props.draft.inventory.filter((entry) => {
    const item = rulesRepository.value.getEquipment(entry.itemId)
    return Boolean(item && infusion.eligibleCategories.includes(item.category as never))
  })
}

function bindInfusion(infusionId: string, inventoryEntryId: string): void {
  const withoutCurrent = props.draft.infusionAssignments.filter((assignment) => assignment.infusionId !== infusionId)
  emit('infusions', inventoryEntryId ? [...withoutCurrent, { infusionId, inventoryEntryId }] : withoutCurrent)
}

function itemName(itemId: string): string {
  return rulesRepository.value.getEquipment(itemId)?.name ?? itemId
}

function selectionFor(groupId: string): StartingEquipmentSelection | undefined {
  return props.draft.startingEquipmentSelections.find((selection) => selection.groupId === groupId)
}

function emitSelections(selections: readonly StartingEquipmentSelection[]): void {
  const state = buildStartingEquipmentState({
    ...props.draft,
    startingEquipmentSelections: selections,
  })
  emit('change', selections, state.inventory, state.currency)
}

function selectOption(groupId: string, optionId: string): void {
  const gaming = optionId === 'pugilist-2024-a' ? pugilistGamingItem(props.draft) : undefined
  const next: StartingEquipmentSelection = { groupId, optionId, pickedItemIds: gaming ? [gaming] : [] }
  emitSelections([
    ...props.draft.startingEquipmentSelections.filter((selection) => selection.groupId !== groupId),
    next,
  ])
}

function changePickedItem(groupId: string, itemId: string, delta: 1 | -1): void {
  const group = classProfile.value?.groups.find((item) => item.id === groupId)
  const current = selectionFor(groupId)
  const selectedOption = group?.options.find((item) => item.id === current?.optionId)
  if (!current || !selectedOption?.pick) return

  const picked = [...current.pickedItemIds]
  if (delta === 1 && picked.length < selectedOption.pick.count) picked.push(itemId)
  if (delta === -1) {
    const index = picked.lastIndexOf(itemId)
    if (index >= 0) picked.splice(index, 1)
  }
  emitSelections(props.draft.startingEquipmentSelections.map((selection) =>
    selection.groupId === groupId ? { ...selection, pickedItemIds: picked } : selection))
}

function toggleEquipped(entry: InventoryEntry): void {
  const nextInventory = updateEquippedQuantity(
    props.draft.inventory,
    entry.id,
    entry.equippedQuantity > 0 ? 0 : 1,
  )
  emit('change', props.draft.startingEquipmentSelections, nextInventory, props.draft.currency)
}

function sourceLabel(entry: InventoryEntry): string {
  if (entry.sourceKind === 'class') return '职业'
  if (entry.sourceKind === 'background') return '背景'
  if (entry.sourceKind === 'adventure') return '冒险获得'
  return '旧草稿'
}
</script>

<template>
  <section class="equipment-step">
    <UiNotice v-for="issue in equipmentWarnings" :key="issue.id" tone="warning" title="装备提示">
      {{ issue.message }} {{ issue.resolution }}
    </UiNotice>
    <UiNotice
      v-if="draft.equipmentNeedsReview"
      tone="warning"
      title="旧装备需要重新确认"
    >
      原有物品已作为迁移记录保留。完成下面的职业装备分支后即可继续。
    </UiNotice>

    <section class="equipment-step__section">
      <header>
        <div>
          <p>职业起始装备</p>
          <h2>{{ rulesRepository.getClass(draft.classId ?? '')?.name ?? '尚未选择职业' }}</h2>
        </div>
        <UiBadge :tone="complete ? 'success' : 'warning'">
          {{ complete ? '已完成' : `${draft.startingEquipmentSelections.length}/${(classProfile?.groups.length ?? 0) + (backgroundProfile?.groups?.length ?? 0)}` }}
        </UiBadge>
      </header>
      <!-- 兼职（MC-E04）：起始装备只来自起始职业，兼职不会带来新职业的起始装备 -->
      <p v-if="hasMultipleClasses" class="equipment-step__note">
        本角色的起始装备来自起始职业「{{ rulesRepository.getClass(draft.classId ?? '')?.name ?? '' }}」。兼职不会获得其他职业的起始装备（规则：只能获得首次选择职业时的起始装备）。
      </p>

      <div v-if="!goldAlternative && classProfile?.fixedGrants.length" class="equipment-step__fixed">
        <strong>必得物品</strong>
        <p>
          <span v-for="grant in classProfile.fixedGrants" :key="grant.itemId">
            {{ itemName(grant.itemId) }}<template v-if="grant.quantity > 1"> ×{{ grant.quantity }}</template>
          </span>
        </p>
      </div>

      <article v-for="(group, groupIndex) in (goldAlternative ? classProfile?.groups.slice(0, 1) : classProfile?.groups) ?? []" :key="group.id" class="equipment-step__group">
        <h3><span>{{ groupIndex + 1 }}</span>{{ group.title }}</h3>
        <ListShell>
          <ExpandableOptionCard
            v-for="option in group.options"
            :key="option.id"
            :title="option.label"
            :description="option.pick ? `还需选择 ${option.pick.count} 件具体物品` : ''"
            expanded-label="装备详情"
            :state="selectionFor(group.id)?.optionId === option.id ? 'selected' : 'default'"
            @select="selectOption(group.id, option.id)"
          >
            <template #expanded>
              <ul v-if="option.grants.length" class="equipment-step__grant-list">
                <li v-for="grant in option.grants" :key="grant.itemId">
                  {{ itemName(grant.itemId) }}<template v-if="grant.quantity > 1"> ×{{ grant.quantity }}</template>
                </li>
              </ul>
            </template>
          </ExpandableOptionCard>
        </ListShell>

        <p v-if="selectionFor(group.id)?.optionId === 'pugilist-2024-a'">
          {{ !pugilistGamingItem(draft) ? '请先在职业成长中选择赌具熟练。' : selectionFor(group.id)?.pickedItemIds[0] !== pugilistGamingItem(draft) ? '赌具熟练已变更，请重新选择装备方案 A。' : '配发已熟练的赌具。' }}
        </p>
        <div
          v-else-if="group.options.find((option) => option.id === selectionFor(group.id)?.optionId)?.pick"
          class="equipment-step__picker"
        >
          <ListShell
            :count="`${selectionFor(group.id)?.pickedItemIds.length ?? 0}/${group.options.find((option) => option.id === selectionFor(group.id)?.optionId)?.pick?.count ?? 0}`"
            count-label="已选 "
          >
            <ExpandableOptionCard
              v-for="item in getAllowedPickItems(group.options.find((option) => option.id === selectionFor(group.id)?.optionId)!.pick!, rulesRepository)"
              :key="item.id"
              :title="item.name"
              :description="item.damageDice ? `${item.damageDice} ${item.damageType}伤害` : ''"
              expanded-label="装备详情"
            >
            <template #suffix>
              <div class="equipment-step__qty">
                <button
                  type="button"
                  :aria-label="`减少 ${item.name}`"
                  :disabled="!selectionFor(group.id)?.pickedItemIds.includes(item.id)"
                  @click="changePickedItem(group.id, item.id, -1)"
                >
                  −
                </button>
                <strong>{{ selectionFor(group.id)?.pickedItemIds.filter((id) => id === item.id).length ?? 0 }}</strong>
                <button
                  type="button"
                  :aria-label="`增加 ${item.name}`"
                  :disabled="(selectionFor(group.id)?.pickedItemIds.length ?? 0) >= (group.options.find((option) => option.id === selectionFor(group.id)?.optionId)?.pick?.count ?? 0)"
                  @click="changePickedItem(group.id, item.id, 1)"
                >
                  ＋
                </button>
              </div>
            </template>
            <template #expanded>{{ item.description }}</template>
          </ExpandableOptionCard>
          </ListShell>
        </div>
      </article>
    </section>

    <section v-if="draft.classId === 'class-2014-artificer' && knownInfusions.length" class="equipment-step__section">
      <header>
        <div>
          <p>奇械师灌注</p>
          <h2>将已知灌注绑定至物品</h2>
        </div>
        <UiBadge :tone="draft.infusionAssignments.length <= infusedItemLimit ? 'success' : 'warning'">
          {{ draft.infusionAssignments.length }}/{{ infusedItemLimit }} 生效
        </UiBadge>
      </header>
      <p class="equipment-step__help">同一物品只能承载一项灌注；降级、删除物品或关闭来源会保留绑定记录，但暂停应用。</p>
      <ul class="equipment-step__infusions">
        <li v-for="infusion in knownInfusions" :key="infusion.id">
          <div><strong>{{ infusion.name }}</strong><small>{{ infusion.description }}</small></div>
          <select
            :value="infusionAssignment(infusion.id)?.inventoryEntryId ?? ''"
            :aria-label="`为${infusion.name}选择物品`"
            @change="bindInfusion(infusion.id, ($event.target as HTMLSelectElement).value)"
          >
            <option value="">不生效</option>
            <option v-for="entry in legalInfusionEntries(infusion.id)" :key="entry.id" :value="entry.id">
              {{ itemName(entry.itemId) }}
            </option>
          </select>
        </li>
      </ul>
    </section>

    <section class="equipment-step__section">
      <header>
        <div>
          <p>{{ backgroundProfile?.groups?.length ? '背景起始装备' : '背景固定装备' }}</p>
          <h2>{{ rulesRepository.getBackground(draft.backgroundId ?? '')?.name ?? '尚未选择背景' }}</h2>
        </div>
        <UiBadge v-if="backgroundProfile" :tone="complete ? 'success' : 'warning'">{{ backgroundProfile.groups?.length ? draft.ruleset === '5e-2024' ? '二选一' : '选择装备' : '自动加入' }}</UiBadge>
      </header>
      <article v-for="group in backgroundProfile?.groups ?? []" :key="group.id" class="equipment-step__group">
        <h3>{{ group.title }}</h3>
        <ListShell>
          <ExpandableOptionCard
            v-for="option in group.options"
            :key="option.id"
            :title="option.label"
            :description="option.currency?.gp ? `获得 ${option.currency.gp} GP，不再领取本背景装备` : '领取本背景装备包'"
            expanded-label="方案详情"
            :state="selectionFor(group.id)?.optionId === option.id ? 'selected' : 'default'"
            @select="selectOption(group.id, option.id)"
          >
            <template #expanded>
              <ul v-if="option.grants.length" class="equipment-step__grant-list">
                <li v-for="grant in option.grants" :key="grant.itemId">{{ itemName(grant.itemId) }}<template v-if="grant.quantity > 1"> ×{{ grant.quantity }}</template></li>
              </ul>
            </template>
          </ExpandableOptionCard>
        </ListShell>
      </article>
      <p v-if="!backgroundEntries.length" class="equipment-step__empty">选择背景后会自动加入对应物品。</p>
      <ul v-else class="equipment-step__compact-list">
        <li v-for="entry in backgroundEntries" :key="entry.id">
          <span>{{ itemName(entry.itemId) }}</span>
          <strong>×{{ entry.quantity }}</strong>
        </li>
      </ul>
      <p v-if="backgroundProfile" class="equipment-step__coins">起始金币 <strong>{{ draft.currency.gp }} GP<template v-if="draft.currency.sp"> · {{ draft.currency.sp }} SP</template></strong></p>
    </section>

    <section class="equipment-step__section">
      <header>
        <div>
          <p>最终物品栏</p>
          <h2>拥有与已装备</h2>
        </div>
        <UiBadge>{{ draft.inventory.length }} 类</UiBadge>
      </header>
      <p class="equipment-step__help">只有已装备的护甲与盾牌会影响角色数值；系统已给出推荐穿戴，可随时调整。</p>
      <ul class="equipment-step__inventory">
        <li v-for="entry in draft.inventory" :key="entry.id">
          <div>
            <strong>{{ itemName(entry.itemId) }} <small>×{{ entry.quantity }}</small></strong>
            <UiBadge :tone="entry.sourceKind === 'legacy' ? 'warning' : 'neutral'">{{ sourceLabel(entry) }}</UiBadge>
          </div>
          <button
            v-if="rulesRepository.getEquipment(entry.itemId)?.equippable"
            type="button"
            :class="{ 'equipment-step__equip--active': entry.equippedQuantity > 0 }"
            :aria-pressed="entry.equippedQuantity > 0"
            :aria-label="`${entry.equippedQuantity > 0 ? '卸下' : '装备'}${rulesRepository.getEquipment(entry.itemId)?.name ?? entry.itemId}`"
            @click="toggleEquipped(entry)"
          >
            {{ entry.equippedQuantity > 0 ? '卸下' : '装备' }}
          </button>
        </li>
      </ul>
    </section>
  </section>
</template>

<style scoped lang="scss">
.equipment-step {
  display: grid;
  gap: 1rem;

  &__note {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.75rem;
    line-height: 1.6;
  }

  &__section {
    display: grid;
    gap: 0.85rem;
    padding: 0.9rem;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    background: var(--color-surface);

    > header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 0.75rem;

      p {
        margin: 0 0 0.15rem;
        color: var(--color-primary);
        font-size: 0.7rem;
        font-weight: 700;
      }

      h2 {
        margin: 0;
        font-size: 1rem;
      }
    }
  }

  &__fixed {
    padding: 0.75rem;
    border-radius: var(--radius-md);
    background: var(--color-primary-soft);

    strong {
      font-size: 0.78rem;
    }

    p {
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem;
      margin: 0.45rem 0 0;

      span {
        padding: 0.25rem 0.45rem;
        border: 1px solid var(--color-border);
        border-radius: 999px;
        background: var(--color-surface);
        font-size: 0.72rem;
      }
    }
  }

  &__group {
    display: grid;
    gap: 0.6rem;
    padding-top: 0.8rem;
    border-top: 1px solid var(--color-border);

    h3 {
      display: flex;
      align-items: center;
      gap: 0.45rem;
      margin: 0;
      font-size: 0.86rem;

      span {
        display: grid;
        width: 1.5rem;
        height: 1.5rem;
        place-items: center;
        border-radius: 50%;
        color: var(--color-surface);
        background: var(--color-primary);
        font-size: 0.7rem;
      }
    }
  }

  &__picker {
    display: grid;
    gap: 0.4rem;
    padding: 0.65rem;
    border: 1px dashed var(--color-border);
    border-radius: var(--radius-md);
    background: var(--color-background);
  }

  &__grant-list {
    margin: 0;
    padding-left: 1rem;
    color: var(--color-text-muted);
    font-size: 0.78rem;
    line-height: 1.7;
  }

  &__qty {
    display: grid;
    grid-template-columns: 2.25rem 1.75rem 2.25rem;
    align-items: center;
    text-align: center;

    button {
      min-height: 2.25rem;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-sm);
      color: var(--color-primary);
      background: var(--color-surface);
      font-size: 1rem;
      font-weight: 700;

      &:disabled {
        color: var(--color-text-muted);
        opacity: 0.45;
      }
    }

    strong { font-size: 0.85rem; }
  }

  &__empty,
  &__help {
    margin: 0;
    color: var(--color-text-muted);
    font-size: 0.76rem;
    line-height: 1.55;
  }

  &__compact-list,
  &__inventory {
    display: grid;
    gap: 0.45rem;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      min-height: 2.75rem;
      align-items: center;
      justify-content: space-between;
      gap: 0.6rem;
      padding: 0.45rem 0;
      border-bottom: 1px solid var(--color-border);
      font-size: 0.8rem;

      &:last-child {
        border-bottom: 0;
      }
    }
  }

  &__infusions {
    display: grid;
    gap: 0.6rem;
    margin: 0;
    padding: 0;
    list-style: none;

    li { display: grid; gap: 0.45rem; padding: 0.65rem; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
    div { display: grid; gap: 0.2rem; }
    strong { font-size: 0.8rem; }
    small { color: var(--color-text-muted); line-height: 1.45; }
    select { min-height: 2.75rem; padding: 0.45rem; border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: var(--color-surface); }
  }

  &__coins {
    display: flex;
    justify-content: space-between;
    margin: 0;
    padding-top: 0.65rem;
    border-top: 1px solid var(--color-border);
    font-size: 0.8rem;
  }

  &__inventory {
    li {
      > div {
        display: flex;
        min-width: 0;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.35rem;

        strong {
          min-width: 0;
          font-size: 0.8rem;

          small {
            color: var(--color-text-muted);
          }
        }
      }

      > button {
        min-width: 5.25rem;
        min-height: 2.75rem;
        flex: none;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        color: var(--color-primary);
        background: var(--color-surface);
        font-weight: 700;
      }
    }
  }

  &__equip--active {
    border-color: var(--color-success) !important;
    color: var(--color-success) !important;
    background: var(--color-success-soft) !important;
  }
}
</style>
