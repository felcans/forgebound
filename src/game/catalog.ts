import type {
  AffixDefinition,
  CardBaseDefinition,
  CraftingOperationDefinition,
  GameState,
} from './types'

export const CARD_BASES: CardBaseDefinition[] = [
  {
    id: 'ember-strike',
    name: 'Cinderbrand',
    category: 'Attack',
    element: 'fire',
    cost: 1,
    damage: 7,
    block: 0,
    description: 'A quick cut that leaves a thread of fire in its wake.',
    itemLevel: 1,
    tags: ['attack', 'fire', 'blade'],
  },
  {
    id: 'frost-wall',
    name: 'Rimeguard',
    category: 'Defense',
    element: 'ice',
    cost: 1,
    damage: 0,
    block: 6,
    description: 'Draw a sheet of winter between you and harm.',
    itemLevel: 1,
    tags: ['defense', 'ice', 'ward'],
  },
  {
    id: 'storm-lance',
    name: 'Stormlance',
    category: 'Attack',
    element: 'lightning',
    cost: 2,
    damage: 10,
    block: 0,
    description: 'A bolt made solid, hurled with unquiet purpose.',
    itemLevel: 2,
    tags: ['attack', 'lightning', 'spear'],
  },
  {
    id: 'ashen-ward',
    name: 'Ashen Ward',
    category: 'Defense',
    element: 'fire',
    cost: 1,
    damage: 0,
    block: 8,
    description: 'Old runes hold their ground against the dark.',
    itemLevel: 2,
    tags: ['defense', 'fire', 'ward'],
  },
  {
    id: 'wild-call',
    name: 'Call of the Hollow',
    category: 'Spell',
    element: 'beast',
    cost: 2,
    damage: 8,
    block: 0,
    description: 'Something ancient answers from beyond the pines.',
    itemLevel: 3,
    tags: ['spell', 'beast', 'summon'],
  },
  {
    id: 'iron-focus',
    name: 'Iron Focus',
    category: 'Utility',
    element: 'physical',
    cost: 0,
    damage: 0,
    block: 0,
    description: 'A breath held steady. A hand that does not shake.',
    itemLevel: 1,
    tags: ['utility', 'physical', 'blade'],
  },
]

export const AFFIXES: AffixDefinition[] = [
  { id: 'keen', name: 'Keen', type: 'prefix', stat: 'damage', minValue: 1, maxValue: 3, requiredTags: ['attack', 'spell'] },
  { id: 'tempered', name: 'Tempered', type: 'prefix', stat: 'block', minValue: 1, maxValue: 3, requiredTags: ['defense', 'ward'] },
  { id: 'stonebound', name: 'Stonebound', type: 'prefix', stat: 'block', minValue: 2, maxValue: 4, requiredTags: ['defense', 'ward'] },
  { id: 'storm-touched', name: 'Storm-touched', type: 'prefix', stat: 'damage', minValue: 2, maxValue: 4, requiredTags: ['lightning', 'attack'] },
  { id: 'ember-forged', name: 'Ember-forged', type: 'prefix', stat: 'damage', minValue: 1, maxValue: 3, requiredTags: ['fire', 'spell'] },
  { id: 'of-precision', name: 'of Precision', type: 'suffix', stat: 'damage', minValue: 1, maxValue: 2, requiredTags: ['attack', 'blade'] },
  { id: 'of-the-bulwark', name: 'of the Bulwark', type: 'suffix', stat: 'block', minValue: 2, maxValue: 4, requiredTags: ['defense', 'ward'] },
  { id: 'of-endurance', name: 'of Endurance', type: 'suffix', stat: 'block', minValue: 1, maxValue: 3, requiredTags: ['defense', 'ward'] },
  { id: 'of-sparks', name: 'of Sparks', type: 'suffix', stat: 'damage', minValue: 1, maxValue: 3, requiredTags: ['lightning', 'spell'] },
  { id: 'of-efficiency', name: 'of Efficiency', type: 'suffix', stat: 'cost', minValue: -1, maxValue: -1, requiredTags: ['utility', 'spell', 'attack'] },
  { id: 'of-the-hunt', name: 'of the Hunt', type: 'suffix', stat: 'damage', minValue: 1, maxValue: 2, requiredTags: ['beast', 'summon'] },
  { id: 'of-stillness', name: 'of Stillness', type: 'suffix', stat: 'block', minValue: 1, maxValue: 2, requiredTags: ['ice', 'defense'] },
]

export const CRAFTING_OPERATIONS: CraftingOperationDefinition[] = [
  { id: 'transmute', name: 'Transmute', currencyId: 'transmutation', currencyName: 'Transmutation Shard', symbol: '◇' },
  { id: 'augment', name: 'Augment', currencyId: 'augmentation', currencyName: 'Augment Shard', symbol: '✣' },
  { id: 'regal', name: 'Regal', currencyId: 'regal', currencyName: 'Regal Seal', symbol: '◆' },
  { id: 'exalt', name: 'Exalt', currencyId: 'exalt', currencyName: 'Exalt Rune', symbol: '✥' },
  { id: 'chaos', name: 'Chaos', currencyId: 'chaos', currencyName: 'Chaos Orb', symbol: '⬡' },
  { id: 'divine', name: 'Divine', currencyId: 'divine', currencyName: 'Divine Ember', symbol: '◈' },
  { id: 'annul', name: 'Annul', currencyId: 'annulment', currencyName: 'Annulment Mark', symbol: '✦' },
]

export const STARTER_STATE: GameState = {
  schemaVersion: 1,
  cards: [
    { id: 'card-cinderbrand', baseId: 'ember-strike', name: 'Cinderbrand', rarity: 'normal', itemLevel: 1, affixes: [] },
    { id: 'card-rimeguard', baseId: 'frost-wall', name: 'Rimeguard', rarity: 'normal', itemLevel: 1, affixes: [] },
    {
      id: 'card-stormlance',
      baseId: 'storm-lance',
      name: 'Stormlance',
      rarity: 'magic',
      itemLevel: 2,
      affixes: [
        { definitionId: 'storm-touched', name: 'Storm-touched', type: 'prefix', stat: 'damage', value: 3 },
      ],
    },
    {
      id: 'card-ashen-ward',
      baseId: 'ashen-ward',
      name: 'Ashen Ward',
      rarity: 'rare',
      itemLevel: 2,
      affixes: [
        { definitionId: 'tempered', name: 'Tempered', type: 'prefix', stat: 'block', value: 2 },
        { definitionId: 'of-the-bulwark', name: 'of the Bulwark', type: 'suffix', stat: 'block', value: 3 },
        { definitionId: 'of-stillness', name: 'of Stillness', type: 'suffix', stat: 'block', value: 1 },
      ],
    },
    { id: 'card-hollow-call', baseId: 'wild-call', name: 'Call of the Hollow', rarity: 'normal', itemLevel: 3, affixes: [] },
    { id: 'card-iron-focus', baseId: 'iron-focus', name: 'Iron Focus', rarity: 'normal', itemLevel: 1, affixes: [] },
  ],
  currencies: {
    transmutation: 5,
    augmentation: 5,
    regal: 3,
    exalt: 3,
    chaos: 2,
    divine: 3,
    annulment: 3,
  },
}

export function createStarterState(): GameState {
  return structuredClone(STARTER_STATE)
}
