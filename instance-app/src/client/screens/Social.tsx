import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { AppState, Constellation as ConstellationData, RecapRun } from '../types'
import { genreInfo } from '../genres'
import { ErrorNote, Panel, ShareCard } from '../components'
import { buildCardInput } from '../lib/card-input'
import { layoutConstellation } from '../cards/layout'
import { palette } from '../tokens'

const FIELD_NOTES: { [key: string]: string } = {
    schemaVersion: 'Payload format version.',
    appVersion: 'Version of this app.',
    year: 'The year analysed.',
    build: 'Share of your record-days per genre. Proportions only, no counts.',
    place: 'Share of your record-days in global scope versus custom scoped apps. No scope names.',
    hours: 'Share of your activity in six four-hour blocks of the day (your timezone).',
    weekdays: 'Share of your activity per weekday, Monday first.',
    summary: 'Your top genres, home turf and a bucketed activity range (not an exact count).',
    visibility: 'Whether your twin code may be shown in other people\'s constellations.'
}

export function Share({ run, onState }: { run: RecapRun; onState: (state: AppState) => void }) {
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const payload = run.payload ? JSON.parse(run.payload) : null
    async function toggle(show: boolean) {
        try {
            onState(await api.visibility(show))
        } catch (failure) {
            setError((failure as Error).message)
        }
    }
    async function send() {
        setBusy(true)
        setError('')
        try {
            onState(await api.share())
        } catch (failure) {
            setError((failure as Error).message)
        }
        setBusy(false)
    }
    return (
        <>
            <h1>Share</h1>
            <Panel>
                <p>Sharing is optional. It sends proportions and buckets to a small matching service, so it can find the builder who works most like you. We don't store anything that identifies you or your instance. You get a twin code, which is a persistent pseudonym: if you post it next to your name, people can link the two.</p>
                {!run.canShare && <p role="alert">Sharing is off for this run: it needs enough activity, and a finished run. Only you decide what happens next.</p>}
                <details>
                    <summary>Review exactly what we send</summary>
                    {payload && <pre className="json">{JSON.stringify(payload, null, 2)}</pre>}
                    <table className="fields"><tbody>
                        {payload && Object.keys(payload).map((key) => <tr key={key}><th>{key}</th><td>{FIELD_NOTES[key] || ''}</td></tr>)}
                    </tbody></table>
                </details>
                <label className="row" style={{ margin: '14px 0' }}>
                    <input type="checkbox" checked={run.showCode} onChange={(event) => void toggle(event.target.checked)} />
                    <span>Show my code in others' constellations. Codes are not linked to you unless you post yours publicly. If you turn this off you still appear, as an unlabeled dot.</span>
                </label>
                {run.shareOptIn
                    ? <p className="tag">You have shared. Your twin code is {run.twinCode}. Sending again updates your entry.</p>
                    : null}
                <button className="btn" disabled={busy || !run.canShare} onClick={() => void send()}>{run.shareOptIn ? 'Send an update' : 'Send and find my match'}</button>
            </Panel>
            {error && <ErrorNote message={error} />}
        </>
    )
}

