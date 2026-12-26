import type { EncounterEnemyEntry } from './types'

export interface EnemyFormationPosition {
  instanceId: string
  leftPercent: number
  topPercent: number
}

export function resolveEnemyFormation(
  enemies: Pick<EncounterEnemyEntry, 'instanceId' | 'position'>[],
): EnemyFormationPosition[] {
  const slots = [...new Set(enemies.map((enemy) => enemy.position.slot))].sort((a, b) => a - b)
  const leftBySlot = new Map(slots.map((slot, index) => [
    slot,
    slots.length === 1 ? 50 : 10 + (80 * index) / (slots.length - 1),
  ]))

  return enemies.map((enemy) => ({
    instanceId: enemy.instanceId,
    leftPercent: leftBySlot.get(enemy.position.slot)!,
    topPercent: enemy.position.lane === 'back' ? 39 : 62,
  }))
}
