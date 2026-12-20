import { useEffect, useMemo } from 'react'
import { CARD_HEIGHT, CARD_WIDTH, CARD_DEPTH } from './CardFrame'
import { createCardTexture } from './createCardTexture'
import type { CardVisualConfig } from './cardVisualConfig'
import type { CardBaseDefinition, CardInstance } from '../../game/types'
import type { ModifiedCardStats } from '../../game/combat'

interface CardArtworkProps {
  card: CardInstance
  base: CardBaseDefinition
  stats: ModifiedCardStats
  visual: CardVisualConfig
}

export function CardArtwork({ card, base, stats, visual }: CardArtworkProps) {
  const texture = useMemo(
    () => createCardTexture(card, base, stats, visual),
    [base, card, stats, visual],
  )

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <mesh position={[0, 0, CARD_DEPTH / 2 + 0.002]} receiveShadow>
      <planeGeometry args={[CARD_WIDTH - 0.11, CARD_HEIGHT - 0.11]} />
      <meshStandardMaterial map={texture} metalness={0.12} roughness={0.64} />
    </mesh>
  )
}
