import { CARD_BASES } from './cardbase'
import type { CardInstance, DeckDefinition } from './types'

export const DECK_SIZE = 10
export const OFFENSIVE_SLOT_COUNT = 5

export type DeckSlotRole = 'offensive' | 'defensive'

export interface DeckValidation {
  isValid: boolean
  offensiveCount: number
  defensiveCount: number
  emptySlots: number
  errors: string[]
}

const cardBasesById = new Map(CARD_BASES.map((base) => [base.id, base]))

export function getDeckSlotRole(slotIndex: number): DeckSlotRole | null {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= DECK_SIZE) return null
  return slotIndex < OFFENSIVE_SLOT_COUNT ? 'offensive' : 'defensive'
}

export function getCardDeckRole(card: CardInstance): DeckSlotRole | null {
  const category = cardBasesById.get(card.baseId)?.category
  if (category === 'Attack' || category === 'Spell') return 'offensive'
  if (category === 'Defense' || category === 'Utility') return 'defensive'
  return null
}

export function createStarterDeck(
  inventory: CardInstance[],
  id: string,
  name: string,
  updatedAt: string,
): DeckDefinition {
  const offensiveCards = inventory.filter((card) => cardBasesById.get(card.baseId)?.category === 'Attack')
  const defensiveCards = [
    ...inventory.filter((card) => cardBasesById.get(card.baseId)?.category === 'Defense'),
    ...inventory.filter((card) => cardBasesById.get(card.baseId)?.category === 'Utility'),
  ]
  const cardIds = [
    ...offensiveCards.slice(0, OFFENSIVE_SLOT_COUNT).map((card) => card.id),
    ...Array<string | null>(Math.max(0, OFFENSIVE_SLOT_COUNT - offensiveCards.length)).fill(null),
    ...defensiveCards.slice(0, OFFENSIVE_SLOT_COUNT).map((card) => card.id),
    ...Array<string | null>(Math.max(0, OFFENSIVE_SLOT_COUNT - defensiveCards.length)).fill(null),
  ]

  return { id, name, cardIds, updatedAt }
}

export function createEmptyDeck(id: string, name: string, updatedAt: string): DeckDefinition {
  return {
    id,
    name,
    cardIds: Array<string | null>(DECK_SIZE).fill(null),
    updatedAt,
  }
}

export function validateDeck(deck: DeckDefinition, inventory: CardInstance[]): DeckValidation {
  const errors: string[] = []
  const cardsById = new Map(inventory.map((card) => [card.id, card]))
  const assignedCardIds = new Set<string>()
  let offensiveCount = 0
  let defensiveCount = 0
  let emptySlots = 0

  if (deck.cardIds.length !== DECK_SIZE) {
    errors.push(`A deck must have exactly ${DECK_SIZE} slots.`)
  }

  deck.cardIds.forEach((cardId, slotIndex) => {
    if (cardId === null) {
      emptySlots += 1
      return
    }

    const card = cardsById.get(cardId)
    if (!card) {
      errors.push(`${cardId} is not in the current inventory.`)
      return
    }

    if (assignedCardIds.has(cardId)) {
      errors.push(`${card.name} is assigned to more than one slot.`)
      return
    }
    assignedCardIds.add(cardId)

    const slotRole = getDeckSlotRole(slotIndex)
    const cardRole = getCardDeckRole(card)
    if (!slotRole || !cardRole || slotRole !== cardRole) {
      errors.push(`${card.name} does not match its ${slotRole ?? 'unknown'} slot.`)
      return
    }

    if (slotRole === 'offensive') offensiveCount += 1
    else defensiveCount += 1
  })

  if (emptySlots > 0) errors.push(`${emptySlots} slot${emptySlots === 1 ? ' is' : 's are'} empty.`)

  return {
    isValid: errors.length === 0,
    offensiveCount,
    defensiveCount,
    emptySlots,
    errors,
  }
}

export function assignDeckCard(
  deck: DeckDefinition,
  slotIndex: number,
  cardId: string | null,
  inventory: CardInstance[],
): DeckDefinition {
  const slotRole = getDeckSlotRole(slotIndex)
  if (!slotRole) throw new RangeError(`Deck slot index must be between 0 and ${DECK_SIZE - 1}.`)

  if (cardId !== null) {
    const card = inventory.find((candidate) => candidate.id === cardId)
    if (!card) throw new Error(`Card ${cardId} is not in the current inventory.`)
    if (getCardDeckRole(card) !== slotRole) {
      throw new Error(`${card.name} cannot be placed in a ${slotRole} slot.`)
    }
    if (deck.cardIds.some((assignedId, index) => index !== slotIndex && assignedId === cardId)) {
      throw new Error(`${card.name} is already assigned to this deck.`)
    }
  }

  const cardIds = [...deck.cardIds]
  cardIds[slotIndex] = cardId
  return { ...deck, cardIds }
}
