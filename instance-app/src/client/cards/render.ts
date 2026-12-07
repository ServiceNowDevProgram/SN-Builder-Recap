// Card renderer. Draws onto any 2D canvas context, so the browser and the Node tests share one code path.
// Content rules: cards never carry record names, custom table names, scope names, instance names or user
// names. They carry the year, genres, percentages, bucketed counts and, when it exists, the twin code.
import { cardFormats, fonts, palette, type } from '../tokens'
import type { CardFormat } from '../tokens'
import { genreInfo, hourLabels, monthLabels, placeLabel, weekdayLabels } from '../genres'
import { layoutConstellation } from './layout'
import type { Assembled, Constellation, Match } from '../types'

export type CardType = 'summary' | 'genre' | 'archetype' | 'eras' | 'crowd' | 'toptrack' | 'match' | 'constellation' | 'twinsies'

export interface CardInput {
    type: CardType
    year: number
    twinCode: string | null
    recordDays: number
    activityBucket: string | null
    assembled: Assembled
    match: Match | null
    constellation: Constellation | null
    topTrack: { genre: string; saves: number } | null
}

type Ctx = CanvasRenderingContext2D

function hash(text: string): number {
    let value = 2166136261
    for (let index = 0; index < text.length; index += 1) {
        value ^= text.charCodeAt(index)
        value = Math.imul(value, 16777619)
    }
    return value >>> 0
}

function seeded(seed: number) {
    let state = seed || 1
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        return state / 4294967296
    }
}

function withAlpha(hex: string, alpha: number): string {
    const value = hex.replace('#', '')
    const r = parseInt(value.slice(0, 2), 16)
    const g = parseInt(value.slice(2, 4), 16)
    const b = parseInt(value.slice(4, 6), 16)
    return `rgba(${r},${g},${b},${alpha})`
}

function wrap(ctx: Ctx, text: string, maxWidth: number): string[] {
    const words = text.split(' ')
    const lines: string[] = []
    let line = ''
    words.forEach((word) => {
        const test = line ? `${line} ${word}` : word
        if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line)
            line = word
        } else {
            line = test
        }
    })
    if (line) lines.push(line)
    return lines
}

function text(ctx: Ctx, value: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
    ctx.font = font
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(value, x, y)
}

// Draws wrapped text and returns the y position after the last line.
function paragraph(ctx: Ctx, value: string, x: number, y: number, maxWidth: number, font: string, color: string, lineHeight: number): number {
    ctx.font = font
    const lines = wrap(ctx, value, maxWidth)
    lines.forEach((line, index) => text(ctx, line, x, y + index * lineHeight, font, color))
    return y + lines.length * lineHeight
}

function fitFont(ctx: Ctx, value: string, family: string, weight: number, startSize: number, maxWidth: number, minSize: number): number {
    let size = startSize
    ctx.font = `${weight} ${size}px ${family}`
    while (ctx.measureText(value).width > maxWidth && size > minSize) {
        size -= 4
        ctx.font = `${weight} ${size}px ${family}`
    }
    return size
}

function background(ctx: Ctx, width: number, height: number, accent: string, seed: number) {
    ctx.fillStyle = palette.black
    ctx.fillRect(0, 0, width, height)
    const glowA = ctx.createRadialGradient(width * 0.1, height * 0.08, 0, width * 0.1, height * 0.08, width * 0.9)
    glowA.addColorStop(0, withAlpha(accent, 0.38))
    glowA.addColorStop(1, withAlpha(accent, 0))
    ctx.fillStyle = glowA
    ctx.fillRect(0, 0, width, height)
    const glowB = ctx.createRadialGradient(width * 0.95, height * 0.95, 0, width * 0.95, height * 0.95, width * 0.95)
    glowB.addColorStop(0, withAlpha(palette.violet, 0.45))
    glowB.addColorStop(1, withAlpha(palette.violet, 0))
    ctx.fillStyle = glowB
    ctx.fillRect(0, 0, width, height)
    // halftone dots, bottom right, shrinking away from the corner
    const random = seeded(seed)
    const step = 26
    for (let gx = 0; gx < 11; gx += 1) {
        for (let gy = 0; gy < 11; gy += 1) {
            const radius = Math.max(0, 9 - Math.hypot(gx, gy) * 0.9) * (0.7 + random() * 0.5)
            if (radius < 0.8) continue
            ctx.fillStyle = withAlpha(palette.lilac, 0.55)
            ctx.beginPath()
            ctx.arc(width - 60 - gx * step, height - 150 - gy * step, radius, 0, Math.PI * 2)
            ctx.fill()
        }
    }
    // scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    for (let y = 0; y < height; y += 4) ctx.fillRect(0, y, width, 1)
}

