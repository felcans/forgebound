import { AFFIXES, CARD_BASES, CRAFTING_OPERATIONS } from './catalog'
import type {
  AffixDefinition,
  AffixType,
  CardAffix,
  CardInstance,
  CraftingOperationId,
  GameState,
  RandomSource,
  Rarity,
} from './types'

export type { CraftingOperationId } from './types'

export interface CraftingError {
  code: 'CARD_NOT_FOUND' | 'INSUFFICIENT_CURRENCY' | 'INVALID_OPERATION' | 'INVALID_RARITY' | 'NO_ELIGIBLE_AFFIX' | 'NO_AFFIXES'
  message: string
}

export type CraftResult =
  | { ok: true; state: GameState; card: CardInstance }
  | { ok: false; error: CraftingError }

export interface CraftingPreview {
  allowed: boolean
  reason: string
  eligibleAffixes: AffixDefinition[]
}

const operationRarities: Record<CraftingOperationId, Rarity[]> = {
  transmute: ['normal'],
  augment: ['magic'],
  regal: ['magic'],
  exalt: ['rare'],
  chaos: ['rare'],
  divine: ['rare'],
  annul: ['magic', 'rare'],
}

function eligibleAffixes(card: CardInstance): AffixDefinition[] {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) return []

  return AFFIXES.filter((affix) => (
    affix.requiredTags.some((tag) => base.tags.includes(tag))
    && !card.affixes.some((current) => current.definitionId === affix.id)
  ))
}

function baseEligibleAffixes(card: CardInstance): AffixDefinition[] {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) return []
  return AFFIXES.filter((affix) => affix.requiredTags.some((tag) => base.tags.includes(tag)))
}

function roll(random: RandomSource): number {
  const value = random()
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('Random source must return a finite number in the range [0, 1).')
  }
  return value
}

function pick<T>(items: T[], random: RandomSource): T {
  if (items.length === 0) throw new RangeError('Cannot choose from an empty collection.')
  return items[Math.floor(roll(random) * items.length)]
}

function makeAffix(definition: AffixDefinition, random: RandomSource): CardAffix {
  const value = definition.minValue + Math.floor(roll(random) * (definition.maxValue - definition.minValue + 1))
  return {
    definitionId: definition.id,
    name: definition.name,
    type: definition.type,
    stat: definition.stat,
    value,
  }
}

function countsByType(affixes: CardAffix[]): Record<AffixType, number> {
  return {
    prefix: affixes.filter((affix) => affix.type === 'prefix').length,
    suffix: affixes.filter((affix) => affix.type === 'suffix').length,
  }
}

function getAllowedTypes(card: CardInstance, maxPerType: number): AffixType[] {
  const counts = countsByType(card.affixes)
  return (['prefix', 'suffix'] as const).filter((type) => counts[type] < maxPerType)
}

function rollAffixSet(
  card: CardInstance,
  amount: number,
  maxPerType: number,
  random: RandomSource,
): CardAffix[] {
  const result: CardAffix[] = []
  for (let index = 0; index < amount; index += 1) {
    const workingCard = { ...card, affixes: [...card.affixes, ...result] }
    const allowedTypes = getAllowedTypes(workingCard, maxPerType)
    const candidates = eligibleAffixes(workingCard).filter((affix) => allowedTypes.includes(affix.type))
    if (candidates.length === 0) break
    result.push(makeAffix(pick(candidates, random), random))
  }
  return result
}

function getOperationReason(card: CardInstance, operationId: CraftingOperationId): string | undefined {
  const validRarities = operationRarities[operationId]
  if (!validRarities.includes(card.rarity)) {
    return `${operationName(operationId)} requires a ${validRarities.join(' or ')} card.`
  }

  const available = eligibleAffixes(card)
  if (['annul', 'divine'].includes(operationId) && card.affixes.length === 0) {
    return `${operationName(operationId)} requires at least one modifier.`
  }
  if (['augment', 'regal', 'exalt'].includes(operationId)) {
    const maxPerType = card.rarity === 'magic' ? 1 : 3
    const types = getAllowedTypes(card, maxPerType)
    if (!available.some((affix) => types.includes(affix.type))) {
      return 'This card has no open modifier slots or eligible modifiers.'
    }
  }
  if (['transmute', 'chaos'].includes(operationId)) {
    const typeLimit = operationId === 'transmute' ? 1 : 3
    const candidates = operationId === 'chaos' ? baseEligibleAffixes(card) : available
    const types = operationId === 'chaos' ? ['prefix', 'suffix'] : getAllowedTypes(card, typeLimit)
    if (!candidates.some((affix) => types.includes(affix.type))) {
      return 'No eligible modifiers are available for this card.'
    }
  }
  return undefined
}

function operationName(operationId: CraftingOperationId): string {
  return CRAFTING_OPERATIONS.find((operation) => operation.id === operationId)?.name ?? operationId
}

function findCard(state: GameState, cardId: string): CardInstance | undefined {
  return state.cards.find((card) => card.id === cardId)
}

