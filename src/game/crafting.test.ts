import { describe, expect, it } from 'vitest'
import { AFFIXES } from './affix'
import { CARD_BASES } from './cardbase'
import { createStarterState } from './catalog'
import { craftCard, generateBaseCard, generateMapRewards, generateRandomCard, getCraftingPreview } from './crafting'
import type { CraftingOperationId, GameState, RandomSource } from './types'

const fixedRandom: RandomSource = () => 0

function cardState(cardId: string): GameState {
  const state = createStarterState()
  state.cards = state.cards.filter((card) => card.id === cardId)
  return state
}

describe('card base catalog', () => {
  it('rolls every base at both ends of each range, preserving zero stats', () => {
    const state = createStarterState(() => 0)
    for (const base of CARD_BASES) {
      const low = generateBaseCard(state, base.id, () => 0)
      const high = generateBaseCard(state, base.id, () => 0.999)
      expect(low, base.id).toMatchObject({
        baseDamage: base.damageRange.minValue,
        baseBlock: base.blockRange.minValue,
        baseUtility: base.utilityRange.minValue,
      })
      expect(high, base.id).toMatchObject({
        baseDamage: base.damageRange.maxValue,
        baseBlock: base.blockRange.maxValue,
        baseUtility: base.utilityRange.maxValue,
      })
      if (base.id !== 'engulf' && base.id !== 'ignite') {
        expect(base.utilityRange).toEqual(base.baseAffixes?.length
          ? { minValue: 1, maxValue: 2 }
          : { minValue: 0, maxValue: 0 })
      }
    }
    expect(CARD_BASES.find((base) => base.id === 'ember-strike')).toMatchObject({
      damageRange: { minValue: 4, maxValue: 10 },
      blockRange: { minValue: 0, maxValue: 0 },
    })
    expect(CARD_BASES.find((base) => base.id === 'frost-wall')).toMatchObject({
      damageRange: { minValue: 0, maxValue: 0 },
      blockRange: { minValue: 3, maxValue: 9 },
    })
  })

  it.each([[0, 3], [0.5, 4], [0.999, 5]])('rolls Engulf burn at %f as %i', (random, burn) => {
    const card = generateBaseCard(createStarterState(() => 0), 'engulf', () => random)
    expect(card.baseUtility).toBe(burn)
  })

  describe('map rewards', () => {
    it.each([
      [0, 'normal', 0],
      [0.649999, 'normal', 0],
      [0.65, 'magic', 1],
      [0.899999, 'magic', 1],
      [0.90, 'rare', 3],
      [0.979999, 'rare', 3],
      [0.98, 'legendary', 3],
      [0.994999, 'legendary', 3],
      [0.995, 'mythic', 3],
      [0.999999, 'mythic', 3],
    ] as const)('rolls rarity at %f as %s', (value, rarity, affixCount) => {
      const deck = createStarterState(() => 0).cards
      const rewards = generateMapRewards(deck, () => value)
      expect(rewards).toHaveLength(3)
      for (const card of rewards) {
        expect(card.rarity).toBe(rarity)
        expect(card.affixes).toHaveLength(affixCount)
        expect(deck.some((existing) => existing.id === card.id)).toBe(false)
      }
      expect(new Set(rewards.map((card) => card.id)).size).toBe(3)
    })

    it('can generate three eligible modifiers for every base', () => {
      const deck = createStarterState(() => 0).cards
      for (const [index, base] of CARD_BASES.entries()) {
        const values = [0.98, (index + 0.5) / CARD_BASES.length]
        const [reward] = generateMapRewards(deck, () => values.shift() ?? 0)
        expect(reward, base.id).toMatchObject({ baseId: base.id, rarity: 'legendary' })
        expect(reward.affixes).toHaveLength(3)
        expect(new Set(reward.affixes.map((affix) => `${affix.stat}:${affix.effect ?? ''}`)).size).toBe(3)
      }
    })

    it('rejects invalid random values', () => {
      expect(() => generateMapRewards([], () => 1)).toThrow(RangeError)
    })
  })

  it('contains unique bases with category tags and elements only on attacks and spells', () => {
    expect(CARD_BASES).toHaveLength(59)
    expect(new Set(CARD_BASES.map((base) => base.id)).size).toBe(CARD_BASES.length)

    for (const base of CARD_BASES) {
      if (base.category === 'Defense' || base.category === 'Utility') {
        expect(base.element).toBeNull()
      } else {
        expect(base.element).not.toBeNull()
        expect(base.tags).toContain(base.element)
      }
      expect(base.tags).toContain(base.category.toLowerCase())
    }
  })
})

