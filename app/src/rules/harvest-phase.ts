import { getRulesRepository } from '@/rules/repositories'
import { buildTimelineForDraft } from '@/rules/timeline'
import type { CharacterDraft } from '@/types/character'
import type { RuleOption } from '@/types/rules'

export const HARVEST_PHASE_CHECKPOINT_ID = 'subclass-feature-tp-cm-cleric-harvest-domain-spells'

/** 从有效时间线读取选项，沿用父职业、职业等级、子职和来源校验。 */
export function getHarvestPhaseOptions(draft: CharacterDraft): readonly RuleOption[] {
  if (draft.ruleset !== '5e-2024' || !draft.enabledSourceIds?.includes('source-2024-tp-crooked-moon')) return []
  const checkpoint = buildTimelineForDraft(draft).find(item =>
    item.id === HARVEST_PHASE_CHECKPOINT_ID && item.classId === 'class-2024-cleric')
  if (!checkpoint) return []
  const repository = getRulesRepository(draft.ruleset)
  return checkpoint.optionIds.flatMap(id => {
    const option = repository.getOption(id)
    return option?.status === 'selectable' ? [option] : []
  })
}

export function getHarvestPhaseId(draft: CharacterDraft): string | undefined {
  const records = draft.selections.filter(item =>
    item.checkpointId === HARVEST_PHASE_CHECKPOINT_ID && !item.invalidatedAt)
  const record = records[0]
  if (records.length !== 1 || record?.optionIds.length !== 1) return undefined
  const id = record.optionIds[0]
  return getHarvestPhaseOptions(draft).some(option => option.id === id) ? id : undefined
}

function withoutActiveHarvestPhase(draft: CharacterDraft): CharacterDraft['selections'] {
  return draft.selections.filter(item => item.checkpointId !== HARVEST_PHASE_CHECKPOINT_ID || item.invalidatedAt)
}

/** 同一检查点只保存一个活动阶段，旧失效记录继续保留。 */
export function applyHarvestPhase(draft: CharacterDraft, optionId: string, confirmedAt: string): CharacterDraft {
  if (!getHarvestPhaseOptions(draft).some(option => option.id === optionId) || getHarvestPhaseId(draft) === optionId) return draft
  return {
    ...draft,
    selections: [...withoutActiveHarvestPhase(draft), { checkpointId: HARVEST_PHASE_CHECKPOINT_ID, optionIds: [optionId], confirmedAt }],
  }
}

/** 撤回一次阶段切换；当前阶段已经另行更换或失效时无需写入。 */
export function restoreHarvestPhase(draft: CharacterDraft, expectedPhaseId: string, previousPhaseId: string | undefined, confirmedAt: string): CharacterDraft {
  if (getHarvestPhaseId(draft) !== expectedPhaseId) return draft
  if (previousPhaseId !== undefined) return applyHarvestPhase(draft, previousPhaseId, confirmedAt)
  return { ...draft, selections: withoutActiveHarvestPhase(draft) }
}
