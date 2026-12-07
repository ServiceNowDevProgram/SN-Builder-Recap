// Converts the SDK package (now-sdk pack output) into one Retrieved Update Set XML, the format people know
// how to import: System Update Sets, Retrieved Update Sets, Import Update Set from XML.
// Usage: node scripts/make-update-set.mjs <package.zip> <out.xml>
// Includes the app record and every record under update/. The unload folder (the app's own event queue) is left out:
// committing it from an update set fails with an empty table name error, and the app falls back to the default queue.
// Skips author_elective_update (cleanup deletes and unused images) and dictionary (the update records create the table).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'

const [zipPath, outPath] = process.argv.slice(2)
if (!zipPath || !outPath) throw new Error('Usage: make-update-set.mjs <package.zip> <out.xml>')
const listing = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' }).split('\n').filter(Boolean)
const wanted = listing.filter((entry) => /^\/?(update|scope)\/.+\.xml$/.test(entry)).sort()
const escapeXml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const id = (seed) => createHash('md5').update(seed).digest('hex')

const records = wanted.map((entry) => {
    const payload = execFileSync('unzip', ['-p', zipPath, entry], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    const table = /<record_update(?: table="[^"]*")?>\s*<(\w+) action=/.exec(payload)?.[1]
    const name = /<sys_update_name>([^<]+)<\/sys_update_name>/.exec(payload)?.[1] || entry.replace(/^.*\//, '').replace(/\.xml$/, '')
    const scopeId = /<sys_scope display_value="[^"]*">([0-9a-f]{32})</.exec(payload)?.[1]
    const action = /<record_update[\s\S]*?<\w+ action="([A-Z_]+)"/.exec(payload)?.[1] || 'INSERT_OR_UPDATE'
    // The instance reads the target table from the record_update attribute. The SDK omits it on records that carry attachments.
    // Records must name the app as their package. The SDK installer sets it itself; an update set commit leaves
    // it at global, and then Scripted REST resolves none of the app's routes.
    const withPackage = table === 'sys_app' ? payload : payload.replace(/( *)(<sys_scope display_value="([^"]*)">([0-9a-f]{32})<\/sys_scope>)/g, '$1$2\n$1<sys_package display_value="Builder Recap" source="$3">$4</sys_package>')
    const withTable = /<record_update table="/.test(withPackage) ? withPackage : withPackage.replace('<record_update>', `<record_update table="${table}">`)
    if (!/<record_update table="[^"]+">/.test(withTable)) throw new Error(`No table for ${entry}`)
    if (!table || !name || !scopeId) throw new Error(`Unrecognised record in ${entry}`)
    return { table, name, scopeId, action, payload: withTable }
})
const scopeId = records[0].scopeId
const scopeName = /<sys_scope display_value="([^"]*)"/.exec(records[0].payload)[1]
const version = /builder_recap_(\d+_\d+_\d+)/.exec(zipPath)?.[1].replace(/_/g, '.') || '1.0.0'
const setId = id(`remote-update-set-${scopeId}-${version}`)
const stamp = '2026-01-01 00:00:00'

const parts = [`<?xml version="1.0" encoding="UTF-8"?><unload unload_date="${stamp}">`]
parts.push(`<sys_remote_update_set action="INSERT_OR_UPDATE"><application display_value="Builder Recap">${scopeId}</application><description>Builder Recap ${version}. A year in review for ServiceNow builders.</description><is_default>false</is_default><name>Builder Recap ${version}</name><origin_sys_id>${setId}</origin_sys_id><remote_base_update_set display_value=""/><remote_parent_id/><remote_sys_id>${setId}</remote_sys_id><state>loaded</state><sys_created_by>admin</sys_created_by><sys_created_on>${stamp}</sys_created_on><sys_id>${setId}</sys_id><sys_mod_count>0</sys_mod_count><sys_updated_by>admin</sys_updated_by><sys_updated_on>${stamp}</sys_updated_on><update_set display_value=""/><update_source display_value=""/></sys_remote_update_set>`)
for (const record of records) {
    parts.push(`<sys_update_xml action="INSERT_OR_UPDATE"><action>${record.action}</action><application display_value="${scopeName}">${scopeId}</application><category>customization</category><comments/><name>${record.name}</name><payload>${escapeXml(record.payload)}</payload><remote_update_set display_value="Builder Recap ${version}">${setId}</remote_update_set><replace_on_upgrade>false</replace_on_upgrade><sys_created_by>admin</sys_created_by><sys_created_on>${stamp}</sys_created_on><sys_id>${id(record.name)}</sys_id><sys_mod_count>0</sys_mod_count><sys_updated_by>admin</sys_updated_by><sys_updated_on>${stamp}</sys_updated_on><table/><target_name>${record.name}</target_name><type>${record.table}</type><update_domain>global</update_domain><update_set display_value=""/><view/></sys_update_xml>`)
}
parts.push('</unload>')
fs.writeFileSync(outPath, parts.join('\n'))
console.log(`${records.length} records -> ${outPath} (${(fs.statSync(outPath).size / 1048576).toFixed(1)} MB)`)
