import '@servicenow/sdk/global'
import { Record, ScriptAction, ScheduledScript, Property } from '@servicenow/sdk/core'
import { handleStageEvent } from '../../server/engine'
import { purgeExpiredResults } from '../../server/purge'

// The app's own sequential event queue. It is created on first install only: the platform's queue
// provisioning does not run when the record arrives with an upgrade. No event provider is named: its id differs between
// instances and a missing one breaks the import. Apps cannot create queues at runtime (create access is off for
// sysevent_queue), so this record is the only way the queue arrives. See docs/DECISIONS.md.
Record({
    $id: Now.ID['queue-runner'],
    $meta: { installMethod: 'first install' },
    table: 'sysevent_queue',
    data: {
        suffix: 'runner',
        queue: 'x_snc_bldrecap.runner',
        processing_order: 'sequential',
        automatic_processing: true,
        poll_interval: '1970-01-01 00:00:05',
        job_config: 'job_count',
        job_config_value: 1,
        description: 'Builder Recap stage runner. One stage at a time, kept apart from the default queue.'
    }
})

Record({
    $id: Now.ID['event-run-stage'],
    table: 'sysevent_register',
    data: {
        event_name: 'x_snc_bldrecap.run_stage',
        suffix: 'runner',
        description: 'Builder Recap: run one analysis stage. parm1 is the run record, parm2 the stage id.'
    }
})

ScriptAction({
    $id: Now.ID['script-action-run-stage'],
    name: 'Builder Recap: run stage',
    eventName: 'x_snc_bldrecap.run_stage',
    active: true,
    description: 'Runs one bounded analysis stage for the user named on the run record, then queues the next one.',
    script: handleStageEvent
})

ScheduledScript({
    $id: Now.ID['job-purge'],
    name: 'Builder Recap: purge expired results',
    active: true,
    frequency: 'daily',
    executionTime: { hours: 3, minutes: 30, seconds: 0 },
    timeZone: 'UTC',
    script: purgeExpiredResults
})

Property({ $id: Now.ID['prop-year'], name: 'x_snc_bldrecap.analysis_year', type: 'string', value: '2026', description: 'Analysis year. The release pins it, so the recap stops at the end of that year whenever it runs. Empty means the current year, or the previous year during January.' })
Property({ $id: Now.ID['prop-retention'], name: 'x_snc_bldrecap.results_retention_days', type: 'integer', value: 30, description: 'Days after completion before local results and the payload are purged.' })
Property({ $id: Now.ID['prop-min-share'], name: 'x_snc_bldrecap.min_saves_to_share', type: 'integer', value: 20, description: 'Minimum record-days of activity before sharing is offered.' })
Property({ $id: Now.ID['prop-min-era'], name: 'x_snc_bldrecap.min_saves_per_era', type: 'integer', value: 10, description: 'Minimum record-days for a month to count as an era.' })
Property({ $id: Now.ID['prop-max-scripts'], name: 'x_snc_bldrecap.max_script_records_scanned', type: 'integer', value: 2000, description: 'Cap for the code habits scan.' })
Property({ $id: Now.ID['prop-max-rows'], name: 'x_snc_bldrecap.max_scan_rows', type: 'integer', value: 50000, description: 'Cap on rows read by the scan stage per run.' })
Property({ $id: Now.ID['prop-max-month'], name: 'x_snc_bldrecap.max_month_query_ms', type: 'integer', value: 5000, description: 'If the timing probe for one month takes longer, the scan switches to week chunks.' })
Property({ $id: Now.ID['prop-timeout'], name: 'x_snc_bldrecap.request_timeout_ms', type: 'integer', value: 15000, description: 'Outbound REST timeout.' })
Property({ $id: Now.ID['prop-github'], name: 'x_snc_bldrecap.github_url', type: 'string', value: 'https://github.com/ServiceNowDevProgram/SN-Builder-Recap', description: 'Link shown on the How it works page.' })
Property({ $id: Now.ID['prop-share-url'], name: 'x_snc_bldrecap.share_url', type: 'string', value: 'https://devlink.sn/builderrecap', description: 'Link added to the pre-written post text. Empty leaves the link out.' })
Property({ $id: Now.ID['prop-shipped'], name: 'x_snc_bldrecap.shipped_content_filter', type: 'string', value: 'admin', description: 'Leave out records that came with plugins and Store apps: admin (only for the admin account, the PDI default), always, or off.' })
Property({ $id: Now.ID['prop-release'], name: 'x_snc_bldrecap.min_release_family', type: 'string', value: 'Australia', description: 'Oldest release family the app was tested on. Older releases pass with a note.' })
