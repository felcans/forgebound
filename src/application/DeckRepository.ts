import type { DeckDefinition } from '../game/types'

export interface DeckRepository {
  load(): DeckDefinition[] | null
  save(decks: DeckDefinition[]): void
}
