import { describe, it, expect } from 'vitest'
import { getCardArtClassName } from './cardArtMapping'
import type { CardBaseDefinition } from './types'

describe('cardArtMapping', () => {
  it('maps fire spells to top-left panel', () => {
    const card: CardBaseDefinition = {
      id: 'ember-psalm',
      name: 'Canticle of Sparks',
      category: 'Spell',
      element: 'fire',
      cost: 2,
      damageRange: { minValue: 8, maxValue: 8 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A low refrain gathers sparks into a sweeping arc.',
      itemLevel: 3,
      tags: ['spell', 'fire', 'ritual'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-0-0')
  })

  it('maps fire attacks to top-center panel', () => {
    const card: CardBaseDefinition = {
      id: 'cinderhook',
      name: 'Cinderwake Hook',
      category: 'Attack',
      element: 'fire',
      cost: 1,
      damageRange: { minValue: 8, maxValue: 8 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A hooked blade drags a bright scar across the battlefield.',
      itemLevel: 2,
      tags: ['attack', 'fire', 'blade'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-1-0')
  })

  it('maps lightning spells to top-right panel', () => {
    const card: CardBaseDefinition = {
      id: 'blueflash-index',
      name: 'Index of the Ninth Bolt',
      category: 'Spell',
      element: 'lightning',
      cost: 3,
      damageRange: { minValue: 12, maxValue: 12 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A rapid sequence of runes releases one concentrated bolt.',
      itemLevel: 7,
      tags: ['spell', 'lightning', 'ritual'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-2-0')
  })

  it('maps lightning attacks to middle-left panel', () => {
    const card: CardBaseDefinition = {
      id: 'volt-harrow',
      name: 'Stormhook Arc',
      category: 'Attack',
      element: 'lightning',
      cost: 1,
      damageRange: { minValue: 8, maxValue: 8 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A hooked current tears through a line of exposed armor.',
      itemLevel: 2,
      tags: ['attack', 'lightning', 'blade'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-0-1')
  })

  it('maps ice spells to middle-center panel', () => {
    const card: CardBaseDefinition = {
      id: 'hush-of-the-cairn',
      name: 'Cairn of Silent Snow',
      category: 'Spell',
      element: 'ice',
      cost: 2,
      damageRange: { minValue: 8, maxValue: 8 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A winter hush settles over the stones and nearby foes.',
      itemLevel: 3,
      tags: ['spell', 'ice', 'utility'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-1-1')
  })

  it('maps ice attacks to middle-right panel', () => {
    const card: CardBaseDefinition = {
      id: 'whiteout-brand',
      name: "Winter's Mark",
      category: 'Attack',
      element: 'ice',
      cost: 2,
      damageRange: { minValue: 10, maxValue: 10 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A frost-bright strike leaves its target slow to answer.',
      itemLevel: 4,
      tags: ['attack', 'ice', 'spear'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-2-1')
  })

  it('maps defense cards to bottom-left panel', () => {
    const card: CardBaseDefinition = {
      id: 'frost-wall',
      name: 'Veil of Rime',
      category: 'Defense',
      element: null,
      cost: 1,
      damageRange: { minValue: 0, maxValue: 0 },
      blockRange: { minValue: 6, maxValue: 6 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'Draw a sheet of winter between you and harm.',
      itemLevel: 1,
      tags: ['defense', 'ice', 'ward'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-0-2')
  })

  it('maps utility cards to bottom-center panel', () => {
    const card: CardBaseDefinition = {
      id: 'iron-focus',
      name: 'Stillhand Discipline',
      category: 'Utility',
      element: null,
      cost: 0,
      damageRange: { minValue: 0, maxValue: 0 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A breath held steady. A hand that does not shake.',
      itemLevel: 1,
      tags: ['utility', 'physical', 'blade'],
      baseAffixes: [{ type: 'utility', effect: 'draw' }],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-1-2')
  })

  it('maps summon/physical spells to bottom-right panel', () => {
    const card: CardBaseDefinition = {
      id: 'howlkeepers-call',
      name: 'Chorus of the Wild',
      category: 'Spell',
      element: 'summon',
      cost: 2,
      damageRange: { minValue: 8, maxValue: 8 },
      blockRange: { minValue: 0, maxValue: 0 },
      utilityRange: { minValue: 0, maxValue: 0 },
      description: 'A distant chorus answers and lends its force to the spell.',
      itemLevel: 3,
      tags: ['spell', 'minion', 'summon'],
    }
    expect(getCardArtClassName(card)).toBe('card-art-panel-2-2')
  })
})
