import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createStarterState } from '../../game/catalog'
import { endTurn, playCard } from '../../game/combat'
import { generateBaseCard } from '../../game/crafting'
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

describe('enemy burn preview', () => {
  it('updates the burn preview when Engulf increases an existing burn', () => {
    const starter = createStarterState(() => 0)
    const card = generateBaseCard(starter, 'engulf', () => 0.5)
    const run = startMapRun(MAPS[0].id, starter.cards, () => 0)
    run.combat.hand = [card]
    run.combat.enemies[0].ailments.burn = 2
    const played = playCard(run.combat, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    const html = renderCombat({ ...run, combat: played.state })
    expect(html).toContain('14 of 14 health, 6 burn damage at end of turn')
    expect(html).toContain(`class="health-burn-preview" style="left:${8 / 14 * 100}%;width:${6 / 14 * 100}%"`)
  })

  it('removes the burn preview after Ignite consumes burn', () => {
    const starter = createStarterState(() => 0)
    const card = generateBaseCard(starter, 'ignite', () => 0)
    const run = startMapRun(MAPS[0].id, starter.cards, () => 0)
    run.combat.hand = [card]
    run.combat.enemies[0].ailments.burn = 6
    run.combat.enemies[0].block = 7
    const played = playCard(run.combat, card.id)

    expect(played.ok).toBe(true)
    if (!played.ok) return
    const html = renderCombat({ ...run, combat: played.state })
    expect(html).toContain('8 of 14 health')
    expect(html).toContain('class="health-track is-blocked"')
    expect(html).not.toContain('health-burn-preview')
  })

  it('marks the health that burn will remove and updates after the turn', () => {
    const run = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    const enemy = run.combat.enemies[0]
    enemy.health = 7
    enemy.ailments.burn = 2
    const html = renderCombat(run)

    expect(html).toContain('aria-valuenow="7"')
    expect(html).toContain('7 of 14 health, 2 burn damage at end of turn')
    expect(html).toContain(`class="health-burn-preview" style="left:${5 / 14 * 100}%;width:${2 / 14 * 100}%"`)
    expect(html.match(/class="health-burn-preview"/g)).toHaveLength(1)

    const nextTurn = endTurn(run.combat, () => 0.5)
    expect(nextTurn.enemies[0].health).toBe(5)
    expect(renderCombat({ ...run, combat: nextTurn })).toContain('5 of 14 health, 1 burn damage at end of turn')
  })

  it('previews lethal burn through block without extending beyond remaining health', () => {
    const run = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    const enemy = run.combat.enemies[0]
    enemy.health = 2
    enemy.block = 9
    enemy.ailments.burn = 5
    const html = renderCombat(run)

    expect(html).toContain('class="health-track is-blocked"')
    expect(html).toContain('2 of 14 health, 2 burn damage at end of turn')
    expect(html).toContain(`class="health-burn-preview" style="left:0%;width:${2 / 14 * 100}%"`)
    expect(endTurn(run.combat, () => 0.5).enemies[0].health).toBe(0)
  })

  it('displays and previews burn stacks up to the new cap', () => {
    const run = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    const enemy = run.combat.enemies[0]
    enemy.maxHealth = 1500
    enemy.health = 1500
    enemy.block = 9
    enemy.ailments.burn = 999
    const html = renderCombat(run)

    expect(html).toContain('Burn 999')
    expect(html).toContain('1500 of 1500 health, 999 burn damage at end of turn')
    expect(html).toContain('class="health-track is-blocked"')
    expect(html).toContain(`class="health-burn-preview" style="left:${501 / 1500 * 100}%;width:${999 / 1500 * 100}%"`)
  })

  it('does not show a preview without burn or for a defeated enemy', () => {
    const run = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    expect(renderCombat(run)).not.toContain('health-burn-preview')
    run.combat.enemies[0].health = 0
    run.combat.enemies[0].ailments.burn = 2
    expect(renderCombat(run)).not.toContain('health-burn-preview')
  })
})
