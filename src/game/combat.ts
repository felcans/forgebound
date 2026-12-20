import { CARD_BASES, getCardBaseAffixes } from './cardbase'
import type {
  AffixDefinition,
  CardAffix,
  CardBaseAffix,
  CardBaseDefinition,
  CardInstance,
  CombatState,
  EnemyAilment,
  EnemyDefinition,
  EnemyIntent,
  Element,
  RandomSource,
  UtilityAffixEffect,
} from './types'

export interface CombatSetup {
  playerHealth?: number
  maxPlayerHealth?: number
  enemy?: EnemyDefinition
  enemyHealth?: number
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
    throw new RangeError('Maximum health must be an integer at least as large as current health.')
  }
  if (setup.enemyHealth !== undefined && (!Number.isInteger(setup.enemyHealth) || setup.enemyHealth < 1)) {
    throw new RangeError('Enemy health must be a positive integer.')
  }
  if (!Number.isInteger(setup.energy ?? 3) || (setup.energy ?? 3) < 0) {
    throw new RangeError('Energy must be a non-negative integer.')
  }

  const enemy: EnemyDefinition = setup.enemy ?? {
    id: 'training-enemy',
    name: 'Training Enemy',
    description: 'A practice foe for combat testing.',
    maxHealth: setup.enemyHealth ?? 20,
    intents: [{ type: 'attack', damage: 0 }],
  }
  if (!Number.isInteger(enemy.maxHealth) || enemy.maxHealth < 1 || enemy.intents.length === 0) {
    throw new Error(`Enemy "${enemy.id}" must have positive health and at least one intent.`)
  }
  const enemyHealth = setup.enemyHealth ?? enemy.maxHealth
  const drawPile = [...deck]
  const hand = drawPile.splice(0, openingHandSize)
  const playerHealth = setup.playerHealth ?? 30

  return {
    drawPile,
    hand,
    discardPile: [],
    exhaustPile: [],
    playerHealth,
    maxPlayerHealth: setup.maxPlayerHealth ?? playerHealth,
    playerBlock: 0,
    enemyId: enemy.id,
    enemyName: enemy.name,
    enemyMaxHealth: Math.max(enemy.maxHealth, enemyHealth),
    enemyHealth,
    enemyBlock: 0,
    enemyIntent: enemy.intents[0],
    enemyIntentIndex: 0,
    enemyAilments: { burn: 0, bleed: 0, freeze: 0 },
    energy: setup.energy ?? 3,
    cardsPlayedThisTurn: 0,
    nextCardCostReduction: 0,
    turnNumber: 1,
    phase: 'player-turn',
    combatLog: [`${enemy.name} prepares: ${describeEnemyIntent(enemy.intents[0])}.`],
  }
}

export function playCard(
  state: CombatState,
  cardId: string,
  random: RandomSource = Math.random,
): PlayCardResult {
  if (state.phase !== 'player-turn') {
    return { ok: false, error: { code: 'ENCOUNTER_COMPLETE', message: 'This encounter is no longer in progress.' } }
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
    exhaustPile: [...state.exhaustPile],
    enemyAilments: { ...state.enemyAilments },
    combatLog: [...state.combatLog],
    playerBlock: state.playerBlock + block,
    energy: state.energy - energySpent,
    cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
    nextCardCostReduction: 0,
  }

  let damageDealt = dealDamage(nextState, damage)
  let elementalMessage: string | null = null
  if (damage > 0 && nextState.enemyHealth > 0) {
    if (base.element === 'lightning') damageDealt += dealDamage(nextState, 2)
    elementalMessage = applyElementalEffect(nextState, base.element)
  }

  for (const affix of getCardBaseAffixes(base)) {
    if (affix.type === 'utility') {
      damageDealt += applyUtilityEffect(nextState, affix.effect, affix.value, random)
    }
  }
  for (const affix of card.affixes) {
    if (affix.stat === 'utility' && affix.effect) {
      damageDealt += applyUtilityEffect(nextState, affix.effect, affix.value, random)
    }
  }

  nextState.discardPile.push(card)
  if (nextState.enemyHealth === 0) nextState.phase = 'victory'

  const messages = [`Played ${card.name}.`]
  if (damageDealt > 0) messages.push(`Dealt ${damageDealt} damage.`)
  if (elementalMessage) messages.push(elementalMessage)
  const blockGained = nextState.playerBlock - state.playerBlock
  if (blockGained > 0) messages.push(`Gained ${blockGained} block.`)
  for (const message of messages) appendCombatLog(nextState, message)

  return {
    ok: true,
    state: nextState,
    card,
    energySpent,
    damageDealt,
    blockGained,
  }
}

