import { describe, expect, it } from 'vitest'
import { GameService } from './GameService'
import { LocalGameRepository } from '../infrastructure/LocalGameRepository'

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>()

  get length() {
    return this.values.size
  }

  clear(): void {
    this.values.clear()
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null
  }

  key(index: number): string | null {
    return [...this.values.keys()][index] ?? null
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value)
  }
}

describe('GameService local persistence', () => {
  it('previews without saving and persists successful crafting', () => {
    const storage = new MemoryStorage()
    const service = new GameService(new LocalGameRepository(storage), () => 0)
    const startingState = service.getState()
    const storedBeforePreview = storage.getItem('forgebound.game-state.v1')

    const preview = service.preview('card-cinderbrand', 'transmute')
    expect(preview.ok).toBe(true)
    expect(storage.getItem('forgebound.game-state.v1')).toBe(storedBeforePreview)

    const crafted = service.craft('card-cinderbrand', 'transmute')
    expect(crafted.ok).toBe(true)
    const persistedState = JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null')
    expect(persistedState.cards[0].rarity).toBe('magic')
    expect(persistedState.currencies.transmutation).toBe(startingState.currencies.transmutation - 1)
  })

  it('adds and persists a generated card', () => {
    const storage = new MemoryStorage()
    const service = new GameService(new LocalGameRepository(storage), () => 0)
    const previousCardCount = service.getState().cards.length

    const result = service.generateRandomCard()
    const persistedState = JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null')

    expect(result.state.cards).toHaveLength(previousCardCount + 1)
    expect(result.state.cards[result.state.cards.length - 1]).toEqual(result.card)
    expect(persistedState.cards[persistedState.cards.length - 1]).toEqual(result.card)
  })

  it('does not overwrite invalid saved JSON', () => {
    const storage = new MemoryStorage()
    storage.setItem('forgebound.game-state.v1', '{')

    expect(() => new LocalGameRepository(storage).load()).toThrow(/invalid JSON/)
    expect(storage.getItem('forgebound.game-state.v1')).toBe('{')
  })
})
