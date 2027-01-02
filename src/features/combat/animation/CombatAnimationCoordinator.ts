import { Scene } from 'three'
import type { CardPlayAnimationRequest } from './combatAnimation'
import type { CombatEffect, CombatEffectFactory, EffectFrame } from './fireProjectile'
import { createFireProjectile } from './fireProjectile'

export const COMBAT_EFFECTS: Readonly<Record<string, CombatEffectFactory>> = {
  'fire-projectile': createFireProjectile,
}

interface ActiveEffect {
  effect: CombatEffect
  impacted: boolean
}

export class CombatAnimationCoordinator {
  readonly scene = new Scene()
  private readonly active = new Map<string, ActiveEffect>()
  private readonly seen = new Set<string>()
  private readonly onImpact: (playId: string) => void
  private readonly onComplete: (playId: string) => void
  private readonly registry: Readonly<Record<string, CombatEffectFactory>>

  constructor(
    onImpact: (playId: string) => void,
    onComplete: (playId: string) => void,
    registry: Readonly<Record<string, CombatEffectFactory>> = COMBAT_EFFECTS,
  ) {
    this.onImpact = onImpact
    this.onComplete = onComplete
    this.registry = registry
  }

  sync(requests: readonly CardPlayAnimationRequest[], now: number): void {
    const requestedIds = new Set(requests.map((request) => request.playId))
    for (const [id, active] of this.active) {
      if (!requestedIds.has(id)) {
        active.effect.dispose()
        this.active.delete(id)
      }
    }
    for (const id of this.seen) {
      if (!requestedIds.has(id)) this.seen.delete(id)
    }
    for (const request of requests) {
      if (this.seen.has(request.playId)) continue
      this.seen.add(request.playId)
      const factory = this.registry[request.effectType]
      if (!factory || this.active.size >= 16) {
        this.onImpact(request.playId)
        this.onComplete(request.playId)
        continue
      }
      try {
        const effect = factory(request, this.scene, now)
        if (effect) {
          this.active.set(request.playId, { effect, impacted: false })
        } else {
          this.onImpact(request.playId)
          this.onComplete(request.playId)
        }
      } catch (error) {
        console.error('Unable to start combat effect:', error)
        this.onImpact(request.playId)
        this.onComplete(request.playId)
      }
    }
  }

  update(now: number, frame: EffectFrame): void {
    for (const [id, active] of this.active) {
      let result: { impact: boolean; done: boolean }
      try {
        result = active.effect.update(now, frame)
      } catch (error) {
        console.error('Unable to render combat effect:', error)
        result = { impact: true, done: true }
      }
      if ((result.impact || result.done) && !active.impacted) {
        active.impacted = true
        this.onImpact(id)
      }
      if (result.done) {
        active.effect.dispose()
        this.active.delete(id)
        this.onComplete(id)
      }
    }
  }

  get hasActiveEffects(): boolean {
    return this.active.size > 0
  }

  failActive(): void {
    for (const [id, active] of this.active) {
      active.effect.dispose()
      this.active.delete(id)
      if (!active.impacted) this.onImpact(id)
      this.onComplete(id)
    }
  }

  dispose(): void {
    for (const active of this.active.values()) active.effect.dispose()
    this.active.clear()
    this.seen.clear()
  }
}
