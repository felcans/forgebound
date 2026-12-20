import { useEffect, useMemo, useState } from 'react'
import { AFFIXES } from './game/affix'
import { CARD_BASES } from './game/cardbase'
import { CRAFTING_OPERATIONS } from './game/catalog'
import { GameService } from './application/GameService'
import { LocalGameRepository } from './infrastructure/LocalGameRepository'
import { getCraftingPreview, type CraftingOperationId } from './game/crafting'
import {
  describeAffixDefinition,
  describeCardBaseAffix,
  describeUtilityAffix,
  getModifiedCardStats,
} from './game/combat'
import { getCardBaseAffixes } from './game/cardbase'
import type { CardInstance, GameState } from './game/types'
import { useGameStore } from './stores/gameStore'

const operationDescriptions: Record<CraftingOperationId, string> = {
  transmute: 'Turn a normal card into a magic card with random modifiers.',
  augment: 'Add one modifier to a magic card with an open slot.',
  regal: 'Raise a magic card to rare and add a modifier.',
  exalt: 'Add a modifier to a rare card.',
  chaos: 'Replace every modifier on a rare card.',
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

type SearchSuggestion = {
  value: string
  kind: 'Card' | 'Prefix' | 'Suffix'
}

const affixNameById = new Map(AFFIXES.map((affix) => [affix.id, affix.name]))

function Forge({ onReturnToTitle }: { onReturnToTitle: () => void }) {
  const globalSelectedCardId = useGameStore((state) => state.selectedCardId)
  const selectGlobalCard = useGameStore((state) => state.selectCard)
  const setCardSnapshot = useGameStore((state) => state.setCardSnapshot)
  const service = useMemo(
    () => new GameService(new LocalGameRepository(window.localStorage)),
    [],
  )
  const [game, setGame] = useState<GameState>(() => service.getState())
  const [selectedBaseId, setSelectedBaseId] = useState(
    game.cards[0]?.baseId ?? CARD_BASES[0]?.id ?? '',
  )
  const [selectedOperation, setSelectedOperation] =
    useState<CraftingOperationId>('transmute')
  const [notice, setNotice] = useState('')
  const [previewCard, setPreviewCard] = useState<CardInstance | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1)

  const searchableItems = useMemo(() => {
    const items = new Map<string, SearchSuggestion>()
    for (const base of CARD_BASES) {
      items.set(`card:${base.name.toLowerCase()}`, { value: base.name, kind: 'Card' })
    }
    for (const affix of AFFIXES) {
      const kind = affix.type === 'prefix' ? 'Prefix' : 'Suffix'
      items.set(`${kind}:${affix.name.toLowerCase()}`, { value: affix.name, kind })
    }
    for (const card of game.cards) {
      items.set(`card:${card.name.toLowerCase()}`, { value: card.name, kind: 'Card' })
      for (const affix of card.affixes) {
        const kind = affix.type === 'prefix' ? 'Prefix' : 'Suffix'
        items.set(`${kind}:${affix.name.toLowerCase()}`, { value: affix.name, kind })
      }
    }
    return [...items.values()].sort((a, b) => a.value.localeCompare(b.value))
  }, [game.cards])
  const normalizedSearch = searchQuery.trim().toLowerCase()
  const cardBuckets = useMemo(() => {
    const rarityOrder = { unique: 0, rare: 1, magic: 2, normal: 3 }
    const cardsByBaseId = new Map<string, CardInstance[]>()
    for (const card of game.cards) {
      const cards = cardsByBaseId.get(card.baseId) ?? []
      cards.push(card)
      cardsByBaseId.set(card.baseId, cards)
    }

    return CARD_BASES
      .map((base) => {
        const cards = (cardsByBaseId.get(base.id) ?? []).sort((a, b) => (
          rarityOrder[a.rarity] - rarityOrder[b.rarity] || a.name.localeCompare(b.name)
        ))
        const baseMatches = !normalizedSearch || base.name.toLowerCase().includes(normalizedSearch)
        const visibleCards = baseMatches
          ? cards
          : cards.filter((card) => (
            card.name.toLowerCase().includes(normalizedSearch)
            || card.affixes.some((affix) => (
              affix.name.toLowerCase().includes(normalizedSearch)
              || affixNameById.get(affix.definitionId)?.toLowerCase().includes(normalizedSearch)
            ))
          ))
        return { base, cards, visibleCards }
      })
      .filter((bucket) => !normalizedSearch || bucket.base.name.toLowerCase().includes(normalizedSearch) || bucket.visibleCards.length > 0)
      .sort((a, b) => {
        const aOwned = a.cards.length > 0
        const bOwned = b.cards.length > 0
        if (aOwned !== bOwned) return aOwned ? -1 : 1
        if (aOwned && bOwned) {
          const rarityDifference = rarityOrder[a.cards[0].rarity] - rarityOrder[b.cards[0].rarity]
          if (rarityDifference !== 0) return rarityDifference
        }
        return a.base.name.localeCompare(b.base.name)
      })
  }, [game.cards, normalizedSearch])
  const filteredSuggestions = searchableItems
    .filter((item) => !normalizedSearch || item.value.toLowerCase().includes(normalizedSearch))
    .slice(0, 6)
  const showSuggestions = searchFocused && filteredSuggestions.length > 0
  const globalSelectedCard = game.cards.find((card) => card.id === globalSelectedCardId)
  const selectedCardId = globalSelectedCardId ?? ''
  const selectedBaseBucket = cardBuckets.find(
    (bucket) => bucket.base.id === (globalSelectedCard?.baseId ?? selectedBaseId),
  )
    ?? cardBuckets[0]
  const selectedBase = selectedBaseBucket?.base
  const selectedCard = selectedBaseBucket?.visibleCards.find((card) => card.id === selectedCardId)
    ?? selectedBaseBucket?.visibleCards[0]
  const preview = selectedCard
    ? getCraftingPreview(game, selectedCard.id, selectedOperation)
    : undefined

  useEffect(() => setCardSnapshot(game.cards), [game.cards, setCardSnapshot])

  useEffect(() => {
    const visibleSelection = selectedCard?.id ?? null
    if (visibleSelection !== globalSelectedCardId) selectGlobalCard(visibleSelection)
  }, [globalSelectedCardId, selectGlobalCard, selectedCard?.id])

  function chooseSuggestion(value: string) {
    setSearchQuery(value)
    setSearchFocused(false)
    setActiveSuggestionIndex(-1)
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
    selectGlobalCard(result.card.id)
    setSelectedBaseId(result.card.baseId)
    setSelectedOperation(result.card.rarity === 'normal'
      ? 'transmute'
      : result.card.rarity === 'magic'
        ? 'augment'
        : 'exalt')
    setPreviewCard(null)
    setSearchQuery('')
    setSearchFocused(false)
    setActiveSuggestionIndex(-1)
    setNotice(`${result.card.name} generated and added to your stash.`)
  }

  function resetCollection() {
    const nextState = service.reset()
    setGame(nextState)
    selectGlobalCard(nextState.cards[0]?.id ?? null)
    setSelectedBaseId(nextState.cards[0]?.baseId ?? CARD_BASES[0]?.id ?? '')
    setSelectedOperation('transmute')
    setPreviewCard(null)
    setSearchQuery('')
    setActiveSuggestionIndex(-1)
    setNotice('Your starter collection has been restored.')
  }

  return (
    <main className="forge-screen">
      <header className="forge-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <div className="header-location"><span className="location-dot" /> THE ASHEN FORGE</div>
        <button className="reset-button" onClick={resetCollection} title="Restore your starting cards and currencies">
          Restore starter collection
        </button>
      </header>

      <section className="forge-intro">
        <div className="forge-intro-copy">
          <p className="section-kicker">CRAFTING HALL <span>—</span> 01</p>
          <h1>The Forge</h1>
          <p>Choose a card, choose its fate.</p>
        </div>
        <button type="button" className="generate-card-button" onClick={addRandomCard}>
          <span aria-hidden="true">✧</span> Generate random card
        </button>
      </section>

      <div className="forge-workspace">
        <aside className="inventory-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">YOUR COLLECTION</p>
              <h2>Card stash <span>{game.cards.length.toString().padStart(2, '0')}</span></h2>
            </div>
            <span className="inventory-total">{CARD_BASES.length} CARD BASES</span>
          </div>
          <div className="inventory-search">
            <label htmlFor="stash-search">SEARCH YOUR STASH</label>
            <div className="inventory-search-control">
              <input
                id="stash-search"
                type="text"
                role="combobox"
                aria-haspopup="listbox"
                aria-autocomplete="list"
                aria-expanded={showSuggestions}
                aria-controls="stash-search-suggestions"
                aria-activedescendant={
                  activeSuggestionIndex >= 0
                    ? `stash-search-option-${activeSuggestionIndex}`
                    : undefined
                }
                aria-describedby="stash-search-help"
                placeholder="Card, prefix, or suffix..."
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value)
                  setActiveSuggestionIndex(-1)
                  setSearchFocused(true)
                }}
                onFocus={() => setSearchFocused(true)}
                autoComplete="off"
                onBlur={() => {
                  setSearchFocused(false)
                  setActiveSuggestionIndex(-1)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' && filteredSuggestions.length > 0) {
                    event.preventDefault()
                    setSearchFocused(true)
                    setActiveSuggestionIndex((index) => (
                      index >= filteredSuggestions.length - 1 ? 0 : index + 1
                    ))
                  } else if (event.key === 'ArrowUp' && filteredSuggestions.length > 0) {
                    event.preventDefault()
                    setSearchFocused(true)
                    setActiveSuggestionIndex((index) => (
                      index <= 0 ? filteredSuggestions.length - 1 : index - 1
                    ))
                  } else if (event.key === 'Enter' && showSuggestions) {
                    event.preventDefault()
                    const suggestion = filteredSuggestions[
                      activeSuggestionIndex >= 0 ? activeSuggestionIndex : 0
                    ]
                    if (suggestion) chooseSuggestion(suggestion.value)
                  } else if (event.key === 'Escape') {
                    setSearchFocused(false)
                    setActiveSuggestionIndex(-1)
                  }
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="inventory-search-clear"
                  aria-label="Clear stash search"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setSearchQuery('')
                    setActiveSuggestionIndex(-1)
                  }}
                >
                  ×
                </button>
              )}
              <ul
                className="inventory-search-suggestions"
                id="stash-search-suggestions"
                role="listbox"
                aria-label="Stash search suggestions"
                hidden={!showSuggestions}
              >
                {filteredSuggestions.map((suggestion, index) => (
                  <li key={`${suggestion.kind}:${suggestion.value}`} role="presentation">
                    <button
                      type="button"
                      tabIndex={-1}
                      id={`stash-search-option-${index}`}
                      role="option"
                      aria-selected={activeSuggestionIndex === index}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseSuggestion(suggestion.value)}
                    >
                      <span>{suggestion.value}</span>
                      <small>{suggestion.kind}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <small className="inventory-search-help" id="stash-search-help">
              Search by card name, prefix, or suffix.
            </small>
          </div>
          <div className="inventory-columns">
            <div className="inventory-base-list" role="list" aria-label="Card bases">
              {cardBuckets.map(({ base, cards }) => {
                const isSelected = selectedBaseBucket?.base.id === base.id
                return (
                  <div className="inventory-base-list-item" key={base.id} role="listitem">
                    <button
                      type="button"
                      className={`inventory-base-option ${cards.length === 0 ? 'is-empty' : ''} ${isSelected ? 'is-selected' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => {
                        const bucket = cardBuckets.find((candidate) => candidate.base.id === base.id)
                        setSelectedBaseId(base.id)
                        selectGlobalCard(bucket?.visibleCards[0]?.id ?? null)
                        setPreviewCard(null)
                      }}
                    >
                      <span className={`mini-card-art art-${base.element}`} aria-hidden="true">
                        <span>{base.element === 'ice' ? '❄' : base.element === 'lightning' ? 'ϟ' : base.element === 'beast' ? '♧' : '✦'}</span>
                      </span>
                      <span className="inventory-base-copy">
                        <strong>{base.name}</strong>
                        <small>{base.category} · {base.element}</small>
                      </span>
                      <span className="inventory-base-count">{cards.length}</span>
                    </button>
                  </div>
                )
              })}
              {cardBuckets.length === 0 && (
                <p className="inventory-empty" role="status">
                  No card bases match “{searchQuery}”.
                </p>
              )}
            </div>
            <section className="inventory-card-list" aria-label={`${selectedBase?.name ?? 'Card'} variants`}>
              <div className="inventory-card-list-heading">
                <strong>{selectedBase?.name ?? 'No matching base'}</strong>
                <small>
                  {selectedBaseBucket?.visibleCards.length ?? 0}
                  {' '}
                  {(selectedBaseBucket?.visibleCards.length ?? 0) === 1 ? 'CARD' : 'CARDS'}
                </small>
              </div>
              {selectedBaseBucket?.visibleCards.length ? (
                <div className="inventory-variants">
                  {selectedBaseBucket.visibleCards.map((card) => {
                    const isSelected = selectedCard?.id === card.id
                    const copyNumber = selectedBaseBucket.cards.findIndex((copy) => copy.id === card.id) + 1
                    return (
                      <button
                        type="button"
                        className={`inventory-variant ${isSelected ? 'is-selected' : ''}`}
                        key={card.id}
                        aria-pressed={isSelected}
                        onClick={() => {
                          selectGlobalCard(card.id)
                          setPreviewCard(null)
                        }}
                      >
                        <span className={`rarity-label rarity-${card.rarity}`}>{card.rarity}</span>
                        <strong>{card.name}</strong>
                        <small>COPY {copyNumber.toString().padStart(2, '0')} · ILVL {card.itemLevel.toString().padStart(2, '0')} · {card.affixes.length} MOD{card.affixes.length === 1 ? '' : 'S'}</small>
                        {card.affixes.length > 0 && (
                          <small className="inventory-variant-affixes">
                            {card.affixes.map((affix) => affix.name).join(' · ')}
                          </small>
                        )}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="inventory-empty inventory-variants-empty" role="status">
                  {selectedBaseBucket?.cards.length
                    ? 'No cards in this base match your search.'
                    : selectedBaseBucket
                      ? 'No cards owned for this base yet.'
                      : 'Choose a base to view its cards.'}
                </p>
              )}
            </section>
          </div>
          <div className="inventory-foot"><span>COLLECTION PERSISTS LOCALLY</span><span>↗</span></div>
        </aside>

        <section className="crafting-panel" aria-label="Crafting station">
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

function CardDisplay({ card, base }: { card: CardInstance; base: (typeof CARD_BASES)[number] }) {
  const baseAffixes = getCardBaseAffixes(base)
  const orderedAffixes = [
    ...card.affixes.filter((affix) => affix.type === 'prefix'),
    ...card.affixes.filter((affix) => affix.type === 'suffix'),
  ]
  const stats = getModifiedCardStats(base, card)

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
        <ul className="card-affix-list">
          {baseAffixes.map((affix, index) => (
            <li className="base-affix" key={`base-affix-${index}`}>
              {describeCardBaseAffix(affix, base, stats)}
            </li>
          ))}
          {orderedAffixes.length > 0 ? orderedAffixes.map((affix, index) => (
            <li className={affix.type} key={`${affix.definitionId}-${index}`}>
              <span>{affix.type === 'prefix' ? '✦' : '◇'}</span> {affix.name}{' '}
              <strong>
                {affix.stat === 'utility'
                  ? describeUtilityAffix(affix)
                  : `(${affix.value > 0 ? '+' : ''}${affix.value} ${affix.stat})`}
              </strong>
            </li>
          )) : (
            <li className="empty-affix-placeholder">NO AFFIXES · INCOMPLETE</li>
          )}
        </ul>
        <div className="card-stats">
          <span>{base.category === 'Defense' ? 'BLOCK' : 'DAMAGE'} <b>{base.category === 'Defense' ? stats.block : stats.damage}</b></span>
          <span>ENERGY <b>{stats.cost}</b></span>
        </div>
      </div>
      <div className="card-bottom-mark">F · B</div>
    </article>
  )
}

export default Forge
