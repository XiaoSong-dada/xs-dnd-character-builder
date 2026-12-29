import { describe, expect, it } from 'vitest'

import { floralDragonsFormOptions } from '@/rules/data/third-party-subclasses-floral-dragons-2024'
import { getRulesRepository } from '@/rules/repositories'

const prefix = 'tp-fgd-floral-form-'
const groups = [
  { slugs: ['aconite', 'clematis', 'larkspur'], spell: 'detect-poison-and-disease', third: '毒素伤害抗性', fourteenth: '毒素伤害免疫，近战武器攻击命中时额外造成1d8毒素伤害' },
  { slugs: ['amaranth', 'apple-tree', 'magnolia'], spell: 'goodberry', third: '使用一环或以上法术位为生物恢复生命值时，额外治疗1d4', fourteenth: '常备英雄宴，每十日一次免材料' },
  { slugs: ['jade-vine'], spell: 'goodberry', third: '使用一环或以上法术位为生物恢复生命值时，额外治疗1d4', fourteenth: '等于步行速度的飞行速度' },
  { slugs: ['azalea', 'hydrangea', 'peony', 'succulent'], spell: 'cure-wounds', third: '抵抗中毒状态的豁免具有优势', fourteenth: '使用一环或更高环阶法术治疗生物时，额外恢复1d8+5生命值' },
  { slugs: ['cherry', 'wisteria'], spell: 'sleep', third: '魔法无法使你入睡', fourteenth: '常备以太化，每日一次免法术位' },
  { slugs: ['dandelion', 'heliconia'], spell: 'sleep', third: '魔法无法使你入睡', fourteenth: '等于步行速度的飞行速度' },
  { slugs: ['henbit', 'water-lily'], spell: 'create-or-destroy-water', third: '游泳速度等于基础步行速度', fourteenth: '游泳速度提升至基础步行速度的两倍，可在水下呼吸，并获得寒冷伤害免疫' },
  { slugs: ['rhododendron', 'poison-guava', 'vampire-lily'], spell: 'bane', third: '附赠动作朝敌对生物疾走', fourteenth: '常备魔邓肯之剑，可手动免除材料成分' },
  { slugs: ['star-of-bethlehem'], spell: 'bane', third: '附赠动作朝敌对生物疾走', fourteenth: '等于步行速度的飞行速度' },
]

describe('花苑形态逐花种分级摘要', () => {
  it('21种花型 ID 保持稳定，仓库可解析', () => {
    expect(floralDragonsFormOptions.map(option => option.id).sort()).toEqual(groups.flatMap(group => group.slugs.map(slug => prefix + slug)).sort())
    expect(floralDragonsFormOptions).toHaveLength(21)
    const repository = getRulesRepository('5e-2024')
    for (const option of floralDragonsFormOptions) expect(repository.getOption(option.id)).toEqual(option)
  })

  it.each(groups)('$slugs 保留3级授法和增益，并展示14级准确分组', ({ slugs, spell, third, fourteenth }) => {
    for (const slug of slugs) {
      const option = floralDragonsFormOptions.find(item => item.id === prefix + slug)
      expect(option?.alwaysPreparedSpellIdsByLevel?.[3]).toEqual([`spell-2024-${spell}`])
      expect(option?.description).toContain('3 级常备')
      expect(option?.description).toContain(third)
      expect(option?.description).toContain('14 级')
      expect(option?.description).toContain(fourteenth)
    }
  })

  it('翡翠葛获得飞行而无英雄宴，宝盖花与睡莲泳速强化仍按基础步行速度', () => {
    const jade = floralDragonsFormOptions.find(option => option.id === prefix + 'jade-vine')
    expect(jade?.alwaysPreparedSpellIdsByLevel?.[14]).toEqual([])
    expect(jade?.description).not.toContain('英雄宴')
    expect(jade?.description).not.toContain('基础步行速度的飞行速度')
    for (const slug of ['henbit', 'water-lily']) {
      const option = floralDragonsFormOptions.find(item => item.id === prefix + slug)
      expect(option?.description).toContain('基础步行速度的两倍')
      expect(option?.description).not.toContain('飞行速度')
    }
  })
})
