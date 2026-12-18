import { describe, expect, it } from 'vitest'
import { createStarterState } from './catalog'
import { craftCard, getCraftingPreview } from './crafting'
import type { GameState, RandomSource } from './types'

const fixedRandom: RandomSource = () => 0

function cardState(cardId: string): GameState {
  const state = createStarterState()
  state.cards = state.cards.filter((card) => card.id === cardId)
  return state
}

describe('craftCard', () => {
  it('transmutes a normal card and consumes one currency only on success', () => {
    const state = cardState('card-cinderbrand')
    const result = craftCard(state, 'card-cinderbrand', 'transmute', fixedRandom)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.card.rarity).toBe('magic')
    expect(result.card.affixes).toHaveLength(1)
    expect(result.state.currencies.transmutation).toBe(state.currencies.transmutation - 1)
    expect(state.cards[0].rarity).toBe('normal')
  })

  it('adds a modifier with Augment and upgrades rarity with Regal', () => {
    const magic = cardState('card-stormlance')
    const augmented = craftCard(magic, 'card-stormlance', 'augment', fixedRandom)
    expect(augmented.ok).toBe(true)
    if (augmented.ok) expect(augmented.card.affixes).toHaveLength(2)

    const regaled = craftCard(magic, 'card-stormlance', 'regal', fixedRandom)
    expect(regaled.ok).toBe(true)
    if (regaled.ok) {
      expect(regaled.card.rarity).toBe('rare')
      expect(regaled.card.affixes).toHaveLength(2)
    }
  })

  it('adds a modifier to a rare card and rerolls its modifiers with Chaos', () => {
    const state = cardState('card-ashen-ward')
    state.cards[0].affixes = [state.cards[0].affixes[0]]

    const exalted = craftCard(state, 'card-ashen-ward', 'exalt', fixedRandom)
    expect(exalted.ok).toBe(true)
    if (exalted.ok) expect(exalted.card.affixes).toHaveLength(2)

    const chaosState = cardState('card-ashen-ward')
    const oldAffixCount = chaosState.cards[0].affixes.length
    const chaotic = craftCard(chaosState, 'card-ashen-ward', 'chaos', fixedRandom)
    expect(chaotic.ok).toBe(true)
    if (chaotic.ok) {
      expect(chaotic.card.affixes).toHaveLength(2)
      expect(chaotic.card.affixes).not.toEqual(chaosState.cards[0].affixes)
      expect(chaotic.card.affixes).not.toHaveLength(oldAffixCount)
    }
  })

  it('divines modifier values and annuls one modifier', () => {
    const state = cardState('card-ashen-ward')
    const divine = craftCard(state, 'card-ashen-ward', 'divine', fixedRandom)
    expect(divine.ok).toBe(true)
    if (divine.ok) {
      expect(divine.card.affixes).toHaveLength(state.cards[0].affixes.length)
      expect(divine.card.affixes.map((affix) => affix.value)).toEqual([1, 2, 1])
    }

    const annul = craftCard(state, 'card-ashen-ward', 'annul', fixedRandom)
    expect(annul.ok).toBe(true)
    if (annul.ok) expect(annul.card.affixes).toHaveLength(state.cards[0].affixes.length - 1)
  })

  it('rejects invalid actions without changing the supplied state', () => {
    const state = cardState('card-cinderbrand')
    const before = structuredClone(state)
    const result = craftCard(state, 'card-cinderbrand', 'annul', fixedRandom)

    expect(result).toMatchObject({
      ok: false,
      error: { code: 'INVALID_RARITY' },
    })
    expect(state).toEqual(before)
  })

  it('reports currency shortages and empty modifier pools before crafting', () => {
    const state = cardState('card-cinderbrand')
    state.currencies.transmutation = 0
    expect(getCraftingPreview(state, 'card-cinderbrand', 'transmute')).toMatchObject({
      allowed: false,
      reason: expect.stringContaining('need'),
    })

    const noPoolState = cardState('card-iron-focus')
    expect(getCraftingPreview(noPoolState, 'card-iron-focus', 'transmute').allowed).toBe(true)
    expect(craftCard(noPoolState, 'card-iron-focus', 'transmute', fixedRandom).ok).toBe(true)
  })

  it('requires an existing modifier for Divine and previews the modifiers it will reroll', () => {
    const state = cardState('card-ashen-ward')
    const preview = getCraftingPreview(state, 'card-ashen-ward', 'divine')
    expect(preview.allowed).toBe(true)
    expect(preview.eligibleAffixes.map((affix) => affix.id)).toEqual(
      state.cards[0].affixes.map((affix) => affix.definitionId),
    )

    state.cards[0].affixes = []
    expect(getCraftingPreview(state, 'card-ashen-ward', 'divine')).toMatchObject({
      allowed: false,
      reason: expect.stringContaining('modifier'),
    })
  })

  it('does not consume currency when the target card is invalid for an operation', () => {
    const state = cardState('card-cinderbrand')
    const currencyBefore = state.currencies.annulment
    const result = craftCard(state, 'card-cinderbrand', 'annul', fixedRandom)

    expect(result.ok).toBe(false)
    expect(state.currencies.annulment).toBe(currencyBefore)
  })

  it('does not accept an invalid random source', () => {
    const state = cardState('card-cinderbrand')
    const invalidRandom = () => 1
    expect(() => craftCard(state, 'card-cinderbrand', 'transmute', invalidRandom)).toThrow(RangeError)
    expect(state.cards[0].rarity).toBe('normal')
    expect(state.currencies.transmutation).toBe(5)
  })
})
