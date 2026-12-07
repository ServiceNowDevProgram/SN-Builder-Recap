import type { AppState, Constellation, PreflightCheck, RecapRun, TokenInfo } from '../types'

const BASE = '/api/x_snc_bldrecap/recap'

export class ApiError extends Error {
    status: number
    code: string
    constructor(status: number, code: string, message: string) {
        super(message)
        this.status = status
        this.code = code
    }
}

async function request<T>(method: string, path: string, body?: object): Promise<T> {
    const headers: { [name: string]: string } = { Accept: 'application/json', 'Content-Type': 'application/json' }
    const token = (window as unknown as { g_ck?: string }).g_ck
    if (token) headers['X-UserToken'] = token
    let response: Response
    try {
        response = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' })
    } catch (networkError) {
        throw new ApiError(0, 'network_error', 'Could not reach this instance. Check your connection and try again.')
    }
    const text = await response.text()
    let parsed: any = null
    try {
        parsed = text ? JSON.parse(text) : null
    } catch (parseError) {
        parsed = null
    }
    const payload = parsed && parsed.result !== undefined ? parsed.result : parsed
    if (!response.ok) {
        const message = (payload && payload.message) || (parsed && parsed.error && parsed.error.message) || `The request failed with HTTP ${response.status}.`
        const code = (payload && typeof payload.error === 'string' && payload.error) || 'http_error'
        throw new ApiError(response.status, code, message)
    }
    return payload as T
}

export const api = {
    state: () => request<AppState>('GET', '/state'),
    preflight: () => request<{ checks: PreflightCheck[] }>('GET', '/preflight'),
    start: () => request<AppState>('POST', '/start', {}),
    cancel: () => request<AppState>('POST', '/cancel', {}),
    resume: () => request<AppState>('POST', '/resume', {}),
    share: () => request<AppState>('POST', '/share', {}),
    match: () => request<AppState>('POST', '/match', {}),
    constellation: () => request<{ constellation: Constellation }>('GET', '/constellation'),
    visibility: (show: boolean) => request<AppState>('POST', '/visibility', { show }),
    deleteShared: () => request<AppState>('DELETE', '/shared'),
    deleteLocal: () => request<AppState>('DELETE', '/local'),
    token: () => request<TokenInfo>('GET', '/token'),
    twinsiesSeen: () => request<AppState>('POST', '/twinsies-seen', {})
}

export type { RecapRun }
