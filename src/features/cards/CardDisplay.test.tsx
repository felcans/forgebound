import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CARD_BASES } from '../../game/cardbase'
import { createStarterState } from '../../game/catalog'
import type { CardAffix } from '../../game/types'
import { CardDisplay } from './CardDisplay'

const base = CARD_BASES.find((candidate) => candidate.id === 'iron-focus')!
const card = createStarterState(() => 0).cards.find((candidate) => candidate.baseId === 'iron-focus')!

describe('CardDisplay stats', () => {
  it('shows the base name without a modified-name heading while retaining the selection label', () => {
    const html = renderToStaticMarkup(
      <CardDisplay base={base} card={{ ...card, name: 'Modified Card Name' }} onSelect={() => {}} />,
    )

    expect(html).toContain(`<p class="large-card-base">${base.name}</p>`)
    expect(html).not.toContain('<h3>')
    expect(html).toContain('aria-label="Select Modified Card Name"')
  })

  it('shows rolled utility values on cards and ranges on unowned previews', () => {
    const owned = renderToStaticMarkup(<CardDisplay base={base} card={{ ...card, baseUtility: 2 }} />)
    expect(owned).toContain('Draw 2 cards.')
    expect(owned).toContain('aria-label="Draw 2 cards"')

    const preview = renderToStaticMarkup(<CardDisplay base={base} card={card} basePreview />)
    expect(preview).toContain('Draw 1 to 2 cards.')
    expect(preview).toContain('aria-label="Draw 1 to 2 cards"')
  })

  it('shows the block range for an unowned defense base', () => {
    const defense = CARD_BASES.find((candidate) => candidate.id === 'frost-wall')!
    const preview = renderToStaticMarkup(
      <CardDisplay base={defense} card={{ ...card, baseBlock: defense.blockRange.minValue }} basePreview />,
    )
    expect(preview).toContain('Gain 3 to 9 block.')
    expect(preview).toContain('aria-label="Block 3 to 9"')
  })

  it('displays Incinerate rolled damage and its bonus from the combat deck', () => {
    const incinerate = CARD_BASES.find((candidate) => candidate.id === 'incinerate')!
    const incinerateCard = {
      ...card,
      baseId: incinerate.id,
      baseDamage: 2,
      affixes: [{ definitionId: 'keen', name: 'Star-sighted', type: 'prefix' as const, stat: 'damage' as const, value: 3 }],
    }
    const kindled: CardAffix = {
      definitionId: 'kindled', name: 'Kindled', type: 'prefix', stat: 'utility', value: 1, effect: 'kindled',
    }
    const deck = [
      incinerateCard,
      { ...card, id: 'kindled-1', affixes: [kindled] },
      { ...card, id: 'kindled-2', affixes: [kindled] },
    ]

    const html = renderToStaticMarkup(<CardDisplay base={incinerate} card={incinerateCard} deck={deck} />)

    expect(html).toContain('Deal 2 fire damage.')
    expect(html).toContain('Deal 2 extra damage for each Kindled card in your deck.')
    expect(html).toMatch(/aria-label="Attack 9"[^]*?<b>9<\/b>/)
  })

  it('shows the damage range for an unowned Incinerate base preview', () => {
    const incinerate = CARD_BASES.find((candidate) => candidate.id === 'incinerate')!
    const preview = { ...card, baseId: incinerate.id, baseDamage: 1, affixes: [] }
    const html = renderToStaticMarkup(<CardDisplay base={incinerate} card={preview} basePreview />)

    expect(html).toContain('Deal 1 to 3 fire damage.')
    expect(html).toMatch(/aria-label="Attack 1 to 3"[^]*?<b>1–3<\/b>/)
  })

  it('shows Engulf’s rolled burn and its range in the base preview', () => {
    const engulf = CARD_BASES.find((candidate) => candidate.id === 'engulf')!
    const engulfCard = { ...card, baseId: engulf.id, baseDamage: 0, baseBlock: 0, baseUtility: 4, affixes: [] }
    const owned = renderToStaticMarkup(<CardDisplay base={engulf} card={engulfCard} />)
    const preview = renderToStaticMarkup(<CardDisplay base={engulf} card={engulfCard} basePreview />)

    expect(owned).toContain('Add 4 burn to all enemies already burning.')
    expect(preview).toContain('Add 3 to 5 burn to all enemies already burning.')
  })

  it('describes Ignite without a rolled damage value', () => {
    const ignite = CARD_BASES.find((candidate) => candidate.id === 'ignite')!
    const igniteCard = { ...card, baseId: ignite.id, baseDamage: 0, baseBlock: 0, baseUtility: 0, affixes: [] }
    const html = renderToStaticMarkup(<CardDisplay base={ignite} card={igniteCard} basePreview />)

    expect(html).toContain("Deal each enemy&#x27;s burn as damage, ignoring block, then remove its burn.")
    expect(html).toContain('<span class="card-cost">2</span>')
  })

  it.each(['fire', 'ice', 'lightning', 'summon', 'physical'] as const)(
    'applies the %s element color class to the element label',
    (element) => {
      const html = renderToStaticMarkup(<CardDisplay base={{ ...base, element, category: 'Attack' }} card={card} />)

      expect(html).toContain(`<span class="element-${element}">${element}</span> · Attack`)
    },
  )

  it.each(['Defense', 'Utility'] as const)('hides the element for %s cards', (category) => {
    const html = renderToStaticMarkup(<CardDisplay base={{ ...base, category, element: 'physical' }} card={card} />)

    expect(html).toContain(`<span class="element-label">${category}</span>`)
    expect(html).not.toContain('class="element-physical"')
  })

  it('keeps the element for spells and hides the base description', () => {
    const spell = { ...base, category: 'Spell' as const, element: 'physical' as const }
    const html = renderToStaticMarkup(<CardDisplay base={spell} card={card} />)

    expect(html).toContain('<span class="element-physical">physical</span> · Spell')
    expect(html).not.toContain(spell.description)
    expect(html).toContain(spell.name)
    expect(html).toContain('Draw 1 card.')
  })

  it('displays base values separately from the combined damage and block totals', () => {
    const affixes: CardAffix[] = [
      { definitionId: 'damage', name: 'Damage', type: 'prefix', stat: 'damage', value: 3 },
      { definitionId: 'block', name: 'Block', type: 'suffix', stat: 'block', value: 3 },
    ]
    const html = renderToStaticMarkup(
      <CardDisplay base={{ ...base, element: 'physical', damageRange: { minValue: 11, maxValue: 17 }, blockRange: { minValue: 11, maxValue: 17 } }} card={{ ...card, baseDamage: 14, baseBlock: 14, affixes }} />,
    )

    expect(html).toContain('Deal 14 physical damage.')
    expect(html).toContain('Gain 14 block.')
    expect(html).toMatch(/aria-label="Attack 17"[^]*?<b>17<\/b>/)
    expect(html).toMatch(/aria-label="Block 17"[^]*?<b>17<\/b>/)
  })

  it('renders elementless cards without an element class or damage label', () => {
    const html = renderToStaticMarkup(<CardDisplay base={{ ...base, damageRange: { minValue: 1, maxValue: 7 } }} card={{ ...card, baseDamage: 4 }} />)

    expect(html).toContain('<span class="element-label">Utility</span>')
    expect(html).toContain('Deal 4 damage.')
    expect(html).not.toContain('art-null')
    expect(html).not.toContain('element-null')
  })

  it('does not count the same modifier twice when displaying an existing base', () => {
    const attack = CARD_BASES.find((candidate) => candidate.id === 'kiln-rhythm')!
    const affixes: CardAffix[] = [
      { definitionId: 'keen', name: 'Star-sighted', type: 'prefix', stat: 'damage', value: 3 },
    ]
    const html = renderToStaticMarkup(<CardDisplay base={attack} card={{ ...card, baseDamage: 11, affixes }} />)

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
      <CardDisplay base={{ ...base, damageRange: { minValue: 1, maxValue: 7 }, blockRange: { minValue: 1, maxValue: 4 } }} card={{ ...card, baseDamage: 4, baseBlock: 1, affixes }} />,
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
        base={{ ...base, baseAffixes: [{ type: 'utility', effect: 'draw-if-empty-hand' }] }}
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
      <CardDisplay base={{ ...base, baseAffixes: [] }} card={{ ...card, baseDamage: 0, baseBlock: 0, affixes: [] }} />,
    )

    expect(html).not.toContain('class="card-stats"')
  })
})
