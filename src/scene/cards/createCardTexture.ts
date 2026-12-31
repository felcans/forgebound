import { CanvasTexture, SRGBColorSpace } from 'three'
import type { CardBaseDefinition, CardInstance } from '../../game/types'
import type { ModifiedCardStats } from '../../game/combat'
import { ELEMENT_ACCENTS, type CardVisualConfig } from './cardVisualConfig'

const TEXTURE_WIDTH = 512
const TEXTURE_HEIGHT = 768

export function createCardTexture(
  card: CardInstance,
  base: CardBaseDefinition,
  stats: ModifiedCardStats,
  visual: CardVisualConfig,
): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = TEXTURE_WIDTH
  canvas.height = TEXTURE_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Unable to create the 3D card artwork canvas.')

  const accent = base.element ? ELEMENT_ACCENTS[base.element] : visual.accentColor
  const background = context.createLinearGradient(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)
  background.addColorStop(0, '#172238')
  background.addColorStop(0.52, '#10192a')
  background.addColorStop(1, '#080d18')
  context.fillStyle = background
  context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT)

  drawFrame(context, visual)
  drawHeading(context, card, base, visual)
  drawCelestialArtwork(context, accent, visual.ornamentScale)
  drawDescription(context, base.description, card.affixes.map((affix) => affix.name))
  drawStatistics(context, stats, accent)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function drawFrame(context: CanvasRenderingContext2D, visual: CardVisualConfig): void {
  context.strokeStyle = visual.frameColor
  context.lineWidth = 3
  context.strokeRect(10, 10, TEXTURE_WIDTH - 20, TEXTURE_HEIGHT - 20)
  context.globalAlpha = 0.62
  context.lineWidth = 1
  context.strokeRect(21, 21, TEXTURE_WIDTH - 42, TEXTURE_HEIGHT - 42)
  context.globalAlpha = 1

  const corners: Array<[number, number, number]> = [
    [35, 35, 1],
    [TEXTURE_WIDTH - 35, 35, 1],
    [35, TEXTURE_HEIGHT - 35, -1],
    [TEXTURE_WIDTH - 35, TEXTURE_HEIGHT - 35, -1],
  ]
  context.strokeStyle = visual.accentColor
  context.lineWidth = 2
  for (const [x, y, direction] of corners) {
    context.beginPath()
    context.moveTo(x, y + 22 * direction)
    context.lineTo(x, y)
    context.lineTo(x + (x < TEXTURE_WIDTH / 2 ? 22 : -22), y)
    context.stroke()
  }
}

function drawHeading(
  context: CanvasRenderingContext2D,
  card: CardInstance,
  base: CardBaseDefinition,
  visual: CardVisualConfig,
): void {
  context.textAlign = 'center'
  context.fillStyle = '#e8e4da'
  context.font = card.name.length > 27 ? '25px Georgia, serif' : '32px Georgia, serif'
  drawWrappedText(context, card.name, TEXTURE_WIDTH / 2, 78, 410, 34, 2)

  context.fillStyle = visual.accentColor
  context.font = '15px "Segoe UI", Arial, sans-serif'
  context.letterSpacing = '3px'
  const heading = base.element
    ? `${base.category.toUpperCase()}  ·  ${base.element.toUpperCase()}`
    : base.category.toUpperCase()
  context.fillText(heading, TEXTURE_WIDTH / 2, 148)
  context.letterSpacing = '0px'

  context.textAlign = 'right'
  context.fillStyle = '#9ba8ba'
  context.font = '13px "Segoe UI", Arial, sans-serif'
  context.fillText(card.rarity.toUpperCase(), TEXTURE_WIDTH - 42, 48)
}

