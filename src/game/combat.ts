import { CARD_BASES, getCardBaseAffixes } from './cardbase'
import { requireBaseStat, rollStat } from './cardStats'
import type {
  AffixDefinition,
  CardBaseAffix,
  CardBaseDefinition,
  CardInstance,
  CardTargeting,
  CombatEnemyState,
  CombatState,
  EncounterEnemyEntry,
  EnemyAilment,
  EnemyDefinition,
  EnemyIntent,
  EnemyIntentDefinition,
  Element,
  RandomSource,
  StatRange,
  UtilityAffixEffect,
} from './types'

export interface CombatSetup {
  playerHealth?: number
  maxPlayerHealth?: number
  enemies?: (EncounterEnemyEntry & { definition: EnemyDefinition })[]
  enemy?: EnemyDefinition
  enemyHealth?: number
  energy?: number
  openingHandSize?: number
}

export interface PlayCardError {
  code:
    | 'CARD_NOT_IN_HAND'
    | 'INSUFFICIENT_ENERGY'
    | 'UNKNOWN_CARD_BASE'
    | 'TARGET_REQUIRED'
    | 'INVALID_TARGET'
    | 'ENCOUNTER_COMPLETE'
  message: string
}

export type PlayCardResult =
  | {
      ok: true
      state: CombatState
      card: CardInstance
      targeting: CardTargeting
      targetEnemyIds: string[]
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

export interface CardDamageContribution {
  cardId: string
  kind: 'kindled'
  damage: number
}

const MAX_HAND_SIZE = 10
const MAX_BURN_STACKS = 999

export function getCardDamageContributions(
  base: CardBaseDefinition,
  deck: readonly CardInstance[],
): CardDamageContribution[] {
  if (!base.damagePerKindled) return []
  const damage = base.damagePerKindled
  return deck.filter((candidate) => candidate.affixes.some((affix) => (
    affix.stat === 'utility' && affix.effect === 'kindled'
  ))).map((candidate) => ({ cardId: candidate.id, kind: 'kindled', damage }))
}

export function getModifiedCardStats(
  base: CardBaseDefinition,
  card: Pick<CardInstance, 'affixes' | 'baseDamage' | 'baseBlock'>,
  deck: readonly CardInstance[] = [],
): ModifiedCardStats {
  const baseDamage = requireBaseStat(card.baseDamage, base.id, 'damage')
  const baseBlock = requireBaseStat(card.baseBlock, base.id, 'block')
  const bonusDamage = getCardDamageContributions(base, deck)
    .reduce((total, contribution) => total + contribution.damage, 0)
  const totals = card.affixes.reduce(
    (stats, affix) => {
      if (affix.type === 'prefix' || affix.type === 'suffix') {
        if (affix.stat === 'damage') stats.damage += affix.value
        if (affix.stat === 'block') stats.block += affix.value
        if (affix.stat === 'cost') stats.cost += affix.value
      }
      return stats
    },
    {
      damage: baseDamage + bonusDamage,
      block: baseBlock,
      cost: base.cost,
    },
  )

  return {
    damage: Math.max(0, totals.damage),
    block: Math.max(0, totals.block),
    cost: Math.max(0, totals.cost),
  }
}

export function getCardTargeting(
  base: CardBaseDefinition,
  card: Pick<CardInstance, 'affixes' | 'baseDamage' | 'baseBlock'>,
): CardTargeting {
  if (base.targeting) return base.targeting
  const stats = getModifiedCardStats(base, card)
  const hasDamageUtility = [
    ...(base.baseAffixes ?? []),
    ...card.affixes,
  ].some((affix) => (
    affix.type === 'utility'
    && (affix.effect === 'damage' || affix.effect === 'damage-per-card-played')
  ))
  if (stats.damage > 0 || hasDamageUtility) return 'single-enemy'
  if (stats.block > 0) return 'self'
  return 'none'
}

export function getLegalTargetEnemyIds(
  state: CombatState,
  card: Pick<CardInstance, 'baseId' | 'affixes' | 'baseDamage' | 'baseBlock'>,
): string[] {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) return []
  const targeting = getCardTargeting(base, card)
  if (targeting !== 'single-enemy' && targeting !== 'all-enemies') return []
  return state.enemies.filter((enemy) => enemy.health > 0).map((enemy) => enemy.instanceId)
}

