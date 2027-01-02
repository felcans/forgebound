export type Rarity = 'normal' | 'magic' | 'rare' | 'unique' | 'legendary' | 'mythic'
export type AffixType = 'prefix' | 'suffix'
export type CardCategory = 'Attack' | 'Defense' | 'Spell' | 'Utility'
export type Element = 'fire' | 'ice' | 'lightning' | 'summon' | 'physical'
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
  | 'additional-burn'
  | 'increase-existing-burn'
  | 'consume-burn'
  | 'kindled'
export type CardBaseAffix =
  | { type: 'damage' }
  | { type: 'block' }
  | { type: 'damage-per-kindled'; value: number }
  | { type: 'utility'; effect: UtilityAffixEffect; value: number }
export interface StatRange {
  minValue: number
  maxValue: number
}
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
  element: Element | null
  targeting?: CardTargeting
  cost: number
  damageRange: StatRange
  damagePerKindled?: number
  blockRange: StatRange
  utilityRange: StatRange
  baseAffixes?: { type: 'utility'; effect: UtilityAffixEffect }[]
  description: string
  itemLevel: number
  tags: string[]
}

export interface AffixDefinition {
  id: string
  name: string
  type: AffixType
  stat: AffixStat
  tier: number
  minValue: number
  maxValue: number
  requiredTags: string[]
  requiredElement?: Element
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
  baseDamage?: number
  baseBlock?: number
  baseUtility?: number
}

export interface DeckDefinition {
  id: string
  name: string
  cardIds: (string | null)[]
  updatedAt: string
}

export interface GameState {
  schemaVersion: 1
  cards: CardInstance[]
  currencies: Record<CurrencyId, number>
}

export type EnemyIntent =
  | { type: 'attack'; damage: number }
  | { type: 'heavy-attack'; damage: number }
  | { type: 'guard'; block: number }

export type EnemyIntentDefinition =
  | { type: 'attack'; damage: number | StatRange }
  | { type: 'heavy-attack'; damage: number | StatRange }
  | { type: 'guard'; block: number | StatRange }

export interface EnemyDefinition {
  id: string
  name: string
  description: string
  maxHealth: number
  intents: EnemyIntentDefinition[]
}

export type CombatPhase = 'player-turn' | 'victory' | 'defeat'
export type EnemyAilment = 'burn' | 'bleed' | 'freeze'

export interface EnemyAilments {
  burn: number
  bleed: number
  freeze: number
}

export type EnemySize = 'small' | 'large'
export type EnemyLane = 'front' | 'back'
export type CardTargeting = 'single-enemy' | 'all-enemies' | 'self' | 'none'

export interface EncounterEnemyEntry {
  instanceId: string
  enemyId: string
  size: EnemySize
  position: {
    slot: number
    lane?: EnemyLane
  }
}

export interface CombatEnemyState extends EncounterEnemyEntry {
  name: string
  description: string
  maxHealth: number
  health: number
  block: number
  intents: EnemyIntentDefinition[]
  intent: EnemyIntent
  intentIndex: number
  ailments: EnemyAilments
}

export interface CombatState {
  drawPile: CardInstance[]
  hand: CardInstance[]
  discardPile: CardInstance[]
  exhaustPile: CardInstance[]
  playerHealth: number
  maxPlayerHealth: number
  playerBlock: number
  enemies: CombatEnemyState[]
  energy: number
  cardsPlayedThisTurn: number
  nextCardCostReduction: number
  turnNumber: number
  phase: CombatPhase
  combatLog: string[]
}

export interface MapEncounter {
  id: string
  name: string
  type: 'normal' | 'elite' | 'boss'
  enemies: EncounterEnemyEntry[]
}

export interface MapDefinition {
  id: string
  name: string
  description: string
  environment: string
  level: number
  encounters: MapEncounter[]
}

export interface MapRunState {
  mapId: string
  encounterIndex: number
  deck: CardInstance[]
  rewards: CardInstance[] | null
  combat: CombatState
  status: 'active' | 'complete' | 'defeat'
}

export interface CraftingOperationDefinition {
  id: CraftingOperationId
  name: string
  currencyId: CurrencyId
  currencyName: string
  symbol: string
}

export type RandomSource = () => number
