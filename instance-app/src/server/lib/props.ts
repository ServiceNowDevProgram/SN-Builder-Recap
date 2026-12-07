import { gs } from '@servicenow/glide'

export const SCOPE = 'x_snc_bldrecap'
export const RUN_TABLE = 'x_snc_bldrecap_run'
export const STAGE_EVENT = 'x_snc_bldrecap.run_stage'
export const QUEUE_NAME = 'x_snc_bldrecap.runner'
export const APP_VERSION = '1.0.0'

const DEFAULTS: { [name: string]: string } = {
    endpoint_url: '',
    analysis_year: '',
    results_retention_days: '30',
    min_saves_to_share: '20',
    min_saves_per_era: '10',
    max_script_records_scanned: '2000',
    max_scan_rows: '50000',
    max_month_query_ms: '5000',
    request_timeout_ms: '15000',
    github_url: 'https://github.com/your-org/builder-recap',
    min_release_family: ''
}

export function readString(shortName: string): string {
    const value = gs.getProperty(`${SCOPE}.${shortName}`)
    return value === null || value === undefined || value === '' ? DEFAULTS[shortName] || '' : String(value)
}

export function readInt(shortName: string): number {
    const parsed = parseInt(readString(shortName), 10)
    return isNaN(parsed) ? parseInt(DEFAULTS[shortName], 10) : parsed
}
