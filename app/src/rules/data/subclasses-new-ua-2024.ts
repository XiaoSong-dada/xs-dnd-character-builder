import type { RuleOption, SubclassFeature, SubclassRule } from '@/types/rules'

const source = (slug: string) => ['source-2024-ua-' + slug]
const prepared = (spells: Record<number, string>) => Object.fromEntries(Object.entries(spells)
  .map(([level, list]) => [level, list.split(' ').map(s => 'spell-2024-' + s)]))
const die = (ability: 'con' | 'wis' | 'cha', recovery: 'long-rest' | 'short-rest' = 'long-rest') =>
  ({ recovery, maxFromAbility: { ability, minimum: 1 } })
const once = (recovery: 'long-rest' | 'short-rest' = 'long-rest') => ({ recovery, maxByLevel: Array(20).fill(1) })
const pick = (labels: Record<string, string>) => ({ requiresChoice: true, optionIds: Object.keys(labels), optionLabels: labels })
const free = (slug: string, ability: 'cha' | 'int', minimumLevel: number) => ({
  spellId: 'spell-2024-' + slug, ability, minimumLevel, freeCastings: 1, recovery: 'long-rest' as const,
})
function f(level: number, name: string, englishName: string, description: string, fields: Partial<SubclassFeature> = {}) {
  return { level, name, englishName, description, ...fields }
}
function ua(book: string, parent: string, slug: string, name: string, englishName: string, summary: string,
  features: ReturnType<typeof f>[], spells: Record<number, string> = {}, unarmoredDefense?: SubclassRule['unarmoredDefense']): SubclassRule {
  const id = 'subclass-2024-ua-' + parent + '-' + slug
  const sourceIds = source(book)
  return {
    id, name, englishName, summary, sourceIds, classId: 'class-2024-' + parent, ruleset: '5e-2024',
    selectionLevel: 3, status: 'selectable', availability: 'player', unarmoredDefense, alwaysPreparedSpellIdsByLevel: prepared(spells),
    features: features.map(feature => ({
      id: id + '-' + feature.englishName.toLowerCase().replace(/[^a-z]+/g, '-'), subclassId: id, sourceIds,
      kind: 'passive', status: 'selectable', summary: feature.description, ...feature,
    })),
  }
}
export const primordialOptions: readonly RuleOption[] = ([
  ['air', '气', '雷鸣', 'feather-fall shatter', 'fly', 'freedom-of-movement', 'steel-wind-strike'],
  ['earth', '土', '强酸', 'entangle knock', 'plant-growth', 'vitriolic-sphere', 'wall-of-stone'],
  ['fire', '火', '火焰', 'burning-hands heat-metal', 'fireball', 'wall-of-fire', 'flame-strike'],
  ['water', '水', '寒冷', 'alter-self ice-knife', 'water-walk', 'control-water', 'cone-of-cold'],
] as const).map(([slug, name, damage, a, b, c, d]) => ({
  id: 'ua-primordial-' + slug, name, description: '节点造成' + damage + '伤害，10 级起获得对应抗性。', status: 'selectable',
  sourceIds: source('villainous-2'), alwaysPreparedSpellIdsByLevel: prepared({ 3: a, 5: b, 7: c, 9: d }),
}))

