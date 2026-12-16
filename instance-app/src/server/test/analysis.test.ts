import { test } from 'node:test'
import assert from 'node:assert/strict'
import taxonomy from '../contract/taxonomy.js'
import payloadSchema from '../contract/payload-schema.js'
import { createClassifier } from '../contract/classify.js'
import { applyRows, arrayToProportions, computeEras, emptyScan, rankKeys, toProportions } from '../lib/analysis.ts'
import type { ScanRow } from '../lib/analysis.ts'
import { assembleResults } from '../lib/assemble.ts'
import { buildPayload } from '../lib/payload-builder.ts'
import { buildChunks, dayCountOfYear, formatUtcDateTime, localParts, parseUtcDateTime, resolveAnalysisYear } from '../lib/time.ts'
import { validatePayload } from '../contract/payload.js'
import { keepQuery, leftOutQuery, parseShippedFilterMode, resolveShippedFilterLevel, updateSetKeepQuery } from '../lib/shipped.ts'
import type { RunResults } from '../lib/types.ts'

const classifier = createClassifier(taxonomy)
const flatOffsets = (minutes: number, year = 2026) => Array.from({ length: dayCountOfYear(year) }, () => minutes)
const genreOrder = taxonomy.genres.map((genre: { id: string }) => genre.id)
const placeOrder = taxonomy.places.map((place: { id: string }) => place.id)
const row = (recordId: string, className: string, at: string, kind: 'created' | 'updated' = 'updated', scopeName = 'global', modCount = 1): ScanRow => ({ recordId, className, scopeName, at, kind, modCount })

test('time: parse and format round trip, chunking and the January rule', () => {
    assert.equal(formatUtcDateTime(parseUtcDateTime('2026-03-04 05:06:07')), '2026-03-04 05:06:07')
    const months = buildChunks(Date.UTC(2026, 0, 1), Date.UTC(2026, 3, 15), 'month')
    assert.equal(months.length, 4)
    assert.deepEqual(months[0], ['2026-01-01 00:00:00', '2026-02-01 00:00:00'])
    assert.deepEqual(months[3], ['2026-04-01 00:00:00', '2026-04-15 00:00:00'])
    const weeks = buildChunks(Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 20), 'week')
    assert.equal(weeks.length, 3)
    assert.equal(resolveAnalysisYear('', new Date(Date.UTC(2027, 0, 10))), 2026)
    assert.equal(resolveAnalysisYear('', new Date(Date.UTC(2026, 11, 7))), 2026)
    assert.equal(resolveAnalysisYear('2024', new Date(Date.UTC(2026, 11, 7))), 2024)
    assert.equal(resolveAnalysisYear('banana', new Date(Date.UTC(2026, 11, 7))), 2026)
})

test('time: local parts shift by the day offset, and the weekday is Monday first', () => {
    const offsets = flatOffsets(120)
    const parts = localParts(parseUtcDateTime('2026-12-06 23:30:00'), 2026, offsets)
    assert.equal(parts.dateKey, '2026-12-07')
    assert.equal(parts.hour, 1)
    assert.equal(parts.weekdayMondayFirst, 0)
    assert.equal(parts.month, 11)
    const dstOffsets = flatOffsets(60)
    for (let day = 90; day < 300; day += 1) dstOffsets[day] = 120
    assert.equal(localParts(parseUtcDateTime('2026-01-15 12:00:00'), 2026, dstOffsets).hour, 13)
    assert.equal(localParts(parseUtcDateTime('2026-07-15 12:00:00'), 2026, dstOffsets).hour, 14)
})

test('scan: ignored classes are dropped before anything is counted', () => {
    const state = applyRows(emptyScan(), [row('a1', 'sys_scope_privilege', '2026-02-02 10:00:00'), row('a2', 'mb_dashboard_stats', '2026-02-02 10:01:00'), row('a3', 'sys_script', '2026-02-02 10:02:00')], classifier, 2026, flatOffsets(0))
    assert.equal(state.ignoredRows, 2)
    assert.equal(state.recordDays, 1)
    assert.deepEqual(state.buildDays, { br_metal: 1 })
})

test('scan: a record saved many times on one day is one record-day, and two days are two', () => {
    const rows = [row('r1', 'sys_script', '2026-02-02 09:00:00'), row('r1', 'sys_script', '2026-02-02 09:00:00', 'created'), row('r1', 'sys_script', '2026-02-03 09:00:00')]
    const state = applyRows(emptyScan(), rows, classifier, 2026, flatOffsets(0))
    assert.equal(state.recordDays, 2)
})

