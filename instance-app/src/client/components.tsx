import React, { useEffect, useRef, useState } from 'react'
import { cardTitle } from './cards/render'
import type { CardInput } from './cards/render'
import { downloadCard, loadCardFonts, paintCard } from './cards/export'
import { postVariants } from './cards/post-text'
import { getRobots } from './lib/robots'
import { genreInfo } from './genres'
import { palette } from './tokens'
import type { RobotAssets } from './cards/robot'

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
    return <section className={`panel ${className || ''}`}>{children}</section>
}

export function ErrorNote({ message }: { message: string }) {
    return (
        <Panel className="error">
            <p role="alert">{message}</p>
        </Panel>
    )
}

export function useRobots(): RobotAssets | undefined {
    const [robots, setRobots] = useState<RobotAssets | undefined>()
    useEffect(() => {
        let cancelled = false
        getRobots().then((loaded) => {
            if (!cancelled) setRobots(loaded)
        })
        return () => {
            cancelled = true
        }
    }, [])
    return robots
}

export function CardCanvas({ input, format, onCanvas }: { input: CardInput; format: 'story' | 'square'; onCanvas?: (canvas: HTMLCanvasElement) => void }) {
    const ref = useRef<HTMLCanvasElement>(null)
    const robots = useRobots()
    useEffect(() => {
        let cancelled = false
        loadCardFonts()
            .catch(() => undefined)
            .then(() => {
                if (!cancelled && ref.current) {
                    paintCard(ref.current, input, format, robots)
                    if (onCanvas) onCanvas(ref.current)
                }
            })
        return () => {
            cancelled = true
        }
    }, [input, format, robots])
    return <canvas ref={ref} role="img" aria-label={`${cardTitle(input.type)} card for ${input.year}`} />
}

// A robot pose on its own, for screens that have no card.
export function RobotArt({ pose, label }: { pose: 'wave' | 'lonely' | 'shield' | 'celebrate' | 'sleep'; label: string }) {
    const ref = useRef<HTMLCanvasElement>(null)
    const robots = useRobots()
    useEffect(() => {
        if (!robots || !ref.current) return
        const image = robots.robot(pose, null)
        if (!image) return
        const canvas = ref.current
        canvas.width = image.width
        canvas.height = image.height
        const ctx = canvas.getContext('2d')
        if (ctx) ctx.drawImage(image, 0, 0)
    }, [robots, pose])
    return <canvas ref={ref} className="robot-art" role="img" aria-label={label} />
}

// Card actions: another look, format, post text, and the one share button (PNG download plus copy).
export function CardActions({ input, variant, onVariant, onOpenChange }: { input: CardInput; variant: number; onVariant: (next: number) => void; onOpenChange: (open: boolean) => void }) {
    const [open, setOpen] = useState(false)
    const [format, setFormat] = useState<'story' | 'square'>('story')
    const robots = useRobots()
    const variants = postVariants(input)
    const [postText, setPostText] = useState(variants[0])
    const [note, setNote] = useState('')
    useEffect(() => {
        setPostText(postVariants(input)[variant % postVariants(input).length])
    }, [input.type, variant])
    function toggle() {
        setOpen(!open)
        onOpenChange(!open)
    }
    async function share() {
        try {
            await downloadCard(input, format, robots)
            await navigator.clipboard.writeText(postText)
            setNote('PNG downloaded and post text copied.')
        } catch (error) {
            setNote('Could not download or copy here. Select the text and copy it by hand.')
        }
    }
    return (
        <div className="card-actions">
            <div className="row">
                <div className="swatches" role="group" aria-label="Card color">
                    {[['Acid green', palette.acid], ['Genre color', genreInfo(input.assembled.topGenre).color], ['Violet', palette.violet]].map(([label, color], index) => (
                        <button key={label} className="swatch" style={{ background: color }} aria-label={label} title={label} aria-pressed={variant % 3 === index} onClick={() => onVariant(index)} />
                    ))}
                </div>
                <button className="btn" onClick={toggle} aria-expanded={open}>{open ? 'Close' : 'Share this card'}</button>
            </div>
            {open && (
                <div className="share-box">
                    <div className="row" role="group" aria-label="Card format">
                        <button className="tab" aria-current={format === 'story' ? 'page' : undefined} onClick={() => setFormat('story')}>Story 9:16</button>
                        <button className="tab" aria-current={format === 'square' ? 'page' : undefined} onClick={() => setFormat('square')}>Square 1:1</button>
                    </div>
                    <label className="muted" htmlFor="post-text">Post text (edit before posting)</label>
                    <textarea id="post-text" value={postText} onChange={(event) => setPostText(event.target.value)} rows={4} />
                    <div className="row">
                        <button className="btn" onClick={() => void share()}>Download PNG and copy text</button>
                    </div>
                    <p className="muted" role="status">{note}</p>
                </div>
            )}
        </div>
    )
}
