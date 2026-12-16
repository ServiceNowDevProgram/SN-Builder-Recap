import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { AppState, Constellation, RecapRun } from '../types'
import { CardActions, CardCanvas, Panel, RobotArt } from '../components'
import { buildCardInput } from '../lib/card-input'
import { motion } from '../tokens'
import { cardAvailable } from '../cards/render'
import type { CardType } from '../cards/render'
import { ConstellationView, MatchDetails, SharePanel } from './Social'

const SLIDE_MS = 14000
const TICK_MS = 100
const AUTOPLAY_KEY = 'builderRecap.autoplay'

export interface Slide {
    id: string
    label: string
    card?: CardType
    // Slides with controls wait for the user instead of auto-advancing.
    hold?: boolean
    extra?: React.ReactNode
    body?: React.ReactNode
}

export function buildSlides(run: RecapRun, constellation: Constellation | null, handlers: { onState: (state: AppState) => void; onNavigate: (screen: 'how') => void; go: (id: string) => void; next: () => void; timeZoneName: string }): Slide[] {
    const input = (type: CardType) => buildCardInput(run, type, constellation)
    const has = (type: CardType) => {
        const built = input(type)
        return !!built && cardAvailable(type, built)
    }
    const slides: Slide[] = []
    const add = (slide: Slide) => {
        if (!slide.card || has(slide.card)) slides.push(slide)
    }
    const topTrack = run.topTracks[0]
    const shippedRecords = (run.results && run.results.scan && run.results.scan.shippedRecords) || 0
    const shippedNote = shippedRecords > 0
        ? <p className="muted">Left out: {shippedRecords.toLocaleString()} records that came with the platform, plugins or Store apps. They carry your user name, but someone else built them. <button type="button" className="link" onClick={() => handlers.onNavigate('how')}>Why?</button></p>
        : null
    add({ id: 'intro', label: 'Intro', card: 'intro' })
    add({ id: 'summary', label: 'Your year', card: 'summary', extra: shippedNote })
    add({ id: 'genre', label: 'Top genre', card: 'genre' })
    add({ id: 'eras', label: 'Eras', card: 'eras' })
    add({ id: 'place', label: 'Home turf', card: 'place' })
    add({ id: 'rhythm', label: 'Rhythm', card: 'rhythm', extra: <p className="muted">Times are in your time zone ({handlers.timeZoneName}).</p> })
    add({ id: 'archetype', label: 'Archetype', card: 'archetype' })
    add({ id: 'toptrack', label: 'Top track', card: 'toptrack', extra: topTrack && topTrack.name ? <p>On screen only: <strong>{topTrack.name}</strong> ({topTrack.type}). The card shows the count, not the name.</p> : null })
    add({ id: 'code', label: 'Code habits', card: 'code' })
    add({ id: 'lowcode', label: 'Low-code', card: 'lowcode' })
    add({ id: 'tests', label: 'Tests', card: 'tests' })
    add({ id: 'sets', label: 'Update sets', card: 'sets' })
    add({
        id: 'share', label: run.shareOptIn ? 'Sharing: on' : 'Find my match', hold: true,
        body: <SharePanel run={run} onState={handlers.onState} onNavigate={handlers.onNavigate} onShared={() => handlers.go('match')} onSkip={handlers.next} />
    })
    if (run.shareOptIn && run.lastMatch) {
        add({ id: 'crowd', label: 'The crowd', card: 'crowd' })
        add({ id: 'match', label: 'Your match', card: 'match', hold: true, extra: <MatchDetails run={run} onState={handlers.onState} /> })
        add({ id: 'twinsies', label: 'Twinsies!', card: 'twinsies', hold: true })
        add({ id: 'constellation', label: 'Constellation', card: 'constellation', hold: true, extra: <ConstellationView constellation={constellation} tribe={run.lastMatch.genreTribeCount} /> })
        if (!run.lastMatch.closestMatch) slides.push({ id: 'match-empty', label: 'Your match', hold: true, body: <div><RobotArt pose="lonely" label="The robot waits hopefully" /><MatchDetails run={run} onState={handlers.onState} /></div> })
    }
    add({ id: 'outro', label: 'Outro', card: 'outro' })
    return slides
}

