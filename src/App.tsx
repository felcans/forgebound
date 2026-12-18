import { useMemo, useState } from 'react'
import { CARD_BASES, CRAFTING_OPERATIONS } from './game/catalog'
import { GameService } from './application/GameService'
import { LocalGameRepository } from './infrastructure/LocalGameRepository'
import { getCraftingPreview, type CraftingOperationId } from './game/crafting'
import type { CardInstance, GameState } from './game/types'
import './App.css'

const operationDescriptions: Record<CraftingOperationId, string> = {
  transmute: 'Turn a normal card into a magic card with random modifiers.',
  augment: 'Add one modifier to a magic card with an open slot.',
  regal: 'Raise a magic card to rare and add a modifier.',
  exalt: 'Add a modifier to a rare card.',
  chaos: 'Replace every modifier on a rare card.',
  divine: 'Reroll the numerical values of a rare card’s modifiers.',
  annul: 'Remove one random modifier from a magic or rare card.',
}

const operationNames: Record<CraftingOperationId, string> = {
  transmute: 'Transmute',
  augment: 'Augment',
  regal: 'Regal',
  exalt: 'Exalt',
  chaos: 'Chaos',
  divine: 'Divine',
  annul: 'Annul',
}

function App() {
  const service = useMemo(
    () => new GameService(new LocalGameRepository(window.localStorage)),
    [],
  )
  const [game, setGame] = useState<GameState>(() => service.getState())
  const [screen, setScreen] = useState<'title' | 'forge'>('title')
  const [selectedCardId, setSelectedCardId] = useState(game.cards[0]?.id ?? '')
  const [selectedOperation, setSelectedOperation] =
    useState<CraftingOperationId>('transmute')
  const [notice, setNotice] = useState('')
  const [previewCard, setPreviewCard] = useState<CardInstance | null>(null)

  const selectedCard = game.cards.find((card) => card.id === selectedCardId)
  const selectedBase = selectedCard
    ? CARD_BASES.find((base) => base.id === selectedCard.baseId)
    : undefined
  const preview = selectedCard
    ? getCraftingPreview(game, selectedCard.id, selectedOperation)
    : undefined
  const sortedCards = [...game.cards].sort((a, b) => {
    const rarityOrder = { unique: 0, rare: 1, magic: 2, normal: 3 }
    return rarityOrder[a.rarity] - rarityOrder[b.rarity] || a.name.localeCompare(b.name)
  })

  function performCraft() {
    if (!selectedCard) return
    const result = service.craft(selectedCard.id, selectedOperation)
    if (!result.ok) {
      setNotice(result.error.message)
      setPreviewCard(null)
      return
    }

    setGame(result.state)
    setPreviewCard(null)
    setNotice(`${result.card.name} — ${operationNames[selectedOperation]} complete.`)
  }

  function showPreview() {
    if (!selectedCard) return
    const result = service.preview(selectedCard.id, selectedOperation)
    if (!result.ok) {
      setNotice(result.error.message)
      setPreviewCard(null)
      return
    }
    setPreviewCard(result.card)
    setNotice('Sample outcome only. The final roll is generated when you craft.')
  }

  function resetCollection() {
    const nextState = service.reset()
    setGame(nextState)
    setSelectedCardId(nextState.cards[0]?.id ?? '')
    setSelectedOperation('transmute')
    setPreviewCard(null)
    setNotice('Your starter collection has been restored.')
  }

  if (screen === 'title') {
    return (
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
          <button className="enter-button" onClick={() => setScreen('forge')}>
            <span>Enter the forge</span>
            <span className="button-arrow" aria-hidden="true">↗</span>
          </button>
          <p className="title-note">YOUR WORKSHOP AWAITS</p>
        </section>
        <div className="title-footer">
          <span>ONE CRAFTSMAN · ONE COLLECTION</span>
          <span>V. 0.1.0</span>
        </div>
      </main>
    )
  }

  return (
    <main className="forge-screen">
      <header className="forge-header">
        <button className="wordmark" onClick={() => setScreen('title')} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <div className="header-location"><span className="location-dot" /> THE ASHEN FORGE</div>
        <button className="reset-button" onClick={resetCollection} title="Restore your starting cards and currencies">
          Restore starter collection
        </button>
      </header>

      <section className="forge-intro">
        <p className="section-kicker">CRAFTING HALL <span>—</span> 01</p>
        <h1>The Forge</h1>
        <p>Every legend begins as raw steel. Choose a card, choose its fate.</p>
      </section>

      <section className="currency-rack" aria-label="Crafting currency">
        {Object.entries(game.currencies).map(([id, amount], index) => (
          <div className="currency-chip" key={id} title={`${id} crafting currency`}>
            <span className={`currency-glyph currency-glyph-${index + 1}`} aria-hidden="true">{['◇', '✣', '◆', '✥', '⬡', '◈', '✦'][index]}</span>
            <span className="currency-name">
              {CRAFTING_OPERATIONS.find((operation) => operation.currencyId === id)?.currencyName ?? id}
            </span>
            <strong>{amount}</strong>
          </div>
        ))}
      </section>

      <div className="forge-workspace">
        <aside className="inventory-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">YOUR COLLECTION</p>
              <h2>Card stash <span>{game.cards.length.toString().padStart(2, '0')}</span></h2>
            </div>
            <span className="inventory-total">ITEM LEVEL 01—03</span>
          </div>
          <div className="inventory-list" role="listbox" aria-label="Choose a card to craft">
            {sortedCards.map((card, index) => {
              const base = CARD_BASES.find((item) => item.id === card.baseId)
              const isSelected = selectedCardId === card.id
              return (
                <button
                  type="button"
                  className={`inventory-card ${isSelected ? 'is-selected' : ''}`}
                  key={card.id}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedCardId(card.id)
                    setPreviewCard(null)
                  }}
                >
                  <span className={`mini-card-art art-${base?.element ?? 'ember'}`} aria-hidden="true">
                    <span>{base?.element === 'ice' ? '❄' : base?.element === 'lightning' ? 'ϟ' : base?.element === 'beast' ? '♧' : '✦'}</span>
                    <small>{(index + 1).toString().padStart(2, '0')}</small>
                  </span>
                  <span className="inventory-card-copy">
                    <span className={`rarity-label rarity-${card.rarity}`}>{card.rarity}</span>
                    <strong>{card.name}</strong>
                    <small>{base?.category} · {base?.element}</small>
                  </span>
                  <span className="inventory-card-arrow" aria-hidden="true">›</span>
                </button>
              )
            })}
          </div>
          <div className="inventory-foot"><span>COLLECTION PERSISTS LOCALLY</span><span>↗</span></div>
        </aside>

        <section className="crafting-panel" aria-label="Crafting station">
          <div className="panel-heading workbench-heading">
            <div>
              <p className="section-kicker">WORKBENCH</p>
              <h2>Choose an operation</h2>
            </div>
            <span className="station-number">STATION <b>01</b></span>
          </div>

          <div className="operation-grid">
            {CRAFTING_OPERATIONS.map((operation, index) => {
              const isSelected = selectedOperation === operation.id
              return (
                <button
                  type="button"
                  className={`operation-tile ${isSelected ? 'is-active' : ''}`}
                  key={operation.id}
                  onClick={() => {
                    setSelectedOperation(operation.id)
                    setPreviewCard(null)
                    setNotice('')
                  }}
                  aria-pressed={isSelected}
                >
                  <span className={`operation-icon op-icon-${index + 1}`} aria-hidden="true">{operation.symbol}</span>
                  <span className="operation-name">{operation.name}</span>
                  <span className="operation-cost"><i>{operation.symbol}</i> {game.currencies[operation.currencyId]}</span>
                </button>
              )
            })}
          </div>

          <div className="craft-detail">
            <div className="craft-description">
              <span className="detail-emblem" aria-hidden="true">{CRAFTING_OPERATIONS.find((operation) => operation.id === selectedOperation)?.symbol}</span>
              <div>
                <p className="section-kicker">SELECTED OPERATION</p>
                <h3>{operationNames[selectedOperation]}</h3>
                <p>{operationDescriptions[selectedOperation]}</p>
              </div>
            </div>
            <div className="craft-validation">
              <span className={`validation-light ${preview?.allowed ? 'is-ready' : ''}`} />
              <span>{preview?.reason ?? 'Choose a card to inspect the operation.'}</span>
            </div>
            <div className="modifier-preview">
              <div className="modifier-preview-heading">
                <span>APPLICABLE MODIFIERS</span>
                <span>{preview?.eligibleAffixes.length ?? 0} AVAILABLE</span>
              </div>
              <div className="affix-pills">
                {preview?.eligibleAffixes.length ? preview.eligibleAffixes.slice(0, 4).map((affix) => (
                  <span className={`affix-pill ${affix.type}`} key={affix.id}>
                    <i>{affix.type === 'prefix' ? 'P' : 'S'}</i>{affix.name}
                  </span>
                )) : <span className="empty-affixes">No eligible modifiers for this operation.</span>}
              </div>
            </div>
            <div className="craft-actions">
              <button className="preview-button" disabled={!preview?.allowed} onClick={showPreview}>
                Preview sample <span aria-hidden="true">⌕</span>
              </button>
              <button className="craft-button" disabled={!preview?.allowed} onClick={performCraft}>
                <span>Use {CRAFTING_OPERATIONS.find((operation) => operation.id === selectedOperation)?.currencyName}</span>
                <span aria-hidden="true">↗</span>
              </button>
            </div>
            {notice && <p className="craft-notice" role="status">{notice}</p>}
          </div>
        </section>

        <aside className="card-preview-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">INSPECTION</p>
              <h2>Card preview</h2>
            </div>
            <span className="preview-dot" />
          </div>
          {selectedCard && selectedBase ? (
            <CardDisplay
              card={previewCard ?? selectedCard}
              base={selectedBase}
            />
          ) : (
            <div className="no-card">Select a card from your stash to begin.</div>
          )}
          <div className="preview-caption">
            <span>{previewCard ? 'SAMPLE RESULT · NOT COMMITTED' : 'CURRENT CARD · ITEM LEVEL 01'}</span>
            <span>✦</span>
          </div>
          <div className="forge-hint">
            <span className="hint-icon">i</span>
            <p>Crafting results are stored on this device. Your collection is yours to shape.</p>
          </div>
        </aside>
      </div>
      <footer className="forge-footer">
        <span>THE ASHEN FORGE <i>·</i> CRAFTING HALL</span>
        <span>ALL WORK IS FINAL ONCE THE HAMMER FALLS</span>
      </footer>
    </main>
  )
}

