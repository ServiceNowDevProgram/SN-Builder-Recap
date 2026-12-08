import React, { useEffect, useState } from 'react'
import './app-r10.css'
import { api } from './lib/api'
import { cssVariables } from './tokens'
import type { AppState, Constellation } from './types'
import { ErrorNote, RobotArt } from './components'
import { Landing, Progress } from './screens/Start'
import { Story, buildSlides } from './screens/Story'
import { HowItWorks, YourData } from './screens/Info'

type Screen = 'story' | 'how' | 'data'

export default function App() {
    const [state, setState] = useState<AppState | null>(null)
    const [error, setError] = useState('')
    const [screen, setScreen] = useState<Screen>('story')
    const [constellation, setConstellation] = useState<Constellation | null>(null)
    const [currentId, setCurrentId] = useState('intro')

    useEffect(() => {
        const style = document.createElement('style')
        style.textContent = cssVariables()
        document.head.appendChild(style)
        return () => style.remove()
    }, [])

    async function refreshSocial(next: AppState) {
        if (!next.run || !next.run.shareOptIn || next.run.status === 'queued' || next.run.status === 'running') {
            setConstellation(null)
            return
        }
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

    // On open: load state. A finished, shared run re-checks its match first.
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
    if (!state) return <div className="shell"><div className="loading"><RobotArt pose="wave" label="The Builder Recap robot" /><p className="muted">Loading...</p></div></div>

    const run = state.run
    const active = run && (run.status === 'queued' || run.status === 'running' || ((run.status === 'failed' || run.status === 'cancelled') && run.stageLog.length > 0))
    const complete = !!run && run.status === 'complete' && !!run.results && !!run.results.assembled
    const timeZoneName = (run && run.results && run.results.timeZoneName) || 'your time zone'

    const slides = complete ? buildSlides(run!, constellation, {
        onState: accept,
        onNavigate: (target) => setScreen(target),
        go: (id) => { setCurrentId(id); setScreen('story') },
        next: () => {
            const list = buildSlides(run!, constellation, { onState: accept, onNavigate: () => undefined, go: () => undefined, next: () => undefined, timeZoneName })
            const position = list.findIndex((slide) => slide.id === currentId)
            if (list[position + 1]) setCurrentId(list[position + 1].id)
        },
        timeZoneName
    }) : []
    const known = slides.some((slide) => slide.id === currentId)
    // An id that no longer exists (for example 'match' before a match is known) falls back to the share slide, never back to the intro.
    const shareSlide = slides.find((slide) => slide.id === 'share')
    const activeId = known ? currentId : shareSlide && currentId === 'match' ? shareSlide.id : slides.length > 0 ? slides[0].id : ''

    let body: React.ReactNode
    if (screen === 'how') body = <HowItWorks state={state} onBack={() => setScreen('story')} />
    else if (screen === 'data') body = <YourData state={state} onState={accept} />
    else if (active) body = <Progress state={state} onState={accept} />
    else if (!complete) body = <Landing state={state} onState={accept} />
    else body = <Story run={run!} shareUrl={state.config.shareUrl} constellation={constellation} slides={slides} currentId={activeId} onCurrent={setCurrentId} />

    function openSlide(id: string) {
        setCurrentId(id)
        setScreen('story')
    }
    return (
        <div className="layout">
            <aside className="sidebar" aria-label="Menu">
                <div className="brand">
                    <span className="tag">// Builder Recap</span>
                    <strong>{run ? run.year : ''}</strong>
                </div>
                <nav>
                    {complete && (
                        <ul className="chapters">
                            {slides.map((slide) => (
                                <li key={slide.id}>
                                    <button className="tab" aria-current={screen === 'story' && slide.id === activeId ? 'page' : undefined} onClick={() => openSlide(slide.id)}>{slide.label}</button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <ul className="chapters fixed">
                        <li><button className="tab" aria-current={screen === 'how' ? 'page' : undefined} onClick={() => setScreen('how')}>How it works</button></li>
                        <li><button className="tab" aria-current={screen === 'data' ? 'page' : undefined} onClick={() => setScreen('data')}>Your data</button></li>
                    </ul>
                </nav>
                {complete && <p className="muted sharing-status">Sharing: {run!.shareOptIn ? 'on' : 'off'}{run!.lastMatch && run!.lastMatch.twinsies ? ' (Twinsies!)' : ''}</p>}
            </aside>
            <main className="main">{body}</main>
        </div>
    )
}
