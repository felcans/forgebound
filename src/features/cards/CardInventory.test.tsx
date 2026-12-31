import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CardInventory from './CardInventory'

describe('CardInventory thumbnails', () => {
  it('uses the corresponding shared art panel without element icons', () => {
    const html = renderToStaticMarkup(<CardInventory />)

    for (const [name, panel] of [
      ['Dawnglint Cut', '1-0'],
      ['Veil of Rime', '0-2'],
      ['The Farwood Answer', '2-2'],
    ]) {
      expect(html).toContain(
        `<span class="mini-card-art" aria-hidden="true"><span class="mini-card-art-image card-art-panel-${panel}"></span></span><span class="inventory-base-copy"><strong>${name}</strong>`,
      )
    }
  })
})
