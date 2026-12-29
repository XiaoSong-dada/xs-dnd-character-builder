import type { CharacterDraft } from '@/types/character'

export function hemocraftAbility(draft: Partial<Pick<CharacterDraft, 'selections'>>): 'int' | 'wis' {
  return draft.selections?.some(choice => !choice.invalidatedAt
    && choice.checkpointId === 'class-2014-blood-hunter-hemocraft-1'
    && choice.optionIds.length === 1 && choice.optionIds[0] === 'class-2014-blood-hunter-wis') ? 'wis' : 'int'
}
