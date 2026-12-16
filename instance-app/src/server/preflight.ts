import { GlideRecord, gs } from '@servicenow/glide'
import { activeQueueName, QUEUE_NAME, readString, SCOPE, STAGE_EVENT } from './lib/props.ts'
import { parseShippedFilterMode, resolveShippedFilterLevel } from './lib/shipped.ts'
import type { PreflightCheck } from './lib/types.ts'
import { worker } from './worker-client.ts'
import { taxonomy } from './lib/context.ts'

export const TARGET_TABLES = [
    'sys_metadata', 'sys_scope', 'sys_update_set', 'sys_script', 'sys_script_include', 'sys_script_client',
    'sysauto_script', 'sys_ui_action', 'sysevent_queue', 'sysevent_register'
]

const RELEASE_FAMILIES = ['Quebec', 'Rome', 'San Diego', 'Tokyo', 'Utah', 'Vancouver', 'Washington DC', 'Xanadu', 'Yokohama', 'Zurich', 'Australia', 'Brazil']

function privilegesLink(): string {
    return '/now/nav/ui/classic/params/target/sys_scope_privilege_list.do%3Fsysparm_query%3Dsource_scope.scope%3D' + SCOPE
}

// A table that refuses a cross-scope read still answers, but returns no rows. Every table in the list holds
// rows on any instance, so an empty answer means the read was refused.
function canReadTable(tableName: string): boolean {
    try {
        const probe = new GlideRecord(tableName)
        probe.setLimit(1)
        probe.query()
        return probe.hasNext()
    } catch (readError) {
        return false
    }
}

const TABLE_PURPOSE: { [tableName: string]: string } = {
    sys_metadata: 'Which app records you created or last updated, and when. The main source of the recap.',
    sys_scope: 'Tells apps apart so records can be grouped. App names never leave the instance.',
    sys_update_set: 'How many update sets you created and how you name them. Names are not stored.',
    sys_script: 'Business rules you wrote: counts and habits only, no script text is stored.',
    sys_script_include: 'Script includes you wrote: counts and habits only.',
    sys_script_client: 'Client scripts you wrote: counts and habits only.',
    sysauto_script: 'Scheduled scripts you wrote: counts and habits only.',
    sys_ui_action: 'UI actions you wrote: counts and habits only.',
    sysevent_queue: 'Checks that background processing works for this app.',
    sysevent_register: 'Checks that the app event is registered.'
}
const tableItems = () => TARGET_TABLES.map((tableName) => ({ name: tableName, purpose: TABLE_PURPOSE[tableName] || '' }))

function checkTables(): PreflightCheck {
    const blocked = TARGET_TABLES.filter((tableName) => !canReadTable(tableName))
    if (blocked.length === 0) {
        return { id: 'tables', label: 'Table read access', status: 'pass', detail: `All ${TARGET_TABLES.length} tables this app reads are readable. Read only.`, fix: '', items: tableItems() }
    }
    return {
        id: 'tables',
        label: 'Table read access',
        status: 'fail',
        detail: `Cross-scope read access is refused for: ${blocked.join(', ')}.`,
        items: tableItems(),
        fix: `Open the app's cross-scope privileges (${privilegesLink()}), find the rows for these tables, and set their status to Allowed. If the rows are missing, check that the app installed completely.`
    }
}

function checkOutbound(): { check: PreflightCheck; schemaCheck: PreflightCheck } {
    const health = worker.health()
    if (!health.ok) {
        return {
            check: { id: 'outbound', label: 'Outbound REST', status: 'warn', detail: health.message, fix: 'Your instance may block outbound HTTPS to the matching service. Your recap still works; only sharing and matching need it. Ask an admin to allow the host in the endpoint_url property.' },
            schemaCheck: { id: 'schema', label: 'Schema compatibility', status: 'warn', detail: 'Not checked, because the matching service could not be reached.', fix: '' }
        }
    }
    const supported: number[] = (health.body && health.body.schemaVersions) || []
    const compatible = supported.indexOf(taxonomy.schemaVersion) >= 0
    return {
        check: { id: 'outbound', label: 'Outbound REST', status: 'pass', detail: 'The matching service answered.', fix: '' },
        schemaCheck: compatible
            ? { id: 'schema', label: 'Schema compatibility', status: 'pass', detail: `The service accepts schema version ${taxonomy.schemaVersion}.`, fix: '' }
            : { id: 'schema', label: 'Schema compatibility', status: 'warn', detail: `The service accepts schema versions ${supported.join(', ')}, this app sends ${taxonomy.schemaVersion}.`, fix: 'Update Builder Recap to the latest release. Sharing is paused until then.' }
    }
}

