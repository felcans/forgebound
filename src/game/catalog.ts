import { CARD_BASES } from './cardbase'
import { rollBaseStats } from './cardStats'
import type { CraftingOperationDefinition, GameState, RandomSource } from './types'

export const CRAFTING_OPERATIONS: CraftingOperationDefinition[] = [
  { id: 'transmute', name: 'Transmute', currencyId: 'transmutation', currencyName: 'Transmutation Shard', symbol: '◇' },
  { id: 'augment', name: 'Augment', currencyId: 'augmentation', currencyName: 'Augment Shard', symbol: '✣' },
  { id: 'regal', name: 'Regal', currencyId: 'regal', currencyName: 'Regal Seal', symbol: '◆' },
  { id: 'exalt', name: 'Exalt', currencyId: 'exalt', currencyName: 'Exalt Rune', symbol: '✥' },
  { id: 'chaos', name: 'Chaos', currencyId: 'chaos', currencyName: 'Chaos Orb', symbol: '⬡' },
  { id: 'divine', name: 'Divine', currencyId: 'divine', currencyName: 'Divine Ember', symbol: '◈' },
  { id: 'annul', name: 'Annul', currencyId: 'annulment', currencyName: 'Annulment Mark', symbol: '✦' },
  { id: 'sterling', name: 'Sterling', currencyId: 'annulment', currencyName: 'Annulment Mark', symbol: '✦' },
  { id: 'revelation', name: 'Revelation', currencyId: 'annulment', currencyName: 'Annulment Mark', symbol: '✦' },
]

export const STARTER_STATE: GameState = {
  schemaVersion: 1,
  cards: [
    { id: 'card-cinderbrand', baseId: 'ember-strike', name: 'Dawnglint Cut', rarity: 'normal', itemLevel: 1, affixes: [] },
    { id: 'card-rimeguard', baseId: 'frost-wall', name: 'Veil of Rime', rarity: 'normal', itemLevel: 1, affixes: [] },
    {
      id: 'card-star-cinderhook',
      baseId: 'cinderhook',
      name: 'Star-sighted Cinderwake Hook',
      rarity: 'magic',
      itemLevel: 2,
      affixes: [
        { definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 },
      ],
    },
    {
      id: 'card-ashen-ward',
      baseId: 'ashen-ward',
      name: 'Bronze-tempered Runes of the Last Bastion of the Guarding Star',
      rarity: 'rare',
      itemLevel: 2,
      affixes: [
        { definitionId: 'tempered', name: 'Bronze-tempered', type: 'prefix', stat: 'block', value: 2 },
        { definitionId: 'of-the-last-lantern', name: 'of the Guarding Star', type: 'suffix', stat: 'utility', value: 3, effect: 'block-if-no-block' },
        { definitionId: 'of-the-long-watch', name: 'of the Unbroken Vigil', type: 'suffix', stat: 'utility', value: 1, effect: 'heal-per-card-played' },
      ],
    },
    { id: 'card-cinderhook', baseId: 'cinderhook', name: 'Cinderwake Hook', rarity: 'normal', itemLevel: 2, affixes: [] },
    { id: 'card-kiln-rhythm', baseId: 'kiln-rhythm', name: 'Furnace Cadence', rarity: 'normal', itemLevel: 4, affixes: [] },
    { id: 'card-ember-strike-2', baseId: 'ember-strike', name: 'Dawnglint Cut', rarity: 'normal', itemLevel: 1, affixes: [] },
    { id: 'card-sootveil-guard', baseId: 'sootveil-guard', name: 'Cinderveil Mantle', rarity: 'normal', itemLevel: 2, affixes: [] },
    { id: 'card-hearthglass-mantle', baseId: 'hearthglass-mantle', name: 'Hearthglass Aegis', rarity: 'normal', itemLevel: 5, affixes: [] },
    { id: 'card-iron-focus', baseId: 'iron-focus', name: 'Stillhand Discipline', rarity: 'normal', itemLevel: 1, affixes: [] },
  ],
  currencies: {
    transmutation: 55,
    augmentation: 55,
    regal: 53,
    exalt: 53,
    chaos: 52,
    divine: 53,
    annulment: 53,
  },
}

export function createStarterState(random: RandomSource = Math.random): GameState {
  const state = structuredClone(STARTER_STATE)
  state.cards = state.cards.map((card) => {
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
    if (!base) throw new Error(`Unknown starter card base "${card.baseId}".`)
    return { ...card, ...rollBaseStats(base, random) }
  })
  return state
}