test('scan: a 300-file deploy in one minute is one activity minute', () => {
    const rows = Array.from({ length: 300 }, (_, index) => row(`deploy${index}`, 'sys_ux_lib_asset', `2026-05-05 02:10:${String(index % 60).padStart(2, '0')}`))
    const state = applyRows(emptyScan(), rows, classifier, 2026, flatOffsets(0))
    assert.equal(state.recordDays, 300)
    assert.equal(state.activityMinutes, 1)
    assert.equal(state.hourMinutes[0], 1)
    assert.deepEqual(state.buildDays, { ui_punk: 300 })
})

test('scan: rhythm uses the user timezone, places follow the scope', () => {
    const rows = [row('p1', 'sys_script', '2026-06-01 22:30:00', 'updated', 'x_acme_payroll'), row('p2', 'sys_hub_flow', '2026-06-01 07:00:00', 'updated', 'sn_hr_core')]
    const state = applyRows(emptyScan(), rows, classifier, 2026, flatOffsets(120))
    assert.equal(state.hourMinutes[0], 1) // 22:30 UTC is 00:30 local on 2026-06-02
    assert.equal(state.hourMinutes[2], 1) // 07:00 UTC is 09:00 local
    assert.deepEqual(state.placeDays, { custom_builder: 1, hr: 1 })
    assert.equal(state.weekdayMinutes[1], 1) // Tuesday local
    assert.equal(state.weekdayMinutes[0], 1)
})

test('scan: events that fall outside the analysis year in local time are skipped', () => {
    const state = applyRows(emptyScan(), [row('y1', 'sys_script', '2026-12-31 23:30:00')], classifier, 2026, flatOffsets(120))
    assert.equal(state.recordDays, 0)
})

test('scan: top tracks keep the five most saved records, one entry per record', () => {
    const rows = [1, 2, 3, 4, 5, 6, 7].map((count) => row(`t${count}`, 'sys_script', `2026-03-0${count} 10:00:00`, 'updated', 'global', count * 10))
    rows.push(row('t7', 'sys_script', '2026-03-09 10:00:00', 'updated', 'global', 5))
    const state = applyRows(emptyScan(), rows, classifier, 2026, flatOffsets(0))
    assert.equal(state.topTracks.length, 5)
    assert.equal(state.topTracks[0].recordId, 't7')
    assert.equal(state.topTracks[0].saves, 70)
    assert.equal(new Set(state.topTracks.map((track) => track.recordId)).size, 5)
})

test('scan: top tracks skip experimental records and collapse identical child records', () => {
    const rows = [row('f1', 'sys_hub_flow', '2026-03-01 10:00:00', 'updated', 'global', 40), row('f2', 'sys_hub_action_instance', '2026-03-01 10:01:00', 'updated', 'global', 40), row('x1', 'sys_properties', '2026-03-02 10:00:00', 'updated', 'global', 9000)]
    const state = applyRows(emptyScan(), rows, classifier, 2026, flatOffsets(0))
    assert.deepEqual(state.topTracks.map((track) => track.recordId), ['f1'])
})

test('eras merge consecutive months and mark quiet months', () => {
    const month = (genre: string, count: number) => ({ [genre]: count })
    const monthGenreDays = [month('flow_fi', 12), month('flow_fi', 15), month('br_metal', 3), month('br_metal', 20), month('si_jazz', 40), {}, {}, {}, {}, {}, {}, {}]
    const monthTotals = [12, 15, 3, 20, 40, 0, 0, 0, 0, 0, 0, 0]
    const { eras, quietMonths } = computeEras(monthGenreDays, monthTotals, 10, 5, genreOrder)
    assert.deepEqual(eras, [{ startMonth: 0, endMonth: 1, genre: 'flow_fi' }, { startMonth: 3, endMonth: 3, genre: 'br_metal' }, { startMonth: 4, endMonth: 4, genre: 'si_jazz' }])
    assert.deepEqual(quietMonths, [2, 5])
})

test('ranking breaks ties by taxonomy order and proportions sum to one', () => {
    assert.deepEqual(rankKeys({ si_jazz: 5, br_metal: 5, flow_fi: 1 }, genreOrder), ['br_metal', 'si_jazz', 'flow_fi'])
    const shares = toProportions({ a: 1, b: 3 })
    assert.equal(shares.a + shares.b, 1)
    assert.equal(arrayToProportions([0, 0]).join(), '0,0')
})

