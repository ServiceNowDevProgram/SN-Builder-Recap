import { GlideDateTime, GlideRecord, gs } from '@servicenow/glide'
import { activeQueueName, readInt, readString, RUN_TABLE, STAGE_EVENT } from './lib/props.ts'
import { parseShippedFilterMode, resolveShippedFilterLevel } from './lib/shipped.ts'
import { addDaysUtc, loadRunById, nowUtc, readResults, readStageLog } from './lib/run-store.ts'
import { buildChunks, dayCountOfYear, formatUtcDateTime, resolveAnalysisYear } from './lib/time.ts'
import type { RunResults, StageId, StageLogEntry, StageOutcome, TimeZoneInfo } from './lib/types.ts'
import { runPrepare } from './stages/prepare.ts'
import { runScan } from './stages/scan.ts'
import { runCodeHabits } from './stages/code-habits.ts'
import { runLowCode } from './stages/low-code.ts'
import { runUpdateSets } from './stages/update-sets.ts'
import { runAssemble } from './stages/assemble.ts'

export const STAGE_ORDER: StageId[] = ['prepare', 'scan', 'code_habits', 'low_code', 'update_sets', 'assemble']
const PING_STAGE = 'ping'

export function queueStage(run: GlideRecord, stageId: string) {
    gs.eventQueue(STAGE_EVENT, run, run.getUniqueValue(), stageId, activeQueueName())
}

// Offsets for every day of the year, computed in the user's own session timezone (the start request).
export function computeTimeZone(year: number): TimeZoneInfo {
    const offsets: number[] = []
    const days = dayCountOfYear(year)
    for (let day = 0; day < days; day += 1) {
        const noon = new GlideDateTime()
        noon.setValue(formatUtcDateTime(Date.UTC(year, 0, 1 + day, 12, 0, 0)))
        offsets.push(Math.round(noon.getTZOffset() / 60000))
    }
    return { name: gs.getSession().getTimeZoneName(), offsetMinutesByDay: offsets }
}

export function startRun(userId: string, userName: string, showCode: boolean): GlideRecord {
    const year = resolveAnalysisYear(gs.getProperty('x_snc_bldrecap.analysis_year') || '', new Date())
    const windowStart = Date.UTC(year, 0, 1)
    const now = Date.now()
    const windowEnd = Math.min(now, Date.UTC(year + 1, 0, 1))
    const results: RunResults = {
        version: 1,
        meta: {
            userName,
            year,
            windowStart: formatUtcDateTime(windowStart),
            windowEnd: formatUtcDateTime(windowEnd),
            chunkMode: 'month',
            chunks: buildChunks(windowStart, windowEnd, 'month'),
            timeZone: computeTimeZone(year),
            minRecordDaysToShare: readInt('min_saves_to_share'),
            shippedFilter: resolveShippedFilterLevel(parseShippedFilterMode(readString('shipped_content_filter')), userName)
        },
        scan: null,
        codeHabits: null,
        lowCode: null,
        updateSets: null,
        assembled: null
    }
    const existing = new GlideRecord(RUN_TABLE)
    existing.addQuery('user', userId)
    existing.addQuery('year', year)
    existing.setLimit(1)
    existing.query()
    const run = existing.next() ? existing : new GlideRecord(RUN_TABLE)
    if (!run.isValidRecord()) {
        run.initialize()
        run.setValue('user', userId)
        run.setValue('year', year)
        run.setValue('share_opt_in', false)
        run.setValue('show_code', showCode)
    }
    run.setValue('status', 'queued')
    run.setValue('current_stage', 'prepare')
    run.setValue('progress_percent', 0)
    run.setValue('stage_log', '[]')
    run.setValue('results', JSON.stringify(results))
    run.setValue('payload', '')
    run.setValue('error_message', '')
    run.setValue('started_at', nowUtc())
    run.setValue('completed_at', '')
    run.setValue('purge_after', '')
    if (run.isValidRecord()) run.update()
    else run.insert()
    queueStage(run, 'prepare')
    return run
}

