import { useMemo, useState, type FormEvent } from 'react'
import { DeckService, type DeckManagerState } from '../../application/DeckService'
import { CARD_BASES } from '../../game/cardbase'
import {
  DECK_SIZE,
  OFFENSIVE_SLOT_COUNT,
  getCardDeckRole,
  validateDeck,
  type DeckSlotRole,
} from '../../game/decks'
import type { DeckDefinition } from '../../game/types'
import { LocalDeckRepository } from '../../infrastructure/LocalDeckRepository'
import { LocalGameRepository } from '../../infrastructure/LocalGameRepository'
import { CardDisplay } from '../cards/CardDisplay'
import './DeckManagerScreen.css'

const slotGroups: { role: DeckSlotRole; title: string; detail: string; range: [number, number] }[] = [
  { role: 'offensive', title: 'Offensive slots', detail: 'Attack or Spell', range: [0, OFFENSIVE_SLOT_COUNT] },
  { role: 'defensive', title: 'Defensive slots', detail: 'Defense or Utility', range: [OFFENSIVE_SLOT_COUNT, DECK_SIZE] },
]

interface DeckManagerScreenProps {
  onReturnToTitle: () => void
  onOpenForge: () => void
}

function DeckManagerScreen({ onReturnToTitle, onOpenForge }: DeckManagerScreenProps) {
  const service = useMemo(() => new DeckService(
    new LocalDeckRepository(window.localStorage),
    new LocalGameRepository(window.localStorage),
  ), [])
  const [manager, setManager] = useState<DeckManagerState>(() => service.getState())
  const [openedDeckId, setOpenedDeckId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [newDeckName, setNewDeckName] = useState('')
  const [renameValue, setRenameValue] = useState('')
  const [isRenaming, setIsRenaming] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const basesById = useMemo(() => new Map(CARD_BASES.map((base) => [base.id, base])), [])
  const cardsById = useMemo(
    () => new Map(manager.inventory.map((card) => [card.id, card])),
    [manager.inventory],
  )
  const openedDeck = manager.decks.find((deck) => deck.id === openedDeckId) ?? null
  const openedValidation = openedDeck ? validateDeck(openedDeck, manager.inventory) : null
  const visibleDecks = manager.decks
    .filter((deck) => deck.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  function runAction(action: () => void, successMessage: string) {
    try {
      action()
      setManager(service.getState())
      setError('')
      setNotice(successMessage)
      return true
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to save deck changes.')
      setNotice('')
      return false
    }
  }

  function createDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newDeckName.trim() || `Deck ${manager.decks.length + 1}`
    try {
      const created = service.createDeck(name)
      setManager(service.getState())
      setOpenedDeckId(created.id)
      setNewDeckName('')
      setError('')
      setNotice(`${created.name} created.`)
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to create the deck.')
      setNotice('')
    }
  }

  function renameDeck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!openedDeck) return
    if (runAction(() => service.renameDeck(openedDeck.id, renameValue), 'Deck name updated.')) {
      setIsRenaming(false)
    }
  }

  function updateSlot(deck: DeckDefinition, slotIndex: number, cardId: string | null) {
    runAction(() => service.setCard(deck.id, slotIndex, cardId), 'Deck saved.')
  }

  function beginRename(deck: DeckDefinition) {
    setRenameValue(deck.name)
    setIsRenaming(true)
    setDeleteConfirmation(false)
    setNotice('')
    setError('')
  }

  function deleteOpenedDeck() {
    if (!openedDeck) return
    if (runAction(() => service.deleteDeck(openedDeck.id), `${openedDeck.name} deleted.`)) {
      setOpenedDeckId(null)
      setDeleteConfirmation(false)
      setIsRenaming(false)
    }
  }

  return (
    <main className="deck-manager-screen">
      <header className="deck-manager-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <span className="deck-manager-header-label">THE DECK ARCHIVE</span>
        <button className="deck-manager-back-button" onClick={onReturnToTitle}>Return to title</button>
      </header>

      <section className="deck-manager-content">
        {openedDeck ? (
          <>
            <div className="deck-editor-toolbar">
              <button type="button" className="deck-breadcrumb" onClick={() => {
                setOpenedDeckId(null)
                setError('')
                setNotice('')
              }}>
                <span aria-hidden="true">←</span> All decks
              </button>
              <div className="deck-editor-actions">
                {!isRenaming && (
                  <button type="button" className="deck-secondary-button" onClick={() => beginRename(openedDeck)}>
                    Rename
                  </button>
                )}
                {!deleteConfirmation ? (
                  <button
                    type="button"
                    className="deck-danger-button"
                    onClick={() => {
                      setDeleteConfirmation(true)
                      setIsRenaming(false)
                      setError('')
                      setNotice('')
                    }}
                  >
                    Delete deck
                  </button>
                ) : (
                  <div className="deck-delete-confirmation" role="group" aria-label="Confirm deck deletion">
                    <span>Delete this deck?</span>
                    <button type="button" onClick={deleteOpenedDeck}>Delete</button>
                    <button type="button" onClick={() => setDeleteConfirmation(false)}>Cancel</button>
                  </div>
                )}
              </div>
            </div>

            {isRenaming ? (
              <form className="deck-rename-form" onSubmit={renameDeck}>
                <label htmlFor="deck-rename">Deck name</label>
                <input
                  id="deck-rename"
                  value={renameValue}
                  onChange={(event) => setRenameValue(event.target.value)}
                  maxLength={48}
                  autoFocus
                />
                <button type="submit" className="deck-primary-button">Save name</button>
                <button type="button" className="deck-secondary-button" onClick={() => setIsRenaming(false)}>Cancel</button>
              </form>
            ) : (
              <div className="deck-editor-heading">
                <div>
                  <p className="deck-section-kicker">DECK DETAILS <span>·</span> {openedDeck.id === 'starter-deck' ? 'PREMADE' : 'CUSTOM'}</p>
                  <h1>{openedDeck.name}</h1>
                  <p>Choose one card for every slot. Changes are saved to this deck as you edit.</p>
                </div>
                <div className={`deck-completion ${openedValidation?.isValid ? 'is-ready' : 'is-incomplete'}`}>
                  <span>{openedValidation?.isValid ? 'READY' : 'IN PROGRESS'}</span>
                  <strong>{DECK_SIZE - (openedValidation?.emptySlots ?? 0)} / {DECK_SIZE}</strong>
                  <small>cards assigned</small>
                </div>
              </div>
            )}

            {error && <p className="deck-feedback is-error" role="alert">{error}</p>}
            {notice && <p className="deck-feedback" role="status">{notice}</p>}

            {openedDeck.id === 'starter-deck'
              && openedValidation
              && (openedValidation.offensiveCount < 5 || openedValidation.defensiveCount < 5) && (
              <p className="deck-inventory-note">
                Restore the starter collection in the Forge to fill this premade deck with five Attack and five Defense cards.
                <button type="button" onClick={onOpenForge}>Open the Forge</button>
              </p>
            )}

            <div className="deck-slot-groups">
              {slotGroups.map((group) => {
                const [start, end] = group.range
                const filledCount = openedDeck.cardIds
                  .slice(start, end)
                  .filter((cardId) => cardId !== null).length
                return (
                  <section className={`deck-slot-group is-${group.role}`} key={group.role}>
                    <header className="deck-slot-group-heading">
                      <div>
                        <p className="deck-section-kicker">{group.title.toUpperCase()}</p>
                        <h2>{group.detail}</h2>
                      </div>
                      <span>{filledCount} / 5 FILLED</span>
                    </header>
                    <div className="deck-slot-grid">
                      {Array.from({ length: end - start }, (_, offset) => {
                        const slotIndex = start + offset
                        const cardId = openedDeck.cardIds[slotIndex] ?? null
                        const card = cardId ? cardsById.get(cardId) : undefined
                        const base = card ? basesById.get(card.baseId) : undefined
                        const assignedElsewhere = new Set(
                          openedDeck.cardIds.filter((assignedId, index) => (
                            assignedId !== null && index !== slotIndex
                          )),
                        )
                        const options = manager.inventory
                          .filter((candidate) => (
                            getCardDeckRole(candidate) === group.role
                            && (!assignedElsewhere.has(candidate.id) || candidate.id === cardId)
                          ))
                          .sort((a, b) => a.name.localeCompare(b.name))

                        return (
                          <article className="deck-slot" key={slotIndex}>
                            <div className="deck-slot-label">
                              <span>{String(offset + 1).padStart(2, '0')}</span>
                              <span>{group.role === 'offensive' ? 'OFFENSE' : 'DEFENSE'}</span>
                            </div>
                            {card && base ? (
                              <div className="deck-slot-preview">
                                <CardDisplay card={card} base={base} />
                              </div>
                            ) : (
                              <div className="deck-empty-slot">
                                <span aria-hidden="true">✦</span>
                                <strong>{cardId ? 'Card unavailable' : 'Open slot'}</strong>
                                <small>{group.detail}</small>
                              </div>
                            )}
                            <label className="deck-slot-select-label" htmlFor={`deck-slot-${slotIndex}`}>
                              {card ? 'Replace card' : 'Add a card'}
                            </label>
                            <select
                              id={`deck-slot-${slotIndex}`}
                              value={cardId ?? ''}
                              onChange={(event) => updateSlot(openedDeck, slotIndex, event.target.value || null)}
                            >
                              <option value="">Open slot</option>
                              {cardId && !options.some((option) => option.id === cardId) && (
                                <option value={cardId}>Unavailable card · replace</option>
                              )}
                              {options.map((option) => {
                                const optionBase = basesById.get(option.baseId)
                                return (
                                  <option value={option.id} key={option.id}>
                                    {option.name}{optionBase ? ` · ${optionBase.category}` : ''}
                                  </option>
                                )
                              })}
                            </select>
                          </article>
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          </>
        ) : (
          <>
            <div className="deck-library-heading">
              <div>
                <p className="deck-section-kicker">PERSONAL COLLECTION <span>·</span> {manager.decks.length} DECKS</p>
                <h1>Deck manager</h1>
                <p>Organize your battle-ready collections. Each deck uses five Offensive and five Defensive slots.</p>
              </div>
              <form className="deck-create-form" onSubmit={createDeck}>
                <label htmlFor="new-deck-name">Create a deck</label>
                <div>
                  <input
                    id="new-deck-name"
                    value={newDeckName}
                    onChange={(event) => setNewDeckName(event.target.value)}
                    placeholder={`Deck ${manager.decks.length + 1}`}
                    maxLength={48}
                  />
                  <button type="submit" className="deck-primary-button"><span aria-hidden="true">＋</span> New deck</button>
                </div>
              </form>
            </div>

            {error && <p className="deck-feedback is-error" role="alert">{error}</p>}
            {notice && <p className="deck-feedback" role="status">{notice}</p>}

            <div className="deck-library-toolbar">
              <label className="deck-search">
                <span>Search decks</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Find a deck by name"
                />
              </label>
              <span className="deck-library-count">{visibleDecks.length} {visibleDecks.length === 1 ? 'DECK' : 'DECKS'}</span>
            </div>

            {visibleDecks.length > 0 ? (
              <section className="deck-library-grid" aria-label="Your decks">
                {visibleDecks.map((deck, index) => {
                  const validation = validateDeck(deck, manager.inventory)
                  const assignedNames = deck.cardIds
                    .map((cardId) => cardId ? cardsById.get(cardId)?.name : undefined)
                    .filter((name): name is string => Boolean(name))
                  return (
                    <article className="deck-library-card" key={deck.id}>
                      <div className="deck-cover" aria-hidden="true">
                        <span className="deck-cover-orbit deck-cover-orbit-one" />
                        <span className="deck-cover-orbit deck-cover-orbit-two" />
                        <span className="deck-cover-star">✦</span>
                        <span className="deck-cover-index">{String(index + 1).padStart(2, '0')}</span>
                      </div>
                      <div className="deck-library-card-content">
                        <div className="deck-library-card-title">
                          <div>
                            <h2>{deck.name}</h2>
                            <p>{deck.id === 'starter-deck' ? 'PREMADE STARTER' : 'CUSTOM DECK'}</p>
                          </div>
                          <span className={`deck-ready-indicator ${validation.isValid ? 'is-ready' : 'is-incomplete'}`}>
                            {validation.isValid ? 'READY' : 'INCOMPLETE'}
                          </span>
                        </div>
                        <div className="deck-library-card-meta">
                          <span><b>{validation.offensiveCount}/{OFFENSIVE_SLOT_COUNT}</b> OFFENSIVE</span>
                          <span><b>{validation.defensiveCount}/{DECK_SIZE - OFFENSIVE_SLOT_COUNT}</b> DEFENSIVE</span>
                        </div>
                        <p className="deck-updated">
                          Edited {Number.isNaN(Date.parse(deck.updatedAt))
                            ? 'date unavailable'
                            : new Date(deck.updatedAt).toLocaleDateString()}
                        </p>
                        <p className="deck-library-preview">
                          {assignedNames.length > 0
                            ? assignedNames.slice(0, 3).join(' · ')
                            : 'No cards assigned yet'}
                          {assignedNames.length > 3 ? ` +${assignedNames.length - 3} more` : ''}
                        </p>
                        <button
                          type="button"
                          className="deck-open-button"
                          onClick={() => {
                            setOpenedDeckId(deck.id)
                            setNotice('')
                            setError('')
                          }}
                        >
                          Open deck <span aria-hidden="true">↗</span>
                        </button>
                      </div>
                    </article>
                  )
                })}
              </section>
            ) : (
              <p className="deck-library-empty" role="status">
                {manager.decks.length === 0 ? 'No decks yet. Create one to begin.' : 'No decks match your search.'}
              </p>
            )}
          </>
        )}
      </section>
    </main>
  )
}

export default DeckManagerScreen
