import type { CardBaseDefinition, CardTargeting } from '../../../game/types'

export interface ViewportPoint {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export interface AnimationTarget {
  id: string
  entityType: 'enemy' | 'player' | 'ally' | 'object'
}

export interface CardPlayAnimationRequest {
  playId: string
  cardId: string
  effectType: string
  origin: ViewportPoint
  targets: AnimationTarget[]
  targeting: 'single' | 'multi' | 'self' | 'none' | 'area' | 'global'
}

interface VisualRule {
  category: CardBaseDefinition['category']
  element: CardBaseDefinition['element']
  targeting: readonly CardTargeting[]
  effectType: string
}

const VISUAL_RULES: readonly VisualRule[] = [
  { category: 'Spell', element: 'fire', targeting: ['single-enemy', 'all-enemies'], effectType: 'fire-projectile' },
]

export function createCardPlayAnimation(
  playId: string,
  cardId: string,
  base: CardBaseDefinition,
  targeting: CardTargeting,
  targetEnemyIds: readonly string[],
  origin: ViewportPoint | null,
): CardPlayAnimationRequest | null {
  const rule = VISUAL_RULES.find((candidate) => (
    candidate.category === base.category
    && candidate.element === base.element
    && candidate.targeting.includes(targeting)
  ))
  if (!rule || !origin || targetEnemyIds.length === 0) return null

  return {
    playId,
    cardId,
    effectType: rule.effectType,
    origin,
    targets: targetEnemyIds.map((id) => ({ id, entityType: 'enemy' })),
    targeting: targeting === 'all-enemies' ? 'multi' : 'single',
  }
}
