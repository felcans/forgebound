import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { PerspectiveCamera, Vector3 } from 'three'
import type { GameScene } from '../../stores/gameStore'
import { SCENE_CAMERA_CONFIG } from '../sceneCameraConfig'

interface CameraRigProps {
  scene: GameScene
  reducedMotion: boolean
}

export function CameraRig({ scene, reducedMotion }: CameraRigProps) {
  const camera = useThree((state) => state.camera)
  const invalidate = useThree((state) => state.invalidate)
  const target = useRef(new Vector3(0, 0, 0))
  const config = SCENE_CAMERA_CONFIG[scene]

  useEffect(() => {
    const cameraTarget = target.current
    gsap.killTweensOf(camera.position)
    gsap.killTweensOf(cameraTarget)
    gsap.killTweensOf(camera)

    const updateCamera = () => {
      camera.lookAt(cameraTarget)
      camera.updateProjectionMatrix()
      invalidate()
    }

    if (reducedMotion) {
      camera.position.set(...config.position)
      cameraTarget.set(...config.target)
      // The camera is an imperative Three.js object during a scene transition.
      // oxlint-disable-next-line react/immutability
      if (camera instanceof PerspectiveCamera) camera.fov = config.fov
      updateCamera()
      return
    }

    const transition = { duration: 0.8, ease: 'power2.inOut', onUpdate: updateCamera }
    gsap.to(camera.position, {
      x: config.position[0],
      y: config.position[1],
      z: config.position[2],
      ...transition,
    })
    gsap.to(cameraTarget, {
      x: config.target[0],
      y: config.target[1],
      z: config.target[2],
      ...transition,
    })
    if (camera instanceof PerspectiveCamera) {
      gsap.to(camera, { fov: config.fov, ...transition })
    }

    return () => {
      gsap.killTweensOf(camera.position)
      gsap.killTweensOf(cameraTarget)
      gsap.killTweensOf(camera)
    }
  }, [camera, config, invalidate, reducedMotion])

  return null
}
