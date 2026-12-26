import type { EnemyDefinition } from './types'

export const ENEMIES: EnemyDefinition[] = [
  {
    id: 'ash-hound',
    name: 'Ash Hound',
    description: 'A cinder-fed hunter that circles before it strikes.',
    maxHealth: 24,
    intents: [
      { type: 'attack', damage: 5 },
      { type: 'attack', damage: 6 },
      { type: 'guard', block: 4 },
    ],
  },
  {
    id: 'cinder-scout',
    name: 'Cinder Scout',
    description: 'A quick-footed emberling that strikes from the edges of the path.',
    maxHealth: 14,
    intents: [
      { type: 'attack', damage: 3 },
      { type: 'attack', damage: 4 },
      { type: 'guard', block: 2 },
    ],
  },
  {
    id: 'rimebound-sentinel',
    name: 'Rimebound Sentinel',
    description: 'An old guardian whose blows arrive with the weight of winter.',
    maxHealth: 32,
    intents: [
      { type: 'attack', damage: 7 },
      { type: 'guard', block: 5 },
      { type: 'heavy-attack', damage: 9 },
    ],
  },
  {
    id: 'ember-crowned-warden',
    name: 'Ember-Crowned Warden',
    description: 'The last keeper of the march, crowned in a dying furnace.',
    maxHealth: 46,
    intents: [
      { type: 'attack', damage: 8 },
      { type: 'guard', block: 6 },
      { type: 'heavy-attack', damage: 12 },
    ],
  },
]

export function getEnemyDefinition(enemyId: string): EnemyDefinition {
  const enemy = ENEMIES.find((candidate) => candidate.id === enemyId)
  if (!enemy) throw new Error(`Unknown enemy definition: "${enemyId}".`)
  return enemy
}
