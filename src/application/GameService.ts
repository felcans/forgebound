import { createStarterState } from '../game/catalog'
import { craftCard, type CraftResult, type CraftingOperationId } from '../game/crafting'
import type { GameState, RandomSource } from '../game/types'
import type { GameRepository } from './GameRepository'

export class GameService {
  private readonly repository: GameRepository
  private readonly random: RandomSource

  constructor(
    repository: GameRepository,
    random: RandomSource = Math.random,
  ) {
    this.repository = repository
    this.random = random
  }

  getState(): GameState {
    return this.repository.load()
  }

  craft(cardId: string, operationId: CraftingOperationId): CraftResult {
    const state = this.repository.load()
    const result = craftCard(state, cardId, operationId, this.random)
    if (result.ok) this.repository.save(result.state)
    return result
  }

  preview(cardId: string, operationId: CraftingOperationId): CraftResult {
    return craftCard(this.repository.load(), cardId, operationId, this.random)
  }

  reset(): GameState {
    const state = createStarterState()
    this.repository.save(state)
    return state
  }
}
