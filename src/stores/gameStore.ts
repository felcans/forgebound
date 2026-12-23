import { create } from 'zustand'
import { createStarterState } from '../game/catalog'
import type { CardInstance } from '../game/types'

export type GameScene = 'title' | 'forge' | 'maps' | 'combat' | 'collection' | 'decks'

interface GameStore {
  activeScene: GameScene
  selectedCardId: string | null
  selectedBaseId: string
  inventoryQuery: string
  cardSnapshot: CardInstance[]
  setScene: (scene: GameScene) => void
  selectCard: (cardId: string | null) => void
  setCardSnapshot: (cards: CardInstance[]) => void
  setSelectedBaseId: (baseId: string) => void
  setInventoryQuery: (query: string) => void
}

const initialCards = createStarterState().cards

export const useGameStore = create<GameStore>((set) => ({
  activeScene: 'title',
  selectedCardId: initialCards[0]?.id ?? null,
  selectedBaseId: initialCards[0]?.baseId ?? '',
  inventoryQuery: '',
  cardSnapshot: initialCards,
  setScene: (activeScene) => set({ activeScene }),
  selectCard: (selectedCardId) => set((state) => ({
    selectedCardId,
    selectedBaseId: state.cardSnapshot.find((card) => card.id === selectedCardId)?.baseId
      ?? state.selectedBaseId,
  })),
  setCardSnapshot: (cards) => set((state) => {
    const selectedCard = cards.find((card) => card.id === state.selectedCardId) ?? cards[0]

    return {
      cardSnapshot: cards,
      selectedCardId: selectedCard?.id ?? null,
      selectedBaseId: selectedCard?.baseId ?? state.selectedBaseId,
    }
  }),
  setSelectedBaseId: (selectedBaseId) => set({ selectedBaseId }),
  setInventoryQuery: (inventoryQuery) => set({ inventoryQuery }),
}))
