import { useMemo, useState } from 'react'
import { DeckService } from '../../application/DeckService'
import { validateDeck } from '../../game/decks'
import { LocalDeckRepository } from '../../infrastructure/LocalDeckRepository'
import { LocalGameRepository } from '../../infrastructure/LocalGameRepository'
import { MAPS } from '../../game/maps'
import type { CardInstance, MapDefinition } from '../../game/types'
import './MapSelectionScreen.css'

interface MapSelectionScreenProps {
  onReturnToTitle: () => void
  onManageDecks: () => void
  onStartMap: (map: MapDefinition, deck: CardInstance[]) => void
}

function MapSelectionScreen({ onReturnToTitle, onManageDecks, onStartMap }: MapSelectionScreenProps) {
  const service = useMemo(() => new DeckService(
    new LocalDeckRepository(window.localStorage),
    new LocalGameRepository(window.localStorage),
  ), [])
  const [deckState] = useState(() => service.getState())
  const [selectedDeckId, setSelectedDeckId] = useState(() => (
    deckState.decks.find((deck) => validateDeck(deck, deckState.inventory).isValid)?.id
    ?? deckState.decks[0]?.id
    ?? ''
  ))
  const selectedDeck = deckState.decks.find((deck) => deck.id === selectedDeckId) ?? null
  const validation = selectedDeck ? validateDeck(selectedDeck, deckState.inventory) : null
  const inventoryById = new Map(deckState.inventory.map((card) => [card.id, card]))
  const selectedCards = selectedDeck
    ? selectedDeck.cardIds
      .map((cardId) => cardId ? inventoryById.get(cardId) : undefined)
      .filter((card): card is CardInstance => card !== undefined)
    : []

  return (
    <main className="map-screen">
      <header className="map-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <span className="map-header-label">FIELD ATLAS</span>
        <div className="map-header-actions">
          <button className="map-back-button" onClick={onManageDecks}>Manage decks</button>
          <button className="map-back-button" onClick={onReturnToTitle}>Return to title</button>
        </div>
      </header>

      <section className="map-intro">
        <p className="section-kicker">FIELD ATLAS <span>—</span> 01</p>
        <h1>Choose a map</h1>
        <p>Take a copy of your deck into the wilds. Changes and rewards last only for this run.</p>
      </section>

      <section className="map-deck-selection" aria-label="Combat deck">
        <label htmlFor="map-deck-select">Choose a combat deck</label>
        <select
          id="map-deck-select"
          value={selectedDeckId}
          onChange={(event) => setSelectedDeckId(event.target.value)}
        >
          {deckState.decks.length === 0 && <option value="">No decks available</option>}
          {deckState.decks.map((deck) => {
            const deckIsValid = validateDeck(deck, deckState.inventory).isValid
            return (
              <option value={deck.id} key={deck.id}>
                {deck.name}{deckIsValid ? '' : ' · Needs attention'}
              </option>
            )
          })}
        </select>
        <p>
          {validation?.isValid
            ? `${selectedCards.length} cards · ${validation.offensiveCount} offensive · ${validation.defensiveCount} defensive`
            : 'A complete deck needs 5 Offensive cards and 5 Defensive cards.'}
        </p>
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
                    <span className="route-node-composition">
                      {encounter.enemies.length} {encounter.enemies.length === 1 ? 'enemy' : 'enemies'}
                      {' · '}{encounter.enemies.filter((enemy) => enemy.size === 'large').length} large
                      {' · '}{encounter.enemies.filter((enemy) => enemy.size === 'small').length} small
                    </span>
                  </span>
                </li>
              ))}
            </ol>

            <div className="map-card-footer">
              <p>
                <span className="footer-label">COMBAT DECK</span>
                <span>{selectedDeck?.name ?? 'No deck selected'}</span>
              </p>
              <button
                type="button"
                className="map-start-button"
                onClick={() => onStartMap(map, selectedCards)}
                disabled={!validation?.isValid}
              >
                Enter map <span aria-hidden="true">↗</span>
              </button>
            </div>
            {!validation?.isValid && (
              <p className="map-empty-message">
                This deck is incomplete or has invalid slots. <button type="button" onClick={onManageDecks}>Open Deck Manager</button>
              </p>
            )}
          </article>
        ))}
      </section>
    </main>
  )
}

export default MapSelectionScreen