export function getCombatDeck(
  state: Pick<CombatState, 'drawPile' | 'hand' | 'discardPile' | 'exhaustPile'>,
): CardInstance[] {
  return [...state.drawPile, ...state.hand, ...state.discardPile, ...state.exhaustPile]
}

export function createCombatState(deck: CardInstance[], setup: CombatSetup, random: RandomSource = Math.random): CombatState {
  const openingHandSize = setup.openingHandSize ?? 5
  if (!Number.isInteger(openingHandSize) || openingHandSize < 0 || openingHandSize > MAX_HAND_SIZE) {
    throw new RangeError(`Opening hand size must be an integer from 0 to ${MAX_HAND_SIZE}.`)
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

  const legacyEnemy: EnemyDefinition = setup.enemy ?? {
    id: 'training-enemy',
    name: 'Training Enemy',
    description: 'A practice foe for combat testing.',
    maxHealth: setup.enemyHealth ?? 20,
    intents: [{ type: 'attack', damage: 0 }],
  }
  const enemyEntries = setup.enemies ?? [{
    instanceId: legacyEnemy.id,
    enemyId: legacyEnemy.id,
    size: 'large' as const,
    position: { slot: 0 },
    definition: legacyEnemy,
  }]
  if (enemyEntries.length === 0) throw new Error('A combat encounter requires at least one enemy.')

  const instanceIds = new Set<string>()
  const enemies = enemyEntries.map((entry): CombatEnemyState => {
    const enemy = entry.definition
    if (!entry.instanceId.trim() || instanceIds.has(entry.instanceId)) {
      throw new Error(`Combat encounter has a missing or duplicate enemy instance ID "${entry.instanceId}".`)
    }
    instanceIds.add(entry.instanceId)
    if (enemy.id !== entry.enemyId) {
      throw new Error(`Enemy definition "${enemy.id}" does not match roster entry "${entry.enemyId}".`)
    }
    if (!Number.isInteger(enemy.maxHealth) || enemy.maxHealth < 1 || enemy.intents.length === 0) {
      throw new Error(`Enemy "${enemy.id}" must have positive health and at least one intent.`)
    }

    const intent = rollEnemyIntent(enemy.intents[0], random)
    return {
      ...entry,
      name: enemy.name,
      description: enemy.description,
      maxHealth: enemy.maxHealth,
      health: enemy.maxHealth,
      block: intent.type === 'guard' ? intent.block : 0,
      intents: [...enemy.intents],
      intent,
      intentIndex: 0,
      ailments: { burn: 0, bleed: 0, freeze: 0 },
    }
  })

  if (setup.enemyHealth !== undefined && setup.enemies === undefined) {
    enemies[0].maxHealth = Math.max(enemies[0].maxHealth, setup.enemyHealth)
    enemies[0].health = setup.enemyHealth
  }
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
    enemies,
    energy: setup.energy ?? 3,
    cardsPlayedThisTurn: 0,
    nextCardCostReduction: 0,
    turnNumber: 1,
    phase: 'player-turn',
    combatLog: enemies.map((combatEnemy) => combatEnemy.intent.type === 'guard'
      ? `${combatEnemy.name} gains ${combatEnemy.block} block.`
      : `${combatEnemy.name} prepares: ${describeEnemyIntent(combatEnemy.intent)}.`),
  }
}

