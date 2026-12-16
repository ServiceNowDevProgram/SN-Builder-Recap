import { GlideAggregate, GlideRecord } from '@servicenow/glide'
import { readInt } from '../lib/props.ts'
import { buildChunks, parseUtcDateTime } from '../lib/time.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'
import { emptyScan } from '../lib/analysis.ts'

// The oldest upgrade history entry is when this instance was set up. On a fresh PDI everything older came
// with the image. Returns '' when it cannot be read, which means no cutoff.
function instanceSetupTime(): string {
    try {
        const history = new GlideRecord('sys_upgrade_history')
        history.orderBy('sys_created_on')
        history.setLimit(1)
        history.query()
        return history.next() ? history.getValue('sys_created_on') || '' : ''
    } catch (readError) {
        return ''
    }
}

// Times one bounded month query for this user. If it is slow, the scan switches to week chunks (V3 guard).
export function runPrepare(results: RunResults): StageOutcome {
    const { meta } = results
    const windowStart = parseUtcDateTime(meta.windowStart)
    const windowEnd = parseUtcDateTime(meta.windowEnd)
    const monthChunks = buildChunks(windowStart, windowEnd, 'month')
    const probeChunk = monthChunks[monthChunks.length - 1]
    const started = Date.now()
    const probe = new GlideAggregate('sys_metadata')
    probe.addAggregate('COUNT', 'sys_id')
    probe.addQuery('sys_updated_by', '=', meta.userName)
    probe.addQuery('sys_updated_on', '>=', probeChunk[0])
    probe.addQuery('sys_updated_on', '<', probeChunk[1])
    probe.query()
    probe.next()
    const probeMs = Date.now() - started
    const slow = probeMs > readInt('max_month_query_ms')
    meta.chunkMode = slow ? 'week' : 'month'
    meta.chunks = slow ? buildChunks(windowStart, windowEnd, 'week') : monthChunks
    if (meta.shippedFilter === 'strict') {
        const setupTime = instanceSetupTime()
        meta.builtSince = setupTime > meta.windowStart && setupTime < meta.windowEnd ? setupTime : ''
    }
    results.scan = emptyScan()
    const teaser = slow
        ? 'Locating your year. This instance is thinking hard, so we will read it in smaller bites.'
        : 'Locating your year. It was here a second ago.'
    return { done: true, teaser, progress: 8 }
}