function resultsWith(overrides: { build: { [key: string]: number }; hours?: number[]; weekdays?: number[]; place?: { [key: string]: number } }): RunResults {
    const scan = emptyScan()
    scan.buildDays = overrides.build
    scan.placeDays = overrides.place || { global_citizen: 10 }
    scan.hourMinutes = overrides.hours || [1, 1, 10, 10, 10, 1]
    scan.weekdayMinutes = overrides.weekdays || [5, 5, 5, 5, 5, 1, 1]
    scan.recordDays = Object.keys(overrides.build).reduce((total, key) => total + overrides.build[key], 0)
    scan.monthGenreDays[0] = { ...overrides.build }
    scan.monthTotals[0] = scan.recordDays
    return { version: 1, meta: {} as RunResults['meta'], scan, codeHabits: null, lowCode: null, updateSets: null, assembled: null }
}

function assemble(results: RunResults) {
    return assembleResults(results, {
        genreOrder,
        placeOrder,
        hourBucketIds: taxonomy.hourBuckets.map((bucket: { id: string }) => bucket.id),
        lowCodeGenres: taxonomy.genreFamilies.lowCode,
        proCodeGenres: taxonomy.genreFamilies.proCode,
        minSavesPerEra: 10,
        labelFor: (id: string) => taxonomy.genres.find((genre: { id: string }) => genre.id === id).label,
        activityBucketFor: classifier.activityBucketFor,
        lastMonthIndex: 11,
        variantSeed: 0
    })
}

test('archetypes: first matching rule wins and the fallback applies', () => {
    assert.equal(assemble(resultsWith({ build: { br_metal: 40, si_jazz: 30, cs_pop: 30 }, hours: [20, 0, 5, 5, 5, 40] }))?.archetype.id, 'night_owl')
    assert.equal(assemble(resultsWith({ build: { br_metal: 40, si_jazz: 30, cs_pop: 30 }, hours: [0, 30, 5, 5, 5, 5] }))?.archetype.id, 'early_bird')
    assert.equal(assemble(resultsWith({ build: { br_metal: 40, si_jazz: 30, cs_pop: 30 }, weekdays: [1, 1, 1, 1, 1, 5, 5] }))?.archetype.id, 'weekend_warrior')
    assert.equal(assemble(resultsWith({ build: { br_metal: 80, si_jazz: 20 } }))?.archetype.id, 'one_genre_wonder')
    assert.equal(assemble(resultsWith({ build: { flow_fi: 40, uip_easy: 30, catalog_country: 20, br_metal: 10 } }))?.archetype.id, 'low_code_maestro')
    assert.equal(assemble(resultsWith({ build: { br_metal: 30, si_jazz: 25, cs_pop: 20, portal_indie: 15, flow_fi: 10 } }))?.archetype.id, 'script_purist')
    const hopper = assemble(resultsWith({ build: { br_metal: 20, si_jazz: 18, cs_pop: 16, flow_fi: 15, ui_punk: 12, schema_drone: 10, acl_hardcore: 9 } }))
    assert.equal(hopper?.archetype.id, 'genre_hopper')
    assert.equal(assemble(resultsWith({ build: { br_metal: 30, flow_fi: 30, ui_punk: 40 }, hours: [0, 0, 40, 40, 20, 0], weekdays: [1, 1, 1, 1, 1, 0, 0] }))?.archetype.id, 'nine_to_fiver')
    assert.equal(assemble(resultsWith({ build: { br_metal: 30, flow_fi: 30, ui_punk: 40 } }))?.archetype.id, 'steady_builder')
    assert.equal(assemble(resultsWith({ build: { br_metal: 30, flow_fi: 30, ui_punk: 40 } }))?.archetype.evidence.length, 2)
})

test('assemble returns null with no activity', () => {
    assert.equal(assemble(resultsWith({ build: {} })), null)
})

test('payload: builder output validates and sums to one after rounding', () => {
    const assembled = assemble(resultsWith({ build: { br_metal: 31, flow_fi: 22, si_jazz: 12, cs_pop: 10, ui_punk: 10, uib_techno: 5, schema_drone: 5, experimental: 5 }, place: { global_citizen: 7, custom_builder: 3 } }))!
    const { payload, errors } = buildPayload({ assembled, year: 2026, appVersion: '1.0.0', showCodeInConstellations: true, secondGenre: assembled.secondGenre }, taxonomy, payloadSchema)
    assert.deepEqual(errors, [])
    assert.equal(validatePayload(payload, payloadSchema, taxonomy).ok, true)
    const typed = payload as { summary: { topBuildGenre: string; secondBuildGenre: string; activityBucket: string }; visibility: { showCodeInConstellations: boolean } }
    assert.equal(typed.summary.topBuildGenre, 'br_metal')
    assert.equal(typed.summary.secondBuildGenre, 'flow_fi')
    assert.equal(typed.summary.activityBucket, '100-499')
    assert.equal(typed.visibility.showCodeInConstellations, true)
})

