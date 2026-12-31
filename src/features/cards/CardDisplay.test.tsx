import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CARD_BASES } from '../../game/cardbase'
import { createStarterState } from '../../game/catalog'
import type { CardAffix } from '../../game/types'
import { CardDisplay } from './CardDisplay'

const base = CARD_BASES.find((candidate) => candidate.id === 'iron-focus')!
const card = createStarterState().cards[0]

describe('CardDisplay stats', () => {
  it('displays base values separately from the combined damage and block totals', () => {
    const affixes: CardAffix[] = [
      { definitionId: 'damage', name: 'Damage', type: 'prefix', stat: 'damage', value: 3 },
      { definitionId: 'block', name: 'Block', type: 'suffix', stat: 'block', value: 3 },
    ]
    const html = renderToStaticMarkup(
      <CardDisplay base={{ ...base, damage: 14, block: 14 }} card={{ ...card, affixes }} />,
    )

    expect(html).toContain('Deal 14 physical damage.')
    expect(html).toContain('Gain 14 block.')
    expect(html).toMatch(/aria-label="Attack 17"[^]*?<b>17<\/b>/)
    expect(html).toMatch(/aria-label="Block 17"[^]*?<b>17<\/b>/)
  })

  it('does not count the same modifier twice when displaying an existing base', () => {
    const attack = CARD_BASES.find((candidate) => candidate.id === 'kiln-rhythm')!
    const affixes: CardAffix[] = [
      { definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 },
    ]
    const html = renderToStaticMarkup(<CardDisplay base={attack} card={{ ...card, affixes }} />)

    expect(html).toContain('Deal 11 fire damage.')
    expect(html).toMatch(/aria-label="Attack 14"[^]*?<b>14<\/b>/)
  })

  it('shows combined damage, block, and unconditional draw without energy', () => {
    const affixes: CardAffix[] = [
      { definitionId: 'damage', name: 'Damage', type: 'prefix', stat: 'damage', value: 3 },
      { definitionId: 'block', name: 'Block', type: 'suffix', stat: 'block', value: 2 },
      { definitionId: 'draw', name: 'Draw', type: 'prefix', stat: 'utility', value: 2, effect: 'draw' },
    ]
    const html = renderToStaticMarkup(
      <CardDisplay base={{ ...base, damage: 4, block: 1 }} card={{ ...card, affixes }} />,
    )

    expect(html).toContain('aria-label="Attack 7"')
    expect(html).toContain('aria-label="Block 3"')
    expect(html).toContain('aria-label="Draw 3 cards"')
    expect(html).not.toContain('ENERGY')
  })

  it('labels conditional and scaling draw amounts separately', () => {
    const affixes: CardAffix[] = [
      { definitionId: 'small', name: 'Small hand', type: 'prefix', stat: 'utility', value: 2, effect: 'draw-if-small-hand' },
      { definitionId: 'kill', name: 'Defeat', type: 'suffix', stat: 'utility', value: 1, effect: 'draw-if-kill' },
      { definitionId: 'played', name: 'Played', type: 'prefix', stat: 'utility', value: 1, effect: 'draw-per-card-played' },
    ]
    const html = renderToStaticMarkup(
      <CardDisplay
        base={{ ...base, baseAffixes: [{ type: 'utility', effect: 'draw-if-empty-hand', value: 1 }] }}
        card={{ ...card, affixes }}
      />,
    )

    expect(html).toContain('aria-label="Draw 1 card if hand empty"')
    expect(html).toContain('aria-label="Draw 2 cards if hand ≤ 2"')
    expect(html).toContain('aria-label="Draw 1 card on defeat"')
    expect(html).toContain('aria-label="Draw 1 card per card played"')
    expect(html).not.toContain('aria-label="Draw 5 cards"')
  })

  it('omits the stats section when all values are zero', () => {
    const html = renderToStaticMarkup(
      <CardDisplay base={{ ...base, baseAffixes: [] }} card={{ ...card, affixes: [] }} />,
    )

    expect(html).not.toContain('class="card-stats"')
  })
})
