import type { CardBaseDefinition } from './types'

export const CARD_ART_ASPECT_RATIO = 250 / 150 // width / height

/**
 * Maps card type/category to position in cardart.png concept sheet (3x3 grid)
 * Grid layout:
 * [0,0] Fire Spell      [1,0] Fire Attack      [2,0] Lightning Spell
 * [0,1] Lightning Attack [1,1] Ice Spell       [2,1] Ice Attack
 * [0,2] Defense         [1,2] Utility         [2,2] Holy Buff
 */
interface CardArtPosition {
  col: number
  row: number
}

function getCardArtPosition(base: CardBaseDefinition): CardArtPosition {
  const { element, category } = base

  // Define positions based on element and category
  if (element === 'fire' && category === 'Spell') return { col: 0, row: 0 }
  if (element === 'fire' && category === 'Attack') return { col: 1, row: 0 }
  if (element === 'lightning' && category === 'Spell') return { col: 2, row: 0 }

  if (element === 'lightning' && category === 'Attack') return { col: 0, row: 1 }
  if (element === 'ice' && category === 'Spell') return { col: 1, row: 1 }
  if (element === 'ice' && category === 'Attack') return { col: 2, row: 1 }

  if (category === 'Defense') return { col: 0, row: 2 }
  if (category === 'Utility') return { col: 1, row: 2 }
  if ((element === 'summon' || element === 'physical') && category === 'Spell') {
    return { col: 2, row: 2 }
  }

  // Fallback for unmapped combinations
  return { col: 1, row: 1 }
}

/**
 * Returns CSS class name for card art based on element and category
 */
export function getCardArtClassName(base: CardBaseDefinition): string {
  const position = getCardArtPosition(base)
  return `card-art-panel-${position.col}-${position.row}`
}
