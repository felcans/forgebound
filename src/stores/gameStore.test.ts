import { beforeEach, describe, expect, it } from 'vitest'
import { createStarterState } from '../game/catalog'
import { COLLECTION_PAGE_SIZE, useGameStore } from './gameStore'

const cards = createStarterState().cards

describe('game presentation store', () => {
  beforeEach(() => {
    useGameStore.setState({
      activeScene: 'title',
      selectedCardId: cards[0].id,
      cardSnapshot: cards,
      collectionPage: 0,
    })
  })

  it('keeps a valid selected card and clamps the page when the snapshot shrinks', () => {
    useGameStore.getState().selectCard(cards[1].id)
    useGameStore.getState().setCollectionPage(1)
    useGameStore.getState().setCardSnapshot(cards.slice(0, 2))

    expect(useGameStore.getState().selectedCardId).toBe(cards[1].id)
    expect(useGameStore.getState().collectionPage).toBe(0)
  })

  it('selects the first remaining card or clears selection when none remain', () => {
    useGameStore.getState().selectCard(cards[5].id)
    useGameStore.getState().setCardSnapshot(cards.slice(0, 2))
    expect(useGameStore.getState().selectedCardId).toBe(cards[0].id)

    useGameStore.getState().setCardSnapshot([])
    expect(useGameStore.getState().selectedCardId).toBeNull()
    expect(useGameStore.getState().collectionPage).toBe(0)
  })

  it('bounds collection page changes to the available pages', () => {
    useGameStore.getState().setCollectionPage(-1)
    expect(useGameStore.getState().collectionPage).toBe(0)

    useGameStore.getState().setCollectionPage(1.8)
    expect(useGameStore.getState().collectionPage).toBe(1)

    useGameStore.getState().setCollectionPage(COLLECTION_PAGE_SIZE + 10)
    expect(useGameStore.getState().collectionPage).toBe(1)
  })
})
