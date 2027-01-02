import { useEffect, useMemo } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CombatAnimationCoordinator } from '../features/combat/animation/CombatAnimationCoordinator'
import type { CardPlayAnimationRequest } from '../features/combat/animation/combatAnimation'

interface CombatEffectsProps {
  requests: readonly CardPlayAnimationRequest[]
  overlayRef: RefObject<HTMLCanvasElement | null>
  onImpact: (playId: string) => void
  onComplete: (playId: string) => void
}

export function CombatEffects({ requests, overlayRef, onImpact, onComplete }: CombatEffectsProps) {
  const invalidate = useThree((state) => state.invalidate)
  const coordinator = useMemo(
    () => new CombatAnimationCoordinator(onImpact, onComplete),
    [onComplete, onImpact],
  )

  useEffect(() => {
    coordinator.sync(requests, performance.now())
    invalidate()
  }, [coordinator, invalidate, requests])

  useEffect(() => () => {
    coordinator.dispose()
    const canvas = overlayRef.current
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
  }, [coordinator, overlayRef])

  useFrame(({ gl, scene, camera }) => {
    const overlay = overlayRef.current
    if (coordinator.hasActiveEffects && overlay) {
      const context = overlay.getContext('2d')
      if (context) {
        try {
          const source = gl.domElement
          if (overlay.width !== source.width || overlay.height !== source.height) {
            overlay.width = source.width
            overlay.height = source.height
          }
          coordinator.update(performance.now(), {
            camera,
            bounds: source.getBoundingClientRect(),
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
          })
          context.clearRect(0, 0, overlay.width, overlay.height)
          if (coordinator.hasActiveEffects) {
            gl.setClearColor(0x000000, 0)
            gl.render(coordinator.scene, camera)
            context.drawImage(source, 0, 0)
            invalidate()
          }
        } catch (error) {
          console.error('Unable to composite combat effects:', error)
          context.clearRect(0, 0, overlay.width, overlay.height)
          coordinator.failActive()
        }
      } else {
        console.error('Unable to create the combat effects canvas context.')
        coordinator.failActive()
      }
    } else if (overlay) {
      overlay.getContext('2d')?.clearRect(0, 0, overlay.width, overlay.height)
    }
    gl.render(scene, camera)
  }, 1)

  return null
}
