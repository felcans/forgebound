import { useEffect, useMemo, useRef, useState } from 'react'
import { CARD_BASES } from '../../game/cardbase'
import { CRAFTING_OPERATIONS } from '../../game/catalog'
import { DeckService } from '../../application/DeckService'
import { GameService } from '../../application/GameService'
import { LocalDeckRepository } from '../../infrastructure/LocalDeckRepository'
import { LocalGameRepository } from '../../infrastructure/LocalGameRepository'
import { getCraftingPreview, type CraftingOperationId } from '../../game/crafting'
import { describeAffixDefinition } from '../../game/combat'
import type { CardInstance, GameState } from '../../game/types'
import { CardDisplay } from '../cards/CardDisplay'
import CardInventory from '../cards/CardInventory'
import { useGameStore } from '../../stores/gameStore'

const operationDescriptions: Record<CraftingOperationId, string> = {
  transmute: 'Turn a normal card into a magic card with one random modifier.',
  augment: 'Add one modifier to a magic card, making it rare.',
  regal: 'Raise a magic card to rare and add a modifier.',
  exalt: 'Add a modifier to a rare card, up to three total.',
  chaos: 'Replace every modifier on a rare card with up to three modifiers.',
  divine: 'Reroll the numerical values of a rare card’s modifiers.',
  annul: 'Remove one random modifier from a magic or rare card.',
  sterling: 'Replace one random prefix with a different eligible prefix.',
  revelation: 'Replace one random suffix with a different eligible suffix.',
}

const operationNames: Record<CraftingOperationId, string> = {
  transmute: 'Transmute',
  augment: 'Augment',
  regal: 'Regal',
  exalt: 'Exalt',
  chaos: 'Chaos',
  divine: 'Divine',
  annul: 'Annul',
  sterling: 'Sterling',
  revelation: 'Revelation',
}

