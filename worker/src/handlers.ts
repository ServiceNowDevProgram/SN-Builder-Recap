import { authenticate, sha256Hex } from './auth.ts';
import { TWIN_CODE_MAX_ATTEMPTS, readConfig, type Config } from './config.ts';
import { buildVector, supportedSchemaVersions, taxonomy, type SubmittedPayload } from './contract.ts';
import { buildConstellation } from './constellation.ts';
import { HttpError, emptyResponse, jsonResponse, readJsonBody } from './http.ts';
import { applyEntry, recomputeAfterRemoval, type LockRule, type PoolRow } from './matching.ts';
import { buildMatch, lazyLock, lockTimestamp } from './matchView.ts';
import { generateToken, type Rng } from './random.ts';
import { isUniqueViolation, loadPool, matchUpdateStatement, runInBatches } from './store.ts';
import { generateTwinCode } from './twincode.ts';
import { validateSubmission, validateVisibility } from './validation.ts';

export interface Deps {
  rng: Rng;
  now: () => Date;
}

interface Context {
  request: Request;
  env: Cloudflare.Env;
  config: Config;
  deps: Deps;
}

function lockRule(config: Config): LockRule {
  return { minSimilarityPercent: config.twinsiesMinSimilarityPercent, minPoolSize: config.twinsiesMinPoolSize };
}

function entryBindings(payload: SubmittedPayload): { buildJson: string; vectorJson: string; showCode: number } {
  return {
    buildJson: JSON.stringify(payload.build),
    vectorJson: JSON.stringify(buildVector(payload, taxonomy)),
    showCode: payload.visibility.showCodeInConstellations ? 1 : 0
  };
}

export function health(): Response {
  return jsonResponse({ ok: true, schemaVersions: supportedSchemaVersions });
}

export async function createSubmission(context: Context): Promise<Response> {
  const { request, env, config, deps } = context;
  const payload = validateSubmission(await readJsonBody(request));
  const { buildJson, vectorJson, showCode } = entryBindings(payload);
  const token = generateToken();
  const tokenHash = await sha256Hex(token);
  const rule = lockRule(config);

  for (let attempt = 0; attempt < TWIN_CODE_MAX_ATTEMPTS; attempt += 1) {
    const twinCode = generateTwinCode(payload.summary.topBuildGenre, deps.rng);
    const taken = await env.DB.prepare('SELECT 1 AS taken FROM submissions WHERE twin_code = ?').bind(twinCode).first();
    if (taken) continue;

    const now = deps.now();
    const createdAt = now.toISOString();
    const pool = await loadPool(env.DB, payload.year);
    const entry: PoolRow = {
      twinCode,
      vector: JSON.parse(vectorJson) as number[],
      createdAt,
      closestCode: null,
      closestSimilarity: null,
      closestChanged: 0,
      twinsiesCode: null,
      twinsiesLockedAt: null
    };
    pool.set(twinCode, entry);
    const result = applyEntry(pool, entry, rule, lockTimestamp(now));

    const statements = [
      env.DB.prepare(
        `INSERT INTO submissions (twin_code, token_hash, schema_version, year, build_json, vector_json, top_build_genre, show_code,
          closest_code, closest_similarity, closest_changed, twinsies_code, twinsies_locked_at, twinsies_partner_left, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, ?, ?)`
      ).bind(
        twinCode,
        tokenHash,
        payload.schemaVersion,
        payload.year,
        buildJson,
        vectorJson,
        payload.summary.topBuildGenre,
        showCode,
        entry.closestCode,
        entry.closestSimilarity,
        entry.twinsiesCode,
        entry.twinsiesLockedAt,
        createdAt,
        createdAt
      ),
      ...[...result.touched].map((row) => matchUpdateStatement(env.DB, row))
    ];
    try {
      await runInBatches(env.DB, statements);
    } catch (error) {
      if (isUniqueViolation(error)) continue; // lost a race for this code, draw another
      throw error;
    }
    const match = await buildMatch(env.DB, config, twinCode, result.entryClosestChanged);
    return jsonResponse({ twinCode, token, match }, 201);
  }
  throw new HttpError('server_error', 'Could not allocate a twin code. Please retry.');
}

