import type { CardBaseDefinition, CardInstance, RandomSource, StatRange } from './types'

export function requireBaseStat(value: number | undefined, baseId: string, stat: string): number {
  if (value === undefined || !Number.isInteger(value) || value < 0) {
    throw new Error(`Card "${baseId}" has an invalid base ${stat} roll.`)
  }
  return value
}

export function rollStat(range: StatRange, random: RandomSource): number {
  if (range.minValue === range.maxValue) return range.minValue
  const value = random()
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('Random source must return a finite number in the range [0, 1).')
  }
  return range.minValue + Math.floor(value * (range.maxValue - range.minValue + 1))
}

export function rollBaseStats(base: CardBaseDefinition, random: RandomSource): Pick<CardInstance, 'baseDamage' | 'baseBlock' | 'baseUtility'> {
  return {
    baseDamage: rollStat(base.damageRange, random),
    baseBlock: rollStat(base.blockRange, random),
    baseUtility: rollStat(base.utilityRange, random),
  }
}
