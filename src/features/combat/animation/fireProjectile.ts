import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three'
import type { Camera } from 'three'
import type { CardPlayAnimationRequest } from './combatAnimation'
import { resizeOrigin, targetAnchor, viewportToScene } from './coordinates'
import type { ScreenPoint } from './coordinates'

export interface EffectFrame {
  camera: Camera
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
  viewportWidth: number
  viewportHeight: number
}

export interface CombatEffect {
  update(now: number, frame: EffectFrame): { impact: boolean; done: boolean }
  dispose(): void
}

export type CombatEffectFactory = (
  request: CardPlayAnimationRequest,
  scene: Scene,
  now: number,
) => CombatEffect | null

const TRAVEL_MS = 380
const IMPACT_MS = 200

export const createFireProjectile: CombatEffectFactory = (request, scene, startedAt) => {
  if (request.targets.length === 0) return null
  const root = new Group()
  const sphere = new SphereGeometry(1, 12, 8)
  const ring = new RingGeometry(0.7, 0.84, 32)
  const core = new MeshBasicMaterial({ color: '#ffe2a1', transparent: true, opacity: 0.95, depthTest: false })
  const flame = new MeshBasicMaterial({
    color: '#e67e36', transparent: true, opacity: 0.58, blending: AdditiveBlending, depthTest: false,
  })
  const spark = new MeshBasicMaterial({
    color: '#eab675', transparent: true, opacity: 0.75, blending: AdditiveBlending, depthTest: false,
  })
  const impact = new MeshBasicMaterial({
    color: '#e7aa65', transparent: true, opacity: 0, blending: AdditiveBlending, depthTest: false,
  })
  const projectiles = request.targets.map((target) => {
    const body = new Group()
    const glow = new Mesh(sphere, flame)
    glow.scale.setScalar(1.35)
    const center = new Mesh(sphere, core)
    center.scale.setScalar(0.55)
    body.add(glow, center)
    const embers = Array.from({ length: 5 }, () => new Mesh(sphere, spark))
    const burst = new Mesh(ring, impact)
    burst.visible = false
    root.add(body, ...embers, burst)
    return { target, body, embers, burst, lastAnchor: null as ScreenPoint | null }
  })
  scene.add(root)

  return {
    update(now, frame) {
      const elapsed = Math.max(0, now - startedAt)
      const progress = Math.min(1, elapsed / TRAVEL_MS)
      const origin = resizeOrigin(request.origin, frame.viewportWidth, frame.viewportHeight)
      const originWorld = viewportToScene(origin, frame.bounds, frame.camera)
      const sizePoint = viewportToScene({ x: origin.x + 10, y: origin.y }, frame.bounds, frame.camera)
      if (!originWorld || !sizePoint) return { impact: true, done: true }
      const unit = originWorld.distanceTo(sizePoint)
      let available = 0

      for (const projectile of projectiles) {
        const anchor = targetAnchor(projectile.target)
        if (anchor) projectile.lastAnchor = anchor
        const destination = anchor ?? (progress >= 1 ? projectile.lastAnchor : null)
        const targetWorld = destination && viewportToScene(destination, frame.bounds, frame.camera)
        if (!targetWorld) {
          projectile.body.visible = false
          projectile.burst.visible = false
          projectile.embers.forEach((ember) => { ember.visible = false })
          continue
        }
        available += 1
        const positionAt = (t: number) => {
          const point = new Vector3().lerpVectors(originWorld, targetWorld, t)
          const screenUp = new Vector3(0, 1, 0).applyQuaternion(frame.camera.quaternion)
          return point.addScaledVector(screenUp, Math.sin(Math.PI * t) * unit * 2.2)
        }
        projectile.body.visible = progress < 1
        projectile.body.position.copy(positionAt(progress))
        projectile.body.scale.setScalar(unit)
        projectile.embers.forEach((ember, index) => {
          const trailProgress = progress - (index + 1) * 0.045
          ember.visible = progress < 1 && trailProgress > 0
          ember.position.copy(positionAt(Math.max(0, trailProgress)))
          ember.scale.setScalar(unit * (0.32 - index * 0.045))
        })
        projectile.burst.visible = progress >= 1
        projectile.burst.position.copy(targetWorld)
        projectile.burst.quaternion.copy(frame.camera.quaternion)
        const impactProgress = Math.min(1, Math.max(0, (elapsed - TRAVEL_MS) / IMPACT_MS))
        projectile.burst.scale.setScalar(unit * (1 + impactProgress * 2.4))
        impact.opacity = 0.85 * (1 - impactProgress)
      }

      return {
        impact: progress >= 1 || available === 0,
        done: elapsed >= TRAVEL_MS + IMPACT_MS || available === 0,
      }
    },
    dispose() {
      scene.remove(root)
      sphere.dispose()
      ring.dispose()
      core.dispose()
      flame.dispose()
      spark.dispose()
      impact.dispose()
    },
  }
}
