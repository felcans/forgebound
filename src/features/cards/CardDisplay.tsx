import { getCardBaseAffixes } from '../../game/cardbase'
import { requireBaseStat } from '../../game/cardStats'
import {
  describeCardBaseAffix,
  describeUtilityAffix,
  getModifiedCardStats,
} from '../../game/combat'
import { getCardArtClassName } from '../../game/cardArtMapping'
import type { CardBaseDefinition, CardInstance, UtilityAffixEffect } from '../../game/types'

const conditionalDrawLabels: Partial<Record<UtilityAffixEffect, string>> = {
  'draw-if-empty-hand': 'if hand empty',
  'draw-if-small-hand': 'if hand ≤ 2',
  'draw-if-kill': 'on defeat',
  'draw-per-card-played': 'per card played',
}

function DrawIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="7" y="3" width="13" height="17" rx="1.5" />
      <path d="M4 6v14a1 1 0 0 0 1 1h11" />
    </svg>
  )
}

interface CardDisplayProps {
  card: CardInstance
  base: CardBaseDefinition
  deck?: readonly CardInstance[]
  basePreview?: boolean
  isSelected?: boolean
  contributionDescription?: string
  onSelect?: () => void
}

export function CardDisplay({
  card,
  base,
  deck,
  basePreview = false,
  isSelected = false,
  contributionDescription,
  onSelect,
}: CardDisplayProps) {
  const baseAffixes = getCardBaseAffixes(base, requireBaseStat(card.baseUtility, base.id, 'utility'))
  const orderedAffixes = [
    ...card.affixes.filter((affix) => affix.type === 'prefix'),
    ...card.affixes.filter((affix) => affix.type === 'suffix'),
  ]
  const stats = getModifiedCardStats(base, card, deck)
  const displayedDamage = basePreview
    ? `${base.damageRange.minValue}–${base.damageRange.maxValue}`
    : stats.damage
  const damageLabel = basePreview
    ? `${base.damageRange.minValue} to ${base.damageRange.maxValue}`
    : stats.damage
  const displayedBlock = basePreview ? `${base.blockRange.minValue}–${base.blockRange.maxValue}` : stats.block
  const blockLabel = basePreview ? `${base.blockRange.minValue} to ${base.blockRange.maxValue}` : stats.block
  const drawEffects = [
    ...baseAffixes.filter((affix) => affix.type === 'utility'),
    ...card.affixes.filter((affix) => affix.stat === 'utility'),
  ]
  const draw = drawEffects.reduce((total, affix) => (
    affix.effect === 'draw' ? total + affix.value : total
  ), 0)
  const conditionalDraws = drawEffects.flatMap((affix) => {
    const label = affix.effect && conditionalDrawLabels[affix.effect]
    return label && affix.value > 0 ? [{ value: affix.value, label }] : []
  })
  const drawRange = basePreview && base.utilityRange.minValue !== base.utilityRange.maxValue
  const displayedDraw = drawRange ? `${base.utilityRange.minValue}–${base.utilityRange.maxValue}` : draw
  const drawLabel = drawRange ? `${base.utilityRange.minValue} to ${base.utilityRange.maxValue}` : draw
  const displayRarity = card.rarity === 'unique' ? 'legendary' : card.rarity

  return (
    <article
      className={`large-card card-frame-${displayRarity} ${onSelect ? 'is-selectable' : ''} ${isSelected ? 'is-selected' : ''}`}
      role={onSelect ? 'button' : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? isSelected : undefined}
      aria-label={onSelect ? `Select ${card.name}${contributionDescription ? `, ${contributionDescription}` : ''}` : undefined}
      onClick={onSelect}
      onKeyDown={onSelect ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      } : undefined}
    >
      <div className={`card-art ${base.element ? `art-${base.element} ` : ''}${getCardArtClassName(base)}`}></div>
      <span className="card-cost">{stats.cost}</span>
      <div className="large-card-body">
        <div className="large-card-heading">
          <span className="element-label">
            {base.element && base.category !== 'Defense' && base.category !== 'Utility' && (
              <><span className={`element-${base.element}`}>{base.element}</span> · </>
            )}
            {base.category}
          </span>
          <span className=""></span>
        </div>
        <p className="large-card-base">{base.name}</p>
        <ul className="card-affix-list">
          {baseAffixes.map((affix, index) => (
            <li className="base-affix" key={`base-affix-${index}`}>
              {describeCardBaseAffix(affix, base, {
                damage: requireBaseStat(card.baseDamage, base.id, 'damage'),
                block: requireBaseStat(card.baseBlock, base.id, 'block'),
              }, basePreview)}
            </li>
          ))}
          {orderedAffixes.length > 0 ? orderedAffixes.map((affix, index) => (
            <li className={affix.type} key={`${affix.definitionId}-${index}`}>
              <span>{affix.type === 'prefix' ? '✦' : '◇'}</span>
              <strong>{' '}
                {affix.stat === 'utility'
                  ? describeUtilityAffix(affix)
                  : `${affix.value > 0 ? '+' : ''}${affix.value} ${affix.stat}`}
              </strong>
            </li>
          )) : (
            <li className="empty-affix-placeholder">
              {basePreview ? 'BASE CARD · UNMODIFIED' : 'NO AFFIXES · INCOMPLETE'}
            </li>
          )}
        </ul>
        {(stats.damage > 0 || stats.block > 0 || draw > 0 || conditionalDraws.length > 0) && (
          <div className="card-stats">
            {stats.damage > 0 && (
              <span className="card-stat" aria-label={`Attack ${damageLabel}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M14 4 20 2l-2 6-9 9-4-4 9-9ZM4 12l8 8M3 21l4-4" />
                </svg>
                <b>{displayedDamage}</b>
              </span>
            )}
            {stats.block > 0 && (
              <span className="card-stat" aria-label={`Block ${blockLabel}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M12 2 20 5v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5l8-3Z" />
                </svg>
                <b>{displayedBlock}</b>
              </span>
            )}
            {draw > 0 && (
              <span className="card-stat" aria-label={`Draw ${drawLabel} ${!drawRange && draw === 1 ? 'card' : 'cards'}`}>
                <DrawIcon />
                <b>{displayedDraw}</b>
              </span>
            )}
            {conditionalDraws.map(({ value, label }, index) => (
              <span className="card-stat" aria-label={`Draw ${drawRange ? drawLabel : value} ${!drawRange && value === 1 ? 'card' : 'cards'} ${label}`} key={index}>
                <DrawIcon />
                <b>{drawRange ? displayedDraw : value}</b>
                <small>{label}</small>
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="card-bottom-mark">F · B</div>
    </article>
  )
}