export function Story({ run, shareUrl, constellation, slides, currentId, onCurrent }: { run: RecapRun; shareUrl: string; constellation: Constellation | null; slides: Slide[]; currentId: string; onCurrent: (id: string) => void }) {
    const reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const [autoplay, setAutoplay] = useState<boolean>(() => {
        const stored = localStorage.getItem(AUTOPLAY_KEY)
        return stored === null ? !reducedMotion : stored === 'on'
    })
    const [actionsOpen, setActionsOpen] = useState(false)
    const [elapsed, setElapsed] = useState(0)
    const [color, setColor] = useState<number>(() => {
        try { return parseInt(window.localStorage.getItem('builderRecap.color') || '0', 10) || 0 } catch (storageError) { return 0 }
    })
    const index = Math.max(0, slides.findIndex((slide) => slide.id === currentId))
    const slide = slides[index]
    const indexRef = useRef(index)
    indexRef.current = index
    // Which way the story moved, so the next card enters from that side.
    // Settled when the slide changes, so re-renders during the animation (auto-play ticks) keep it.
    const shownIndexRef = useRef(index)
    const directionRef = useRef<'forward' | 'back'>('forward')
    if (index !== shownIndexRef.current) {
        directionRef.current = index < shownIndexRef.current ? 'back' : 'forward'
        shownIndexRef.current = index
    }
    const direction = directionRef.current

    // The outgoing card stays on screen as a copy and animates away while the next one comes in.
    // A detached canvas keeps its pixels, so the last painted card is enough to draw the copy.
    const paintedCardRef = useRef<{ slideId: string; canvas: HTMLCanvasElement } | null>(null)
    const [ghost, setGhost] = useState<{ key: string; source: HTMLCanvasElement } | null>(null)
    const previousSlideIdRef = useRef(slide.id)
    useLayoutEffect(() => {
        const previousId = previousSlideIdRef.current
        previousSlideIdRef.current = slide.id
        if (previousId === slide.id || reducedMotion) return
        const painted = paintedCardRef.current
        setGhost(painted && painted.slideId === previousId ? { key: `${previousId}-${slide.id}`, source: painted.canvas } : null)
    }, [slide.id])
    useEffect(() => {
        if (!ghost) return
        const timer = setTimeout(() => setGhost(null), motion.card + 200)
        return () => clearTimeout(timer)
    }, [ghost])
    const rememberCanvas = (canvas: HTMLCanvasElement) => {
        paintedCardRef.current = { slideId: slide.id, canvas }
    }

    useEffect(() => {
        setElapsed(0)
        setActionsOpen(false)
    }, [slide.id])

    const running = autoplay && !actionsOpen && !slide.hold && !document.hidden
    useEffect(() => {
        if (!running) return
        const timer = setInterval(() => {
            setElapsed((value) => {
                if (value + TICK_MS >= SLIDE_MS) {
                    const nextSlide = slides[indexRef.current + 1]
                    if (nextSlide) onCurrent(nextSlide.id)
                    return 0
                }
                return value + TICK_MS
            })
        }, TICK_MS)
        return () => clearInterval(timer)
    }, [running, slides.length])

    useEffect(() => {
        const handler = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement
            if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return
            if (event.key === 'ArrowRight' && slides[index + 1]) onCurrent(slides[index + 1].id)
            if (event.key === 'ArrowLeft' && slides[index - 1]) onCurrent(slides[index - 1].id)
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
    }, [index, slides])

    function toggleAutoplay() {
        const next = !autoplay
        setAutoplay(next)
        localStorage.setItem(AUTOPLAY_KEY, next ? 'on' : 'off')
    }
    const variant = color
    const playButton = (
        <button className="autoplay-switch" role="switch" aria-checked={autoplay} onClick={toggleAutoplay} title="Advance slides automatically">
            <span className="switch-label">Autoplay</span>
            <span className="switch-track" aria-hidden="true"><i /></span>
            <span className="switch-state">{autoplay ? 'ON' : 'OFF'}</span>
        </button>
    )
    const cardInput = slide.card ? buildCardInput(run, slide.card, constellation, variant, shareUrl) : null
    return (
        <Panel className="story">
            <div className="segments" aria-hidden="true">
                {slides.map((item, position) => (
                    <span key={item.id}><i style={{ width: position < index ? '100%' : position === index ? `${running ? (elapsed / SLIDE_MS) * 100 : slide.hold || !autoplay ? 100 : 0}%` : '0%' }} /></span>
                ))}
            </div>
            <div key={slide.id} className="slide slide-enter" data-direction={direction} aria-live="polite">
                {slide.body}
                {slide.card && <SlideCard ghost={ghost} direction={direction} onCanvas={rememberCanvas} playButton={playButton} run={run} shareUrl={shareUrl} constellation={constellation} slide={slide} variant={variant} onVariant={(next) => { setColor(next); try { window.localStorage.setItem('builderRecap.color', String(next)) } catch (storageError) { /* storage can be blocked */ } }} onOpenChange={setActionsOpen} cardInputReady={!!cardInput} />}
            </div>
            <div className="row story-nav">
                <button className="btn ghost" disabled={index === 0} onClick={() => onCurrent(slides[index - 1].id)}>Back</button>
                {!(slide.card && cardInput) && playButton}
                <span className="muted">{index + 1} / {slides.length}</span>
                <button className="btn" disabled={index === slides.length - 1} onClick={() => onCurrent(slides[index + 1].id)}>Next</button>
            </div>
        </Panel>
    )
}

function SlideCard({ ghost, direction, onCanvas, playButton, run, shareUrl, constellation, slide, variant, onVariant, onOpenChange, cardInputReady }: { ghost: { key: string; source: HTMLCanvasElement } | null; direction: string; onCanvas: (canvas: HTMLCanvasElement) => void; playButton: React.ReactNode; run: RecapRun; shareUrl: string; constellation: Constellation | null; slide: Slide; variant: number; onVariant: (next: number) => void; onOpenChange: (open: boolean) => void; cardInputReady: boolean }) {
    const input = slide.card ? buildCardInput(run, slide.card, constellation, variant, shareUrl) : null
    if (!input || !cardInputReady) return <div>{slide.extra}</div>
    return (
        <div className="slide-grid">
            <div className="card-stage">
                <CardCanvas input={input} format="story" onCanvas={onCanvas} />
                {ghost && <GhostCard key={ghost.key} source={ghost.source} direction={direction} />}
            </div>
            <div className="slide-side">
                {slide.extra}
                <CardActions input={input} variant={variant} onVariant={onVariant} onOpenChange={onOpenChange} />
                {playButton}
            </div>
        </div>
    )
}

// A copy of the card being left, drawn on top of the new one, that plays the exit animation once.
function GhostCard({ source, direction }: { source: HTMLCanvasElement; direction: string }) {
    const ref = useRef<HTMLCanvasElement>(null)
    useLayoutEffect(() => {
        const canvas = ref.current
        if (!canvas) return
        canvas.width = source.width
        canvas.height = source.height
        const context = canvas.getContext('2d')
        if (context) context.drawImage(source, 0, 0)
    }, [source])
    return <canvas ref={ref} className="card-ghost" data-direction={direction} aria-hidden="true" />
}
