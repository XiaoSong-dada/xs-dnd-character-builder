import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const get = (slug: string) => griffinWondrousItems2014.find(entry => entry.id === 'equipment-2014-tp-gsb2-' + slug)

describe('A06 §5149 狮鹫极珍稀奇物索引末十一件', () => {
  it.each([
    ['helm-of-the-broken-dragon', 'conditional', ['心灵伤害及感知豁免', '重试原吐息DC']],
    ['horn-of-the-wild-hunt', 'required', ['AC14、37生命值', 'DC15敏捷', '4d10力场']],
    ['hourglass-of-slumber', 'none', ['黄昏回1d3', '20减一半伤害（最低10）', '第三次失败醒来']],
    ['hydra-charm', 'required', ['五个独立长休恢复效益', '若降至0而未直接死亡则改为1', '免除斩首']],
    ['instrument-of-roses-and-thorns', 'conditional', ['同面数衰弱骰', '再受6d6暗蚀']],
    ['lady-phantasmas-material-anchor', 'none', ['34船员及5高级船员', '黄昏返回', '超过24小时']],
    ['mourningsteel-demi-gauntlets', 'required', ['无视暗蚀抗性', '至多五环', '已专注后者则无需再耗']],
    ['ogramaus-graveyard', 'conditional', ['延长复活时限', '15尺内', '再次创造后毁坏']],
    ['tome-of-advanced-fighting-styles', 'none', ['6天内48小时', '普通触及+5尺', '100年才恢复']],
    ['vyras-broken-path', 'conditional', ['+3长弓', '不知位置、数量或身份', '黎明恢复']],
    ['wraps-of-the-restless', 'required', ['近战法攻+7', '1d6钝击及2d8暗蚀', '每骰两掷取低']],
  ] as const)('%s 正确同版索引与摘要', (slug, attunement, facts) => {
    const item = get(slug)
    expect(item).toMatchObject({ ruleset: '5e-2014', rarity: 'very-rare', status: 'index-only', magicItemCategory: 'wondrous', sourceIds: ['tp-griffin-saddlebag2-index'], attunement })
    for (const fact of facts) expect(item?.description).toContain(fact)
  })

  it('核对重量及无法以当前恢复字段表达的黄昏边界', () => {
    expect(get('ogramaus-graveyard')?.weightLb).toBe(1)
    expect(get('hourglass-of-slumber')?.magicItemUsage).toEqual({ charged: true, consumable: false, recovery: [] })
    expect(get('hydra-charm')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: ['long-rest'] })
    expect(get('vyras-broken-path')?.magicItemUsage).toEqual({ charged: false, consumable: false, recovery: ['dawn'] })
  })
})
