import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Forge from './ForgeScreen'

describe('Forge development utilities', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it.each([
    [true, true],
    [false, false],
  ])('renders utilities in development: %s', (development, visible) => {
    vi.stubEnv('DEV', development)
    vi.stubGlobal('window', {
      localStorage: { getItem: () => null, setItem: () => {} },
    })

    const html = renderToStaticMarkup(<Forge onReturnToTitle={() => {}} />)

    expect(html.includes('Dev utilities')).toBe(visible)
    expect(html.includes('Generate random card')).toBe(visible)
    expect(html.includes('Restore starter collection')).toBe(visible)
    expect(html.includes('Reset crafting material')).toBe(visible)
    expect(html.includes('aria-label="Add Dawnglint Cut to collection"')).toBe(visible)
    if (visible) {
      expect(html).toContain('<details class="forge-utilities">')
      expect(html).toContain('<summary class="forge-utilities-toggle">')
    }
  })
})
