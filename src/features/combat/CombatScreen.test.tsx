import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createStarterState } from '../../game/catalog'
import { startMapRun, updateMapRunCombat } from '../../game/mapRun'
import { MAPS } from '../../game/maps'
import CombatScreen from './CombatScreen'

describe('combat rewards', () => {
  it('displays three selectable rewards with their rarities and temporary status', () => {
    const started = startMapRun(MAPS[0].id, createStarterState(() => 0).cards, () => 0)
    const run = updateMapRunCombat(started, { ...started.combat, phase: 'victory' }, () => 0.65)
    const html = renderToStaticMarkup(
      <CombatScreen
        run={run}
        actionNotice=""
        onPlayCard={() => {}}
        onEndTurn={() => {}}
        onChooseReward={() => {}}
        onReturnToMaps={() => {}}
      />,
    )

    expect(html.match(/class="combat-reward-option"/g)).toHaveLength(3)
    expect(html.match(/class="rarity-label rarity-magic"/g)).toHaveLength(3)
    expect(html).toContain('Reward cards are temporary')
    for (const card of run.rewards!) expect(html).toContain(`Choose ${card.name}`)
  })
})
