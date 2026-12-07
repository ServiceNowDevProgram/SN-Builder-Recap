import { APP_VERSION, readInt } from '../lib/props.ts'
import { assembleResults } from '../lib/assemble.ts'
import { buildPayload } from '../lib/payload-builder.ts'
import { classifier, genreLabel, GENRE_ORDER, HOUR_BUCKET_IDS, payloadSchema, PLACE_ORDER, taxonomy } from '../lib/context.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'

export interface AssembleOutput extends StageOutcome {
    payloadJson: string
}

// Builds eras, archetype and the exact payload string. The payload is stored once and sent as is.
export function runAssemble(results: RunResults, showCodeInConstellations: boolean): AssembleOutput {
    const scan = results.scan
    const windowEndMonth = new Date(results.meta.windowEnd.replace(' ', 'T') + 'Z').getUTCMonth()
    const lastMonthIndex = new Date(results.meta.windowEnd.replace(' ', 'T') + 'Z').getUTCFullYear() > results.meta.year ? 11 : windowEndMonth
    const assembled = assembleResults(results, {
        genreOrder: GENRE_ORDER,
        placeOrder: PLACE_ORDER,
        hourBucketIds: HOUR_BUCKET_IDS,
        lowCodeGenres: taxonomy.genreFamilies.lowCode,
        proCodeGenres: taxonomy.genreFamilies.proCode,
        minSavesPerEra: readInt('min_saves_per_era'),
        labelFor: genreLabel,
        activityBucketFor: classifier.activityBucketFor,
        lastMonthIndex,
        variantSeed: scan ? scan.recordDays : 0
    })
    results.assembled = assembled
    if (!assembled || !scan || scan.recordDays < readInt('min_saves_to_share')) {
        return { done: true, teaser: 'Adding it all up. Carry the one.', progress: 100, payloadJson: '' }
    }
    const { payload, errors } = buildPayload({ assembled, year: results.meta.year, appVersion: APP_VERSION, showCodeInConstellations, secondGenre: assembled.secondGenre }, taxonomy, payloadSchema)
    if (errors.length > 0) throw new Error(`The payload failed its own schema check: ${errors.join('; ')}`)
    return { done: true, teaser: 'Adding it all up. Carry the one.', progress: 100, payloadJson: JSON.stringify(payload) }
}
