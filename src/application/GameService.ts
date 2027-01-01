import { createStarterState } from '../game/catalog'
import { craftCard, generateBaseCard, generateRandomCard, type CraftResult, type CraftingOperationId } from '../game/crafting'
import type { CardInstance, GameState, RandomSource } from '../game/types'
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

  generateRandomCard(): { state: GameState; card: CardInstance } {
    const state = this.repository.load()
    const card = generateRandomCard(state, this.random)
    return this.addToCollection(state, card)
  }

  addBaseCard(baseId: string): { state: GameState; card: CardInstance } {
    const state = this.repository.load()
    const card = generateBaseCard(state, baseId, this.random)
    return this.addToCollection(state, card)
  }

  private addToCollection(state: GameState, card: CardInstance): { state: GameState; card: CardInstance } {
    const nextState = { ...state, cards: [...state.cards, card] }
    this.repository.save(nextState)
    return { state: nextState, card }
  }

  resetCraftingMaterials(): GameState {
    const state = this.repository.load()
    const currencies = Object.keys(state.currencies).reduce(
      (amounts, currency) => ({ ...amounts, [currency]: 100 }),
      state.currencies,
    )
    const nextState = { ...state, currencies }
    this.repository.save(nextState)
    return nextState
  }

  reset(): GameState {
    const state = createStarterState(this.random)
    this.repository.save(state)
    return state
  }
}
