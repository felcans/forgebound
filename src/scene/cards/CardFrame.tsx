import { RoundedBox } from '@react-three/drei'
import type { CardVisualConfig } from './cardVisualConfig'

export const CARD_WIDTH = 1.48
export const CARD_HEIGHT = 2.22
export const CARD_DEPTH = 0.1

interface CardFrameProps {
  visual: CardVisualConfig
  selected: boolean
  hovered: boolean
}

export function CardFrame({ visual, selected, hovered }: CardFrameProps) {
  return (
    <RoundedBox
      args={[CARD_WIDTH, CARD_HEIGHT, CARD_DEPTH]}
      radius={0.075}
      smoothness={5}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        color={visual.frameColor}
        emissive={visual.emissiveColor}
        emissiveIntensity={selected ? visual.emissiveIntensity * 3 : hovered ? visual.emissiveIntensity * 1.8 : visual.emissiveIntensity}
        metalness={0.72}
        roughness={0.34}
      />
    </RoundedBox>
  )
}
