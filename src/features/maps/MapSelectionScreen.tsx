import { useMemo, useState } from 'react'
import { GameService } from '../../application/GameService'
import { LocalGameRepository } from '../../infrastructure/LocalGameRepository'
import { MAPS } from '../../game/maps'
import type { CardInstance, GameState, MapDefinition } from '../../game/types'
import './MapSelectionScreen.css'

interface MapSelectionScreenProps {
  onReturnToTitle: () => void
  onStartMap: (map: MapDefinition, deck: CardInstance[]) => void
}

function MapSelectionScreen({ onReturnToTitle, onStartMap }: MapSelectionScreenProps) {
  const service = useMemo(
    () => new GameService(new LocalGameRepository(window.localStorage)),
    [],
  )
  const [game] = useState<GameState>(() => service.getState())

  return (
    <main className="map-screen">
      <header className="map-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <span className="map-header-label">FIELD ATLAS</span>
        <button className="map-back-button" onClick={onReturnToTitle}>Return to title</button>
      </header>

      <section className="map-intro">
        <p className="section-kicker">FIELD ATLAS <span>—</span> 01</p>
        <h1>Choose a map</h1>
        <p>Take your collection into the wilds. Every encounter begins with a fresh shuffle.</p>
      </section>

      <section className="map-list" aria-label="Available maps">
        {MAPS.map((map) => (
          <article className="map-card" key={map.id}>
            <div className="map-card-meta">
              <span>MAP LEVEL {String(map.level).padStart(2, '0')}</span>
              <span>{map.encounters.length} ENCOUNTERS</span>
            </div>
            <h2>{map.name}</h2>
            <p className="map-description">{map.description}</p>
            <p className="map-environment"><span aria-hidden="true">✦</span> {map.environment}</p>

            <ol className="map-route" aria-label={`${map.name} encounter path`}>
              {map.encounters.map((encounter, index) => (
                <li className="map-route-node" key={encounter.id}>
                  <span className={`route-marker route-marker-${encounter.type}`} aria-hidden="true">
                    {encounter.type === 'boss' ? '✦' : String(index + 1).padStart(2, '0')}
                  </span>
                  <span>
                    <span className="route-node-type">{encounter.type}</span>
                    <span className="route-node-name">{encounter.name}</span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="map-card-footer">
              <p>
                <span className="footer-label">COMBAT DECK</span>
                <span>{game.cards.length} cards from your collection</span>
              </p>
              <button
                type="button"
                className="map-start-button"
                onClick={() => onStartMap(map, game.cards)}
                disabled={game.cards.length === 0}
              >
                Enter map <span aria-hidden="true">↗</span>
              </button>
            </div>
            {game.cards.length === 0 && <p className="map-empty-message">Add at least one card to your collection before entering.</p>}
          </article>
        ))}
      </section>
    </main>
  )
}

export default MapSelectionScreen