describe('craftCard', () => {
  it.each([
    ['transmute', 'card-cinderbrand'],
    ['augment', 'card-star-cinderhook'],
    ['regal', 'card-star-cinderhook'],
    ['exalt', 'card-ashen-ward'],
    ['chaos', 'card-ashen-ward'],
    ['divine', 'card-ashen-ward'],
    ['annul', 'card-ashen-ward'],
    ['sterling', 'card-ashen-ward'],
    ['revelation', 'card-ashen-ward'],
  ] as [CraftingOperationId, string][])('%s rerolls base stats only after a successful craft', (operation, cardId) => {
    const state = createStarterState(() => 0.999)
    const card = state.cards.find((candidate) => candidate.id === cardId)!
    if (operation === 'exalt') card.affixes.pop()
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)!
    const result = craftCard(state, card.id, operation, () => 0)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.card).toMatchObject({
      baseDamage: base.damageRange.minValue,
      baseBlock: base.blockRange.minValue,
      baseUtility: base.utilityRange.minValue,
    })
    expect(card.baseDamage).toBe(base.damageRange.maxValue)
    expect(card.baseBlock).toBe(base.blockRange.maxValue)
  })

  it('rerolls both block and utility on a mixed utility card', () => {
    const state = createStarterState(() => 0)
    const card = generateBaseCard(state, 'salamander-lamp', () => 0.999)
    state.cards = [card]
    expect(card).toMatchObject({ baseDamage: 0, baseBlock: 5, baseUtility: 2 })
    const result = craftCard(state, card.id, 'transmute', () => 0)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.card).toMatchObject({ baseDamage: 0, baseBlock: 1, baseUtility: 1 })
  })

  it('only offers the new fire affixes on fire-element cards, not elementless fire-tagged cards', () => {
    const starter = createStarterState()
    const newAffixIds = ['ember-fed', 'kindled']

    for (const base of CARD_BASES) {
      const card = { ...starter.cards[0], baseId: base.id, rarity: 'normal' as const, affixes: [] }
      const ids = getCraftingPreview({ ...starter, cards: [card] }, card.id, 'transmute')
        .eligibleAffixes.map((affix) => affix.id)

      for (const id of newAffixIds) {
        expect(ids.includes(id), `${id} on ${base.id}`).toBe(base.element === 'fire')
      }
    }
  })

  it.each([
    [0, 1],
    [0.5, 2],
    [0.999, 3],
  ])('rolls an additional-burn affix between 1 and 3', (randomValue, expected) => {
    const state = cardState('card-cinderbrand')
    const candidates = getCraftingPreview(state, 'card-cinderbrand', 'transmute').eligibleAffixes
    const index = candidates.findIndex((affix) => affix.id === 'ember-fed')
    expect(index).toBeGreaterThanOrEqual(0)
    const randomValues = [(index + 0.5) / candidates.length, randomValue, 0]

    const result = craftCard(state, 'card-cinderbrand', 'transmute', () => {
      const value = randomValues.shift()
      if (value === undefined) throw new Error('Unexpected random roll.')
      return value
    })

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.card.affixes).toMatchObject([{
      definitionId: 'ember-fed', stat: 'utility', effect: 'additional-burn', value: expected,
    }])
  })

  it('applies fire-element restrictions when generating random cards', () => {
    for (const [baseId, expectedKindled] of [['ember-strike', true], ['ashen-ward', false]] as const) {
      const baseIndex = CARD_BASES.findIndex((base) => base.id === baseId)
      const randomValues = [(baseIndex + 0.5) / CARD_BASES.length, 0.5, 0.999, 0.5, 0]
      const card = generateRandomCard(createStarterState(), () => {
        const value = randomValues.shift()
        if (value === undefined) throw new Error('Unexpected random roll.')
        return value
      })

      expect(card.baseId).toBe(baseId)
      expect(card.affixes.some((affix) => affix.effect === 'kindled')).toBe(expectedKindled)
      expect(card.affixes.some((affix) => affix.effect === 'additional-burn')).toBe(false)
    }
  })

  it('matches minion affixes to minion-tagged cards', () => {
    const state = createStarterState()
    const card = { ...state.cards[0], baseId: 'fangbound-prowl', rarity: 'normal' as const, affixes: [] }
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)!
    const affix = AFFIXES.find((candidate) => candidate.id === 'of-the-hollow-march')!

    expect(base.element).toBe('summon')
    expect(base.tags).toContain('minion')
    expect(affix.requiredTags).toContain('minion')
    expect(getCraftingPreview({ ...state, cards: [card] }, card.id, 'transmute').eligibleAffixes)
      .toContainEqual(affix)

    const fireCard = { ...card, baseId: 'ember-strike' }
    expect(getCraftingPreview({ ...state, cards: [fireCard] }, card.id, 'transmute').eligibleAffixes)
      .not.toContainEqual(affix)
  })

  it('makes every catalog affix eligible for at least one card base', () => {
    const starter = createStarterState()
    const eligibleAffixIds = new Set<string>()

    for (const base of CARD_BASES) {
      const card = {
        ...starter.cards[0],
        id: `test-${base.id}`,
        baseId: base.id,
        name: base.name,
        rarity: 'normal' as const,
        affixes: [],
      }
      const preview = getCraftingPreview({ ...starter, cards: [card] }, card.id, 'transmute')
      preview.eligibleAffixes.forEach((affix) => eligibleAffixIds.add(affix.id))
    }

    expect([...eligibleAffixIds].sort()).toEqual(AFFIXES.map((affix) => affix.id).sort())
  })

  it('transmutes a normal card and consumes one currency only on success', () => {
    const state = cardState('card-cinderbrand')
    const result = craftCard(state, 'card-cinderbrand', 'transmute', () => 0.99)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.card.rarity).toBe('magic')
    expect(result.card.affixes).toHaveLength(1)
    expect(result.state.currencies.transmutation).toBe(state.currencies.transmutation - 1)
    expect(state.cards[0].rarity).toBe('normal')
  })

  it('makes a magic card rare when Augment or Regal adds a second modifier', () => {
    const magic = cardState('card-star-cinderhook')
    const augmented = craftCard(magic, 'card-star-cinderhook', 'augment', fixedRandom)
    expect(augmented.ok).toBe(true)
    if (augmented.ok) {
      expect(augmented.card.affixes).toHaveLength(2)
      expect(augmented.card.rarity).toBe('rare')
      expect(getCraftingPreview(augmented.state, 'card-star-cinderhook', 'regal').allowed).toBe(false)
      const upgraded = craftCard(augmented.state, 'card-star-cinderhook', 'exalt', fixedRandom)
      expect(upgraded.ok).toBe(true)
      if (upgraded.ok) {
        expect(upgraded.card.affixes).toHaveLength(3)
        expect(upgraded.card.rarity).toBe('rare')
      }
    }

    const regaled = craftCard(magic, 'card-star-cinderhook', 'regal', fixedRandom)
    expect(regaled.ok).toBe(true)
    if (regaled.ok) {
      expect(regaled.card.rarity).toBe('rare')
      expect(regaled.card.affixes).toHaveLength(2)
    }
  })

  it('adds a modifier to a rare card and rerolls its modifiers with Chaos', () => {
    const state = cardState('card-ashen-ward')
    state.cards[0].affixes.pop()

    const exalted = craftCard(state, 'card-ashen-ward', 'exalt', fixedRandom)
    expect(exalted.ok).toBe(true)
    if (exalted.ok) expect(exalted.card.affixes).toHaveLength(3)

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

  it('allows a third modifier but rejects additional modifiers without spending currency', () => {
    const state = cardState('card-ashen-ward')
    state.cards[0].affixes.pop()
    const third = craftCard(state, 'card-ashen-ward', 'exalt', fixedRandom)

    expect(third.ok).toBe(true)
    if (!third.ok) return
    expect(third.card.affixes).toHaveLength(3)

    const before = structuredClone(third.state)
    expect(getCraftingPreview(third.state, third.card.id, 'exalt')).toMatchObject({
      allowed: false,
      reason: expect.stringContaining('maximum of 3'),
      eligibleAffixes: [],
    })
    expect(craftCard(third.state, third.card.id, 'exalt', fixedRandom)).toMatchObject({
      ok: false,
      error: { code: 'NO_ELIGIBLE_AFFIX' },
    })
    expect(third.state).toEqual(before)
  })

  it('limits Chaos rerolls to three modifiers', () => {
    const state = cardState('card-ashen-ward')
    const result = craftCard(state, 'card-ashen-ward', 'chaos', () => 0.99)

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.card.affixes).toHaveLength(3)
  })

  it('divines modifier values and annuls one modifier', () => {
    const state = cardState('card-ashen-ward')
    const divine = craftCard(state, 'card-ashen-ward', 'divine', fixedRandom)
    expect(divine.ok).toBe(true)
    if (divine.ok) {
      expect(divine.card.affixes).toHaveLength(state.cards[0].affixes.length)
      expect(divine.card.affixes.map((affix) => affix.value)).toEqual([1, 3, 1])
    }

    const annul = craftCard(state, 'card-ashen-ward', 'annul', fixedRandom)
    expect(annul.ok).toBe(true)
    if (annul.ok) expect(annul.card.affixes).toHaveLength(state.cards[0].affixes.length - 1)
  })

  it('lowers rarity when Annul removes the last affix at each threshold', () => {
    const state = cardState('card-ashen-ward')
    const fromThree = craftCard(state, 'card-ashen-ward', 'annul', fixedRandom)
    expect(fromThree.ok).toBe(true)
    if (!fromThree.ok) return
    expect(fromThree.card).toMatchObject({ rarity: 'rare', affixes: expect.any(Array) })
    expect(fromThree.card.affixes).toHaveLength(2)

    const fromTwo = craftCard(fromThree.state, 'card-ashen-ward', 'annul', fixedRandom)
    expect(fromTwo.ok).toBe(true)
    if (!fromTwo.ok) return
    expect(fromTwo.card.rarity).toBe('magic')
    expect(fromTwo.card.affixes).toHaveLength(1)

    const fromOne = craftCard(fromTwo.state, 'card-ashen-ward', 'annul', fixedRandom)
    expect(fromOne.ok).toBe(true)
    if (!fromOne.ok) return
    expect(fromOne.card.rarity).toBe('normal')
    expect(fromOne.card.affixes).toHaveLength(0)
    expect(fromOne.card.name).toBe('Runes of the Last Bastion')
  })

  it('Sterling replaces one prefix without duplicating an existing affix', () => {
    const state = cardState('card-ashen-ward')
    const prefixCount = state.cards[0].affixes.filter((affix) => affix.type === 'prefix').length
    const currencyBefore = state.currencies.annulment

    const result = craftCard(state, 'card-ashen-ward', 'sterling', fixedRandom)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.card.affixes.filter((affix) => affix.type === 'prefix')).toHaveLength(prefixCount)
    expect(new Set(result.card.affixes.map((affix) => affix.definitionId)).size).toBe(result.card.affixes.length)
    expect(result.card.affixes.some((affix) => affix.definitionId === 'tempered')).toBe(false)
    expect(result.state.currencies.annulment).toBe(currencyBefore - 1)
  })

  it('Revelation replaces a suffix without duplicating an existing affix', () => {
    const state = cardState('card-ashen-ward')
    const oldPrefixCount = state.cards[0].affixes.filter((affix) => affix.type === 'prefix').length
    const oldSuffixCount = state.cards[0].affixes.filter((affix) => affix.type === 'suffix').length

    const result = craftCard(state, 'card-ashen-ward', 'revelation', fixedRandom)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.card.affixes.filter((affix) => affix.type === 'prefix')).toHaveLength(oldPrefixCount)
    expect(result.card.affixes.filter((affix) => affix.type === 'suffix')).toHaveLength(oldSuffixCount)
    expect(new Set(result.card.affixes.map((affix) => affix.definitionId)).size).toBe(result.card.affixes.length)
    expect(result.card.affixes.some((affix) => affix.definitionId === 'of-the-bulwark')).toBe(false)

    const fullSuffixState = cardState('card-ashen-ward')
    fullSuffixState.cards[0].affixes.push(
      { definitionId: 'of-endurance', name: 'of the Long Vigil', type: 'suffix', stat: 'block', value: 1 },
    )
    expect(getCraftingPreview(fullSuffixState, 'card-ashen-ward', 'revelation').allowed).toBe(true)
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

    const noPoolState = createStarterState()
    const utilityBase = CARD_BASES.find((base) => base.id === 'iron-focus')
    if (!utilityBase) throw new Error('Expected the iron-focus utility card base.')
    noPoolState.cards = [{
      ...noPoolState.cards[0],
      id: 'card-iron-focus',
      baseId: utilityBase.id,
      name: utilityBase.name,
      itemLevel: utilityBase.itemLevel,
      affixes: [],
    }]
    expect(getCraftingPreview(noPoolState, 'card-iron-focus', 'transmute').allowed).toBe(true)
    expect(craftCard(noPoolState, 'card-iron-focus', 'transmute', fixedRandom).ok).toBe(true)
  })

  it('previews modifiers for Divine and rejects a card without modifiers', () => {
    const state = cardState('card-ashen-ward')
    const preview = getCraftingPreview(state, 'card-ashen-ward', 'divine')
    expect(preview.allowed).toBe(true)
    expect(preview.eligibleAffixes.map((affix) => affix.id)).toEqual(
      state.cards[0].affixes.map((affix) => affix.definitionId),
    )

    state.cards[0].affixes = []
    expect(getCraftingPreview(state, 'card-ashen-ward', 'divine')).toMatchObject({
      allowed: false,
      reason: expect.stringContaining('rare'),
    })
  })

  it('preserves legacy affixes and prevents adding their equivalent effects', () => {
    const state = cardState('card-ashen-ward')
    state.cards[0].affixes = [
      { definitionId: 'storm-touched', name: 'Thunder-marked', type: 'prefix', stat: 'damage', value: 4 },
      { definitionId: 'wardweaver', name: 'Aegis-woven', type: 'prefix', stat: 'utility', value: 3, effect: 'block' },
    ]
    const before = structuredClone(state)
    const preview = getCraftingPreview(state, 'card-ashen-ward', 'exalt')

    expect(preview.eligibleAffixes.some((affix) => affix.stat === 'damage' || affix.stat === 'block')).toBe(false)
    expect(getCraftingPreview(state, 'card-ashen-ward', 'divine').eligibleAffixes.map((affix) => affix.id))
      .toEqual(['storm-touched', 'wardweaver'])
    const result = craftCard(state, 'card-ashen-ward', 'divine', fixedRandom)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.card.affixes).toEqual([
        { ...state.cards[0].affixes[0], value: 1 },
        { ...state.cards[0].affixes[1], value: 1 },
      ])
    }
    expect(state).toEqual(before)
  })

  it('does not spend currency rerolling an unknown legacy effect', () => {
    const state = cardState('card-ashen-ward')
    state.cards[0].affixes = [
      { definitionId: 'unknown', name: 'Unknown', type: 'prefix', stat: 'utility', value: 1 },
      { definitionId: 'tempered', name: 'Bronze-tempered', type: 'prefix', stat: 'block', value: 1 },
    ]
    const before = structuredClone(state)

    expect(getCraftingPreview(state, 'card-ashen-ward', 'divine')).toMatchObject({
      allowed: false,
      reason: expect.stringContaining('unknown effect'),
    })
    expect(craftCard(state, 'card-ashen-ward', 'divine', fixedRandom)).toMatchObject({
      ok: false,
      error: { code: 'UNKNOWN_AFFIX' },
    })
    expect(state).toEqual(before)
  })

  describe('generateRandomCard', () => {
    it.each([
      [0, 1],
      [0.5, 2],
      [0.999, 3],
    ])('rolls and rerolls Incinerate base damage when crafted', (randomValue, damage) => {
      const baseIndex = CARD_BASES.findIndex((base) => base.id === 'incinerate')
      const values = [(baseIndex + 0.5) / CARD_BASES.length, 0, randomValue]
      const state = createStarterState()
      const card = generateRandomCard(state, () => {
        const value = values.shift()
        if (value === undefined) throw new Error('Unexpected random roll.')
        return value
      })

      expect(card).toMatchObject({ baseId: 'incinerate', baseDamage: damage, rarity: 'normal' })
      const crafted = craftCard({ ...state, cards: [card] }, card.id, 'transmute', fixedRandom)
      expect(crafted.ok).toBe(true)
      if (crafted.ok) expect(crafted.card.baseDamage).toBe(1)
    })

    it('generates two-affix rare cards at the low end of the roll', () => {
      const values = [0, 0.99, 0]
      const card = generateRandomCard(createStarterState(), () => values.shift() ?? 0)

      expect(card.rarity).toBe('rare')
      expect(card.affixes).toHaveLength(2)
    })

    it('creates a rare card with distinct, eligible, value-rolled prefixes', () => {
      const state = createStarterState()
      let calls = 0
      const random: RandomSource = () => {
        calls += 1
        return calls === 1 ? 0 : 0.99
      }

      const card = generateRandomCard(state, random)
      const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)

      expect(card.rarity).toBe('rare')
      expect(card.affixes).toHaveLength(3)
      expect(card.affixes.every((affix) => affix.type === 'prefix')).toBe(true)
      expect(new Set(card.affixes.map((affix) => affix.definitionId)).size).toBe(3)
      expect(card.affixes.every((affix) => {
        const definition = AFFIXES.find((candidate) => candidate.id === affix.definitionId)
        return definition?.type === 'prefix'
          && definition.requiredTags.some((tag) => base?.tags.includes(tag))
          && affix.value >= definition.minValue
          && affix.value <= definition.maxValue
      })).toBe(true)
      expect(state.cards.some((existing) => existing.id === card.id)).toBe(false)
    })

    it('creates a normal card without affixes', () => {
      const card = generateRandomCard(createStarterState(), fixedRandom)

      expect(card.rarity).toBe('normal')
      expect(card.affixes).toEqual([])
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
    expect(state.currencies.transmutation).toBe(55)
  })
})
