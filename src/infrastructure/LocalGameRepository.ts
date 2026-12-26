import { createStarterState } from '../game/catalog'
import { AFFIXES } from '../game/affix'
import { CARD_BASES } from '../game/cardbase'
import type { GameRepository } from '../application/GameRepository'
import type { GameState } from '../game/types'

const STORAGE_KEY = 'forgebound.game-state.v1'

export class LocalGameRepository implements GameRepository {
  private readonly storage: Storage

  constructor(storage: Storage) {
    this.storage = storage
  }

  load(): GameState {
    const serialized = this.storage.getItem(STORAGE_KEY)
    if (serialized === null) {
      const starterState = createStarterState()
      this.save(starterState)
      return starterState
    }

    let value: unknown
    try {
      value = JSON.parse(serialized)
    } catch (error) {
      throw new Error('Saved Forgebound data is invalid JSON. It was not overwritten.', { cause: error })
    }

    if (!isGameState(value)) {
      throw new Error('Saved Forgebound data has an unsupported shape. It was not overwritten.')
    }

    const refreshedState = refreshDisplayNames(value)
    if (refreshedState !== value) this.save(refreshedState)
    return refreshedState
  }

  save(state: GameState): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(state))
  }
}

function refreshDisplayNames(state: GameState): GameState {
  const basesById = new Map(CARD_BASES.map((base) => [base.id, base]))
  const affixesById = new Map(AFFIXES.map((affix) => [affix.id, affix]))
  let stateChanged = false
  const cards = state.cards.map((card) => {
    const base = basesById.get(card.baseId)
    const affixes = card.affixes.map((affix) => {
      const definition = affixesById.get(affix.definitionId)
      return definition && definition.name !== affix.name
        ? { ...affix, name: definition.name }
        : affix
    })
    const prefix = affixes.find((affix) => affix.type === 'prefix')
    const suffix = affixes.find((affix) => affix.type === 'suffix')
    const name = base
      ? `${prefix ? `${prefix.name} ` : ''}${base.name}${suffix ? ` ${suffix.name}` : ''}`
      : card.name
    const cardChanged = name !== card.name
      || affixes.some((affix, index) => affix !== card.affixes[index])
    if (!cardChanged) return card

    stateChanged = true
    return { ...card, name, affixes }
  })

  return stateChanged ? { ...state, cards } : state
}

function isGameState(value: unknown): value is GameState {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<GameState>
  if (candidate.schemaVersion !== 1 || !Array.isArray(candidate.cards)) return false
  if (typeof candidate.currencies !== 'object' || candidate.currencies === null) return false
  const currencyIds = ['transmutation', 'augmentation', 'regal', 'exalt', 'chaos', 'divine', 'annulment'] as const
  const currencies = candidate.currencies
  if (!currencies || !currencyIds.every((id) => Number.isInteger(currencies[id]) && currencies[id] >= 0)) return false
  return candidate.cards.every((card) => (
    typeof card === 'object'
    && card !== null
    && typeof card.id === 'string'
    && typeof card.baseId === 'string'
    && typeof card.name === 'string'
    && ['normal', 'magic', 'rare', 'unique', 'legendary', 'mythic'].includes(card.rarity)
    && Number.isInteger(card.itemLevel)
    && Array.isArray(card.affixes)
  ))
}
