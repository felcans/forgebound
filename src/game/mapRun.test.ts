import { describe, expect, it } from 'vitest'
import { createStarterState } from './catalog'
import { MAPS } from './maps'
import { chooseMapReward, startMapRun, updateMapRunCombat } from './mapRun'

describe('map runs', () => {
  const deck = createStarterState(() => 0.5).cards

  it('starts the test map with a shuffled five-card hand and three energy', () => {
    const run = startMapRun(MAPS[0].id, deck, () => 0.5)

    expect(MAPS).toHaveLength(1)
    expect(run.status).toBe('active')
    expect(run.encounterIndex).toBe(0)
    expect(run.combat.hand).toHaveLength(5)
    expect(run.combat.drawPile).toHaveLength(5)
    expect(run.combat.energy).toBe(3)
    expect(run.combat.enemies.map((enemy) => enemy.instanceId))
      .toEqual(MAPS[0].encounters[0].enemies.map((enemy) => enemy.instanceId))
  })

  it('uses the supplied random source for initial enemy moves', () => {
    const low = startMapRun(MAPS[0].id, deck, () => 0)
    const high = startMapRun(MAPS[0].id, deck, () => 0.999)
    expect(low.combat.enemies.map((enemy) => enemy.intent)).toEqual([
      { type: 'attack', damage: 2 },
      { type: 'attack', damage: 2 },
      { type: 'attack', damage: 2 },
    ])
    expect(high.combat.enemies.map((enemy) => enemy.intent)).toEqual([
      { type: 'attack', damage: 4 },
      { type: 'attack', damage: 4 },
      { type: 'attack', damage: 4 },
    ])
  })

  it('awards one temporary card per victory, including the final floor', () => {
    const originalDeck = structuredClone(deck)
    const started = startMapRun(MAPS[0].id, deck, () => 0.5)
    const wonFirstEncounter = updateMapRunCombat(started, {
      ...started.combat,
      phase: 'victory',
      enemies: started.combat.enemies.map((enemy) => ({ ...enemy, health: 0 })),
      playerHealth: 23,
    }, () => 0.5)
    expect(wonFirstEncounter.rewards).toHaveLength(3)
    const rewards = wonFirstEncounter.rewards!
    expect(new Set(rewards.map((card) => card.id)).size).toBe(3)
    expect(rewards.every((card) => deck.every((existing) => existing.id !== card.id))).toBe(true)

    const next = chooseMapReward(wonFirstEncounter, rewards[1].id, () => 0.5)
    expect(next.encounterIndex).toBe(1)
    expect(next.combat.enemies.map((enemy) => enemy.instanceId))
      .toEqual(MAPS[0].encounters[1].enemies.map((enemy) => enemy.instanceId))
    expect(next.combat.playerHealth).toBe(23)
    expect(next.combat.phase).toBe('player-turn')
    expect(next.deck).toHaveLength(deck.length + 1)
    expect(next.deck.filter((card) => card.id === rewards[1].id)).toEqual([rewards[1]])
    expect([...next.combat.hand, ...next.combat.drawPile].map((card) => card.id)).toContain(rewards[1].id)
    expect(next.rewards).toBeNull()
    expect(deck).toEqual(originalDeck)

    const atBoss = {
      ...next,
      encounterIndex: MAPS[0].encounters.length - 1,
    }
    const wonBoss = updateMapRunCombat(atBoss, {
      ...atBoss.combat,
      phase: 'victory',
      enemies: atBoss.combat.enemies.map((enemy) => ({ ...enemy, health: 0 })),
    }, () => 0.5)
    expect(wonBoss.rewards).toHaveLength(3)
    const complete = chooseMapReward(wonBoss, wonBoss.rewards![0].id, () => 0.5)
    expect(complete.status).toBe('complete')
    expect(complete.deck).toHaveLength(deck.length + 2)
    expect(complete.rewards).toBeNull()
    expect(complete.encounterIndex).toBe(MAPS[0].encounters.length - 1)
    expect(deck).toEqual(originalDeck)
  })

  it('keeps reward offers stable and rejects invalid or repeated choices', () => {
    const started = startMapRun(MAPS[0].id, deck, () => 0.5)
    expect(() => chooseMapReward(started, 'missing')).toThrow('no map reward')
    const won = updateMapRunCombat(started, { ...started.combat, phase: 'victory' }, () => 0)
    const repeated = updateMapRunCombat(won, won.combat, () => { throw new Error('Rewards rerolled') })
    expect(repeated.rewards).toEqual(won.rewards)
    expect(() => chooseMapReward(won, 'missing')).toThrow('not an available map reward')
    const next = chooseMapReward(won, won.rewards![0].id, () => 0.5)
    expect(() => chooseMapReward(next, won.rewards![0].id)).toThrow('no map reward')
  })

  it('isolates the saved deck and carries in-run modifications into later encounters', () => {
    const original = structuredClone(deck)
    const started = startMapRun(MAPS[0].id, deck, () => 0.5)
    const changed = [...started.combat.hand, ...started.combat.drawPile].find((card) => card.baseId === 'ember-strike')!
    changed.baseDamage = 10
    expect(deck).toEqual(original)
    const modifiedId = changed.id
    const won = updateMapRunCombat(started, { ...started.combat, phase: 'victory' }, () => 0)
    const next = chooseMapReward(won, won.rewards![0].id, () => 0.5)
    expect(next.deck.find((card) => card.id === modifiedId)?.baseDamage).toBe(10)
    expect(deck).toEqual(original)
  })

  it('marks a run defeated when the player loses', () => {
    const run = startMapRun(MAPS[0].id, deck, () => 0.5)
    const defeated = updateMapRunCombat(run, { ...run.combat, phase: 'defeat', playerHealth: 0 })

    expect(defeated.status).toBe('defeat')
    expect(defeated.rewards).toBeNull()
  })

  it('rejects a map run without a deck', () => {
    expect(() => startMapRun(MAPS[0].id, [], () => 0.5))
      .toThrow('A map run requires at least one card in the deck.')
  })
})
