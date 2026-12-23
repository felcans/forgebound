import type { GameScene } from '../stores/gameStore'

export type SceneVector = [number, number, number]

export interface SceneCameraConfig {
  position: SceneVector
  target: SceneVector
  fov: number
}

export const SCENE_CAMERA_CONFIG: Record<GameScene, SceneCameraConfig> = {
  title: { position: [0, 5.3, 9.2], target: [0, -0.75, 0], fov: 40 },
  forge: { position: [0, 4.8, 8.3], target: [0, -0.9, 0], fov: 37 },
  maps: { position: [-0.5, 5.8, 9.4], target: [0, -0.7, 0], fov: 40 },
  combat: { position: [0, 6.1, 9.5], target: [0, -0.85, 0], fov: 39 },
  collection: { position: [0, 5.8, 9.4], target: [0, -0.65, 0], fov: 39 },
  decks: { position: [0, 5.8, 9.4], target: [0, -0.65, 0], fov: 39 },
}
