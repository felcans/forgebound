import { getCardBaseAffixes } from '../../game/cardbase'
import {
  describeCardBaseAffix,
  describeUtilityAffix,
  getModifiedCardStats,
} from '../../game/combat'
import type { CardBaseDefinition, CardInstance } from '../../game/types'

interface CardDisplayProps {
  card: CardInstance
  base: CardBaseDefinition
  basePreview?: boolean
  isSelected?: boolean
  onSelect?: () => void
}

export function CardDisplay({
  card,
  base,
  basePreview = false,
  isSelected = false,
  onSelect,
}: CardDisplayProps) {
  const baseAffixes = getCardBaseAffixes(base)
  const orderedAffixes = [
    ...card.affixes.filter((affix) => affix.type === 'prefix'),
    ...card.affixes.filter((affix) => affix.type === 'suffix'),
  ]
  const stats = getModifiedCardStats(base, card)

  return (
    <article
      className={`large-card rarity-border-${card.rarity} ${onSelect ? 'is-selectable' : ''} ${isSelected ? 'is-selected' : ''}`}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? isSelected : undefined}
      aria-label={onSelect ? `Select ${card.name}` : undefined}
      onClick={onSelect}
      onKeyDown={onSelect ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      } : undefined}
    >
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
            <li className="empty-affix-placeholder">
              {basePreview ? 'BASE CARD · UNMODIFIED' : 'NO AFFIXES · INCOMPLETE'}
            </li>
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
