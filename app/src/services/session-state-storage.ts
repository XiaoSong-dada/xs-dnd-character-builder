import type { SessionRestSnapshot, SessionState } from '@/types/session-state'

export const SESSION_STATES_KEY = 'dnd-session-assistant:states:v1'
export const SESSION_VIEW_KEY = 'dnd-session-assistant:view:v1'
const STORAGE_KEY = SESSION_STATES_KEY

function isSessionState(value: unknown): value is SessionState {
  if (!value || typeof value !== 'object') return false
  const state = value as Partial<SessionState>
  return typeof state.draftId === 'string'
    && typeof state.currentHp === 'number'
    && typeof state.usedSpellSlots === 'object'
    && typeof state.exhaustionLevel === 'number'
    && Array.isArray(state.debuffs)
}

function normalizeRestSnapshot(snapshot: SessionRestSnapshot | undefined): SessionRestSnapshot | undefined {
  if (!snapshot) return snapshot
  // 若扩展字段损坏，仍保留原有休息快照和局内状态。
  const { harvestPhaseChange, personaMaskChange, ...rest } = snapshot
  const validHarvest = harvestPhaseChange && typeof harvestPhaseChange === 'object' && typeof harvestPhaseChange.after === 'string'
    && (harvestPhaseChange.before === undefined || typeof harvestPhaseChange.before === 'string')
  const validPersona = personaMaskChange && typeof personaMaskChange === 'object'
    && [personaMaskChange.beforeOwned, personaMaskChange.afterOwned, personaMaskChange.beforeWorn, personaMaskChange.afterWorn]
      .every(ids => Array.isArray(ids) && ids.every(id => typeof id === 'string'))
  return {
    ...rest,
    ...(validHarvest ? { harvestPhaseChange } : {}),
    ...(validPersona ? { personaMaskChange } : {}),
  }
}

function readStates(): readonly SessionState[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isSessionState).map((state) => ({
      ...state,
      ...(state.lastRestSnapshot ? { lastRestSnapshot: normalizeRestSnapshot(state.lastRestSnapshot) } : {}),
    })) : []
  } catch {
    return []
  }
}

function writeStates(states: readonly SessionState[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(states))
}

/** 跑团助手局内状态存储：按草稿 id 独立保存，与车卡草稿（drafts）分开。 */
export const SessionStateStorageService = {
  canWrite(): boolean {
    const probeKey = `${STORAGE_KEY}:probe`
    try {
      localStorage.setItem(probeKey, '1')
      localStorage.removeItem(probeKey)
      return true
    } catch {
      return false
    }
  },
  loadAll(): readonly SessionState[] {
    return readStates()
  },
  load(draftId: string): SessionState | undefined {
    return readStates().find((state) => state.draftId === draftId)
  },
  save(state: SessionState): void {
    const states = readStates().filter((item) => item.draftId !== state.draftId)
    writeStates([...states, state])
  },
  remove(draftId: string): void {
    writeStates(readStates().filter((item) => item.draftId !== draftId))
  },
}
