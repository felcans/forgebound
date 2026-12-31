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
    frameColor: '#ff812e',
    accentColor: '#ffb36b',
    emissiveColor: '#e75b15',
    emissiveIntensity: 0.085,
    ornamentScale: 1.35,
  },
  legendary: {
    frameColor: '#ff812e',
    accentColor: '#ffb36b',
    emissiveColor: '#e75b15',
    emissiveIntensity: 0.085,
    ornamentScale: 1.35,
  },
  mythic: {
    frameColor: '#c875ff',
    accentColor: '#e1a3ff',
    emissiveColor: '#9e43dc',
    emissiveIntensity: 0.11,
    ornamentScale: 1.5,
  },
}

export const ELEMENT_ACCENTS: Record<Element, string> = {
  fire: '#bd8055',
  ice: '#9ebbd0',
  lightning: '#d7c08a',
  summon: '#9cac88',
  physical: '#b3aa9a',
}