export function getCraftingPreview(
  state: GameState,
  cardId: string,
  operationId: CraftingOperationId,
): CraftingPreview {
  const card = findCard(state, cardId)
  if (!card) return { allowed: false, reason: 'Card not found in your collection.', eligibleAffixes: [] }

  const operation = CRAFTING_OPERATIONS.find((candidate) => candidate.id === operationId)
  if (!operation) return { allowed: false, reason: 'Unknown crafting operation.', eligibleAffixes: [] }
  if (state.currencies[operation.currencyId] < 1) {
    return { allowed: false, reason: `You need a ${operation.currencyName} to do this.`, eligibleAffixes: [] }
  }

  const reason = getOperationReason(card, operationId)
  const limit = card.rarity === 'magic' ? 1 : card.rarity === 'rare' ? 3 : 1
  const openTypes: AffixType[] = operationId === 'chaos'
    ? ['prefix', 'suffix']
    : getAllowedTypes(card, limit)
  const applicable = operationId === 'chaos' ? baseEligibleAffixes(card) : eligibleAffixes(card)
  const visibleAffixes = ['annul', 'divine'].includes(operationId)
    ? card.affixes
      .map((affix) => AFFIXES.find((definition) => definition.id === affix.definitionId))
      .filter((affix): affix is AffixDefinition => affix !== undefined)
    : ['transmute', 'chaos', 'augment', 'regal', 'exalt'].includes(operationId)
      ? applicable.filter((affix) => openTypes.includes(affix.type))
      : applicable

  return {
    allowed: !reason,
    reason: reason ?? `Valid target · consumes 1 ${operation.currencyName}.`,
    eligibleAffixes: visibleAffixes,
  }
}

export function craftCard(
  state: GameState,
  cardId: string,
  operationId: CraftingOperationId,
  random: RandomSource = Math.random,
): CraftResult {
  const card = findCard(state, cardId)
  if (!card) return { ok: false, error: { code: 'CARD_NOT_FOUND', message: 'Card not found in your collection.' } }

  const operation = CRAFTING_OPERATIONS.find((candidate) => candidate.id === operationId)
  if (!operation) return { ok: false, error: { code: 'INVALID_OPERATION', message: 'Unknown crafting operation.' } }
  if (state.currencies[operation.currencyId] < 1) {
    return { ok: false, error: { code: 'INSUFFICIENT_CURRENCY', message: `You need a ${operation.currencyName} to do this.` } }
  }

  const reason = getOperationReason(card, operationId)
  if (reason) {
    const code = reason.includes('modifier') || reason.includes('slots')
      ? ['annul', 'divine'].includes(operationId) ? 'NO_AFFIXES' : 'NO_ELIGIBLE_AFFIX'
      : 'INVALID_RARITY'
    return { ok: false, error: { code, message: reason } }
  }

  const nextCard: CardInstance = { ...card, affixes: [...card.affixes] }
  switch (operationId) {
    case 'transmute': {
      nextCard.rarity = 'magic'
      const count = 1 + Math.floor(roll(random) * 2)
      nextCard.affixes = rollAffixSet(nextCard, count, 1, random)
      break
    }
    case 'augment': {
      nextCard.affixes = [...nextCard.affixes, ...rollAffixSet(nextCard, 1, 1, random)]
      break
    }
    case 'regal': {
      nextCard.rarity = 'rare'
      nextCard.affixes = [...nextCard.affixes, ...rollAffixSet(nextCard, 1, 3, random)]
      break
    }
    case 'exalt': {
      nextCard.affixes = [...nextCard.affixes, ...rollAffixSet(nextCard, 1, 3, random)]
      break
    }
    case 'chaos': {
      nextCard.affixes = []
      const count = 2 + Math.floor(roll(random) * 3)
      nextCard.affixes = rollAffixSet(nextCard, count, 3, random)
      break
    }
    case 'divine': {
      nextCard.affixes = nextCard.affixes.map((affix) => {
        const definition = AFFIXES.find((candidate) => candidate.id === affix.definitionId)
        if (!definition) return affix
        return makeAffix(definition, random)
      })
      break
    }
    case 'annul': {
      const index = Math.floor(roll(random) * nextCard.affixes.length)
      nextCard.affixes.splice(index, 1)
      break
    }
  }

  const base = CARD_BASES.find((candidate) => candidate.id === nextCard.baseId)
  if (!base) return { ok: false, error: { code: 'CARD_NOT_FOUND', message: 'Card base not found in the catalog.' } }
  if (operationId === 'transmute' || operationId === 'regal') {
    const prefix = nextCard.affixes.find((affix) => affix.type === 'prefix')
    const suffix = nextCard.affixes.find((affix) => affix.type === 'suffix')
    nextCard.name = `${prefix ? `${prefix.name} ` : ''}${base.name}${suffix ? ` ${suffix.name}` : ''}`
  }

  const nextState: GameState = {
    ...state,
    cards: state.cards.map((candidate) => candidate.id === cardId ? nextCard : candidate),
    currencies: { ...state.currencies, [operation.currencyId]: state.currencies[operation.currencyId] - 1 },
  }
  return { ok: true, state: nextState, card: nextCard }
}

