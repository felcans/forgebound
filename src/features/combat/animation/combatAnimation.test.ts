import { afterEach, describe, expect, it, vi } from 'vitest'
import { OrthographicCamera, PerspectiveCamera, Scene } from 'three'
import { CARD_BASES } from '../../../game/cardbase'
import { CombatAnimationCoordinator } from './CombatAnimationCoordinator'
import { createCardPlayAnimation } from './combatAnimation'
import type { CardPlayAnimationRequest } from './combatAnimation'
import { resizeOrigin, viewportToScene } from './coordinates'
import { createFireProjectile } from './fireProjectile'
import type { EffectFrame } from './fireProjectile'

const origin = { x: 300, y: 440, viewportWidth: 1000, viewportHeight: 800 }
const incinerate = CARD_BASES.find((base) => base.id === 'incinerate')!
const areaFire = CARD_BASES.find((base) => base.id === 'ashfall-canticle')!
const request: CardPlayAnimationRequest = {
  playId: 'play-1',
  cardId: 'card-1',
  effectType: 'fire-projectile',
  origin,
  targets: [{ id: 'enemy-1', entityType: 'enemy' }],
  targeting: 'single',
}

afterEach(() => vi.unstubAllGlobals())

describe('combat animation requests', () => {
  it('uses the committed target IDs for single and multi-target fire spells', () => {
    expect(createCardPlayAnimation('one', 'card', incinerate, 'single-enemy', ['east'], origin))
      .toMatchObject({ effectType: 'fire-projectile', targeting: 'single', targets: [{ id: 'east', entityType: 'enemy' }] })
    expect(createCardPlayAnimation('two', 'card', areaFire, 'all-enemies', ['west', 'east'], origin))
      .toMatchObject({ targeting: 'multi', targets: [{ id: 'west' }, { id: 'east' }] })
  })

  it('skips missing origins, missing targets, and unregistered card types', () => {
    expect(createCardPlayAnimation('one', 'card', incinerate, 'single-enemy', ['east'], null)).toBeNull()
    expect(createCardPlayAnimation('one', 'card', incinerate, 'single-enemy', [], origin)).toBeNull()
    expect(createCardPlayAnimation('one', 'card', { ...incinerate, category: 'Attack' }, 'single-enemy', ['east'], origin)).toBeNull()
    expect(createCardPlayAnimation('one', 'card', { ...incinerate, element: 'ice' }, 'single-enemy', ['east'], origin)).toBeNull()
  })
})

describe('screen to scene coordinates', () => {
  it.each([
    new PerspectiveCamera(45, 2, 0.1, 100),
    new OrthographicCamera(-4, 4, 2, -2, 0.1, 100),
  ])('projects correctly with a translated canvas and camera', (camera) => {
    camera.position.set(1, 2, 8)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    const bounds = { left: 100, top: 50, width: 800, height: 400 }
    const world = viewportToScene({ x: 300, y: 150 }, bounds, camera)
    expect(world).not.toBeNull()
    const projected = world!.project(camera)
    expect(projected.x).toBeCloseTo(-0.5)
    expect(projected.y).toBeCloseTo(0.5)
    expect(viewportToScene({ x: 0, y: 0 }, { ...bounds, width: 0 }, camera)).toBeNull()
  })

  it('keeps the captured origin proportional when the viewport changes', () => {
    expect(resizeOrigin(origin, 500, 400)).toEqual({ x: 150, y: 220 })
  })
})

describe('combat effect lifecycle', () => {
  const camera = new PerspectiveCamera(45, 1, 0.1, 100)
  const frame: EffectFrame = {
    camera,
    bounds: { left: 0, top: 0, width: 1000, height: 800 },
    viewportWidth: 1000,
    viewportHeight: 800,
  }

  it('deduplicates requests, reports impact once, and disposes completed or cancelled effects', () => {
    const impact = vi.fn()
    const complete = vi.fn()
    const update = vi.fn((now: number) => ({ impact: now >= 10, done: now >= 20 }))
    const dispose = vi.fn()
    const factory = vi.fn(() => ({ update, dispose }))
    const coordinator = new CombatAnimationCoordinator(impact, complete, { 'fire-projectile': factory })
    coordinator.sync([request, { ...request, playId: 'play-2' }], 0)
    coordinator.sync([request, { ...request, playId: 'play-2' }], 0)
    expect(factory).toHaveBeenCalledTimes(2)
    coordinator.update(10, frame)
    coordinator.update(15, frame)
    expect(impact).toHaveBeenCalledTimes(2)
    coordinator.sync([request], 15)
    expect(dispose).toHaveBeenCalledTimes(1)
    coordinator.update(20, frame)
    expect(complete).toHaveBeenCalledOnce()
    expect(dispose).toHaveBeenCalledTimes(2)
    expect(coordinator.hasActiveEffects).toBe(false)
    coordinator.dispose()
  })

  it('falls back immediately when no effect is registered', () => {
    const impact = vi.fn()
    const complete = vi.fn()
    const coordinator = new CombatAnimationCoordinator(impact, complete, {})
    coordinator.sync([request], 0)
    expect(impact).toHaveBeenCalledWith('play-1')
    expect(complete).toHaveBeenCalledWith('play-1')
    expect(coordinator.hasActiveEffects).toBe(false)
  })

  it('reveals committed results and disposes resources if the effects canvas fails', () => {
    const impact = vi.fn()
    const complete = vi.fn()
    const dispose = vi.fn()
    const coordinator = new CombatAnimationCoordinator(impact, complete, {
      'fire-projectile': () => ({ update: () => ({ impact: false, done: false }), dispose }),
    })
    coordinator.sync([request], 0)
    coordinator.failActive()
    expect(impact).toHaveBeenCalledWith('play-1')
    expect(complete).toHaveBeenCalledWith('play-1')
    expect(dispose).toHaveBeenCalledOnce()
    expect(coordinator.hasActiveEffects).toBe(false)
  })

  it('reveals committed results if an effect fails during playback', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const impact = vi.fn()
    const complete = vi.fn()
    const dispose = vi.fn()
    const coordinator = new CombatAnimationCoordinator(impact, complete, {
      'fire-projectile': () => ({ update: () => { throw new Error('render failed') }, dispose }),
    })
    coordinator.sync([request], 0)
    coordinator.update(10, frame)
    expect(error).toHaveBeenCalledOnce()
    expect(impact).toHaveBeenCalledWith('play-1')
    expect(complete).toHaveBeenCalledWith('play-1')
    expect(dispose).toHaveBeenCalledOnce()
    error.mockRestore()
  })

  it('finishes safely when a target disappears and removes its scene objects', () => {
    vi.stubGlobal('document', { querySelectorAll: () => [] })
    const scene = new Scene()
    const effect = createFireProjectile(request, scene, 0)!
    expect(scene.children).toHaveLength(1)
    expect(effect.update(50, frame)).toEqual({ impact: true, done: true })
    effect.dispose()
    expect(scene.children).toHaveLength(0)
  })
})
