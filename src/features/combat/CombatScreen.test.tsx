import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createStarterState } from '../../game/catalog'
import { endTurn, playCard } from '../../game/combat'
import { startMapRun, updateMapRunCombat } from '../../game/mapRun'
import { MAPS } from '../../game/maps'
import type { MapRunState } from '../../game/types'
import CombatScreen from './CombatScreen'

function renderCombat(run: MapRunState) {
  return renderToStaticMarkup(
    <CombatScreen
      run={run}
      actionNotice=""
      onPlayCard={() => {}}
      onEndTurn={() => {}}
      onChooseReward={() => {}}
      onReturnToMaps={() => {}}
    />,
  )
}

describe('combat rewards', () => {
  it('displays three selectable rewards with their rarities and temporary status', () => {
    const started = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    const run = updateMapRunCombat(started, { ...started.combat, phase: 'victory' }, () => 0.65)
    const html = renderCombat(run)

    expect(html.match(/class="combat-reward-option"/g)).toHaveLength(3)
    expect(html.match(/class="rarity-label rarity-magic"/g)).toHaveLength(3)
    expect(html).toContain('Reward cards are temporary')
    for (const card of run.rewards!) expect(html).toContain(`Choose ${card.name}`)
  })
})

describe('enemy block display', () => {
  it('shows current block on the shield and in the enemy label without changing health', () => {
    const run = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    run.combat.enemies[0].health = 7
    run.combat.enemies[0].block = 123
    const html = renderCombat(run)

    expect(html).toContain('health 7 of 14, 123 block')
    expect(html).toContain('class="health-track is-blocked"')
    expect(html).toContain('aria-valuenow="7"')
    expect(html).toContain('width:50%')
    expect(html).toMatch(/class="enemy-block-icon"[^]*?<text[^>]*textLength="19"[^>]*>123<\/text>/)
  })

  it('shows block when a guard move starts and removes it when consumed or the turn ends', () => {
    const run = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    expect(renderCombat(run)).not.toContain('health-track is-blocked')
    const firstTurn = endTurn(run.combat, () => 0.5)
    const guardTurn = endTurn(firstTurn, () => 0.5)
    const guardHtml = renderCombat({ ...run, combat: guardTurn })
    expect(guardHtml).toContain('health 14 of 14, 2 block, defending')
    expect(guardHtml).toContain('class="health-track is-blocked"')
    expect(guardHtml).not.toContain('intent Gain 2 block')

    const attack = run.deck.find((card) => card.baseId === 'ember-strike')!
    const played = playCard({ ...guardTurn, hand: [attack] }, attack.id, guardTurn.enemies[0].instanceId)
    expect(played.ok).toBe(true)
    if (!played.ok) return
    const afterAttack = renderCombat({ ...run, combat: played.state })
    expect(afterAttack).toContain('health 12 of 14, defending')
    expect(afterAttack.match(/class="enemy-block-icon"/g)).toHaveLength(2)

    const nextTurn = endTurn(played.state, () => 0.5)
    const nextHtml = renderCombat({ ...run, combat: nextTurn })
    expect(nextHtml).toContain('health 10 of 14, intent Attack for 3')
    expect(nextHtml).not.toContain('health-track is-blocked')
    expect(nextHtml).not.toContain('enemy-block-icon')
  })
})
