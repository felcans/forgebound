import type { Element, Rarity } from '../../game/types'

export interface CardVisualConfig {
  frameColor: string
  accentColor: string
  emissiveColor: string
  emissiveIntensity: number
  ornamentScale: number
}

export const CARD_VISUAL_CONFIGS: Record<Rarity, CardVisualConfig> = {
  normal: {
    frameColor: '#8f9caf',
    accentColor: '#9eacc1',
    emissiveColor: '#8191a7',
    emissiveIntensity: 0.025,
    ornamentScale: 0.75,
  },
  magic: {
    frameColor: '#9288aa',
    accentColor: '#aaa0c2',
    emissiveColor: '#81779d',
    emissiveIntensity: 0.045,
    ornamentScale: 0.95,
  },
  rare: {
    frameColor: '#d7c08a',
    accentColor: '#e5d19c',
    emissiveColor: '#bd9e58',
    emissiveIntensity: 0.065,
    ornamentScale: 1.15,
  },
  unique: {
    frameColor: '#e8ddc0',
    accentColor: '#f0e8d5',
    emissiveColor: '#d7c08a',
    emissiveIntensity: 0.085,
    ornamentScale: 1.35,
  },
}

export const ELEMENT_ACCENTS: Record<Element, string> = {
  fire: '#bd8055',
  ice: '#9ebbd0',
  lightning: '#d7c08a',
  beast: '#9cac88',
  physical: '#b3aa9a',
}