export const newUaSubclasses: readonly SubclassRule[] = [
  // §371。§368–370 的三项修订统一采用 §376–378。
  ua('villainous-1', 'cleric', 'pestilence', '瘟疫领域', 'Pestilence Domain', '传播瘟疫，借敌人的衰亡扩大侵染。', [
    f(3, '枯萎织者', 'Blight Weaver', '抵抗暗蚀和毒素伤害，免疫疾病。牧师法术和特性造成的暗蚀与毒素伤害可以互换。'),
    f(3, '瘟疫领域法术', 'Pestilence Domain Spells', '按牧师等级始终准备领域法术。'),
    f(3, '瘟疫祝福', 'Plague Blessing', '魔法动作消耗一次引导神力，自己或接触的自愿生物获得一分钟 5 尺光环。选定目标回合开始体质豁免失败则力竭加一，最多感知调整值级，至少一级。', { kind: 'action' }),
    f(6, '瘟疾爆发', 'Virulent Burst', '敌人归零时反应，10 尺内指定生物体质豁免失败则短暂失能并停止移动，或受 3d6 暗蚀或毒素伤害。敌人有力竭时范围翻倍。', { kind: 'reaction', resource: die('wis') }),
    f(17, '祸害形态', 'Vermin Form', '附赠动作化作虫群十分钟，可重叠空间、攀爬并抵抗钝穿挥。接触敌人每回合至多造成感知调整值伤害。五环以上法术位可重置。', { kind: 'bonus-action', resource: once() }),
  ], { 3: 'detect-poison-and-disease ray-of-sickness ray-of-enfeeblement protection-from-poison', 5: 'stinking-cloud vampiric-touch', 7: 'blight giant-insect', 9: 'contagion insect-plague' }),
  ua('villainous-3', 'druid', 'titan', '泰坦结社', 'Circle of the Titan', '消耗荒野变形化为泰坦，形态数据手动替换。', [
    f(3, '泰坦结社法术', 'Circle of the Titan Spells', '按德鲁伊等级始终准备结社法术。'),
    f(3, '泰坦形态', 'Titan Form', '每次荒野变形可选巨兽、海怪或异虫。5 级可撕裂两次，6 和 12 级各增加一枚伤害骰。'),
    f(6, '骇人冲击', 'Dire Impact', '撕裂可改为强酸、寒冷、火焰、闪电或雷鸣。每轮一次，移动消耗至少一半移动力后可令 15 尺内体质豁免失败者倒地。'),
    f(10, '原初灾厄', 'Primal Havoc', '空间允许可变巨型，免除部分天然困难地形惩罚。巨型以上形态可消耗法术位，AC 加上环阶一半向上取整。'),
    f(14, '饕餮食欲', 'Monstrous Appetite', '空间允许可变超巨型。巨型以上每轮一次撕裂命中时可擒抱，逃脱 DC 等于法术豁免 DC。'),
  ], { 3: 'thaumaturgy thunderwave enlarge-reduce', 5: 'fear', 7: 'fire-shield', 9: 'destructive-wave' }),
  ua('villainous-3', 'fighter', 'hell-knight', '地狱骑士', 'Hell Knight', '以狱铸武器制造持续创伤。', [
    f(3, '罪恶馈赠', 'Diabolical Gift', '可看清 120 尺内的魔法及非魔法黑暗和微光，学习炼狱语，已掌握则改选另一语言。选一项技能熟练。', { ...pick({ 'skill-deception': '欺瞒', 'skill-performance': '表演', 'skill-sleight-of-hand': '巧手' }), grantsChosenSkillProficiency: true, languageChoices: 1 }),
    f(3, '狱铸武器', 'Hell-Forged Weapon', '攻击动作时为武器注能，在寒冷、火焰、暗蚀中指定一种，可随攻击改用该伤害。'),
    f(3, '炼狱创伤', 'Infernal Wound', '狱铸武器命中追加 1d6，并使目标每回合开始受 1d6，持续一分钟，治疗或动作止血可提前终止。', { resource: die('con', 'short-rest') }),
    f(7, '进阶创伤', 'Advanced Wound', '每轮至多一次为创伤骰追加一种强化，掷出 6 还触发魔鬼之运。'),
    f(7, '炼狱装备', 'Infernal Equipment', '重甲抗性依休息时选择的元素手动结算，创伤骰的 1 可视为 6。'),
    f(10, '地狱火爆发', 'Hellfire Surge', '持狱铸武器使用动作如潮时，20 尺光环内的创伤持续伤害临时改掷两骰。'),
    f(15, '魔鬼之厄', 'Devil’s Misfortune', '创伤者命中你时，反应取消重击并减免一枚创伤骰伤害，掷 6 追加，最多三枚。', { kind: 'reaction' }),
    f(18, '炼狱契约', 'Infernal Bargain', '下回合前创伤骰三次出 6 获英雄激励。可用其强制 120 尺内可见者重掷，成功恢复一次不屈或回气，失败失去 3d6 加职业等级的生命。'),
  ]),
  ua('villainous-3', 'sorcerer', 'demonic', '恶魔术法', 'Demonic Sorcery', '以先天术法打开深渊裂口。', [
    f(3, '深渊溃缺', 'Abyssal Rupture', '先天术法创造可移动的 10 尺半径裂口，启动时或期间以附赠动作鞭击拖拽或尖啸恐吓。'),
    f(3, '恶魔法术', 'Demonic Spells', '按术士等级始终准备恶魔法术。'),
    f(6, '深渊界域', 'Abyssal Realm', '回合内魔法动作或附赠动作消耗术法点时，可为自身 10 尺光环或裂口附加位面效应，手动结算。'),
    f(14, '深渊导能', 'Abyssal Conduit', '始终准备邪魔召唤术。选择恶魔可免专注，持续一分钟，召唤物在裂口内攻击具有优势。'),
    f(18, '深渊爆发', 'Abyssal Explosion', '魔法动作，30 尺半径内体质豁免失败者失能至你下回合开始，非邪魔另受 8d6 力场。消耗 7 术法点可重置。', { kind: 'action', resource: once() }),
  ], { 3: 'bane dissonant-whispers spike-growth web', 5: 'bestow-curse dispel-magic', 7: 'giant-insect hallucinatory-terrain', 9: 'contact-other-plane modify-memory', 14: 'summon-fiend' }),
  // §381–383
  ua('villainous-2', 'monk', 'venom', '猛毒武者', 'Warrior of the Venom', '以功力淬毒，毒素可改为强酸。', [
    f(3, '淬毒武器', 'Envenom Weapon', '回合开始消耗 1 点功力为武僧武器淬毒，持续一分钟或直至造成伤害。选择减速或追加两枚武艺骰毒素伤害。'),
    f(3, '猛毒武库', 'Potent Arsenal', '获得一套毒药工具与熟练，八小时制作基础毒药。武僧武器与特性造成的毒素可改强酸。'),
    f(6, '毒物之触', 'Toxic Touch', '魔法动作消耗 1 点功力，接触目标体质豁免失败则中毒一分钟，并选择魅惑、昏睡或禁止说谎。', { kind: 'action' }),
    f(11, '炼毒大师', 'Toxic Refiner', '免疫毒素伤害，遭遇毒素伤害时强化淬毒一枚武艺骰，吞毒恢复一枚武艺骰生命。'),
    f(11, '剧毒之血', 'Toxic Blood', '近战命中你的攻击者受 1d6 毒素伤害，浴血时改用武艺骰。'),
    f(17, '致幻吐息', 'Hallucinogenic Breath', '消耗 2 点功力替换一次攻击，30 尺内可见生物体质豁免失败受三枚武艺骰毒素伤害并恐慌逃离，成功只受半伤。'),
  ]),
  ua('villainous-2', 'barbarian', 'lament', '挽歌道途', 'Path of Lament', '用狂暴与哀嚎震慑敌人。', [
    f(3, '女妖怒嚎', 'Banshee’s Wail', '启动或处于狂暴时用附赠动作怒嚎。指定目标体质豁免失败则受狂暴伤害加值枚 d12 心灵伤害并耳聋一分钟，成功仅半伤。可消耗一次狂暴恢复全部次数。', { kind: 'bonus-action', resource: die('con') }),
    f(6, '冥灵共语', 'Commune with the Dead', '以感知施展死者交谈，仅限仪式，手动施展。'),
    f(6, '骇人打击', 'Horrifying Strike', '每回合一次，狂暴中力量攻击命中可令感知豁免失败者恐慌至你下回合开始。DC 为 8 加体质调整值和熟练加值。'),
    f(10, '彼岸之殇', 'Otherworldly Anguish', '无法被附身，狂暴中抵抗寒冷与暗蚀。怒嚎豁免失败且生命不超过职业等级两倍时直接归零。'),
    f(14, '悲骸形态', 'Sorrow Form', '激活狂暴时可成为亡灵一分钟，免疫魅惑、恐慌和新增力竭。骇人打击豁免失败者受 2d10 暗蚀，你恢复等量生命。', { resource: once() }),
  ]),
  ua('villainous-2', 'warlock', 'primordial', '原初宗主', 'Primordial Patron', '选择一种元素，升级时可以改选。', [
    f(3, '元素节点', 'Elemental Node', '魔法动作在 60 尺内创造 5 尺半径节点一分钟，附赠动作可移动 30 尺。敏捷豁免失败受 1d6 元素伤害，成功半伤，每回合一次。6 和 14 级各加 1d6。契约位可重置。', { ...pick(Object.fromEntries(primordialOptions.map(o => [o.id, o.name]))), resource: once('short-rest'), kind: 'choice' }),
    f(3, '元素法术', 'Elemental Spells', '始终准备原初法术及对应元素法术。'),
    f(6, '元素庇护所', 'Elemental Haven', '节点内 AC 临时加魅力调整值，至少一。可用附赠动作传送至节点或临近空位，计数仅用于传送。', { kind: 'bonus-action', resource: die('cha') }),
    f(10, '原始庇佑', 'Primeval Protection', '获得所选伤害抗性，在节点内改为免疫。节点半径扩大至 10 尺。'),
    f(14, '元素先驱', 'Elemental Harbinger', '节点持续一小时，节点内消耗契约位可将附近力量豁免失败者拉近 15 尺。节点内可免费施展异界誓盟，手记 2d4 次长休后恢复。'),
  ], { 3: 'chromatic-orb darkvision', 5: 'elemental-weapon', 7: 'summon-elemental', 9: 'commune-with-nature' }),
  // §385、386、388
  ua('underdark-1', 'wizard', 'imaskarcanist', '伊玛斯卡奥术师', 'Imaskarcanist', '消耗生命骰强化盟友，编织光耀法术。', [
    f(3, '暗耀专家', 'Unlight Adept', '强酸、寒冷、火焰、闪电或雷鸣法术伤害可改光耀，法术微光变为明亮光照。'),
    f(3, '暗耀激化', 'Unlight Invigoration', '附赠动作消耗一或两枚生命骰，30 尺内可见自愿者获骰值加智力调整值的临时生命，存续期间力量检定有优势并发光。', { kind: 'bonus-action' }),
    f(6, '暗耀复原', 'Unlight Restoration', '附赠动作消耗一或两枚生命骰治疗 30 尺内可见者，两枚时可改为结束目盲、耳聋、麻痹或中毒之一。', { kind: 'bonus-action' }),
    f(10, '地渊伊玛斯卡之秘', 'Secrets of Deep Imaskar', '抵抗光耀，法术无视光耀抗性。魔法动作快速同调一次。另可免材料按最高法师环阶免费施展守卫刻纹，替换旧刻纹。', { resource: once(), grantedSpells: [free('glyph-of-warding', 'int', 10)] }),
    f(14, '暗耀之劫', 'Doom of Unlight', '法术造成光耀伤害时反应诅咒，体质豁免失败者每回合开始受角色等级的光耀伤害，攻击它具有优势。归零爆炸与解除手动结算，六环以上法术位可重置。', { kind: 'reaction', resource: once() }),
  ], { 10: 'glyph-of-warding' }),
  ua('underdark-1', 'rogue', 'house-agent', '家族特工', 'House Agent', '借家族徽记与社交技巧渗透敌营。', [
    f(3, '忠诚考验', 'Loyalty Test', '与 DM 商定取得家族信任的往事。'),
    f(3, '家族徽记', 'House Insignia', '持有徽记时以魅力施法，掌握交友术，寻获魔宠仅可仪式召唤蜘蛛。3、5、9 级依次获得每天各一次的徽记法术。', { grantedSpells: [free('charm-person', 'cha', 3), free('suggestion', 'cha', 5), free('hypnotic-pattern', 'cha', 9)] }),
    f(3, '迷人风采', 'Charming Presence', '附赠动作可执行影响，获得一项社交技能熟练。', { ...pick({ 'skill-deception': '欺瞒', 'skill-intimidation': '威吓', 'skill-performance': '表演', 'skill-persuasion': '游说' }), grantsChosenSkillProficiency: true }),
    f(9, '背刺', 'Backstab', '攻击 5 尺内友好或被魅惑者有优势。对这类目标可花费 4d6 诡诈打击使其震慑至你下回合开始。'),
    f(13, '渗透搭档', 'Infiltration Partner', '蜘蛛魔宠获得 120 尺黑暗视觉和 30 尺真实视觉，召唤或休息后可获职业等级的临时生命。'),
    f(13, '巧舌如簧', 'Silver Tongue', '敌对态度不再使你的影响魅力检定有劣势。'),
    f(17, '精妙操纵者', 'Subtle Manipulator', '花费 5d6 诡诈打击可魅惑感知豁免失败者一分钟，受伤可重试。交友术可用附赠动作，魅惑法术结束后目标无从察觉。'),
  ]),
  ua('underdark-1', 'barbarian', 'unlight', '暗耀道途', 'Path of Unlight', '狂暴时发出暗耀，反伤并致盲敌人。', [
    f(3, '光耀狂暴', 'Radiant Rage', '狂暴时发出 20 尺明亮光照，近战命中你的生物受狂暴伤害加值的光耀伤害。'),
    f(6, '暗耀启示', 'Unlight Revelation', '获得察觉熟练与专精，狂暴时在明亮光照半径内具有盲视。', { skillExpertise: ['skill-perception'] }),
    f(10, '暗耀晕染', 'Harbinger of Unlight', '凶蛮打击可改光耀，新增感染选项，每回合开始受 1d6 光耀，回合结束体质豁免可终止，至多一分钟。'),
    f(14, '闪耀狂暴', 'Brilliant Rage', '狂暴光照改为 30 尺。附赠动作使范围内指定生物体质豁免失败受 1d12 光耀并目盲至你下回合结束，成功仅半伤。可用一次狂暴重置。', { kind: 'bonus-action', resource: once() }),
  ]),
  // §390、391、397。§392–396 物种仍引用原幽暗地域二期来源。
  ua('underdark', 'sorcerer', 'faerzress', '幽辉术法', 'Faerzress Sorcery', '利用幽辉干预传送与预言。', [
    f(3, '幽辉法术', 'Faerzress Spells', '按术士等级始终准备幽辉法术。'),
    f(3, '幽辉之域', 'Faerzress Zone', '消耗 3 术法点创造持续 24 小时的幽辉区域，连续 365 日在同处维持可永久存在。'),
    f(3, '幽辉免疫', 'Immunity to Faerzress', '忽略幽辉对自己预言和传送的干扰。'),
    f(6, '幽辉亲和', 'Faerzress Affinity', '获得闪电抗性与 60 尺彩色黑暗视觉，已有则延长 30 尺。昏暗视觉察觉有优势，幽辉免疫扩展至 30 尺盟友。'),
    f(14, '幽辉法术', 'Faerzress Spell', '消耗 1 术法点使一名法术豁免失败者一分钟内不能传送或施展预言法术，抵抗预言时有劣势。'),
    f(14, '幽辉跃步', 'Faerzress Step', '始终准备传送术，长休免费施展一次，可在对应熟悉度范围内选结果。', { grantedSpells: [free('teleport', 'cha', 14)] }),
    f(18, '幽辉形态', 'Faerzress Form', '启动先天术法时可化为幽辉一分钟，悬浮飞行、穿越物件并抵抗除力场与心灵外的伤害。消耗 7 术法点可重置。', { resource: once() }),
  ], { 3: 'faerie-fire witch-bolt magic-weapon misty-step', 5: 'nondetection sending', 7: 'arcane-eye stone-shape', 9: 'passwall scrying', 14: 'teleport' }),
  ua('underdark', 'druid', 'spores', '孢子结社', 'Circle of the Spores', '借助真菌共生、感染尸骸并扩散孢子。', [
    f(3, '结社法术', 'Circle Spells', '按德鲁伊等级始终准备结社法术。'),
    f(3, '孢子环绕', 'Halo of Spores', '心灵感应增加 10 尺。反应感染 10 尺内目标，体质豁免失败受 1d4 暗蚀，成功则下次攻击劣势。6、10、14 级依次改 d6、d8、d10。', { kind: 'reaction' }),
    f(3, '一体共生', 'Symbiotic Entity', '附赠动作消耗一次荒野变形，获得职业等级四倍的临时生命。十分钟内孢子伤害加一骰，近战或徒手每回合一次追加 1d6 暗蚀。', { kind: 'bonus-action' }),
    f(6, '真菌感染', 'Fungal Infestation', '10 尺内小型或中型野兽或类人死亡时，反应将其活化为 1 生命丧尸一小时，共生中可转移临时生命。', { kind: 'reaction', resource: die('wis') }),
    f(10, '孢子爆发', 'Explosive Burst', '自己创造的亡灵死亡时，10 尺内指定生物体质豁免失败受 2d8 暗蚀，成功半伤。'),
    f(14, '真菌之躯', 'Fungal Body', '免疫目盲、耳聋、恐慌和中毒，未失能时重击视为普通命中。昏迷时孢子可操控移动避险。'),
  ], { 3: 'chill-touch charm-person blindness-deafness', 5: 'animate-dead', 7: 'confusion', 9: 'contagion' }),
  ua('underdark', 'cleric', 'freedom', '自由领域', 'Freedom Domain', '保护盟友的行动自由与意志。', [
    f(3, '自由领域法术', 'Freedom Domain Spells', '按牧师等级始终准备领域法术。'),
    f(3, '召引自由', 'Invoke Liberty', '魔法动作消耗一次引导神力，30 尺内盟友可终止恐慌、受擒、麻痹或束缚之一并用反应安全移动。9 级可选魅惑与石化。', { kind: 'action' }),
    f(3, '无拘优雅', 'Unencumbered Grace', '无甲时基础 AC 为 10 加敏捷和感知调整值，可持盾。获得特技熟练，已熟练改为专精。', { skillProficiencyOrExpertise: ['skill-acrobatics'] }),
    f(6, '势不可挡', 'Unstoppable', '忽略困难地形，获得敏捷豁免熟练，已有时手动改选一项未熟练的豁免。', { savingThrowProficiency: 'dex' }),
    f(17, '自由之化身', 'Avatar of Freedom', '附赠动作产生十分钟 30 尺光环。盟友进入或回合开始速度加 30 尺，光环内忽略困难地形且敏捷检定有优势。', { kind: 'bonus-action', resource: once('short-rest') }),
  ], { 3: 'expeditious-retreat jump knock misty-step', 5: 'fly gaseous-form', 7: 'dimension-door freedom-of-movement', 9: 'passwall tree-stride' }, { ability: 'wis', allowsShield: true }),
]
