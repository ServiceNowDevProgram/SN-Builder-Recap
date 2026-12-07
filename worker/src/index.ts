// Builder Recap Worker. Reads only the request body and the Authorization header.
// Never logs, never persists IPs, headers or user agents, sends no CORS headers.
import { HttpError, errorResponse, jsonResponse } from './http.ts';
import {
  contextFor,
  createSubmission,
  deleteSubmission,
  getConstellation,
  getMatch,
  health,
  updateSubmission,
  updateVisibility,
  type Deps
} from './handlers.ts';
import { cryptoRng } from './random.ts';

const SUBMISSIONS_PATH = /^\/v1\/submissions\/([^/]+)(?:\/(match|constellation|visibility))?$/;

export const defaultDeps: Deps = { rng: cryptoRng, now: () => new Date() };

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

async function route(request: Request, env: Cloudflare.Env, deps: Deps): Promise<Response> {
  const { pathname } = new URL(request.url);
  const method = request.method;
  const context = contextFor(request, env, deps);

  if (pathname === '/v1/health' && method === 'GET') return health();
  if (pathname === '/v1/submissions' && method === 'POST') return createSubmission(context);

  const match = SUBMISSIONS_PATH.exec(pathname);
  if (match) {
    const twinCode = safeDecode(match[1]!);
    const sub = match[2];
    if (!sub && method === 'PUT') return updateSubmission(context, twinCode);
    if (!sub && method === 'DELETE') return deleteSubmission(context, twinCode);
    if (sub === 'visibility' && method === 'PATCH') return updateVisibility(context, twinCode);
    if (sub === 'match' && method === 'GET') return getMatch(context, twinCode);
    if (sub === 'constellation' && method === 'GET') return getConstellation(context, twinCode);
  }
  throw new HttpError('not_found', 'No such route.');
}

export async function handleRequest(request: Request, env: Cloudflare.Env, deps: Deps = defaultDeps): Promise<Response> {
  try {
    return await route(request, env, deps);
  } catch (error) {
    if (error instanceof HttpError) return errorResponse(error);
    return jsonResponse({ error: 'server_error', message: 'Something went wrong on our side.' }, 500);
  }
}

export default {
  fetch(request: Request, env: Cloudflare.Env): Promise<Response> {
    return handleRequest(request, env);
  }
} satisfies ExportedHandler<Cloudflare.Env>;
