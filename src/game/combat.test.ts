import { describe, expect, it } from 'vitest'
import { AFFIXES } from './affix'
import { CARD_BASES, getCardBaseAffixes } from './cardbase'
import { createStarterState } from './catalog'
import {
  createCombatState,
  describeCardBaseAffix,
  describeUtilityAffix,
  getModifiedCardStats,
  playCard,
} from './combat'
import type { CardAffix } from './types'

describe('affix catalog', () => {
  it('contains 50 prefixes, 50 suffixes, and 25 executable utility affixes', () => {
    expect(AFFIXES.filter((affix) => affix.type === 'prefix')).toHaveLength(50)
    expect(AFFIXES.filter((affix) => affix.type === 'suffix')).toHaveLength(50)
    expect(AFFIXES.filter((affix) => affix.stat === 'utility')).toHaveLength(25)
    expect(new Set(AFFIXES.map((affix) => affix.id)).size).toBe(100)
    expect(AFFIXES.filter((affix) => affix.stat === 'utility').every((affix) => affix.effect)).toBe(true)
  })
})

describe('combat card effects', () => {
  it('totals base damage and block with prefix and suffix modifiers', () => {
    const base = { ...CARD_BASES.find((candidate) => candidate.id === 'ember-strike')!, damage: 5, block: 0 }

    expect(getModifiedCardStats(base, {
      affixes: [
        { definitionId: 'damage-prefix', name: 'Keen', type: 'prefix', stat: 'damage', value: 2 },
        { definitionId: 'damage-suffix', name: 'of Force', type: 'suffix', stat: 'damage', value: 1 },
        { definitionId: 'block-prefix', name: 'Guarded', type: 'prefix', stat: 'block', value: 3 },
        { definitionId: 'block-suffix', name: 'of Shelter', type: 'suffix', stat: 'block', value: 2 },
      ],
    })).toEqual({ damage: 8, block: 5, cost: 1 })
  })

  it('creates dynamic base affixes for stats and utility effects', () => {
    const attack = CARD_BASES.find((base) => base.id === 'ember-strike')!
    const spell = CARD_BASES.find((base) => base.id === 'wild-call')!
    const defense = CARD_BASES.find((base) => base.id === 'frost-wall')!
    const utility = CARD_BASES.find((base) => base.id === 'iron-focus')!

    expect(describeCardBaseAffix(getCardBaseAffixes(attack)[0], attack, { damage: 5, block: 0 }))
      .toBe('Deal 5 fire damage.')
    expect(describeCardBaseAffix(getCardBaseAffixes(spell)[0], spell, { damage: 8, block: 0 }))
      .toBe('Deal 8 beast damage.')
    expect(describeCardBaseAffix(getCardBaseAffixes(defense)[0], defense, { damage: 0, block: 6 }))
      .toBe('Gain 6 block.')
    expect(getCardBaseAffixes(utility).some((affix) => affix.type === 'utility')).toBe(true)
    expect(CARD_BASES.every((base) => getCardBaseAffixes(base).length > 0)).toBe(true)

    const multiEffectBase = { ...attack, block: 3 }
    expect(getCardBaseAffixes(multiEffectBase).map((affix) => affix.type)).toEqual(['damage', 'block'])
  })

  it('resolves utility base affixes when playing cards', () => {
    const starter = createStarterState()
    const focus = starter.cards.find((card) => card.id === 'card-iron-focus')!
    const rimeguard = starter.cards.find((card) => card.id === 'card-rimeguard')!
    const state = createCombatState([focus, rimeguard], {
      enemyHealth: 20,
      openingHandSize: 1,
    })

    const result = playCard(state, focus.id)

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.hand.map((card) => card.id)).toEqual([rimeguard.id])
  })

  it('applies card stats and resolves draw, block, and on-kill utility affixes', () => {
    const starter = createStarterState()
    const card = structuredClone(starter.cards[0])
    const affixes: CardAffix[] = [
      { definitionId: 'victory-chime', name: 'Thunder-chiming', type: 'prefix', stat: 'utility', value: 1, effect: 'draw-if-kill' },
      { definitionId: 'of-the-last-lantern', name: 'of the Guarding Star', type: 'suffix', stat: 'utility', value: 3, effect: 'block-if-no-block' },
      { definitionId: 'of-the-red-reckoning', name: "of the Red Star's Triumph", type: 'suffix', stat: 'utility', value: 1, effect: 'energy-if-kill' },
    ]
    card.affixes = affixes
    const state = createCombatState([card, ...starter.cards.slice(1, 3)], {
      enemyHealth: 7,
      energy: 2,
      openingHandSize: 1,
    })

    const result = playCard(state, card.id)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.damageDealt).toBe(7)
    expect(result.state.enemyHealth).toBe(0)
    expect(result.state.hand.map((drawn) => drawn.id)).toEqual(['card-rimeguard'])
    expect(result.state.playerBlock).toBe(3)
    expect(result.state.energy).toBe(2)
    expect(result.state.discardPile.map((discarded) => discarded.id)).toEqual([card.id])
    expect(state.hand).toHaveLength(1)
  })

  it('uses a cost-reduction utility effect on the next card played', () => {
    const starter = createStarterState()
    const focus = structuredClone(starter.cards.find((card) => card.id === 'card-iron-focus')!)
    focus.affixes = [
      { definitionId: 'spare-moment', name: 'Moment-bent', type: 'prefix', stat: 'utility', value: 1, effect: 'reduce-next-cost' },
    ]
    const lance = starter.cards.find((card) => card.id === 'card-stormlance')!
    const state = createCombatState([focus, lance], {
      enemyHealth: 30,
      energy: 1,
      openingHandSize: 2,
    })

    const firstPlay = playCard(state, focus.id)
    expect(firstPlay.ok).toBe(true)
    if (!firstPlay.ok) return
    expect(firstPlay.state.nextCardCostReduction).toBe(1)

    const secondPlay = playCard(firstPlay.state, lance.id)
    expect(secondPlay).toMatchObject({ ok: true, energySpent: 1 })
    if (secondPlay.ok) expect(secondPlay.state.energy).toBe(0)
  })

  it('caps utility healing at maximum health', () => {
    const focus = structuredClone(
      createStarterState().cards.find((card) => card.id === 'card-iron-focus')!,
    )
    focus.affixes = [
      { definitionId: 'red-mender', name: 'Life-restoring', type: 'prefix', stat: 'utility', value: 3, effect: 'heal' },
    ]
    const state = createCombatState([focus], {
      enemyHealth: 20,
      playerHealth: 29,
      maxPlayerHealth: 30,
      energy: 0,
      openingHandSize: 1,
    })

    const result = playCard(state, focus.id)

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.playerHealth).toBe(30)
  })

  it('does not mutate combat state when the card cannot be played', () => {
    const card = createStarterState().cards[0]
    const state = createCombatState([card], {
      enemyHealth: 20,
      energy: 0,
      openingHandSize: 1,
    })
    const before = structuredClone(state)

    expect(playCard(state, card.id)).toMatchObject({
      ok: false,
      error: { code: 'INSUFFICIENT_ENERGY' },
    })
    expect(state).toEqual(before)
  })

  it('describes utility affixes as card-game effects', () => {
    expect(describeUtilityAffix({ effect: 'draw', value: 1 })).toBe('Draw 1 card.')
  })
})
