import { describe, expect, it } from 'vitest'
import { MAPS, validateMapDefinition } from './maps'

describe('map encounter rosters', () => {
  it('declares unique enemy identities and formation slots before map entry', () => {
    const map = MAPS[0]
    expect(() => validateMapDefinition(map)).not.toThrow()
    expect(map.encounters.every((encounter) => encounter.enemies.length > 0)).toBe(true)
    expect(map.encounters[0].enemies.map((enemy) => enemy.instanceId))
      .toEqual(['scout-west', 'scout-center', 'scout-east'])
    expect(new Set(map.encounters[0].enemies.map((enemy) => enemy.instanceId)).size)
      .toBe(map.encounters[0].enemies.length)
    expect(new Set(map.encounters[0].enemies.map((enemy) => enemy.enemyId)).size).toBe(1)
  })

  it('rejects empty rosters, duplicate identities, duplicate slots, and unknown enemy references', () => {
    const emptyRoster = structuredClone(MAPS[0])
    emptyRoster.encounters[0].enemies = []
    expect(() => validateMapDefinition(emptyRoster)).toThrow('must contain at least one enemy')

    const duplicateId = structuredClone(MAPS[0])
    duplicateId.encounters[0].enemies[1].instanceId = duplicateId.encounters[0].enemies[0].instanceId
    expect(() => validateMapDefinition(duplicateId)).toThrow('duplicate enemy instance ID')

    const duplicateSlot = structuredClone(MAPS[0])
    duplicateSlot.encounters[0].enemies[1].position.slot = duplicateSlot.encounters[0].enemies[0].position.slot
    duplicateSlot.encounters[0].enemies[1].position.lane = 'back'
    expect(() => validateMapDefinition(duplicateSlot)).toThrow('multiple enemies in formation position')

    const unknownEnemy = structuredClone(MAPS[0])
    unknownEnemy.encounters[0].enemies[0].enemyId = 'unregistered-enemy'
    expect(() => validateMapDefinition(unknownEnemy)).toThrow('Unknown enemy definition')
  })
})
