import { deriveCharacter } from '@/rules/derive'
import { applyResourceChange, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { applySpellSlotChange, getHitDicePoolEntries, spendHitDiceDie } from '@/rules/session-state'
import { getClassLevel } from '@/rules/multiclass'
import { getEffectiveSpellSlots } from '@/rules/spellcasting'
import type { CharacterDraft } from '@/types/character'
import type { SessionState } from '@/types/session-state'

const minimumSlotLevels: Readonly<Record<string, number | undefined>> = {
  'tp-vss-druid-city-wall-warp': 3,
  'tp-vss-cleric-dragon-legendary-aspect': 2,
  'tp-cm-bard-whistle-ride-the-rails': 3,
  'tp-cm-bard-whistle-last-stop': 7,
  'tp-vss-wizard-magic-missile-shield-of-missiles': 3,
  'tp-vss-wizard-magic-missile-giga-missile': 6,
  'tp-sh-wizard-bone-brittle-bone-armor': 2,
  'tp-cm-ranger-grim-harbinger-sealed-fate': 4,
}

const resourceCosts: Readonly<Record<string, { id: string; amount: number; label: string } | undefined>> = {
  'tp-cm-sorcerer-crimson-sanguine-feast': { id: 'sorcerer-2024-class-font-of-magic', amount: 5, label: '消耗 5 点术法点' },
  'tp-cbt-monk-skybalance-seeker': { id: 'monk-2024-class-monks-focus', amount: 1, label: '消耗 1 点功力' },
  'tp-cbt-monk-skybalance-cosmic-restoration': { id: 'monk-2024-class-monks-focus', amount: 4, label: '消耗 4 点功力' },
  'tp-vss-monk-streetfighter-ko': { id: 'monk-2024-class-monks-focus', amount: 5, label: '消耗 5 点功力' },
  'tp-sh-rogue-radiant-blade-final-judgement:spell-2024-spirit-guardians': { id: 'tp-sh-rogue-radiant-blade-divine-blessings', amount: 3, label: '消耗 3 神圣点' },
  'subclass-2024-pugilist-vinegar-cuss': { id: 'pugilist-2024-class-moxie', amount: 3, label: '消耗 3 点锐气' },
  ...Object.fromEntries(['combing', 'enucleation', 'hamstringing', 'nerve-scraping', 'throat-chop', 'tympanic-rupture'].map(slug => [
    'tp-sh-ranger-torture-torturer-techniques-' + slug,
    { id: 'ranger-2024-class-favored-enemy', amount: 1, label: '消耗 1 次宿敌' },
  ])),
}

const pactSlotOnlyResourceIds = new Set([
  'tp-cbt-warlock-cat-court-summon-the-coutriers',
  'tp-cm-warlock-horned-king-crown-of-horns',
])
const exactSlotLevels: Readonly<Record<string, number | undefined>> = {
  'tp-vss-paladin-revelry-party-animal': 5,
  'tp-cbt-paladin-guardian-guardian-angel': 5,
}

export type PaidRecoveryOption =
  | { id: string; label: string; kind: 'spell-slot' | 'pact-slot'; level: number; costResourceId?: never }
  | { id: string; label: string; kind: 'resource'; level?: never; costResourceId: string }
  | { id: string; label: string; kind: 'hit-die'; die?: number; level?: never; costResourceId?: never }

export function getPaidRecoveryOptions(draft: CharacterDraft, state: SessionState, resourceId: string): PaidRecoveryOption[] {
  if (draft.ruleset !== '5e-2024' || state.draftId !== draft.id) return []
  const pactOnly = pactSlotOnlyResourceIds.has(resourceId)
  const exact = exactSlotLevels[resourceId]
  const minimum = pactOnly ? 1 : exact ?? minimumSlotLevels[resourceId]
  const cost = resourceCosts[resourceId]
  const bloodBoil = resourceId === 'tp-cm-sorcerer-crimson-blood-well'
    && getClassLevel(draft, 'class-2024-sorcerer') >= 14
  if (!minimum && !cost && !bloodBoil) return []
  const resources = listSessionResources(draft, deriveCharacter(draft).modifiers)
  const target = resources.find(resource => resource.id === resourceId)
  const used = getResourceUsed(state, resourceId)
  if (!target || !Number.isInteger(used) || used < 1 || used > target.max) return []

  if (bloodBoil) {
    const pool = state.hitDice
    if (!pool || !Number.isInteger(pool.total) || !Number.isInteger(pool.spent) || pool.spent < 0 || pool.spent >= pool.total) return []
    const groups = getHitDicePoolEntries(pool)
    if (!pool.byDie) return [{ id: 'hit-die', label: '消耗 1 枚生命骰', kind: 'hit-die' }]
    if (!groups.length || groups.some(group => !Number.isInteger(group.total) || !Number.isInteger(group.spent) || group.spent > group.total)
      || groups.reduce((total, group) => total + group.total, 0) !== pool.total
      || groups.reduce((spent, group) => spent + group.spent, 0) !== pool.spent) return []
    return groups.filter(group => group.spent < group.total)
      .map(group => ({ id: 'hit-die:' + group.die, label: '消耗 1 枚 d' + group.die + ' 生命骰', kind: 'hit-die', die: group.die }))
  }

  if (minimum) {
    const slots = getEffectiveSpellSlots(draft)
    return slots.filter(slot => {
      const spent = state.usedSpellSlots[slot.level] ?? 0
      // 同环普通与契约位目前共享计数键，无法可靠区分费用。
      return slot.level >= minimum && Number.isInteger(spent) && spent >= 0 && spent < slot.count
        && (exact === undefined || slot.level === exact)
        && (!pactOnly || slot.pact)
        && slots.filter(other => other.level === slot.level).length === 1
    }).map(slot => ({
      id: (slot.pact ? 'pact-slot:' : 'slot:') + slot.level,
      label: '消耗 ' + slot.level + ' 环' + (slot.pact ? '契约法术位' : '法术位'),
      kind: slot.pact ? 'pact-slot' : 'spell-slot',
      level: slot.level,
    }))
  }

  if (!cost) return []
  const pool = resources.find(resource => resource.id === cost.id)
  const spent = getResourceUsed(state, cost.id)
  if (!pool || !Number.isInteger(spent) || spent < 0 || spent + cost.amount > pool.max) return []
  return [{ id: 'resource:' + pool.id, label: cost.label, kind: 'resource', costResourceId: pool.id }]
}

export function applyPaidResourceRecovery(draft: CharacterDraft, state: SessionState, resourceId: string, optionId: string, now: string): SessionState | undefined {
  const option = getPaidRecoveryOptions(draft, state, resourceId).find(item => item.id === optionId)
  if (!option) return undefined
  const resources = listSessionResources(draft, deriveCharacter(draft).modifiers)
  const target = resources.find(resource => resource.id === resourceId)
  if (!target) return undefined
  let spent: SessionState
  if (option.kind === 'resource') {
    const pool = resources.find(resource => resource.id === option.costResourceId)
    const cost = resourceCosts[resourceId]
    if (!pool || !cost) return undefined
    const payment = applyResourceChange(state, pool.id, cost.amount, pool.max)
    if (payment.clamped) return undefined
    spent = payment.state
  } else if (option.kind === 'hit-die') {
    const pool = state.hitDice
    if (!pool) return undefined
    const next = option.die === undefined ? { ...pool, spent: pool.spent + 1 } : spendHitDiceDie(pool, option.die, 1)
    if (!next || next === pool) return undefined
    spent = { ...state, hitDice: next, lastHitDiceSnapshot: undefined }
  } else {
    const slot = getEffectiveSpellSlots(draft).find(item => item.level === option.level && Boolean(item.pact) === (option.kind === 'pact-slot'))
    if (!slot) return undefined
    spent = applySpellSlotChange(state, slot.level, 1, slot.count)
  }
  if (spent === state) return undefined
  const restored = applyResourceChange(spent, target.id, -1, target.max)
  if (restored.clamped) return undefined
  return { ...restored.state, lastRestSnapshot: undefined, updatedAt: now }
}
