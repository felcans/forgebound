import { describe, expect, it } from 'vitest'
import { GameService } from './GameService'
import { LocalGameRepository } from '../infrastructure/LocalGameRepository'
import { createStarterState } from '../game/catalog'
import { CARD_BASES } from '../game/cardbase'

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

  it('loads legendary and mythic card rarities from saved state', () => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    state.cards[0].rarity = 'legendary'
    state.cards[1].rarity = 'mythic'
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const loadedState = new LocalGameRepository(storage).load()

    expect(loadedState.cards[0].rarity).toBe('legendary')
    expect(loadedState.cards[1].rarity).toBe('mythic')
  })

  it('trims excess saved modifiers and updates rarity without losing the first three', () => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    const card = state.cards.find((candidate) => candidate.id === 'card-ashen-ward')!
    card.affixes.push({
      definitionId: 'of-endurance', name: 'of the Long Vigil', type: 'suffix', stat: 'block', value: 1,
    })
    card.rarity = 'magic'
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const loadedState = new LocalGameRepository(storage).load()
    const savedCard = JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null').cards
      .find((candidate: { id: string }) => candidate.id === card.id)

    expect(loadedState.cards.find((candidate) => candidate.id === card.id)).toMatchObject({
      rarity: 'rare',
      affixes: card.affixes.slice(0, 3),
    })
    expect(savedCard.rarity).toBe('rare')
    expect(savedCard.affixes).toEqual(card.affixes.slice(0, 3))
  })

  it('updates mismatched saved rarities while leaving exceptional rarities unchanged', () => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    state.cards[0].rarity = 'rare'
    state.cards[1].rarity = 'magic'
    state.cards[2].rarity = 'normal'
    state.cards[3].rarity = 'magic'
    state.cards[4].rarity = 'legendary'
    state.cards[5].rarity = 'mythic'
    state.cards[6].rarity = 'unique'
    state.cards[5].affixes = state.cards[3].affixes.slice(0, 2)
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const loadedState = new LocalGameRepository(storage).load()

    expect(loadedState.cards.slice(0, 7).map((card) => card.rarity)).toEqual([
      'normal', 'normal', 'magic', 'rare', 'legendary', 'mythic', 'unique',
    ])
    expect(loadedState.cards[5].affixes).toEqual(state.cards[5].affixes)
    expect(JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null')).toEqual(loadedState)
  })

  it('preserves removed legacy affixes and their values when loading saved cards', () => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    const card = state.cards.find((candidate) => candidate.id === 'card-stormlance')!
    card.name = 'Thunder-marked Skybreak Spear'
    card.affixes = [
      { definitionId: 'storm-touched', name: 'Thunder-marked', type: 'prefix', stat: 'damage', value: 4 },
    ]
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const loadedState = new LocalGameRepository(storage).load()

    expect(loadedState.cards.find((candidate) => candidate.id === card.id)).toEqual(card)
    expect(JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null').cards
      .find((candidate: { id: string }) => candidate.id === card.id).affixes).toEqual(card.affixes)
  })

  it('restores five attack cards and five defense cards', () => {
    const storage = new MemoryStorage()
    const service = new GameService(new LocalGameRepository(storage))

    const restoredState = service.reset()
    const categories = restoredState.cards.map(
      (card) => CARD_BASES.find((base) => base.id === card.baseId)?.category,
    )
    const persistedState = JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null')

    expect(restoredState.cards).toHaveLength(10)
    expect(categories.filter((category) => category === 'Attack')).toHaveLength(5)
    expect(categories.filter((category) => category === 'Defense')).toHaveLength(5)
    expect(categories.every((category) => category === 'Attack' || category === 'Defense')).toBe(true)
    expect(persistedState.cards).toEqual(restoredState.cards)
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
      name: 'Star-sighted Skybreak Spear',
      affixes: [{ name: 'Star-sighted' }],
    })
    expect(refreshedState.cards.find((card) => card.id === 'card-ashen-ward')).toMatchObject({
      name: 'Bronze-tempered Runes of the Last Bastion of the Guarding Star',
      affixes: [
        { name: 'Bronze-tempered' },
        { name: 'of the Guarding Star' },
        { name: 'of the Unbroken Vigil' },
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
