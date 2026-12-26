import { describe, expect, it } from 'vitest'
import { createStarterState } from './catalog'
import { MAPS } from './maps'
import { advanceMapRun, startMapRun, updateMapRunCombat } from './mapRun'

describe('map runs', () => {
  const deck = createStarterState().cards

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

  it('carries remaining health into the next encounter and completes after the boss', () => {
    const started = startMapRun(MAPS[0].id, deck, () => 0.5)
    const wonFirstEncounter = {
      ...started,
      combat: {
        ...started.combat,
        phase: 'victory' as const,
        enemies: started.combat.enemies.map((enemy) => ({ ...enemy, health: 0 })),
        playerHealth: 23,
      },
    }

    const next = advanceMapRun(wonFirstEncounter, deck, () => 0.5)
    expect(next.encounterIndex).toBe(1)
    expect(next.combat.enemies.map((enemy) => enemy.instanceId))
      .toEqual(MAPS[0].encounters[1].enemies.map((enemy) => enemy.instanceId))
    expect(next.combat.playerHealth).toBe(23)
    expect(next.combat.phase).toBe('player-turn')

    const atBoss = {
      ...next,
      encounterIndex: MAPS[0].encounters.length - 1,
      combat: {
        ...next.combat,
        phase: 'victory' as const,
        enemies: next.combat.enemies.map((enemy) => ({ ...enemy, health: 0 })),
      },
    }
    const complete = advanceMapRun(atBoss, deck, () => 0.5)
    expect(complete.status).toBe('complete')
    expect(complete.encounterIndex).toBe(MAPS[0].encounters.length - 1)
  })

  it('marks a run defeated when the player loses', () => {
    const run = startMapRun(MAPS[0].id, deck, () => 0.5)
    const defeated = updateMapRunCombat(run, { ...run.combat, phase: 'defeat', playerHealth: 0 })

    expect(defeated.status).toBe('defeat')
  })

  it('rejects a map run without a deck', () => {
    expect(() => startMapRun(MAPS[0].id, [], () => 0.5))
      .toThrow('A map run requires at least one card in the deck.')
  })
})
