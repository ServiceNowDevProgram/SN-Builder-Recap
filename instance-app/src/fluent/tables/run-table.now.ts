import '@servicenow/sdk/global'
import { Table, StringColumn, IntegerColumn, ChoiceColumn, BooleanColumn, DateTimeColumn, ReferenceColumn, Password2Column } from '@servicenow/sdk/core'

// The one custom table. One record per user per year; a re-run overwrites it.
export const x_snc_bldrecap_run = Table({
    name: 'x_snc_bldrecap_run',
    label: 'Builder Recap run',
    extensible: false,
    allowWebServiceAccess: false,
    accessibleFrom: 'package_private',
    createAccessControls: false,
    display: 'year',
    schema: {
        user: ReferenceColumn({ label: 'User', referenceTable: 'sys_user', mandatory: true }),
        year: IntegerColumn({ label: 'Year', mandatory: true }),
        status: ChoiceColumn({
            label: 'Status',
            default: 'queued',
            choices: {
                queued: { label: 'Queued', sequence: 1 },
                running: { label: 'Running', sequence: 2 },
                complete: { label: 'Complete', sequence: 3 },
                failed: { label: 'Failed', sequence: 4 },
                cancelled: { label: 'Cancelled', sequence: 5 },
                purged: { label: 'Purged', sequence: 6 }
            }
        }),
        current_stage: StringColumn({ label: 'Current stage', maxLength: 40 }),
        progress_percent: IntegerColumn({ label: 'Progress percent', default: 0 }),
        stage_log: StringColumn({ label: 'Stage log', maxLength: 8000 }),
        results: StringColumn({ label: 'Results (aggregates only)', maxLength: 65000 }),
        payload: StringColumn({ label: 'Payload (the exact JSON to share)', maxLength: 4000 }),
        purge_after: DateTimeColumn({ label: 'Purge after' }),
        share_opt_in: BooleanColumn({ label: 'Shared', default: false }),
        twin_code: StringColumn({ label: 'Twin code', maxLength: 60 }),
        share_token: Password2Column({ label: 'Share token' }),
        last_match: StringColumn({ label: 'Last match', maxLength: 4000 }),
        last_match_checked_at: DateTimeColumn({ label: 'Last match checked at' }),
        error_message: StringColumn({ label: 'Error message', maxLength: 500 }),
        started_at: DateTimeColumn({ label: 'Started at' }),
        completed_at: DateTimeColumn({ label: 'Completed at' }),
        show_code: BooleanColumn({ label: 'Show my code in constellations', default: true }),
        twinsies_seen: BooleanColumn({ label: 'Twinsies reveal seen', default: false })
    }
})
