import React, { useEffect, useRef, useState } from 'react'
import { cardAvailable, cardTitle } from './cards/render'
import type { CardInput } from './cards/render'
import { downloadCard, loadCardFonts, paintCard } from './cards/export'
import { postVariants } from './cards/post-text'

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

export function CardCanvas({ input, format }: { input: CardInput; format: 'story' | 'square' }) {
    const ref = useRef<HTMLCanvasElement>(null)
    useEffect(() => {
        let cancelled = false
        loadCardFonts()
            .catch(() => undefined)
            .then(() => {
                if (!cancelled && ref.current) paintCard(ref.current, input, format)
            })
        return () => {
            cancelled = true
        }
    }, [input, format])
    return <canvas ref={ref} role="img" aria-label={`${cardTitle(input.type)} card for ${input.year}`} />
}

// The share button does two things: download the PNG, and copy editable post text.
export function ShareCard({ input }: { input: CardInput }) {
    const [format, setFormat] = useState<'story' | 'square'>('story')
    const variants = postVariants(input)
    const [variantIndex, setVariantIndex] = useState(0)
    const [postText, setPostText] = useState(variants[0])
    const [note, setNote] = useState('')
    useEffect(() => {
        setPostText(postVariants(input)[0])
        setVariantIndex(0)
    }, [input.type])
    if (!cardAvailable(input.type, input)) return null
    async function copy() {
        try {
            await navigator.clipboard.writeText(postText)
            setNote('Post text copied.')
        } catch (error) {
            setNote('Copy failed. Select the text and copy it by hand.')
        }
    }
    async function download() {
        try {
            await downloadCard(input, format)
            setNote('PNG downloaded.')
        } catch (error) {
            setNote('Could not render the PNG in this browser.')
        }
    }
    return (
        <div className="story">
            <CardCanvas input={input} format={format} />
            <div className="row" role="group" aria-label="Card format">
                <button className={`tab`} aria-current={format === 'story' ? 'page' : undefined} onClick={() => setFormat('story')}>Story 9:16</button>
                <button className={`tab`} aria-current={format === 'square' ? 'page' : undefined} onClick={() => setFormat('square')}>Square 1:1</button>
            </div>
            <label className="muted" htmlFor="post-text">Post text (edit before posting)</label>
            <textarea id="post-text" value={postText} onChange={(event) => setPostText(event.target.value)} rows={4} style={{ width: '100%', background: 'var(--ink)', color: 'var(--text)', border: '1px solid var(--line)', padding: 10, fontFamily: 'inherit' }} />
            <div className="row" style={{ marginTop: 10 }}>
                {variants.length > 1 && (
                    <button className="btn ghost" onClick={() => {
                        const next = (variantIndex + 1) % variants.length
                        setVariantIndex(next)
                        setPostText(variants[next])
                    }}>Another variant</button>
                )}
                <button className="btn" onClick={() => { void download(); void copy() }}>Share: PNG + copy text</button>
            </div>
            <p className="muted" role="status">{note}</p>
        </div>
    )
}
