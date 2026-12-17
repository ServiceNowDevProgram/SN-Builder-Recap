import { GlideAggregate, GlideRecord } from '@servicenow/glide'
import { classifier, GENRE_ORDER, genreLabel } from '../lib/context.ts'
import { applyRows, rankKeys } from '../lib/analysis.ts'
import type { ScanRow } from '../lib/analysis.ts'
import { readInt } from '../lib/props.ts'
import { addPlainCount, readPlainCount } from '../lib/plain-count.ts'
import { keepQuery, leftOutQuery } from '../lib/shipped.ts'
import type { ShippedFilterLevel } from '../lib/shipped.ts'
import type { RunResults, StageOutcome } from '../lib/types.ts'

const SCOPE_LOOKUP_BATCH = 100

// Resolves sys_scope sys_ids to scope names. The global scope's sys_id is the literal string "global".
function resolveScopes(scopeIds: string[], cache: { [id: string]: string }) {
    const unknown = scopeIds.filter((id) => id && !(id in cache))
    for (let offset = 0; offset < unknown.length; offset += SCOPE_LOOKUP_BATCH) {
        const batch = unknown.slice(offset, offset + SCOPE_LOOKUP_BATCH)
        const scopes = new GlideRecord('sys_scope')
        scopes.addQuery('sys_id', 'IN', batch.join(','))
        scopes.query()
        while (scopes.next()) cache[scopes.getUniqueValue()] = scopes.getValue('scope')
        batch.forEach((id) => {
            if (!(id in cache)) cache[id] = 'other'
        })
    }
}

interface RawRow {
    recordId: string
    className: string
    scopeId: string
    at: string
    kind: 'created' | 'updated'
    modCount: number
}

function readChunk(userName: string, chunk: string[], kind: 'created' | 'updated', limit: number, filterLevel: ShippedFilterLevel, builtSince: string): RawRow[] {
    const byField = kind === 'updated' ? 'sys_updated_by' : 'sys_created_by'
    const onField = kind === 'updated' ? 'sys_updated_on' : 'sys_created_on'
    const rows: RawRow[] = []
    const metadata = new GlideRecord('sys_metadata')
    metadata.addQuery(byField, userName)
    metadata.addQuery(onField, '>=', chunk[0])
    metadata.addQuery(onField, '<', chunk[1])
    metadata.addEncodedQuery(keepQuery(filterLevel))
    if (builtSince) metadata.addQuery(onField, '>=', builtSince)
    metadata.setLimit(limit)
    metadata.query()
    while (metadata.next()) {
        rows.push({
            recordId: metadata.getUniqueValue(),
            className: metadata.getValue('sys_class_name'),
            scopeId: metadata.getValue('sys_scope') || 'global',
            at: metadata.getValue(onField),
            kind,
            modCount: parseInt(metadata.getValue('sys_mod_count'), 10) || 0
        })
    }
    return rows
}

function countUpdated(userName: string, chunk: string[], encodedQuery: string, before: string): number {
    const counter = new GlideAggregate('sys_metadata')
    addPlainCount(counter)
    counter.addQuery('sys_updated_by', '=', userName)
    counter.addQuery('sys_updated_on', '>=', chunk[0])
    counter.addQuery('sys_updated_on', '<', before && before < chunk[1] ? before : chunk[1])
    counter.addEncodedQuery(encodedQuery)
    counter.query()
    return counter.next() ? readPlainCount(counter) : 0
}

// Counts the records in this chunk that the filter left out, by last update, so each record counts once:
// shipped records, plus records that pass the filter but predate the instance (strict level only).
function countLeftOut(userName: string, chunk: string[], filterLevel: ShippedFilterLevel, builtSince: string): number {
    const shipped = countUpdated(userName, chunk, leftOutQuery(filterLevel), '')
    const beforeSetup = builtSince && builtSince > chunk[0] ? countUpdated(userName, chunk, keepQuery(filterLevel), builtSince) : 0
    return shipped + beforeSetup
}

// One chunk per invocation. Reads sys_metadata rows the user last updated, plus rows the user created,
// reading only class, scope, timestamps and the mod count.
export function runScan(results: RunResults): StageOutcome {
    const scan = results.scan!
    const { meta } = results
    const chunk = meta.chunks[scan.chunkIndex]
    const maxRows = readInt('max_scan_rows')
    const remaining = Math.max(maxRows - scan.rowsRead, 0)
    const filterLevel = meta.shippedFilter || 'off'
    const builtSince = meta.builtSince || ''
    const updatedRows = readChunk(meta.userName, chunk, 'updated', remaining, filterLevel, builtSince)
    const createdRows = readChunk(meta.userName, chunk, 'created', Math.max(remaining - updatedRows.length, 0), filterLevel, builtSince)
    if (filterLevel !== 'off') scan.shippedRecords = (scan.shippedRecords || 0) + countLeftOut(meta.userName, chunk, filterLevel, builtSince)
    const rawRows = updatedRows.concat(createdRows)
    const scopeCache: { [id: string]: string } = { global: 'global' }
    resolveScopes(Array.from(new Set(rawRows.map((row) => row.scopeId))), scopeCache)
    const scanRows: ScanRow[] = rawRows.map((row) => ({
        recordId: row.recordId,
        className: row.className,
        scopeName: scopeCache[row.scopeId] || 'other',
        at: row.at,
        kind: row.kind,
        modCount: row.modCount
    }))
    applyRows(scan, scanRows, classifier, meta.year, meta.timeZone.offsetMinutesByDay)
    scan.rowsRead += rawRows.length
    scan.chunkIndex += 1
    if (scan.rowsRead >= maxRows) scan.truncated = true
    scan.complete = scan.chunkIndex >= meta.chunks.length || scan.truncated
    const progress = 8 + Math.round((scan.chunkIndex / meta.chunks.length) * 52)
    if (!scan.complete) return { done: false, teaser: '', progress }
    const topGenre = rankKeys(scan.buildDays, GENRE_ORDER)[0]
    const teaser = scan.recordDays === 0
        ? 'Nothing in this year was saved by you. This instance might not remember your year.'
        : `${scan.recordDays} record-days of building found. Mostly ${topGenre ? genreLabel(topGenre) : 'nothing'}. Bold.`
    return { done: true, teaser, progress: 60 }
}
