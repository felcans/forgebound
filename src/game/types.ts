export type Rarity = 'normal' | 'magic' | 'rare' | 'unique'
export type AffixType = 'prefix' | 'suffix'
export type CardCategory = 'Attack' | 'Defense' | 'Spell' | 'Utility'
export type Element = 'fire' | 'ice' | 'lightning' | 'beast' | 'physical'
export type AffixStat = 'damage' | 'block' | 'cost'
export type CurrencyId =
  | 'transmutation'
  | 'augmentation'
  | 'regal'
  | 'exalt'
  | 'chaos'
  | 'divine'
  | 'annulment'
export type CraftingOperationId =
  | 'transmute'
  | 'augment'
  | 'regal'
  | 'exalt'
  | 'chaos'
  | 'divine'
  | 'annul'

export interface CardBaseDefinition {
  id: string
  name: string
  category: CardCategory
  element: Element
  cost: number
  damage: number
  block: number
  description: string
  itemLevel: number
  tags: string[]
}

export interface AffixDefinition {
  id: string
  name: string
  type: AffixType
  stat: AffixStat
  minValue: number
  maxValue: number
  requiredTags: string[]
}

export interface CardAffix {
  definitionId: string
  name: string
  type: AffixType
  stat: AffixStat
  value: number
}

export interface CardInstance {
  id: string
  baseId: string
  name: string
  rarity: Rarity
  itemLevel: number
  affixes: CardAffix[]
}

export interface GameState {
  schemaVersion: 1
  cards: CardInstance[]
  currencies: Record<CurrencyId, number>
}

export interface CraftingOperationDefinition {
  id: CraftingOperationId
  name: string
  currencyId: CurrencyId
  currencyName: string
  symbol: string
}

export type RandomSource = () => number
