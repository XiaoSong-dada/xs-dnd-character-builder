import { describe, expect, it } from 'vitest'
import { griffinWondrousItems2014 } from '@/rules/data/third-party-items-griffin-wondrous-2014'

const cases = [
  ["anglers-worldly-fisher","渔翁的钓世竿","Angler's Worldly Fisher","none","wondrous","随机水域"],
  ["astronomers-boon","演星术之恩惠","Astronomer's Boon","none","wondrous","军鼓3星"],
  ["bloodmire-phiale","血污酒碗","Bloodmire Phiale","none","wondrous","8盎司"],
  ["clockwork-mend-a-pillar","发条修补毛虫","Clockwork Mend-A-Pillar","none","wondrous","2d6"],
  ["eyes-of-the-beheld","观目之眼","Eyes of the Beheld","none","wondrous","同套同位面"],
  ["forgekeepers-spark","锻炉火花","Forgekeeper's Spark","none","wondrous","d20达15"],
  ["griffon-component-pack","狮鹫材料包","Griffon Component Pack","none","wondrous","DM可裁量"],
  ["headdress-of-the-serpent-king","蛇王头冠","Headdress of the Serpent King","required","wondrous","摘下仍在"],
  ["hideaway-vase","藏身之瓶","Hideaway Vase","none","wondrous","DC 25"],
  ["locket-of-the-stolen-heart","窃心之坠","Locket of the Stolen Heart","required","wondrous","DC 13"],
  ["medusan-signet","美杜莎玺戒","Medusan Signet","required","ring","2d6+3"],
] as const

describe('§5152 狮鹫非普通索引前11项', () => {
  it.each(cases)('%s 字段与核验规则', (slug, name, englishName, attunement, magicItemCategory, evidence) => {
    const item = griffinWondrousItems2014.find(item => item.id === 'equipment-2014-tp-gsb2-' + slug)
    expect(item).toMatchObject({ name, englishName, ruleset: '5e-2014', rarity: 'uncommon', status: 'index-only', attunement, magicItemCategory, sourceIds: ['tp-griffin-saddlebag2-index'] })
    expect(item?.description).toContain(evidence)
    expect(item?.armorClassBonus).toBeUndefined()
  })
  it('固定重量', () => {
    expect(griffinWondrousItems2014.find(item => item.id.endsWith('clockwork-mend-a-pillar'))?.weightLb).toBe(1)
    expect(griffinWondrousItems2014.find(item => item.id.endsWith('hideaway-vase'))?.weightLb).toBe(15)
  })
})
