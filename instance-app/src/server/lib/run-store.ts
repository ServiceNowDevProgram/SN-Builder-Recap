import { GlideDateTime, GlideRecord, gs } from '@servicenow/glide'
import { RUN_TABLE } from './props.ts'
import type { RunResults, StageLogEntry } from './types.ts'

export function loadRunById(runId: string): GlideRecord | null {
    const run = new GlideRecord(RUN_TABLE)
    return run.get('sys_id', runId) ? run : null
}

export function findRunForUser(userId: string): GlideRecord | null {
    const run = new GlideRecord(RUN_TABLE)
    run.addQuery('user', userId)
    run.orderByDesc('year')
    run.setLimit(1)
    run.query()
    return run.next() ? run : null
}

export function parseJson<T>(text: string | null | undefined, fallback: T): T {
    if (!text) return fallback
    try {
        return JSON.parse(text) as T
    } catch (parseError) {
        return fallback
    }
}

export function readResults(run: GlideRecord): RunResults | null {
    return parseJson<RunResults | null>(run.getValue('results'), null)
}

export function readStageLog(run: GlideRecord): StageLogEntry[] {
    return parseJson<StageLogEntry[]>(run.getValue('stage_log'), [])
}

export function nowUtc(): string {
    return new GlideDateTime().getValue()
}

export function addDaysUtc(days: number): string {
    const when = new GlideDateTime()
    when.addDaysUTC(days)
    return when.getValue()
}

export function currentUserId(): string {
    return gs.getUserID()
}
