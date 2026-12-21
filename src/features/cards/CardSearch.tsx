import { useId, useMemo, useState } from 'react'
import { AFFIXES } from '../../game/affix'
import { CARD_BASES } from '../../game/cardbase'
import { useGameStore } from '../../stores/gameStore'

type SearchSuggestion = {
  value: string
  kind: 'Card' | 'Prefix' | 'Suffix'
}

interface CardSearchProps {
  compact?: boolean
}

function CardSearch({ compact = false }: CardSearchProps) {
  const id = useId()
  const cards = useGameStore((state) => state.cardSnapshot)
  const searchQuery = useGameStore((state) => state.inventoryQuery)
  const setInventoryQuery = useGameStore((state) => state.setInventoryQuery)
  const [searchFocused, setSearchFocused] = useState(false)
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1)
  const normalizedSearch = searchQuery.trim().toLowerCase()

  const searchableItems = useMemo(() => {
    const items = new Map<string, SearchSuggestion>()
    for (const base of CARD_BASES) {
      items.set(`card:${base.name.toLowerCase()}`, { value: base.name, kind: 'Card' })
    }
    for (const affix of AFFIXES) {
      const kind = affix.type === 'prefix' ? 'Prefix' : 'Suffix'
      items.set(`${kind}:${affix.name.toLowerCase()}`, { value: affix.name, kind })
    }
    for (const card of cards) {
      items.set(`card:${card.name.toLowerCase()}`, { value: card.name, kind: 'Card' })
      for (const affix of card.affixes) {
        const kind = affix.type === 'prefix' ? 'Prefix' : 'Suffix'
        items.set(`${kind}:${affix.name.toLowerCase()}`, { value: affix.name, kind })
      }
    }
    return [...items.values()].sort((a, b) => a.value.localeCompare(b.value))
  }, [cards])

  const filteredSuggestions = searchableItems
    .filter((item) => !normalizedSearch || item.value.toLowerCase().includes(normalizedSearch))
    .slice(0, 6)
  const showSuggestions = searchFocused && filteredSuggestions.length > 0

  function chooseSuggestion(value: string) {
    setInventoryQuery(value)
    setSearchFocused(false)
    setActiveSuggestionIndex(-1)
  }

  return (
    <div className={`inventory-search ${compact ? 'collection-search is-compact' : ''}`}>
      <label className={compact ? 'collection-search-label' : undefined} htmlFor={`stash-search-${id}`}>
        SEARCH YOUR STASH
      </label>
      <div className="inventory-search-control">
        <input
          id={`stash-search-${id}`}
          type="text"
          role="combobox"
          aria-haspopup="listbox"
          aria-autocomplete="list"
          aria-expanded={showSuggestions}
          aria-controls={`stash-search-suggestions-${id}`}
          aria-activedescendant={
            activeSuggestionIndex >= 0
              ? `stash-search-option-${id}-${activeSuggestionIndex}`
              : undefined
          }
          aria-describedby={!compact ? `stash-search-help-${id}` : undefined}
          placeholder="Card, prefix, or suffix..."
          value={searchQuery}
          onChange={(event) => {
            setInventoryQuery(event.target.value)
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
              setInventoryQuery('')
              setActiveSuggestionIndex(-1)
            }}
          >
            ×
          </button>
        )}
        <ul
          className="inventory-search-suggestions"
          id={`stash-search-suggestions-${id}`}
          role="listbox"
          aria-label="Stash search suggestions"
          hidden={!showSuggestions}
        >
          {filteredSuggestions.map((suggestion, index) => (
            <li key={`${suggestion.kind}:${suggestion.value}`} role="presentation">
              <button
                type="button"
                tabIndex={-1}
                id={`stash-search-option-${id}-${index}`}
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
      {!compact && (
        <small className="inventory-search-help" id={`stash-search-help-${id}`}>
          Search by card name, prefix, or suffix.
        </small>
      )}
    </div>
  )
}

export default CardSearch
