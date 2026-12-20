import { useThree } from '@react-three/fiber'
import { useGameStore } from '../stores/gameStore'
import { useReducedMotion } from './useReducedMotion'
import { Card3D } from './cards/Card3D'
import { CARD_WIDTH } from './cards/CardFrame'
import { BattleEnvironment } from './environments/BattleEnvironment'
import { CollectionEnvironment } from './environments/CollectionEnvironment'
import { ForgeEnvironment } from './environments/ForgeEnvironment'
import { MainEnvironment } from './environments/MainEnvironment'
import { SceneLighting } from './lighting/SceneLighting'
import { CameraRig } from './camera/CameraRig'
import { COLLECTION_PAGE_SIZE } from '../stores/gameStore'

export function SceneManager() {
  const scene = useGameStore((state) => state.activeScene)
  const cards = useGameStore((state) => state.cardSnapshot)
  const selectedCardId = useGameStore((state) => state.selectedCardId)
  const collectionPage = useGameStore((state) => state.collectionPage)
  const reducedMotion = useReducedMotion()
  const screenWidth = useThree((state) => state.size.width)
  const selectedCard = cards.find((card) => card.id === selectedCardId)
  const visibleCards = scene === 'collection'
    ? cards.slice(collectionPage * COLLECTION_PAGE_SIZE, (collectionPage + 1) * COLLECTION_PAGE_SIZE)
    : []
  const cardScale = screenWidth < 700 ? 0.64 : 1
  const columnCount = Math.min(visibleCards.length, COLLECTION_PAGE_SIZE)
  const cardSpacing = (CARD_WIDTH + 0.32) * cardScale

  return (
    <>
      <CameraRig scene={scene} reducedMotion={reducedMotion} />
      <SceneLighting />
      {scene === 'forge' ? <ForgeEnvironment /> : null}
      {scene === 'collection' ? <CollectionEnvironment /> : null}
      {scene === 'combat' ? <BattleEnvironment /> : null}
      {scene === 'title' || scene === 'maps' ? <MainEnvironment /> : null}

      {scene === 'collection' && visibleCards.map((card, index) => (
        <Card3D
          card={card}
          faceCamera
          key={card.id}
          position={[(index - (columnCount - 1) / 2) * cardSpacing, -0.29, 0.2]}
          reducedMotion={reducedMotion}
          scale={cardScale}
        />
      ))}
      {scene === 'forge' && selectedCard && (
        <Card3D
          card={selectedCard}
          position={[1.45, -1.33, 0.2]}
          reducedMotion={reducedMotion}
        />
      )}
    </>
  )
}
