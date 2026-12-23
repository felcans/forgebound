import { describe, expect, it } from 'vitest'
import { DeckService } from './DeckService'
import { LocalDeckRepository } from '../infrastructure/LocalDeckRepository'
import { LocalGameRepository } from '../infrastructure/LocalGameRepository'
import { getCardDeckRole, validateDeck } from '../game/decks'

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

describe('DeckService', () => {
  it('initializes a premade deck and persists create, rename, card edit, and delete actions', () => {
    const storage = new MemoryStorage()
    let id = 0
    let timestamp = 0
    const service = new DeckService(
      new LocalDeckRepository(storage),
      new LocalGameRepository(storage),
      () => `custom-${++id}`,
      () => `2026-12-21T00:00:0${timestamp++}.000Z`,
    )

    const initialState = service.getState()
    expect(initialState.decks).toHaveLength(1)
    expect(initialState.decks[0].name).toBe('Starter Deck')
    expect(validateDeck(initialState.decks[0], initialState.inventory).isValid).toBe(true)

    const customDeck = service.createDeck('Night Watch')
    expect(customDeck.cardIds).toHaveLength(10)
    expect(validateDeck(customDeck, initialState.inventory).isValid).toBe(false)
    const attackId = initialState.inventory.find((card) => getCardDeckRole(card) === 'offensive')?.id
    const defenseId = initialState.inventory.find((card) => getCardDeckRole(card) === 'defensive')?.id
    if (!attackId || !defenseId) throw new Error('Expected starter inventory to contain both deck roles.')
    service.setCard(customDeck.id, 0, attackId)
    expect(() => service.setCard(customDeck.id, 1, attackId)).toThrow(/already assigned/)
    service.renameDeck(customDeck.id, 'Moonlit Watch')
    service.setCard(customDeck.id, 0, null)

    const editedState = service.getState()
    expect(editedState.decks).toHaveLength(2)
    expect(editedState.decks.find((deck) => deck.id === customDeck.id)).toMatchObject({
      name: 'Moonlit Watch',
      cardIds: Array(10).fill(null),
    })
    expect(() => service.setCard(customDeck.id, 0, defenseId)).toThrow(/cannot be placed/)

    service.setCard('starter-deck', 0, null)
    service.resetStarterDeck(initialState.inventory)
    expect(validateDeck(service.getState().decks[0], initialState.inventory).isValid).toBe(true)

    service.deleteDeck(customDeck.id)
    expect(service.getState().decks.map((deck) => deck.id)).toEqual(['starter-deck'])
    expect(storage.getItem('forgebound.decks.v1')).not.toBeNull()
  })

  it('does not overwrite malformed saved deck data', () => {
    const storage = new MemoryStorage()
    storage.setItem('forgebound.decks.v1', '{')
    const service = new DeckService(
      new LocalDeckRepository(storage),
      new LocalGameRepository(storage),
    )

    expect(() => service.getState()).toThrow(/invalid JSON/)
    expect(storage.getItem('forgebound.decks.v1')).toBe('{')
  })
})
