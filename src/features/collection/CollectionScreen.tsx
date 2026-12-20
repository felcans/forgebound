import { useEffect, useMemo, useState } from 'react'
import { GameService } from '../../application/GameService'
import { LocalGameRepository } from '../../infrastructure/LocalGameRepository'
import { getCardBaseAffixes, CARD_BASES } from '../../game/cardbase'
import {
  describeCardBaseAffix,
  describeUtilityAffix,
  getModifiedCardStats,
} from '../../game/combat'
import { COLLECTION_PAGE_SIZE, useGameStore } from '../../stores/gameStore'
import type { CardInstance, GameState } from '../../game/types'
import './CollectionScreen.css'

interface CollectionScreenProps {
  onReturnToTitle: () => void
  onCardsLoaded: (cards: CardInstance[]) => void
}

function CollectionScreen({ onReturnToTitle, onCardsLoaded }: CollectionScreenProps) {
  const service = useMemo(
    () => new GameService(new LocalGameRepository(window.localStorage)),
    [],
  )
  const [game] = useState<GameState>(() => service.getState())
  const selectedCardId = useGameStore((state) => state.selectedCardId)
  const collectionPage = useGameStore((state) => state.collectionPage)
  const selectCard = useGameStore((state) => state.selectCard)
  const setCollectionPage = useGameStore((state) => state.setCollectionPage)
  const visibleCards = useMemo(
    () => game.cards.slice(
      collectionPage * COLLECTION_PAGE_SIZE,
      (collectionPage + 1) * COLLECTION_PAGE_SIZE,
    ),
    [collectionPage, game.cards],
  )
  const selectedCard = visibleCards.find((card) => card.id === selectedCardId)
    ?? visibleCards[0]
  const selectedBase = selectedCard
    ? CARD_BASES.find((base) => base.id === selectedCard.baseId)
    : undefined
  const stats = selectedCard && selectedBase
    ? getModifiedCardStats(selectedBase, selectedCard)
    : undefined
  const pageCount = Math.ceil(game.cards.length / COLLECTION_PAGE_SIZE)

  useEffect(() => onCardsLoaded(game.cards), [game.cards, onCardsLoaded])

  useEffect(() => {
    if (visibleCards.length === 0) {
      selectCard(null)
    } else if (!visibleCards.some((card) => card.id === selectedCardId)) {
      selectCard(visibleCards[0].id)
    }
  }, [selectedCardId, selectCard, visibleCards])

  return (
    <main className="collection-screen">
      <header className="collection-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <span className="collection-header-label">THE CELESTIAL ARCHIVE</span>
        <button className="collection-back-button" onClick={onReturnToTitle}>Return to title</button>
      </header>

      <section className="collection-intro">
        <p className="section-kicker">CARD ARCHIVE <span>—</span> 3D COLLECTION</p>
        <h1>Artifacts of the archive</h1>
        <p>Hover to raise a card. Select one on the display to inspect its details.</p>
      </section>

      <aside className="collection-inspector" aria-live="polite">
        <p className="section-kicker">CARD INSPECTION</p>
        {selectedCard && selectedBase && stats ? (
          <>
            <p className="collection-rarity">{selectedCard.rarity} · {selectedBase.category} · {selectedBase.element}</p>
            <h2>{selectedCard.name}</h2>
            <p className="collection-card-description">{selectedBase.description}</p>
            <div className="collection-stat-list">
              <span><small>COST</small><strong>{stats.cost}</strong></span>
              {stats.damage > 0 && <span><small>DAMAGE</small><strong>{stats.damage}</strong></span>}
              {stats.block > 0 && <span><small>BLOCK</small><strong>{stats.block}</strong></span>}
            </div>
            <ul className="collection-affixes">
              {getCardBaseAffixes(selectedBase).map((affix, index) => (
                <li key={`base-${index}`}>{describeCardBaseAffix(affix, selectedBase, stats)}</li>
              ))}
              {selectedCard.affixes.map((affix) => (
                <li key={affix.definitionId}>
                  {affix.stat === 'utility' && affix.effect
                    ? describeUtilityAffix(affix)
                    : `${affix.name}: ${affix.value > 0 ? '+' : ''}${affix.value} ${affix.stat}`}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="collection-empty">No cards are available in the archive yet.</p>
        )}
      </aside>

      <nav className="collection-pagination" aria-label="Card collection pages">
        <button
          type="button"
          onClick={() => setCollectionPage(collectionPage - 1)}
          disabled={collectionPage === 0}
        >
          Previous
        </button>
        <span>
          {game.cards.length === 0 ? 0 : collectionPage + 1}
          {' / '}
          {pageCount}
        </span>
        <button
          type="button"
          onClick={() => setCollectionPage(collectionPage + 1)}
          disabled={collectionPage + 1 >= pageCount}
        >
          Next
        </button>
      </nav>

      <p className="collection-scene-caption" aria-hidden="true">MIDNIGHT TABLE · CHAMPAGNE GOLD · CELESTIAL SILVER</p>
    </main>
  )
}

export default CollectionScreen
