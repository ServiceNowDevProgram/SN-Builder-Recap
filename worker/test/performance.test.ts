import { beforeAll, describe, expect, it } from 'vitest';
import { applyEntry, type PoolRow } from '../src/matching.ts';
import { buildVector, taxonomy } from '../src/contract.ts';
import { makeArchetypes, mulberry32, syntheticPayload } from '../scripts/synthetic.ts';
import { sha256Hex } from '../src/auth.ts';
import { testEnv, call, envWith, fillerCode, resetDatabase, submit, YEAR } from './helpers.ts';

const ROWS = 5000;
const INSERT_BATCH = 100;
const MAX_POST_MS = 5000;
const MAX_CONSTELLATION_MS = 5000;
const MAX_MATCH_MS = 5000;

describe(`performance at ${ROWS} rows`, () => {
  beforeAll(resetDatabase);

  it('measures POST, GET match (with crowd) and GET constellation', async () => {
    const rng = mulberry32(2026);
    const archetypes = makeArchetypes(rng);
    const pool = new Map<string, PoolRow>();
    const insertSql: D1PreparedStatement[] = [];
    const rule = { minSimilarityPercent: 75, minPoolSize: 50 };
    const tokenHash = await sha256Hex('perf');
    const payloads = new Map<string, ReturnType<typeof syntheticPayload>>();

    for (let index = 0; index < ROWS; index += 1) {
      const synthetic = syntheticPayload(rng, YEAR, archetypes);
      const twinCode = fillerCode(index);
      const row: PoolRow = {
        twinCode, vector: buildVector(synthetic, taxonomy), createdAt: new Date(Date.UTC(2026, 0, 1) + index * 1000).toISOString(),
        closestCode: null, closestSimilarity: null, closestChanged: 0, twinsiesCode: null, twinsiesLockedAt: null
      };
      pool.set(twinCode, row);
      applyEntry(pool, row, rule, '2026-12-01T00:00:00Z');
      payloads.set(twinCode, synthetic);
    }
    for (const row of pool.values()) {
      const synthetic = payloads.get(row.twinCode)!;
      insertSql.push(
        testEnv.DB.prepare(
          `INSERT INTO submissions (twin_code, token_hash, schema_version, year, build_json, vector_json, top_build_genre, show_code,
            closest_code, closest_similarity, closest_changed, twinsies_code, twinsies_locked_at, twinsies_partner_left, created_at, updated_at)
           VALUES (?, ?, 1, ?, ?, ?, ?, 1, ?, ?, 0, ?, ?, 0, ?, ?)`
        ).bind(row.twinCode, tokenHash, YEAR, JSON.stringify(synthetic.build), JSON.stringify(row.vector), synthetic.summary.topBuildGenre,
          row.closestCode, row.closestSimilarity, row.twinsiesCode, row.twinsiesLockedAt, row.createdAt, row.createdAt)
      );
    }
    for (let start = 0; start < insertSql.length; start += INSERT_BATCH) await testEnv.DB.batch(insertSql.slice(start, start + INSERT_BATCH));
    const locked = [...pool.values()].filter((row) => row.twinsiesCode).length;

    const postTimes: number[] = [];
    let last: Awaited<ReturnType<typeof submit>> | undefined;
    for (let run = 0; run < 5; run += 1) {
      const started = performance.now();
      last = await submit(syntheticPayload(rng, YEAR, archetypes));
      postTimes.push(performance.now() - started);
    }
    const started = performance.now();
    const matchResult = await call('GET', `/v1/submissions/${last!.twinCode}/match`, { token: last!.token });
    const matchMs = performance.now() - started;

    const wide = envWith({ CONSTELLATION_MAX_NODES: '50', CONSTELLATION_NEAR_LINKS: '2', CONSTELLATION_NEAR_DEPTH: '2' });
    const constellationTimes: number[] = [];
    let size = 0;
    for (let run = 0; run < 5; run += 1) {
      const constellationStarted = performance.now();
      const result = await call('GET', `/v1/submissions/${last!.twinCode}/constellation`, { token: last!.token, env: wide });
      constellationTimes.push(performance.now() - constellationStarted);
      size = result.json.constellation.size;
    }
    const fmt = (values: number[]) => `${(values.reduce((a, b) => a + b, 0) / values.length).toFixed(0)} ms avg, ${Math.max(...values).toFixed(0)} ms max`;
    console.log(
      `PERF rows=${ROWS} lockedRows=${locked}\n` +
        `PERF POST /v1/submissions (matching, 5 runs): ${fmt(postTimes)}\n` +
        `PERF GET match (incl crowd, poolSize=${matchResult.json.match.poolSize}, crowd=${JSON.stringify(matchResult.json.match.crowd)}): ${matchMs.toFixed(0)} ms\n` +
        `PERF GET constellation (5 runs, size ${size}): ${fmt(constellationTimes)}`
    );
    expect(Math.max(...postTimes)).toBeLessThan(MAX_POST_MS);
    expect(matchMs).toBeLessThan(MAX_MATCH_MS);
    expect(Math.max(...constellationTimes)).toBeLessThan(MAX_CONSTELLATION_MS);
    expect(matchResult.json.match.poolSize).toBe(ROWS + 5);
  });
});