export function MatchScreen({ run, constellation, onState }: { run: RecapRun; constellation: ConstellationData | null; onState: (state: AppState) => void }) {
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const match = run.lastMatch
    useEffect(() => {
        if (match && match.twinsies && !run.twinsiesSeen) {
            api.twinsiesSeen().then(onState).catch(() => undefined)
        }
    }, [])
    async function check() {
        setBusy(true)
        setError('')
        try {
            onState(await api.match())
        } catch (failure) {
            setError((failure as Error).message)
        }
        setBusy(false)
    }
    if (!run.shareOptIn || !match) {
        return <><h1>Match</h1><Panel><p>Share first and Builder Recap will look for your closest match.</p></Panel></>
    }
    const closest = match.closestMatch
    const twinInput = buildCardInput(run, match.twinsies ? 'twinsies' : 'match', constellation)
    const firstReveal = !!match.twinsies && !run.twinsiesSeen
    return (
        <>
            <h1>Match</h1>
            {match.twinsies && (
                <Panel>
                    <div className="twinsies">{firstReveal ? 'TWINSIES!' : 'Twinsies badge'}</div>
                    <p>You and {match.twinsies.twinCode || 'a builder who prefers to stay unnamed'} are each other's closest match. Locked permanently.{match.twinsies.partnerLeft ? ' Your twin has since left the pool; the lock stays.' : ''}</p>
                </Panel>
            )}
            <Panel>
                {closest ? (
                    <>
                        <div className="big">{closest.similarityPercent}%</div>
                        <p>Closest match: <strong>{closest.twinCode || 'a builder who prefers to stay unnamed'}</strong>, mostly {genreInfo(closest.topBuildGenre).label}.</p>
                        {match.closestMatchChanged && <p className="tag">New closest match since last time.</p>}
                        {!match.twinsies && closest && <p className="muted">Twinsies needs a mutual closest match of at least {match.twinsiesRule.minSimilarityPercent}% similarity and a pool of at least {match.twinsiesRule.minPoolSize} people. The pool has {match.poolSize} so far.</p>}
                    </>
                ) : (
                    <p>No one else is in the pool yet. You are early. {match.genreTribeCount} other builder{match.genreTribeCount === 1 ? '' : 's'} share your top genre.</p>
                )}
                {closest && <p className="muted">{match.genreTribeCount} others share your top genre. Look for your match by code in the Community thread.</p>}
                <button className="btn ghost" disabled={busy} onClick={() => void check()}>{busy ? 'Checking...' : 'Check again'}</button>
                <p className="muted">Last checked: {run.lastMatchCheckedAt || 'just now'} (UTC). The closest match is rechecked every time you open the app.</p>
            </Panel>
            {error && <ErrorNote message={error} />}
            {twinInput && (closest || match.twinsies) && <Panel><ShareCard input={twinInput} /></Panel>}
        </>
    )
}

export function ConstellationScreen({ run, constellation }: { run: RecapRun; constellation: ConstellationData | null }) {
    const [selected, setSelected] = useState<string | null>(null)
    if (!run.shareOptIn) return <><h1>Constellation</h1><Panel><p>Share first to see the cluster you belong to.</p></Panel></>
    const tribe = run.lastMatch ? run.lastMatch.genreTribeCount : 0
    if (!constellation || constellation.nodes.length < 2) {
        return <><h1>Constellation</h1><Panel><p>You are on your own for now. {tribe} other builder{tribe === 1 ? '' : 's'} share your top genre.</p></Panel></>
    }
    const layout = layoutConstellation(constellation, 800, 600)
    const picked = layout.nodes.find((node) => node.id === selected)
    const input = buildCardInput(run, 'constellation', constellation)
    return (
        <>
            <h1>Constellation</h1>
            <Panel>
                <p>Everyone points to their closest match. Follow the arrows and every group ends in a pair.</p>
                <svg className="graph" viewBox="0 0 800 600" role="img" aria-label={`Constellation of ${constellation.nodes.length} builders`}>
                    {layout.edges.map((edge, index) => <line key={index} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} stroke={edge.type === 'twinsies' ? palette.acid : palette.violet} strokeWidth={edge.type === 'twinsies' ? 4 : 1.5} strokeOpacity={0.8} />)}
                    {layout.nodes.map((node) => (
                        <g key={node.id} tabIndex={0} onClick={() => setSelected(node.id)} onKeyDown={(event) => { if (event.key === 'Enter') setSelected(node.id) }} style={{ cursor: 'pointer' }}>
                            {node.isYou && <circle cx={node.x} cy={node.y} r={17} fill="none" stroke={palette.text} strokeWidth={2} />}
                            <circle cx={node.x} cy={node.y} r={node.isYou ? 10 : 7} fill={genreInfo(node.topBuildGenre).color} />
                        </g>
                    ))}
                </svg>
                {constellation.truncated && <p className="muted">Showing the closest part of a larger cluster.</p>}
                <p aria-live="polite">{picked ? (picked.isYou ? `You: ${picked.twinCode}, ${genreInfo(picked.topBuildGenre).label}` : picked.twinCode ? `${picked.twinCode}, ${genreInfo(picked.topBuildGenre).label}` : `A builder who prefers to stay unnamed, ${genreInfo(picked.topBuildGenre).label}`) : 'Tap a dot to see who it is.'}</p>
            </Panel>
            {input && <Panel><ShareCard input={input} /></Panel>}
        </>
    )
}
