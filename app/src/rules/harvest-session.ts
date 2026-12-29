import { deriveCharacter } from '@/rules/derive'
import { applyHarvestPhase, getHarvestPhaseId, getHarvestPhaseOptions, restoreHarvestPhase } from '@/rules/harvest-phase'
import { applyResourceChange, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { applySpellSlotChange, restoreLastRest } from '@/rules/session-state'
import { getEffectiveSpellSlots } from '@/rules/spellcasting'
import { getClassLevel } from '@/rules/multiclass'
import type { CharacterDraft } from '@/types/character'
import type { SessionState } from '@/types/session-state'

export interface HarvestSessionChange {
  readonly selections: CharacterDraft['selections']
  readonly state: SessionState
}

/** 只在已有本次休息快照时附加阶段修改；调用方先结算休息与资源恢复。 */
export function changeHarvestForRest(draft: CharacterDraft, restedSession: SessionState, chosenPhase: string, now: string): HarvestSessionChange | undefined {
  if (restedSession.draftId !== draft.id || !restedSession.lastRestSnapshot
    || !getHarvestPhaseOptions(draft).some(option => option.id === chosenPhase)) return undefined
  const before = getHarvestPhaseId(draft)
  const next = applyHarvestPhase(draft, chosenPhase, now)
  if (next === draft) return { selections: draft.selections, state: restedSession }
  return {
    selections: next.selections,
    state: {
      ...restedSession,
      lastRestSnapshot: {
        ...restedSession.lastRestSnapshot,
        harvestPhaseChange: { ...(before === undefined ? {} : { before }), after: chosenPhase },
      },
    },
  }
}

/** 消耗现有引导神力资源（含同名兼职合并池），并任选合法丰收阶段。 */
export function useBountifulHarvest(draft: CharacterDraft, state: SessionState, phase: string, now: string): HarvestSessionChange | undefined {
  if (state.draftId !== draft.id || !getHarvestPhaseOptions(draft).some(option => option.id === phase)) return undefined
  const resources = listSessionResources(draft, deriveCharacter(draft).modifiers)
  const channel = resources.find(resource => resource.id === 'cleric-2024-class-channel-divinity'
    || resource.id === 'paladin-2024-class-channel-divinity' && resource.sharedSources?.includes('牧师'))
  if (!channel || getResourceUsed(state, channel.id) >= channel.max) return undefined
  const spent = applyResourceChange(state, channel.id, 1, channel.max)
  if (spent.clamped) return undefined
  const next = applyHarvestPhase(draft, phase, now)
  // 撤回休息会恢复整个资源计数快照，因此新的引导神力消费使旧休息快照失效。
  return {
    selections: next.selections,
    state: { ...spent.state, lastRestSnapshot: undefined, updatedAt: now },
  }
}

export function undoHarvestRest(draft: CharacterDraft, state: SessionState, now: string): HarvestSessionChange {
  if (state.draftId !== draft.id) return { selections: draft.selections, state }
  const phase = state.lastRestSnapshot?.harvestPhaseChange
  const next = phase ? restoreHarvestPhase(draft, phase.after, phase.before, now) : draft
  return { selections: next.selections, state: restoreLastRest(state) }
}

/** 以七环以上普通法术位恢复一次已用的永恒之轮。 */
export function restoreEternalWheel(draft: CharacterDraft, state: SessionState, slotLevel: number, now: string): HarvestSessionChange | undefined {
  if (state.draftId !== draft.id || ![7, 8, 9].includes(slotLevel)
    || getClassLevel(draft, 'class-2024-cleric') < 17 || getHarvestPhaseOptions(draft).length === 0) return undefined
  const wheel = listSessionResources(draft, deriveCharacter(draft).modifiers)
    .find(resource => resource.id === 'tp-cm-cleric-harvest-eternal-wheel')
  const slot = getEffectiveSpellSlots(draft).find(item => item.level === slotLevel && !item.pact)
  if (!wheel || getResourceUsed(state, wheel.id) !== 1 || !slot || (state.usedSpellSlots[slotLevel] ?? 0) >= slot.count) return undefined
  const spent = applySpellSlotChange(state, slotLevel, 1, slot.count)
  const restored = applyResourceChange(spent, wheel.id, -1, wheel.max)
  if (restored.clamped) return undefined
  return {
    selections: draft.selections,
    state: { ...restored.state, lastRestSnapshot: undefined, updatedAt: now },
  }
}
