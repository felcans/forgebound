import { describe, expect, it } from 'vitest'
import { AFFIXES } from './affix'
import { CARD_BASES, getCardBaseAffixes } from './cardbase'
import { createStarterState } from './catalog'
import { ENEMIES } from './enemies'
import {
  createCombatState,
  describeAffixDefinition,
  describeCardBaseAffix,
  describeUtilityAffix,
  endTurn,
  getCardDamageContributions,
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

  it('identifies only cards that contribute Kindled damage, once per card', () => {
    const incinerate = CARD_BASES.find((base) => base.id === 'incinerate')!
    const ordinary = CARD_BASES.find((base) => base.id === 'ember-strike')!
    const affix: CardAffix = {
      definitionId: 'kindled', name: 'Kindled', type: 'prefix',
      stat: 'utility', value: 1, effect: 'kindled',
    }
    const contributing = { ...createTestCard('ember-strike'), affixes: [affix, affix] }
    const unrelated = createTestCard('cinderhook')
    expect(getCardDamageContributions(incinerate, [contributing, unrelated])).toEqual([
      { cardId: contributing.id, kind: 'kindled', damage: 2 },
    ])
    expect(getCardDamageContributions(ordinary, [contributing])).toEqual([])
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
    expect(played.targeting).toBe('single-enemy')
    expect(played.targetEnemyIds).toEqual(['east'])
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
    expect(played.targeting).toBe('all-enemies')
    expect(played.targetEnemyIds).toEqual(['west', 'center'])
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

  it.each([3, 4, 5])('adds %i burn only to living enemies already burning', (burn) => {
    const card = { ...createTestCard('engulf'), baseUtility: burn }
    const state = createCombatState([card], {
      enemies: [
        createRosterEnemy('burning', 0),
        createRosterEnemy('guarding', 1),
        createRosterEnemy('unburned', 2),
        createRosterEnemy('fallen', 3),
      ],
      openingHandSize: 1,
    })
    state.enemies[0].ailments.burn = 9
    state.enemies[1].ailments.burn = 998
    state.enemies[1].block = 8
    state.enemies[3].health = 0
    state.enemies[3].ailments.burn = 2

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.targeting).toBe('all-enemies')
    expect(played.state.enemies.map((enemy) => enemy.ailments.burn))
      .toEqual([9 + burn, 999, 0, 2])
    expect(played.state.enemies[1].block).toBe(8)
    expect(played.state.enemies.map((enemy) => enemy.health)).toEqual([20, 20, 20, 0])
    expect(played.state.energy).toBe(state.energy - 1)
  })

  it('lets Ember-fed increase Engulf without igniting unburned enemies', () => {
    const card = createTestCard('engulf')
    card.affixes = [{
      definitionId: 'ember-fed', name: 'Ember-fed', type: 'prefix',
      stat: 'utility', value: 2, effect: 'additional-burn',
    }]
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('burning', 0), createRosterEnemy('unburned', 1)],
      openingHandSize: 1,
    })
    state.enemies[0].ailments.burn = 2

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (played.ok) expect(played.state.enemies.map((enemy) => enemy.ailments.burn)).toEqual([7, 0])
  })

  it('does not ignite enemies when Engulf is played without existing burn', () => {
    const card = createTestCard('engulf')
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('west', 0), createRosterEnemy('east', 1)],
      openingHandSize: 1,
    })

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (played.ok) expect(played.state.enemies.map((enemy) => enemy.ailments.burn)).toEqual([0, 0])
  })

  it('does not amplify burn newly applied by a damage modifier on Engulf', () => {
    const card = createTestCard('engulf')
    card.affixes = [{ definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 }]
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('burning', 0), createRosterEnemy('unburned', 1)],
      openingHandSize: 1,
    })
    state.enemies[0].ailments.burn = 2

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (played.ok) expect(played.state.enemies.map((enemy) => enemy.ailments.burn)).toEqual([7, 2])
  })

  it('detonates and removes each living enemy’s burn while ignoring block', () => {
    const card = createTestCard('ignite')
    const state = createCombatState([card], {
      enemies: [
        createRosterEnemy('burning', 0),
        createRosterEnemy('unburned', 1),
        createRosterEnemy('lethal', 2),
        createRosterEnemy('fallen', 3),
      ],
      openingHandSize: 1,
    })
    state.enemies[0].ailments.burn = 3
    state.enemies[0].block = 5
    state.enemies[2].health = 7
    state.enemies[2].ailments.burn = 999
    state.enemies[2].block = 9
    state.enemies[3].health = 0
    state.enemies[3].ailments.burn = 4
    const before = structuredClone(state)

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(state).toEqual(before)
    expect(played).toMatchObject({ targeting: 'all-enemies', energySpent: 2, damageDealt: 10 })
    expect(played.state.enemies.map(({ health, block, ailments }) => [health, block, ailments.burn]))
      .toEqual([[17, 5, 0], [20, 0, 0], [0, 0, 0], [0, 0, 4]])
    expect(played.state.discardPile).toContainEqual(card)
  })

  it('plays Ignite without changing enemies when none are burning', () => {
    const card = createTestCard('ignite')
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('west', 0), createRosterEnemy('east', 1)],
      openingHandSize: 1,
    })

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.damageDealt).toBe(0)
    expect(played.state.enemies).toEqual(state.enemies)
    expect(played.state.energy).toBe(state.energy - 2)
  })

  it('rejects Ignite when the player has less than two energy', () => {
    const card = createTestCard('ignite')
    const state = createCombatState([card], { enemyHealth: 20, energy: 1, openingHandSize: 1 })
    state.enemies[0].ailments.burn = 5
    const before = structuredClone(state)

    expect(playCard(state, card.id)).toMatchObject({ ok: false, error: { code: 'INSUFFICIENT_ENERGY' } })
    expect(state).toEqual(before)
  })

  it('resolves Ignite defeats before on-kill affixes and finishes combat', () => {
    const card = createTestCard('ignite')
    card.affixes = [{
      definitionId: 'of-the-red-reckoning', name: "of the Red Star's Triumph", type: 'suffix',
      stat: 'utility', value: 1, effect: 'energy-if-kill',
    }]
    const state = createCombatState([card], { enemyHealth: 4, openingHandSize: 1 })
    state.enemies[0].ailments.burn = 5
    state.enemies[0].block = 7

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (played.ok) {
      expect(played.state).toMatchObject({ phase: 'victory', energy: 2 })
      expect(played.state.enemies[0]).toMatchObject({ health: 0, block: 0, ailments: { burn: 0 } })
    }
  })

  it('does not consume burn newly applied by a damage modifier on Ignite', () => {
    const card = createTestCard('ignite')
    card.affixes = [{ definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 }]
    const state = createCombatState([card], {
      enemies: [createRosterEnemy('burning', 0), createRosterEnemy('unburned', 1)],
      openingHandSize: 1,
    })
    state.enemies[0].ailments.burn = 2

    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.damageDealt).toBe(10)
    expect(played.state.enemies.map(({ health, ailments }) => [health, ailments.burn]))
      .toEqual([[13, 0], [17, 2]])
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

  it.each([
    [8, 13, 5],
    [998, 999, 1],
    [999, 999, 0],
  ])('applies additional burn from %i stacks up to %i', (startingBurn, expectedBurn, appliedBurn) => {
    const card = createTestCard('ember-strike')
    card.affixes = [{
      definitionId: 'ember-fed', name: 'Ember-fed', type: 'prefix',
      stat: 'utility', value: 3, effect: 'additional-burn',
    }]
    const state = createCombatState([card], { enemyHealth: 50, openingHandSize: 1 })
    state.enemies[0].ailments.burn = startingBurn

    const played = playCard(state, card.id)
    expect(played.ok).toBe(true)
    if (played.ok) {
      expect(played.state.enemies[0].ailments.burn).toBe(expectedBurn)
      expect(played.state.combatLog).toContain(`Applied ${appliedBurn} burn.`)
    }
  })

  it('deals and decays burn at the new cap at the end of the turn', () => {
    const card = createTestCard('engulf')
    const state = createCombatState([card], { enemyHealth: 1500, openingHandSize: 1 })
    state.enemies[0].ailments.burn = 998
    const played = playCard(state, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies[0].ailments.burn).toBe(999)
    const nextTurn = endTurn(played.state)
    expect(nextTurn.enemies[0]).toMatchObject({ health: 501, ailments: { burn: 998 } })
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
        { type: 'attack' as const, damage: 0 },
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
    expect(nextTurn.playerHealth).toBe(30)
    expect(nextTurn.enemies[0].health).toBe(25)
    expect(nextTurn.enemies[0].block).toBe(0)
    expect(nextTurn.enemies[0].intent.type).toBe('attack')

    const afterAttack = endTurn(nextTurn, () => 0.5)
    expect(afterAttack.playerHealth).toBe(22)
  })

  it('applies a guarding move on turn one and replaces or clears remaining block at each turn boundary', () => {
    const enemy = {
      id: 'cycling-guard',
      name: 'Cycling Guard',
      description: 'A combat test target.',
      maxHealth: 30,
      intents: [
        { type: 'guard' as const, block: 4 },
        { type: 'guard' as const, block: 3 },
        { type: 'attack' as const, damage: 5 },
      ],
    }
    const card = createTestCard('ember-strike')
    card.baseDamage = 2
    const initial = createCombatState([card], { enemy, openingHandSize: 1 })
    expect(initial.enemies[0].block).toBe(4)
    const played = playCard(initial, card.id)
    expect(played.ok).toBe(true)
    if (!played.ok) return
    expect(played.state.enemies[0]).toMatchObject({ block: 2, health: 30 })

    const secondGuard = endTurn(played.state)
    expect(secondGuard.enemies[0].block).toBe(3)
    expect(secondGuard.playerHealth).toBe(30)
    expect(played.state.enemies[0].block).toBe(2)

    const attackingTurn = endTurn(secondGuard)
    expect(attackingTurn.enemies[0].block).toBe(0)
    expect(attackingTurn.playerHealth).toBe(30)

    const guardAgain = endTurn(attackingTurn)
    expect(guardAgain.playerHealth).toBe(25)
    expect(guardAgain.enemies[0].block).toBe(4)
  })

  it('rolls every enemy move across its full range around the previous value', () => {
    const previousValues = [[5, 6, 4], [3, 4, 2], [7, 5, 9], [8, 6, 12]]
    for (const [enemyIndex, enemy] of ENEMIES.entries()) {
      for (const [moveIndex, move] of enemy.intents.entries()) {
        const range = move.type === 'guard' ? move.block : move.damage
        expect(range).toEqual({
          minValue: previousValues[enemyIndex][moveIndex] - 1,
          maxValue: previousValues[enemyIndex][moveIndex] + 1,
        })
        for (const [random, expected] of [[0, previousValues[enemyIndex][moveIndex] - 1], [0.999, previousValues[enemyIndex][moveIndex] + 1]]) {
          const state = createCombatState([], { enemy: { ...enemy, intents: [move] }, openingHandSize: 0 }, () => random)
          if (state.enemies[0].intent.type === 'guard') {
            expect(state.enemies[0].intent.block).toBe(expected)
            expect(state.enemies[0].block).toBe(expected)
          } else {
            expect(state.enemies[0].intent.damage).toBe(expected)
            expect(endTurn(state, () => random).playerHealth).toBe(30 - expected)
          }
        }
      }
    }
  })

  it('rolls moves independently when assigned and keeps the announced roll through resolution', () => {
    const enemy = {
      id: 'random-moves',
      name: 'Random Moves',
      description: 'A combat test target.',
      maxHealth: 30,
      intents: [
        { type: 'attack' as const, damage: { minValue: 2, maxValue: 4 } },
        { type: 'guard' as const, block: { minValue: 1, maxValue: 3 } },
      ],
    }
    const initial = createCombatState([], { enemy, openingHandSize: 0 }, () => 0)
    expect(initial.enemies[0].intent).toEqual({ type: 'attack', damage: 2 })
    const guarding = endTurn(initial, () => 0.999)
    expect(guarding.playerHealth).toBe(28)
    expect(guarding.enemies[0]).toMatchObject({ block: 3, intent: { type: 'guard', block: 3 } })
    const attacking = endTurn(guarding, () => 0.999)
    expect(attacking.enemies[0]).toMatchObject({ block: 0, intent: { type: 'attack', damage: 4 } })
    const nextGuard = endTurn(attacking, () => 0)
    expect(nextGuard.playerHealth).toBe(24)
    expect(nextGuard.enemies[0].block).toBe(1)
  })

  it('rolls each enemy independently and rejects invalid move ranges', () => {
    const first = createRosterEnemy('first', 0)
    const second = createRosterEnemy('second', 1)
    const definition = {
      ...first.definition,
      intents: [{ type: 'attack' as const, damage: { minValue: 2, maxValue: 4 } }],
    }
    const rolls = [0, 0.999]
    const state = createCombatState([], {
      enemies: [{ ...first, definition }, { ...second, definition }],
      openingHandSize: 0,
    }, () => rolls.shift()!)
    expect(state.enemies.map((enemy) => enemy.intent)).toEqual([
      { type: 'attack', damage: 2 },
      { type: 'attack', damage: 4 },
    ])
    const invalid = { ...definition, intents: [{ type: 'guard' as const, block: { minValue: 3, maxValue: 1 } }] }
    expect(() => createCombatState([], { enemy: invalid }, () => 0))
      .toThrow('Enemy move values must be non-negative integer ranges')
    expect(() => createCombatState([], { enemy: definition }, () => 1))
      .toThrow('Random source must return')
  })

  it('expires enemy block when combat ends from an attack or an ailment', () => {
    const enemy = {
      id: 'terminal-block',
      name: 'Terminal Block',
      description: 'A combat test target.',
      maxHealth: 1,
      intents: [{ type: 'attack' as const, damage: 30 }],
    }
    const defeatedPlayer = createCombatState([], { enemy, openingHandSize: 0 })
    defeatedPlayer.enemies[0].block = 2
    const defeat = endTurn(defeatedPlayer)
    expect(defeat.phase).toBe('defeat')
    expect(defeat.enemies[0].block).toBe(0)

    const wounded = createCombatState([], { enemy, openingHandSize: 0 })
    wounded.enemies[0].block = 2
    wounded.enemies[0].ailments.burn = 1
    const victory = endTurn(wounded)
    expect(victory.phase).toBe('victory')
    expect(victory.enemies[0].block).toBe(0)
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
