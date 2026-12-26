import { describe, expect, it } from 'vitest'
import { resolveEnemyFormation } from './formation'

describe('enemy formation', () => {
  it('centers one enemy and spaces declared slots across a stable formation', () => {
    expect(resolveEnemyFormation([
      { instanceId: 'warden', position: { slot: 0 } },
    ])).toEqual([
      { instanceId: 'warden', leftPercent: 50, topPercent: 62 },
    ])

    expect(resolveEnemyFormation([
      { instanceId: 'east', position: { slot: 2 } },
      { instanceId: 'west', position: { slot: 0 } },
      { instanceId: 'center', position: { slot: 1, lane: 'back' } },
    ])).toEqual([
      { instanceId: 'east', leftPercent: 90, topPercent: 62 },
      { instanceId: 'west', leftPercent: 10, topPercent: 62 },
      { instanceId: 'center', leftPercent: 50, topPercent: 39 },
    ])
  })

  it('keeps positions tied to roster slots when an enemy is defeated', () => {
    const roster = [
      { instanceId: 'west', position: { slot: 0 }, health: 20 },
      { instanceId: 'center', position: { slot: 1 }, health: 20 },
      { instanceId: 'east', position: { slot: 2 }, health: 20 },
    ]
    roster[1].health = 0

    expect(resolveEnemyFormation(roster).map(({ instanceId, leftPercent }) => [instanceId, leftPercent]))
      .toEqual([['west', 10], ['center', 50], ['east', 90]])
  })

  it('gives two large enemies distinct positions and spaces five-enemy rosters', () => {
    const roster = Array.from({ length: 5 }, (_, slot) => ({
      instanceId: `foe-${slot}`,
      position: { slot },
    }))

    expect(resolveEnemyFormation(roster.slice(0, 2)).map((enemy) => enemy.leftPercent))
      .toEqual([10, 90])
    expect(resolveEnemyFormation(roster).map((enemy) => enemy.leftPercent))
      .toEqual([10, 30, 50, 70, 90])
  })
})
