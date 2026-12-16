import { GlideRecord, gs } from '@servicenow/glide'
import { cancelRun, resumeRun, startRun } from './engine.ts'
import { readInt, readString } from './lib/props.ts'
import { findRunForUser, nowUtc, parseJson, readResults, readStageLog } from './lib/run-store.ts'
import { genreLabel } from './lib/context.ts'
import type { RunResults } from './lib/types.ts'
import { runPreflight } from './preflight.ts'
import { worker } from './worker-client.ts'
import type { WorkerResult } from './worker-client.ts'

const ROLE = 'x_snc_bldrecap.user'

function reply(response: any, status: number, body: object) {
    response.setStatus(status)
    response.setContentType('application/json')
    response.setBody(body)
}

function fail(response: any, status: number, error: string, message: string) {
    reply(response, status, { error, message })
}

function workerFailure(response: any, result: WorkerResult) {
    reply(response, 502, { error: result.error, message: result.message, workerStatus: result.status })
}

// Every route runs through here: role check, then the user is taken from the session, never from the request.
function secured(handler: (request: any, response: any, userId: string, run: GlideRecord | null) => void) {
    return (request: any, response: any) => {
        if (!gs.isLoggedIn() || !gs.hasRole(ROLE)) {
            fail(response, 403, 'forbidden', `You need the ${ROLE} role (admins have it automatically).`)
            return
        }
        const userId = gs.getUserID()
        try {
            handler(request, response, userId, findRunForUser(userId))
        } catch (handlerError) {
            fail(response, 500, 'server_error', String(handlerError).slice(0, 300))
        }
    }
}

function body(request: any): any {
    const data = request.body && request.body.data
    return data && typeof data === 'object' ? data : {}
}

function truthy(value: string | null): boolean {
    return value === '1' || value === 'true'
}

function storedToken(run: GlideRecord): string {
    const element = run.getElement('share_token') as any
    return (element && element.getDecryptedValue()) || ''
}

function resolveTopTracks(results: RunResults) {
    const tracks = (results.scan && results.scan.topTracks) || []
    return tracks.map((track) => {
        const record = new GlideRecord('sys_metadata')
        const exists = record.get('sys_id', track.recordId)
        return {
            genre: track.genre,
            genreLabel: genreLabel(track.genre),
            saves: track.saves,
            // Names are resolved live and exist only in this response, never in stored data.
            name: exists ? record.getValue('sys_name') || 'Untitled' : null,
            type: exists ? record.getValue('sys_class_name') : null
        }
    })
}

function publicResults(results: RunResults | null) {
    if (!results) return null
    return {
        year: results.meta.year,
        windowEnd: results.meta.windowEnd,
        timeZoneName: results.meta.timeZone.name,
        chunkMode: results.meta.chunkMode,
        shippedFilter: results.meta.shippedFilter || 'off',
        scan: results.scan,
        codeHabits: results.codeHabits,
        lowCode: results.lowCode,
        updateSets: results.updateSets,
        assembled: results.assembled
    }
}

function buildState(run: GlideRecord | null) {
    const config = {
        minRecordDaysToShare: readInt('min_saves_to_share'),
        retentionDays: readInt('results_retention_days'),
        githubUrl: readString('github_url'),
        shareUrl: readString('share_url'),
        endpointConfigured: readString('endpoint_url') !== ''
    }
    if (!run) return { run: null, config }
    const results = readResults(run)
    const status = run.getValue('status')
    const recordDays = results && results.scan ? results.scan.recordDays : 0
    return {
        config,
        run: {
            id: run.getUniqueValue(),
            year: parseInt(run.getValue('year'), 10),
            status,
            currentStage: run.getValue('current_stage'),
            progressPercent: parseInt(run.getValue('progress_percent'), 10) || 0,
            stageLog: readStageLog(run),
            errorMessage: run.getValue('error_message'),
            startedAt: run.getValue('started_at'),
            completedAt: run.getValue('completed_at'),
            purgeAfter: run.getValue('purge_after'),
            updatedAt: run.getValue('sys_updated_on'),
            shareOptIn: truthy(run.getValue('share_opt_in')),
            twinCode: run.getValue('twin_code'),
            hasToken: storedToken(run) !== '',
            showCode: truthy(run.getValue('show_code')),
            twinsiesSeen: truthy(run.getValue('twinsies_seen')),
            lastMatch: parseJson(run.getValue('last_match'), null),
            lastMatchCheckedAt: run.getValue('last_match_checked_at'),
            payload: run.getValue('payload'),
            minRecordDaysToShare: config.minRecordDaysToShare,
            canShare: status === 'complete' && run.getValue('payload') !== '' && recordDays >= config.minRecordDaysToShare,
            results: publicResults(results),
            topTracks: results && status === 'complete' ? resolveTopTracks(results) : []
        }
    }
}

const handleGetState = secured((request, response, userId, run) => reply(response, 200, buildState(run)))

const handleGetPreflight = secured((request, response) => reply(response, 200, { checks: runPreflight() }))

const handlePostStart = secured((request, response, userId, run) => {
    if (run && (run.getValue('status') === 'queued' || run.getValue('status') === 'running')) {
        fail(response, 409, 'already_running', 'A run is already in progress.')
        return
    }
    const showCode = run ? truthy(run.getValue('show_code')) : true
    const started = startRun(userId, gs.getUserName(), showCode)
    reply(response, 202, buildState(started))
})

const handlePostCancel = secured((request, response, userId, run) => {
    if (!run) return fail(response, 404, 'no_run', 'There is no run to cancel.')
    cancelRun(run)
    reply(response, 200, buildState(run))
})

const handlePostResume = secured((request, response, userId, run) => {
    if (!run) return fail(response, 404, 'no_run', 'There is no run to resume.')
    resumeRun(run)
    reply(response, 202, buildState(run))
})