export function endTurn(
  state: CombatState,
  enemy: EnemyDefinition,
  random: RandomSource = Math.random,
): CombatState {
  if (state.phase !== 'player-turn') throw new Error('The player turn is not active.')
  if (enemy.id !== state.enemyId) throw new Error(`Enemy definition "${enemy.id}" does not match this encounter.`)
  if (enemy.intents.length === 0) throw new Error(`Enemy "${enemy.id}" must have at least one intent.`)

  const nextState: CombatState = {
    ...state,
    drawPile: [...state.drawPile],
    hand: [],
    discardPile: [...state.discardPile, ...state.hand],
    exhaustPile: [...state.exhaustPile],
    enemyAilments: { ...state.enemyAilments },
    combatLog: [...state.combatLog],
  }

  tickAilment(nextState, 'burn')
  tickAilment(nextState, 'bleed')
  if (nextState.enemyHealth === 0) {
    nextState.phase = 'victory'
    appendCombatLog(nextState, `${enemy.name} falls to its wounds.`)
    return nextState
  }

  if (nextState.enemyAilments.freeze > 0) {
    nextState.enemyAilments.freeze -= 1
    appendCombatLog(nextState, `${enemy.name} is frozen and loses its turn.`)
  } else {
    resolveEnemyIntent(nextState, state.enemyIntent)
  }

  if (nextState.playerHealth === 0) {
    nextState.phase = 'defeat'
    appendCombatLog(nextState, 'You have been defeated.')
    return nextState
  }

  nextState.playerBlock = 0
  nextState.turnNumber += 1
  nextState.energy = 3
  nextState.cardsPlayedThisTurn = 0
  advanceEnemyIntent(nextState, enemy)
  drawCards(nextState, 5, random)
  appendCombatLog(nextState, `Turn ${nextState.turnNumber} begins.`)
  return nextState
}

