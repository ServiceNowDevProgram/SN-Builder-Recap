import React, { useState } from 'react'
import { api } from '../lib/api'
import type { AppState } from '../types'
import { ErrorNote, Panel } from '../components'

export function HowItWorks({ state, onBack }: { state: AppState; onBack: () => void }) {
    return (
        <>
            <h1>How it works</h1>
            <Panel>
                <h2>What is analysed</h2>
                <p>Builder Recap looks at platform metadata for your year: which records you last updated or created, when, and what kind of record they are. It sorts them into 18 genres and a few places, and builds an activity rhythm. It never reads record contents, with one exception: your own scripts are scanned for a few habits like length and gs.log calls. It never writes to syslog.</p>
                <p>Signed in as admin? Plugins and Store apps install records that keep the author they were built with, and on a PDI that author is usually admin. So when you run Builder Recap as admin, records that belong to a plugin or a Store app are left out, and so are records with no package, which on a fresh PDI are out-of-box leftovers, and anything dated before the instance was set up (its oldest upgrade history entry). Your story says how many. Your own edits to out-of-box records go with them, and so do child records like flow inputs, though the flows themselves still count. An admin can change this with the x_snc_bldrecap.shipped_content_filter property: admin (the default), always (plugin and Store app records for everyone, empty packages still only for admin), or off.</p>
                <p>Builder Recap's own records never count, for anyone. Installing it is not building it.</p>
                <p>Queries are bounded to the analysis year, chunked by month, and capped. The work runs in the background, never inside your page load.</p>
            </Panel>
            <Panel>
                <h2>What stays on this instance</h2>
                <p>One custom table, <code>x_snc_bldrecap_run</code>. This app adds exactly 1 custom table. It stores aggregates only: no record names, update set names or script text. The name of your top track is looked up live when you open the app, shown on screen and never stored. Admins can read this table, so treat it as a profile of your working habits. It is purged {state.config.retentionDays} days after the run completes.</p>
            </Panel>
            <Panel>
                <h2>What is sent, only if you share</h2>
                <p>Proportions and buckets: genre shares, place shares, hour and weekday shares, your top genres and an activity range. No names, emails, instance names, scope names, table names, record names or sys_ids. You can review the exact JSON before sending.</p>
                <h2>What the matching service stores</h2>
                <p>The payload fields, a twin code, and a hash of your secret token. It stores no IP addresses or headers, and logging is off. The twin code is a persistent pseudonym, so we don't call the data anonymous: post it next to your name and people can connect the two.</p>
            </Panel>
            <Panel>
                <h2>Matching</h2>
                <p>Your closest match is the person whose working-style vector is nearest to yours (cosine similarity). If you are each other's closest match, and the similarity and pool size clear the thresholds, you get Twinsies!.</p>
                <p>Builder Recap is open source. The repo has the full methodology, the exact payload, what the Worker stores and the install and uninstall steps: <a href={state.config.githubUrl} target="_blank" rel="noreferrer">{state.config.githubUrl}</a></p>
                <p><button className="btn ghost" onClick={onBack}>Back to my recap</button></p>
            </Panel>
        </>
    )
}

export function YourData({ state, onState }: { state: AppState; onState: (state: AppState) => void }) {
    const run = state.run
    const [error, setError] = useState('')
    const [token, setToken] = useState('')
    const [note, setNote] = useState('')
    async function wrap(action: () => Promise<void>) {
        setError('')
        try {
            await action()
        } catch (failure) {
            setError((failure as Error).message)
        }
    }
    return (
        <>
            <h1>Your data</h1>
            <Panel>
                <h2>Shared data</h2>
                {run && run.shareOptIn ? (
                    <>
                        <p>Your twin code is <strong>{run.twinCode}</strong>.</p>
                        <label className="row">
                            <input type="checkbox" checked={run.showCode} onChange={(event) => void wrap(async () => onState(await api.visibility(event.target.checked)))} />
                            <span>Show my code in others' constellations</span>
                        </label>
                        <div className="row" style={{ marginTop: 12 }}>
                            <button className="btn ghost" onClick={() => void wrap(async () => { const info = await api.token(); setToken(info.token) })}>Show token backup</button>
                            <button className="btn danger" onClick={() => { if (window.confirm('Delete your shared data? Your twin code stops existing and your matches go with it.')) void wrap(async () => onState(await api.deleteShared())) }}>Delete shared data</button>
                        </div>
                        {token && <><p className="muted">Keep this somewhere safe. It is the only way to manage your shared entry from another instance.</p><pre className="json">{token}</pre><button className="btn ghost" onClick={() => navigator.clipboard.writeText(token).then(() => setNote('Token copied.'))}>Copy token</button></>}
                    </>
                ) : <p>You have not shared anything.</p>}
            </Panel>
            <Panel>
                <h2>Local results</h2>
                {run && run.status !== 'purged' ? <p>Stored on this instance until {run.purgeAfter || 'you delete them'} (UTC), then purged automatically. Your twin code and token survive a purge, so you can still manage your entry.</p> : <p>No local results.</p>}
                <button className="btn danger" disabled={!run} onClick={() => { if (window.confirm('Delete your local results now?')) void wrap(async () => onState(await api.deleteLocal())) }}>Delete local results now</button>
            </Panel>
            <Panel>
                <h2>Uninstall</h2>
                <p><strong>Delete your shared data first</strong> (the red button above). That is what removes you from the matching service: your twin code, your profile and your matches are deleted there. Uninstalling the app on its own cannot reach the service, so your entry would stay. After that, delete the app yourself under System Applications (an app installed from an update set does not remove itself), and check whether the <code>x_snc_bldrecap_run</code> table or the <code>x_snc_bldrecap.runner</code> event queue remain. The full steps are in the <a href={`${state.config.githubUrl}#uninstall`} target="_blank" rel="noreferrer">README</a>.</p>
            </Panel>
            <p className="muted" role="status">{note}</p>
            {error && <ErrorNote message={error} />}
        </>
    )
}
