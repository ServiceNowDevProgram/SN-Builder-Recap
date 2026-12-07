import React, { useEffect, useState } from 'react'
import './app.css'
import { api } from './lib/api'
import { cssVariables } from './tokens'
import type { AppState, Constellation } from './types'
import { ErrorNote } from './components'
import { Landing, Progress } from './screens/Start'
import { Story } from './screens/Story'
import { ConstellationScreen, MatchScreen, Share } from './screens/Social'
import { HowItWorks, YourData } from './screens/Info'

type Screen = 'story' | 'share' | 'match' | 'constellation' | 'how' | 'data'

export default function App() {
    const [state, setState] = useState<AppState | null>(null)
    const [error, setError] = useState('')
    const [screen, setScreen] = useState<Screen>('story')
    const [constellation, setConstellation] = useState<Constellation | null>(null)

    useEffect(() => {
        const style = document.createElement('style')
        style.textContent = cssVariables()
        document.head.appendChild(style)
        return () => style.remove()
    }, [])

    async function refreshSocial(next: AppState) {
        if (!next.run || !next.run.shareOptIn || next.run.status === 'queued' || next.run.status === 'running') return
        try {
            setConstellation((await api.constellation()).constellation)
        } catch (failure) {
            setConstellation(null)
        }
    }

    function accept(next: AppState) {
        setState(next)
        void refreshSocial(next)
    }

    // On open: load state. If a finished run was shared, re-check the match, then go straight to the story.
    useEffect(() => {
        api.state()
            .then(async (loaded) => {
                let current = loaded
                if (loaded.run && loaded.run.status === 'complete' && loaded.run.shareOptIn) {
                    try {
                        current = await api.match()
                    } catch (failure) {
                        current = loaded
                    }
                }
                accept(current)
            })
            .catch((failure) => setError((failure as Error).message))
    }, [])

    if (error) return <div className="shell"><ErrorNote message={error} /></div>
    if (!state) return <div className="shell"><p className="muted">Loading...</p></div>

    const run = state.run
    const active = run && (run.status === 'queued' || run.status === 'running' || ((run.status === 'failed' || run.status === 'cancelled') && run.stageLog.length > 0))
    const complete = !!run && run.status === 'complete' && !!run.results && !!run.results.assembled
    const badge = complete && run!.lastMatch && run!.lastMatch.twinsies ? ' *' : ''

    let body: React.ReactNode
    if (screen === 'how') body = <HowItWorks state={state} />
    else if (screen === 'data') body = <YourData state={state} onState={accept} />
    else if (active) body = <Progress state={state} onState={accept} />
    else if (!complete) body = <Landing state={state} onState={accept} />
    else if (screen === 'share') body = <Share run={run!} onState={accept} />
    else if (screen === 'match') body = <MatchScreen run={run!} constellation={constellation} onState={accept} />
    else if (screen === 'constellation') body = <ConstellationScreen run={run!} constellation={constellation} />
    else body = <Story run={run!} constellation={constellation} onDone={(next) => setScreen(next as Screen)} />

    const tab = (id: Screen, label: string) => <button className="tab" aria-current={screen === id ? 'page' : undefined} onClick={() => setScreen(id)}>{label}</button>
    return (
        <div className="shell">
            <div className="topbar">
                <span className="tag">// Builder Recap {run ? run.year : ''}</span>
                <nav aria-label="Sections">
                    {complete && tab('story', 'Story')}
                    {complete && tab('share', 'Share')}
                    {complete && run!.shareOptIn && tab('match', `Match${badge}`)}
                    {complete && run!.shareOptIn && tab('constellation', 'Constellation')}
                    {tab('how', 'How it works')}
                    {tab('data', 'Your data')}
                </nav>
            </div>
            {body}
        </div>
    )
}
