import type { CardInput, CardType } from '../cards/render'
import type { Constellation, RecapRun } from '../types'

export function buildCardInput(run: RecapRun, type: CardType, constellation: Constellation | null, variant = 0, shareUrl = ''): CardInput | null {
    const assembled = run.results && run.results.assembled
    if (!assembled || !run.results || !run.results.scan) return null
    const top = run.topTracks && run.topTracks[0]
    return {
        type,
        year: run.year,
        twinCode: run.twinCode || null,
        recordDays: run.results.scan.recordDays,
        activityBucket: assembled.activityBucket,
        assembled,
        results: run.results,
        match: run.lastMatch,
        constellation,
        // Cards carry the genre and save count only. The record name stays on screen.
        topTrack: top ? { genre: top.genre, saves: top.saves } : null,
        variant,
        shareUrl
    }
}
