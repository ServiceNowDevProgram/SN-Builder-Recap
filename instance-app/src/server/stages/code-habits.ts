import { GlideRecord } from '@servicenow/glide'
import { readInt } from '../lib/props.ts'
import { keepQuery } from '../lib/shipped.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'

export const SCRIPT_TABLES = ['sys_script', 'sys_script_include', 'sys_script_client', 'sysauto_script', 'sys_ui_action']
const BUSINESS_RULE_UPDATE = /current\s*\.\s*update\s*\(/g
const LOG_CALL = /\bgs\s*\.\s*(log|print)\s*\(/g

function countMatches(text: string, pattern: RegExp): number {
    const found = text.match(pattern)
    return found ? found.length : 0
}

// String matching only. Script text is read, counted and dropped; only counts and lengths are stored.
export function runCodeHabits(results: RunResults): StageOutcome {
    const { meta } = results
    const cap = readInt('max_script_records_scanned')
    let scanned = 0
    let longest = 0
    let updateCalls = 0
    let logCalls = 0
    let capped = false
    for (const tableName of SCRIPT_TABLES) {
        if (scanned >= cap) {
            capped = true
            break
        }
        const scripts = new GlideRecord(tableName)
        scripts.addQuery('sys_created_by', meta.userName)
        scripts.addQuery('sys_created_on', '>=', meta.windowStart)
        scripts.addQuery('sys_created_on', '<', meta.windowEnd)
        scripts.addEncodedQuery(keepQuery(meta.shippedFilter || 'off'))
        if (meta.builtSince) scripts.addQuery('sys_created_on', '>=', meta.builtSince)
        scripts.setLimit(cap - scanned)
        scripts.query()
        while (scripts.next()) {
            const text = scripts.getValue('script') || ''
            scanned += 1
            longest = Math.max(longest, text.length)
            logCalls += countMatches(text, LOG_CALL)
            if (tableName === 'sys_script') updateCalls += countMatches(text, BUSINESS_RULE_UPDATE)
        }
    }
    results.codeHabits = { skipped: scanned === 0, scriptsScanned: scanned, capped, longestScriptChars: longest, businessRuleUpdateCalls: updateCalls, logCalls, scriptsCreated: scanned }
    if (scanned === 0) return { done: true, teaser: 'No scripts written this year. A clean conscience and a tidy diff.', progress: 70 }
    const teaser = updateCalls > 0
        ? `${updateCalls} current.update() call${updateCalls === 1 ? '' : 's'} in Business Rules. We won't tell.`
        : `${scanned} scripts read, zero current.update() in Business Rules. Show-off.`
    return { done: true, teaser, progress: 70 }
}
