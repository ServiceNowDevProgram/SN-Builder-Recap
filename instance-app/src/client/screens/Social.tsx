import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { AppState, Constellation as ConstellationData, Match, RecapRun } from '../types'
import { genreInfo } from '../genres'
import { ErrorNote, RobotArt } from '../components'
import { layoutConstellation } from '../cards/layout'
import { palette } from '../tokens'

const FIELD_NOTES: { [key: string]: string } = {
    schemaVersion: 'Payload format version.',
    appVersion: 'Version of this app.',
    year: 'The year analysed.',
    build: 'Share of your record-days per genre. Proportions only, no counts.',
    place: 'Share of your record-days in global scope versus custom scoped apps. No scope names.',
    hours: 'Share of your activity in six four-hour blocks of the day, in your time zone.',
    weekdays: 'Share of your activity per weekday, Monday first.',
    summary: 'Your top genres, home turf and a bucketed activity range (not an exact count).',
    visibility: "Whether your twin code may be shown in other people's constellations."
}

// The opt-in step of the story. Nothing is sent until the button is pressed.
export function SharePanel({ run, onState, onNavigate, onShared, onSkip }: { run: RecapRun; onState: (state: AppState) => void; onNavigate: (screen: 'how') => void; onShared: () => void; onSkip: () => void }) {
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
            onShared()
        } catch (failure) {
            setError((failure as Error).message)
        }
        setBusy(false)
    }
    async function stop() {
        if (!window.confirm('Delete your shared entry? Your twin code stops existing and your matches go with it. You can share again later.')) return
        try {
            onState(await api.deleteShared())
        } catch (failure) {
            setError((failure as Error).message)
        }
    }
    if (!run.shareOptIn && !run.canShare) {
        // Nothing to opt into, so none of the opt-in explanation applies. Say why, and move on.
        const recordDays = (run.results && run.results.scan && run.results.scan.recordDays) || 0
        return (
            <div className="share-step">
                <RobotArt pose="sleep" label="The Builder Recap robot, resting" />
                <h2>Not enough here to find your match</h2>
                <p role="status">Matching needs at least <strong>{run.minRecordDaysToShare} record-days</strong>, so your match means something. Your {run.year} on this instance has <strong>{recordDays}</strong>. If you did most of your building elsewhere, run Builder Recap there: on the instance where you were busiest, or with the account you actually build with.</p>
                <div className="row">
                    <button className="btn" onClick={onSkip}>Continue</button>
                </div>
            </div>
        )
    }
    return (
        <div className="share-step">
            <RobotArt pose={run.shareOptIn ? 'celebrate' : 'shield'} label="The Builder Recap robot" />
            <h2>{run.shareOptIn ? 'You are in the pool' : 'Want to find the builder who works like you?'}</h2>
            {run.shareOptIn ? (
                <p>Your twin code is <strong>{run.twinCode}</strong>. You can send an update, or stop sharing and delete your entry at any time.</p>
            ) : (
                <>
                    <p>Sharing is optional, and it is your call. If you opt in, Builder Recap sends proportions and buckets (no names, no record names, no counts) to a small matching service. It finds your closest match and shows you the rest of your story: the match, the crowd and your constellation.</p>
                    <p>We don't store anything that identifies you or your instance. You get a twin code, which is a persistent pseudonym: if you post it next to your name, people can link the two.</p>
                </>
            )}
            <p className="muted">Not sure what happens next? <button className="link" onClick={() => onNavigate('how')}>How it works</button> has the details, and links to the open source code.</p>
            <details>
                <summary>Review exactly what we send</summary>
                {payload && <pre className="json">{JSON.stringify(payload, null, 2)}</pre>}
                <table className="fields"><tbody>
                    {payload && Object.keys(payload).map((key) => <tr key={key}><th>{key}</th><td>{FIELD_NOTES[key] || ''}</td></tr>)}
                </tbody></table>
            </details>
            <label className="row check-row">
                <input type="checkbox" checked={run.showCode} onChange={(event) => void toggle(event.target.checked)} />
                <span>Show my code in other people's constellations. Codes are not linked to you unless you post yours. If you turn this off you still appear, as an unlabeled dot.</span>
            </label>
            <div className="row">
                <button className="btn" disabled={busy} onClick={() => void send()}>{run.shareOptIn ? 'Send an update' : 'Share and find my match'}</button>
                {run.shareOptIn
                    ? <button className="btn danger" onClick={() => void stop()}>Stop sharing</button>
                    : <button className="btn ghost" onClick={onSkip}>Not now</button>}
            </div>
            {!run.shareOptIn && <p className="muted">Skipping is fine. You can change your mind any time from the menu on the left.</p>}
            {error && <ErrorNote message={error} />}
        </div>
    )
}

