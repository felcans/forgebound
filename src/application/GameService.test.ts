import { describe, expect, it } from 'vitest'
import { GameService } from './GameService'
import { LocalGameRepository } from '../infrastructure/LocalGameRepository'
import { createStarterState } from '../game/catalog'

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

  it('refreshes saved card and affix names from their current definitions', () => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    const stormCard = state.cards.find((card) => card.id === 'card-stormlance')!
    stormCard.name = 'Storm-touched Stormlance'
    stormCard.affixes[0].name = 'Storm-touched'
    const wardCard = state.cards.find((card) => card.id === 'card-ashen-ward')!
    wardCard.name = 'Ashen Ward'
    wardCard.affixes[0].name = 'Tempered'
    wardCard.affixes[1].name = 'of the Bulwark'
    wardCard.affixes[2].name = 'of Stillness'
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const refreshedState = new LocalGameRepository(storage).load()

    expect(refreshedState.cards.find((card) => card.id === 'card-stormlance')).toMatchObject({
      name: 'Thunder-marked Skybreak Spear',
      affixes: [{ name: 'Thunder-marked' }],
    })
    expect(refreshedState.cards.find((card) => card.id === 'card-ashen-ward')).toMatchObject({
      name: 'Bronze-tempered Runes of the Last Bastion of the Pillared Gate',
      affixes: [
        { name: 'Bronze-tempered' },
        { name: 'of the Pillared Gate' },
        { name: 'of the Stillwater Veil' },
      ],
    })
    expect(JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null')).toEqual(refreshedState)
  })

  it('does not overwrite invalid saved JSON', () => {
    const storage = new MemoryStorage()
    storage.setItem('forgebound.game-state.v1', '{')

    expect(() => new LocalGameRepository(storage).load()).toThrow(/invalid JSON/)
    expect(storage.getItem('forgebound.game-state.v1')).toBe('{')
  })
})
