import { arrayToProportions, computeEras, pickArchetype, rankKeys, toProportions } from './analysis.ts'
import type { ArchetypeMetrics } from './analysis.ts'
import type { Assembled, RunResults } from './types.ts'

export interface AssembleConfig {
    genreOrder: string[]
    placeOrder: string[]
    hourBucketIds: string[]
    lowCodeGenres: string[]
    proCodeGenres: string[]
    minSavesPerEra: number
    labelFor: (genreId: string) => string
    activityBucketFor: (recordDays: number) => string | null
    lastMonthIndex: number
    variantSeed: number
}

// Turns raw scan aggregates into the proportions, eras and archetype shown in the story and shared (in part).
export function assembleResults(results: RunResults, config: AssembleConfig): Assembled | null {
    const scan = results.scan
    if (!scan || scan.recordDays === 0) return null
    const buildProportions = toProportions(scan.buildDays)
    const placeProportions = toProportions(scan.placeDays)
    const hoursProportions = arrayToProportions(scan.hourMinutes)
    const weekdaysProportions = arrayToProportions(scan.weekdayMinutes)
    const rankedGenres = rankKeys(scan.buildDays, config.genreOrder)
    const rankedPlaces = rankKeys(scan.placeDays, config.placeOrder)
    const { eras, quietMonths } = computeEras(scan.monthGenreDays, scan.monthTotals, config.minSavesPerEra, config.lastMonthIndex, config.genreOrder)
    const metrics: ArchetypeMetrics = {
        build: buildProportions,
        hours: hoursProportions,
        weekdays: weekdaysProportions,
        hourBucketIds: config.hourBucketIds,
        lowCodeGenres: config.lowCodeGenres,
        proCodeGenres: config.proCodeGenres
    }
    return {
        topGenre: rankedGenres[0],
        secondGenre: rankedGenres[1] || null,
        topPlace: rankedPlaces[0],
        topGenreShare: buildProportions[rankedGenres[0]],
        eras,
        quietMonths,
        archetype: pickArchetype(metrics, config.labelFor, config.variantSeed),
        buildProportions,
        placeProportions,
        hoursProportions,
        weekdaysProportions,
        activityBucket: config.activityBucketFor(scan.recordDays)
    }
}
