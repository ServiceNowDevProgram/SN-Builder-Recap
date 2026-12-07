import { env } from 'cloudflare:workers';
import { handleRequest, defaultDeps } from '../src/index.ts';
import { buildVector, taxonomy } from '../src/contract.ts';
import { sha256Hex } from '../src/auth.ts';
import type { Deps } from '../src/handlers.ts';

export const YEAR = 2026;
export const testEnv: Cloudflare.Env = env;

export function envWith(overrides: Partial<Record<keyof Cloudflare.Env, string>>): Cloudflare.Env {
  return { ...env, ...overrides } as Cloudflare.Env;
}

export async function resetDatabase(): Promise<void> {
  await env.DB.batch([env.DB.prepare('DELETE FROM submissions'), env.DB.prepare('DELETE FROM rate_limit')]);
}

interface CallOptions {
  body?: unknown;
  rawBody?: string;
  token?: string;
  env?: Cloudflare.Env;
  deps?: Partial<Deps>;
}

export interface CallResult {
  status: number;
  json: any;
  response: Response;
}

export async function call(method: string, path: string, options: CallOptions = {}): Promise<CallResult> {
  const headers = new Headers();
  if (options.token !== undefined) headers.set('authorization', `Bearer ${options.token}`);
  const init: RequestInit = { method, headers };
  if (options.rawBody !== undefined) init.body = options.rawBody;
  else if (options.body !== undefined) init.body = JSON.stringify(options.body);
  const response = await handleRequest(new Request(`https://worker.test${path}`, init), options.env ?? env, {
    ...defaultDeps,
    ...options.deps
  });
  const text = await response.text();
  return { status: response.status, json: text ? JSON.parse(text) : null, response };
}

type Proportions = Record<string, number>;

export function payload(overrides: Record<string, unknown> = {}): any {
  return {
    schemaVersion: 1,
    appVersion: '1.0.0',
    year: YEAR,
    build: { br_metal: 0.6, flow_fi: 0.4 },
    place: { global_citizen: 0.7, custom_builder: 0.3 },
    hours: [0.02, 0.01, 0.3, 0.35, 0.22, 0.1],
    weekdays: [0.21, 0.22, 0.2, 0.19, 0.14, 0.02, 0.02],
    summary: { topBuildGenre: 'br_metal', secondBuildGenre: 'flow_fi', topPlace: 'global_citizen', activityBucket: '100-499' },
    visibility: { showCodeInConstellations: true },
    ...overrides
  };
}

// A payload sharing nothing with payload(): cosine similarity 0.
export function oppositePayload(overrides: Record<string, unknown> = {}): any {
  return payload({
    build: { schema_drone: 1 },
    place: { other: 1 },
    hours: [1, 0, 0, 0, 0, 0],
    weekdays: [0, 0, 0, 0, 0, 0, 1],
    summary: { topBuildGenre: 'schema_drone', topPlace: 'other', activityBucket: '100-499' },
    ...overrides
  });
}

export async function submit(body: unknown, options: CallOptions = {}): Promise<{ twinCode: string; token: string; match: any }> {
  const result = await call('POST', '/v1/submissions', { ...options, body });
  if (result.status !== 201) throw new Error(`POST failed: ${result.status} ${JSON.stringify(result.json)}`);
  return result.json;
}

let rowCounter = 0;

export interface RowSpec {
  twinCode?: string;
  year?: number;
  genre?: string;
  share?: number;
  build?: Proportions;
  showCode?: number;
  closestCode?: string | null;
  closestSimilarity?: number | null;
  closestChanged?: number;
  twinsiesCode?: string | null;
  twinsiesLockedAt?: string | null;
  partnerLeft?: number;
  createdAt?: string;
  token?: string;
  vectorPayload?: any;
}

// Inserts a row directly, bypassing matching. Used to build large or precisely shaped pools.
export async function insertRow(spec: RowSpec = {}): Promise<{ twinCode: string; token: string }> {
  const [statement, twinCode, token] = await rowStatement(spec);
  await statement.run();
  return { twinCode, token };
}

export async function rowStatement(spec: RowSpec): Promise<[D1PreparedStatement, string, string]> {
  rowCounter += 1;
  const genre = spec.genre ?? 'br_metal';
  const share = spec.share ?? 0.6;
  const build = spec.build ?? { [genre]: share, flow_fi: 1 - share };
  const twinCode = spec.twinCode ?? fillerCode(rowCounter);
  const token = spec.token ?? `filler-token-${rowCounter}`;
  const vectorSource = spec.vectorPayload ?? payload({ build });
  const vector = JSON.stringify(buildVector(vectorSource, taxonomy));
  const createdAt = spec.createdAt ?? new Date(Date.UTC(2026, 0, 1) + rowCounter * 1000).toISOString();
  const statement = env.DB.prepare(
    `INSERT INTO submissions (twin_code, token_hash, schema_version, year, build_json, vector_json, top_build_genre, show_code,
       closest_code, closest_similarity, closest_changed, twinsies_code, twinsies_locked_at, twinsies_partner_left, created_at, updated_at)
     VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    twinCode,
    await sha256Hex(token),
    spec.year ?? YEAR,
    JSON.stringify(build),
    vector,
    genre,
    spec.showCode ?? 1,
    spec.closestCode ?? null,
    spec.closestSimilarity ?? null,
    spec.closestChanged ?? 0,
    spec.twinsiesCode ?? null,
    spec.twinsiesLockedAt ?? null,
    spec.partnerLeft ?? 0,
    createdAt,
    createdAt
  );
  return [statement, twinCode, token];
}

// Valid, unique twin codes for filler rows: FILLER words only contain letters, digits come last.
export function fillerCode(index: number): string {
  return `FILLER-ROW-${String(index).padStart(4, '0')}`;
}

export async function insertFillers(count: number, spec: RowSpec = {}, startAt = 0): Promise<string[]> {
  const codes: string[] = [];
  const statements: D1PreparedStatement[] = [];
  for (let index = 0; index < count; index += 1) {
    const twinCode = fillerCode(startAt + index);
    const [statement] = await rowStatement({ ...spec, twinCode });
    statements.push(statement);
    codes.push(twinCode);
  }
  for (let start = 0; start < statements.length; start += 200) {
    await env.DB.batch(statements.slice(start, start + 200));
  }
  return codes;
}

export async function readRow(twinCode: string): Promise<any> {
  return env.DB.prepare('SELECT * FROM submissions WHERE twin_code = ?').bind(twinCode).first();
}

export function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
