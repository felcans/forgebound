import { getEnemyDefinition } from './enemies'
import type { MapDefinition } from './types'

export const MAPS: MapDefinition[] = [
  {
    id: 'ashen-march',
    name: 'The Ashen March',
    description: 'Cross the cinder-worn road and silence the forge that still burns beneath it.',
    environment: 'DUSKFELL RUINS',
    level: 1,
    encounters: [
      {
        id: 'hound-patrol',
        name: 'Cinder Trail',
        type: 'normal',
        enemies: [
          { instanceId: 'scout-west', enemyId: 'cinder-scout', size: 'small', position: { slot: 0 } },
          { instanceId: 'scout-center', enemyId: 'cinder-scout', size: 'small', position: { slot: 1 } },
          { instanceId: 'scout-east', enemyId: 'cinder-scout', size: 'small', position: { slot: 2 } },
        ],
      },
      {
        id: 'rime-guard',
        name: 'The Frost Gate',
        type: 'normal',
        enemies: [
          { instanceId: 'hound-west', enemyId: 'ash-hound', size: 'small', position: { slot: 0 } },
          { instanceId: 'sentinel', enemyId: 'rimebound-sentinel', size: 'large', position: { slot: 1, lane: 'back' } },
          { instanceId: 'hound-east', enemyId: 'ash-hound', size: 'small', position: { slot: 2 } },
        ],
      },
      {
        id: 'warden-chamber',
        name: 'The Old Kiln',
        type: 'boss',
        enemies: [
          { instanceId: 'warden', enemyId: 'ember-crowned-warden', size: 'large', position: { slot: 0 } },
          { instanceId: 'last-sentinel', enemyId: 'rimebound-sentinel', size: 'large', position: { slot: 1 } },
        ],
      },
    ],
  },
]

export function getMapDefinition(mapId: string): MapDefinition {
  const map = MAPS.find((candidate) => candidate.id === mapId)
  if (!map) throw new Error(`Unknown map definition: "${mapId}".`)
  validateMapDefinition(map)
  return map
}

export function validateMapDefinition(map: MapDefinition): void {
  for (const encounter of map.encounters) {
    if (encounter.enemies.length === 0) {
      throw new Error(`Encounter "${encounter.id}" must contain at least one enemy.`)
    }

    const instanceIds = new Set<string>()
    const positions = new Set<string>()
    for (const entry of encounter.enemies) {
      if (!entry.instanceId.trim() || instanceIds.has(entry.instanceId)) {
        throw new Error(`Encounter "${encounter.id}" has a missing or duplicate enemy instance ID "${entry.instanceId}".`)
      }
      instanceIds.add(entry.instanceId)

      if (!Number.isInteger(entry.position.slot) || entry.position.slot < 0) {
        throw new Error(`Enemy "${entry.instanceId}" in encounter "${encounter.id}" must have a non-negative integer slot.`)
      }
      const positionKey = String(entry.position.slot)
      if (positions.has(positionKey)) {
        throw new Error(`Encounter "${encounter.id}" has multiple enemies in formation position "${positionKey}".`)
      }
      positions.add(positionKey)
      if (entry.size !== 'small' && entry.size !== 'large') {
        throw new Error(`Enemy "${entry.instanceId}" in encounter "${encounter.id}" has an invalid size.`)
      }
      getEnemyDefinition(entry.enemyId)
    }
  }
}
