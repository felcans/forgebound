import type { MapDefinition } from './types'

export const MAPS: MapDefinition[] = [
  {
    id: 'ashen-march',
    name: 'The Ashen March',
    description: 'Cross the cinder-worn road and silence the forge that still burns beneath it.',
    environment: 'DUSKFELL RUINS',
    level: 1,
    encounters: [
      { id: 'hound-patrol', name: 'Cinder Trail', type: 'normal', enemyId: 'ash-hound' },
      { id: 'rime-guard', name: 'The Frost Gate', type: 'normal', enemyId: 'rimebound-sentinel' },
      { id: 'warden-chamber', name: 'The Old Kiln', type: 'boss', enemyId: 'ember-crowned-warden' },
    ],
  },
]

export function getMapDefinition(mapId: string): MapDefinition {
  const map = MAPS.find((candidate) => candidate.id === mapId)
  if (!map) throw new Error(`Unknown map definition: "${mapId}".`)
  return map
}
