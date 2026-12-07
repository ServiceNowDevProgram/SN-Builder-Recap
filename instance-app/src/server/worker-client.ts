import { RESTMessageV2 } from '@servicenow/glide/sn_ws'
import { readInt, readString } from './lib/props.ts'

export interface WorkerResult {
    ok: boolean
    status: number
    body: any
    error: string
    message: string
}

// The only outbound call in the app. Sets exactly Content-Type, Accept and, when needed, Authorization.
// The platform adds its own User-Agent and an integration-source header (documented in "How it works");
// the Worker never reads or stores them.
function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: string, token?: string): WorkerResult {
    const endpoint = readString('endpoint_url').replace(/\/+$/, '')
    if (!endpoint) return { ok: false, status: 0, body: null, error: 'no_endpoint', message: 'The matching service URL is not configured (property x_snc_bldrecap.endpoint_url).' }
    try {
        const message = new RESTMessageV2()
        message.setEndpoint(endpoint + path)
        message.setHttpMethod(method)
        message.setHttpTimeout(readInt('request_timeout_ms'))
        message.setRequestHeader('Accept', 'application/json')
        if (body !== undefined) {
            message.setRequestHeader('Content-Type', 'application/json')
            message.setRequestBody(body)
        }
        if (token) message.setRequestHeader('Authorization', `Bearer ${token}`)
        const response = message.execute()
        const status = response.getStatusCode()
        const text = response.getBody() || ''
        let parsed: any = null
        if (text) {
            try {
                parsed = JSON.parse(text)
            } catch (parseError) {
                parsed = null
            }
        }
        const ok = status >= 200 && status < 300
        const transportError = status === 0 ? String(response.getErrorMessage() || '').slice(0, 200) : ''
        return { ok, status, body: parsed, error: ok ? '' : (parsed && parsed.error) || 'http_error', message: ok ? '' : (parsed && parsed.message) || (transportError ? `Could not reach the matching service: ${transportError}` : `The matching service answered HTTP ${status}.`) }
    } catch (requestError) {
        return { ok: false, status: 0, body: null, error: 'network_error', message: `Could not reach the matching service: ${String(requestError).slice(0, 200)}` }
    }
}

export const worker = {
    health: () => call('GET', '/v1/health'),
    create: (payloadJson: string) => call('POST', '/v1/submissions', payloadJson),
    update: (twinCode: string, token: string, payloadJson: string) => call('PUT', `/v1/submissions/${encodeURIComponent(twinCode)}`, payloadJson, token),
    patchVisibility: (twinCode: string, token: string, show: boolean) => call('PATCH', `/v1/submissions/${encodeURIComponent(twinCode)}/visibility`, JSON.stringify({ showCodeInConstellations: show }), token),
    match: (twinCode: string, token: string) => call('GET', `/v1/submissions/${encodeURIComponent(twinCode)}/match`, undefined, token),
    constellation: (twinCode: string, token: string) => call('GET', `/v1/submissions/${encodeURIComponent(twinCode)}/constellation`, undefined, token),
    remove: (twinCode: string, token: string) => call('DELETE', `/v1/submissions/${encodeURIComponent(twinCode)}`, undefined, token)
}
