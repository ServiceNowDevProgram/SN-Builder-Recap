// Design tokens: colors, type scale, spacing and motion. One file, used by the UI and by the PNG cards.
// PLACEHOLDER: the palette values below are close approximations of the direction (near-black, acid green,
// violet, pale lilac, lime). The maintainer supplies the exact values; change them here only.
export const palette = {
    black: '#050507', // PLACEHOLDER
    ink: '#0B0B10', // PLACEHOLDER
    panel: '#12121A', // PLACEHOLDER
    line: '#2A2A38', // PLACEHOLDER
    acid: '#C6FF3A', // PLACEHOLDER acid green
    violet: '#8A5CFF', // PLACEHOLDER
    lilac: '#DCD2FF', // PLACEHOLDER pale lilac
    lime: '#A6F23C', // PLACEHOLDER lime accent
    text: '#F2F2F7', // PLACEHOLDER
    muted: '#9A9AAE', // PLACEHOLDER
    footerText: '#DAD7EC' // PLACEHOLDER, near-white so the small footer lines stay readable
}

export const fonts = {
    display: "'Unbounded', 'Arial Black', sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace"
}

export const type = { micro: 22, label: 28, body: 38, title: 84, hero: 190 }
export const spacing = { page: 72, gap: 36 }
export const motion = { fast: 160, normal: 320, slow: 640, card: 2000 }

export const cardFormats = {
    story: { width: 1080, height: 1920 },
    square: { width: 1080, height: 1080 }
}
export type CardFormat = keyof typeof cardFormats

export function cssVariables(): string {
    return `:root{--black:${palette.black};--ink:${palette.ink};--panel:${palette.panel};--line:${palette.line};--acid:${palette.acid};--violet:${palette.violet};--lilac:${palette.lilac};--lime:${palette.lime};--text:${palette.text};--muted:${palette.muted};--font-display:${fonts.display};--font-mono:${fonts.mono};--fast:${motion.fast}ms;--normal:${motion.normal}ms;--slow:${motion.slow}ms;--card:${motion.card}ms}`
}
