// Pure analysis logic: scan aggregation, eras, proportions, archetype. No platform imports, so it is
// unit-tested in Node.
import { archetypes } from '../config/archetypes.ts'
import type { ArchetypeConfig } from '../config/archetypes.ts'
import { localParts, parseUtcDateTime } from './time.ts'
import type { ArchetypeResult, Counts, Era, ScanResults, TopTrack } from './types.ts'

export interface ScanRow {
    recordId: string
    className: string
    scopeName: string
    at: string // UTC "YYYY-MM-DD HH:MM:SS"
    kind: 'created' | 'updated'
    modCount: number
}

export interface Classifier {
    classifyName(name: string): string | null
    classifyScope(scope: string): string
}

export const TOP_TRACK_LIMIT = 5

export function emptyScan(): ScanResults {
    return {
        complete: false,
        chunkIndex: 0,
        rowsRead: 0,
        truncated: false,
        recordDays: 0,
        ignoredRows: 0,
        shippedRecords: 0,
        buildDays: {},
        placeDays: {},
        monthGenreDays: Array.from({ length: 12 }, () => ({})),
        monthTotals: Array.from({ length: 12 }, () => 0),
        hourMinutes: [0, 0, 0, 0, 0, 0],
        weekdayMinutes: [0, 0, 0, 0, 0, 0, 0],
        activityMinutes: 0,
        topTracks: []
    }
}

function bump(counts: Counts, key: string) {
    counts[key] = (counts[key] || 0) + 1
}

function insertTopTrack(tracks: TopTrack[], candidate: TopTrack) {
    // Child records of one flow or form share a genre and a save count; show them once.
    if (tracks.some((track) => track.genre === candidate.genre && track.saves === candidate.saves && track.recordId !== candidate.recordId)) return
    const existing = tracks.findIndex((track) => track.recordId === candidate.recordId)
    if (existing >= 0) {
        if (tracks[existing].saves >= candidate.saves) return
        tracks.splice(existing, 1)
    }
    tracks.push(candidate)
    tracks.sort((left, right) => right.saves - left.saves)
    if (tracks.length > TOP_TRACK_LIMIT) tracks.length = TOP_TRACK_LIMIT
}

// Folds one chunk of rows into the running scan state. Record-days and activity minutes are de-duplicated
// inside the chunk, which is why a record-day never needs to be stored by key.
export function applyRows(state: ScanResults, rows: ScanRow[], classifier: Classifier, year: number, offsetMinutesByDay: number[]): ScanResults {
    const recordDaysSeen: { [key: string]: boolean } = {}
    const minutesSeen: { [key: string]: boolean } = {}
    rows.forEach((row) => {
        const genre = classifier.classifyName(row.className)
        if (genre === null) {
            state.ignoredRows += 1
            return
        }
        const epochMs = parseUtcDateTime(row.at)
        if (isNaN(epochMs)) return
        const local = localParts(epochMs, year, offsetMinutesByDay)
        if (!local.dateKey.startsWith(String(year))) return
        const place = classifier.classifyScope(row.scopeName)
        const recordDayKey = `${row.recordId}|${local.dateKey}`
        if (!recordDaysSeen[recordDayKey]) {
            recordDaysSeen[recordDayKey] = true
            state.recordDays += 1
            bump(state.buildDays, genre)
            bump(state.placeDays, place)
            bump(state.monthGenreDays[local.month], genre)
            state.monthTotals[local.month] += 1
        }
        if (!minutesSeen[local.minuteKey]) {
            minutesSeen[local.minuteKey] = true
            state.activityMinutes += 1
            state.hourMinutes[Math.floor(local.hour / 4)] += 1
            state.weekdayMinutes[local.weekdayMondayFirst] += 1
        }
        if (row.kind === 'updated' && row.modCount > 0 && genre !== 'experimental') {
            insertTopTrack(state.topTracks, { genre, recordId: row.recordId, saves: row.modCount })
        }
    })
    return state
}

export function toProportions(counts: Counts): Counts {
    const total = Object.keys(counts).reduce((sum, key) => sum + counts[key], 0)
    const result: Counts = {}
    if (total === 0) return result
    Object.keys(counts).forEach((key) => {
        result[key] = counts[key] / total
    })
    return result
}

export function arrayToProportions(values: number[]): number[] {
    const total = values.reduce((sum, value) => sum + value, 0)
    return total === 0 ? values.map(() => 0) : values.map((value) => value / total)
}

// Highest count first; ties resolved by the taxonomy order passed in, so results are deterministic.
export function rankKeys(counts: Counts, order: string[]): string[] {
    return Object.keys(counts)
        .filter((key) => counts[key] > 0)
        .sort((left, right) => counts[right] - counts[left] || order.indexOf(left) - order.indexOf(right))
}

