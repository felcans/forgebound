import type { CraftingOperationDefinition, GameState } from './types'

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
      id: 'card-stormlance',
      baseId: 'storm-lance',
      name: 'Thunder-marked Skybreak Spear',
      rarity: 'magic',
      itemLevel: 2,
      affixes: [
        { definitionId: 'storm-touched', name: 'Thunder-marked', type: 'prefix', stat: 'damage', value: 3 },
      ],
    },
    {
      id: 'card-ashen-ward',
      baseId: 'ashen-ward',
      name: 'Bronze-tempered Runes of the Last Bastion of the Pillared Gate',
      rarity: 'rare',
      itemLevel: 2,
      affixes: [
        { definitionId: 'tempered', name: 'Bronze-tempered', type: 'prefix', stat: 'block', value: 2 },
        { definitionId: 'of-the-bulwark', name: 'of the Pillared Gate', type: 'suffix', stat: 'block', value: 3 },
        { definitionId: 'of-stillness', name: 'of the Stillwater Veil', type: 'suffix', stat: 'block', value: 1 },
      ],
    },
    { id: 'card-cinderhook', baseId: 'cinderhook', name: 'Cinderwake Hook', rarity: 'normal', itemLevel: 2, affixes: [] },
    { id: 'card-kiln-rhythm', baseId: 'kiln-rhythm', name: 'Furnace Cadence', rarity: 'normal', itemLevel: 4, affixes: [] },
    { id: 'card-rime-needle', baseId: 'rime-needle', name: 'Rimeglass Needle', rarity: 'normal', itemLevel: 2, affixes: [] },
    { id: 'card-sootveil-guard', baseId: 'sootveil-guard', name: 'Cinderveil Mantle', rarity: 'normal', itemLevel: 2, affixes: [] },
    { id: 'card-hearthglass-mantle', baseId: 'hearthglass-mantle', name: 'Hearthglass Aegis', rarity: 'normal', itemLevel: 5, affixes: [] },
    { id: 'card-sleetshell', baseId: 'sleetshell', name: 'Sleetglass Carapace', rarity: 'normal', itemLevel: 2, affixes: [] },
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

export function createStarterState(): GameState {
  return structuredClone(STARTER_STATE)
}