function checkBackground(): PreflightCheck {
    const queue = new GlideRecord('sysevent_queue')
    queue.addQuery('queue', QUEUE_NAME)
    queue.query()
    if (queue.next() && queue.getValue('automatic_processing') !== '1' && queue.getValue('automatic_processing') !== 'true') {
        return { id: 'queue', label: 'Background processing', status: 'fail', detail: `The queue ${QUEUE_NAME} exists but automatic processing is off.`, fix: 'Turn on Automatic Job Scheduling for the queue, then run the checks again.' }
    }
    const register = new GlideRecord('sysevent_register')
    register.addQuery('event_name', STAGE_EVENT)
    register.query()
    if (!register.next()) {
        return { id: 'queue', label: 'Background processing', status: 'fail', detail: `The event ${STAGE_EVENT} is not registered.`, fix: 'Reinstall the app, then run the checks again.' }
    }
    return verifyQueueProcessing()
}

const PING_FRESH_SECONDS = 60

// Queues a no-op event on the app's own queue; the Script Action records that it ran in an app property.
// The first call reports pending and the UI asks again a few seconds later.
function verifyQueueProcessing(): PreflightCheck {
    const requested = (gs.getProperty('x_snc_bldrecap.ping_requested') || '').split('|')
    const answered = (gs.getProperty('x_snc_bldrecap.last_ping') || '').split('|')
    const requestedAt = parseInt(requested[1], 10) || 0
    const marker = requested[0]
    if (marker && answered[0] === marker) {
        return { id: 'queue', label: 'Background processing', status: 'pass', detail: activeQueueName() ? 'The app has its own event queue and it is processing.' : 'Stages run on the platform default event queue and it is processing.', fix: '' }
    }
    if (marker && Date.now() - requestedAt > PING_FRESH_SECONDS * 1000) {
        const stale = `ping-${Date.now()}`
        gs.setProperty('x_snc_bldrecap.ping_requested', `${stale}|${Date.now()}`)
        gs.eventQueue(STAGE_EVENT, null, stale, 'ping', activeQueueName())
        return { id: 'queue', label: 'Background processing', status: 'fail', detail: 'A test event was queued over a minute ago and has not been processed.', fix: `Events on ${QUEUE_NAME} are not being processed. Check that the queue's automatic processing is on and that event processing jobs are running. A new test event was queued; run the checks again.` }
    }
    if (marker) return { id: 'queue', label: 'Background processing', status: 'pending', detail: 'Waiting for a test event to be processed.', fix: '' }
    const fresh = `ping-${Date.now()}`
    gs.setProperty('x_snc_bldrecap.ping_requested', `${fresh}|${Date.now()}`)
    gs.eventQueue(STAGE_EVENT, null, fresh, 'ping', activeQueueName())
    return { id: 'queue', label: 'Background processing', status: 'pending', detail: 'A test event is queued.', fix: '' }
}

function checkInstanceType(): PreflightCheck {
    const production = gs.getProperty('glide.installation.production')
    const name = (gs.getProperty('instance_name') || '').toLowerCase()
    const looksNonProd = /dev|test|sandbox|sbx|poc|demo/.test(name)
    if (production === 'true' && !looksNonProd) {
        return { id: 'instance', label: 'Instance type', status: 'warn', detail: 'This looks like a production instance.', fix: 'Builder Recap profiles your own activity on a shared instance. It is best run on a development instance. Nothing stops you here.' }
    }
    return { id: 'instance', label: 'Instance type', status: 'pass', detail: 'This does not look like a production instance.', fix: '' }
}

function checkRelease(): PreflightCheck {
    const floor = readString('min_release_family')
    const build = gs.getProperty('glide.buildname') || ''
    if (!floor) {
        return { id: 'release', label: 'Release', status: 'pass', detail: `Running ${build || 'an unknown release'}. No tested release has been published yet.`, fix: '' }
    }
    const floorIndex = RELEASE_FAMILIES.indexOf(floor)
    const currentIndex = RELEASE_FAMILIES.indexOf(build)
    if (floorIndex >= 0 && currentIndex >= 0 && currentIndex < floorIndex) {
        return { id: 'release', label: 'Release', status: 'pass', detail: `Running ${build}. Builder Recap was tested on ${floor} and newer. Older releases are expected to work but are untested.`, fix: '' }
    }
    return { id: 'release', label: 'Release', status: 'pass', detail: `Running ${build}.`, fix: '' }
}

function checkAdmin(): PreflightCheck {
    if (gs.getUserName() === 'admin') {
        const filtered = resolveShippedFilterLevel(parseShippedFilterMode(readString('shipped_content_filter')), gs.getUserName()) !== 'off'
        const filterNote = filtered
            ? 'The platform, plugins and Store apps install records that say admin wrote them, so for admin the recap leaves out records from plugins and Store apps, and records with no package.'
            : 'Plugins and Store apps install records that say admin wrote them, and the shipped content filter is off, so they will count as yours.'
        return { id: 'admin', label: 'Running as admin', status: 'warn', detail: 'You are signed in as admin.', fix: `${filterNote} Background jobs also save as admin. A personal user account gives a cleaner recap from now on, but your past work stays credited to admin.` }
    }
    return { id: 'admin', label: 'Running as admin', status: 'pass', detail: 'You are using a personal account.', fix: '' }
}

export function runPreflight(): PreflightCheck[] {
    const outbound = checkOutbound()
    return [checkTables(), outbound.check, outbound.schemaCheck, checkBackground(), checkInstanceType(), checkRelease(), checkAdmin()]
}
