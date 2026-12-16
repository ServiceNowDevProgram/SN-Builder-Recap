export type Counts = { [id: string]: number }

export interface PreflightCheck {
    id: string
    label: string
    status: 'pass' | 'warn' | 'fail' | 'pending'
    detail: string
    fix: string
    items?: { name: string; purpose: string }[]
}

export interface StageLogEntry {
    stageId: string
    status: 'running' | 'done' | 'failed' | 'skipped'
    startedAt: string
    finishedAt: string
    teaser: string
}

export interface Era {
    startMonth: number
    endMonth: number
    genre: string
}

export interface Assembled {
    topGenre: string
    secondGenre: string | null
    topPlace: string
    topGenreShare: number
    eras: Era[]
    quietMonths: number[]
    archetype: { id: string; label: string; description: string; variant: string; evidence: string[] }
    buildProportions: Counts
    placeProportions: Counts
    hoursProportions: number[]
    weekdaysProportions: number[]
    activityBucket: string | null
}

export interface Results {
    year: number
    windowEnd: string
    timeZoneName: string
    chunkMode: string
    shippedFilter: 'off' | 'standard' | 'strict'
    scan: { recordDays: number; rowsRead: number; truncated: boolean; activityMinutes: number; ignoredRows: number; shippedRecords?: number; buildDays: Counts; placeDays: Counts; hourMinutes: number[]; weekdayMinutes: number[] } | null
    codeHabits: { skipped: boolean; scriptsScanned: number; capped: boolean; longestScriptChars: number; businessRuleUpdateCalls: number; logCalls: number; scriptsCreated: number } | null
    lowCode: { flowsCreated: number; flowStepsCreated: number; averageStepsPerFlow: number; subflowCallsPlaced: number; decisionTablesCreated: number; playbooksCreated: number; uiBuilderPagesCreated: number; aiAgentsCreated: number; atfTestsCreated: number; scriptsCreated: number } | null
    updateSets: { created: number; testishNames: number } | null
    assembled: Assembled | null
}

export interface Match {
    poolSize: number
    genreTribeCount: number
    closestMatch: { twinCode: string | null; similarityPercent: number; topBuildGenre: string; pairedElsewhere?: boolean } | null
    closestMatchChanged: boolean
    twinsies: { twinCode: string | null; lockedAt: string; partnerLeft: boolean } | null
    twinsiesRule: { minSimilarityPercent: number; minPoolSize: number }
    crowd: { genre: string; topPercent: number } | null
}

export interface TopTrackView {
    genre: string
    genreLabel: string
    saves: number
    name: string | null
    type: string | null
}

export interface RecapRun {
    id: string
    year: number
    status: 'queued' | 'running' | 'complete' | 'failed' | 'cancelled' | 'purged'
    currentStage: string
    progressPercent: number
    stageLog: StageLogEntry[]
    errorMessage: string
    startedAt: string
    completedAt: string
    purgeAfter: string
    updatedAt: string
    shareOptIn: boolean
    twinCode: string
    hasToken: boolean
    showCode: boolean
    twinsiesSeen: boolean
    lastMatch: Match | null
    lastMatchCheckedAt: string
    payload: string
    canShare: boolean
    minRecordDaysToShare: number
    results: Results | null
    topTracks: TopTrackView[]
}

export interface AppState {
    run: RecapRun | null
    config: { minRecordDaysToShare: number; retentionDays: number; githubUrl: string; shareUrl: string; endpointConfigured: boolean }
}

export interface ConstellationNode {
    id: string
    twinCode: string | null
    topBuildGenre: string
    isYou: boolean
}
export interface ConstellationEdge {
    from: string
    to: string
    type: 'closest' | 'near' | 'twinsies'
}
export interface Constellation {
    size: number
    truncated: boolean
    nodes: ConstellationNode[]
    edges: ConstellationEdge[]
}

export interface TokenInfo {
    twinCode: string
    token: string
}
