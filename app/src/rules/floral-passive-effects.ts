import { listCharacterFeatures } from '@/rules/multiclass-features'
import { getRulesRepository } from '@/rules/repositories'
import { isSourceEnabled } from '@/rules/source-books'
import type { CharacterDraft, DerivedCharacter } from '@/types/character'

export interface FloralPassiveEffect {
  readonly id: string
  readonly name: string
  readonly description: string
}

const floralFormId = 'tp-fgd-druid-blossom-floral-form'
const fullBloomId = 'tp-fgd-druid-blossom-full-bloom'
const unseenThreadsId = 'tp-fgd-warlock-mushroom-seeing-unseen-threads'

/** 花卉龙子职的当前静态效果；额外移动方式采用独立描述。 */
export function getFloralPassiveEffects(draft: CharacterDraft, derived: DerivedCharacter): readonly FloralPassiveEffect[] {
  if (draft.ruleset !== '5e-2024') return []
  const repository = getRulesRepository(draft.ruleset)
  const features = listCharacterFeatures(draft, repository).filter(feature =>
    isSourceEnabled(feature.sourceIds, draft.enabledSourceIds, repository))
  const effects: FloralPassiveEffect[] = []
  const form = features.find(feature => feature.id === floralFormId)
  const selections = draft.selections.filter(selection => selection.checkpointId === `subclass-feature-${floralFormId}` && !selection.invalidatedAt)
  const selection = selections[0]
  const optionId = selection?.optionIds[0]
  const option = optionId && repository.getOption(optionId)
  if (form && 'subclassId' in form && selections.length === 1 && selection?.optionIds.length === 1 && option
    && form.optionIds?.includes(option.id) && isSourceEnabled(option.sourceIds, draft.enabledSourceIds, repository)) {
    const flower = option.id.replace('tp-fgd-floral-form-', '')
    const blooming = features.some(feature => feature.id === fullBloomId)
    const name = `${option.name} · ${blooming ? '繁花盛放' : '花苑形态'}`
    const add = (id: string, description: string) => effects.push({ id: `${option.id}-${id}`, name, description })
    if (['aconite', 'clematis', 'larkspur'].includes(flower)) {
      add('poison', blooming ? '毒素伤害免疫' : '毒素伤害抗性')
    }
    if (['azalea', 'hydrangea', 'peony', 'succulent'].includes(flower)) add('poison-save', '对抗中毒的豁免检定具有优势')
    if (['cherry', 'dandelion', 'heliconia', 'wisteria'].includes(flower)) add('sleep', '免疫魔法睡眠')
    if (['henbit', 'water-lily'].includes(flower)) {
      const baseSpeed = derived.speed.sources.find(source => source.id === 'race-speed')?.value
      if (baseSpeed !== undefined) add('swimming', `游泳速度 ${baseSpeed * (blooming ? 2 : 1)} 尺`)
      if (blooming) {
        add('water-breathing', '可以在水下呼吸')
        add('cold-immunity', '寒冷伤害免疫')
      }
    }
    if (blooming && ['jade-vine', 'dandelion', 'heliconia', 'star-of-bethlehem'].includes(flower)) {
      add('flying', `飞行速度 ${derived.speed.value} 尺`)
    }
  }
  const unseen = features.find(feature => feature.id === unseenThreadsId)
  if (unseen) {
    effects.push({ id: `${unseen.id}-necrotic-resistance`, name: unseen.name, description: '暗蚀伤害抗性' },
      { id: `${unseen.id}-blindsight`, name: unseen.name, description: '盲视 15 尺' })
  }
  return effects
}
