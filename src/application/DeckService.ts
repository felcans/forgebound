import { assignDeckCard, createEmptyDeck, createStarterDeck } from '../game/decks'
import type { CardInstance, DeckDefinition } from '../game/types'
import type { DeckRepository } from './DeckRepository'
import type { GameRepository } from './GameRepository'

export interface DeckManagerState {
  decks: DeckDefinition[]
  inventory: CardInstance[]
}

export class DeckService {
  private readonly deckRepository: DeckRepository
  private readonly gameRepository: GameRepository
  private readonly createId: () => string
  private readonly now: () => string

  constructor(
    deckRepository: DeckRepository,
    gameRepository: GameRepository,
    createId: () => string = () => `deck-${crypto.randomUUID()}`,
    now: () => string = () => new Date().toISOString(),
  ) {
    this.deckRepository = deckRepository
    this.gameRepository = gameRepository
    this.createId = createId
    this.now = now
  }

  getState(): DeckManagerState {
    const inventory = this.gameRepository.load().cards
    let decks = this.deckRepository.load()
    if (decks === null) {
      decks = [createStarterDeck(inventory, 'starter-deck', 'Starter Deck', this.now())]
      this.deckRepository.save(decks)
    }
    return { decks, inventory }
  }

  createDeck(name: string): DeckDefinition {
    const normalizedName = name.trim()
    if (!normalizedName) throw new Error('Deck name cannot be empty.')

    const { decks } = this.getState()
    const deck = createEmptyDeck(this.createId(), normalizedName, this.now())
    this.deckRepository.save([...decks, deck])
    return deck
  }

  resetStarterDeck(inventory: CardInstance[]): void {
    const decks = this.deckRepository.load() ?? []
    const currentStarter = decks.find((deck) => deck.id === 'starter-deck')
    const starterDeck = createStarterDeck(
      inventory,
      'starter-deck',
      currentStarter?.name ?? 'Starter Deck',
      this.now(),
    )
    this.deckRepository.save(currentStarter
      ? decks.map((deck) => deck.id === 'starter-deck' ? starterDeck : deck)
      : [starterDeck, ...decks])
  }

  renameDeck(deckId: string, name: string): void {
    const normalizedName = name.trim()
    if (!normalizedName) throw new Error('Deck name cannot be empty.')

    const { decks } = this.getState()
    const deck = decks.find((candidate) => candidate.id === deckId)
    if (!deck) throw new Error(`Deck ${deckId} was not found.`)

    this.deckRepository.save(decks.map((candidate) => (
      candidate.id === deckId
        ? { ...candidate, name: normalizedName, updatedAt: this.now() }
        : candidate
    )))
  }

  setCard(deckId: string, slotIndex: number, cardId: string | null): void {
    const { decks, inventory } = this.getState()
    const deck = decks.find((candidate) => candidate.id === deckId)
    if (!deck) throw new Error(`Deck ${deckId} was not found.`)

    const updatedDeck = assignDeckCard(deck, slotIndex, cardId, inventory)
    updatedDeck.updatedAt = this.now()
    this.deckRepository.save(decks.map((candidate) => (
      candidate.id === deckId ? updatedDeck : candidate
    )))
  }

  deleteDeck(deckId: string): void {
    const { decks } = this.getState()
    if (!decks.some((deck) => deck.id === deckId)) {
      throw new Error(`Deck ${deckId} was not found.`)
    }
    this.deckRepository.save(decks.filter((deck) => deck.id !== deckId))
  }
}