export function computeEras(monthGenreDays: Counts[], monthTotals: number[], minPerEra: number, lastMonthIndex: number, genreOrder: string[]): { eras: Era[]; quietMonths: number[] } {
    const eras: Era[] = []
    const quietMonths: number[] = []
    for (let month = 0; month <= lastMonthIndex; month += 1) {
        if (monthTotals[month] < minPerEra) {
            quietMonths.push(month)
            continue
        }
        const topGenre = rankKeys(monthGenreDays[month], genreOrder)[0]
        const previous = eras[eras.length - 1]
        if (previous && previous.genre === topGenre && previous.endMonth === month - 1) {
            previous.endMonth = month
        } else {
            eras.push({ startMonth: month, endMonth: month, genre: topGenre })
        }
    }
    return { eras, quietMonths }
}

export interface ArchetypeMetrics {
    build: Counts
    hours: number[]
    weekdays: number[]
    hourBucketIds: string[]
    lowCodeGenres: string[]
    proCodeGenres: string[]
}

function sumOf(values: number[]): number {
    return values.reduce((total, value) => total + value, 0)
}

function percent(value: number): string {
    return `${Math.round(value * 100)}%`
}

function hourShare(metrics: ArchetypeMetrics, bucketIds: string[]): number {
    return sumOf(bucketIds.map((id) => metrics.hours[metrics.hourBucketIds.indexOf(id)] || 0))
}

function familyShare(metrics: ArchetypeMetrics, genres: string[]): number {
    return sumOf(genres.map((id) => metrics.build[id] || 0))
}

// Returns evidence strings when the rule matches, otherwise null.
function evaluate(config: ArchetypeConfig, metrics: ArchetypeMetrics, labelFor: (genreId: string) => string): string[] | null {
    const rule = config.rule
    const topGenreId = Object.keys(metrics.build).sort((left, right) => metrics.build[right] - metrics.build[left])[0]
    const topShare = topGenreId ? metrics.build[topGenreId] : 0
    if (rule.type === 'hours') {
        const share = hourShare(metrics, rule.buckets)
        return share >= rule.min ? [`${percent(share)} of your activity in the ${rule.buckets.join(' and ')} hour blocks`, `Top genre: ${labelFor(topGenreId)}`] : null
    }
    if (rule.type === 'weekdays') {
        const share = sumOf(rule.days.map((day) => metrics.weekdays[day] || 0))
        return share >= rule.min ? [`${percent(share)} of your activity on Saturday and Sunday`, `Top genre: ${labelFor(topGenreId)}`] : null
    }
    if (rule.type === 'topGenre') {
        return topShare >= rule.min ? [`${percent(topShare)} of your work is ${labelFor(topGenreId)}`, `Everything else shares the remaining ${percent(1 - topShare)}`] : null
    }
    if (rule.type === 'family') {
        const genres = rule.family === 'lowCode' ? metrics.lowCodeGenres : metrics.proCodeGenres
        const share = familyShare(metrics, genres)
        const label = rule.family === 'lowCode' ? 'low-code' : 'pro-code'
        return share >= rule.min ? [`${percent(share)} of your work is ${label}`, `Top genre: ${labelFor(topGenreId)}`] : null
    }
    if (rule.type === 'genreCount') {
        const genres = Object.keys(metrics.build).filter((id) => metrics.build[id] >= rule.share)
        return genres.length >= rule.count ? [`${genres.length} genres at ${percent(rule.share)} or more`, `Top genre: ${labelFor(topGenreId)} at ${percent(topShare)}`] : null
    }
    if (rule.type === 'office') {
        const hours = hourShare(metrics, rule.hourBuckets)
        const weekdays = sumOf(metrics.weekdays.slice(0, 5))
        return hours >= rule.minHours && weekdays >= rule.minWeekdays ? [`${percent(hours)} of your activity between 8:00 and 16:00`, `${percent(weekdays)} of it on weekdays`] : null
    }
    return [`Top genre: ${labelFor(topGenreId)} at ${percent(topShare)}`, `${Object.keys(metrics.build).length} genres in play`]
}

export function pickArchetype(metrics: ArchetypeMetrics, labelFor: (genreId: string) => string, variantSeed: number): ArchetypeResult {
    for (const config of archetypes) {
        const evidence = evaluate(config, metrics, labelFor)
        if (evidence) {
            return {
                id: config.id,
                label: config.label,
                description: config.description,
                variant: config.variants[Math.abs(variantSeed) % config.variants.length],
                evidence
            }
        }
    }
    const fallback = archetypes[archetypes.length - 1]
    return { id: fallback.id, label: fallback.label, description: fallback.description, variant: fallback.variants[0], evidence: [] }
}
