import { describe, expect, it } from 'vitest'
import { getLanguageOptions, getLanguageOptionsForDraft, getLanguageSelectionIssue, getRequiredLanguageCount } from '@/rules/languages'
import { getOriginStepBlockers } from '@/rules/origins'
import { getRulesRepository } from '@/rules/repositories'
import { validateDraft } from '@/rules/validate'
import { draft2024 } from '../fixtures/draft-2024'

const wizard = 'class-2024-wizard'
const fighter = 'class-2024-fighter'
const subclassId = 'subclass-2024-tp-cm-wizard-occultist'
const sourceId = 'source-2024-tp-crooked-moon'
const repository = getRulesRepository('5e-2024')
const draft = draft2024({ classId: wizard, subclassId, targetLevel: 3, enabledSourceIds: [sourceId], languages: ['龙语', '精灵语', '深渊语'] })

describe('神秘学者的额外语言', () => {
  it('仅有效的3级禁忌学识开放稀有语言，并继续排除专属秘语', () => {
    const standard = getLanguageOptions('5e-2024')
    expect(getLanguageOptionsForDraft({ ...draft, subclassId: undefined }, repository)).toEqual(standard)
    expect(getLanguageOptionsForDraft({ ...draft, targetLevel: 2 }, repository)).toEqual(standard)
    expect(getLanguageOptionsForDraft({ ...draft, enabledSourceIds: [] }, repository)).toEqual(standard)
    expect(getLanguageOptionsForDraft(draft, repository)).toEqual([...standard, '深渊语', '天界语', '深潜语', '炼狱语', '原初语', '木族语', '地底通用语'])
    expect(getLanguageOptions('5e-2024')).not.toContain('深渊语')
    expect(getLanguageOptionsForDraft(draft, repository)).not.toContain('德鲁伊语')
    expect(getLanguageOptionsForDraft(draft, repository)).not.toContain('盗贼黑话')
  })

  it('一个额外名额既可选择标准语言也可选择稀有语言，基础两门须为标准语言', () => {
    expect(getRequiredLanguageCount(draft, repository)).toBe(3)
    expect(getLanguageSelectionIssue(draft, repository)).toBeUndefined()
    expect(getLanguageSelectionIssue({ ...draft, languages: ['龙语', '精灵语', '地精语'] }, repository)).toBeUndefined()
    const invalid = { ...draft, languages: ['龙语', '深渊语', '天界语'] }
    expect(getLanguageSelectionIssue(invalid, repository)?.id).toBe('language-rare-count')
    expect(getOriginStepBlockers(invalid, repository).filter(issue => issue.id === 'language-rare-count')).toHaveLength(1)
    expect(validateDraft(invalid).filter(issue => issue.id === 'language-rare-count')).toHaveLength(1)
    expect(validateDraft(draft).some(issue => issue.id === 'language-invalid' || issue.id === 'language-rare-count')).toBe(false)
  })

  it('关闭来源或降低等级保留既有原始语言，但提示修复；专属秘语仍不可选', () => {
    const closed = { ...draft, enabledSourceIds: [] }
    expect(getLanguageSelectionIssue(closed, repository)?.id).toBe('language-invalid')
    expect(getOriginStepBlockers(closed, repository).some(issue => issue.id === 'language-invalid')).toBe(true)
    expect(closed.languages).toEqual(draft.languages)
    expect(getLanguageSelectionIssue({ ...draft, targetLevel: 2 }, repository)?.id).toBe('language-invalid')
    expect(getLanguageSelectionIssue({ ...draft, languages: ['龙语', '精灵语', '德鲁伊语'] }, repository)?.id).toBe('language-invalid')
  })

  it('兼职按法师职业等级选择语言', () => {
    const mixed = { ...draft, targetLevel: 8, classId: fighter, subclassId: undefined,
      multiclass: { enabled: true, primaryClassId: fighter,
        classes: [{ classId: fighter, level: 5 }, { classId: wizard, level: 3, subclassId }], levelOrder: [] } }
    expect(getLanguageOptionsForDraft(mixed, repository)).toContain('深渊语')
    expect(getRequiredLanguageCount(mixed, repository)).toBe(3)
    const earlier = { ...mixed, multiclass: { ...mixed.multiclass,
      classes: [{ classId: fighter, level: 6 }, { classId: wizard, level: 2, subclassId }] } }
    expect(getLanguageOptionsForDraft(earlier, repository)).not.toContain('深渊语')
    expect(getRequiredLanguageCount(earlier, repository)).toBe(2)
  })
})
