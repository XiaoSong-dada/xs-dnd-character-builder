import { describe, expect, it } from 'vitest'
import { getRulesRepository } from '@/rules/repositories'
import { getSpellFreeCastings } from '@/rules/spellcasting'
import { applyResourceChange, applyRestRecovery, getResourceUsed, listSessionResources } from '@/rules/session-resources'
import { createInitialSessionState } from '@/rules/session-state'
import type { RulesRepository } from '@/types/rules'
import { draft2024 } from '../fixtures/draft-2024'

const base = getRulesRepository('5e-2024')
const subclassId = 'subclass-2024-tp-cbt-bard-drama'
const featureId = 'tp-cbt-bard-drama-one-life-many-roles'
const raceId = 'species-2024-human'
const spell = 'spell-2024-disguise-self'
const speciesSpell = 'spell-2024-detect-magic'
const fixedKey = `${featureId}:${spell}`
const speciesKey = `${raceId}:${speciesSpell}`
const draft = draft2024({ classId: 'class-2024-bard', subclassId, raceId, targetLevel: 3, enabledSourceIds: ['source-2024-tp-cthulhu-torchlight'] })

function fixtureRepository(partial: boolean): RulesRepository {
  const subclass = base.getSubclass(subclassId)
  const race = base.getRace(raceId)
  if (!subclass || !race) throw new Error('缺少测试规则锚点')
  return {
    ...base,
    getSubclass: id => id === subclassId ? { ...subclass, features: subclass.features.map(feature => feature.id === featureId ? {
      ...feature, grantedSpells: [{ spellId: spell, freeCastings: 3, recovery: 'short-rest', ability: 'cha', ...(partial ? { shortRestRecovery: 1 } : {}) }],
    } : feature) } : base.getSubclass(id),
    getRace: id => id === raceId ? { ...race, spellGrants: [{ spellId: speciesSpell, minimumLevel: 1, freeCastings: 3, recovery: 'short-rest', ability: 'wis', castingLevel: 1,
      ...(partial ? { shortRestRecovery: 1 } : {}) }] } : base.getRace(id),
  }
}

describe('固定免费施法部分短休恢复字段', () => {
  it('特性与物种固定授予均透传短休恢复次数，长休全恢复', () => {
    const repository = fixtureRepository(true)
    const grants = getSpellFreeCastings(draft, repository)
    expect(grants.find(grant => grant.sourceId === featureId)).toMatchObject({ count: 3, recovery: 'short-rest', shortRestRecovery: 1 })
    expect(grants.find(grant => grant.sourceId === raceId)).toMatchObject({ count: 3, recovery: 'short-rest', shortRestRecovery: 1, castingLevel: 1 })
    const pools = listSessionResources(draft, {}, repository)
    expect(pools.find(pool => pool.id === fixedKey)).toMatchObject({ max: 3, shortRestRecovery: 1 })
    expect(pools.find(pool => pool.id === speciesKey)).toMatchObject({ max: 3, shortRestRecovery: 1, castingLevel: 1 })
    const spent = [fixedKey, speciesKey].reduce((state, id) => applyResourceChange(state, id, 3, 3).state, createInitialSessionState(draft.id, 10))
    const short = applyRestRecovery(spent, pools, 'short-rest')
    expect([fixedKey, speciesKey].map(id => getResourceUsed(short, id))).toEqual([2, 2])
    const long = applyRestRecovery(short, pools, 'long-rest')
    expect([fixedKey, speciesKey].map(id => getResourceUsed(long, id))).toEqual([0, 0])
  })

  it('旧固定免费施法没有字段时保持短休全部恢复', () => {
    const repository = fixtureRepository(false)
    const grants = getSpellFreeCastings(draft, repository)
    expect(grants.find(grant => grant.sourceId === featureId)?.shortRestRecovery).toBeUndefined()
    expect(grants.find(grant => grant.sourceId === raceId)?.shortRestRecovery).toBeUndefined()
    const pools = listSessionResources(draft, {}, repository)
    const spent = [fixedKey, speciesKey].reduce((state, id) => applyResourceChange(state, id, 3, 3).state, createInitialSessionState(draft.id, 10))
    const short = applyRestRecovery(spent, pools, 'short-rest')
    expect([fixedKey, speciesKey].map(id => getResourceUsed(short, id))).toEqual([0, 0])
  })
})
