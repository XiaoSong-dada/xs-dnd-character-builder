import {
  applyPersonaWornIds,
  getValidPersonaOwnedIds,
  getValidPersonaWornIds,
  PERSONA_OWNED_CHECKPOINT_ID,
  PERSONA_WORN_CHECKPOINT_ID,
  replaceOwnedPersonaMask,
} from '@/rules/persona-mask-selection'
import type { CharacterDraft } from '@/types/character'
import type { SessionRestSnapshot, SessionState } from '@/types/session-state'

export interface PersonaSessionChange {
  readonly selections: CharacterDraft['selections']
  readonly state: SessionState
}

/** 休息由调用方结算，随后仅允许替换一副已拥有面具。 */
export function changePersonaForLongRest(draft: CharacterDraft, restedSession: SessionState, oldOwnedId: string, newOwnedId: string, now: string): PersonaSessionChange | undefined {
  if (restedSession.draftId !== draft.id || !restedSession.lastRestSnapshot || restedSession.lastRestSnapshot.personaMaskChange) return undefined
  const next = replaceOwnedPersonaMask(draft, oldOwnedId, newOwnedId, now)
  if (!next) return undefined
  return {
    selections: next.selections,
    state: {
      ...restedSession,
      lastRestSnapshot: {
        ...restedSession.lastRestSnapshot,
        personaMaskChange: {
          beforeOwned: getValidPersonaOwnedIds(draft),
          beforeWorn: getValidPersonaWornIds(draft),
          afterOwned: getValidPersonaOwnedIds(next),
          afterWorn: getValidPersonaWornIds(next),
        },
      },
    },
  }
}

function sameIds(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

/** 仅撤回本次长休替换且其后的有效拥有、佩戴选择未发生变化时恢复。 */
export function restorePersonaAfterRest(draft: CharacterDraft, snapshot: SessionRestSnapshot | undefined, now: string): CharacterDraft {
  const change = snapshot?.personaMaskChange
  const owned = getValidPersonaOwnedIds(draft)
  const worn = getValidPersonaWornIds(draft)
  if (!change || owned.length === 0 || !sameIds(owned, change.afterOwned) || !sameIds(worn, change.afterWorn)) return draft
  const activeWorn = draft.selections.filter(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID && !item.invalidatedAt)
  if (activeWorn.length > 1 || (activeWorn[0]?.optionIds.length ?? 0) !== worn.length) return draft

  const restoredOwned = {
    ...draft,
    selections: [...draft.selections.filter(item => item.checkpointId !== PERSONA_OWNED_CHECKPOINT_ID || item.invalidatedAt),
      { checkpointId: PERSONA_OWNED_CHECKPOINT_ID, optionIds: [...change.beforeOwned], confirmedAt: now }],
  }
  if (!sameIds(getValidPersonaOwnedIds(restoredOwned), change.beforeOwned)) return draft
  return applyPersonaWornIds(restoredOwned, change.beforeWorn, now) ?? draft
}
