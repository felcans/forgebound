import type { GameState } from '../game/types'

export interface GameRepository {
  load(): GameState
  save(state: GameState): void
}