export function playCard(
  state: CombatState,
  cardId: string,
  targetEnemyInstanceId: string | null = null,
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

  const { damage, block, cost: printedCost } = getModifiedCardStats(base, card, getCombatDeck(state))
  const energySpent = Math.max(0, printedCost - state.nextCardCostReduction)
  if (state.energy < energySpent) {
    return { ok: false, error: { code: 'INSUFFICIENT_ENERGY', message: 'Not enough energy to play that card.' } }
  }

  const targeting = getCardTargeting(base, card)
  if (targeting === 'all-enemies' && targetEnemyInstanceId !== null) {
    return { ok: false, error: { code: 'INVALID_TARGET', message: 'This card affects all living enemies.' } }
  }
  const livingEnemies = state.enemies.filter((enemy) => enemy.health > 0)
  let targets: CombatEnemyState[] = []
  if (targeting === 'single-enemy') {
    const targetId = targetEnemyInstanceId
      ?? (livingEnemies.length === 1 ? livingEnemies[0].instanceId : null)
    if (!targetId) {
      return { ok: false, error: { code: 'TARGET_REQUIRED', message: 'Choose a living enemy to target.' } }
    }
    const target = state.enemies.find((enemy) => enemy.instanceId === targetId)
    if (!target || target.health === 0) {
      return { ok: false, error: { code: 'INVALID_TARGET', message: 'That enemy is no longer a valid target.' } }
    }
    targets = [target]
  } else {
    if (targetEnemyInstanceId !== null) {
      return { ok: false, error: { code: 'INVALID_TARGET', message: 'This card does not accept an enemy target.' } }
    }
    if (targeting === 'all-enemies') targets = livingEnemies
  }

  const nextState: CombatState = {
    ...state,
    drawPile: [...state.drawPile],
    hand: state.hand.filter((_, index) => index !== handIndex),
    discardPile: [...state.discardPile],
    exhaustPile: [...state.exhaustPile],
    enemies: state.enemies.map((enemy) => ({ ...enemy, ailments: { ...enemy.ailments } })),
    combatLog: [...state.combatLog],
    playerBlock: state.playerBlock + block,
    energy: state.energy - energySpent,
    cardsPlayedThisTurn: state.cardsPlayedThisTurn + 1,
    nextCardCostReduction: 0,
  }

  const targetStates = targets.map((target) => (
    nextState.enemies.find((enemy) => enemy.instanceId === target.instanceId)!
  ))
  const alreadyBurningTargets = targetStates.filter((target) => target.ailments.burn > 0)
  const targetHealthBefore = targetStates.map((target) => target.health)
  let damageDealt = targetStates.reduce((total, target) => total + dealDamage(target, damage), 0)
  let elementalMessage: string | null = null
  const additionalBurn = card.affixes.reduce((total, affix) => (
    affix.stat === 'utility' && affix.effect === 'additional-burn' ? total + affix.value : total
  ), 0)
  if (damage > 0) {
    for (const target of targetStates) {
      if (target.health === 0) continue
      if (base.element === 'lightning') damageDealt += dealDamage(target, 2)
      const effectMessage = base.element ? applyElementalEffect(target, base.element, additionalBurn) : null
      if (effectMessage) elementalMessage = effectMessage
    }
  }

  const wasDefeatedByCard = () => targetStates.some((target, index) => (
    targetHealthBefore[index] > 0 && target.health === 0
  ))
  for (const affix of getCardBaseAffixes(base, requireBaseStat(card.baseUtility, base.id, 'utility'))) {
    if (affix.type === 'utility') {
      const increasesExistingBurn = affix.effect === 'increase-existing-burn'
      const effectTargets = increasesExistingBurn || affix.effect === 'consume-burn' ? alreadyBurningTargets : targetStates
      const amount = affix.value + (increasesExistingBurn && damage === 0 ? additionalBurn : 0)
      damageDealt += applyUtilityEffect(nextState, effectTargets, affix.effect, amount, random, wasDefeatedByCard())
    }
  }
  for (const affix of card.affixes) {
    if (affix.stat === 'utility' && affix.effect) {
      damageDealt += applyUtilityEffect(nextState, targetStates, affix.effect, affix.value, random, wasDefeatedByCard())
    }
  }

  nextState.discardPile.push(card)
  if (nextState.enemies.every((enemy) => enemy.health === 0)) nextState.phase = 'victory'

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
    targeting,
    targetEnemyIds: targets.map((target) => target.instanceId),
    energySpent,
    damageDealt,
    blockGained,
  }
}

