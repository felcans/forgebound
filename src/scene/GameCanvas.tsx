import { Suspense, useCallback, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { SCENE_CAMERA_CONFIG } from './sceneCameraConfig'
import { SceneManager } from './SceneManager'
import './GameCanvas.css'

interface ContextMonitorProps {
  onContextLost: () => void
  onContextRestored: () => void
}

function ContextMonitor({ onContextLost, onContextRestored }: ContextMonitorProps) {
  const gl = useThree((state) => state.gl)

  useEffect(() => {
    const canvas = gl.domElement
    const handleLost = (event: Event) => {
      event.preventDefault()
      onContextLost()
    }
    canvas.addEventListener('webglcontextlost', handleLost)
    canvas.addEventListener('webglcontextrestored', onContextRestored)
    return () => {
      canvas.removeEventListener('webglcontextlost', handleLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
    }
  }, [gl, onContextLost, onContextRestored])

  return null
}

export function GameCanvas() {
  const [contextLost, setContextLost] = useState(false)
  const handleContextLost = useCallback(() => setContextLost(true), [])
  const handleContextRestored = useCallback(() => setContextLost(false), [])
  const initialCamera = SCENE_CAMERA_CONFIG.title

  return (
    <div className="game-canvas" aria-label="Forgebound 3D tabletop">
      <Canvas
        shadows="percentage"
        dpr={[1, 1.5]}
        frameloop="demand"
        camera={{
          position: initialCamera.position,
          fov: initialCamera.fov,
          near: 0.1,
          far: 100,
        }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        fallback={(
          <div className="webgl-fallback" role="status">
            3D presentation is unavailable. The game interface remains usable.
          </div>
        )}
      >
        <color attach="background" args={['#080d18']} />
        <ContextMonitor onContextLost={handleContextLost} onContextRestored={handleContextRestored} />
        <Suspense fallback={null}>
          <SceneManager />
        </Suspense>
      </Canvas>
      {contextLost && (
        <div className="webgl-recovery-notice" role="status">
          3D presentation paused while the graphics context recovers.
        </div>
      )}
    </div>
  )
}
