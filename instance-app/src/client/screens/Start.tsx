import React, { useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { AppState, PreflightCheck, RecapRun } from '../types'
import { ErrorNote, Panel, RobotArt } from '../components'

// A finished run with no activity has no story. Say so instead of silently showing the start screen again.
function EmptyYearNote({ run }: { run: RecapRun }) {
    const shipped = (run.results && run.results.scan && run.results.scan.shippedRecords) || 0
    return (
        <div role="status">
            <p><strong>Your last run found nothing you built in {run.year} on this instance.</strong> Either it is a quiet instance, or your work lives somewhere else.</p>
            {shipped > 0 && <p className="muted">It did find {shipped.toLocaleString()} records with your name on them that came with the platform, plugins and Store apps. Those do not count. If you built somewhere else this year, run it there, or with the account you build with.</p>}
        </div>
    )
}

export function Landing({ state, onState }: { state: AppState; onState: (next: AppState) => void }) {
    const [checks, setChecks] = useState<PreflightCheck[] | null>(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const year = state.run ? state.run.year : new Date().getFullYear()

    async function runPreflight() {
        setBusy(true)
        setError('')
        try {
            setChecks((await api.preflight()).checks)
        } catch (failure) {
            setError((failure as Error).message)
        }
        setBusy(false)
    }

    // A pending check (the queue ping) resolves on its own. Poll until nothing is pending.
    useEffect(() => {
        if (!checks || !checks.some((check) => check.status === 'pending')) return
        const timer = setTimeout(() => void runPreflight(), 3000)
        return () => clearTimeout(timer)
    }, [checks])

    async function start() {
        setBusy(true)
        setError('')
        try {
            onState(await api.start())
        } catch (failure) {
            setError((failure as Error).message)
        }
        setBusy(false)
    }

    const blocked = !!checks && checks.some((check) => check.status === 'fail' || check.status === 'pending')
    return (
        <>
            <h1>Builder Recap {year}</h1>
            <RobotArt pose="wave" label="The Builder Recap robot waving" />
            <Panel>
                <p>Your year on the platform, as a story. It reads who touched which records and when, sorts that into genres, and hands you a card or two to post.</p>
                <p>The analysis runs on this instance, in the background, in small bounded chunks. You can close the tab. It covers what this instance remembers about your year, so work done elsewhere does not show up.</p>
                <p>Sharing is optional and happens only when you press the button. Local results are readable by admins on this instance and are deleted {state.config.retentionDays} days after the run finishes. This app adds 1 custom table.</p>
                {state.run && state.run.status === 'complete' && !(state.run.results && state.run.results.assembled) && <EmptyYearNote run={state.run} />}
                {state.run && state.run.status === 'failed' && <p className="muted">The last run failed: {state.run.errorMessage}</p>}
                {state.run && state.run.status === 'cancelled' && <p className="muted">The last run was cancelled.</p>}
                {state.run && state.run.status === 'purged' && <p className="muted">Your last results were purged. Run it again if you want them back.</p>}
                <div className="row">
                    {!checks && <button className="btn" disabled={busy} onClick={() => void runPreflight()}>{busy ? 'Checking...' : 'Check this instance'}</button>}
                    {checks && <button className="btn" disabled={busy || blocked} onClick={() => void start()}>Start my recap</button>}
                    {checks && <button className="btn ghost" disabled={busy} onClick={() => void runPreflight()}>Check again</button>}
                </div>
            </Panel>
            {error && <ErrorNote message={error} />}
            {checks && (
                <Panel>
                    <h2>Preflight</h2>
                    {checks.map((check) => (
                        <div className="check" key={check.id}>
                            <span className={`status ${check.status}`}>{check.status}</span>
                            <div>
                                <strong>{check.label}</strong>
                                <div>{check.detail}</div>
                                {check.items && check.items.length > 0 && (
                                    <details className="check-items">
                                        <summary>Which {check.items.length} tables?</summary>
                                        <ul>{check.items.map((item) => <li key={item.name}><code>{item.name}</code> {item.purpose}</li>)}</ul>
                                    </details>
                                )}
                                {check.fix && check.status !== 'pass' && <div className="muted">{check.fix}</div>}
                            </div>
                        </div>
                    ))}
                    {checks.some((check) => check.status === 'pending') && <p className="muted">Some checks are still running. This page rechecks every few seconds.</p>}
                </Panel>
            )}
        </>
    )
}

const STAGE_LABELS: { [id: string]: string } = { prepare: 'Getting ready', scan: 'Reading your saves', code_habits: 'Looking at your scripts', low_code: 'Counting flows and friends', update_sets: 'Checking update set naming', assemble: 'Putting the story together' }

export function Progress({ state, onState }: { state: AppState; onState: (next: AppState) => void }) {
    const run = state.run!
    const [error, setError] = useState('')
    useEffect(() => {
        if (run.status !== 'queued' && run.status !== 'running') return
        const timer = setInterval(() => {
            api.state().then(onState).catch((failure) => setError((failure as Error).message))
        }, 4000)
        return () => clearInterval(timer)
    }, [run.status])

    async function act(action: 'cancel' | 'resume' | 'start') {
        try {
            onState(await api[action]())
        } catch (failure) {
            setError((failure as Error).message)
        }
    }
    return (
        <>
            <h1>Crunching {run.year}</h1>
            <Panel>
                <div className="progress" role="progressbar" aria-valuenow={run.progressPercent} aria-valuemin={0} aria-valuemax={100}>
                    <div style={{ width: `${run.progressPercent}%` }} />
                </div>
                <p><strong>{run.progressPercent}%</strong> <span className="muted">{STAGE_LABELS[run.currentStage] || run.currentStage}</span></p>
                {run.stageLog.map((entry, index) => (
                    <div className="check" key={index}>
                        <span className={`status ${entry.status === 'done' ? 'pass' : entry.status === 'failed' ? 'fail' : 'pending'}`}>{entry.status}</span>
                        <div>
                            <strong>{STAGE_LABELS[entry.stageId] || entry.stageId}</strong>
                            {entry.teaser && <div className="muted">{entry.teaser}</div>}
                        </div>
                    </div>
                ))}
                <p className="muted">You can close this tab. We'll keep working. Last update: {run.updatedAt || 'just now'} (UTC).</p>
                {run.status === 'failed' && <p role="alert">This run failed: {run.errorMessage}</p>}
                <div className="row">
                    {(run.status === 'queued' || run.status === 'running') && <button className="btn danger" onClick={() => void act('cancel')}>Cancel</button>}
                    {run.status === 'failed' && <button className="btn" onClick={() => void act('resume')}>Resume</button>}
                    {(run.status === 'failed' || run.status === 'cancelled') && <button className={run.status === 'failed' ? 'btn ghost' : 'btn'} onClick={() => void act('start')}>Start over</button>}
                </div>
            </Panel>
            {error && <ErrorNote message={error} />}
        </>
    )
}