export function endTurn(
  state: CombatState,
  random: RandomSource = Math.random,
): CombatState {
  if (state.phase !== 'player-turn') throw new Error('The player turn is not active.')

  const nextState: CombatState = {
    ...state,
    drawPile: [...state.drawPile],
    hand: [],
    discardPile: [...state.discardPile, ...state.hand],
    exhaustPile: [...state.exhaustPile],
    enemies: state.enemies.map((enemy) => ({ ...enemy, ailments: { ...enemy.ailments } })),
    combatLog: [...state.combatLog],
  }

  for (const enemy of nextState.enemies) enemy.block = 0

  for (const enemy of nextState.enemies) {
    if (enemy.health === 0) continue
    tickAilment(nextState, enemy, 'burn')
    tickAilment(nextState, enemy, 'bleed')
  }
  if (nextState.enemies.every((enemy) => enemy.health === 0)) {
    nextState.phase = 'victory'
    appendCombatLog(nextState, 'The last enemy falls to its wounds.')
    return nextState
  }

  for (const enemy of nextState.enemies) {
    if (enemy.health === 0) continue
    if (enemy.ailments.freeze > 0) {
      enemy.ailments.freeze -= 1
      appendCombatLog(nextState, `${enemy.name} is frozen and loses its turn.`)
    } else {
      resolveEnemyIntent(nextState, enemy)
    }
    if (nextState.playerHealth === 0) {
      nextState.phase = 'defeat'
      appendCombatLog(nextState, 'You have been defeated.')
      return nextState
    }
  }

  nextState.playerBlock = 0
  nextState.turnNumber += 1
  nextState.energy = 3
  nextState.cardsPlayedThisTurn = 0
  for (const enemy of nextState.enemies) {
    if (enemy.health > 0) advanceEnemyIntent(nextState, enemy, random)
  }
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

export function describeUtilityAffix(affix: { effect?: UtilityAffixEffect; value: number | string }): string {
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
    case 'additional-burn': return `Apply ${amount} additional burn.`
    case 'increase-existing-burn': return `Add ${amount} burn to all enemies already burning.`
    case 'consume-burn': return "Deal each enemy's burn as damage, ignoring block, then remove its burn."
    case 'kindled': return 'Kindled.'
    default: return 'No effect.'
  }
}

export function describeAffixDefinition(affix: AffixDefinition): string {
  if (affix.stat === 'utility') {
    if (!affix.effect) throw new Error(`Utility affix "${affix.id}" is missing an effect.`)
    if (affix.effect === 'additional-burn' && affix.minValue !== affix.maxValue) {
      return `Apply ${affix.minValue} to ${affix.maxValue} additional burn.`
    }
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
  stats: { damage: number; block: number },
  basePreview = false,
): string {
  switch (affix.type) {
    case 'damage': {
      const damage = basePreview
        ? `${base.damageRange.minValue} to ${base.damageRange.maxValue}`
        : stats.damage
      return `Deal ${damage} ${base.element ? `${base.element} ` : ''}damage.`
    }
    case 'block': return `Gain ${basePreview ? `${base.blockRange.minValue} to ${base.blockRange.maxValue}` : stats.block} block.`
    case 'damage-per-kindled': return `Deal ${affix.value} extra damage for each Kindled card in your deck.`
    case 'utility': return describeUtilityAffix({
      ...affix,
      value: basePreview && base.utilityRange.minValue !== base.utilityRange.maxValue
        ? `${base.utilityRange.minValue} to ${base.utilityRange.maxValue}`
        : affix.value,
    })
  }
}

function applyUtilityEffect(
  state: CombatState,
  targets: CombatEnemyState[],
  effect: UtilityAffixEffect,
  amount: number,
  random: RandomSource,
  defeatedEnemy: boolean,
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
      if (defeatedEnemy) drawCards(state, amount, random)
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
      if (defeatedEnemy) state.playerBlock += amount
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
      if (defeatedEnemy) state.energy += amount
      break
    case 'heal':
      heal(state, amount)
      break
    case 'heal-if-low-health':
      if (state.playerHealth <= state.maxPlayerHealth / 2) heal(state, amount)
      break
    case 'heal-if-kill':
      if (defeatedEnemy) heal(state, amount)
      break
    case 'heal-per-card-played':
      heal(state, amount * cardsPlayed)
      break
    case 'damage':
      return targets.reduce((total, target) => total + dealDamage(target, amount), 0)
    case 'damage-per-card-played':
      return targets.reduce((total, target) => total + dealDamage(target, amount * cardsPlayed), 0)
    case 'reduce-next-cost':
      state.nextCardCostReduction += amount
      break
    case 'increase-existing-burn':
      for (const target of targets) {
        if (target.health > 0 && target.ailments.burn > 0) {
          target.ailments.burn = Math.min(MAX_BURN_STACKS, target.ailments.burn + amount)
        }
      }
      break
    case 'consume-burn':
      return targets.reduce((total, target) => {
        const damage = getEnemyAilmentDamage(target, 'burn')
        target.health -= damage
        target.ailments.burn = 0
        if (target.health === 0) target.block = 0
        return total + damage
      }, 0)
    case 'additional-burn':
    case 'kindled':
      break
    default:
      throw new Error(`Unsupported utility affix effect: ${effect}`)
  }

  return 0
}

