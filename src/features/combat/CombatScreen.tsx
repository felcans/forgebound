import { CARD_BASES, getCardBaseAffixes } from '../../game/cardbase'
import {
  describeCardBaseAffix,
  describeEnemyIntent,
  describeUtilityAffix,
  getModifiedCardStats,
} from '../../game/combat'
import { getEnemyDefinition } from '../../game/enemies'
import { getMapDefinition } from '../../game/maps'
import type { CardAffix, CardInstance, MapRunState } from '../../game/types'
import './CombatScreen.css'

interface CombatScreenProps {
  run: MapRunState
  actionNotice: string
  onPlayCard: (cardId: string) => void
  onEndTurn: () => void
  onAdvance: () => void
  onReturnToMaps: () => void
}

function CombatScreen({
  run,
  actionNotice,
  onPlayCard,
  onEndTurn,
  onAdvance,
  onReturnToMaps,
}: CombatScreenProps) {
  const map = getMapDefinition(run.mapId)
  const encounter = map.encounters[run.encounterIndex]
  const enemy = getEnemyDefinition(run.combat.enemyId)
  const combat = run.combat
  const healthPercent = Math.max(0, (combat.enemyHealth / combat.enemyMaxHealth) * 100)
  const isPlayerTurn = combat.phase === 'player-turn' && run.status === 'active'

  return (
    <main className="combat-screen">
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

      {run.status === 'complete' ? (
        <section className="combat-result" aria-live="polite">
          <span className="result-sigil" aria-hidden="true">✦</span>
          <p className="section-kicker">MAP COMPLETE</p>
          <h1>The march is quiet.</h1>
          <p>You defeated the Warden and crossed {map.name}.</p>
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
        <section className="combat-result" aria-live="polite">
          <span className="result-sigil" aria-hidden="true">✦</span>
          <p className="section-kicker">{encounter.type === 'boss' ? 'BOSS DEFEATED' : 'ENCOUNTER CLEARED'}</p>
          <h1>{enemy.name} has fallen.</h1>
          <p>
            {run.encounterIndex + 1 < map.encounters.length
              ? 'The path continues. Your remaining health carries into the next fight.'
              : 'The final chamber is silent. The map is cleared.'}
          </p>
          <button type="button" className="combat-primary-button" onClick={onAdvance}>
            {run.encounterIndex + 1 < map.encounters.length ? 'Continue the march' : 'Complete map'}
            <span aria-hidden="true">↗</span>
          </button>
        </section>
      ) : (
        <>
          <section className="battlefield" aria-label="Current encounter">
            <div className="battlefield-atmosphere" aria-hidden="true" />
            <article className="enemy-panel">
              <p className="enemy-kind">{encounter.type} · {map.environment}</p>
              <div className="enemy-emblem" aria-hidden="true"><span>✦</span></div>
              <h1>{enemy.name}</h1>
              <p className="enemy-description">{enemy.description}</p>
              <div className="enemy-health-row">
                <span>VITALITY</span>
                <span>{combat.enemyHealth} / {combat.enemyMaxHealth}</span>
              </div>
              <div className="health-track" role="progressbar" aria-label={`${enemy.name} health`} aria-valuenow={combat.enemyHealth} aria-valuemin={0} aria-valuemax={combat.enemyMaxHealth}>
                <span style={{ width: `${healthPercent}%` }} />
              </div>
              {combat.enemyBlock > 0 && <p className="enemy-block">{combat.enemyBlock} enemy block</p>}
              <div className="enemy-intent">
                <span className="intent-symbol" aria-hidden="true">
                  {combat.enemyIntent.type === 'guard' ? '⬡' : combat.enemyIntent.type === 'heavy-attack' ? '✹' : '⚔'}
                </span>
                <span>
                  <span className="intent-label">INTENT</span>
                  <span className="intent-text">{describeEnemyIntent(combat.enemyIntent)}</span>
                </span>
              </div>
              <div className="ailment-list" aria-label="Enemy ailments">
                {combat.enemyAilments.burn > 0 && <span className="ailment ailment-burn">Burn {combat.enemyAilments.burn}</span>}
                {combat.enemyAilments.bleed > 0 && <span className="ailment ailment-bleed">Bleed {combat.enemyAilments.bleed}</span>}
                {combat.enemyAilments.freeze > 0 && <span className="ailment ailment-freeze">Frozen</span>}
              </div>
            </article>
          </section>

          <section className="combat-status-bar" aria-label="Player combat status">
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
            <button type="button" className="end-turn-button" onClick={onEndTurn} disabled={!isPlayerTurn}>
              End turn <span aria-hidden="true">→</span>
            </button>
          </section>

          <section className="combat-lower">
            <div className="hand-section">
              <div className="hand-heading">
                <div>
                  <p className="section-kicker">YOUR HAND <span>—</span> {combat.hand.length} CARDS</p>
                  <h2>Choose your move</h2>
                </div>
                <p className="pile-count">DRAW {combat.drawPile.length} <span>·</span> DISCARD {combat.discardPile.length}</p>
              </div>
              {actionNotice && <p className="combat-action-notice" role="alert">{actionNotice}</p>}
              {combat.hand.length > 0 ? (
                <div className="combat-hand">
                  {combat.hand.map((card) => (
                    <CombatCard
                      card={card}
                      disabled={!isPlayerTurn || Math.max(0, cardCost(card) - combat.nextCardCostReduction) > combat.energy}
                      key={card.id}
                      onPlay={() => onPlayCard(card.id)}
                    />
                  ))}
                </div>
              ) : (
                <p className="empty-hand">Your hand is empty. End your turn to draw again.</p>
              )}
            </div>
            <aside className="combat-log-panel">
              <p className="section-kicker">COMBAT LOG</p>
              <ol aria-live="polite">
                {combat.combatLog.slice(-5).reverse().map((entry, index) => (
                  <li className={index === 0 ? 'latest-log-entry' : ''} key={`${entry}-${index}`}>{entry}</li>
                ))}
              </ol>
              <p className="ailment-key">Fire damage burns · Physical damage bleeds · Ice damage freezes</p>
            </aside>
          </section>
        </>
      )}
    </main>
  )
}

