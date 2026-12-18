import { CARD_BASES, getCardBaseAffixes } from './cardbase'
import type {
  CardBaseAffix,
  CardBaseDefinition,
  CardAffix,
  CardInstance,
  CombatState,
  UtilityAffixEffect,
} from './types'

export interface CombatSetup {
  playerHealth?: number
  maxPlayerHealth?: number
  enemyHealth: number
  energy?: number
  openingHandSize?: number
}

export interface PlayCardError {
  code: 'CARD_NOT_IN_HAND' | 'INSUFFICIENT_ENERGY' | 'UNKNOWN_CARD_BASE' | 'ENCOUNTER_COMPLETE'
  message: string
}

export type PlayCardResult =
  | {
      ok: true
      state: CombatState
      card: CardInstance
      energySpent: number
      damageDealt: number
      blockGained: number
    }
  | { ok: false; error: PlayCardError }

export interface ModifiedCardStats {
  damage: number
  block: number
  cost: number
}

export function getModifiedCardStats(
  base: CardBaseDefinition,
  card: Pick<CardInstance, 'affixes'>,
): ModifiedCardStats {
  const totals = card.affixes.reduce(
    (stats, affix) => {
      if (affix.type === 'prefix' || affix.type === 'suffix') {
        if (affix.stat === 'damage') stats.damage += affix.value
        if (affix.stat === 'block') stats.block += affix.value
        if (affix.stat === 'cost') stats.cost += affix.value
      }
      return stats
    },
    { damage: base.damage, block: base.block, cost: base.cost },
  )

  return {
    damage: Math.max(0, totals.damage),
    block: Math.max(0, totals.block),
    cost: Math.max(0, totals.cost),
  }
}

export function createCombatState(deck: CardInstance[], setup: CombatSetup): CombatState {
  const openingHandSize = setup.openingHandSize ?? 5
  if (!Number.isInteger(openingHandSize) || openingHandSize < 0) {
    throw new RangeError('Opening hand size must be a non-negative integer.')
  }
  if (!Number.isInteger(setup.playerHealth ?? 30) || (setup.playerHealth ?? 30) < 1) {
    throw new RangeError('Player health must be a positive integer.')
  }
  if (
    !Number.isInteger(setup.maxPlayerHealth ?? setup.playerHealth ?? 30)
    || (setup.maxPlayerHealth ?? setup.playerHealth ?? 30) < (setup.playerHealth ?? 30)
  ) {
    throw new RangeError('Maximum player health must be an integer at least as large as current health.')
  }
  if (!Number.isInteger(setup.enemyHealth) || setup.enemyHealth < 1) {
    throw new RangeError('Enemy health must be a positive integer.')
  }
  if (!Number.isInteger(setup.energy ?? 3) || (setup.energy ?? 3) < 0) {
    throw new RangeError('Energy must be a non-negative integer.')
  }

  const drawPile = [...deck]
  const hand = drawPile.splice(0, openingHandSize)
  const playerHealth = setup.playerHealth ?? 30

  return {
    drawPile,
    hand,
    discardPile: [],
    playerHealth,
    maxPlayerHealth: setup.maxPlayerHealth ?? playerHealth,
    playerBlock: 0,
    enemyHealth: setup.enemyHealth,
    energy: setup.energy ?? 3,
    cardsPlayedThisTurn: 0,
    nextCardCostReduction: 0,
  }
}

export function playCard(state: CombatState, cardId: string): PlayCardResult {
  if (state.enemyHealth <= 0) {
    return { ok: false, error: { code: 'ENCOUNTER_COMPLETE', message: 'This encounter is already complete.' } }
  }

  const handIndex = state.hand.findIndex((card) => card.id === cardId)
  if (handIndex < 0) {
    return { ok: false, error: { code: 'CARD_NOT_IN_HAND', message: 'That card is not in your hand.' } }
  }

  const card = state.hand[handIndex]
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) {
    return { ok: false, error: { code: 'UNKNOWN_CARD_BASE', message: 'That card has no matching base definition.' } }
  }

  const { damage, block, cost: printedCost } = getModifiedCardStats(base, card)
  const energySpent = Math.max(0, printedCost - state.nextCardCostReduction)
  if (state.energy < energySpent) {
    return { ok: false, error: { code: 'INSUFFICIENT_ENERGY', message: 'Not enough energy to play that card.' } }
  }

  const nextState: CombatState = {
    ...state,
    drawPile: [...state.drawPile],
    hand: state.hand.filter((_, index) => index !== handIndex),
    discardPile: [...state.discardPile],
    playerBlock: state.playerBlock + block,
    enemyHealth: Math.max(0, state.enemyHealth - damage),
    energy: state.energy - energySpent,
    cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
    nextCardCostReduction: 0,
  }

  let damageDealt = Math.min(state.enemyHealth, damage)
  for (const affix of getCardBaseAffixes(base)) {
    if (affix.type === 'utility') {
      damageDealt += applyUtilityEffect(nextState, affix.effect, affix.value)
    }
  }
  for (const affix of card.affixes) {
    if (affix.stat === 'utility' && affix.effect) {
      damageDealt += applyUtilityEffect(nextState, affix.effect, affix.value)
    }
  }

  nextState.discardPile.push(card)
  return {
    ok: true,
    state: nextState,
    card,
    energySpent,
    damageDealt,
    blockGained: nextState.playerBlock - state.playerBlock,
  }
}

