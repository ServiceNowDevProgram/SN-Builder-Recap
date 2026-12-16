import { GlideRecord } from '@servicenow/glide'
import { updateSetKeepQuery } from '../lib/shipped.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'

const SET_CAP = 5000
const TESTISH_NAME = /test|asdf|fix|temp/i

// Counts only. Update set names are matched against a pattern and never stored. Same exclusions as the
// metadata stages: Builder Recap's own sets never count (lib/shipped.ts).
export function runUpdateSets(results: RunResults): StageOutcome {
    const { meta } = results
    let created = 0
    let testish = 0
    const updateSets = new GlideRecord('sys_update_set')
    updateSets.addQuery('sys_created_by', meta.userName)
    updateSets.addQuery('sys_created_on', '>=', meta.windowStart)
    updateSets.addQuery('sys_created_on', '<', meta.windowEnd)
    updateSets.addEncodedQuery(updateSetKeepQuery(meta.shippedFilter || 'off'))
    if (meta.builtSince) updateSets.addQuery('sys_created_on', '>=', meta.builtSince)
    updateSets.setLimit(SET_CAP)
    updateSets.query()
    while (updateSets.next()) {
        created += 1
        if (TESTISH_NAME.test(updateSets.getValue('name') || '')) testish += 1
    }
    results.updateSets = { created, testishNames: testish }
    const teaser = testish > 0 ? `${testish} update set${testish === 1 ? '' : 's'} named something like 'test'. Classic.` : `${created} update sets, none called 'temp'. Suspiciously tidy.`
    return { done: true, teaser, progress: 90 }
}