export async function updateSubmission(context: Context, twinCode: string): Promise<Response> {
  const { request, env, config, deps } = context;
  const caller = await authenticate(request, env.DB, twinCode, deps.now(), config.authRequestsPerHour);
  const payload = validateSubmission(await readJsonBody(request));
  if (payload.year !== caller.year) {
    throw new HttpError('invalid_payload', 'The year of a submission cannot change.');
  }
  const { buildJson, vectorJson, showCode } = entryBindings(payload);
  const now = deps.now();
  const pool = await loadPool(env.DB, caller.year);
  const entry = pool.get(twinCode);
  if (!entry) throw new HttpError('not_found', 'No such submission.');
  entry.vector = JSON.parse(vectorJson) as number[];
  const result = applyEntry(pool, entry, lockRule(config), lockTimestamp(now));

  await runInBatches(env.DB, [
    env.DB.prepare(
      `UPDATE submissions SET schema_version = ?, build_json = ?, vector_json = ?, top_build_genre = ?, show_code = ?,
        closest_code = ?, closest_similarity = ?, twinsies_code = ?, twinsies_locked_at = ?, updated_at = ? WHERE twin_code = ?`
    ).bind(
      payload.schemaVersion,
      buildJson,
      vectorJson,
      payload.summary.topBuildGenre,
      showCode,
      entry.closestCode,
      entry.closestSimilarity,
      entry.twinsiesCode,
      entry.twinsiesLockedAt,
      now.toISOString(),
      twinCode
    ),
    ...[...result.touched].map((row) => matchUpdateStatement(env.DB, row))
  ]);
  return jsonResponse({ match: await buildMatch(env.DB, config, twinCode, result.entryClosestChanged) });
}

export async function updateVisibility(context: Context, twinCode: string): Promise<Response> {
  const { request, env, config, deps } = context;
  await authenticate(request, env.DB, twinCode, deps.now(), config.authRequestsPerHour);
  const showCode = validateVisibility(await readJsonBody(request));
  await env.DB.prepare('UPDATE submissions SET show_code = ? WHERE twin_code = ?')
    .bind(showCode ? 1 : 0, twinCode)
    .run();
  return emptyResponse(204);
}

export async function getMatch(context: Context, twinCode: string): Promise<Response> {
  const { request, env, config, deps } = context;
  const caller = await authenticate(request, env.DB, twinCode, deps.now(), config.authRequestsPerHour);
  await lazyLock(env.DB, config, caller, deps.now());
  return jsonResponse({ match: await buildMatch(env.DB, config, twinCode, false) });
}

export async function getConstellation(context: Context, twinCode: string): Promise<Response> {
  const { request, env, config, deps } = context;
  const caller = await authenticate(request, env.DB, twinCode, deps.now(), config.authRequestsPerHour);
  return jsonResponse({ constellation: await buildConstellation(env.DB, config, caller) });
}

export async function deleteSubmission(context: Context, twinCode: string): Promise<Response> {
  const { request, env, config, deps } = context;
  const caller = await authenticate(request, env.DB, twinCode, deps.now(), config.authRequestsPerHour);
  const pool = await loadPool(env.DB, caller.year);
  pool.delete(twinCode);
  const affected = [...pool.values()].filter((row) => row.closestCode === twinCode);
  const touched = recomputeAfterRemoval(pool, affected, lockRule(config), lockTimestamp(deps.now()));

  await runInBatches(env.DB, [
    env.DB.prepare('UPDATE submissions SET twinsies_partner_left = 1 WHERE twinsies_code = ?').bind(twinCode),
    ...[...touched].map((row) => matchUpdateStatement(env.DB, row)),
    env.DB.prepare('DELETE FROM submissions WHERE twin_code = ?').bind(twinCode),
    env.DB.prepare('DELETE FROM rate_limit WHERE twin_code = ?').bind(twinCode)
  ]);
  return emptyResponse(204);
}

export function contextFor(request: Request, env: Cloudflare.Env, deps: Deps): Context {
  return { request, env, config: readConfig(env), deps };
}
