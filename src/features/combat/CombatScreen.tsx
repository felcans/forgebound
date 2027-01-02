import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { CARD_BASES } from '../../game/cardbase'
import {
  describeEnemyIntent,
  getCombatDeck,
  getCardDamageContributions,
  getCardTargeting,
  getEnemyAilmentDamage,
  getLegalTargetEnemyIds,
  getModifiedCardStats,
} from '../../game/combat'
import { getMapDefinition } from '../../game/maps'
import { CardDisplay } from '../cards/CardDisplay'
import type { CardInstance, CardTargeting, CombatEnemyState, MapRunState } from '../../game/types'
import type { ViewportPoint } from './animation/combatAnimation'
import './CombatScreen.css'

interface CombatScreenProps {
  run: MapRunState
  actionNotice: string
  onPlayCard: (cardId: string, targetEnemyInstanceId: string | null, origin: ViewportPoint | null) => void
  playbackPending?: boolean
  onEndTurn: () => void
  onChooseReward: (cardId: string) => void
  onReturnToMaps: () => void
}

function CombatScreen({
  run,
  actionNotice,
  onPlayCard,
  playbackPending = false,
  onEndTurn,
  onChooseReward,
  onReturnToMaps,
}: CombatScreenProps) {
  const map = getMapDefinition(run.mapId)
  const encounter = map.encounters[run.encounterIndex]
  const combat = run.combat
  if (run.status === 'active' && combat.phase === 'victory' && !run.rewards) {
    throw new Error('A victorious encounter must have card rewards.')
  }
  const combatDeck = getCombatDeck(combat)
  const isPlayerTurn = combat.phase === 'player-turn' && run.status === 'active' && !playbackPending
  const [isCombatLogOpen, setIsCombatLogOpen] = useState(false)
  const [interactionState, setInteraction] = useState<CardInteractionState>({ status: 'idle' })
  const combatScreenRef = useRef<HTMLElement>(null)
  const cardElementRefs = useRef(new Map<string, HTMLDivElement>())
  const combatLogRef = useRef<HTMLOListElement>(null)
  const stateCardId = interactionState.status === 'idle' ? null : interactionState.cardId
  const selectedCard = combat.hand.find((card) => card.id === stateCardId) ?? null
  const interaction = stateCardId && !selectedCard ? { status: 'idle' as const } : interactionState
  const selectedCardId = interaction.status === 'idle' ? null : interaction.cardId
  const selectedBase = selectedCard
    ? CARD_BASES.find((candidate) => candidate.id === selectedCard.baseId) ?? null
    : null
  const selectedTargeting = selectedCard && selectedBase
    ? getCardTargeting(selectedBase, selectedCard)
    : null
  const contributions = new Map(
    (isPlayerTurn && selectedBase ? getCardDamageContributions(selectedBase, combat.hand) : [])
      .map((contribution) => [contribution.cardId, contribution]),
  )
  const legalTargetIds = selectedCard ? getLegalTargetEnemyIds(combat, selectedCard) : []
  const orderedEnemies = [...combat.enemies].sort((left, right) => left.position.slot - right.position.slot)
  const isAiming = interaction.status === 'aiming'
  const isValidAimTarget = interaction.status === 'aiming'
    && (selectedTargeting === 'self'
      ? interaction.isPointerOverBattlefield
      : legalTargetIds.includes(interaction.hoveredTargetId ?? ''))

  useEffect(() => {
    if (!isAiming) return
    const cancelAim = () => setInteraction({ status: 'idle' })
    window.addEventListener('blur', cancelAim)
    return () => window.removeEventListener('blur', cancelAim)
  }, [isAiming])

  useEffect(() => {
    if (isCombatLogOpen && combatLogRef.current) {
      combatLogRef.current.scrollTop = combatLogRef.current.scrollHeight
    }
  }, [combat.combatLog, isCombatLogOpen])

  function canPlayCard(card: CardInstance): boolean {
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
    return Boolean(
      isPlayerTurn
      && base
      && Math.max(0, getModifiedCardStats(base, card).cost - combat.nextCardCostReduction) <= combat.energy,
    )
  }

  function playSelectedCard(card: CardInstance, targetId: string | null) {
    const rect = cardElementRefs.current.get(card.id)?.getBoundingClientRect()
    const origin = rect && rect.width > 0 && rect.height > 0
      ? {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        }
      : null
    onPlayCard(card.id, targetId, origin)
    setInteraction({ status: 'idle' })
  }

  function selectOrPlayCard(card: CardInstance) {
    if (!canPlayCard(card)) return
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
    if (!base) return
    const targeting = getCardTargeting(base, card)
    if (targeting === 'single-enemy' || targeting === 'self') {
      setInteraction({ status: 'selected', cardId: card.id })
      return
    }
    playSelectedCard(card, null)
  }

  function beginCardAim(event: ReactPointerEvent<HTMLDivElement>, card: CardInstance) {
    if ((event.button !== 0 && event.pointerType !== 'touch') || !canPlayCard(card)) return
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
    if (!base) return
    const targeting = getCardTargeting(base, card)
    if (targeting !== 'single-enemy' && targeting !== 'self') return
    const cardElement = cardElementRefs.current.get(card.id)
    const screenRect = combatScreenRef.current?.getBoundingClientRect()
    if (!cardElement || !screenRect) return

    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const cardRect = cardElement.getBoundingClientRect()
    const origin = {
      x: cardRect.left + cardRect.width / 2 - screenRect.left,
      y: cardRect.top - screenRect.top,
    }
    setInteraction({
      status: 'aiming',
      cardId: card.id,
      origin,
      pointer: { x: origin.x, y: origin.y },
      hoveredTargetId: null,
      isPointerOverBattlefield: false,
    })
  }

  function getEnemyUnderPointer(clientX: number, clientY: number): string | null {
    return document.elementFromPoint(clientX, clientY)
      ?.closest<HTMLElement>('[data-enemy-target]')
      ?.dataset.enemyTarget ?? null
  }

  function isBattlefieldUnderPointer(clientX: number, clientY: number): boolean {
    return Boolean(document.elementFromPoint(clientX, clientY)?.closest('.battlefield'))
  }

  function moveAimPointer(event: ReactPointerEvent<HTMLElement>) {
    if (interaction.status !== 'aiming') return
    const screenRect = combatScreenRef.current?.getBoundingClientRect()
    if (!screenRect) return
    setInteraction({
      ...interaction,
      pointer: { x: event.clientX - screenRect.left, y: event.clientY - screenRect.top },
      hoveredTargetId: getEnemyUnderPointer(event.clientX, event.clientY),
      isPointerOverBattlefield: isBattlefieldUnderPointer(event.clientX, event.clientY),
    })
  }

  function finishAim(event: ReactPointerEvent<HTMLElement>) {
    if (interaction.status !== 'aiming') return
    const card = combat.hand.find((candidate) => candidate.id === interaction.cardId)
    if (
      card
      && cardTargeting(card) === 'self'
      && isBattlefieldUnderPointer(event.clientX, event.clientY)
    ) {
      playSelectedCard(card, null)
      return
    }

    const targetId = getEnemyUnderPointer(event.clientX, event.clientY)
    if (card && targetId && legalTargetIds.includes(targetId)) {
      playSelectedCard(card, targetId)
      return
    }
    const releasedCardId = document.elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-card-instance-id]')
      ?.dataset.cardInstanceId
    if (card && releasedCardId === interaction.cardId) {
      setInteraction({ status: 'selected', cardId: card.id })
      return
    }
    setInteraction({ status: 'idle' })
  }

  function clickEnemy(instanceId: string) {
    if (interaction.status !== 'selected' || !legalTargetIds.includes(instanceId)) return
    const card = combat.hand.find((candidate) => candidate.id === interaction.cardId)
    if (card) playSelectedCard(card, instanceId)
  }

  function clickBattlefield() {
    if (interaction.status !== 'selected' || selectedTargeting !== 'self') return
    const card = combat.hand.find((candidate) => candidate.id === interaction.cardId)
    if (card) playSelectedCard(card, null)
  }

  function cardTargeting(card: CardInstance): CardTargeting | null {
    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
    return base ? getCardTargeting(base, card) : null
  }

  return (
    <main
      className="combat-screen"
      ref={combatScreenRef}
      onPointerMove={moveAimPointer}
      onPointerUp={finishAim}
      onPointerCancel={() => setInteraction({ status: 'idle' })}
      onDragStart={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setInteraction({ status: 'idle' })
      }}
    >
      <header className="combat-header">
        <button className="wordmark" onClick={onReturnToMaps} aria-label="Leave map and return to maps">
          <span className="brand-mark"><span>F</span></span>
          <span>FORGE<span className="wordmark-light">BOUND</span></span>
        </button>
        <div className="combat-header-title">
          <span>{map.name}</span>
          <span className="combat-header-separator">/</span>
          <span>{encounter.name}</span>
        </div>
        <button className="combat-exit-button" onClick={onReturnToMaps}>Leave map</button>
      </header>

      <nav className="combat-route" aria-label="Map progress">
        {map.encounters.map((node, index) => {
          const isComplete = index < run.encounterIndex || run.status === 'complete'
          const isCurrent = index === run.encounterIndex && run.status !== 'complete'
          return (
            <div className={`combat-route-node ${isComplete ? 'is-complete' : ''} ${isCurrent ? 'is-current' : ''}`} key={node.id}>
              <span className="combat-route-marker">{isComplete ? '✓' : node.type === 'boss' ? '✦' : index + 1}</span>
              <span>{node.name}</span>
            </div>
          )
        })}
      </nav>

      {isAiming && interaction.status === 'aiming' && (
        <svg className="combat-aim-line" aria-hidden="true">
          <path
            d={`M ${interaction.origin.x} ${interaction.origin.y} Q ${(interaction.origin.x + interaction.pointer.x) / 2} ${(interaction.origin.y + interaction.pointer.y) / 2 - 24} ${interaction.pointer.x} ${interaction.pointer.y}`}
            className={isValidAimTarget ? 'is-valid' : 'is-invalid'}
          />
          <circle cx={interaction.pointer.x} cy={interaction.pointer.y} r="5" />
        </svg>
      )}

      {run.status === 'complete' ? (
        <section className="combat-result" aria-live="polite">
          <span className="result-sigil" aria-hidden="true">✦</span>
          <p className="section-kicker">MAP COMPLETE</p>
          <h1>The march is quiet.</h1>
          <p>You defeated every foe and crossed {map.name}.</p>
          <button type="button" className="combat-primary-button" onClick={onReturnToMaps}>
            Return to maps <span aria-hidden="true">↗</span>
          </button>
        </section>
      ) : run.status === 'defeat' || combat.phase === 'defeat' ? (
        <section className="combat-result" aria-live="polite">
          <span className="result-sigil result-sigil-defeat" aria-hidden="true">✧</span>
          <p className="section-kicker">ENCOUNTER LOST</p>
          <h1>The march endures.</h1>
          <p>Your progress on this map ends here. Return to your collection and prepare again.</p>
          <button type="button" className="combat-primary-button" onClick={onReturnToMaps}>
            Return to maps <span aria-hidden="true">↗</span>
          </button>
        </section>
      ) : combat.phase === 'victory' ? (
        <section className="combat-result combat-rewards" aria-live="polite">
          <span className="result-sigil" aria-hidden="true">✦</span>
          <p className="section-kicker">{encounter.type === 'boss' ? 'BOSS DEFEATED' : 'ENCOUNTER CLEARED'}</p>
          <h1>Choose a card.</h1>
          <p>
            {run.encounterIndex + 1 < map.encounters.length
              ? 'Add one card to this run. Your remaining health carries into the next fight.'
              : 'Choose one final card for this run before completing the map.'}
          </p>
          <div className="combat-reward-list" aria-label="Card rewards">
            {run.rewards?.map((card) => {
              const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
              if (!base) throw new Error(`Unknown reward card base "${card.baseId}".`)
              return (
                <div className="combat-reward-option" key={card.id}>
                  <span className={`rarity-label rarity-${card.rarity}`}>{card.rarity}</span>
                  <CardDisplay card={card} base={base} deck={[...run.deck, card]} />
                  <button type="button" className="combat-primary-button" onClick={() => onChooseReward(card.id)}>
                    Choose {card.name}<span aria-hidden="true">↗</span>
                  </button>
                </div>
              )
            })}
          </div>
          <p className="combat-reward-note">Reward cards are temporary and are not added to your collection.</p>
        </section>
      ) : (
        <>
          <section
            className="battlefield"
            aria-label={`Current encounter: ${combat.enemies.filter((enemyState) => enemyState.health > 0).length} enemies remain`}
            onClick={clickBattlefield}
          >
            <div className="battlefield-atmosphere" aria-hidden="true" />
            <p className="battlefield-heading">{encounter.type} · {map.environment}</p>
            {selectedCard && (selectedTargeting === 'single-enemy' || selectedTargeting === 'self') && (
              <p className="targeting-prompt" role="status">
                {selectedTargeting === 'self'
                  ? isAiming ? 'Release anywhere on the battlefield to play' : 'Click the battlefield, or drag this card onto it'
                  : isAiming ? 'Release over a living enemy to confirm' : 'Choose an enemy, or drag this card to a target'}
              </p>
            )}
            <div className="enemy-formation">
              {orderedEnemies.map((enemyState) => (
                <EnemyTarget
                  key={enemyState.instanceId}
                  enemy={enemyState}
                  isTargetable={legalTargetIds.includes(enemyState.instanceId)}
                  isHighlighted={selectedCard !== null && selectedTargeting === 'single-enemy'}
                  isHovered={interaction.status === 'aiming' && interaction.hoveredTargetId === enemyState.instanceId}
                  isBattlefieldPlayArea={selectedCard !== null && selectedTargeting === 'self'}
                  onSelect={() => clickEnemy(enemyState.instanceId)}
                />
              ))}
            </div>
          </section>

          <section className="combat-status-bar" aria-label="Player combat status" data-animation-target="player:player">
            <div className="player-vitality">
              <span className="status-icon" aria-hidden="true">♥</span>
              <span><span className="status-label">HEALTH</span><strong>{combat.playerHealth} <small>/ {combat.maxPlayerHealth}</small></strong></span>
            </div>
            <div className="player-resource">
              <span className="status-icon energy-icon" aria-hidden="true">✦</span>
              <span><span className="status-label">ENERGY</span><strong>{combat.energy}</strong></span>
            </div>
            <div className="player-resource">
              <span className="status-icon block-icon" aria-hidden="true">⬡</span>
              <span><span className="status-label">BLOCK</span><strong>{combat.playerBlock}</strong></span>
            </div>
            <div className="turn-count"><span>TURN</span><strong>{String(combat.turnNumber).padStart(2, '0')}</strong></div>
            <div className="hand-count" aria-label={`Hand ${combat.hand.length} cards, draw ${combat.drawPile.length}, discard ${combat.discardPile.length}`}>
              <span>HAND</span>
              <strong>{combat.hand.length}</strong>
              <small>DRAW {combat.drawPile.length} · DISCARD {combat.discardPile.length}</small>
            </div>
            <button type="button" className="end-turn-button" onClick={onEndTurn} disabled={!isPlayerTurn}>
              End turn <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              className="combat-log-toggle"
              aria-expanded={isCombatLogOpen}
              aria-controls="combat-log-overlay"
              aria-label={`${isCombatLogOpen ? 'Hide' : 'Show'} combat log (${combat.combatLog.length} messages)`}
              onClick={() => setIsCombatLogOpen((isOpen) => !isOpen)}
            >
              <span aria-hidden="true">▤</span> <span className="combat-log-label">Combat log</span>
              <span className="combat-log-count">{combat.combatLog.length}</span>
            </button>
          </section>

          <section className="combat-lower">
            <div className="hand-section">
              {actionNotice && <p className="combat-action-notice" role="alert">{actionNotice}</p>}
              {combat.hand.length > 0 ? (
                <div className="combat-hand" data-card-count={combat.hand.length}>
                  {combat.hand.map((card) => {
                    const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
                    if (!base) return null
                    const isDisabled = !isPlayerTurn || Math.max(0, cardCost(card) - combat.nextCardCostReduction) > combat.energy
                    const targeting = cardTargeting(card)
                    const isSelected = selectedCardId === card.id
                    const contribution = contributions.get(card.id)
                    const contributionDescription = contribution && `${contribution.kind} contributes +${contribution.damage} damage`
                    return (
                      <div
                        key={card.id}
                        ref={(element) => {
                          if (element) cardElementRefs.current.set(card.id, element)
                          else cardElementRefs.current.delete(card.id)
                        }}
                        className={`combat-card-wrapper ${isDisabled ? 'is-disabled' : ''} ${isSelected ? 'is-selected' : ''} ${contribution ? `is-contributing contribution-${contribution.kind}` : ''}`}
                        data-card-instance-id={card.id}
                        title={contributionDescription}
                        onPointerDown={(event) => beginCardAim(event, card)}
                      >
                        {targeting === 'all-enemies' && <span className="combat-card-target-label">ALL FOES</span>}
                        <CardDisplay
                          card={card}
                          base={base}
                          deck={combatDeck}
                          isSelected={isSelected}
                          contributionDescription={contributionDescription}
                          onSelect={!isDisabled ? () => selectOrPlayCard(card) : undefined}
                        />
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="empty-hand">Your hand is empty. End your turn to draw again.</p>
              )}
            </div>
          </section>
          {isCombatLogOpen && (
            <aside className="combat-log-overlay" id="combat-log-overlay" aria-label="Combat log">
              <header className="combat-log-header">
                <div>
                  <p className="section-kicker">ENCOUNTER FEED</p>
                  <h2>Combat log</h2>
                </div>
                <button
                  type="button"
                  className="combat-log-close"
                  aria-label="Close combat log"
                  onClick={() => setIsCombatLogOpen(false)}
                >
                  ×
                </button>
              </header>
              <ol className="combat-log-messages" aria-live="polite" ref={combatLogRef}>
                {combat.combatLog.map((entry, index) => {
                  const speaker = combat.enemies.find((enemyState) => entry.startsWith(`${enemyState.name} `))?.name
                  return (
                    <li
                      className={`combat-log-message ${speaker ? 'is-enemy' : 'is-player'} ${index === combat.combatLog.length - 1 ? 'is-latest' : ''}`}
                      key={`${entry}-${index}`}
                    >
                      <span className="combat-log-speaker">{speaker ?? 'You'}</span>
                      <span>{entry}</span>
                    </li>
                  )
                })}
              </ol>
              <p className="ailment-key">Fire damage burns · Physical damage bleeds · Ice damage freezes</p>
            </aside>
          )}
        </>
      )}
    </main>
  )
}

type CardInteractionState =
  | { status: 'idle' }
  | { status: 'selected'; cardId: string }
  | {
      status: 'aiming'
      cardId: string
      origin: { x: number; y: number }
      pointer: { x: number; y: number }
      hoveredTargetId: string | null
      isPointerOverBattlefield: boolean
    }

interface EnemyTargetProps {
  enemy: CombatEnemyState
  isTargetable: boolean
  isHighlighted: boolean
  isHovered: boolean
  isBattlefieldPlayArea: boolean
  onSelect: () => void
}

function EnemyTarget({
  enemy,
  isTargetable,
  isHighlighted,
  isHovered,
  isBattlefieldPlayArea,
  onSelect,
}: EnemyTargetProps) {
  const isDefeated = enemy.health === 0
  const hasBlock = !isDefeated && enemy.block > 0
  const healthPercent = Math.max(0, (enemy.health / enemy.maxHealth) * 100)
  const burnDamage = getEnemyAilmentDamage(enemy, 'burn')
  const burnStartPercent = ((enemy.health - burnDamage) / enemy.maxHealth) * 100
  const burnPercent = (burnDamage / enemy.maxHealth) * 100
  const burnDescription = burnDamage > 0 ? `${burnDamage} burn damage at end of turn` : ''
  const classes = [
    'enemy-panel',
    `enemy-size-${enemy.size}`,
    enemy.position.lane === 'back' ? 'enemy-lane-back' : 'enemy-lane-front',
    isTargetable && isHighlighted ? 'is-valid-target' : '',
    isHovered && isTargetable ? 'is-hovered-target' : '',
    isHovered && !isTargetable ? 'is-invalid-target' : '',
    isDefeated ? 'is-defeated' : '',
  ].filter(Boolean).join(' ')

  return (
    <button
      type="button"
      className={classes}
      data-enemy-target={enemy.instanceId}
      aria-label={`${enemy.name}, position ${enemy.position.slot + 1}, ${isDefeated ? 'defeated' : `health ${enemy.health} of ${enemy.maxHealth}`}${hasBlock ? `, ${enemy.block} block` : ''}${isDefeated ? '' : enemy.intent.type === 'guard' ? ', defending' : `, intent ${describeEnemyIntent(enemy.intent)}`}${burnDescription ? `, ${burnDescription}` : ''}${isTargetable ? ', valid target' : isBattlefieldPlayArea ? ', battlefield play area' : ''}`}
      aria-disabled={(!isTargetable && !isBattlefieldPlayArea) || (isDefeated && !isBattlefieldPlayArea)}
      aria-pressed={isHovered && isTargetable}
      onClick={onSelect}
    >
      <span className="enemy-kind">{enemy.size} · {enemy.position.lane ?? 'front'}</span>
      <span className="enemy-emblem" aria-hidden="true"><span>{isDefeated ? '✧' : '✦'}</span></span>
      <span className="enemy-name">{enemy.name}</span>
      <span className="enemy-description">{enemy.description}</span>
      <span className="enemy-health-row">
        <span>VITALITY</span>
        <span>{enemy.health} / {enemy.maxHealth}</span>
      </span>
      <span className="enemy-health-meter">
        {hasBlock && (
          <svg className="enemy-block-icon" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 1 28 5v9c0 8-6 13-12 17C10 27 4 22 4 14V5L16 1Z" />
            <text x="16" y="20" textAnchor="middle" textLength={enemy.block >= 100 ? 19 : undefined} lengthAdjust="spacingAndGlyphs">{enemy.block}</text>
          </svg>
        )}
        <span
          className={`health-track${hasBlock ? ' is-blocked' : ''}`}
          role="progressbar"
          aria-label={`${enemy.name} health`}
          aria-valuenow={enemy.health}
          aria-valuemin={0}
          aria-valuemax={enemy.maxHealth}
          aria-valuetext={`${enemy.health} of ${enemy.maxHealth} health${burnDescription ? `, ${burnDescription}` : ''}`}
        >
          <span className="health-fill" style={{ width: `${healthPercent}%` }} />
          {burnDamage > 0 && (
            <span className="health-burn-preview" style={{ left: `${burnStartPercent}%`, width: `${burnPercent}%` }} aria-hidden="true" />
          )}
        </span>
      </span>
      {!isDefeated && (
        <span className="enemy-intent">
          <span className="intent-symbol" aria-hidden="true">
            {enemy.intent.type === 'guard' ? '⬡' : enemy.intent.type === 'heavy-attack' ? '✹' : '⚔'}
          </span>
          <span>
            <span className="intent-label">{enemy.intent.type === 'guard' ? 'MOVE' : 'INTENT'}</span>
            <span className="intent-text">{enemy.intent.type === 'guard' ? 'Defending' : describeEnemyIntent(enemy.intent)}</span>
          </span>
        </span>
      )}
      <span className="ailment-list" aria-label={`${enemy.name} ailments`}>
        {enemy.ailments.burn > 0 && <span className="ailment ailment-burn">Burn {enemy.ailments.burn}</span>}
        {enemy.ailments.bleed > 0 && <span className="ailment ailment-bleed">Bleed {enemy.ailments.bleed}</span>}
        {enemy.ailments.freeze > 0 && <span className="ailment ailment-freeze">Frozen</span>}
      </span>
      {isDefeated && <span className="enemy-defeated-label">FALLEN</span>}
    </button>
  )
}

function cardCost(card: CardInstance): number {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) return Number.POSITIVE_INFINITY
  return getModifiedCardStats(base, card).cost
}

export default CombatScreen
