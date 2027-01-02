import { createCombatState, getCombatDeck } from './combat'
import { generateMapRewards } from './crafting'
import { getEnemyDefinition } from './enemies'
import { getMapDefinition } from './maps'
import type { CardInstance, CombatState, EncounterEnemyEntry, MapRunState, RandomSource } from './types'

const STARTING_HEALTH = 40
const STARTING_ENERGY = 3
const OPENING_HAND_SIZE = 5

export function startMapRun(
  mapId: string,
  deck: CardInstance[],
  random: RandomSource = Math.random,
): MapRunState {
  const map = getMapDefinition(mapId)
  if (map.encounters.length === 0) throw new Error(`Map "${map.name}" has no encounters.`)
  if (deck.length === 0) throw new Error('A map run requires at least one card in the deck.')

  const encounter = map.encounters[0]
  const runDeck = structuredClone(deck)
  return {
    mapId,
    encounterIndex: 0,
    deck: runDeck,
    rewards: null,
    combat: createEncounterCombat(runDeck, encounter.enemies, random),
    status: 'active',
  }
}

export function chooseMapReward(
  run: MapRunState,
  rewardId: string,
  random: RandomSource = Math.random,
): MapRunState {
  if (run.status !== 'active' || run.combat.phase !== 'victory' || !run.rewards) {
    throw new Error('There is no map reward to choose.')
  }
  const reward = run.rewards.find((candidate) => candidate.id === rewardId)
  if (!reward) throw new Error('The selected card is not an available map reward.')

  const map = getMapDefinition(run.mapId)
  const nextEncounterIndex = run.encounterIndex + 1
  const deck = [...run.deck, reward]
  if (nextEncounterIndex >= map.encounters.length) {
    return { ...run, deck, rewards: null, status: 'complete' }
  }

  const nextEncounter = map.encounters[nextEncounterIndex]
  return {
    ...run,
    deck,
    rewards: null,
    encounterIndex: nextEncounterIndex,
    combat: createEncounterCombat(
      deck,
      nextEncounter.enemies,
      random,
      run.combat.playerHealth,
      run.combat.maxPlayerHealth,
    ),
  }
}

export function updateMapRunCombat(run: MapRunState, combat: CombatState, random: RandomSource = Math.random): MapRunState {
  if (run.status !== 'active') throw new Error('This map run is no longer active.')
  const justWon = combat.phase === 'victory' && run.combat.phase !== 'victory'
  const deck = justWon ? getCombatDeck(combat) : run.deck
  return {
    ...run,
    deck,
    rewards: justWon ? generateMapRewards(deck, random) : run.rewards,
    combat,
    status: combat.phase === 'defeat' ? 'defeat' : 'active',
  }
}

function createEncounterCombat(
  deck: CardInstance[],
  enemyEntries: EncounterEnemyEntry[],
  random: RandomSource,
  playerHealth = STARTING_HEALTH,
  maxPlayerHealth = STARTING_HEALTH,
): CombatState {
  return createCombatState(shuffle(deck, random), {
    enemies: enemyEntries.map((entry) => ({
      ...entry,
      definition: getEnemyDefinition(entry.enemyId),
    })),
    playerHealth,
    maxPlayerHealth,
    energy: STARTING_ENERGY,
    openingHandSize: OPENING_HAND_SIZE,
  }, random)
}

function shuffle<T>(values: T[], random: RandomSource): T[] {
  const shuffled = [...values]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const value = random()
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('Random source must return a value between 0 and 1.')
    }
    const swapIndex = Math.floor(value * (index + 1))
    const current = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = current
  }
  return shuffled
}