export function describeUtilityAffix(affix: Pick<CardAffix, 'effect' | 'value'>): string {
  const amount = affix.value
  const cards = amount === 1 ? 'card' : 'cards'

  switch (affix.effect) {
    case 'draw': return `Draw ${amount} ${cards}.`
    case 'draw-if-empty-hand': return `If your hand is empty, draw ${amount} ${cards}.`
    case 'draw-if-small-hand': return `If you have 2 or fewer cards in hand, draw ${amount} ${cards}.`
    case 'draw-if-kill': return `If this defeats an enemy, draw ${amount} ${cards}.`
    case 'draw-per-card-played': return `Draw ${amount} ${cards} for each card played this turn.`
    case 'block': return `Gain ${amount} block.`
    case 'block-per-card-played': return `Gain ${amount} block for each card played this turn.`
    case 'block-if-no-block': return `If you have no block, gain ${amount} block.`
    case 'block-if-kill': return `If this defeats an enemy, gain ${amount} block.`
    case 'energy': return `Gain ${amount} energy.`
    case 'energy-if-empty-hand': return `If your hand is empty, gain ${amount} energy.`
    case 'energy-per-card-played': return `Gain ${amount} energy for each card played this turn.`
    case 'energy-if-kill': return `If this defeats an enemy, gain ${amount} energy.`
    case 'heal': return `Restore ${amount} health.`
    case 'heal-if-low-health': return `If you have half health or less, restore ${amount} health.`
    case 'heal-if-kill': return `If this defeats an enemy, restore ${amount} health.`
    case 'heal-per-card-played': return `Restore ${amount} health for each card played this turn.`
    case 'damage': return `Deal ${amount} bonus damage.`
    case 'damage-per-card-played': return `Deal ${amount} bonus damage for each card played this turn.`
    case 'reduce-next-cost': return `Reduce the next card's energy cost by ${amount}.`
    default: return 'No effect.'
  }
}

export function describeCardBaseAffix(
  affix: CardBaseAffix,
  base: CardBaseDefinition,
  stats: Pick<CardBaseDefinition, 'damage' | 'block'>,
): string {
  switch (affix.type) {
    case 'damage': return `Deal ${stats.damage} (${base.category.toLowerCase()}) damage.`
    case 'block': return `Gain ${stats.block} block.`
    case 'utility': return describeUtilityAffix(affix)
  }
}

function applyUtilityEffect(state: CombatState, effect: UtilityAffixEffect, amount: number): number {
  const cardsPlayed = state.cardsPlayedThisTurn

  switch (effect) {
    case 'draw':
      drawCards(state, amount)
      break
    case 'draw-if-empty-hand':
      if (state.hand.length === 0) drawCards(state, amount)
      break
    case 'draw-if-small-hand':
      if (state.hand.length <= 2) drawCards(state, amount)
      break
    case 'draw-if-kill':
      if (state.enemyHealth === 0) drawCards(state, amount)
      break
    case 'draw-per-card-played':
      drawCards(state, amount * cardsPlayed)
      break
    case 'block':
      state.playerBlock += amount
      break
    case 'block-per-card-played':
      state.playerBlock += amount * cardsPlayed
      break
    case 'block-if-no-block':
      if (state.playerBlock === 0) state.playerBlock += amount
      break
    case 'block-if-kill':
      if (state.enemyHealth === 0) state.playerBlock += amount
      break
    case 'energy':
      state.energy += amount
      break
    case 'energy-if-empty-hand':
      if (state.hand.length === 0) state.energy += amount
      break
    case 'energy-per-card-played':
      state.energy += amount * cardsPlayed
      break
    case 'energy-if-kill':
      if (state.enemyHealth === 0) state.energy += amount
      break
    case 'heal':
      heal(state, amount)
      break
    case 'heal-if-low-health':
      if (state.playerHealth <= state.maxPlayerHealth / 2) heal(state, amount)
      break
    case 'heal-if-kill':
      if (state.enemyHealth === 0) heal(state, amount)
      break
    case 'heal-per-card-played':
      heal(state, amount * cardsPlayed)
      break
    case 'damage':
      return dealDamage(state, amount)
    case 'damage-per-card-played':
      return dealDamage(state, amount * cardsPlayed)
    case 'reduce-next-cost':
      state.nextCardCostReduction += amount
      break
    default:
      throw new Error(`Unsupported utility affix effect: ${effect}`)
  }

  return 0
}

function drawCards(state: CombatState, amount: number): void {
  const count = Math.min(Math.max(0, amount), state.drawPile.length)
  state.hand.push(...state.drawPile.splice(0, count))
}

function heal(state: CombatState, amount: number): void {
  state.playerHealth = Math.min(state.maxPlayerHealth, state.playerHealth + amount)
}

function dealDamage(state: CombatState, amount: number): number {
  const dealt = Math.min(state.enemyHealth, amount)
  state.enemyHealth = Math.max(0, state.enemyHealth - amount)
  return dealt
}