function brackets(ctx: Ctx, width: number, height: number, color: string) {
    const inset = 36
    const length = 70
    ctx.strokeStyle = color
    ctx.lineWidth = 4
    ;[[inset, inset, 1, 1], [width - inset, inset, -1, 1], [inset, height - inset, 1, -1], [width - inset, height - inset, -1, -1]].forEach(([x, y, dx, dy]) => {
        ctx.beginPath()
        ctx.moveTo(x + dx * length, y)
        ctx.lineTo(x, y)
        ctx.lineTo(x, y + dy * length)
        ctx.stroke()
    })
}

function barcode(ctx: Ctx, value: string, x: number, y: number, width: number, height: number, color: string) {
    const random = seeded(hash(value))
    let cursor = x
    ctx.fillStyle = color
    while (cursor < x + width) {
        const barWidth = 2 + Math.floor(random() * 5)
        if (random() > 0.35) ctx.fillRect(cursor, y, barWidth, height)
        cursor += barWidth + 2 + Math.floor(random() * 3)
    }
}

function chrome(ctx: Ctx, input: CardInput, width: number, height: number, accent: string) {
    const pad = 84
    brackets(ctx, width, height, accent)
    text(ctx, `// BUILDER RECAP ${input.year}`, pad, 112, `400 ${type.micro}px ${fonts.mono}`, accent)
    text(ctx, `[ ${input.type.toUpperCase()} ]`, width - pad, 112, `400 ${type.micro}px ${fonts.mono}`, palette.muted, 'right')
    const seed = hash(`${input.type}${input.year}${input.recordDays}`)
    text(ctx, `X:${String(seed % 9000).padStart(4, '0')} Y:${String((seed >>> 8) % 9000).padStart(4, '0')} // REC ${input.activityBucket || '--'}`, pad, height - 96, `400 ${type.micro}px ${fonts.mono}`, palette.muted)
    if (input.twinCode) {
        text(ctx, input.twinCode, width - pad, height - 96, `700 ${type.label}px ${fonts.mono}`, palette.lilac, 'right')
        barcode(ctx, input.twinCode, width - pad - 300, height - 84, 300, 22, withAlpha(palette.lilac, 0.8))
    }
}

function bigNumber(ctx: Ctx, value: string, x: number, y: number, maxWidth: number, color: string, start = type.hero): number {
    const size = fitFont(ctx, value, fonts.display, 700, start, maxWidth, 60)
    text(ctx, value, x, y, `700 ${size}px ${fonts.display}`, color)
    return size
}

function drawEras(ctx: Ctx, input: CardInput, x: number, y: number, width: number, height: number): number {
    const cell = (width - 11 * 10) / 12
    const owner: { [month: number]: string } = {}
    input.assembled.eras.forEach((era) => {
        for (let month = era.startMonth; month <= era.endMonth; month += 1) owner[month] = era.genre
    })
    for (let month = 0; month < 12; month += 1) {
        const left = x + month * (cell + 10)
        const genre = owner[month]
        if (genre) {
            ctx.fillStyle = genreInfo(genre).color
            ctx.fillRect(left, y, cell, height)
        } else {
            ctx.strokeStyle = palette.line
            ctx.lineWidth = 3
            ctx.setLineDash([8, 8])
            ctx.strokeRect(left, y, cell, height)
            ctx.setLineDash([])
        }
        text(ctx, monthLabels[month].toUpperCase(), left + cell / 2, y + height + 34, `400 ${type.micro - 4}px ${fonts.mono}`, palette.muted, 'center')
    }
    return y + height + 60
}

