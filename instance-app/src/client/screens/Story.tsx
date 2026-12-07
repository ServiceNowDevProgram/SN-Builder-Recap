import React, { useEffect, useState } from 'react'
import type { Constellation, RecapRun } from '../types'
import { genreInfo, placeLabel, weekdayLabels, hourLabels } from '../genres'
import { Panel, ShareCard } from '../components'
import { buildCardInput } from '../lib/card-input'
import { cardAvailable } from '../cards/render'
import type { CardType } from '../cards/render'

type Slide = { id: string; node: React.ReactNode }

export function Story({ run, constellation, onDone }: { run: RecapRun; constellation: Constellation | null; onDone: (screen: string) => void }) {
    const results = run.results!
    const assembled = results.assembled!
    const scan = results.scan!
    const [index, setIndex] = useState(0)

    const slides: Slide[] = []
    const cardSlide = (type: CardType, id: string, heading: string, extra?: React.ReactNode) => {
        const input = buildCardInput(run, type, constellation)
        if (!input || !cardAvailable(type, input)) return
        slides.push({ id, node: <><h2>{heading}</h2>{extra}<ShareCard input={input} /></> })
    }
    slides.push({ id: 'intro', node: <><h1>Builder Recap {run.year}</h1><p>Here is what this instance remembers about your year. Tap through. Nothing leaves this page unless you share it.</p></> })
    cardSlide('summary', 'summary', 'Your year in record-days', <p className="muted">A record-day is one record you touched on one day. Ten saves of the same business rule on a Tuesday count once.</p>)
    cardSlide('genre', 'genre', `${genreInfo(assembled.topGenre).label}`, assembled.secondGenre ? <p>But you've been experimenting with {genreInfo(assembled.secondGenre).label}.</p> : null)
    cardSlide('crowd', 'crowd', 'The crowd')
    cardSlide('eras', 'eras', 'Your eras')
    slides.push({ id: 'place', node: <><h2>Home turf: {placeLabel(assembled.topPlace)}</h2><p>{Math.round((assembled.placeProportions[assembled.topPlace] || 0) * 100)}% of your record-days. {assembled.topPlace === 'global_citizen' ? 'Global scope. We have all been there.' : 'Scoped and proud.'}</p></> })
    slides.push({ id: 'rhythm', node: <RhythmSlide assembled={assembled} /> })
    cardSlide('archetype', 'archetype', 'Your archetype')
    cardSlide('toptrack', 'toptrack', 'Your top track', run.topTracks[0] && run.topTracks[0].name ? <p>On screen only: <strong>{run.topTracks[0].name}</strong> ({run.topTracks[0].type}). The card shows the count, not the name.</p> : null)
    if (results.codeHabits && !results.codeHabits.skipped) {
        const habits = results.codeHabits
        slides.push({ id: 'code', node: <><h2>Code habits</h2><p>{habits.scriptsScanned} scripts looked at{habits.capped ? ' (capped, so this is a sample)' : ''}. Longest one: {habits.longestScriptChars.toLocaleString('en-US')} characters. Business rules calling update(): {habits.businessRuleUpdateCalls}. gs.log calls: {habits.logCalls}.</p></> })
    }
    if (results.lowCode) {
        const low = results.lowCode
        slides.push({ id: 'low', node: <><h2>Low-code</h2><p>Flows created: {low.flowsCreated} ({low.averageStepsPerFlow} steps each on average) vs {low.scriptsCreated} scripts. Subflow calls placed: {low.subflowCallsPlaced}. Decision tables: {low.decisionTablesCreated}. UI Builder pages: {low.uiBuilderPagesCreated}. AI agents: {low.aiAgentsCreated}. Playbooks: {low.playbooksCreated}.</p></> })
        slides.push({ id: 'tests', node: <><h2>Tests</h2><p>{low.atfTestsCreated === 0 ? 'No ATF tests created this year. The platform is not judging. We are, a little.' : `${low.atfTestsCreated} ATF tests created. Future you says thanks.`}</p></> })
    }
    if (results.updateSets) {
        slides.push({ id: 'sets', node: <><h2>Update sets</h2><p>{results.updateSets.created} created. {results.updateSets.testishNames} of them have names like "test" or "new". We will not name names.</p></> })
    }
    cardSlide('match', 'match', 'Your closest match')
    cardSlide('twinsies', 'twinsies', 'Twinsies!')
    cardSlide('constellation', 'constellation', 'Your constellation')
    slides.push({ id: 'outro', node: <><h2>That is the year</h2><p>{run.shareOptIn ? 'You are in the pool. Check your match any time.' : 'Want to see who works like you? Sharing is optional and you review the exact JSON first.'}</p><div className="row"><button className="btn" onClick={() => onDone(run.shareOptIn ? 'match' : 'share')}>{run.shareOptIn ? 'See my match' : 'Review what I would share'}</button></div></> })

    const bounded = Math.min(index, slides.length - 1)
    useEffect(() => {
        const handler = (event: KeyboardEvent) => {
            if (event.key === 'ArrowRight') setIndex((value) => Math.min(value + 1, slides.length - 1))
            if (event.key === 'ArrowLeft') setIndex((value) => Math.max(value - 1, 0))
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, [slides.length])
    void scan
    return (
        <>
            <Panel className="story">
                <div className="dots" aria-hidden="true">{slides.map((slide, position) => <span key={slide.id} className={position <= bounded ? 'on' : ''} />)}</div>
                <div aria-live="polite">{slides[bounded].node}</div>
                <div className="row" style={{ justifyContent: 'space-between', marginTop: 16 }}>
                    <button className="btn ghost" disabled={bounded === 0} onClick={() => setIndex(bounded - 1)}>Back</button>
                    <span className="muted">{bounded + 1} / {slides.length}</span>
                    <button className="btn" disabled={bounded === slides.length - 1} onClick={() => setIndex(bounded + 1)}>Next</button>
                </div>
            </Panel>
        </>
    )
}

function RhythmSlide({ assembled }: { assembled: NonNullable<RecapRun['results']>['assembled'] & object }) {
    const hourPeak = assembled.hoursProportions.indexOf(Math.max(...assembled.hoursProportions))
    const dayPeak = assembled.weekdaysProportions.indexOf(Math.max(...assembled.weekdaysProportions))
    return (
        <>
            <h2>Your rhythm</h2>
            <p>Busiest window: {hourLabels[hourPeak]} (your time). Busiest day: {weekdayLabels[dayPeak]}.</p>
            <p className="muted">Hours are in six four-hour blocks, weekdays Monday to Sunday.</p>
        </>
    )
}
