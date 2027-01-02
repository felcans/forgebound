import { describe, expect, it } from 'vitest'
import { GameService } from './GameService'
import { LocalGameRepository } from '../infrastructure/LocalGameRepository'
import { createStarterState } from '../game/catalog'
import { CARD_BASES } from '../game/cardbase'
import { generateBaseCard } from '../game/crafting'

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
  it('persists and reloads an Engulf card with its rolled burn', () => {
    const storage = new MemoryStorage()
    const state = createStarterState(() => 0)
    const engulf = generateBaseCard(state, 'engulf', () => 0.999)
    state.cards.push(engulf)
    const repository = new LocalGameRepository(storage)

    repository.save(state)
    expect(repository.load().cards.find((card) => card.id === engulf.id)).toEqual(engulf)
    expect(engulf.baseUtility).toBe(5)
  })

  it('migrates legacy fixed values without rerolling existing cards', () => {
    const storage = new MemoryStorage()
    const state = createStarterState(() => 0)
    for (const card of state.cards) {
      delete card.baseDamage
      delete card.baseBlock
      delete card.baseUtility
    }
    state.cards.push(
      { id: 'legacy-incinerate', baseId: 'incinerate', name: 'Incinerate', rarity: 'normal', itemLevel: 1, affixes: [], baseDamage: 2 },
      { id: 'legacy-eye', baseId: 'thunderhead-shelter', name: 'Eye of the Tempest', rarity: 'normal', itemLevel: 3, affixes: [] },
    )
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))
    const repository = new LocalGameRepository(storage)

    const migrated = repository.load()
    expect(migrated.cards.find((card) => card.id === 'card-cinderbrand')).toMatchObject({
      baseDamage: 7, baseBlock: 0, baseUtility: 0,
    })
    expect(migrated.cards.find((card) => card.id === 'card-rimeguard')).toMatchObject({
      baseDamage: 0, baseBlock: 6, baseUtility: 0,
    })
    expect(migrated.cards.find((card) => card.id === 'card-iron-focus')?.baseUtility).toBe(1)
    expect(migrated.cards.find((card) => card.id === 'legacy-incinerate')?.baseDamage).toBe(2)
    expect(migrated.cards.find((card) => card.id === 'legacy-eye')?.baseUtility).toBe(2)
    expect(repository.load()).toEqual(migrated)
  })

  it.each([
    ['baseBlock', 10],
    ['baseUtility', 3],
  ] as const)('rejects invalid saved %s without overwriting storage', (field, value) => {
    const storage = new MemoryStorage()
    const state = createStarterState(() => 0)
    state.cards[0][field] = value
    const serialized = JSON.stringify(state)
    storage.setItem('forgebound.game-state.v1', serialized)
    expect(() => new LocalGameRepository(storage).load()).toThrow(/unsupported shape/)
    expect(storage.getItem('forgebound.game-state.v1')).toBe(serialized)
  })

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

  it('adds unique unmodified cards of the selected base with their own rolls', () => {
    const storage = new MemoryStorage()
    const repository = new LocalGameRepository(storage)
    const rolls = [0.5, 0.999]
    const service = new GameService(repository, () => {
      const value = rolls.shift()
      if (value === undefined) throw new Error('Unexpected random roll.')
      return value
    })
    const before = service.getState()

    const first = service.addBaseCard('incinerate')
    const second = service.addBaseCard('incinerate')

    expect(first.card).toMatchObject({
      baseId: 'incinerate', name: 'Incinerate', rarity: 'normal', affixes: [], baseDamage: 2,
    })
    expect(second.card).toMatchObject({ baseId: 'incinerate', rarity: 'normal', affixes: [], baseDamage: 3 })
    expect(first.card.id).not.toBe(second.card.id)
    expect(second.state.cards).toEqual([...before.cards, first.card, second.card])
    expect(second.state.currencies).toEqual(before.currencies)
    expect(repository.load()).toEqual(second.state)
  })

  it('does not save a card for an unknown base', () => {
    const storage = new MemoryStorage()
    const service = new GameService(new LocalGameRepository(storage))
    const before = service.getState()
    const serialized = storage.getItem('forgebound.game-state.v1')

    expect(() => service.addBaseCard('missing-base')).toThrow('Unknown card base "missing-base".')
    expect(storage.getItem('forgebound.game-state.v1')).toBe(serialized)
    expect(service.getState()).toEqual(before)
  })

  it('persists Incinerate damage rerolled by crafting through reloads', () => {
    const storage = new MemoryStorage()
    const repository = new LocalGameRepository(storage)
    const baseIndex = CARD_BASES.findIndex((base) => base.id === 'incinerate')
    const values = [(baseIndex + 0.5) / CARD_BASES.length, 0, 0.5]
    const service = new GameService(repository, () => {
      const value = values.shift()
      if (value === undefined) throw new Error('Unexpected random roll.')
      return value
    })
    const generated = service.generateRandomCard().card
    expect(generated).toMatchObject({ baseId: 'incinerate', baseDamage: 2 })
    expect(repository.load().cards.find((card) => card.id === generated.id)?.baseDamage).toBe(2)

    const crafted = new GameService(repository, () => 0).craft(generated.id, 'transmute')
    expect(crafted.ok).toBe(true)
    expect(repository.load().cards.find((card) => card.id === generated.id)?.baseDamage).toBe(1)
  })

  it.each([undefined, 0, 4, 1.5])('rejects invalid saved Incinerate rolls without overwriting them', (baseDamage) => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    state.cards.push({
      id: 'invalid-incinerate',
      baseId: 'incinerate',
      name: 'Incinerate',
      rarity: 'normal',
      itemLevel: 1,
      affixes: [],
      baseDamage,
    })
    const serialized = JSON.stringify(state)
    storage.setItem('forgebound.game-state.v1', serialized)

    expect(() => new LocalGameRepository(storage).load()).toThrow(/unsupported shape/)
    expect(storage.getItem('forgebound.game-state.v1')).toBe(serialized)
  })

  it('resets every crafting material to 100 without changing cards or decks', () => {
    const storage = new MemoryStorage()
    const repository = new LocalGameRepository(storage)
    const state = createStarterState()
    state.currencies.transmutation = 0
    state.currencies.augmentation = 500
    repository.save(state)
    storage.setItem('forgebound.decks.v1', 'unchanged decks')

    const result = new GameService(repository).resetCraftingMaterials()
    const expectedCurrencies = Object.fromEntries(
      Object.keys(state.currencies).map((currency) => [currency, 100]),
    )

    expect(result).toEqual({ ...state, currencies: expectedCurrencies })
    expect(repository.load()).toEqual(result)
    expect(storage.getItem('forgebound.decks.v1')).toBe('unchanged decks')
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
    const card = state.cards.find((candidate) => candidate.id === 'card-star-cinderhook')!
    card.name = 'Thunder-marked Cinderwake Hook'
    card.affixes = [
      { definitionId: 'storm-touched', name: 'Thunder-marked', type: 'prefix', stat: 'damage', value: 4 },
    ]
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const loadedState = new LocalGameRepository(storage).load()

    expect(loadedState.cards.find((candidate) => candidate.id === card.id)).toEqual(card)
    expect(JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null').cards
      .find((candidate: { id: string }) => candidate.id === card.id).affixes).toEqual(card.affixes)
  })

  it('persists fire affix values and the Kindled marker', () => {
    const storage = new MemoryStorage()
    const repository = new LocalGameRepository(storage)
    const state = createStarterState()
    const card = state.cards.find((candidate) => candidate.id === 'card-cinderbrand')!
    card.rarity = 'rare'
    card.affixes = [
      { definitionId: 'ember-fed', name: 'Ember-fed', type: 'prefix', stat: 'utility', value: 3, effect: 'additional-burn' },
      { definitionId: 'kindled', name: 'Kindled', type: 'prefix', stat: 'utility', value: 1, effect: 'kindled' },
    ]
    repository.save(state)

    expect(repository.load().cards.find((candidate) => candidate.id === card.id)?.affixes).toEqual(card.affixes)
  })

  it('restores five fire attacks, four defenses, and one utility card', () => {
    const storage = new MemoryStorage()
    const service = new GameService(new LocalGameRepository(storage))

    const restoredState = service.reset()
    const bases = restoredState.cards.map(
      (card) => CARD_BASES.find((base) => base.id === card.baseId),
    )
    const persistedState = JSON.parse(storage.getItem('forgebound.game-state.v1') ?? 'null')

    expect(restoredState.cards).toHaveLength(10)
    expect(bases.filter((base) => base?.category === 'Attack' && base.element === 'fire')).toHaveLength(5)
    expect(bases.filter((base) => base?.category === 'Defense' && base.element === null)).toHaveLength(4)
    expect(bases.filter((base) => base?.category === 'Utility' && base.element === null)).toHaveLength(1)
    expect(new Set(restoredState.cards.map((card) => card.id)).size).toBe(10)
    expect(persistedState.cards).toEqual(restoredState.cards)
  })

  it('refreshes saved card and affix names from their current definitions', () => {
    const storage = new MemoryStorage()
    const state = createStarterState()
    const fireCard = state.cards.find((card) => card.id === 'card-star-cinderhook')!
    fireCard.name = 'Storm-touched Cinderhook'
    fireCard.affixes[0].name = 'Storm-touched'
    const wardCard = state.cards.find((card) => card.id === 'card-ashen-ward')!
    wardCard.name = 'Ashen Ward'
    wardCard.affixes[0].name = 'Tempered'
    wardCard.affixes[1].name = 'of the Bulwark'
    wardCard.affixes[2].name = 'of Stillness'
    storage.setItem('forgebound.game-state.v1', JSON.stringify(state))

    const refreshedState = new LocalGameRepository(storage).load()

    expect(refreshedState.cards.find((card) => card.id === 'card-star-cinderhook')).toMatchObject({
      name: 'Star-sighted Cinderwake Hook',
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
