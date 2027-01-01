import { useMemo, useState, type MouseEvent } from 'react'
import { CARD_BASES } from '../../game/cardbase'
import type { CardBaseDefinition, CardInstance, Rarity } from '../../game/types'
import CardSearch from '../cards/CardSearch'
import { CardDisplay } from '../cards/CardDisplay'
import { useGameStore } from '../../stores/gameStore'
import './CollectionScreen.css'

type CollectionSort = 'name-asc' | 'name-desc' | 'rarity'
type CollectionFilter = 'all' | 'owned' | 'unowned'

interface CollectionEntry {
  id: string
  base: CardBaseDefinition
  card: CardInstance
  isBasePreview: boolean
}

const rarityOrder: Record<Rarity, number> = {
  mythic: 0,
  legendary: 1,
  unique: 1,
  rare: 2,
  magic: 3,
  normal: 4,
}

const sortLabels: Record<CollectionSort, string> = {
  'name-asc': 'Name A–Z',
  'name-desc': 'Name Z–A',
  rarity: 'Rarity',
}

function CollectionScreen({ onReturnToTitle }: { onReturnToTitle: () => void }) {
  const cards = useGameStore((state) => state.cardSnapshot)
  const selectedCardId = useGameStore((state) => state.selectedCardId)
  const selectCard = useGameStore((state) => state.selectCard)
  const searchQuery = useGameStore((state) => state.inventoryQuery)
  const [sort, setSort] = useState<CollectionSort>('name-asc')
  const [filter, setFilter] = useState<CollectionFilter>('all')
  const normalizedSearch = searchQuery.trim().toLowerCase()

  const entries = useMemo<CollectionEntry[]>(() => {
    const cardsByBaseId = new Map<string, CardInstance[]>()
    for (const card of cards) {
      const baseCards = cardsByBaseId.get(card.baseId) ?? []
      baseCards.push(card)
      cardsByBaseId.set(card.baseId, baseCards)
    }

    return CARD_BASES.flatMap<CollectionEntry>((base) => {
      const baseCards = cardsByBaseId.get(base.id) ?? []
      if (baseCards.length === 0) {
        return [{
          id: `base-preview:${base.id}`,
          base,
          card: {
            id: `base-preview:${base.id}`,
            baseId: base.id,
            name: base.name,
            rarity: 'normal' as const,
            itemLevel: base.itemLevel,
            affixes: [],
            baseDamage: base.damageRange.minValue,
            baseBlock: base.blockRange.minValue,
            baseUtility: base.utilityRange.minValue,
          },
          isBasePreview: true,
        }]
      }

      return baseCards.map((card) => ({
        id: card.id,
        base,
        card,
        isBasePreview: false,
      }))
    })
  }, [cards])

  const visibleEntries = useMemo(() => entries
    .filter((entry) => (
      filter === 'all'
      || (filter === 'owned' && !entry.isBasePreview)
      || (filter === 'unowned' && entry.isBasePreview)
    ))
    .filter((entry) => {
      if (!normalizedSearch) return true
      const searchableText = [
        entry.base.name,
        entry.card.name,
        ...entry.card.affixes.map((affix) => affix.name),
      ].join(' ').toLowerCase()
      return searchableText.includes(normalizedSearch)
    })
    .sort((a, b) => {
      const ownershipOrder = Number(a.isBasePreview) - Number(b.isBasePreview)
      if (ownershipOrder !== 0) return ownershipOrder

      if (sort === 'rarity') {
        const rarityDifference = rarityOrder[a.card.rarity] - rarityOrder[b.card.rarity]
        if (rarityDifference !== 0) return rarityDifference
      } else if (sort === 'name-desc') {
        return b.card.name.localeCompare(a.card.name)
      }
      return a.card.name.localeCompare(b.card.name)
    }), [entries, filter, normalizedSearch, sort])

  function chooseSort(value: CollectionSort, event: MouseEvent<HTMLButtonElement>) {
    setSort(value)
    event.currentTarget.closest('details')?.removeAttribute('open')
  }

  function chooseFilter(value: CollectionFilter, event: MouseEvent<HTMLButtonElement>) {
    setFilter(value)
    event.currentTarget.closest('details')?.removeAttribute('open')
  }

  return (
    <main className="collection-screen">
      <header className="collection-header">
        <button className="wordmark" onClick={onReturnToTitle} aria-label="Return to title screen">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <div className="collection-header-controls">
          <CardSearch compact />
          <details className="collection-menu">
            <summary aria-label={`Sort cards, currently ${sortLabels[sort]}`}>
              Sort <span aria-hidden="true">⌄</span>
            </summary>
            <div className="collection-menu-options" role="group" aria-label="Sort cards">
              {(Object.keys(sortLabels) as CollectionSort[]).map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={sort === value}
                  onClick={(event) => chooseSort(value, event)}
                >
                  {sortLabels[value]}
                </button>
              ))}
            </div>
          </details>
          <details className="collection-menu">
            <summary aria-label={`Filter cards, currently ${filter}`}>
              Filter <span aria-hidden="true">⌄</span>
            </summary>
            <div className="collection-menu-options" role="group" aria-label="Filter card ownership">
              {([
                ['all', 'All cards and bases'],
                ['owned', 'Owned cards'],
                ['unowned', 'Unowned bases'],
              ] as const).map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={filter === value}
                  onClick={(event) => chooseFilter(value, event)}
                >
                  {label}
                </button>
              ))}
            </div>
          </details>
          <button className="collection-back-button" onClick={onReturnToTitle}>Return to title</button>
        </div>
      </header>

      <p className="collection-results" role="status">
        {visibleEntries.length} {visibleEntries.length === 1 ? 'CARD' : 'CARDS'}
        {filter !== 'all' ? ` · ${filter.toUpperCase()}` : ''}
      </p>
      {visibleEntries.length > 0 ? (
        <section className="collection-card-grid" aria-label="Card collection">
          {visibleEntries.map((entry) => (
            <div
              className={`collection-card-tile ${entry.isBasePreview ? 'is-base-preview' : ''}`}
              key={entry.id}
            >
              {entry.isBasePreview && <span className="collection-base-badge">BASE PREVIEW</span>}
              <CardDisplay
                card={entry.card}
                base={entry.base}
                basePreview={entry.isBasePreview}
                isSelected={!entry.isBasePreview && selectedCardId === entry.card.id}
                onSelect={!entry.isBasePreview ? () => selectCard(entry.card.id) : undefined}
              />
            </div>
          ))}
        </section>
      ) : (
        <p className="collection-empty" role="status">No cards match the current search and filter.</p>
      )}
    </main>
  )
}

export default CollectionScreen
