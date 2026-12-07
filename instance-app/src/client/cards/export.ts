import { cardFormats, fonts } from '../tokens'
import type { CardFormat } from '../tokens'
import { cardTitle, drawCard } from './render'
import type { CardInput } from './render'
import type { RobotAssets } from './robot'

// Fonts are bundled with the page; wait for them so the PNG never falls back to a system font.
export async function loadCardFonts(): Promise<void> {
    const fontSet = (document as Document & { fonts?: FontFaceSet }).fonts
    if (!fontSet) return
    const wanted = [`700 40px ${fonts.display}`, `400 40px ${fonts.mono}`, `700 40px ${fonts.mono}`]
    await Promise.all(wanted.map((font) => fontSet.load(font, 'Builder Recap 0123456789')))
    await fontSet.ready
}

export function paintCard(canvas: HTMLCanvasElement, input: CardInput, format: CardFormat, robots?: RobotAssets) {
    const { width, height } = cardFormats[format]
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) drawCard(ctx, input, format, robots)
}

export async function downloadCard(input: CardInput, format: CardFormat, robots?: RobotAssets): Promise<void> {
    await loadCardFonts()
    const canvas = document.createElement('canvas')
    paintCard(canvas, input, format, robots)
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('Could not render the card.')
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `builder-recap-${input.year}-${cardTitle(input.type).toLowerCase().replace(/\s+/g, '-')}-${format}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
}
