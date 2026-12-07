// Maps assembled results to the contract payload using whitelisted keys only. Nothing from the results is
// copied wholesale: every field below is written out by name.
import { validatePayload } from '../contract/payload.js'
import type { Assembled, Counts } from './types.ts'

export interface TaxonomyShape {
    sumTolerance: number
    genres: { id: string }[]
    places: { id: string }[]
    [key: string]: unknown
}

const DECIMALS = 4

function roundTo(value: number): number {
    const scale = Math.pow(10, DECIMALS)
    return Math.round(value * scale) / scale
}

// Rounds proportions to four decimals and pushes the rounding remainder into the largest entry,
// so every block sums to exactly 1.
function roundBlock(values: number[]): number[] {
    const rounded = values.map(roundTo)
    const remainder = roundTo(1 - rounded.reduce((total, value) => total + value, 0))
    if (remainder !== 0) {
        const largest = rounded.indexOf(Math.max(...rounded))
        rounded[largest] = roundTo(rounded[largest] + remainder)
    }
    return rounded
}

function roundCounts(proportions: Counts, allowedIds: string[]): Counts {
    const ids = allowedIds.filter((id) => (proportions[id] || 0) > 0)
    const values = roundBlock(ids.map((id) => proportions[id]))
    const result: Counts = {}
    ids.forEach((id, index) => {
        if (values[index] > 0) result[id] = values[index]
    })
    return result
}

export interface PayloadInput {
    assembled: Assembled
    year: number
    appVersion: string
    showCodeInConstellations: boolean
    secondGenre: string | null
}

export function buildPayload(input: PayloadInput, taxonomy: TaxonomyShape, schema: unknown): { payload: object; errors: string[] } {
    const { assembled } = input
    const genreIds = taxonomy.genres.map((genre) => genre.id)
    const placeIds = taxonomy.places.map((place) => place.id)
    const summary: { [key: string]: string } = {
        topBuildGenre: assembled.topGenre,
        topPlace: assembled.topPlace,
        activityBucket: assembled.activityBucket || '20-99'
    }
    if (assembled.secondGenre) summary.secondBuildGenre = assembled.secondGenre
    const payload = {
        schemaVersion: 1,
        appVersion: input.appVersion,
        year: input.year,
        build: roundCounts(assembled.buildProportions, genreIds),
        place: roundCounts(assembled.placeProportions, placeIds),
        hours: roundBlock(assembled.hoursProportions),
        weekdays: roundBlock(assembled.weekdaysProportions),
        summary,
        visibility: { showCodeInConstellations: input.showCodeInConstellations === true }
    }
    const verdict = validatePayload(payload, schema, taxonomy)
    return { payload, errors: verdict.errors }
}
