import { Plane, Ray, Vector3 } from 'three'
import type { Camera } from 'three'
import type { AnimationTarget, ViewportPoint } from './combatAnimation'

export interface ScreenPoint {
  x: number
  y: number
}

export function viewportToScene(
  point: ScreenPoint,
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  camera: Camera,
  distance = 4,
): Vector3 | null {
  if (bounds.width <= 0 || bounds.height <= 0) return null
  camera.updateMatrixWorld()
  const x = ((point.x - bounds.left) / bounds.width) * 2 - 1
  const y = 1 - ((point.y - bounds.top) / bounds.height) * 2
  const near = new Vector3(x, y, -1).unproject(camera)
  const far = new Vector3(x, y, 1).unproject(camera)
  const forward = camera.getWorldDirection(new Vector3())
  const planePoint = camera.getWorldPosition(new Vector3()).addScaledVector(forward, distance)
  const plane = new Plane().setFromNormalAndCoplanarPoint(forward, planePoint)
  return new Ray(near, far.sub(near).normalize()).intersectPlane(plane, new Vector3())
}

export function resizeOrigin(point: ViewportPoint, width: number, height: number): ScreenPoint {
  return {
    x: point.x * width / point.viewportWidth,
    y: point.y * height / point.viewportHeight,
  }
}

export function targetAnchor(target: AnimationTarget): ScreenPoint | null {
  const selector = target.entityType === 'enemy'
    ? '[data-enemy-target]'
    : '[data-animation-target]'
  const element = Array.from(document.querySelectorAll<HTMLElement>(selector)).find((candidate) => (
    target.entityType === 'enemy'
      ? candidate.dataset.enemyTarget === target.id
      : candidate.dataset.animationTarget === `${target.entityType}:${target.id}`
  ))
  if (!element || !element.isConnected) return null
  const rect = element.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return null
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}
