import type { RuleOption } from '@/types/rules'

const sourceIds = ['source-2024-tp-valdas-spire'] as const

interface PersonaMaskDefinition {
  readonly slug: string
  readonly name: string
  readonly englishName: string
  readonly description: string
  readonly alwaysPreparedSpellIdsByLevel?: RuleOption['alwaysPreparedSpellIdsByLevel']
}

/** 瓦尔达的秘密尖塔（2024 版）假面学院，CHM §5213。面具效果仅在佩戴期间生效。 */
export const personaMaskDefinitions: readonly PersonaMaskDefinition[] = [
  {
    slug: 'angel', name: '天使', englishName: 'Angel',
    description: '每回合一次，攻击或法术造成伤害时可耗一次诗人激励，追加一个激励骰的光耀伤害。',
  },
  {
    slug: 'archmage', name: '大法师', englishName: 'Archmage',
    description: '佩戴期间随吟游诗人等级获得常备法术。',
    alwaysPreparedSpellIdsByLevel: {
      3: ['spell-2024-fire-bolt', 'spell-2024-thunderwave', 'spell-2024-scorching-ray'],
      5: ['spell-2024-lightning-bolt'],
      7: ['spell-2024-ice-storm'],
      9: ['spell-2024-wall-of-stone'],
    },
  },
  {
    slug: 'devil', name: '魔鬼', englishName: 'Devil',
    description: '30尺内生物对你造成伤害时，可用反应耗一次诗人激励，向该生物造成两个激励骰的火焰伤害，并取得等量临时生命值。',
  },
  {
    slug: 'dragon', name: '巨龙', englishName: 'Dragon',
    description: '戴上面具时或佩戴期间以附赠动作耗一次诗人激励，对15尺锥形区域喷吐两个激励骰的火焰；敏捷豁免成功减半。',
  },
  {
    slug: 'faceless', name: '无面者', englishName: 'Faceless',
    description: '佩戴期间常备易容术，可不限次数免法术位施放其改版：施法需1分钟，持续8小时，摘下面具提前终止。',
    alwaysPreparedSpellIdsByLevel: { 3: ['spell-2024-disguise-self'] },
  },
  {
    slug: 'gladiator', name: '角斗士', englishName: 'Gladiator',
    description: '佩戴期间获得军用武器熟练及盾牌受训，可用附赠动作耗一次诗人激励发动武器攻击或徒手打击。',
  },
  {
    slug: 'hierophant', name: '圣职者', englishName: 'Hierophant',
    description: '佩戴期间随吟游诗人等级获得常备法术。',
    alwaysPreparedSpellIdsByLevel: {
      3: ['spell-2024-spare-the-dying', 'spell-2024-cure-wounds', 'spell-2024-aid'],
      5: ['spell-2024-revivify'],
      7: ['spell-2024-death-ward'],
      9: ['spell-2024-mass-cure-wounds'],
    },
  },
  {
    slug: 'jester', name: '弄臣', englishName: 'Jester',
    description: '戴上面具时或佩戴期间以附赠动作移动至多半速而不触发借机攻击，可同时消耗一次诗人激励施展恶言相加。',
  },
  {
    slug: 'noble', name: '贵族', englishName: 'Noble',
    description: '佩戴面具的附赠动作中可授予诗人激励；佩戴期间持有你的激励骰的生物在D20检定失败时可掷两次激励骰取高值。',
  },
]

export const personaOwnedOptions: readonly RuleOption[] = personaMaskDefinitions.map((mask) => ({
  id: `tp-vss-bard-persona-owned-${mask.slug}`,
  name: mask.name,
  englishName: mask.englishName,
  description: mask.description,
  status: 'selectable',
  sourceIds,
}))

export const personaWornOptions: readonly RuleOption[] = personaMaskDefinitions.map((mask) => ({
  id: `tp-vss-bard-persona-worn-${mask.slug}`,
  name: mask.name,
  englishName: mask.englishName,
  description: mask.description,
  status: 'selectable',
  sourceIds,
  requiredOptionIds: [`tp-vss-bard-persona-owned-${mask.slug}`],
  ...(mask.alwaysPreparedSpellIdsByLevel ? { alwaysPreparedSpellIdsByLevel: mask.alwaysPreparedSpellIdsByLevel } : {}),
}))
