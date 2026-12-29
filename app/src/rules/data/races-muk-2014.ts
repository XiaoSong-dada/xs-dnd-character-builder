import type { RaceFeature, RaceRule } from '@/types/rules'

// 《与穆克一起冒险》CHM §436，使用独立的 2014 属性和语言，不继承其他地精重印特质。
export const dankwoodGoblin2014: RaceRule = {
  id: 'race-2014-dankwood-goblin', ruleset: '5e-2014', name: '阴林地精', englishName: 'Dankwood Goblin',
  summary: '小型类人，擅长逃脱，能够与小动物简单交流。',
  description: '小型类人，步行30尺，黑暗视觉60尺。敏捷+2、感知+1，掌握通用语和地精语。可借声音和手势与小型及更小野兽简单交流。自己的回合可用附赠动作撤离或躲藏。',
  sourceIds: ['muk-index'], status: 'implemented', subraceIds: [], recommendedClassIds: [],
  fixedAbilityBonuses: { dex: 2, wis: 1 }, fixedLanguages: ['通用语', '地精语'], size: 'small', speed: 30, darkvision: 60,
}
export const dankwoodTraits2014: RaceFeature = {
  id: 'race-2014-dankwood-goblin-traits', raceId: dankwoodGoblin2014.id, name: '阴林地精特质', englishName: 'Dankwood Goblin Traits',
  level: 1, kind: 'passive', status: 'implemented', summary: dankwoodGoblin2014.summary, description: dankwoodGoblin2014.description,
  sourceIds: dankwoodGoblin2014.sourceIds,
}
