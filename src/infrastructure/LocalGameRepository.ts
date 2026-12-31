import { createStarterState } from '../game/catalog'
import { AFFIXES } from '../game/affix'
import { CARD_BASES } from '../game/cardbase'
import { normalizeCardRarity } from '../game/cardRarity'
import type { GameRepository } from '../application/GameRepository'
import type { CardInstance, GameState } from '../game/types'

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

    const refreshedState = refreshSavedCards(value)
    if (refreshedState !== value) this.save(refreshedState)
    return refreshedState
  }

  save(state: GameState): void {
    this.storage.setItem(STORAGE_KEY, JSON.stringify({
      ...state,
      cards: state.cards.map(normalizeCardRarity),
    }))
  }
}

function refreshSavedCards(state: GameState): GameState {
  const basesById = new Map(CARD_BASES.map((base) => [base.id, base]))
  const affixesById = new Map(AFFIXES.map((affix) => [affix.id, affix]))
  let stateChanged = false
  const cards = state.cards.map((card) => {
    const normalizedCard = normalizeCardRarity(card)
    const base = basesById.get(normalizedCard.baseId)
    const affixes = normalizedCard.affixes.map((affix) => {
      const definition = affixesById.get(affix.definitionId)
      return definition && definition.name !== affix.name
        ? { ...affix, name: definition.name }
        : affix
    })
    const prefix = affixes.find((affix) => affix.type === 'prefix')
    const suffix = affixes.find((affix) => affix.type === 'suffix')
    const name = base
      ? `${prefix ? `${prefix.name} ` : ''}${base.name}${suffix ? ` ${suffix.name}` : ''}`
      : normalizedCard.name
    const cardChanged = normalizedCard !== card || name !== card.name
      || affixes.some((affix, index) => affix !== normalizedCard.affixes[index])
    if (!cardChanged) return card

    stateChanged = true
    return { ...normalizedCard, name, affixes }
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
    && hasValidBaseDamage(card)
  ))
}

function hasValidBaseDamage(card: CardInstance): boolean {
  const range = CARD_BASES.find((base) => base.id === card.baseId)?.damageRange
  if (card.baseDamage === undefined) return !range
  return Number.isInteger(card.baseDamage)
    && card.baseDamage >= (range?.minValue ?? 0)
    && (!range || card.baseDamage <= range.maxValue)
}
