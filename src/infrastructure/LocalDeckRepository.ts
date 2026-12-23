import type { DeckDefinition } from '../game/types'
import type { DeckRepository } from '../application/DeckRepository'
import { DECK_SIZE } from '../game/decks'

const STORAGE_KEY = 'forgebound.decks.v1'

export class LocalDeckRepository implements DeckRepository {
  private readonly storage: Storage

  constructor(storage: Storage) {
    this.storage = storage
  }

  load(): DeckDefinition[] | null {
    const serialized = this.storage.getItem(STORAGE_KEY)
    if (serialized === null) return null

    let value: unknown
    try {
      value = JSON.parse(serialized)
    } catch (error) {
      throw new Error('Saved Forgebound decks are invalid JSON. They were not overwritten.', { cause: error })
    }

    if (!Array.isArray(value) || !value.every(isDeckDefinition)) {
      throw new Error('Saved Forgebound decks have an unsupported shape. They were not overwritten.')
    }
    return value
  }

  save(decks: DeckDefinition[]): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(decks))
  }
}

function isDeckDefinition(value: unknown): value is DeckDefinition {
  if (typeof value !== 'object' || value === null) return false
  const deck = value as Partial<DeckDefinition>
  return (
    typeof deck.id === 'string'
    && typeof deck.name === 'string'
    && Array.isArray(deck.cardIds)
    && deck.cardIds.length === DECK_SIZE
    && deck.cardIds.every((cardId) => cardId === null || typeof cardId === 'string')
    && typeof deck.updatedAt === 'string'
  )
}
