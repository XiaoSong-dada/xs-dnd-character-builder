import type { ChoiceCheckpoint, ClassFeature, ClassResource, ClassRule, RuleOption, SubclassFeature, SubclassRule } from '@/types/rules'

type ClassIdentity = Pick<ClassRule, 'id' | 'ruleset' | 'sourceIds'>
type FeatureRow = readonly [level: number, key: string, name: string, description: string, fields?: Partial<SubclassFeature>]
export type PartnerOption = readonly [slug: string, name: string, description: string, minimumLevel?: number]

export const progression = (fn: (level: number) => number) => Array.from({ length: 20 }, (_, index) => fn(index + 1))
export function pool(recovery: ClassResource['recovery'], max: number | ((level: number) => number), unit = '次'): ClassResource {
  return { recovery, maxByLevel: progression(typeof max === 'number' ? () => max : max), unit }
}

/** 每本书独立提供 ID 和来源。仅复用结构转换，不跨版本复用规则或数值。 */
export function partnerClass(year: 2014 | 2024, slug: string, source: string) {
  const identity: ClassIdentity = { id: 'class-' + year + '-' + slug, ruleset: year === 2014 ? '5e-2014' : '5e-2024', sourceIds: [source] }
  const common = { sourceIds: identity.sourceIds, status: 'selectable' as const }
  const option = (rows: readonly PartnerOption[]): RuleOption[] => rows.map(([key, name, description, minimumLevel]) => ({
    ...common, id: identity.id + '-' + key, name, description, minimumLevel,
  }))
  function choice(key: string, level: number, title: string, optionIds: readonly string[], count = 1, fields: Partial<ChoiceCheckpoint> = {}): ChoiceCheckpoint {
    return { id: identity.id + '-' + key + '-' + level, level, title, description: title, step: 'timeline', kind: 'class-choice',
      required: true, minSelections: count, maxSelections: count, optionIds, uniqueGroup: identity.id + '-' + key, ...fields }
  }
  const skills = (count: number, names: string) => choice('skills', 1, '选择' + count + '项职业技能', names.split(' ').map(id => 'skill-' + id), count, { kind: 'skills' })
  const asi = (levels: readonly number[], ids: readonly string[] = []) => levels.map(level => choice('asi', level, '属性提升或专长', ids, 1, {
    kind: 'ability-improvement', uniqueGroup: undefined, ...(year === 2024 ? { featCategories: level === 19 ? ['general', 'epic-boon'] : ['general'] } : {}),
  }))
  function feature(level: number, key: string, name: string, description: string, fields: Partial<ClassFeature> = {}): ClassFeature {
    return { ...common, id: slug + '-' + year + '-class-' + key, classId: identity.id, level, name, englishName: key === 'extra-attack' ? 'Extra Attack' : key,
      kind: fields.resource ? 'resource' : 'passive', summary: description, description, ...fields }
  }
  function branch(key: string, name: string, englishName: string, summary: string, rows: readonly FeatureRow[], extra: Partial<SubclassRule> = {}): SubclassRule {
    const id = 'subclass-' + year + '-' + slug + '-' + key
    return { ...common, id, classId: identity.id, ruleset: identity.ruleset, selectionLevel: 3, name, englishName, summary, availability: 'player',
      features: rows.map(([level, part, title, text, fields]) => ({
        ...common, id: id + '-' + part, subclassId: id, name: title, englishName: part, level, summary: text, description: text,
        kind: fields?.resource ? 'resource' : 'passive', ...fields,
      })), ...extra }
  }
  return { identity, option, choice, skills, asi, feature, branch }
}
