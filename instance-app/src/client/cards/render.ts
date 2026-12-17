// Card renderer. Draws onto any 2D canvas context, so the browser and the Node tests share one code path.
// Content rules: cards never carry record names, custom table names, scope names, instance names, user
// names or time zones. They carry the year, genres, percentages, bucketed counts and, when it exists, the
// twin code.
import { cardFormats, fonts, palette, type } from '../tokens'
import type { CardFormat } from '../tokens'
import { genreInfo, hourLabels, monthLabels, placeLabel, weekdayLabels } from '../genres'
import { layoutConstellation } from './layout'
import { hexToHue } from './robot'
import type { Pose, RobotAssets } from './robot'
import type { Assembled, Constellation, Match, Results } from '../types'

export type CardType =
    | 'intro' | 'summary' | 'genre' | 'crowd' | 'eras' | 'place' | 'rhythm' | 'archetype' | 'toptrack'
    | 'code' | 'lowcode' | 'tests' | 'sets' | 'match' | 'twinsies' | 'constellation' | 'outro'

export interface CardInput {
    type: CardType
    year: number
    twinCode: string | null
    recordDays: number
    activityBucket: string | null
    assembled: Assembled
    results: Results | null
    match: Match | null
    constellation: Constellation | null
    topTrack: { genre: string; saves: number } | null
    // 0 is the default look. Higher numbers pick another pose, accent and wording.
    variant: number
    // Link added to the pre-written post text. Empty leaves it out.
    shareUrl: string
}

type Ctx = CanvasRenderingContext2D

export const VARIANT_COUNT = 3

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
    return `rgba(${parseInt(value.slice(0, 2), 16)},${parseInt(value.slice(2, 4), 16)},${parseInt(value.slice(4, 6), 16)},${alpha})`
}

export function withArticle(word: string): string {
    return /^[aeiou]/i.test(word) ? `an ${word}` : `a ${word}`
}