test('payload: visibility opt-out is carried through', () => {
    const assembled = assemble(resultsWith({ build: { br_metal: 60, flow_fi: 40 } }))!
    const { payload } = buildPayload({ assembled, year: 2026, appVersion: '1.0.0', showCodeInConstellations: false, secondGenre: assembled.secondGenre }, taxonomy, payloadSchema)
    assert.equal((payload as { visibility: { showCodeInConstellations: boolean } }).visibility.showCodeInConstellations, false)
})

test('leak test: planted scope, record and user names never reach the payload or the stored results', () => {
    const planted = { scope: 'x_acme_payroll', record: 'Payroll Approval Business Rule', user: 'jane.doe@acme.example', table: 'x_acme_payroll_claim', updateSet: 'Payroll hotfix test' }
    const rows = [
        row('0123456789abcdef0123456789abcdef', 'sys_script', '2026-04-01 09:00:00', 'updated', planted.scope, 12),
        row('fedcba9876543210fedcba9876543210', planted.table, '2026-04-02 09:00:00', 'updated', planted.scope, 3)
    ]
    const results = resultsWith({ build: { br_metal: 1 } })
    results.scan = applyRows(emptyScan(), rows, classifier, 2026, flatOffsets(0))
    const assembled = assemble(results)!
    const { payload } = buildPayload({ assembled, year: 2026, appVersion: '1.0.0', showCodeInConstellations: true, secondGenre: assembled.secondGenre }, taxonomy, payloadSchema)
    const serializedPayload = JSON.stringify(payload)
    const serializedResults = JSON.stringify({ ...results, assembled })
    Object.values(planted).forEach((secret) => {
        assert.ok(!serializedPayload.includes(secret), `payload leaked: ${secret}`)
        assert.ok(!serializedPayload.toLowerCase().includes('acme'), 'payload leaked a fragment')
    })
    // Local results hold a record id and a genre id for top tracks, but never names, scopes, users, tables or update sets.
    ;[planted.scope, planted.record, planted.user, planted.updateSet, planted.table].forEach((secret) => assert.ok(!serializedResults.includes(secret), `results leaked: ${secret}`))
})

test('shipped content filter: levels, admin default and the empty-reference rule', () => {
    assert.equal(parseShippedFilterMode('always'), 'always')
    assert.equal(parseShippedFilterMode(' OFF '), 'off')
    assert.equal(parseShippedFilterMode(''), 'admin')
    assert.equal(parseShippedFilterMode('sometimes'), 'admin')
    assert.equal(resolveShippedFilterLevel('admin', 'admin'), 'strict')
    assert.equal(resolveShippedFilterLevel('admin', 'jane.builder'), 'off')
    assert.equal(resolveShippedFilterLevel('always', 'jane.builder'), 'standard')
    assert.equal(resolveShippedFilterLevel('always', 'admin'), 'strict')
    assert.equal(resolveShippedFilterLevel('off', 'admin'), 'off')
    // Builder Recap's own records never count, whatever the level.
    for (const level of ['off', 'standard', 'strict'] as const) {
        assert.ok(keepQuery(level).startsWith('sys_scope.scope!=x_snc_bldrecap^ORsys_scopeISEMPTY'), level)
    }
    assert.equal(keepQuery('off'), 'sys_scope.scope!=x_snc_bldrecap^ORsys_scopeISEMPTY')
    // A dot-walked "!=" drops rows with an empty reference, so standard keeps empty packages explicitly.
    assert.match(keepQuery('standard'), /sys_package\.sys_class_nameNOT INsys_plugins,sys_store_app\^ORsys_packageISEMPTY/)
    assert.match(keepQuery('standard'), /sys_scope\.sys_class_name!=sys_store_app\^ORsys_scopeISEMPTY$/)
    // Strict drops empty packages on purpose.
    assert.match(keepQuery('strict'), /\^sys_packageISNOTEMPTY\^sys_package\.sys_class_nameNOT INsys_plugins,sys_store_app\^/)
    assert.equal(leftOutQuery('off'), '')
    assert.equal(leftOutQuery('standard'), 'sys_package.sys_class_nameINsys_plugins,sys_store_app^ORsys_scope.sys_class_name=sys_store_app^sys_scope.scope!=x_snc_bldrecap^ORsys_scopeISEMPTY')
    assert.ok(leftOutQuery('strict').startsWith('sys_packageISEMPTY^ORsys_package.sys_class_nameIN'))
    assert.equal(emptyScan().shippedRecords, 0)
    assert.equal(updateSetKeepQuery('off'), 'application.scope!=x_snc_bldrecap^ORapplicationISEMPTY')
    assert.equal(updateSetKeepQuery('strict'), 'application.scope!=x_snc_bldrecap^ORapplicationISEMPTY^application.sys_class_name!=sys_store_app^ORapplicationISEMPTY')
})
