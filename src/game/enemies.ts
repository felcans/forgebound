import type { EnemyDefinition } from './types'

export const ENEMIES: EnemyDefinition[] = [
  {
    id: 'ash-hound',
    name: 'Ash Hound',
    description: 'A cinder-fed hunter that circles before it strikes.',
    maxHealth: 24,
    intents: [
      { type: 'attack', damage: { minValue: 4, maxValue: 6 } },
      { type: 'attack', damage: { minValue: 5, maxValue: 7 } },
      { type: 'guard', block: { minValue: 3, maxValue: 5 } },
    ],
  },
  {
    id: 'cinder-scout',
    name: 'Cinder Scout',
    description: 'A quick-footed emberling that strikes from the edges of the path.',
    maxHealth: 14,
    intents: [
      { type: 'attack', damage: { minValue: 2, maxValue: 4 } },
      { type: 'attack', damage: { minValue: 3, maxValue: 5 } },
      { type: 'guard', block: { minValue: 1, maxValue: 3 } },
    ],
  },
  {
    id: 'rimebound-sentinel',
    name: 'Rimebound Sentinel',
    description: 'An old guardian whose blows arrive with the weight of winter.',
    maxHealth: 32,
    intents: [
      { type: 'attack', damage: { minValue: 6, maxValue: 8 } },
      { type: 'guard', block: { minValue: 4, maxValue: 6 } },
      { type: 'heavy-attack', damage: { minValue: 8, maxValue: 10 } },
    ],
  },
  {
    id: 'ember-crowned-warden',
    name: 'Ember-Crowned Warden',
    description: 'The last keeper of the march, crowned in a dying furnace.',
    maxHealth: 46,
    intents: [
      { type: 'attack', damage: { minValue: 7, maxValue: 9 } },
      { type: 'guard', block: { minValue: 5, maxValue: 7 } },
      { type: 'heavy-attack', damage: { minValue: 11, maxValue: 13 } },
    ],
  },
]

export function getEnemyDefinition(enemyId: string): EnemyDefinition {
  const enemy = ENEMIES.find((candidate) => candidate.id === enemyId)
  if (!enemy) throw new Error(`Unknown enemy definition: "${enemyId}".`)
  return enemy
}