export function cancelRun(run: GlideRecord) {
    const status = run.getValue('status')
    if (status === 'queued' || status === 'running') {
        run.setValue('status', 'cancelled')
        run.setValue('purge_after', addDaysUtc(readInt('results_retention_days')))
        run.update()
    }
}

export function resumeRun(run: GlideRecord) {
    if (run.getValue('status') !== 'failed') return
    const stageId = run.getValue('current_stage') || 'prepare'
    run.setValue('status', 'queued')
    run.setValue('error_message', '')
    run.update()
    queueStage(run, stageId)
}

function appendLog(log: StageLogEntry[], entry: StageLogEntry) {
    const existing = log.findIndex((item) => item.stageId === entry.stageId)
    if (existing >= 0) log[existing] = entry
    else log.push(entry)
}

function runStage(stageId: StageId, results: RunResults, run: GlideRecord): StageOutcome & { payloadJson?: string } {
    if (stageId === 'prepare') return runPrepare(results)
    if (stageId === 'scan') return runScan(results)
    if (stageId === 'code_habits') return runCodeHabits(results)
    if (stageId === 'low_code') return runLowCode(results)
    if (stageId === 'update_sets') return runUpdateSets(results)
    return runAssemble(results, run.getValue('show_code') === '1' || run.getValue('show_code') === 'true')
}

// Script Action entry point. Runs as system, takes the user from the run record, and does one bounded
// piece of work: one stage, or one chunk of the scan.
export function handleStageEvent(event: GlideRecord) {
    const runId = event.getValue('parm1')
    const stageId = event.getValue('parm2')
    if (stageId === PING_STAGE) {
        // Proves to preflight that the app's queue is being processed. sysevent itself is not readable from scope.
        gs.setProperty('x_snc_bldrecap.last_ping', `${runId}|${Date.now()}`)
        return
    }
    const run = loadRunById(runId)
    if (!run) return
    const status = run.getValue('status')
    if (status === 'cancelled' || status === 'complete' || status === 'purged') return
    const results = readResults(run)
    const log = readStageLog(run)
    const started = nowUtc()
    try {
        if (!results) throw new Error('The run has no working data. Start it again.')
        const typedStage = stageId as StageId
        run.setValue('status', 'running')
        run.setValue('current_stage', typedStage)
        const outcome = runStage(typedStage, results, run)
        run.setValue('results', JSON.stringify(results))
        run.setValue('progress_percent', outcome.progress)
        if (!outcome.done) {
            run.update()
            queueStage(run, typedStage)
            return
        }
        const skipped = typedStage === 'code_habits' && results.codeHabits && results.codeHabits.skipped
        appendLog(log, { stageId: typedStage, status: skipped ? 'skipped' : 'done', startedAt: started, finishedAt: nowUtc(), teaser: outcome.teaser })
        run.setValue('stage_log', JSON.stringify(log))
        const next = STAGE_ORDER[STAGE_ORDER.indexOf(typedStage) + 1]
        if (next) {
            run.update()
            queueStage(run, next)
            return
        }
        const payloadJson = (outcome as { payloadJson?: string }).payloadJson || ''
        run.setValue('payload', payloadJson)
        run.setValue('status', 'complete')
        run.setValue('completed_at', nowUtc())
        run.setValue('purge_after', addDaysUtc(readInt('results_retention_days')))
        run.update()
    } catch (stageError) {
        // The platform marks a throwing Script Action as processed, so failures are recorded here (V11).
        appendLog(log, { stageId: stageId as StageId, status: 'failed', startedAt: started, finishedAt: nowUtc(), teaser: '' })
        run.setValue('stage_log', JSON.stringify(log))
        run.setValue('status', 'failed')
        run.setValue('error_message', String(stageError).slice(0, 500))
        run.setValue('purge_after', addDaysUtc(readInt('results_retention_days')))
        run.update()
    }
}
