import { GlideRecord } from '@servicenow/glide'
import { clearLocalData } from './api.ts'
import { nowUtc } from './lib/run-store.ts'
import { RUN_TABLE } from './lib/props.ts'

const PURGE_BATCH = 500

// Daily job. Clears results, payload, stage log and last match on records past purge_after. The twin code,
// token and opt-in stay, so match checks, the visibility toggle and deletion keep working.
export function purgeExpiredResults() {
    const expired = new GlideRecord(RUN_TABLE)
    expired.addQuery('status', 'IN', 'complete,failed,cancelled')
    expired.addNotNullQuery('purge_after')
    expired.addQuery('purge_after', '<=', nowUtc())
    expired.setLimit(PURGE_BATCH)
    expired.query()
    while (expired.next()) clearLocalData(expired)
}