function CardDisplay({ card, base }: { card: CardInstance; base: (typeof CARD_BASES)[number] }) {
  const stats = {
    damage: base.damage + card.affixes.reduce((sum, affix) => sum + (affix.stat === 'damage' ? affix.value : 0), 0),
    block: base.block + card.affixes.reduce((sum, affix) => sum + (affix.stat === 'block' ? affix.value : 0), 0),
    cost: Math.max(0, base.cost + card.affixes.reduce((sum, affix) => sum + (affix.stat === 'cost' ? affix.value : 0), 0)),
  }

  return (
    <article className={`large-card rarity-border-${card.rarity}`}>
      <div className={`card-art art-${base.element}`}>
        <span className="art-grain" />
        <span className="card-element-mark">{base.element === 'ice' ? '❄' : base.element === 'lightning' ? 'ϟ' : base.element === 'beast' ? '♧' : '✦'}</span>
        <span className="card-level">ILVL {card.itemLevel.toString().padStart(2, '0')}</span>
        <span className="card-cost">{stats.cost}</span>
        <span className="art-horizon" />
      </div>
      <div className="large-card-body">
        <div className="large-card-heading">
          <span className={`rarity-label rarity-${card.rarity}`}>{card.rarity} · {base.category}</span>
          <span className="element-label">{base.element}</span>
        </div>
        <h3>{card.name}</h3>
        <p className="large-card-base">{base.name}</p>
        <p className="card-description">{base.description}</p>
        {card.affixes.length > 0 ? (
          <ul className="card-affix-list">
            {card.affixes.map((affix, index) => (
              <li key={`${affix.definitionId}-${index}`}>
                <span>{affix.type === 'prefix' ? '✦' : '◇'}</span> {affix.name} <strong>({affix.value > 0 ? '+' : ''}{affix.value} {affix.stat})</strong>
              </li>
            ))}
          </ul>
        ) : (
          <div className="unmodified-card">UNMODIFIED BASE</div>
        )}
        <div className="card-stats">
          <span>{base.category === 'Defense' ? 'BLOCK' : 'DAMAGE'} <b>{base.category === 'Defense' ? stats.block : stats.damage}</b></span>
          <span>ENERGY <b>{stats.cost}</b></span>
        </div>
      </div>
      <div className="card-bottom-mark">F · B</div>
    </article>
  )
}

export default App
