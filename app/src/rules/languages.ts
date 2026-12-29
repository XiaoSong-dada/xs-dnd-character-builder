import type { CharacterDraft, RulesetId } from '@/types/character'
import type { RaceRule, RulesRepository } from '@/types/rules'
import { isSourceEnabled } from '@/rules/source-books'
import { getActiveLineageRecord } from '@/rules/species-legacy'
import { listCharacterFeatures } from '@/rules/multiclass-features'

type LanguageContext = Pick<CharacterDraft, 'ruleset'> & Partial<Pick<CharacterDraft, 'raceId' | 'subraceId' | 'enabledSourceIds' | 'lineageHistory'>>
type LanguageChoiceContext = LanguageContext & Partial<Pick<CharacterDraft, 'classId' | 'subclassId' | 'targetLevel' | 'multiclass' | 'backgroundId' | 'backgroundVariantId'>>

function languageRaceRules(draft: LanguageContext, repository: RulesRepository): readonly RaceRule[] {
  if (draft.ruleset !== '5e-2014') return []
  const rules: RaceRule[] = []
  const seen = new Set<string>()
  let id = draft.subraceId ?? draft.raceId
  while (id && !seen.has(id)) {
    seen.add(id)
    const race = repository.getRace(id)
    if (!race || !isSourceEnabled(race.sourceIds, draft.enabledSourceIds, repository)) break
    rules.push(race)
    id = race.parentRaceId
  }
  return rules
}

export function getFixedSpeciesLanguages(draft: LanguageContext, repository: RulesRepository): readonly string[] {
  const record = getActiveLineageRecord({ ...draft, enabledSourceIds: draft.enabledSourceIds ?? [] }, repository)
  if (record) return [...new Set(record.origin.languages)]
  return [...new Set(languageRaceRules(draft, repository).flatMap((race) => race.fixedLanguages ?? []))]
}

/** 2024 标准语言表（OC-012）：通用语默认掌握，另从本表选 2 种。 */
export const STANDARD_LANGUAGES_2024 = [
  '通用手语',
  '龙语',
  '矮人语',
  '精灵语',
  '巨人语',
  '侏儒语',
  '地精语',
  '半身人语',
  '兽人语',
] as const

/** 禁忌学识允许的额外稀有语言（§3989、§4990）；德鲁伊语、盗贼黑话仍由各自特性授予。 */
const OCCULTIST_RARE_LANGUAGES_2024 = ['深渊语', '天界语', '深潜语', '炼狱语', '原初语', '木族语', '地底通用语'] as const

/** 2014 起源页可选语言（含 2014 特有语言）。 */
export const LEGACY_LANGUAGE_OPTIONS_2014 = [
  '矮人语',
  '精灵语',
  '巨人语',
  '侏儒语',
  '地精语',
  '半身人语',
  '兽人语',
  '龙语',
  '炼狱语',
  '天界语',
] as const

/** 语言候选池：2024 用标准表；2014 用起源页既有候选。 */
export function getLanguageOptions(ruleset: RulesetId): readonly string[] {
  return ruleset === '5e-2024' ? STANDARD_LANGUAGES_2024 : LEGACY_LANGUAGE_OPTIONS_2014
}

/** 禁忌学识的追加名额可选稀有语言；其余普通名额保持标准语言。 */
export function getOccultistRareLanguageAllowance(draft: LanguageChoiceContext, repository: RulesRepository): number {
  return draft.ruleset === '5e-2024' && listCharacterFeatures({ ...draft, enabledSourceIds: draft.enabledSourceIds ?? [] }, repository)
    .some(feature => feature.id === 'tp-cm-wizard-occultist-forbidden-knowledge') ? 1 : 0
}

export function getLanguageOptionsForDraft(draft: LanguageChoiceContext, repository: RulesRepository): readonly string[] {
  const standard = getLanguageOptions(draft.ruleset)
  return getOccultistRareLanguageAllowance(draft, repository) ? [...standard, ...OCCULTIST_RARE_LANGUAGES_2024] : standard
}

/** 语言候选及稀有语言配额的统一校验，供起源步骤和最终校验共用。 */
export function getLanguageSelectionIssue(
  draft: LanguageChoiceContext & Pick<CharacterDraft, 'languages'>,
  repository: RulesRepository,
): { readonly id: string; readonly message: string; readonly resolution: string } | undefined {
  if (draft.ruleset !== '5e-2024') return undefined
  const options = getLanguageOptionsForDraft(draft, repository)
  const invalid = draft.languages.filter(language => !options.includes(language))
  if (invalid.length) return { id: 'language-invalid', message: `语言选择包含当前不可选的语言：${invalid.join('、')}。`, resolution: `请移除不可选语言，从当前候选中重新选择。` }
  const standard = getLanguageOptions('5e-2024')
  const rareCount = draft.languages.filter(language => !standard.includes(language)).length
  if (rareCount > getOccultistRareLanguageAllowance(draft, repository)) {
    return { id: 'language-rare-count', message: '禁忌学识只允许额外选择一门稀有语言。', resolution: '仅保留至多一门稀有语言，其他名额从标准语言中选择。' }
  }
  return undefined
}

/** 必选语言数量，包含当前有效的职业与子职追加。 */
export function getRequiredLanguageCount(
  draft: LanguageChoiceContext,
  repository: RulesRepository,
): number {
  const context = { ...draft, enabledSourceIds: draft.enabledSourceIds ?? [] }
  const featureChoices = listCharacterFeatures(context, repository)
    .reduce((total, feature) => total + (feature.languageChoices ?? 0), 0)
  if (draft.ruleset === '5e-2024') return 2 + featureChoices
  if (getActiveLineageRecord(context, repository)) return featureChoices
  const backgroundId = draft.backgroundVariantId ?? draft.backgroundId
  const backgroundChoices = backgroundId ? repository.getBackground(backgroundId)?.languageChoices ?? 0 : 0
  const raceChoices = languageRaceRules(draft, repository).reduce((sum, race) => sum + (race.languageChoices ?? 0), 0)
  return backgroundChoices + featureChoices + raceChoices
}