function drawBars(ctx: Ctx, values: number[], labels: string[], x: number, y: number, width: number, height: number, color: string) {
    const gap = 14
    const barWidth = (width - gap * (values.length - 1)) / values.length
    const max = Math.max(...values, 0.001)
    values.forEach((value, index) => {
        const barHeight = Math.max(4, (value / max) * height)
        ctx.fillStyle = withAlpha(color, 0.9)
        ctx.fillRect(x + index * (barWidth + gap), y + height - barHeight, barWidth, barHeight)
        text(ctx, labels[index], x + index * (barWidth + gap) + barWidth / 2, y + height + 34, `400 ${type.micro - 4}px ${fonts.mono}`, palette.muted, 'center')
    })
}

function eraSentences(input: CardInput): string[] {
    return input.assembled.eras.slice(0, 4).map((era) => {
        const range = era.startMonth === era.endMonth ? monthLabels[era.startMonth] : `${monthLabels[era.startMonth]} to ${monthLabels[era.endMonth]}`
        return `${range}: your ${genreInfo(era.genre).label} era`
    })
}

function drawConstellation(ctx: Ctx, input: CardInput, x: number, y: number, width: number, height: number) {
    if (!input.constellation) return
    const layout = layoutConstellation(input.constellation, width, height)
    layout.edges.forEach((edge) => {
        ctx.strokeStyle = edge.type === 'twinsies' ? palette.acid : withAlpha(palette.lilac, 0.5)
        ctx.lineWidth = edge.type === 'twinsies' ? 6 : 2.5
        ctx.beginPath()
        ctx.moveTo(x + edge.from.x, y + edge.from.y)
        ctx.lineTo(x + edge.to.x, y + edge.to.y)
        ctx.stroke()
    })
    layout.nodes.forEach((node) => {
        const color = genreInfo(node.topBuildGenre).color
        const radius = node.isYou ? 22 : 13
        if (node.isYou) {
            ctx.strokeStyle = palette.text
            ctx.lineWidth = 4
            ctx.beginPath()
            ctx.arc(x + node.x, y + node.y, radius + 10, 0, Math.PI * 2)
            ctx.stroke()
        }
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.arc(x + node.x, y + node.y, radius, 0, Math.PI * 2)
        ctx.fill()
        // Only the owner's own code is ever printed on a card.
        if (node.isYou && node.twinCode) text(ctx, node.twinCode, x + node.x, y + node.y + radius + 46, `700 ${type.micro}px ${fonts.mono}`, palette.text, 'center')
    })
}

export function cardTitle(inputType: CardType): string {
    return { summary: 'Your year', genre: 'Top genre', archetype: 'Archetype', eras: 'Eras', crowd: 'Crowd', toptrack: 'Top track', match: 'Closest match', constellation: 'Constellation', twinsies: 'Twinsies' }[inputType]
}

