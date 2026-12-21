import { beforeEach, describe, expect, it } from 'vitest'
import { createStarterState } from '../game/catalog'
import { useGameStore } from './gameStore'

const cards = createStarterState().cards

describe('game presentation store', () => {
  beforeEach(() => {
    useGameStore.setState({
      activeScene: 'title',
      selectedCardId: cards[0].id,
      selectedBaseId: cards[0].baseId,
      inventoryQuery: '',
      cardSnapshot: cards,
    })
  })

  it('keeps a valid selected card when the shared inventory refreshes', () => {
    useGameStore.getState().selectCard(cards[1].id)
    useGameStore.getState().setCardSnapshot(cards)

    expect(useGameStore.getState().selectedCardId).toBe(cards[1].id)
    expect(useGameStore.getState().selectedBaseId).toBe(cards[1].baseId)
  })

  it('selects the first remaining card or clears selection when none remain', () => {
    useGameStore.getState().selectCard(cards[5].id)
    useGameStore.getState().setCardSnapshot(cards.slice(0, 2))
    expect(useGameStore.getState().selectedCardId).toBe(cards[0].id)

    useGameStore.getState().setCardSnapshot([])
    expect(useGameStore.getState().selectedCardId).toBeNull()
  })
})