export function describeEnemyIntent(intent: EnemyIntent): string {
  switch (intent.type) {
    case 'attack': return `Attack for ${intent.damage}`
    case 'heavy-attack': return `Heavy attack for ${intent.damage}`
    case 'guard': return `Gain ${intent.block} block`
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

export function describeAffixDefinition(affix: AffixDefinition): string {
  if (affix.stat === 'utility') {
    if (!affix.effect) throw new Error(`Utility affix "${affix.id}" is missing an effect.`)
    return describeUtilityAffix({ effect: affix.effect, value: affix.minValue })
  }

  const range = affix.minValue === affix.maxValue
    ? `${affix.minValue}`
    : `${affix.minValue} to ${affix.maxValue}`

  switch (affix.stat) {
    case 'damage':
      return `Adds ${range} damage.`
    case 'block':
      return `Grants ${range} block.`
    case 'cost': {
      const minimum = Math.abs(affix.minValue)
      const maximum = Math.abs(affix.maxValue)
      const amount = minimum === maximum ? `${minimum}` : `${minimum} to ${maximum}`
      return affix.maxValue < 0
        ? `Reduces energy cost by ${amount}.`
        : `Increases energy cost by ${amount}.`
    }
  }
}

export function describeCardBaseAffix(
  affix: CardBaseAffix,
  base: CardBaseDefinition,
  stats: Pick<CardBaseDefinition, 'damage' | 'block'>,
): string {
  switch (affix.type) {
    case 'damage': return `Deal ${stats.damage} ${base.element.toLowerCase()} damage.`
    case 'block': return `Gain ${stats.block} block.`
    case 'utility': return describeUtilityAffix(affix)
  }
}

function applyUtilityEffect(
  state: CombatState,
  effect: UtilityAffixEffect,
  amount: number,
  random: RandomSource,
): number {
  const cardsPlayed = state.cardsPlayedThisTurn

  switch (effect) {
    case 'draw':
      drawCards(state, amount, random)
      break
    case 'draw-if-empty-hand':
      if (state.hand.length === 0) drawCards(state, amount, random)
      break
    case 'draw-if-small-hand':
      if (state.hand.length <= 2) drawCards(state, amount, random)
      break
    case 'draw-if-kill':
      if (state.enemyHealth === 0) drawCards(state, amount, random)
      break
    case 'draw-per-card-played':
      drawCards(state, amount * cardsPlayed, random)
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

function applyElementalEffect(state: CombatState, element: Element): string | null {
  switch (element) {
    case 'fire':
      state.enemyAilments.burn = Math.min(9, state.enemyAilments.burn + 2)
      return 'Applied 2 burn.'
    case 'physical':
      state.enemyAilments.bleed = Math.min(9, state.enemyAilments.bleed + 2)
      return 'Applied 2 bleed.'
    case 'ice':
      state.enemyAilments.freeze = Math.max(1, state.enemyAilments.freeze)
      return 'The enemy will lose its next turn to freeze.'
    case 'lightning':
    case 'beast':
      return null
  }
}

function tickAilment(state: CombatState, ailment: Extract<EnemyAilment, 'burn' | 'bleed'>): void {
  const stacks = state.enemyAilments[ailment]
  if (stacks === 0) return

  const damage = Math.min(state.enemyHealth, stacks)
  state.enemyHealth -= damage
  state.enemyAilments[ailment] = Math.max(0, stacks - 1)
  appendCombatLog(state, `${state.enemyName} takes ${damage} ${ailment} damage.`)
}

function resolveEnemyIntent(state: CombatState, intent: EnemyIntent): void {
  if (intent.type === 'guard') {
    state.enemyBlock += intent.block
    appendCombatLog(state, `${state.enemyName} gains ${intent.block} block.`)
    return
  }

  const absorbed = Math.min(state.playerBlock, intent.damage)
  const damage = intent.damage - absorbed
  state.playerBlock -= absorbed
  state.playerHealth = Math.max(0, state.playerHealth - damage)
  appendCombatLog(state, `${state.enemyName} deals ${damage} damage${absorbed > 0 ? ` (${absorbed} blocked)` : ''}.`)
}

function advanceEnemyIntent(state: CombatState, enemy: EnemyDefinition): void {
  state.enemyIntentIndex = (state.enemyIntentIndex + 1) % enemy.intents.length
  state.enemyIntent = enemy.intents[state.enemyIntentIndex]
  appendCombatLog(state, `${enemy.name} prepares: ${describeEnemyIntent(state.enemyIntent)}.`)
}

function drawCards(state: CombatState, amount: number, random: RandomSource): void {
  const count = Math.max(0, amount)
  for (let drawn = 0; drawn < count; drawn += 1) {
    if (state.drawPile.length === 0 && state.discardPile.length > 0) {
      state.drawPile = shuffle(state.discardPile, random)
      state.discardPile = []
    }
    const card = state.drawPile.shift()
    if (!card) break
    state.hand.push(card)
  }
}

function shuffle<T>(values: T[], random: RandomSource): T[] {
  const shuffled = [...values]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const value = random()
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Random source must return a value between 0 and 1.')
    }
    const swapIndex = Math.floor(value * (index + 1))
    const current = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = current
  }
  return shuffled
}

function heal(state: CombatState, amount: number): void {
  state.playerHealth = Math.min(state.maxPlayerHealth, state.playerHealth + amount)
}

function dealDamage(state: CombatState, amount: number): number {
  if (amount <= 0) return 0
  const absorbed = Math.min(state.enemyBlock, amount)
  state.enemyBlock -= absorbed
  const damage = Math.min(state.enemyHealth, amount - absorbed)
  state.enemyHealth -= damage
  return damage
}

function appendCombatLog(state: CombatState, message: string): void {
  state.combatLog = [...state.combatLog, message].slice(-8)
}
