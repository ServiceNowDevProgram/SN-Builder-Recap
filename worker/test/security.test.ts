import { beforeEach, describe, expect, it } from 'vitest';
import { testEnv, call, envWith, payload, readRow, resetDatabase, submit } from './helpers.ts';

beforeEach(resetDatabase);

describe('authentication', () => {
  it('unknown twin code returns 404, malformed code returns 404', async () => {
    expect((await call('GET', '/v1/submissions/METAL-OTTER-0001/match', { token: 'x' })).status).toBe(404);
    expect((await call('GET', '/v1/submissions/not-a-code/match', { token: 'x' })).status).toBe(404);
    expect((await call('DELETE', '/v1/submissions/METAL-OTTER-0001')).status).toBe(404);
  });

  it('wrong or missing token returns 401 on every authenticated endpoint', async () => {
    const owner = await submit(payload());
    const base = `/v1/submissions/${owner.twinCode}`;
    const attempts: [string, string, unknown][] = [
      ['PUT', base, payload()],
      ['PATCH', `${base}/visibility`, { showCodeInConstellations: false }],
      ['GET', `${base}/match`, undefined],
      ['GET', `${base}/constellation`, undefined],
      ['DELETE', base, undefined]
    ];
    for (const [method, path, body] of attempts) {
      expect((await call(method, path, { token: 'wrong', body })).status).toBe(401);
      const missing = await call(method, path, { body });
      expect(missing.status).toBe(401);
      expect(missing.json.error).toBe('unauthorized');
    }
    expect(await readRow(owner.twinCode)).not.toBeNull();
  });

  it('issues a base64url token of 32 bytes and stores only its SHA-256', async () => {
    const owner = await submit(payload());
    expect(owner.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const row = await readRow(owner.twinCode);
    expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.token_hash).not.toContain(owner.token);
  });
});

describe('rate limiting', () => {
  const tight = envWith({ AUTH_REQUESTS_PER_HOUR: '3' });

  it('returns 429 after the limit, and wrong tokens consume no budget beyond their own request', async () => {
    const owner = await submit(payload());
    const path = `/v1/submissions/${owner.twinCode}/match`;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await call('GET', path, { token: 'wrong', env: tight })).status).toBe(401);
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect((await call('GET', path, { token: owner.token, env: tight })).status).toBe(200);
    }
    const limited = await call('GET', path, { token: owner.token, env: tight });
    expect(limited.status).toBe(429);
    expect(limited.json.error).toBe('rate_limited');
    // a wrong token during the lockout is still a plain 401
    expect((await call('GET', path, { token: 'wrong', env: tight })).status).toBe(401);
  });

  it('budgets are per twin code', async () => {
    const first = await submit(payload());
    const second = await submit(payload());
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await call('GET', `/v1/submissions/${first.twinCode}/match`, { token: first.token, env: tight });
    }
    expect((await call('GET', `/v1/submissions/${second.twinCode}/match`, { token: second.token, env: tight })).status).toBe(200);
  });

  it('resets in the next hour window and deletes old windows', async () => {
    const owner = await submit(payload());
    const path = `/v1/submissions/${owner.twinCode}/match`;
    const at = (iso: string) => ({ now: () => new Date(iso) });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await call('GET', path, { token: owner.token, env: tight, deps: at('2026-12-07T10:05:00Z') });
    }
    expect((await call('GET', path, { token: owner.token, env: tight, deps: at('2026-12-07T10:50:00Z') })).status).toBe(429);
    expect((await call('GET', path, { token: owner.token, env: tight, deps: at('2026-12-07T11:00:00Z') })).status).toBe(200);
    const windows = await testEnv.DB.prepare('SELECT window_start FROM rate_limit').all<{ window_start: string }>();
    expect(windows.results.map((row) => row.window_start)).toEqual(['2026-12-07T11']);
  });

  it('the default limit is 30 per hour', async () => {
    const owner = await submit(payload());
    const path = `/v1/submissions/${owner.twinCode}/match`;
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 31; attempt += 1) {
      statuses.push((await call('GET', path, { token: owner.token })).status);
    }
    expect(statuses.slice(0, 30).every((status) => status === 200)).toBe(true);
    expect(statuses[30]).toBe(429);
  });
});

describe('visibility PATCH', () => {
  it('flips show_code and answers 204', async () => {
    const owner = await submit(payload());
    const path = `/v1/submissions/${owner.twinCode}/visibility`;
    const off = await call('PATCH', path, { token: owner.token, body: { showCodeInConstellations: false } });
    expect(off.status).toBe(204);
    expect((await readRow(owner.twinCode)).show_code).toBe(0);
    await call('PATCH', path, { token: owner.token, body: { showCodeInConstellations: true } });
    expect((await readRow(owner.twinCode)).show_code).toBe(1);
  });

  it('rejects unknown fields, wrong types and an empty object', async () => {
    const owner = await submit(payload());
    const path = `/v1/submissions/${owner.twinCode}/visibility`;
    for (const body of [{ showCodeInConstellations: true, extra: 1 }, { showCodeInConstellations: 'yes' }, {}]) {
      const result = await call('PATCH', path, { token: owner.token, body });
      expect(result.status).toBe(400);
      expect(result.json.error).toBe('invalid_payload');
    }
  });

  it('does not re-run matching', async () => {
    const first = await submit(payload());
    await submit(payload());
    const before = await readRow(first.twinCode);
    await call('PATCH', `/v1/submissions/${first.twinCode}/visibility`, { token: first.token, body: { showCodeInConstellations: false } });
    const after = await readRow(first.twinCode);
    expect({ ...after, show_code: 1 }).toEqual(before);
  });
});

describe('storage', () => {
  it('stores nothing beyond the documented columns and never the raw payload', async () => {
    const marker = '97.86.75';
    const owner = await submit(payload({ appVersion: marker }));
    await call('PUT', `/v1/submissions/${owner.twinCode}`, { token: owner.token, body: payload({ appVersion: marker }) });

    const tables = await testEnv.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'd1_migrations'").all<{ name: string }>();
    expect(tables.results.map((table) => table.name).sort()).toEqual(['rate_limit', 'submissions']);

    const submissionColumns = await testEnv.DB.prepare("SELECT name FROM pragma_table_info('submissions')").all<{ name: string }>();
    expect(submissionColumns.results.map((column) => column.name)).toEqual([
      'twin_code', 'token_hash', 'schema_version', 'year', 'build_json', 'vector_json', 'top_build_genre', 'show_code',
      'closest_code', 'closest_similarity', 'closest_changed', 'twinsies_code', 'twinsies_locked_at',
      'twinsies_partner_left', 'created_at', 'updated_at'
    ]);
    const limitColumns = await testEnv.DB.prepare("SELECT name FROM pragma_table_info('rate_limit')").all<{ name: string }>();
    expect(limitColumns.results.map((column) => column.name)).toEqual(['twin_code', 'window_start', 'count']);

    const dump = JSON.stringify([
      (await testEnv.DB.prepare('SELECT * FROM submissions').all()).results,
      (await testEnv.DB.prepare('SELECT * FROM rate_limit').all()).results
    ]);
    for (const forbidden of [marker, 'appVersion', 'activityBucket', 'secondBuildGenre', 'topPlace', 'weekdays', 'global_citizen', 'user-agent']) {
      expect(dump).not.toContain(forbidden);
    }
    const row = await readRow(owner.twinCode);
    expect(JSON.parse(row.build_json)).toEqual(payload().build);
    expect(JSON.parse(row.vector_json)).toHaveLength(39);
  });
});