function wrap(ctx: Ctx, value: string, maxWidth: number): string[] {
    const lines: string[] = []
    let line = ''
    value.split(' ').forEach((word) => {
        const test = line ? `${line} ${word}` : word
        if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line)
            line = word
        } else line = test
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

function fitSize(ctx: Ctx, value: string, family: string, weight: number, start: number, maxWidth: number, min: number): number {
    let size = start
    ctx.font = `${weight} ${size}px ${family}`
    while (ctx.measureText(value).width > maxWidth && size > min) {
        size -= 4
        ctx.font = `${weight} ${size}px ${family}`
    }
    return size
}

// Draws wrapped text, returns the y after the last line.
function paragraph(ctx: Ctx, value: string, x: number, y: number, maxWidth: number, font: string, color: string, lineHeight: number): number {
    ctx.font = font
    const lines = wrap(ctx, value, maxWidth)
    lines.forEach((line, index) => text(ctx, line, x, y + index * lineHeight, font, color))
    return y + lines.length * lineHeight
}

function background(ctx: Ctx, width: number, height: number, accent: string, seed: number, variant: number) {
    ctx.fillStyle = palette.black
    ctx.fillRect(0, 0, width, height)
    const corner = variant % 2 === 0 ? [0.1, 0.08] : [0.9, 0.12]
    const glowA = ctx.createRadialGradient(width * corner[0], height * corner[1], 0, width * corner[0], height * corner[1], width * 0.95)
    glowA.addColorStop(0, withAlpha(accent, 0.4))
    glowA.addColorStop(1, withAlpha(accent, 0))
    ctx.fillStyle = glowA
    ctx.fillRect(0, 0, width, height)
    const glowB = ctx.createRadialGradient(width * 0.95, height * 0.95, 0, width * 0.95, height * 0.95, width * 0.95)
    glowB.addColorStop(0, withAlpha(variant === 2 ? palette.acid : palette.violet, 0.45))
    glowB.addColorStop(1, withAlpha(palette.violet, 0))
    ctx.fillStyle = glowB
    ctx.fillRect(0, 0, width, height)
    const random = seeded(seed)
    const step = 26
    for (let gx = 0; gx < 11; gx += 1) {
        for (let gy = 0; gy < 11; gy += 1) {
            const radius = Math.max(0, 9 - Math.hypot(gx, gy) * 0.9) * (0.7 + random() * 0.5)
            if (radius < 0.8) continue
            ctx.fillStyle = withAlpha(palette.lilac, 0.22)
            ctx.beginPath()
            // Densest at the top of the patch and fading downwards, so the dots never sit behind the footer text.
            ctx.arc(60 + gx * step, height - 530 + gy * step, radius, 0, Math.PI * 2)
            ctx.fill()
        }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.2)'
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

// The low-code card copy. Zeros stay on the card because they are usually true and funny, but the wording
// rotates (by a stable pick from the numbers) so two zero-heavy cards do not read the same.
function lowCodeLines(low: { flowsCreated: number, scriptsCreated: number, averageStepsPerFlow: number, subflowCallsPlaced: number, decisionTablesCreated: number, uiBuilderPagesCreated: number, aiAgentsCreated: number }): { text: string, color?: string }[] {
    const pick = (options: string[]) => options[(low.flowsCreated + low.scriptsCreated + low.uiBuilderPagesCreated) % options.length]
    const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
    const lines: { text: string, color?: string }[] = [{ text: `Built alongside ${plural(low.scriptsCreated, 'script', 'scripts')}.` }]
    // Only printed when it is a real number: flows with no steps at all would mean the count missed them.
    if (low.flowsCreated > 0 && low.averageStepsPerFlow > 0) lines.push({ text: `${low.averageStepsPerFlow} steps per flow on average.` })
    if (low.subflowCallsPlaced === 0 && low.decisionTablesCreated === 0) {
        lines.push({ text: pick(['No subflows, no decision tables.', 'Subflows: none. Decision tables: none.', 'Decision tables and subflows stayed in the drawer.']) })
    } else {
        lines.push({ text: `Subflow calls ${low.subflowCallsPlaced}, decision tables ${low.decisionTablesCreated}` })
    }
    if (low.uiBuilderPagesCreated === 0 && low.aiAgentsCreated === 0) {
        lines.push({ text: pick(['No UI Builder pages, no AI agents.', 'UI Builder pages and AI agents: not this year.', 'No pages, no agents. Quiet on that front.']), color: palette.lilac })
    } else {
        lines.push({ text: `${plural(low.uiBuilderPagesCreated, 'UI Builder page', 'UI Builder pages')}, ${plural(low.aiAgentsCreated, 'AI agent', 'AI agents')}`, color: palette.lilac })
    }
    return lines
}

// "500-1999" becomes "500-1,999" for the footer.
function bucketLabel(bucket: string): string {
    return bucket.replace(/\d+/g, (digits) => Number(digits).toLocaleString('en-US'))
}

function chrome(ctx: Ctx, input: CardInput, width: number, height: number, accent: string) {
    const pad = 84
    // A soft dark pool behind the footer keeps its small text readable on every background variant.
    const scrim = ctx.createRadialGradient(pad, height - 110, 0, pad, height - 110, 460)
    scrim.addColorStop(0, 'rgba(0,0,0,0.78)')
    scrim.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = scrim
    ctx.fillRect(0, height - 580, width, 580)
    brackets(ctx, width, height, accent)
    text(ctx, `// BUILDER RECAP ${input.year}`, pad, 112, `400 ${type.micro}px ${fonts.mono}`, accent)
    text(ctx, `[ ${input.type.toUpperCase()} ]`, width - pad, 112, `400 ${type.micro}px ${fonts.mono}`, palette.muted, 'right')
    // The project link sits on the card without its protocol, as the last footer line when there is one.
    const link = input.shareUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')
    const shift = link ? 36 : 0
    if (input.activityBucket) {
        text(ctx, `${input.year} // ${bucketLabel(input.activityBucket)} RECORD-DAYS`, pad, height - 132 - shift, `400 ${type.micro}px ${fonts.mono}`, palette.footerText)
        text(ctx, 'EACH RECORD COUNTED ONCE PER DAY', pad, height - 96 - shift, `400 ${type.micro}px ${fonts.mono}`, palette.footerText)
    } else {
        text(ctx, `${input.year}`, pad, height - 96 - shift, `400 ${type.micro}px ${fonts.mono}`, palette.footerText)
    }
    if (link) text(ctx, link, pad, height - 96, `700 ${type.micro}px ${fonts.mono}`, accent)
    if (input.twinCode) {
        text(ctx, input.twinCode, width - pad, height - 96, `700 ${type.label}px ${fonts.mono}`, palette.lilac, 'right')
        barcode(ctx, input.twinCode, width - pad - 300, height - 84, 300, 22, withAlpha(palette.lilac, 0.8))
    }
}

function drawBars(ctx: Ctx, values: number[], labels: string[], x: number, y: number, width: number, height: number, color: string) {
    const gap = 12
    const barWidth = (width - gap * (values.length - 1)) / values.length
    const max = Math.max(...values, 0.001)
    values.forEach((value, index) => {
        const barHeight = Math.max(4, (value / max) * height)
        ctx.fillStyle = withAlpha(color, 0.9)
        ctx.fillRect(x + index * (barWidth + gap), y + height - barHeight, barWidth, barHeight)
        text(ctx, labels[index], x + index * (barWidth + gap) + barWidth / 2, y + height + 32, `400 ${type.micro - 4}px ${fonts.mono}`, palette.muted, 'center')
    })
}

function drawEras(ctx: Ctx, input: CardInput, x: number, y: number, width: number, height: number) {
    const cell = (width - 11 * 8) / 12
    const owner: { [month: number]: string } = {}
    input.assembled.eras.forEach((era) => {
        for (let month = era.startMonth; month <= era.endMonth; month += 1) owner[month] = era.genre
    })
    for (let month = 0; month < 12; month += 1) {
        const left = x + month * (cell + 8)
        if (owner[month]) {
            ctx.fillStyle = genreInfo(owner[month]).color
            ctx.fillRect(left, y, cell, height)
        } else {
            ctx.strokeStyle = palette.line
            ctx.lineWidth = 3
            ctx.setLineDash([8, 8])
            ctx.strokeRect(left, y, cell, height)
            ctx.setLineDash([])
        }
        text(ctx, monthLabels[month].toUpperCase(), left + cell / 2, y + height + 32, `400 ${type.micro - 6}px ${fonts.mono}`, palette.muted, 'center')
    }
}

const SMALL_CLUSTER = 3

function drawConstellation(ctx: Ctx, input: CardInput, x: number, y: number, width: number, height: number) {
    if (!input.constellation) return
    const layout = layoutConstellation(input.constellation, width, height)
    const small = input.constellation.nodes.length <= SMALL_CLUSTER
    layout.edges.forEach((edge) => {
        ctx.strokeStyle = edge.type === 'twinsies' ? palette.acid : withAlpha(palette.lilac, edge.type === 'near' ? 0.22 : 0.55)
        ctx.lineWidth = edge.type === 'twinsies' ? 6 : edge.type === 'near' ? 1.5 : 2.5
        ctx.beginPath()
        ctx.moveTo(x + edge.from.x, y + edge.from.y)
        ctx.lineTo(x + edge.to.x, y + edge.to.y)
        ctx.stroke()
    })
    layout.nodes.forEach((node) => {
        const radius = small ? (node.isYou ? 40 : 32) : node.isYou ? 22 : 13
        if (node.isYou) {
            ctx.strokeStyle = palette.text
            ctx.lineWidth = 4
            ctx.beginPath()
            ctx.arc(x + node.x, y + node.y, radius + 10, 0, Math.PI * 2)
            ctx.stroke()
        }
        ctx.fillStyle = genreInfo(node.topBuildGenre).color
        ctx.beginPath()
        ctx.arc(x + node.x, y + node.y, radius, 0, Math.PI * 2)
        ctx.fill()
        // Only the owner's own code is ever printed on a card.
        if (node.isYou && node.twinCode) text(ctx, node.twinCode, x + node.x, y + node.y + radius + 46, `700 ${type.micro}px ${fonts.mono}`, palette.text, 'center')
        if (small && !node.isYou) text(ctx, 'YOUR MATCH', x + node.x, y + node.y + radius + 46, `700 ${type.micro}px ${fonts.mono}`, palette.lilac, 'center')
    })
}

interface Line { text: string; color?: string; small?: boolean }
interface Content {
    kicker: string
    big?: { value: string; color: string; unit?: string }
    headline?: { value: string; color: string }
    lines: Line[]
    chart?: 'rhythm' | 'eras' | 'constellation'
    poses: Pose[]
    // True when the number on the card is a zero or an empty result. Celebration poses are dropped then.
    subdued?: boolean
}

function peakIndex(values: number[]): number {
    return values.indexOf(Math.max(...values))
}

export function genreAside(assembled: Assembled): string {
    if (assembled.topGenre === 'experimental') return 'Experimental is the shelf for work that fits no genre. You build in the margins.'
    if (assembled.secondGenre === 'experimental') return 'Plus a side of experimental: work that fits no genre at all.'
    if (assembled.secondGenre) return `Runner-up: ${genreInfo(assembled.secondGenre).label}. You have been dabbling.`
    return 'Pretty focused. Almost suspiciously so.'
}

export function trackLine(genre: string): string {
    if (genre === 'experimental') return 'It fits no genre. It knows what it did.'
    return `${withArticle(genreInfo(genre).label)} record. It knows what it did.`
}

function archetypePose(id: string): Pose[] {
    const map: { [id: string]: Pose[] } = {
        night_owl: ['sleep', 'night'], early_bird: ['wave', 'morning'], weekend_warrior: ['weekend', 'run'],
        genre_hopper: ['hats', 'think'], one_genre_wonder: ['vinyl', 'headphones'], low_code_maestro: ['hats', 'wave'],
        script_purist: ['think', 'laptop'], nine_to_fiver: ['laptop', 'wave'], steady_builder: ['run', 'laptop']
    }
    return map[id] || ['think', 'laptop']
}

// Pose for a card and color variant. A subdued card (a zero or an empty result) never gets a celebration.
const SUBDUED_POSES: Pose[] = ['shrug', 'facepalm', 'lonely']
function poseFor(body: Content, variant: number): Pose {
    const pool = body.subdued ? SUBDUED_POSES : body.poses
    return pool[variant % pool.length]
}

// The pose a card shows for each color variant. Exported so tests can check mood and repetition.
export function cardPoses(input: CardInput): Pose[] {
    const body = content(input)
    return body ? Array.from({ length: VARIANT_COUNT }, (unused, variant) => poseFor(body, variant)) : []
}

function content(input: CardInput): Content | null {
    const assembled = input.assembled
    const results = input.results
    const topGenre = genreInfo(assembled.topGenre)
    const v = input.variant
    switch (input.type) {
        case 'intro':
            return { kicker: 'A YEAR OF BUILDING, PLAYED BACK', headline: { value: `BUILDER RECAP ${input.year}`, color: palette.acid }, lines: [{ text: 'Built from what this instance recorded about your work.' }, { text: 'It stays on this instance unless you choose to share.', color: palette.lilac }], poses: ['wave', 'run', 'morning'] }
        case 'summary': {
            const lines: Line[] = [{ text: 'A record-day is one record you touched on one day. Ten saves of it that day still count once.', small: true, color: palette.muted }, { text: `Top genre: ${topGenre.label}` }, { text: `Home turf: ${placeLabel(assembled.topPlace)}` }]
            return { kicker: `IN ${input.year} YOU WORKED ON`, big: { value: input.recordDays.toLocaleString('en-US'), color: palette.acid, unit: 'RECORD-DAYS' }, lines, poses: ['laptop', 'weekend', 'hats'] }
        }
        case 'genre':
            return { kicker: 'YOUR TOP GENRE', headline: { value: topGenre.label.toUpperCase(), color: topGenre.color }, lines: [{ text: `${Math.round(assembled.topGenreShare * 100)}% of your record-days.` }, { text: genreAside(assembled), color: palette.lilac }], poses: ['headphones', 'vinyl', 'crowd'] }
        case 'eras': {
            if (assembled.eras.length === 0) return { kicker: 'YOUR YEAR IN ERAS', headline: { value: 'NO ERAS YET', color: palette.acid }, lines: [{ text: 'No single month had enough activity to count as an era. Plenty of small things add up.' }], poses: ['think', 'sleep', 'run'] }
            const lines: Line[] = assembled.eras.slice(0, 4).map((era) => ({ text: `${era.startMonth === era.endMonth ? monthLabels[era.startMonth] : `${monthLabels[era.startMonth]} to ${monthLabels[era.endMonth]}`}: your ${genreInfo(era.genre).label} era` }))
            if (assembled.quietMonths.length > 0) lines.push({ text: `${assembled.quietMonths.length} quiet month${assembled.quietMonths.length === 1 ? '' : 's'}. Even bands rest.`, small: true, color: palette.muted })
            return { kicker: 'YOUR YEAR IN ERAS', lines, chart: 'eras', poses: ['run', 'magnifier', 'weekend'] }
        }
        case 'place': {
            const places = Object.keys(assembled.placeProportions).sort((a, b) => assembled.placeProportions[b] - assembled.placeProportions[a]).slice(0, 3)
            const lines: Line[] = [{ text: `${Math.round((assembled.placeProportions[assembled.topPlace] || 0) * 100)}% of your record-days.` }, { text: assembled.topPlace === 'global_citizen' ? 'Global scope. We have all been there.' : 'Scoped and proud.', color: palette.lilac }]
            places.filter((place) => place !== assembled.topPlace).forEach((place) => lines.push({ text: `Also: ${placeLabel(place)}, ${Math.round(assembled.placeProportions[place] * 100)}%`, small: true, color: palette.muted }))
            return { kicker: 'HOME TURF', headline: { value: placeLabel(assembled.topPlace).toUpperCase(), color: palette.acid }, lines, poses: ['telescope', 'think', 'laptop'] }
        }
        case 'rhythm': {
            const hour = peakIndex(assembled.hoursProportions)
            const day = peakIndex(assembled.weekdaysProportions)
            const late = hour === 0 || hour === 5
            return { kicker: 'YOUR RHYTHM', headline: { value: `${hourLabels[hour]}`, color: palette.acid }, lines: [{ text: `Your busiest window, local time. Busiest day: ${weekdayLabels[day]}.` }, { text: late ? 'The quiet hours suit you.' : 'Daylight builder. Respect.', color: palette.lilac }], chart: 'rhythm', poses: [late ? 'night' : 'morning', late ? 'sleep' : 'run', 'coffee'] }
        }
        case 'archetype':
            return { kicker: 'YOU ARE', headline: { value: assembled.archetype.label.toUpperCase(), color: palette.acid }, lines: [{ text: assembled.archetype.description }, { text: assembled.archetype.variant, color: palette.lilac, small: true }, ...assembled.archetype.evidence.map((line) => ({ text: `> ${line}`, small: true, color: palette.muted }))], poses: archetypePose(assembled.archetype.id).concat(['celebrate']) }
        case 'toptrack': {
            if (!input.topTrack) return null
            const g = genreInfo(input.topTrack.genre)
            return { kicker: 'ONE RECORD GOT', big: { value: input.topTrack.saves.toLocaleString('en-US'), color: g.color, unit: 'SAVES' }, lines: [{ text: `It was ${trackLine(input.topTrack.genre)}` }], poses: ['vinyl', 'thumbsup', 'headphones'], subdued: input.topTrack.saves === 0 }
        }
        case 'code': {
            const habits = results && results.codeHabits
            if (!habits || habits.skipped) return null
            return { kicker: 'CODE HABITS', headline: { value: `${habits.scriptsScanned} SCRIPTS`, color: palette.acid }, lines: [{ text: `Longest one: ${habits.longestScriptChars.toLocaleString('en-US')} characters.` }, { text: `Business rules calling update(): ${habits.businessRuleUpdateCalls}` }, { text: `gs.log calls: ${habits.logCalls}` }, ...(habits.capped ? [{ text: 'Capped, so this is a sample.', small: true, color: palette.muted }] : [])], poses: ['think', 'bug', 'laptop'], subdued: habits.scriptsScanned === 0 }
        }
        case 'lowcode': {
            const low = results && results.lowCode
            if (!low) return null
            return { kicker: 'LOW-CODE', headline: { value: `${low.flowsCreated} ${low.flowsCreated === 1 ? 'FLOW' : 'FLOWS'}`, color: palette.acid }, lines: lowCodeLines(low), poses: ['hats', 'puzzle', 'wave'], subdued: low.flowsCreated === 0 }
        }
        case 'tests': {
            const low = results && results.lowCode
            if (!low) return null
            return { kicker: 'TESTS', headline: { value: `${low.atfTestsCreated} ATF TESTS`, color: palette.acid }, lines: [{ text: low.atfTestsCreated === 0 ? 'None this year. The platform is not judging. We are, a little.' : 'Future you says thanks.' }], poses: ['shield', 'bug', 'thumbsup'], subdued: low.atfTestsCreated === 0 }
        }
        case 'sets': {
            const sets = results && results.updateSets
            if (!sets) return null
            return { kicker: 'UPDATE SETS', headline: { value: `${sets.created} CREATED`, color: palette.acid }, lines: [{ text: `${sets.testishNames} of them are named like "test" or "new".` }, { text: 'We will not name names.', color: palette.lilac }], poses: ['boxes', 'sleep', 'think'], subdued: sets.created === 0 }
        }
        case 'crowd': {
            if (!input.match || !input.match.crowd) return null
            {
                const crowd = input.match.crowd
                const genreLabel = genreInfo(crowd.genre).label
                const pool = input.match.poolSize
                return { kicker: `YOUR SPOT IN ${genreLabel.toUpperCase()}`, big: { value: `TOP ${crowd.topPercent}%`, color: palette.acid }, lines: [{ text: `You spend more of your year on ${genreLabel} than about ${Math.max(100 - crowd.topPercent, 1)}% of the ${pool} builders in the pool.` }, { text: 'Measured by share of record-days. The pool is everyone who shared this year.', small: true, color: palette.muted }], poses: ['crowd', 'celebrate', 'run'] }
            }
        }
        case 'match': {
            const closest = input.match && input.match.closestMatch
            if (!closest) return null
            return { kicker: 'YOUR CLOSEST MATCH', big: { value: `${closest.similarityPercent}%`, color: palette.acid, unit: 'ALIKE' }, lines: [{ text: closest.twinCode || 'A builder who prefers to stay unnamed', color: palette.lilac }, { text: `Mostly ${genreInfo(closest.topBuildGenre).label}.` }], poses: ['fistbump', 'crowd', 'wave'] }
        }
        case 'twinsies': {
            const twin = input.match && input.match.twinsies
            if (!twin) return null
            return { kicker: 'LOCKED IN', headline: { value: 'TWINSIES!', color: palette.acid }, lines: [{ text: `${input.twinCode || 'You'} + ${twin.twinCode || 'a builder who prefers to stay unnamed'}`, color: palette.lilac }, { text: input.match && input.match.closestMatch ? `${input.match.closestMatch.similarityPercent}% alike. Mutual closest match. Permanent.` : 'Mutual closest match. Permanent.' }], poses: ['twins', 'celebrate', 'crowd'] }
        }
        case 'constellation':
            if (!input.constellation || input.constellation.nodes.length < 2) return null
            if (input.constellation.nodes.length <= SMALL_CLUSTER) {
                return { kicker: 'YOUR CONSTELLATION', lines: [{ text: `A cluster of ${input.constellation.nodes.length}, so far.` }, { text: 'It grows when someone\'s closest match is you or them.', small: true, color: palette.muted }], chart: 'constellation', poses: ['twins', 'telescope'] }
            }
            return { kicker: 'YOUR CONSTELLATION', lines: [], chart: 'constellation', poses: ['telescope'] }
        case 'outro':
            return { kicker: 'THAT IS THE YEAR', headline: { value: `SEE YOU IN ${input.year + 1}`, color: palette.acid }, lines: [{ text: 'Go save something.' }], poses: ['celebrate', 'pointing', 'wave'] }
    }
    return null
}

export function cardAvailable(cardType: CardType, input: Omit<CardInput, 'type'>): boolean {
    return content({ ...input, type: cardType }) !== null
}

export function cardTitle(inputType: CardType): string {
    const titles: { [id: string]: string } = { intro: 'Intro', summary: 'Your year', genre: 'Top genre', eras: 'Eras', place: 'Home turf', rhythm: 'Rhythm', archetype: 'Archetype', toptrack: 'Top track', code: 'Code habits', lowcode: 'Low-code', tests: 'Tests', sets: 'Update sets', crowd: 'Crowd', match: 'Closest match', twinsies: 'Twinsies', constellation: 'Constellation', outro: 'Outro' }
    return titles[inputType] || inputType
}

export function drawCard(ctx: Ctx, input: CardInput, format: CardFormat, robots?: RobotAssets) {
    const { width, height } = cardFormats[format]
    const tall = format === 'story'
    const pad = 84
    const body = content(input)
    const topGenre = genreInfo(input.assembled.topGenre)
    const variant = input.variant % VARIANT_COUNT
    const accents = [palette.acid, topGenre.color, palette.violet]
    const accent = input.type === 'match' || input.type === 'twinsies' || input.type === 'constellation' ? palette.acid : accents[variant]
    background(ctx, width, height, accent, hash(`${input.type}${input.assembled.topGenre}${variant}`), variant)
    chrome(ctx, input, width, height, accent)
    if (!body) return

    // Layout zones. Tall: text on top, chart in the middle, robot at the bottom. Square: text in the left
    // column, robot on the right, chart along the bottom. Zones never overlap by construction.
    const textWidth = tall ? width - pad * 2 : 470
    const robotRect = tall ? { x: width - pad - 740, y: 1000, size: 740 } : { x: width - pad - 520, y: 170, size: 520 }
    const chartBox = tall ? { x: pad, y: 860, w: width - pad * 2, h: 130 } : { x: pad, y: 790, w: width - pad * 2, h: 110 }
    let y = tall ? 300 : 230
    const bodySize = tall ? type.body : type.body - 8
    const lineHeight = tall ? 58 : 46

    text(ctx, body.kicker, pad, y, `400 ${type.label - (tall ? 0 : 4)}px ${fonts.mono}`, palette.muted)
    y += tall ? 40 : 30
    if (!body.big && !body.headline) y += tall ? 36 : 24
    if (body.big) {
        const size = fitSize(ctx, body.big.value, fonts.display, 700, tall ? 170 : 110, textWidth, 56)
        y += size + 10
        text(ctx, body.big.value, pad, y, `700 ${size}px ${fonts.display}`, body.big.color)
        if (body.big.unit) {
            y += tall ? 70 : 52
            text(ctx, body.big.unit, pad, y, `700 ${type.label + (tall ? 8 : 0)}px ${fonts.display}`, palette.lilac)
        }
        y += tall ? 50 : 40
    }
    if (body.headline) {
        const start = tall ? 104 : 64
        const size = fitSize(ctx, body.headline.value, fonts.display, 700, start, textWidth, tall ? 54 : 40)
        ctx.font = `700 ${size}px ${fonts.display}`
        const lines = wrap(ctx, body.headline.value, textWidth)
        y += size + 12
        lines.forEach((line, index) => text(ctx, line, pad, y + index * (size + 18), `700 ${size}px ${fonts.display}`, body.headline!.color))
        y += (lines.length - 1) * (size + 18) + (tall ? 70 : 56)
    }
    body.lines.forEach((line) => {
        const size = line.small ? bodySize - 8 : bodySize
        y = paragraph(ctx, line.text, pad, y, textWidth, `400 ${size}px ${fonts.mono}`, line.color || palette.text, line.small ? lineHeight - 10 : lineHeight) + 12
    })

    if (tall) chartBox.y = Math.min(Math.max(y + 30, 640), 860)
    if (body.chart === 'eras') drawEras(ctx, input, chartBox.x, chartBox.y, chartBox.w, chartBox.h)
    if (body.chart === 'rhythm') {
        drawBars(ctx, input.assembled.hoursProportions, hourLabels, chartBox.x, chartBox.y, chartBox.w * 0.52, chartBox.h, topGenre.color)
        drawBars(ctx, input.assembled.weekdaysProportions, weekdayLabels, chartBox.x + chartBox.w * 0.57, chartBox.y, chartBox.w * 0.43, chartBox.h, palette.violet)
    }
    if (body.chart === 'constellation') {
        const smallCluster = !!input.constellation && input.constellation.nodes.length <= SMALL_CLUSTER
        const box = smallCluster
            ? tall ? { x: pad, y: y + 20, w: width - pad * 2, h: 330 } : { x: pad, y: 640, w: width - pad * 2, h: 250 }
            : tall ? { x: pad, y: 280, w: width - pad * 2, h: 1200 } : { x: pad, y: 200, w: width - pad * 2, h: 700 }
        drawConstellation(ctx, input, box.x, box.y, box.w, box.h)
    }
    if (robots && (body.chart !== 'constellation' || (!!input.constellation && input.constellation.nodes.length <= SMALL_CLUSTER))) {
        const pose = poseFor(body, variant)
        const image = robots.robot(pose, variant === 0 ? null : hexToHue(accents[variant]))
        if (image) {
            const ratio = image.width / image.height
            const drawHeight = robotRect.size
            const drawWidth = drawHeight * ratio
            ctx.drawImage(image, robotRect.x + robotRect.size - drawWidth, robotRect.y, drawWidth, drawHeight)
        }
    }
}