function CombatCard({ card, disabled, onPlay }: { card: CardInstance; disabled: boolean; onPlay: () => void }) {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) return null
  const stats = getModifiedCardStats(base, card)
  const baseEffects = getCardBaseAffixes(base).map((affix) => describeCardBaseAffix(affix, base, stats))
  const modifierEffects = card.affixes.map(describeCardAffix)

  return (
    <button
      type="button"
      className={`combat-card card-element-${base.element}`}
      onClick={onPlay}
      disabled={disabled}
      aria-label={`Play ${card.name}, cost ${stats.cost}`}
    >
      <span className="card-cost">{stats.cost}</span>
      <span className="card-rarity">{card.rarity}</span>
      <span className="combat-card-name">{card.name}</span>
      <span className="combat-card-base">{base.category} · {base.element}</span>
      <span className="combat-card-description">{base.description}</span>
      <span className="combat-card-stats">
        {stats.damage > 0 && <span>DMG {stats.damage}</span>}
        {stats.block > 0 && <span>BLK {stats.block}</span>}
        {base.element === 'lightning' && stats.damage > 0 && <span>BURST +2</span>}
      </span>
      <span className="combat-card-effects">
        {[...baseEffects, ...modifierEffects].map((effect, index) => <span key={`${effect}-${index}`}>{effect}</span>)}
      </span>
    </button>
  )
}

function cardCost(card: CardInstance): number {
  const base = CARD_BASES.find((candidate) => candidate.id === card.baseId)
  if (!base) return Number.POSITIVE_INFINITY
  return getModifiedCardStats(base, card).cost
}

function describeCardAffix(affix: CardAffix): string {
  if (affix.stat === 'utility' && affix.effect) return describeUtilityAffix(affix)
  const sign = affix.value > 0 ? '+' : ''
  return `${affix.name}: ${sign}${affix.value} ${affix.stat}`
}

export default CombatScreen