// Twinsies needs three things at once: a big enough pool, enough similarity and a mutual closest match.
// The app can see the first two, so it names the one that is missing. Mutuality it can only describe.
function twinsiesWhy(match: Match, similarityPercent: number): string {
    const rule = match.twinsiesRule
    const what = 'A Twinsies is a pair of builders who are each other\'s closest match, locked in for good.'
    if (match.poolSize < rule.minPoolSize) return `${what} They only lock once ${rule.minPoolSize} people have shared. ${match.poolSize} so far, so none can lock yet, however alike two people are.`
    if (similarityPercent < rule.minSimilarityPercent) return `${what} Two builders also have to be at least ${rule.minSimilarityPercent}% alike. You and your closest match are ${similarityPercent}%.`
    if (match.closestMatch && match.closestMatch.pairedElsewhere) return `${what} Your closest match got there first: they are already locked into a Twinsies with someone else, and a Twinsies never breaks up, not even for a ${similarityPercent}% match. They stay your closest match, but they cannot be your Twinsies. Yours can still come: someone even more like you who is not paired yet, and who picks you back.`
    return `${what} "Closest match" only points one way. This is the person most like you, but someone else is even more like them, so they point there. Identical profiles tie, and the builder who joined first wins, so even 100% alike is not always a pair. It is rechecked every time you open the app, and it changes when new people join.`
}

export function MatchDetails({ run, onState }: { run: RecapRun; onState: (state: AppState) => void }) {
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)
    const match = run.lastMatch
    useEffect(() => {
        if (match && match.twinsies && !run.twinsiesSeen) api.twinsiesSeen().then(onState).catch(() => undefined)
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
    if (!match) return <p>No match data yet.</p>
    const closest = match.closestMatch
    return (
        <div>
            {match.twinsies && <div className="twinsies">TWINSIES!</div>}
            {match.twinsies && <p>You and {match.twinsies.twinCode || 'a builder who prefers to stay unnamed'} are each other's closest match. Locked permanently.{match.twinsies.partnerLeft ? ' Your twin has since left the pool; the lock stays.' : ''}</p>}
            {closest ? (
                <>
                    <p>Closest match: <strong>{closest.twinCode || 'a builder who prefers to stay unnamed'}</strong>, {closest.similarityPercent}% alike, mostly {genreInfo(closest.topBuildGenre).label}.</p>
                    {match.closestMatchChanged && <p className="tag">New closest match since last time.</p>}
                    {!match.twinsies && <p className="muted">{twinsiesWhy(match, closest.similarityPercent)}</p>}
                    <p className="muted">{match.genreTribeCount} others share your top genre.</p>
                </>
            ) : (
                <p>No one else is in the pool yet. You are early. {match.genreTribeCount} other builder{match.genreTribeCount === 1 ? '' : 's'} share your top genre.</p>
            )}
            <button className="btn ghost" disabled={busy} onClick={() => void check()}>{busy ? 'Checking...' : 'Check again'}</button>
            <p className="muted">Last checked: {run.lastMatchCheckedAt || 'just now'} (UTC). It is rechecked every time you open the app.</p>
            {error && <ErrorNote message={error} />}
        </div>
    )
}

export function ConstellationView({ constellation, tribe }: { constellation: ConstellationData | null; tribe: number }) {
    const [selected, setSelected] = useState<string | null>(null)
    if (!constellation || constellation.nodes.length < 2) {
        return <p>You are on your own for now. {tribe} other builder{tribe === 1 ? '' : 's'} share your top genre.</p>
    }
    const small = constellation.nodes.length <= 3
    const layout = layoutConstellation(constellation, 800, small ? 320 : 600)
    const picked = layout.nodes.find((node) => node.id === selected)
    return (
        <div>
            <p>{small ? `A cluster of ${constellation.nodes.length}, so far. It grows when someone's closest match is you or them, and the more builders share, the more this fills in.` : 'Solid lines point to a closest match, faint lines to the next closest. Every group is built around a pair.'}</p>
            <svg className="graph" viewBox={`0 0 800 ${small ? 320 : 600}`} role="img" aria-label={`Constellation of ${constellation.nodes.length} builders`}>
                {layout.edges.map((edge, index) => <line key={index} x1={edge.from.x} y1={edge.from.y} x2={edge.to.x} y2={edge.to.y} stroke={edge.type === 'twinsies' ? palette.acid : palette.violet} strokeWidth={edge.type === 'twinsies' ? 4 : edge.type === 'near' ? 1 : 2} strokeOpacity={edge.type === 'near' ? 0.35 : 0.85} />)}
                {layout.nodes.map((node) => (
                    <g key={node.id} tabIndex={0} onClick={() => setSelected(node.id)} onKeyDown={(event) => { if (event.key === 'Enter') setSelected(node.id) }} style={{ cursor: 'pointer' }}>
                        {node.isYou && <circle cx={node.x} cy={node.y} r={small ? 38 : 17} fill="none" stroke={palette.text} strokeWidth={2} />}
                        <circle cx={node.x} cy={node.y} r={small ? (node.isYou ? 26 : 20) : node.isYou ? 10 : 7} fill={genreInfo(node.topBuildGenre).color} />
                    </g>
                ))}
            </svg>
            {constellation.truncated && <p className="muted">Showing the closest part of a larger cluster.</p>}
            <p aria-live="polite">{picked ? (picked.isYou ? `You: ${picked.twinCode}, ${genreInfo(picked.topBuildGenre).label}` : picked.twinCode ? `${picked.twinCode}, ${genreInfo(picked.topBuildGenre).label}` : `A builder who prefers to stay unnamed, ${genreInfo(picked.topBuildGenre).label}`) : 'Tap a dot to see who it is.'}</p>
        </div>
    )
}
