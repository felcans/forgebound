import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils } from 'three'
import { CARD_BASES } from '../../game/cardbase'
import { getModifiedCardStats } from '../../game/combat'
import type { CardInstance } from '../../game/types'
import { useGameStore } from '../../stores/gameStore'
import { CardArtwork } from './CardArtwork'
import { CardFrame } from './CardFrame'
import { CARD_VISUAL_CONFIGS } from './cardVisualConfig'

interface Card3DProps {
  card: CardInstance
  position: [number, number, number]
  reducedMotion: boolean
  faceCamera?: boolean
  scale?: number
}

export function Card3D({
  card,
  position,
  reducedMotion,
  faceCamera = false,
  scale = 1,
}: Card3DProps) {
  const group = useRef<Group>(null)
  const [hovered, setHovered] = useState(false)
  const selectedCardId = useGameStore((state) => state.selectedCardId)
  const selectCard = useGameStore((state) => state.selectCard)
  const invalidate = useThree((state) => state.invalidate)
  const selected = selectedCardId === card.id
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) throw new Error(`Unknown card base "${card.baseId}" for card "${card.id}".`)

  const stats = useMemo(() => getModifiedCardStats(base, card), [base, card])
  const visual = CARD_VISUAL_CONFIGS[card.rarity]

  useFrame((_, delta) => {
    if (!group.current) return
    const targetY = position[1] + (selected ? 0.34 : hovered ? 0.16 : 0) * scale
    const targetTilt = selected ? -0.01 : hovered ? -0.025 : 0

    if (reducedMotion) {
      group.current.position.y = targetY
      group.current.rotation.z = targetTilt
      return
    }

    group.current.position.y = MathUtils.damp(group.current.position.y, targetY, 8, delta)
    group.current.rotation.z = MathUtils.damp(group.current.rotation.z, targetTilt, 8, delta)
    if (
      Math.abs(group.current.position.y - targetY) > 0.001
      || Math.abs(group.current.rotation.z - targetTilt) > 0.001
    ) {
      invalidate()
    }
  })

  function setHoverState(value: boolean) {
    setHovered(value)
    invalidate()
  }

  return (
    <group
      ref={group}
      position={position}
      scale={scale}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHoverState(true)
      }}
      onPointerOut={() => setHoverState(false)}
      onClick={(event) => {
        event.stopPropagation()
        selectCard(selected ? null : card.id)
        invalidate()
      }}
    >
      <group rotation={faceCamera ? [-Math.PI / 6, 0, 0] : [-Math.PI / 2, 0, 0]}>
        <CardFrame visual={visual} selected={selected} hovered={hovered} />
        <CardArtwork card={card} base={base} stats={stats} visual={visual} />
      </group>
    </group>
  )
}
