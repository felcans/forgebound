import { useEffect, useMemo } from 'react'
import { AFFIXES } from '../../game/affix'
import { getCardArtClassName } from '../../game/cardArtMapping'
import { CARD_BASES } from '../../game/cardbase'
import type { CardInstance, Rarity } from '../../game/types'
import { useGameStore } from '../../stores/gameStore'
import CardSearch from './CardSearch'

const rarityOrder: Record<Rarity, number> = {
  mythic: 0,
  legendary: 1,
  unique: 1,
  rare: 2,
  magic: 3,
  normal: 4,
}
const affixNameById = new Map(AFFIXES.map((affix) => [affix.id, affix.name]))

interface CardInventoryProps {
  onSelectionChange?: () => void
  onAddBaseCard?: (baseId: string) => void
}

function CardInventory({ onSelectionChange, onAddBaseCard }: CardInventoryProps) {
  const cards = useGameStore((state) => state.cardSnapshot)
  const selectedCardId = useGameStore((state) => state.selectedCardId)
  const selectedBaseId = useGameStore((state) => state.selectedBaseId)
  const searchQuery = useGameStore((state) => state.inventoryQuery)
  const selectCard = useGameStore((state) => state.selectCard)
  const setSelectedBaseId = useGameStore((state) => state.setSelectedBaseId)
  const normalizedSearch = searchQuery.trim().toLowerCase()

  const cardBuckets = useMemo(() => {
    const cardsByBaseId = new Map<string, CardInstance[]>()
    for (const card of cards) {
      const baseCards = cardsByBaseId.get(card.baseId) ?? []
      baseCards.push(card)
      cardsByBaseId.set(card.baseId, baseCards)
    }

    return CARD_BASES
      .map((base) => {
        const baseCards = (cardsByBaseId.get(base.id) ?? []).sort((a, b) => (
          rarityOrder[a.rarity] - rarityOrder[b.rarity] || a.name.localeCompare(b.name)
        ))
        const baseMatches = !normalizedSearch || base.name.toLowerCase().includes(normalizedSearch)
        const visibleCards = baseMatches
          ? baseCards
          : baseCards.filter((card) => (
            card.name.toLowerCase().includes(normalizedSearch)
            || card.affixes.some((affix) => (
              affix.name.toLowerCase().includes(normalizedSearch)
              || affixNameById.get(affix.definitionId)?.toLowerCase().includes(normalizedSearch)
            ))
          ))
        return { base, cards: baseCards, visibleCards }
      })
      .filter((bucket) => (
        !normalizedSearch
        || bucket.base.name.toLowerCase().includes(normalizedSearch)
        || bucket.visibleCards.length > 0
      ))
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
  }, [cards, normalizedSearch])

  const selectedInventoryCard = cards.find((card) => card.id === selectedCardId)
  const selectedBaseBucket = cardBuckets.find(
    (bucket) => bucket.base.id === (selectedInventoryCard?.baseId ?? selectedBaseId),
  ) ?? cardBuckets[0]
  const selectedBase = selectedBaseBucket?.base
  const selectedCard = selectedBaseBucket?.visibleCards.find((card) => card.id === selectedCardId)
    ?? selectedBaseBucket?.visibleCards[0]

  useEffect(() => {
    const nextSelectedCardId = selectedCard?.id ?? null
    if (nextSelectedCardId !== selectedCardId) selectCard(nextSelectedCardId)
  }, [selectCard, selectedCard?.id, selectedCardId])

  return (
    <aside className="inventory-panel">
      <div className="panel-heading">
        <div>
          <p className="section-kicker">YOUR COLLECTION</p>
          <h2>Card stash <span>{cards.length.toString().padStart(2, '0')}</span></h2>
        </div>
        <span className="inventory-total">{CARD_BASES.length} CARD BASES</span>
      </div>
      <CardSearch />
      <div className="inventory-columns">
        <div className="inventory-base-list" role="list" aria-label="Card bases">
          {cardBuckets.map(({ base, cards: baseCards }) => {
            const isSelected = selectedBaseBucket?.base.id === base.id
            return (
              <div className="inventory-base-list-item" key={base.id} role="listitem">
                <button
                  type="button"
                  className={`inventory-base-option ${baseCards.length === 0 ? 'is-empty' : ''} ${isSelected ? 'is-selected' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    const bucket = cardBuckets.find((candidate) => candidate.base.id === base.id)
                    setSelectedBaseId(base.id)
                    selectCard(bucket?.visibleCards[0]?.id ?? null)
                    onSelectionChange?.()
                  }}
                >
                  <span className="mini-card-art" aria-hidden="true">
                    <span className={`mini-card-art-image ${getCardArtClassName(base)}`} />
                  </span>
                  <span className="inventory-base-copy">
                    <strong>{base.name}</strong>
                    <small>{base.category}{base.element && ` · ${base.element}`}</small>
                  </span>
                  <span className="inventory-base-count">{baseCards.length}</span>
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
            {onAddBaseCard && selectedBase && (
              <button
                type="button"
                className="inventory-add-base-button"
                aria-label={`Add ${selectedBase.name} to collection`}
                title={`Add ${selectedBase.name} to collection`}
                onClick={() => onAddBaseCard(selectedBase.id)}
              >
                <span aria-hidden="true">+</span>
              </button>
            )}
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
                      selectCard(card.id)
                      onSelectionChange?.()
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
  )
}

export default CardInventory
