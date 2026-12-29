import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const cases = [
  ["mourningsteel-ghost-candle","哀钢幽烛","Mourningsteel Ghost Candle","required","每个黄昏"],
  ["night-owls-half-moon-spectacles","夜枭半月眼镜","Night Owl's Half-Moon Spectacles","required","30尺"],
  ["no-stones","殚晶","No-Stones","none","DC 15"],
  ["shadow-weavers-guise","织影者斗篷","Shadow Weaver's Guise","conditional","舞光术"],
  ["sir-varions-mantle","瓦里昂爵士的斗篷","Sir Varion's Mantle","required","2天"],
  ["snake-charmers-flute","魅蛇长笛","Snake Charmer's Flute","required","50%"],
  ["stonemasons-companion","石匠伴侣","Stonemason's Companion","none","10金币"],
  ["stuffy-familiar","毛绒魔宠娃娃","Stuffy Familiar","none","永久遣散"],
  ["thomass-dimensional-trousers","托马斯的次元裤","Thomas's Dimensional Trousers","none","30天"],
  ["vain-virtuosos-violin","虚荣演奏家的小提琴","Vain Virtuoso's Violin","conditional","无视抗性与免疫"],
  ["wisp-cloak","缕烟斗篷","Wisp Cloak","required","DC 13"],
] as const

describe('§5152 狮鹫非普通索引后11项', () => {
  it.each(cases)('%s 字段与核验规则', (slug, name, englishName, attunement, evidence) => {
    const item = griffinWondrousItems2014.find(item => item.id === 'equipment-2014-tp-gsb2-' + slug)
    expect(item).toMatchObject({ name, englishName, ruleset: '5e-2014', rarity: 'uncommon', status: 'index-only', attunement, magicItemCategory: 'wondrous', sourceIds: ['tp-griffin-saddlebag2-index'] })
    expect(item?.description).toContain(evidence)
    expect(item?.armorClassBonus).toBeUndefined()
  })
  it('固定重量与总数', () => {
    expect(griffinWondrousItems2014.find(item => item.id.endsWith('thomass-dimensional-trousers'))?.weightLb).toBe(1)
    expect(griffinWondrousItems2014.filter(item => item.status === 'index-only' && item.rarity === 'uncommon')).toHaveLength(22)
  })
})
