// Pure time helpers. The platform has no Intl and a background job runs in the system timezone, so the
// start request (which runs in the user's own session) precomputes the user's UTC offset for every day of
// the year, and everything after that is plain arithmetic.

export const MS_PER_DAY = 86400000
export const MS_PER_MINUTE = 60000

export function parseUtcDateTime(value: string): number {
    // Platform storage format: "YYYY-MM-DD HH:MM:SS" in UTC.
    const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value)
    if (!match) return NaN
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]))
}

export function formatUtcDateTime(epochMs: number): string {
    const date = new Date(epochMs)
    const pad = (value: number) => String(value).padStart(2, '0')
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`
}

export function dayCountOfYear(year: number): number {
    return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / MS_PER_DAY
}

export interface LocalParts {
    month: number // 0 to 11
    dateKey: string // YYYY-MM-DD in the user's timezone
    hour: number // 0 to 23
    weekdayMondayFirst: number // 0 = Monday
    minuteKey: string // YYYY-MM-DD HH:MM in the user's timezone
}

export function localParts(epochMs: number, year: number, offsetMinutesByDay: number[]): LocalParts {
    const yearStart = Date.UTC(year, 0, 1)
    const dayIndex = Math.min(Math.max(Math.floor((epochMs - yearStart) / MS_PER_DAY), 0), offsetMinutesByDay.length - 1)
    const offsetMinutes = offsetMinutesByDay[dayIndex] || 0
    const local = new Date(epochMs + offsetMinutes * MS_PER_MINUTE)
    const pad = (value: number) => String(value).padStart(2, '0')
    const dateKey = `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`
    return {
        month: local.getUTCMonth(),
        dateKey,
        hour: local.getUTCHours(),
        weekdayMondayFirst: (local.getUTCDay() + 6) % 7,
        minuteKey: `${dateKey} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`
    }
}

// Window chunks as [start, end) pairs in platform storage format.
export function buildChunks(windowStart: number, windowEnd: number, mode: 'month' | 'week'): string[][] {
    const chunks: string[][] = []
    let cursor = windowStart
    while (cursor < windowEnd) {
        let next: number
        if (mode === 'week') {
            next = cursor + 7 * MS_PER_DAY
        } else {
            const date = new Date(cursor)
            next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
        }
        next = Math.min(next, windowEnd)
        chunks.push([formatUtcDateTime(cursor), formatUtcDateTime(next)])
        cursor = next
    }
    return chunks
}

// Contract section 1: the analysis year, with the January rule.
export function resolveAnalysisYear(propertyValue: string, now: Date): number {
    const parsed = parseInt(propertyValue, 10)
    if (!isNaN(parsed) && parsed >= 2000 && parsed <= 2100) return parsed
    return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()
}
