export type Rarity = 'normal' | 'magic' | 'rare' | 'unique'
export type AffixType = 'prefix' | 'suffix'
export type CardCategory = 'Attack' | 'Defense' | 'Spell' | 'Utility'
export type Element = 'fire' | 'ice' | 'lightning' | 'beast' | 'physical'
export type AffixStat = 'damage' | 'block' | 'cost' | 'utility'
export type UtilityAffixEffect =
  | 'draw'
  | 'draw-if-empty-hand'
  | 'draw-if-small-hand'
  | 'draw-if-kill'
  | 'draw-per-card-played'
  | 'block'
  | 'block-per-card-played'
  | 'block-if-no-block'
  | 'block-if-kill'
  | 'energy'
  | 'energy-if-empty-hand'
  | 'energy-per-card-played'
  | 'energy-if-kill'
  | 'heal'
  | 'heal-if-low-health'
  | 'heal-if-kill'
  | 'heal-per-card-played'
  | 'damage'
  | 'damage-per-card-played'
  | 'reduce-next-cost'
export type CardBaseAffix =
  | { type: 'damage' }
  | { type: 'block' }
  | { type: 'utility'; effect: UtilityAffixEffect; value: number }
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
  | 'sterling'
  | 'revelation'

export interface CardBaseDefinition {
  id: string
  name: string
  category: CardCategory
  element: Element
  cost: number
  damage: number
  block: number
  baseAffixes?: CardBaseAffix[]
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
  effect?: UtilityAffixEffect
}

export interface CardAffix {
  definitionId: string
  name: string
  type: AffixType
  stat: AffixStat
  value: number
  effect?: UtilityAffixEffect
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

export interface CombatState {
  drawPile: CardInstance[]
  hand: CardInstance[]
  discardPile: CardInstance[]
  playerHealth: number
  maxPlayerHealth: number
  playerBlock: number
  enemyHealth: number
  energy: number
  cardsPlayedThisTurn: number
  nextCardCostReduction: number
}

export interface CraftingOperationDefinition {
  id: CraftingOperationId
  name: string
  currencyId: CurrencyId
  currencyName: string
  symbol: string
}

export type RandomSource = () => number
