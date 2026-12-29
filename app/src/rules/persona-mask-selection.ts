import { personaOwnedOptions, personaWornOptions } from '@/rules/data/persona-masks-2024'
import { getClassLevel, getClassSubclassId } from '@/rules/multiclass'
import { getRulesRepository } from '@/rules/repositories'
import { isSourceEnabled } from '@/rules/source-books'
import type { CharacterDraft } from '@/types/character'

export const PERSONA_OWNED_CHECKPOINT_ID = 'subclass-feature-tp-vss-bard-persona-persona-masks'
export const PERSONA_WORN_CHECKPOINT_ID = 'subclass-feature-tp-vss-bard-persona-worn-masks'

/** 只计算有效假面学院的吟游诗人等级，兼容单职业及兼职条目。 */
export function getPersonaBardLevel(draft: CharacterDraft): number {
  if (draft.ruleset !== '5e-2024') return 0
  const classId = 'class-2024-bard'
  const subclassId = 'subclass-2024-tp-vss-bard-persona'
  const level = getClassLevel(draft, classId)
  if (level < 3 || getClassSubclassId(draft, classId) !== subclassId) return 0
  const repository = getRulesRepository(draft.ruleset)
  const parent = repository.getClass(classId)
  const subclass = repository.getSubclass(subclassId)
  if (!parent || !subclass || subclass.classId !== classId || subclass.selectionLevel > level
    || subclass.status === 'index-only' || subclass.status === 'unavailable'
    || !isSourceEnabled(parent.sourceIds, draft.enabledSourceIds ?? [], repository)
    || !isSourceEnabled(subclass.sourceIds, draft.enabledSourceIds ?? [], repository)) return 0
  return level
}

function getUniqueActiveIds(draft: CharacterDraft, checkpointId: string): readonly string[] {
  const active = draft.selections.filter(item => item.checkpointId === checkpointId && !item.invalidatedAt)
  const ids = active[0]?.optionIds ?? []
  return active.length === 1 && new Set(ids).size === ids.length ? ids : []
}

/** 人格面具须选满对应等级的不同面具，缺项或超额均不生效。 */
export function getValidPersonaOwnedIds(draft: CharacterDraft): readonly string[] {
  const level = getPersonaBardLevel(draft)
  if (!level) return []
  const count = level >= 14 ? 5 : level >= 6 ? 4 : 3
  const ids = getUniqueActiveIds(draft, PERSONA_OWNED_CHECKPOINT_ID)
  return ids.length === count && ids.every(id => personaOwnedOptions.some(option => option.id === id)) ? ids : []
}

/** 佩戴可为空；所有活动记录须唯一、合法、属于当前拥有的面具并满足等级上限。 */
export function getValidPersonaWornIds(draft: CharacterDraft): readonly string[] {
  const level = getPersonaBardLevel(draft)
  if (!level) return []
  const owned = getValidPersonaOwnedIds(draft)
  const count = level >= 14 ? 2 : 1
  const ids = getUniqueActiveIds(draft, PERSONA_WORN_CHECKPOINT_ID)
  if (ids.length > count) return []
  return ids.every(id => personaWornOptions.some(option => option.id === id
    && option.requiredOptionIds?.every(required => owned.includes(required)))) ? ids : []
}

function withPersonaSelection(draft: CharacterDraft, checkpointId: string, ids: readonly string[], now: string): CharacterDraft {
  return {
    ...draft,
    selections: [
      ...draft.selections.filter(item => item.checkpointId !== checkpointId || item.invalidatedAt),
      { checkpointId, optionIds: [...ids], confirmedAt: now },
    ],
  }
}

/** 仅当前有效拥有集合中的面具可佩戴；空数组表示全部摘下。 */
export function applyPersonaWornIds(draft: CharacterDraft, ids: readonly string[], now: string): CharacterDraft | undefined {
  const level = getPersonaBardLevel(draft)
  const owned = getValidPersonaOwnedIds(draft)
  if (!level || owned.length === 0 || ids.length > (level >= 14 ? 2 : 1)
    || new Set(ids).size !== ids.length) return undefined
  const next = withPersonaSelection(draft, PERSONA_WORN_CHECKPOINT_ID, ids, now)
  return getValidPersonaWornIds(next).length === ids.length ? next : undefined
}

/** 替换一副拥有面具，同时摘下被替换的面具；调用方检查长休时机。 */
export function replaceOwnedPersonaMask(draft: CharacterDraft, oldOwnedId: string, newOwnedId: string, now: string): CharacterDraft | undefined {
  const owned = getValidPersonaOwnedIds(draft)
  if (!owned.includes(oldOwnedId) || owned.includes(newOwnedId)
    || !personaOwnedOptions.some(option => option.id === newOwnedId)) return undefined
  const worn = getValidPersonaWornIds(draft)
  const activeWorn = draft.selections.filter(item => item.checkpointId === PERSONA_WORN_CHECKPOINT_ID && !item.invalidatedAt)
  if (activeWorn.length > 1 || (activeWorn[0]?.optionIds.length ?? 0) !== worn.length) return undefined
  const next = withPersonaSelection(draft, PERSONA_OWNED_CHECKPOINT_ID, owned.map(id => id === oldOwnedId ? newOwnedId : id), now)
  const remaining = worn.filter(id => !personaWornOptions.some(option => option.id === id && option.requiredOptionIds?.includes(oldOwnedId)))
  return remaining.length === worn.length ? next : applyPersonaWornIds(next, remaining, now)
}