function storeMatch(run: GlideRecord, match: object) {
    run.setValue('last_match', JSON.stringify(match))
    run.setValue('last_match_checked_at', nowUtc())
}

const handlePostShare = secured((request, response, userId, run) => {
    if (!run) return fail(response, 404, 'no_run', 'There is nothing to share yet.')
    const state = buildState(run) as { run: { canShare: boolean } }
    if (!state.run.canShare) return fail(response, 409, 'cannot_share', 'There is not enough activity to share, or the run is not complete.')
    const payloadJson = run.getValue('payload')
    const twinCode = run.getValue('twin_code')
    if (!twinCode) {
        const created = worker.create(payloadJson)
        if (!created.ok) return workerFailure(response, created)
        run.setValue('twin_code', created.body.twinCode)
        run.setValue('share_token', created.body.token)
        run.setValue('share_opt_in', true)
        storeMatch(run, created.body.match)
    } else {
        const updated = worker.update(twinCode, storedToken(run), payloadJson)
        if (!updated.ok) return workerFailure(response, updated)
        run.setValue('share_opt_in', true)
        storeMatch(run, updated.body.match)
    }
    run.update()
    reply(response, 200, buildState(run))
})

const handlePostMatch = secured((request, response, userId, run) => {
    const twinCode = run && run.getValue('twin_code')
    if (!run || !twinCode) return fail(response, 404, 'not_shared', 'You have not shared yet.')
    const checked = worker.match(twinCode, storedToken(run))
    if (!checked.ok) return workerFailure(response, checked)
    storeMatch(run, checked.body.match)
    run.update()
    reply(response, 200, buildState(run))
})

const handleGetConstellation = secured((request, response, userId, run) => {
    const twinCode = run && run.getValue('twin_code')
    if (!run || !twinCode) return fail(response, 404, 'not_shared', 'You have not shared yet.')
    const result = worker.constellation(twinCode, storedToken(run))
    if (!result.ok) return workerFailure(response, result)
    reply(response, 200, result.body)
})

// Before sharing, the toggle edits the stored payload (so the reviewed JSON is what gets sent). After
// sharing it also calls PATCH /visibility, which works even once the local payload has been purged.
const handlePostVisibility = secured((request, response, userId, run) => {
    if (!run) return fail(response, 404, 'no_run', 'There is no run yet.')
    const requested = body(request).show === true
    const twinCode = run.getValue('twin_code')
    if (twinCode) {
        const patched = worker.patchVisibility(twinCode, storedToken(run), requested)
        if (!patched.ok) return workerFailure(response, patched)
    }
    run.setValue('show_code', requested)
    const payloadJson = run.getValue('payload')
    if (payloadJson) {
        const payload = parseJson<any>(payloadJson, null)
        if (payload && payload.visibility) {
            payload.visibility.showCodeInConstellations = requested
            run.setValue('payload', JSON.stringify(payload))
        }
    }
    run.update()
    reply(response, 200, buildState(run))
})

const handleDeleteShared = secured((request, response, userId, run) => {
    const twinCode = run && run.getValue('twin_code')
    if (!run || !twinCode) return fail(response, 404, 'not_shared', 'You have not shared anything.')
    const removed = worker.remove(twinCode, storedToken(run))
    if (!removed.ok && removed.status !== 404) return workerFailure(response, removed)
    run.setValue('twin_code', '')
    run.setValue('share_token', '')
    run.setValue('share_opt_in', false)
    run.setValue('last_match', '')
    run.setValue('last_match_checked_at', '')
    run.setValue('twinsies_seen', false)
    run.update()
    reply(response, 200, buildState(run))
})

export function clearLocalData(run: GlideRecord) {
    run.setValue('results', '')
    run.setValue('payload', '')
    run.setValue('stage_log', '')
    run.setValue('last_match', '')
    run.setValue('status', 'purged')
    run.update()
}

const handleDeleteLocal = secured((request, response, userId, run) => {
    if (!run) return fail(response, 404, 'no_run', 'There is nothing stored.')
    clearLocalData(run)
    reply(response, 200, buildState(run))
})

const handleGetToken = secured((request, response, userId, run) => {
    const token = run ? storedToken(run) : ''
    if (!run || !token) return fail(response, 404, 'no_token', 'There is no token stored.')
    reply(response, 200, { twinCode: run.getValue('twin_code'), token })
})

const handlePostTwinsiesSeen = secured((request, response, userId, run) => {
    if (!run) return fail(response, 404, 'no_run', 'There is no run yet.')
    run.setValue('twinsies_seen', true)
    run.update()
    reply(response, 200, buildState(run))
})


export function getState(request: any, response: any) {
    handleGetState(request, response)
}

export function getPreflight(request: any, response: any) {
    handleGetPreflight(request, response)
}

export function postStart(request: any, response: any) {
    handlePostStart(request, response)
}

export function postCancel(request: any, response: any) {
    handlePostCancel(request, response)
}

export function postResume(request: any, response: any) {
    handlePostResume(request, response)
}

export function postShare(request: any, response: any) {
    handlePostShare(request, response)
}

export function postMatch(request: any, response: any) {
    handlePostMatch(request, response)
}

export function getConstellation(request: any, response: any) {
    handleGetConstellation(request, response)
}

export function postVisibility(request: any, response: any) {
    handlePostVisibility(request, response)
}

export function deleteShared(request: any, response: any) {
    handleDeleteShared(request, response)
}

export function deleteLocal(request: any, response: any) {
    handleDeleteLocal(request, response)
}

export function getToken(request: any, response: any) {
    handleGetToken(request, response)
}

export function postTwinsiesSeen(request: any, response: any) {
    handlePostTwinsiesSeen(request, response)
}
