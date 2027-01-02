import { useCallback, useEffect, useRef, useState } from 'react'
import Forge from './features/forge/ForgeScreen'
import CombatScreen from './features/combat/CombatScreen'
import CollectionScreen from './features/collection/CollectionScreen'
import DeckManagerScreen from './features/decks/DeckManagerScreen'
import MapSelectionScreen from './features/maps/MapSelectionScreen'
import { chooseMapReward, startMapRun, updateMapRunCombat } from './game/mapRun'
import { endTurn, playCard } from './game/combat'
import { CARD_BASES } from './game/cardbase'
import { createCardPlayAnimation } from './features/combat/animation/combatAnimation'
import type { CardPlayAnimationRequest, ViewportPoint } from './features/combat/animation/combatAnimation'
import type { CardInstance, MapDefinition, MapRunState } from './game/types'
import { GameCanvas } from './scene/GameCanvas'
import { useReducedMotion } from './scene/useReducedMotion'
import { useGameStore } from './stores/gameStore'
import { DeckService } from './application/DeckService'
import { GameService } from './application/GameService'
import { LocalDeckRepository } from './infrastructure/LocalDeckRepository'
import { LocalGameRepository } from './infrastructure/LocalGameRepository'
import './App.css'

function App() {
  const screen = useGameStore((state) => state.activeScene)
  const setScene = useGameStore((state) => state.setScene)
  const setCardSnapshot = useGameStore((state) => state.setCardSnapshot)
  const selectCard = useGameStore((state) => state.selectCard)
  const [activeRun, setActiveRun] = useState<MapRunState | null>(null)
  const [combatNotice, setCombatNotice] = useState('')
  const [animationRequests, setAnimationRequests] = useState<CardPlayAnimationRequest[]>([])
  const [presentation, setPresentation] = useState<{ playId: string; run: MapRunState } | null>(null)
  const pendingPlayId = useRef<string | null>(null)
  const animationTimeout = useRef<number | null>(null)
  const playSequence = useRef(0)
  const reducedMotion = useReducedMotion()

  const finishImpact = useCallback((playId: string) => {
    if (pendingPlayId.current !== playId) return
    pendingPlayId.current = null
    if (animationTimeout.current !== null) window.clearTimeout(animationTimeout.current)
    animationTimeout.current = null
    setPresentation(null)
  }, [])

  const finishAnimation = useCallback((playId: string) => {
    setAnimationRequests((requests) => requests.filter((request) => request.playId !== playId))
  }, [])

  useEffect(() => () => {
    if (animationTimeout.current !== null) window.clearTimeout(animationTimeout.current)
  }, [])

  useEffect(() => {
    const repository = new LocalGameRepository(window.localStorage)
    const game = new GameService(repository).getState()
    setCardSnapshot(game.cards)
    new DeckService(
      new LocalDeckRepository(window.localStorage),
      repository,
    ).getState()
  }, [setCardSnapshot])

  function enterMap(map: MapDefinition, deck: CardInstance[]) {
    setActiveRun(startMapRun(map.id, deck))
    selectCard(deck[0]?.id ?? null)
    setCombatNotice('')
    setScene('combat')
  }

  function playCombatCard(cardId: string, targetEnemyInstanceId: string | null, origin: ViewportPoint | null) {
    if (!activeRun || activeRun.status !== 'active' || pendingPlayId.current) return
    const result = playCard(activeRun.combat, cardId, targetEnemyInstanceId)
    if (!result.ok) {
      setCombatNotice(result.error.message)
      return
    }
    setCombatNotice('')
    const nextRun = updateMapRunCombat(activeRun, result.state)
    const base = CARD_BASES.find((candidate) => candidate.id === result.card.baseId)
    if (!base) throw new Error(`Unknown played card base "${result.card.baseId}".`)
    const playId = `play-${++playSequence.current}`
    const request = reducedMotion
      ? null
      : createCardPlayAnimation(playId, cardId, base, result.targeting, result.targetEnemyIds, origin)
    if (request) {
      pendingPlayId.current = playId
      setPresentation({
        playId,
        run: {
          ...nextRun,
          status: 'active',
          rewards: null,
          combat: {
            ...result.state,
            phase: 'player-turn',
            enemies: activeRun.combat.enemies,
            combatLog: activeRun.combat.combatLog,
          },
        },
      })
      setAnimationRequests((requests) => [...requests, request])
      animationTimeout.current = window.setTimeout(() => {
        finishImpact(playId)
        finishAnimation(playId)
      }, 1000)
    }
    setActiveRun(nextRun)
  }

  function finishPlayerTurn() {
    if (!activeRun || activeRun.status !== 'active' || pendingPlayId.current) return
    const combat = endTurn(activeRun.combat)
    setCombatNotice('')
    setActiveRun(updateMapRunCombat(activeRun, combat))
  }

  function chooseReward(cardId: string) {
    if (!activeRun) return
    setActiveRun(chooseMapReward(activeRun, cardId))
    setCombatNotice('')
  }

  function leaveMap() {
    if (animationTimeout.current !== null) window.clearTimeout(animationTimeout.current)
    animationTimeout.current = null
    pendingPlayId.current = null
    setPresentation(null)
    setAnimationRequests([])
    setActiveRun(null)
    setCombatNotice('')
    setScene('maps')
  }

  return (
    <div className="game-shell">
      <GameCanvas
        animationRequests={animationRequests}
        onAnimationImpact={finishImpact}
        onAnimationComplete={finishAnimation}
      />
      <div className="application-layer">
        {screen === 'title' && (
          <main className="title-screen">
            <div className="title-grain" aria-hidden="true" />
            <div className="title-topline">
              <span className="brand-mark"><span>F</span></span>
              <span className="eyebrow">A FORGEBOUND CHRONICLE</span>
              <span className="build-label">FIELD EDITION <i /></span>
            </div>
            <section className="title-content" aria-labelledby="game-title">
              <div className="sigil" aria-hidden="true">
                <span className="sigil-ring" />
                <span className="sigil-core">✦</span>
                <span className="sigil-line sigil-line-one" />
                <span className="sigil-line sigil-line-two" />
              </div>
              <p className="title-kicker">THE EMBERS REMEMBER</p>
              <h1 id="game-title">FORGE<span>BOUND</span></h1>
              <p className="title-subtitle">Shape the steel. Write your own legend.</p>
              <button className="enter-button" onClick={() => setScene('forge')}>
                <span>Enter the forge</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              <button className="enter-button map-entry-button" onClick={() => setScene('maps')}>
                <span>Explore the maps</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              <button className="enter-button collection-entry-button" onClick={() => setScene('collection')}>
                <span>View the card archive</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              <button className="enter-button deck-entry-button" onClick={() => setScene('decks')}>
                <span>Manage starter decks</span>
                <span className="button-arrow" aria-hidden="true">↗</span>
              </button>
              <p className="title-note">CHOOSE YOUR NEXT DESTINATION</p>
            </section>
            <div className="title-footer">
              <span>ONE CRAFTSMAN · ONE COLLECTION</span>
              <span>V. 0.1.0</span>
            </div>
          </main>
        )}
        <div hidden={screen !== 'forge'}>
          <Forge onReturnToTitle={() => setScene('title')} />
        </div>
        {screen === 'maps' && (
          <MapSelectionScreen
            onReturnToTitle={() => setScene('title')}
            onManageDecks={() => setScene('decks')}
            onStartMap={enterMap}
          />
        )}
        {screen === 'collection' && (
          <CollectionScreen
            onReturnToTitle={() => setScene('title')}
          />
        )}
        {screen === 'decks' && (
          <DeckManagerScreen
            onReturnToTitle={() => setScene('title')}
            onOpenForge={() => setScene('forge')}
          />
        )}
        {screen === 'combat' && activeRun && (
          <CombatScreen
            run={presentation?.run ?? activeRun}
            actionNotice={combatNotice}
            onPlayCard={playCombatCard}
            playbackPending={presentation !== null}
            onEndTurn={finishPlayerTurn}
            onChooseReward={chooseReward}
            onReturnToMaps={leaveMap}
          />
        )}
      </div>
    </div>
  )
}

export default App
