import type { CardInstance, Rarity } from './types'

export const MAX_CARD_AFFIXES = 3

export function normalizeCardRarity(card: CardInstance): CardInstance {
  const affixes = card.affixes.length > MAX_CARD_AFFIXES
    ? card.affixes.slice(0, MAX_CARD_AFFIXES)
    : card.affixes
  let rarity: Rarity = card.rarity
  if (rarity === 'normal' || rarity === 'magic' || rarity === 'rare') {
    rarity = affixes.length === 0 ? 'normal' : affixes.length === 1 ? 'magic' : 'rare'
  }
  return affixes === card.affixes && rarity === card.rarity ? card : { ...card, affixes, rarity }
}