function applyElementalEffect(enemy: CombatEnemyState, element: Element, additionalBurn: number): string | null {
  switch (element) {
    case 'fire': {
      const amount = Math.min(MAX_BURN_STACKS - enemy.ailments.burn, 2 + additionalBurn)
      enemy.ailments.burn += amount
      return `Applied ${amount} burn.`
    }
    case 'physical':
      enemy.ailments.bleed = Math.min(9, enemy.ailments.bleed + 2)
      return 'Applied 2 bleed.'
    case 'ice':
      enemy.ailments.freeze = Math.max(1, enemy.ailments.freeze)
      return 'The enemy will lose its next turn to freeze.'
    case 'lightning':
    case 'summon':
      return null
  }
}

export function getEnemyAilmentDamage(
  enemy: Pick<CombatEnemyState, 'health' | 'ailments'>,
  ailment: Extract<EnemyAilment, 'burn' | 'bleed'>,
): number {
  return Math.min(enemy.health, enemy.ailments[ailment])
}

function tickAilment(
  state: CombatState,
  enemy: CombatEnemyState,
  ailment: Extract<EnemyAilment, 'burn' | 'bleed'>,
): void {
  const stacks = enemy.ailments[ailment]
  if (stacks === 0) return

  const damage = getEnemyAilmentDamage(enemy, ailment)
  enemy.health -= damage
  enemy.ailments[ailment] = Math.max(0, stacks - 1)
  appendCombatLog(state, `${enemy.name} takes ${damage} ${ailment} damage.`)
}

function resolveEnemyIntent(state: CombatState, enemy: CombatEnemyState): void {
  if (enemy.intent.type === 'guard') return

  const absorbed = Math.min(state.playerBlock, enemy.intent.damage)
  const damage = enemy.intent.damage - absorbed
  state.playerBlock -= absorbed
  state.playerHealth = Math.max(0, state.playerHealth - damage)
  appendCombatLog(state, `${enemy.name} deals ${damage} damage${absorbed > 0 ? ` (${absorbed} blocked)` : ''}.`)
}

function rollEnemyIntent(intent: EnemyIntentDefinition, random: RandomSource): EnemyIntent {
  const roll = (value: number | StatRange): number => {
    const range = typeof value === 'number' ? { minValue: value, maxValue: value } : value
    if (!Number.isInteger(range.minValue) || !Number.isInteger(range.maxValue)
      || range.minValue < 0 || range.maxValue < range.minValue) {
      throw new RangeError('Enemy move values must be non-negative integer ranges with the minimum at most the maximum.')
    }
    return rollStat(range, random)
  }
  return intent.type === 'guard'
    ? { type: 'guard', block: roll(intent.block) }
    : { type: intent.type, damage: roll(intent.damage) }
}

function advanceEnemyIntent(state: CombatState, enemy: CombatEnemyState, random: RandomSource): void {
  enemy.intentIndex = (enemy.intentIndex + 1) % enemy.intents.length
  enemy.intent = rollEnemyIntent(enemy.intents[enemy.intentIndex], random)
  if (enemy.intent.type === 'guard') {
    enemy.block = enemy.intent.block
    appendCombatLog(state, `${enemy.name} gains ${enemy.block} block.`)
  } else {
    appendCombatLog(state, `${enemy.name} prepares: ${describeEnemyIntent(enemy.intent)}.`)
  }
}

function drawCards(state: CombatState, amount: number, random: RandomSource): void {
  const count = Math.min(Math.max(0, amount), MAX_HAND_SIZE - state.hand.length)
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

function dealDamage(enemy: CombatEnemyState, amount: number): number {
  if (amount <= 0) return 0
  const absorbed = Math.min(enemy.block, amount)
  enemy.block -= absorbed
  const damage = Math.min(enemy.health, amount - absorbed)
  enemy.health -= damage
  return damage
}

function appendCombatLog(state: CombatState, message: string): void {
  state.combatLog = [...state.combatLog, message].slice(-8)
}
