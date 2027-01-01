import { describe, expect, it } from 'vitest'
import { AFFIXES } from './affix'
import { CARD_BASES, getCardBaseAffixes } from './cardbase'
import { createStarterState } from './catalog'
import {
  createCombatState,
  describeAffixDefinition,
  describeCardBaseAffix,
  describeUtilityAffix,
  endTurn,
  getLegalTargetEnemyIds,
  getModifiedCardStats,
  playCard,
} from './combat'
import type { CardAffix, CardInstance } from './types'

function createTestCard(baseId: string): CardInstance {
  const base = CARD_BASES.find((candidate) => candidate.id === baseId)
  if (!base) throw new Error(`Missing card base: ${baseId}`)

  return {
    id: `test-${base.id}`,
    baseId: base.id,
    name: base.name,
    rarity: 'normal',
    itemLevel: base.itemLevel,
    affixes: [],
    baseDamage: base.id === 'incinerate' ? 1 : Math.max(0, base.damageRange.maxValue - 3),
    baseBlock: Math.max(0, base.blockRange.maxValue - 3),
    baseUtility: base.utilityRange.minValue,
  }
}

describe('affix catalog', () => {
  it('contains only one affix per effect, with damage and block rolling from 1 to 3', () => {
    const effects = AFFIXES.map((affix) => (
      affix.stat === 'utility' ? `utility:${affix.effect}` : affix.stat
    ))
    expect(new Set(effects).size).toBe(AFFIXES.length)
    expect(new Set(AFFIXES.map((affix) => affix.id)).size).toBe(AFFIXES.length)
    expect(AFFIXES.every((affix) => affix.tier === 1)).toBe(true)
    for (const stat of ['damage', 'block'] as const) {
      expect(AFFIXES.filter((affix) => affix.stat === stat)).toMatchObject([{ minValue: 1, maxValue: 3 }])
      expect(AFFIXES.some((affix) => affix.stat === 'utility' && affix.effect === stat)).toBe(false)
    }
    expect(AFFIXES.filter((affix) => affix.stat === 'utility').every((affix) => affix.effect)).toBe(true)
  })
})