export function drawCard(ctx: Ctx, input: CardInput, format: CardFormat) {
    const { width, height } = cardFormats[format]
    const tall = format === 'story'
    const pad = 84
    const inner = width - pad * 2
    const topGenre = genreInfo(input.assembled.topGenre)
    const accent = input.type === 'match' || input.type === 'twinsies' || input.type === 'constellation' ? palette.acid : topGenre.color
    background(ctx, width, height, accent, hash(`${input.type}${input.assembled.topGenre}`))
    chrome(ctx, input, width, height, accent)
    const top = tall ? 420 : 250
    const bodyFont = `400 ${type.body}px ${fonts.mono}`
    const lineHeight = 58

    if (input.type === 'summary') {
        text(ctx, 'THIS YEAR YOU TOUCHED RECORDS ON', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        const size = bigNumber(ctx, input.recordDays.toLocaleString('en-US'), pad, top + 230, inner, palette.acid, tall ? type.hero : 150)
        text(ctx, 'RECORD-DAYS', pad, top + 230 + 70, `700 ${type.label + 8}px ${fonts.display}`, palette.lilac)
        let y = top + 230 + 170 + (size > 150 ? 40 : 0)
        ;[`Top genre  ${topGenre.label}`, `Home turf  ${placeLabel(input.assembled.topPlace)}`, `Archetype  ${input.assembled.archetype.label}`].forEach((line) => {
            y = paragraph(ctx, line, pad, y, inner, bodyFont, palette.text, lineHeight) + 14
        })
    } else if (input.type === 'genre') {
        text(ctx, 'YOUR TOP GENRE', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        const size = fitFont(ctx, topGenre.label.toUpperCase(), fonts.display, 700, 120, inner, 54)
        const lines = wrap(ctx, topGenre.label.toUpperCase(), inner)
        ctx.font = `700 ${size}px ${fonts.display}`
        lines.forEach((line, index) => text(ctx, line, pad, top + 150 + index * (size + 20), `700 ${size}px ${fonts.display}`, topGenre.color))
        let y = top + 150 + lines.length * (size + 20) + 40
        y = paragraph(ctx, `${Math.round(input.assembled.topGenreShare * 100)}% of your record-days.`, pad, y, inner, bodyFont, palette.text, lineHeight) + 20
        if (input.assembled.secondGenre) paragraph(ctx, `But you've been experimenting with ${genreInfo(input.assembled.secondGenre).label}.`, pad, y, inner, bodyFont, palette.lilac, lineHeight)
    } else if (input.type === 'archetype') {
        text(ctx, 'YOU ARE', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        const size = fitFont(ctx, input.assembled.archetype.label.toUpperCase(), fonts.display, 700, 110, inner, 54)
        const lines = wrap(ctx, input.assembled.archetype.label.toUpperCase(), inner)
        lines.forEach((line, index) => text(ctx, line, pad, top + 140 + index * (size + 20), `700 ${size}px ${fonts.display}`, palette.acid))
        let y = top + 140 + lines.length * (size + 20) + 30
        y = paragraph(ctx, input.assembled.archetype.description, pad, y, inner, bodyFont, palette.text, lineHeight) + 24
        y = paragraph(ctx, input.assembled.archetype.variant, pad, y, inner, `400 ${type.body - 6}px ${fonts.mono}`, palette.lilac, 52) + 30
        input.assembled.archetype.evidence.forEach((line) => {
            y = paragraph(ctx, `> ${line}`, pad, y, inner, `400 ${type.label}px ${fonts.mono}`, palette.muted, 44) + 10
        })
    } else if (input.type === 'eras') {
        text(ctx, 'YOUR YEAR IN ERAS', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        let y = drawEras(ctx, input, pad, top + 60, inner, tall ? 220 : 130) + 40
        eraSentences(input).forEach((line) => {
            y = paragraph(ctx, line, pad, y, inner, `400 ${type.body - 4}px ${fonts.mono}`, palette.text, 54) + 6
        })
        if (input.assembled.quietMonths.length > 0) paragraph(ctx, `${input.assembled.quietMonths.length} quiet month${input.assembled.quietMonths.length === 1 ? '' : 's'}. Even bands rest.`, pad, y + 20, inner, `400 ${type.label}px ${fonts.mono}`, palette.muted, 44)
    } else if (input.type === 'crowd' && input.match && input.match.crowd) {
        const crowdGenre = genreInfo(input.match.crowd.genre)
        text(ctx, 'THIS YEAR YOU WERE IN THE', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        bigNumber(ctx, `TOP ${input.match.crowd.topPercent}%`, pad, top + 230, inner, palette.acid)
        paragraph(ctx, `of ${crowdGenre.codeWord} listeners.`, pad, top + 360, inner, `400 ${type.body + 6}px ${fonts.mono}`, palette.text, 60)
    } else if (input.type === 'toptrack' && input.topTrack) {
        const trackGenre = genreInfo(input.topTrack.genre)
        text(ctx, 'ONE RECORD GOT', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        bigNumber(ctx, input.topTrack.saves.toLocaleString('en-US'), pad, top + 230, inner, trackGenre.color)
        text(ctx, 'SAVES', pad, top + 310, `700 ${type.label + 8}px ${fonts.display}`, palette.lilac)
        paragraph(ctx, `It was a ${trackGenre.label} record. It knows what it did.`, pad, top + 420, inner, bodyFont, palette.text, lineHeight)
    } else if (input.type === 'match' && input.match && input.match.closestMatch) {
        const closest = input.match.closestMatch
        text(ctx, 'YOUR CLOSEST MATCH', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        bigNumber(ctx, `${closest.similarityPercent}%`, pad, top + 230, inner, palette.acid)
        let y = top + 330
        y = paragraph(ctx, closest.twinCode ? closest.twinCode : 'A builder who prefers to stay unnamed', pad, y, inner, `700 ${type.body}px ${fonts.mono}`, palette.lilac, lineHeight) + 16
        paragraph(ctx, `Mostly ${genreInfo(closest.topBuildGenre).label}.`, pad, y, inner, bodyFont, palette.text, lineHeight)
    } else if (input.type === 'constellation') {
        text(ctx, 'YOUR CONSTELLATION', pad, top - 40, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        const size = format === 'story' ? 760 : 560
        drawConstellation(ctx, input, (width - Math.min(inner, size * 1.2)) / 2, top, Math.min(inner, size * 1.2), size)
    } else if (input.type === 'twinsies' && input.match && input.match.twinsies) {
        text(ctx, 'LOCKED IN', pad, top, `400 ${type.label}px ${fonts.mono}`, palette.muted)
        bigNumber(ctx, 'TWINSIES!', pad, top + 200, inner, palette.acid, 150)
        let y = top + 330
        y = paragraph(ctx, `${input.twinCode || 'You'}`, pad, y, inner, `700 ${type.body}px ${fonts.mono}`, palette.lilac, lineHeight)
        y = paragraph(ctx, '+', pad, y, inner, `700 ${type.body}px ${fonts.mono}`, palette.text, lineHeight)
        y = paragraph(ctx, input.match.twinsies.twinCode || 'a builder who prefers to stay unnamed', pad, y, inner, `700 ${type.body}px ${fonts.mono}`, palette.lilac, lineHeight) + 30
        if (input.match.closestMatch) paragraph(ctx, `${input.match.closestMatch.similarityPercent}% alike. Mutual closest match. Permanent.`, pad, y, inner, bodyFont, palette.text, lineHeight)
    }
    if (input.type === 'summary' || input.type === 'genre') {
        const chartTop = tall ? height - 560 : height - 330
        drawBars(ctx, input.assembled.hoursProportions, hourLabels, pad, chartTop, inner * 0.55, tall ? 150 : 90, topGenre.color)
        drawBars(ctx, input.assembled.weekdaysProportions, weekdayLabels, pad + inner * 0.6, chartTop, inner * 0.4, tall ? 150 : 90, palette.violet)
    }
}

export function cardAvailable(type: CardType, input: Omit<CardInput, 'type'>): boolean {
    if (type === 'crowd') return !!(input.match && input.match.crowd)
    if (type === 'toptrack') return !!input.topTrack
    if (type === 'match') return !!(input.match && input.match.closestMatch)
    if (type === 'constellation') return !!(input.constellation && input.constellation.nodes.length > 1)
    if (type === 'twinsies') return !!(input.match && input.match.twinsies)
    return true
}
