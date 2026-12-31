import { describe, expect, it } from 'vitest'
import { CARD_BASES } from './cardbase'
import {
  assignDeckCard,
  createEmptyDeck,
  createStarterDeck,
  validateDeck,
} from './decks'
import { createStarterState } from './catalog'
import type { CardInstance } from './types'

function cardForBase(baseId: string, id: string): CardInstance {
  const base = CARD_BASES.find((candidate) => candidate.id === baseId)
  if (!base) throw new Error(`Missing card base: ${baseId}`)

  return {
    id,
    baseId,
    name: base.name,
    rarity: 'normal',
    itemLevel: base.itemLevel,
    affixes: [],
  }
}

describe('deck composition', () => {
  it('creates a complete premade deck with five attacks, four defenses, and one utility', () => {
    const inventory = createStarterState().cards
    const deck = createStarterDeck(inventory, 'starter-deck', 'Starter Deck', '2026-12-21T00:00:00.000Z')
    const validation = validateDeck(deck, inventory)

    expect(deck.cardIds).toHaveLength(10)
    expect(deck.cardIds.every((cardId) => cardId !== null)).toBe(true)
    expect(validation).toMatchObject({
      isValid: true,
      offensiveCount: 5,
      defensiveCount: 5,
      emptySlots: 0,
    })
    const categories = deck.cardIds.map((cardId) => (
      CARD_BASES.find((base) => base.id === inventory.find((card) => card.id === cardId)?.baseId)?.category
    ))
    expect(categories.filter((category) => category === 'Attack')).toHaveLength(5)
    expect(categories.filter((category) => category === 'Defense')).toHaveLength(4)
    expect(categories.filter((category) => category === 'Utility')).toHaveLength(1)
  })

  it('uses utility cards in defensive slots and leaves missing slots open', () => {
    const inventory = [
      cardForBase('ember-strike', 'attack'),
      cardForBase('wild-call', 'spell'),
      cardForBase('frost-wall', 'defense'),
      cardForBase('iron-focus', 'utility'),
    ]
    const deck = createStarterDeck(inventory, 'starter-deck', 'Starter Deck', '2026-12-21T00:00:00.000Z')

    expect(deck.cardIds[0]).toBe('attack')
    expect(deck.cardIds[5]).toBe('defense')
    expect(deck.cardIds[6]).toBe('utility')
    expect(validateDeck(deck, inventory)).toMatchObject({
      isValid: false,
      offensiveCount: 1,
      defensiveCount: 2,
      emptySlots: 7,
    })
  })

  it('prefers defense cards over utility when enough defenses are available', () => {
    const inventory = [
      cardForBase('iron-focus', 'utility'),
      ...Array.from({ length: 5 }, (_, index) => cardForBase('frost-wall', `defense-${index}`)),
    ]
    const deck = createStarterDeck(inventory, 'starter-deck', 'Starter Deck', '2026-12-21T00:00:00.000Z')

    expect(deck.cardIds.slice(5)).toEqual([
      'defense-0', 'defense-1', 'defense-2', 'defense-3', 'defense-4',
    ])
  })

  it('allows Spell and Utility cards in their matching slot groups', () => {
    const attacks = createStarterState().cards.filter((card) => (
      CARD_BASES.find((base) => base.id === card.baseId)?.category === 'Attack'
    )).slice(0, 4)
    const defenses = createStarterState().cards.filter((card) => (
      CARD_BASES.find((base) => base.id === card.baseId)?.category === 'Defense'
    )).slice(0, 4)
    const mixedInventory = [...attacks, cardForBase('wild-call', 'spell-card'), ...defenses, cardForBase('iron-focus', 'utility-card')]
    let deck = createEmptyDeck('mixed', 'Mixed', '2026-12-21T00:00:00.000Z')
    mixedInventory.forEach((card, index) => {
      deck = assignDeckCard(deck, index, card.id, mixedInventory)
    })

    expect(validateDeck(deck, mixedInventory).isValid).toBe(true)
    expect(deck.cardIds[4]).toBe('spell-card')
    expect(deck.cardIds[9]).toBe('utility-card')
  })

  it('rejects empty, duplicate, unavailable, and category-mismatched slots', () => {
    const inventory = createStarterState().cards
    const deck = createStarterDeck(inventory, 'starter-deck', 'Starter Deck', '2026-12-21T00:00:00.000Z')
    const incompleteDeck = { ...deck, cardIds: deck.cardIds.map((cardId, index) => index === 0 ? null : cardId) }
    const duplicateDeck = { ...deck, cardIds: [...deck.cardIds] }
    duplicateDeck.cardIds[0] = duplicateDeck.cardIds[5]

    expect(validateDeck(incompleteDeck, inventory).isValid).toBe(false)
    expect(validateDeck(duplicateDeck, inventory).isValid).toBe(false)
    expect(validateDeck(deck, inventory.slice(1)).isValid).toBe(false)
    expect(() => assignDeckCard(deck, 0, deck.cardIds[5], inventory)).toThrow(/cannot be placed/)
    expect(() => assignDeckCard(deck, 1, deck.cardIds[0], inventory)).toThrow(/already assigned/)
  })
})
