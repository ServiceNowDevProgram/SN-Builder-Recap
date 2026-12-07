// Shapes shared by the stages, the payload builder and the REST API.

export type RunStatus = 'queued' | 'running' | 'complete' | 'failed' | 'cancelled' | 'purged'
export type StageId = 'prepare' | 'scan' | 'code_habits' | 'low_code' | 'update_sets' | 'assemble'

export interface StageLogEntry {
    stageId: StageId
    status: 'running' | 'done' | 'failed' | 'skipped'
    startedAt: string
    finishedAt: string
    teaser: string
}

export type Counts = { [id: string]: number }

export interface TopTrack {
    // Resolved live through sys_metadata when the story is viewed. No class or record name is stored.
    genre: string
    recordId: string
    saves: number
}

export interface ScanResults {
    complete: boolean
    chunkIndex: number
    rowsRead: number
    truncated: boolean
    recordDays: number
    ignoredRows: number
    buildDays: Counts
    placeDays: Counts
    monthGenreDays: Counts[]
    monthTotals: number[]
    hourMinutes: number[]
    weekdayMinutes: number[]
    activityMinutes: number
    topTracks: TopTrack[]
}

export interface CodeHabits {
    skipped: boolean
    scriptsScanned: number
    capped: boolean
    longestScriptChars: number
    businessRuleUpdateCalls: number
    logCalls: number
    scriptsCreated: number
}

export interface LowCodeStats {
    flowsCreated: number
    flowStepsCreated: number
    averageStepsPerFlow: number
    subflowCallsPlaced: number
    decisionTablesCreated: number
    playbooksCreated: number
    uiBuilderPagesCreated: number
    aiAgentsCreated: number
    atfTestsCreated: number
    scriptsCreated: number
}

export interface UpdateSetStats {
    created: number
    testishNames: number
}

export interface Era {
    startMonth: number
    endMonth: number
    genre: string
}

export interface ArchetypeResult {
    id: string
    label: string
    description: string
    variant: string
    evidence: string[]
}

export interface Assembled {
    topGenre: string
    secondGenre: string | null
    topPlace: string
    topGenreShare: number
    eras: Era[]
    quietMonths: number[]
    archetype: ArchetypeResult
    buildProportions: Counts
    placeProportions: Counts
    hoursProportions: number[]
    weekdaysProportions: number[]
    activityBucket: string | null
}

export interface TimeZoneInfo {
    name: string
    // Offset from UTC in minutes for each day of the analysis year, index 0 = January 1.
    offsetMinutesByDay: number[]
}

export interface RunMeta {
    userName: string
    year: number
    windowStart: string
    windowEnd: string
    chunkMode: 'month' | 'week'
    chunks: string[][]
    timeZone: TimeZoneInfo
    minRecordDaysToShare: number
}

export interface RunResults {
    version: 1
    meta: RunMeta
    scan: ScanResults | null
    codeHabits: CodeHabits | null
    lowCode: LowCodeStats | null
    updateSets: UpdateSetStats | null
    assembled: Assembled | null
}

export interface StageOutcome {
    done: boolean
    teaser: string
    progress: number
}

export interface PreflightCheck {
    id: string
    label: string
    status: 'pass' | 'warn' | 'fail' | 'pending'
    detail: string
    fix: string
    items?: { name: string; purpose: string }[]
}
