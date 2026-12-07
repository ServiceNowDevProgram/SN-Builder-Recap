import { BODY_LIMIT_BYTES } from './config.ts';

export type ErrorCode = 'invalid_payload' | 'unsupported_schema' | 'unauthorized' | 'not_found' | 'rate_limited' | 'server_error';

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  invalid_payload: 400,
  unsupported_schema: 400,
  unauthorized: 401,
  not_found: 404,
  rate_limited: 429,
  server_error: 500
};

export class HttpError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

export function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

export function errorResponse(error: HttpError): Response {
  return jsonResponse({ error: error.code, message: error.message }, STATUS_BY_CODE[error.code]);
}

// Reads the body as a stream and stops at the size limit, so no header (Content-Length) is consulted.
export async function readJsonBody(request: Request): Promise<unknown> {
  if (!request.body) throw new HttpError('invalid_payload', 'A JSON body is required.');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > BODY_LIMIT_BYTES) {
      await reader.cancel();
      throw new HttpError('invalid_payload', 'The request body is too large.');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(merged));
  } catch {
    throw new HttpError('invalid_payload', 'The body is not valid JSON.');
  }
}
