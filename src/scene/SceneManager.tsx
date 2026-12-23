import { useGameStore } from '../stores/gameStore'
import { useReducedMotion } from './useReducedMotion'
import { Card3D } from './cards/Card3D'
import { BattleEnvironment } from './environments/BattleEnvironment'
import { CollectionEnvironment } from './environments/CollectionEnvironment'
import { ForgeEnvironment } from './environments/ForgeEnvironment'
import { MainEnvironment } from './environments/MainEnvironment'
import { SceneLighting } from './lighting/SceneLighting'
import { CameraRig } from './camera/CameraRig'

export function SceneManager() {
  const scene = useGameStore((state) => state.activeScene)
  const cards = useGameStore((state) => state.cardSnapshot)
  const selectedCardId = useGameStore((state) => state.selectedCardId)
  const reducedMotion = useReducedMotion()
  const selectedCard = cards.find((card) => card.id === selectedCardId)

  return (
    <>
      <CameraRig scene={scene} reducedMotion={reducedMotion} />
      <SceneLighting />
      {scene === 'forge' ? <ForgeEnvironment /> : null}
      {scene === 'collection' ? <CollectionEnvironment /> : null}
      {scene === 'combat' ? <BattleEnvironment /> : null}
      {scene === 'title' || scene === 'maps' || scene === 'decks' ? <MainEnvironment /> : null}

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
