import { beforeEach, describe, expect, it } from 'vitest';
import { call, payload, resetDatabase, testEnv } from './helpers.ts';

beforeEach(resetDatabase);

describe('health and routing', () => {
  it('GET /v1/health reports supported schema versions', async () => {
    const result = await call('GET', '/v1/health');
    expect(result.status).toBe(200);
    expect(result.json).toEqual({ ok: true, schemaVersions: [1] });
  });

  it('unknown route returns 404 not_found with the error body shape', async () => {
    const result = await call('GET', '/v1/nope');
    expect(result.status).toBe(404);
    expect(result.json).toEqual({ error: 'not_found', message: expect.any(String) });
  });

  it('sends no CORS headers', async () => {
    const result = await call('GET', '/v1/health');
    const names = [...result.response.headers.keys()];
    expect(names.filter((name) => name.startsWith('access-control'))).toEqual([]);
  });
});

describe('payload validation', () => {
  async function post(body: unknown) {
    return call('POST', '/v1/submissions', { body });
  }

  it('accepts a valid payload', async () => {
    expect((await post(payload())).status).toBe(201);
  });

  it('rejects unknown top-level fields without echoing them', async () => {
    const result = await post(payload({ secretInstanceName: 'my-company-dev' }));
    expect(result.status).toBe(400);
    expect(result.json.error).toBe('invalid_payload');
    expect(JSON.stringify(result.json)).not.toContain('secretInstanceName');
    expect(JSON.stringify(result.json)).not.toContain('my-company-dev');
  });

  it('rejects unknown nested fields', async () => {
    const result = await post(payload({ visibility: { showCodeInConstellations: true, userName: 'x' } }));
    expect(result.status).toBe(400);
    expect(JSON.stringify(result.json)).not.toContain('userName');
  });

  it('rejects a bad proportion sum', async () => {
    const result = await post(payload({ build: { br_metal: 0.5, flow_fi: 0.3 } }));
    expect(result.status).toBe(400);
    expect(result.json.error).toBe('invalid_payload');
  });

  it('rejects a genre id outside the taxonomy', async () => {
    const result = await post(payload({ build: { not_a_genre: 0.6, flow_fi: 0.4 } }));
    expect(result.status).toBe(400);
    expect(JSON.stringify(result.json)).not.toContain('not_a_genre');
  });

  it('rejects an extra free string (appVersion must be semver)', async () => {
    const result = await post(payload({ appVersion: 'acme-corp-prod' }));
    expect(result.status).toBe(400);
    expect(JSON.stringify(result.json)).not.toContain('acme-corp-prod');
  });

  it('rejects a topBuildGenre that is not the largest share', async () => {
    const result = await post(payload({ summary: { topBuildGenre: 'flow_fi', topPlace: 'global_citizen', activityBucket: '100-499' } }));
    expect(result.status).toBe(400);
  });

  it.each(['10-99', '20-99'])('accepts the %s activity bucket, the old and the new lowest one', async (activityBucket) => {
    const result = await post(payload({ summary: { topBuildGenre: 'br_metal', secondBuildGenre: 'flow_fi', topPlace: 'global_citizen', activityBucket } }));
    expect(result.status).toBe(201);
  });

  it('rejects an unsupported schemaVersion with unsupported_schema', async () => {
    const result = await post(payload({ schemaVersion: 99 }));
    expect(result.status).toBe(400);
    expect(result.json.error).toBe('unsupported_schema');
  });

  it('rejects a missing schemaVersion as invalid_payload', async () => {
    const body = payload();
    delete body.schemaVersion;
    expect((await post(body)).json.error).toBe('invalid_payload');
  });

  it('rejects non-JSON, non-object and oversized bodies', async () => {
    const notJson = await call('POST', '/v1/submissions', { rawBody: '{nope' });
    expect(notJson.json.error).toBe('invalid_payload');
    const array = await call('POST', '/v1/submissions', { rawBody: '[]' });
    expect(array.json.error).toBe('invalid_payload');
    const huge = await call('POST', '/v1/submissions', { rawBody: JSON.stringify({ filler: 'x'.repeat(20000) }) });
    expect(huge.status).toBe(400);
    expect(huge.json.error).toBe('invalid_payload');
  });

  it('does not require a Content-Type header', async () => {
    const response = await (await import('../src/index.ts')).handleRequest(
      new Request('https://worker.test/v1/submissions', { method: 'POST', body: JSON.stringify(payload()) }),
      testEnv
    );
    expect(response.status).toBe(201);
  });
});
