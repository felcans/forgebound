import { createStarterState } from '../game/catalog'
import { AFFIXES } from '../game/affix'
import { CARD_BASES } from '../game/cardbase'
import { normalizeCardRarity } from '../game/cardRarity'
import type { GameRepository } from '../application/GameRepository'
import type { CardInstance, GameState, StatRange } from '../game/types'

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
    const baseDamage = normalizedCard.baseDamage ?? (base ? legacyValue(base.damageRange) : undefined)
    const baseBlock = normalizedCard.baseBlock ?? (base ? legacyValue(base.blockRange) : undefined)
    const baseUtility = normalizedCard.baseUtility
      ?? (base ? (base.id === 'thunderhead-shelter' ? 2 : base.utilityRange.minValue) : undefined)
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
      || baseDamage !== card.baseDamage || baseBlock !== card.baseBlock || baseUtility !== card.baseUtility
      || affixes.some((affix, index) => affix !== normalizedCard.affixes[index])
    if (!cardChanged) return card

    stateChanged = true
    return { ...normalizedCard, name, affixes, baseDamage, baseBlock, baseUtility }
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
    && hasValidBaseStats(card)
  ))
}

function legacyValue(range: StatRange): number {
  // Old fixed values became the upper end of a ±3 range.
  return range.maxValue === 0 ? 0 : range.maxValue - 3
}

function hasValidBaseStats(card: CardInstance): boolean {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  const valid = (value: number | undefined, range: StatRange | undefined) => (
    value === undefined || (Number.isInteger(value) && value >= (range?.minValue ?? 0)
      && (!range || value <= range.maxValue))
  )
  return (card.baseId !== 'incinerate' || card.baseDamage !== undefined)
    && valid(card.baseDamage, base?.damageRange)
    && valid(card.baseBlock, base?.blockRange)
    && valid(card.baseUtility, base?.utilityRange)
}