function drawCelestialArtwork(
  context: CanvasRenderingContext2D,
  accent: string,
  ornamentScale: number,
): void {
  const centerX = TEXTURE_WIDTH / 2
  const centerY = 350
  const radius = 108 * ornamentScale
  const glow = context.createRadialGradient(centerX, centerY, 8, centerX, centerY, radius * 1.65)
  glow.addColorStop(0, `${accent}55`)
  glow.addColorStop(1, `${accent}00`)
  context.fillStyle = glow
  context.fillRect(centerX - radius * 1.7, centerY - radius * 1.7, radius * 3.4, radius * 3.4)

  context.save()
  context.translate(centerX, centerY)
  context.strokeStyle = accent
  context.globalAlpha = 0.76
  context.lineWidth = 2
  context.beginPath()
  context.arc(0, 0, radius, 0, Math.PI * 2)
  context.arc(0, 0, radius * 0.72, 0, Math.PI * 2)
  context.stroke()

  for (let point = 0; point < 8; point += 1) {
    const angle = (Math.PI * 2 * point) / 8
    const innerRadius = point % 2 === 0 ? radius * 0.2 : radius * 0.46
    context.beginPath()
    context.moveTo(Math.cos(angle) * innerRadius, Math.sin(angle) * innerRadius)
    context.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
    context.stroke()
    context.beginPath()
    context.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 4, 0, Math.PI * 2)
    context.fillStyle = '#e8ddc0'
    context.fill()
  }

  context.rotate(Math.PI / 4)
  context.globalAlpha = 0.48
  context.lineWidth = 1
  context.strokeRect(-radius * 0.52, -radius * 0.52, radius * 1.04, radius * 1.04)
  context.restore()

  context.globalAlpha = 1
  context.fillStyle = '#e8ddc0'
  context.beginPath()
  context.arc(centerX, centerY, 5, 0, Math.PI * 2)
  context.fill()
}

function drawDescription(
  context: CanvasRenderingContext2D,
  description: string,
  affixes: string[],
): void {
  context.textAlign = 'center'
  context.fillStyle = '#d7c08a'
  context.font = '14px "Segoe UI", Arial, sans-serif'
  context.fillText('✦', TEXTURE_WIDTH / 2, 514)

  context.fillStyle = '#e0ded7'
  context.font = '19px Georgia, serif'
  drawWrappedText(context, description, TEXTURE_WIDTH / 2, 552, 414, 25, 2)

  if (affixes.length > 0) {
    context.fillStyle = '#a9b5c5'
    context.font = '14px "Segoe UI", Arial, sans-serif'
    context.fillText(affixes.slice(0, 2).join('  ·  '), TEXTURE_WIDTH / 2, 625, 414)
  }
}

function drawStatistics(
  context: CanvasRenderingContext2D,
  stats: ModifiedCardStats,
  accent: string,
): void {
  const baseline = 704
  context.strokeStyle = accent
  context.globalAlpha = 0.72
  context.beginPath()
  context.moveTo(45, 654)
  context.lineTo(TEXTURE_WIDTH - 45, 654)
  context.stroke()
  context.globalAlpha = 1

  context.textAlign = 'center'
  context.fillStyle = '#e8e4da'
  context.font = '20px "Segoe UI", Arial, sans-serif'
  const statistics = [`COST  ${stats.cost}`]
  if (stats.damage > 0) statistics.push(`DMG  ${stats.damage}`)
  if (stats.block > 0) statistics.push(`BLK  ${stats.block}`)
  const spacing = 420 / statistics.length
  statistics.forEach((value, index) => {
    context.fillText(value, 46 + spacing * (index + 0.5), baseline)
  })
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): void {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  let truncated = false

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line)
      line = word
      if (lines.length === maxLines) {
        truncated = true
        break
      }
    } else {
      line = candidate
    }
  }
  if (lines.length < maxLines && line) lines.push(line)

  if (truncated && lines.length > 0) {
    const lastLineIndex = lines.length - 1
    let lastLine = lines[lastLineIndex]
    while (lastLine && context.measureText(`${lastLine}…`).width > maxWidth) {
      lastLine = lastLine.slice(0, -1)
    }
    lines[lastLineIndex] = `${lastLine.trimEnd()}…`
  }

  lines.forEach((value, index) => context.fillText(value, centerX, startY + lineHeight * index, maxWidth))
}
