import type { FeatRule, RuleOption } from '@/types/rules'

// §374、379 同属 Revisited（第三期）。§383 两种祈唤仅要求魔契师等级，无宗主限制。
const third = ['source-2024-ua-villainous-3']
const second = ['source-2024-ua-villainous-2']
const boonChoice = {
  id: 'ability', title: '属性提升', description: '一项属性加 1，上限 30。', minSelections: 1, maxSelections: 1,
  optionIds: ['str', 'dex', 'con', 'int', 'wis', 'cha'].map(key => 'feat-bonus-' + key + '-1'), abilityBonus: 1, abilityCap: 30,
}
function feat(slug: string, name: string, englishName: string, text: string): FeatRule {
  const boon = slug.startsWith('boon-')
  const description = (boon ? '任选一项属性加 1，上限 30。' : '') + text
  return {
    id: 'feat-2024-ua-' + slug, name, englishName, description, detail: description, status: 'selectable',
    sourceIds: third, tags: [], ruleset: '5e-2024', category: boon ? 'epic-boon' : 'origin',
    ...(boon ? { prerequisite: { minimumLevel: 19 }, choices: [boonChoice] } : {}),
  }
}
export const villainousFeats: readonly FeatRule[] = [
  feat('atoners-grace', '赎罪者恩典', "Atoner's Grace", '敌对态度不再使影响对方的魅力检定有劣势。撤离或影响时可令 5 尺内所选生物在你下回合前的下次属性检定或豁免有优势。'),
  feat('raised-by-cultist', '邪教育成者', 'Raised by Cultist', '进入浴血时可反应获得英雄激励。5 尺内盟友维持专注时，可反应让该次体质豁免有优势。'),
  feat('trapper', '陷阱大师', 'Trapper', '研究调查有优势。行军察觉与求生快速时不受劣势，中速时有优势。可用附赠动作布置捕猎陷阱，并给避开与挣脱 DC 加熟练加值。'),
  feat('underhand', '阴招黑手', 'Underhand', '投先攻后可移动 10 尺。有空手且至多比你大一级的敌人对你借机攻击失手时，可反应令其倒地。'),
  feat('boon-of-the-bandit-king', '匪帮罪王之恩惠', 'Boon of the Bandit King', '扒窃巧手有优势，成功后可使目标自愿交物并魅惑一分钟，受伤提前结束，此魅惑每短休一次。离开触及不会引发借机攻击。'),
  feat('boon-of-the-cleansed-heart', '澄净圣心之恩惠', 'Boon of the Cleansed Heart', '可免法术位施展驱逐善恶，禁用驱离功能。免疫暗蚀，未失能时原本将受暗蚀伤害可令周围 10 尺内指定生物受 2d8 光耀。'),
  feat('boon-of-the-hunters-eye', '猎手明目之恩惠', "Boon of the Hunter's Eye", '打算击晕时若伤害后目标剩余生命不超过 20，可直接归零。投先攻时可得知一个可见生物的抗性、免疫与易伤。'),
  feat('boon-of-unwavering-devotion', '笃信不疑之恩惠', 'Boon of Unwavering Devotion', '抵抗附身或视觉幻象自动成功，视觉幻象透明。目标对你效应的感知豁免成功时可反应强制重掷，投先攻或休息后恢复。'),
]
const elements = [['acid', '强酸'], ['cold', '寒冷'], ['fire', '火焰'], ['lightning', '闪电'], ['thunder', '雷鸣']] as const
const overflow = 'invocation-2024-ua-elemental-overflow-'
const transmutation = 'invocation-2024-ua-elemental-transmutation-'
export const elementalInvocations: readonly RuleOption[] = elements.flatMap(([slug, type]): RuleOption[] => [
  { id: overflow + slug, name: '元素满溢 · ' + type, englishName: 'Elemental Overflow', minimumLevel: 5, sourceIds: second,
    status: 'selectable', description: '施展能造成' + type + '伤害的法术后，至下回合结束，5 尺内近战命中你的生物受 1d4 ' + type + '伤害。可复选不同元素。' },
  { id: transmutation + slug, name: '元素转化 · ' + type, englishName: 'Elemental Transmutation', minimumLevel: 2, sourceIds: second,
    status: 'selectable', description: '每回合一次，将强酸、寒冷、火焰、闪电或雷鸣伤害改为' + type + '。只能选一种转化。' },
])
export function conflictingElementalInvocations(ids: readonly string[]): boolean {
  const keys = ids.filter(id => id.startsWith(overflow) || id.startsWith(transmutation)).map(id => id.startsWith(transmutation) ? transmutation : id)
  return new Set(keys).size < keys.length
}
