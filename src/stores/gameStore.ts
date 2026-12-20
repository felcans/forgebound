import { create } from 'zustand'
import { createStarterState } from '../game/catalog'
import type { CardInstance } from '../game/types'

export type GameScene = 'title' | 'forge' | 'maps' | 'combat' | 'collection'

export const COLLECTION_PAGE_SIZE = 4

interface GameStore {
  activeScene: GameScene
  selectedCardId: string | null
  cardSnapshot: CardInstance[]
  collectionPage: number
  setScene: (scene: GameScene) => void
  selectCard: (cardId: string | null) => void
  setCardSnapshot: (cards: CardInstance[]) => void
  setCollectionPage: (page: number) => void
}

const initialCards = createStarterState().cards

export const useGameStore = create<GameStore>((set) => ({
  activeScene: 'title',
  selectedCardId: initialCards[0]?.id ?? null,
  cardSnapshot: initialCards,
  collectionPage: 0,
  setScene: (activeScene) => set({ activeScene }),
  selectCard: (selectedCardId) => set({ selectedCardId }),
  setCardSnapshot: (cards) => set((state) => {
    const selectedCardId = cards.some((card) => card.id === state.selectedCardId)
      ? state.selectedCardId
      : cards[0]?.id ?? null
    const lastPage = Math.max(0, Math.ceil(cards.length / COLLECTION_PAGE_SIZE) - 1)

    return {
      cardSnapshot: cards,
      selectedCardId,
      collectionPage: Math.min(state.collectionPage, lastPage),
    }
  }),
  setCollectionPage: (page) => set((state) => {
    const lastPage = Math.max(0, Math.ceil(state.cardSnapshot.length / COLLECTION_PAGE_SIZE) - 1)
    return { collectionPage: Math.min(lastPage, Math.max(0, Math.floor(page))) }
  }),
}))