describe('combat card effects', () => {
  it('rejects a card whose base stats have not been rolled', () => {
    const base = CARD_BASES.find((candidate) => candidate.id === 'ember-strike')!
    expect(() => getModifiedCardStats(base, { affixes: [] })).toThrow(/invalid base damage roll/)
  })

  it.each([1, 3])('uses Incinerate rolled damage %i when no cards are Kindled', (damage) => {
    const card = { ...createTestCard('incinerate'), baseDamage: damage }
    const state = createCombatState([card], { enemyHealth: 50, openingHandSize: 1 })

    const result = playCard(state, card.id)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.damageDealt).toBe(damage)
  })

  it('deals Incinerate base damage plus two for each Kindled card in the combat deck', () => {
    const incinerate = { ...createTestCard('incinerate'), baseDamage: 2 }
    const kindledAffix: CardAffix = {
      definitionId: 'kindled', name: 'Kindled', type: 'prefix',
      stat: 'utility', value: 1, effect: 'kindled',
    }
    const first = { ...createTestCard('ember-strike'), affixes: [kindledAffix] }
    const second = { ...createTestCard('cinderhook'), affixes: [kindledAffix] }
    const state = createCombatState([incinerate, first, second], { enemyHealth: 50, openingHandSize: 2 })

    const result = playCard(state, incinerate.id)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.damageDealt).toBe(6)
    expect(result.state.enemies[0]).toMatchObject({ health: 44, ailments: { burn: 2 } })
  })

  it.each(['hand', 'drawPile', 'discardPile', 'exhaustPile'] as const)(
    'counts Kindled cards in the %s',
    (zone) => {
      const incinerate = { ...createTestCard('incinerate'), baseDamage: 2 }
      const kindled = createTestCard('ember-strike')
      kindled.affixes = [{
        definitionId: 'kindled', name: 'Kindled', type: 'prefix',
        stat: 'utility', value: 1, effect: 'kindled',
      }]
      const state = createCombatState([incinerate], { enemyHealth: 50, openingHandSize: 1 })
      state[zone].push(kindled)

      const result = playCard(state, incinerate.id)
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.damageDealt).toBe(4)
    },
  )

  it('counts an Incinerate with Kindled once and includes its damage affix', () => {
    const card = { ...createTestCard('incinerate'), baseDamage: 2 }
    card.affixes = [
      { definitionId: 'kindled', name: 'Kindled', type: 'prefix', stat: 'utility', value: 1, effect: 'kindled' },
      { definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 },
    ]
    const state = createCombatState([card], { enemyHealth: 50, openingHandSize: 1 })

    const result = playCard(state, card.id)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.damageDealt).toBe(7)
  })

  it('still targets an enemy when Kindled restores damage after a negative modifier', () => {
    const card = { ...createTestCard('incinerate'), baseDamage: 1 }
    card.affixes = [
      { definitionId: 'legacy-damage', name: 'Faded', type: 'prefix', stat: 'damage', value: -3 },
    ]
    const kindledAffix: CardAffix = {
      definitionId: 'kindled', name: 'Kindled', type: 'prefix',
      stat: 'utility', value: 1, effect: 'kindled',
    }
    const first = { ...createTestCard('ember-strike'), affixes: [kindledAffix] }
    const second = { ...createTestCard('cinderhook'), affixes: [kindledAffix] }
    const state = createCombatState([card, first, second], { enemyHealth: 50, openingHandSize: 1 })

    const result = playCard(state, card.id, state.enemies[0].instanceId)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.damageDealt).toBe(2)
  })

  it('rejects opening hands above the ten-card maximum', () => {
    expect(() => createCombatState([], { openingHandSize: 11 }))
      .toThrow('Opening hand size must be an integer from 0 to 10')
  })

  it('rejects an empty encounter roster', () => {
    expect(() => createCombatState([], { enemies: [] }))
      .toThrow('A combat encounter requires at least one enemy')
  })

  it('totals base damage and block with prefix and suffix modifiers', () => {
    const base = CARD_BASES.find((candidate) => candidate.id === 'ember-strike')!

    expect(getModifiedCardStats(base, {
      baseDamage: 5,
      baseBlock: 0,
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
      .toBe('Deal 8 summon damage.')
    expect(describeCardBaseAffix(getCardBaseAffixes(defense)[0], defense, { damage: 0, block: 6 }))
      .toBe('Gain 6 block.')
    expect(getCardBaseAffixes(utility).some((affix) => affix.type === 'utility')).toBe(true)
    expect(CARD_BASES.every((base) => getCardBaseAffixes(base).length > 0)).toBe(true)

    const multiEffectBase = { ...attack, blockRange: { minValue: 1, maxValue: 6 } }
    expect(getCardBaseAffixes(multiEffectBase).map((affix) => affix.type)).toEqual(['damage', 'block'])
  })

  it('deals summon damage without adding an elemental ailment', () => {
    const card = createTestCard('fangbound-prowl')
    const state = createCombatState([card], { enemyHealth: 20, openingHandSize: 1 })

    const result = playCard(state, card.id, state.enemies[0].instanceId)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.state.enemies[0]).toMatchObject({
      health: 12,
      ailments: { burn: 0, bleed: 0, freeze: 0 },
    })
  })

  it.each(['coal-script', 'static-bastion'])(
    'does not apply elemental effects when %s gains damage',
    (baseId) => {
      const card = createTestCard(baseId)
      card.affixes = [
        { definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 },
      ]
      const state = createCombatState([card], { enemyHealth: 20, openingHandSize: 1 })

      const result = playCard(state, card.id, state.enemies[0].instanceId)

      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.damageDealt).toBe(3)
      expect(result.state.enemies[0]).toMatchObject({
        health: 17,
        ailments: { burn: 0, bleed: 0, freeze: 0 },
      })
    },
  )

  it('resolves utility base affixes when playing cards', () => {
    const starter = createStarterState(() => 0.5)
    const focus = createTestCard('iron-focus')
    const rimeguard = starter.cards.find((card) => card.id === 'card-rimeguard')!
    const state = createCombatState([focus, rimeguard], {
      enemyHealth: 20,
      openingHandSize: 1,
    })

    const result = playCard(state, focus.id)

    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.hand.map((card) => card.id)).toEqual([rimeguard.id])
  })

  it('uses the rolled utility value when playing a card', () => {
    const focus = { ...createTestCard('iron-focus'), baseUtility: 2 }
    const first = createTestCard('frost-wall')
    const second = createTestCard('ember-strike')
    const state = createCombatState([focus, first, second], { enemyHealth: 20, openingHandSize: 1 })

    const result = playCard(state, focus.id)
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.state.hand.map((card) => card.id)).toEqual([first.id, second.id])
  })

  it('applies card stats and resolves draw, block, and on-kill utility affixes', () => {
    const starter = createStarterState(() => 0.5)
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
    expect(result.state.enemies[0].health).toBe(0)
    expect(result.state.hand.map((drawn) => drawn.id)).toEqual(['card-rimeguard'])
    expect(result.state.playerBlock).toBe(3)
    expect(result.state.energy).toBe(2)
    expect(result.state.discardPile.map((discarded) => discarded.id)).toEqual([card.id])
    expect(state.hand).toHaveLength(1)
  })

  it('uses a cost-reduction utility effect on the next card played', () => {
    const focus = createTestCard('iron-focus')
    focus.affixes = [
      { definitionId: 'spare-moment', name: 'Moment-bent', type: 'prefix', stat: 'utility', value: 1, effect: 'reduce-next-cost' },
    ]
    const lance = createTestCard('storm-lance')
    lance.affixes = [
      { definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 },
    ]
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
    expect(secondPlay).toMatchObject({ ok: true, energySpent: 1, damageDealt: 15 })
    if (secondPlay.ok) expect(secondPlay.state.energy).toBe(0)
  })

  it('caps utility healing at maximum health', () => {
    const focus = createTestCard('iron-focus')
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
    const card = createStarterState(() => 0.5).cards[0]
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

  it('requires and validates a specific living target for single-enemy cards', () => {
    const card = createTestCard('ember-strike')
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('west', 0), createRosterEnemy('east', 1)],
      openingHandSize: 1,
    })
    const before = structuredClone(state)

    expect(getLegalTargetEnemyIds(state, card)).toEqual(['west', 'east'])
    expect(playCard(state, card.id)).toMatchObject({
      ok: false,
      error: { code: 'TARGET_REQUIRED' },
    })
    expect(playCard(state, card.id, 'missing-target')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TARGET' },
    })
    expect(state).toEqual(before)

    const targetDefeated = {
      ...state,
      enemies: state.enemies.map((enemy) => (
        enemy.instanceId === 'west' ? { ...enemy, health: 0 } : enemy
      )),
    }
    expect(playCard(targetDefeated, card.id, 'west')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TARGET' },
    })

    const played = playCard(state, card.id, 'east')
    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies.map(({ instanceId, health }) => [instanceId, health]))
      .toEqual([['west', 20], ['east', 13]])
  })

  it('resolves explicit all-enemy cards against every living enemy', () => {
    const card = createTestCard('ashfall-canticle')
    const state = createCombatState([card], {
      enemies: [
        createRosterEnemy('west', 0),
        createRosterEnemy('center', 1),
        createRosterEnemy('fallen', 2),
      ],
      openingHandSize: 1,
    })
    state.enemies[2].health = 0

    const played = playCard(state, card.id)

    expect(playCard(state, card.id, 'west')).toMatchObject({
      ok: false,
      error: { code: 'INVALID_TARGET' },
    })
    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies.map(({ health, ailments }) => [health, ailments.burn]))
      .toEqual([[15, 2], [15, 2], [0, 0]])
    expect(played.state.energy).toBe(state.energy - 1)
  })

  it('completes combat only after every enemy is defeated by an area effect', () => {
    const card = createTestCard('ashfall-canticle')
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('west', 0), createRosterEnemy('east', 1)],
      openingHandSize: 1,
    })
    state.enemies.forEach((enemy) => { enemy.health = 4 })

    const played = playCard(state, card.id)

    expect(played).toMatchObject({ ok: true, state: { phase: 'victory' } })
    if (played.ok) expect(played.state.enemies.map((enemy) => enemy.health)).toEqual([0, 0])
  })

  it('applies additional burn to each surviving target of a fire area attack', () => {
    const card = createTestCard('ashfall-canticle')
    card.affixes = [{
      definitionId: 'ember-fed', name: 'Ember-fed', type: 'prefix',
      stat: 'utility', value: 3, effect: 'additional-burn',
    }]
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('west', 0), createRosterEnemy('east', 1)],
      openingHandSize: 1,
    })

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (played.ok) expect(played.state.enemies.map((enemy) => enemy.ailments.burn)).toEqual([5, 5])
  })

  it('applies self and untargeted cards without offering enemy targets', () => {
    const defense = createTestCard('frost-wall')
    const state = createCombatState([defense], {
      enemies: [createRosterEnemy('west', 0), createRosterEnemy('east', 1)],
      openingHandSize: 1,
    })

    expect(getLegalTargetEnemyIds(state, defense)).toEqual([])
    const played = playCard(state, defense.id)
    expect(played.ok).toBe(true)
    if (played.ok) {
      expect(played.state.playerBlock).toBe(6)
      expect(played.state.enemies.map((enemy) => enemy.health)).toEqual([20, 20])
    }

    const utility = createTestCard('iron-focus')
    const utilityState = createCombatState([utility], {
      enemies: [createRosterEnemy('west', 0)],
      openingHandSize: 1,
    })
    expect(playCard(utilityState, utility.id)).toMatchObject({ ok: true })
  })

  it('limits a draw effect to the ten-card hand maximum', () => {
    const card = createTestCard('iron-focus')
    card.affixes = [{
      definitionId: 'test-draw-ten',
      name: 'Deep draw',
      type: 'prefix',
      stat: 'utility',
      value: 10,
      effect: 'draw',
    }]
    const deck = Array.from({ length: 12 }, (_, index) => ({
      ...createTestCard('iron-focus'),
      id: `test-hand-card-${index}`,
    }))
    deck[0] = card
    const state = createCombatState(deck, {
      enemy: {
        id: 'test-hand-enemy',
        name: 'Test Hand Enemy',
        description: 'A test target.',
        maxHealth: 20,
        intents: [{ type: 'attack', damage: 0 }],
      },
      openingHandSize: 5,
    })

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (played.ok) expect(played.state.hand).toHaveLength(10)
  })

  it('resolves enemy intent, reshuffles the discard pile, and ticks fire burn', () => {
    const starter = createStarterState(() => 0.5)
    const fireCard = starter.cards.find((card) => card.baseId === 'ember-strike')!
    const enemy = {
      id: 'test-enemy',
      name: 'Test Enemy',
      description: 'A combat test target.',
      maxHealth: 30,
      intents: [
        { type: 'attack' as const, damage: 5 },
        { type: 'attack' as const, damage: 5 },
      ],
    }
    const state = createCombatState([fireCard], {
      enemy,
      playerHealth: 20,
      maxPlayerHealth: 20,
      openingHandSize: 1,
    })

    const played = playCard(state, fireCard.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies[0].ailments.burn).toBe(2)

    const nextTurn = endTurn(played.state, () => 0.5)
    expect(nextTurn.enemies[0].health).toBe(21)
    expect(nextTurn.enemies[0].ailments.burn).toBe(1)
    expect(nextTurn.playerHealth).toBe(15)
    expect(nextTurn.turnNumber).toBe(2)
    expect(nextTurn.energy).toBe(3)
    expect(nextTurn.hand.map((card) => card.id)).toEqual([fireCard.id])
  })

  it.each([1, 2, 3])('adds %i burn stacks and deals their damage over time', (bonus) => {
    const card = createTestCard('ember-strike')
    card.affixes = [{
      definitionId: 'ember-fed', name: 'Ember-fed', type: 'prefix',
      stat: 'utility', value: bonus, effect: 'additional-burn',
    }]
    const state = createCombatState([card], { enemyHealth: 50, openingHandSize: 1 })

    const played = playCard(state, card.id)
    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.damageDealt).toBe(7)
    expect(played.state.enemies[0].ailments.burn).toBe(2 + bonus)

    const nextTurn = endTurn(played.state)
    expect(nextTurn.enemies[0].health).toBe(50 - 7 - (2 + bonus))
    expect(nextTurn.enemies[0].ailments.burn).toBe(1 + bonus)
  })

  it('keeps additional burn within the existing stack cap', () => {
    const card = createTestCard('ember-strike')
    card.affixes = [{
      definitionId: 'ember-fed', name: 'Ember-fed', type: 'prefix',
      stat: 'utility', value: 3, effect: 'additional-burn',
    }]
    const state = createCombatState([card], { enemyHealth: 50, openingHandSize: 1 })
    state.enemies[0].ailments.burn = 8

    const played = playCard(state, card.id)
    expect(played.ok).toBe(true)
    if (played.ok) {
      expect(played.state.enemies[0].ailments.burn).toBe(9)
      expect(played.state.combatLog).toContain('Applied 1 burn.')
    }
  })

  it('keeps Kindled on the played card without adding combat effects', () => {
    const card = createTestCard('ember-strike')
    card.affixes = [{
      definitionId: 'kindled', name: 'Kindled', type: 'prefix',
      stat: 'utility', value: 1, effect: 'kindled',
    }]
    const state = createCombatState([card], { enemyHealth: 50, openingHandSize: 1 })
    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.damageDealt).toBe(7)
    expect(played.state.enemies[0].ailments).toEqual({ burn: 2, bleed: 0, freeze: 0 })
    expect(played.state.discardPile[0].affixes[0].effect).toBe('kindled')
    expect(describeUtilityAffix(card.affixes[0])).toBe('Kindled.')
    expect(describeAffixDefinition(AFFIXES.find((affix) => affix.id === 'ember-fed')!))
      .toBe('Apply 1 to 3 additional burn.')
  })

  it('uses ice damage to freeze an enemy through its next intent', () => {
    const starter = createStarterState(() => 0.5)
    const iceBase = CARD_BASES.find((base) => base.element === 'ice' && base.damageRange.maxValue > 0)
    if (!iceBase) throw new Error('Expected at least one damaging ice card base.')
    const iceCard = { ...starter.cards[0], id: 'test-ice-card', baseId: iceBase.id }
    const enemy = {
      id: 'test-freezable',
      name: 'Test Freezable',
      description: 'A combat test target.',
      maxHealth: 30,
      intents: [{ type: 'attack' as const, damage: 8 }],
    }
    const state = createCombatState([iceCard], { enemy, openingHandSize: 1 })
    const played = playCard(state, iceCard.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies[0].ailments.freeze).toBe(1)

    const nextTurn = endTurn(played.state, () => 0.5)
    expect(nextTurn.playerHealth).toBe(30)
    expect(nextTurn.enemies[0].ailments.freeze).toBe(0)
    expect(nextTurn.phase).toBe('player-turn')
    expect(nextTurn.combatLog).toContain('Test Freezable is frozen and loses its turn.')
  })

  it('uses physical damage to apply and tick bleed', () => {
    const starter = createStarterState(() => 0.5)
    const physicalBase = CARD_BASES.find((base) => base.element === 'physical' && base.damageRange.maxValue > 0)
    if (!physicalBase) throw new Error('Expected at least one damaging physical card base.')
    const physicalCard = { ...starter.cards[0], id: 'test-physical-card', baseId: physicalBase.id }
    const enemy = {
      id: 'test-bleeding',
      name: 'Test Bleeding',
      description: 'A combat test target.',
      maxHealth: 30,
      intents: [{ type: 'attack' as const, damage: 0 }],
    }
    const state = createCombatState([physicalCard], { enemy, openingHandSize: 1 })
    const played = playCard(state, physicalCard.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies[0].ailments.bleed).toBe(2)
    const nextTurn = endTurn(played.state, () => 0.5)
    expect(nextTurn.enemies[0].health).toBe(30 - physicalCard.baseDamage! - 2)
    expect(nextTurn.enemies[0].ailments.bleed).toBe(1)
  })

  it('uses player block against attacks and enemy block against card damage', () => {
    const starter = createStarterState(() => 0.5)
    const defense = starter.cards.find((card) => card.baseId === 'frost-wall')!
    const fireCard = starter.cards.find((card) => card.baseId === 'ember-strike')!
    const enemy = {
      id: 'test-guard',
      name: 'Test Guard',
      description: 'A combat test target.',
      maxHealth: 30,
      intents: [
        { type: 'guard' as const, block: 4 },
        { type: 'attack' as const, damage: 8 },
      ],
    }
    const state = createCombatState([defense, fireCard], {
      enemy,
      playerHealth: 30,
      maxPlayerHealth: 30,
      openingHandSize: 2,
    })
    const defended = playCard(state, defense.id)
    expect(defended.ok).toBe(true)
    if (!defended.ok) return

    const guardedTurn = endTurn(defended.state, () => 0.5)
    expect(guardedTurn.enemies[0].block).toBe(4)
    expect(guardedTurn.playerHealth).toBe(30)
    expect(guardedTurn.playerBlock).toBe(0)

    const attack = playCard(guardedTurn, fireCard.id)
    expect(attack.ok).toBe(true)
    if (!attack.ok) return
    expect(attack.damageDealt).toBe(3)
    expect(attack.state.enemies[0].block).toBe(0)

    const nextTurn = endTurn(attack.state, () => 0.5)
    expect(nextTurn.playerHealth).toBe(22)
    expect(nextTurn.enemies[0].health).toBe(25)
  })

  it('resolves intents for each living enemy and skips defeated enemies', () => {
    const state = createCombatState([], {
      enemies: [createRosterEnemy('fallen', 0), createRosterEnemy('survivor', 1)],
      openingHandSize: 0,
    })
    state.enemies[0].health = 0

    const nextTurn = endTurn(state, () => 0.5)

    expect(nextTurn.playerHealth).toBe(29)
    expect(nextTurn.combatLog).toContain('Test Roster Enemy deals 1 damage.')
    expect(nextTurn.enemies[0].health).toBe(0)
    expect(nextTurn.phase).toBe('player-turn')
  })

  it('describes utility affixes as card-game effects', () => {
    expect(describeUtilityAffix({ effect: 'draw', value: 1 })).toBe('Draw 1 card.')
  })

  it('describes applicable modifier ranges and conditional effects', () => {
    expect(describeAffixDefinition(AFFIXES.find((affix) => affix.id === 'keen')!))
      .toBe('Adds 1 to 3 damage.')
    expect(describeAffixDefinition(AFFIXES.find((affix) => affix.id === 'of-efficiency')!))
      .toBe('Reduces energy cost by 1.')
    expect(describeAffixDefinition(AFFIXES.find((affix) => affix.id === 'of-the-quiet-hour')!))
      .toBe('If you have 2 or fewer cards in hand, draw 1 card.')
  })
})

function createRosterEnemy(instanceId: string, slot: number) {
  const definition = {
    id: 'test-roster-enemy',
    name: 'Test Roster Enemy',
    description: 'A distinct test target.',
    maxHealth: 20,
    intents: [{ type: 'attack' as const, damage: 1 }],
  }
  return {
    instanceId,
    enemyId: definition.id,
    size: 'small' as const,
    position: { slot },
    definition,
  }
}