function Forge({ onReturnToTitle }: { onReturnToTitle: () => void }) {
  const globalSelectedCardId = useGameStore((state) => state.selectedCardId)
  const selectGlobalCard = useGameStore((state) => state.selectCard)
  const setCardSnapshot = useGameStore((state) => state.setCardSnapshot)
  const setInventoryQuery = useGameStore((state) => state.setInventoryQuery)
  const inventoryQuery = useGameStore((state) => state.inventoryQuery)
  const repository = useMemo(() => new LocalGameRepository(window.localStorage), [])
  const service = useMemo(() => new GameService(repository), [repository])
  const deckService = useMemo(() => new DeckService(
    new LocalDeckRepository(window.localStorage),
    repository,
  ), [repository])
  const [game, setGame] = useState<GameState>(() => service.getState())
  const [selectedOperation, setSelectedOperation] =
    useState<CraftingOperationId>('transmute')
  const [notice, setNotice] = useState('')
  const [previewCard, setPreviewCard] = useState<CardInstance | null>(null)
  const utilitiesMenu = useRef<HTMLDetailsElement>(null)
  const selectedCard = globalSelectedCardId
    ? game.cards.find((card) => card.id === globalSelectedCardId)
    : undefined
  const selectedBase = selectedCard
    ? CARD_BASES.find((base) => base.id === selectedCard.baseId)
    : undefined
  const preview = selectedCard
    ? getCraftingPreview(game, selectedCard.id, selectedOperation)
    : undefined

  useEffect(() => setCardSnapshot(game.cards), [game.cards, setCardSnapshot])

  function closeUtilitiesMenu() {
    if (!utilitiesMenu.current) return
    utilitiesMenu.current.open = false
    utilitiesMenu.current.querySelector('summary')?.focus()
  }

  function performCraft() {
    if (!selectedCard) return
    const result = service.craft(selectedCard.id, selectedOperation)
    if (!result.ok) {
      setNotice(result.error.message)
      setPreviewCard(null)
      return
    }

    setGame(result.state)
    setCardSnapshot(result.state.cards)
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

  function addRandomCard() {
    const result = service.generateRandomCard()
    setGame(result.state)
    setCardSnapshot(result.state.cards)
    selectGlobalCard(result.card.id)
    setSelectedOperation(result.card.rarity === 'normal'
      ? 'transmute'
      : result.card.rarity === 'magic'
        ? 'augment'
        : 'exalt')
    setPreviewCard(null)
    setInventoryQuery('')
    setNotice(`${result.card.name} generated and added to your stash.`)
    closeUtilitiesMenu()
  }

  function addBaseCard(baseId: string) {
    const result = service.addBaseCard(baseId)
    setGame(result.state)
    setCardSnapshot(result.state.cards)
    selectGlobalCard(result.card.id)
    setSelectedOperation('transmute')
    setPreviewCard(null)
    if (!result.card.name.toLowerCase().includes(inventoryQuery.trim().toLowerCase())) {
      setInventoryQuery('')
    }
    setNotice(`${result.card.name} added to your stash.`)
  }

  function resetCollection() {
    const nextState = service.reset()
    setGame(nextState)
    setCardSnapshot(nextState.cards)
    selectGlobalCard(nextState.cards[0]?.id ?? null)
    setSelectedOperation('transmute')
    setPreviewCard(null)
    setInventoryQuery('')
    try {
      deckService.resetStarterDeck(nextState.cards)
      setNotice('Your starter collection and premade deck have been restored.')
    } catch (error) {
      setNotice(error instanceof Error
        ? `Starter collection restored, but the premade deck could not be refreshed: ${error.message}`
        : 'Starter collection restored, but the premade deck could not be refreshed.')
    }
    closeUtilitiesMenu()
  }

  function resetCraftingMaterials() {
    setGame(service.resetCraftingMaterials())
    setNotice('All crafting materials have been reset to 100.')
    closeUtilitiesMenu()
  }

  return (
    <main className="forge-screen">
      <header className="forge-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <div className="header-location"><span className="location-dot" /> THE ASHEN FORGE</div>
      </header>

      <section className="forge-intro">
        <div className="forge-intro-copy">
          <p className="section-kicker">CRAFTING HALL <span>—</span> 01</p>
          <h1>The Forge</h1>
          <p>Choose a card, choose its fate.</p>
        </div>
        {import.meta.env.DEV && (
          <details className="forge-utilities" ref={utilitiesMenu}>
            <summary className="forge-utilities-toggle">
              <span aria-hidden="true">✧</span> Dev utilities
            </summary>
            <div className="forge-utilities-options">
              <button type="button" onClick={addRandomCard}>Generate random card</button>
              <button type="button" onClick={resetCollection} title="Restore your starting cards and currencies">
                Restore starter collection
              </button>
              <button type="button" onClick={resetCraftingMaterials}>Reset crafting material</button>
            </div>
          </details>
        )}
      </section>

      <div className="forge-workspace">
        <CardInventory
          onSelectionChange={() => setPreviewCard(null)}
          onAddBaseCard={import.meta.env.DEV ? addBaseCard : undefined}
        />

        <section className="crafting-panel" aria-label="Crafting station">
          <div className="craft-description">
            <span className="detail-emblem" aria-hidden="true">{CRAFTING_OPERATIONS.find((operation) => operation.id === selectedOperation)?.symbol}</span>
            <div>
              <p className="section-kicker">SELECTED OPERATION</p>
              <h3>{operationNames[selectedOperation]}</h3>
              <p>{operationDescriptions[selectedOperation]}</p>
              <p>Every craft also rerolls the card's base damage, block, and utility values.</p>
            </div>
          </div>
          <div className="craft-validation">
            <span className={`validation-light ${preview?.allowed ? 'is-ready' : ''}`} />
            <span>{preview?.reason ?? 'Choose a card to inspect the operation.'}</span>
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
            <div className="modifier-preview">
              <div className="modifier-preview-heading">
                <span>APPLICABLE MODIFIERS</span>
                <span>{preview?.eligibleAffixes.length ?? 0} AVAILABLE</span>
              </div>
              <div className="affix-pills">
                {preview?.eligibleAffixes.length ? preview.eligibleAffixes.map((affix) => (
                  <span
                    className={`affix-pill ${affix.type}`}
                    key={affix.id}
                    tabIndex={0}
                    aria-describedby={`affix-description-${affix.id}`}
                  >
                    <i aria-hidden="true">{affix.type === 'prefix' ? 'P' : 'S'}</i>{affix.name}
                    <span
                      className="affix-tooltip"
                      id={`affix-description-${affix.id}`}
                      role="tooltip"
                    >
                      {describeAffixDefinition(affix)}
                    </span>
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

export default Forge
