import { beforeEach, describe, expect, it } from 'vitest';
import { buildVector, cosine, similarityPercent, taxonomy } from '../src/contract.ts';
import { call, envWith, insertFillers, oppositePayload, payload, readRow, resetDatabase, submit, YEAR } from './helpers.ts';

beforeEach(resetDatabase);

const SMALL_POOL = envWith({ TWINSIES_MIN_POOL_SIZE: '2' });
const near = (build = { br_metal: 0.58, flow_fi: 0.42 }) => payload({ build });

async function match(twinCode: string, token: string, env?: Cloudflare.Env) {
  const result = await call('GET', `/v1/submissions/${twinCode}/match`, { token, env });
  expect(result.status).toBe(200);
  return result.json.match;
}

describe('similarity math', () => {
  it('identical vectors give 100', () => {
    const vector = buildVector(payload(), taxonomy);
    expect(similarityPercent(cosine(vector, vector))).toBe(100);
  });

  it('disjoint mixes give a low similarity', () => {
    const left = buildVector(payload(), taxonomy);
    const right = buildVector(oppositePayload(), taxonomy);
    expect(similarityPercent(cosine(left, right))).toBeLessThan(10);
  });

  it('API reports 100 for identical payloads and a low value for opposite ones', async () => {
    await submit(payload());
    const twin = await submit(payload());
    expect(twin.match.closestMatch.similarityPercent).toBe(100);
    const stranger = await submit(oppositePayload());
    expect(stranger.match.closestMatch.similarityPercent).toBeLessThan(50);
  });
});

describe('closest match', () => {
  it('first submission has no closest match', async () => {
    const first = await submit(payload());
    expect(first.match.poolSize).toBe(1);
    expect(first.match.closestMatch).toBeNull();
    expect(first.match.twinsies).toBeNull();
  });

  it('new rows get a closest match and existing rows are updated to the new row when it is closer', async () => {
    const alice = await submit(oppositePayload());
    const bob = await submit(payload());
    expect(bob.match.closestMatch.twinCode).toBe(alice.twinCode);
    expect(bob.match.closestMatchChanged).toBe(true);

    const aliceFirst = await match(alice.twinCode, alice.token);
    expect(aliceFirst.closestMatch.twinCode).toBe(bob.twinCode);
    expect(aliceFirst.closestMatchChanged).toBe(true);
    expect((await match(alice.twinCode, alice.token)).closestMatchChanged).toBe(false);

    const carol = await submit(near({ br_metal: 0.9, flow_fi: 0.1 }));
    const bobAfter = await match(bob.twinCode, bob.token);
    expect(bobAfter.closestMatch.twinCode).toBe(carol.twinCode);
    expect(bobAfter.closestMatchChanged).toBe(true);
    expect(carol.match.closestMatch.twinCode).toBe(bob.twinCode);
  });

  it('breaks ties by the earliest created_at', async () => {
    const early = await submit(payload());
    const late = await submit(payload());
    const newcomer = await submit(payload());
    expect(late.match.closestMatch.twinCode).toBe(early.twinCode);
    expect(newcomer.match.closestMatch.twinCode).toBe(early.twinCode);
  });

  it('only matches within the same year', async () => {
    await submit(payload({ year: YEAR - 1 }));
    const current = await submit(payload());
    expect(current.match.poolSize).toBe(1);
    expect(current.match.closestMatch).toBeNull();
  });

  it('genreTribeCount counts others with the same top genre', async () => {
    await submit(payload());
    await submit(near());
    const third = await submit(near({ br_metal: 0.7, flow_fi: 0.3 }));
    await submit(oppositePayload());
    expect(third.match.genreTribeCount).toBe(2);
  });
});

describe('Twinsies', () => {
  it('locks a mutual pair above the floor once the pool minimum is met', async () => {
    const first = await submit(payload(), { env: SMALL_POOL });
    const second = await submit(near(), { env: SMALL_POOL });
    expect(second.match.twinsies).toMatchObject({ twinCode: first.twinCode, partnerLeft: false });
    expect(second.match.twinsies.lockedAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    expect(second.match.twinsiesRule).toEqual({ minSimilarityPercent: 75, minPoolSize: 2 });
    const firstView = await match(first.twinCode, first.token, SMALL_POOL);
    expect(firstView.twinsies.twinCode).toBe(second.twinCode);
  });

  it('never locks a mutual pair below the similarity floor', async () => {
    const first = await submit(payload(), { env: SMALL_POOL });
    const second = await submit(oppositePayload(), { env: SMALL_POOL });
    expect(second.match.closestMatch.twinCode).toBe(first.twinCode);
    expect(second.match.closestMatch.similarityPercent).toBeLessThan(75);
    expect(second.match.twinsies).toBeNull();
    expect((await match(first.twinCode, first.token, SMALL_POOL)).twinsies).toBeNull();
    expect((await match(second.twinCode, second.token, SMALL_POOL)).twinsies).toBeNull();
  });

  it('does not lock below the pool minimum, then locks lazily on GET match when the pool grows', async () => {
    const first = await submit(payload());
    const second = await submit(near());
    expect(second.match.twinsies).toBeNull();
    expect((await match(first.twinCode, first.token)).twinsies).toBeNull();

    // 48 unrelated builders arrive without touching the pair (pool is now 50)
    await insertFillers(48, { genre: 'schema_drone', build: { schema_drone: 1 }, vectorPayload: oppositePayload() });
    const lazy = await match(first.twinCode, first.token);
    expect(lazy.poolSize).toBe(50);
    expect(lazy.twinsies).toMatchObject({ twinCode: second.twinCode, partnerLeft: false });
    expect((await match(second.twinCode, second.token)).twinsies.twinCode).toBe(first.twinCode);
  });

  it('locks persist through later submissions and PUTs', async () => {
    const first = await submit(payload(), { env: SMALL_POOL });
    const second = await submit(near(), { env: SMALL_POOL });
    const closer = await submit(payload(), { env: SMALL_POOL });
    expect(closer.match.twinsies).toBeNull();

    const put = await call('PUT', `/v1/submissions/${first.twinCode}`, {
      token: first.token,
      env: SMALL_POOL,
      body: oppositePayload({ summary: { topBuildGenre: 'schema_drone', topPlace: 'other', activityBucket: '100-499' } })
    });
    expect(put.status).toBe(200);
    expect(put.json.match.twinsies).toMatchObject({ twinCode: second.twinCode });
    const secondView = await match(second.twinCode, second.token, SMALL_POOL);
    expect(secondView.twinsies.twinCode).toBe(first.twinCode);
    expect(await readRow(first.twinCode)).toMatchObject({ twinsies_code: second.twinCode });
  });

  it('flags a closest match who is already locked with someone else', async () => {
    const first = await submit(payload(), { env: SMALL_POOL });
    const second = await submit(near(), { env: SMALL_POOL });
    expect(second.match.twinsies).toMatchObject({ twinCode: first.twinCode });
    const late = await submit(payload(), { env: SMALL_POOL });
    expect(late.match.closestMatch).toMatchObject({ twinCode: first.twinCode, similarityPercent: 100, pairedElsewhere: true });
    expect(late.match.twinsies).toBeNull();
    const secondView = await match(second.twinCode, second.token, SMALL_POOL);
    expect(secondView.closestMatch).toMatchObject({ twinCode: first.twinCode, pairedElsewhere: false });
  });

  it('hides a partner code when that partner opted out but keeps their genre', async () => {
    const first = await submit(payload(), { env: SMALL_POOL });
    const second = await submit(near(), { env: SMALL_POOL });
    await call('PATCH', `/v1/submissions/${second.twinCode}/visibility`, {
      token: second.token,
      body: { showCodeInConstellations: false }
    });
    const view = await match(first.twinCode, first.token, SMALL_POOL);
    expect(view.twinsies.twinCode).toBeNull();
    expect(view.closestMatch).toMatchObject({ twinCode: null, topBuildGenre: 'br_metal' });
    expect(view.closestMatch.similarityPercent).toBeGreaterThan(90);
  });
});

describe('PUT', () => {
  it('replaces the vector, keeps the twin code, and re-runs matching', async () => {
    const alice = await submit(payload());
    const bob = await submit(near());
    const carol = await submit(oppositePayload());
    await match(bob.twinCode, bob.token); // clear flags

    const put = await call('PUT', `/v1/submissions/${alice.twinCode}`, {
      token: alice.token,
      body: oppositePayload({ visibility: { showCodeInConstellations: false } })
    });
    expect(put.status).toBe(200);
    expect(put.json.match.closestMatch.twinCode).toBe(carol.twinCode);
    expect(put.json.match.closestMatchChanged).toBe(true);
    const row = await readRow(alice.twinCode);
    expect(row.top_build_genre).toBe('schema_drone');
    expect(row.show_code).toBe(0);
    // bob pointed at alice; her vector moved away so bob is recomputed (still best is carol or alice, but consistent)
    const bobView = await match(bob.twinCode, bob.token);
    expect(bobView.closestMatch).not.toBeNull();
  });

  it('refuses to change the year', async () => {
    const alice = await submit(payload());
    const put = await call('PUT', `/v1/submissions/${alice.twinCode}`, { token: alice.token, body: payload({ year: YEAR + 1 }) });
    expect(put.status).toBe(400);
    expect(put.json.error).toBe('invalid_payload');
  });

  it('validates the payload', async () => {
    const alice = await submit(payload());
    const put = await call('PUT', `/v1/submissions/${alice.twinCode}`, { token: alice.token, body: payload({ extra: 1 }) });
    expect(put.status).toBe(400);
  });
});

describe('DELETE', () => {
  it('sets partnerLeft on the Twinsie and recomputes rows that pointed at the deleted code', async () => {
    const alice = await submit(payload(), { env: SMALL_POOL });
    const bob = await submit(near(), { env: SMALL_POOL });
    const carol = await submit(near({ br_metal: 0.8, flow_fi: 0.2 }), { env: SMALL_POOL });
    expect((await match(alice.twinCode, alice.token, SMALL_POOL)).twinsies.twinCode).toBe(bob.twinCode);
    await match(carol.twinCode, carol.token, SMALL_POOL);

    const deleted = await call('DELETE', `/v1/submissions/${bob.twinCode}`, { token: bob.token, env: SMALL_POOL });
    expect(deleted.status).toBe(204);
    expect(await readRow(bob.twinCode)).toBeNull();

    const aliceView = await match(alice.twinCode, alice.token, SMALL_POOL);
    expect(aliceView.twinsies).toMatchObject({ partnerLeft: true, twinCode: null });
    expect(aliceView.poolSize).toBe(2);
    // carol's closest was bob or alice; afterwards it must be alice, the only one left
    const carolView = await match(carol.twinCode, carol.token, SMALL_POOL);
    expect(carolView.closestMatch.twinCode).toBe(alice.twinCode);

    expect((await call('GET', `/v1/submissions/${bob.twinCode}/match`, { token: bob.token })).status).toBe(404);
  });

  it('flags a recomputed closest match as changed and can null it when nobody is left', async () => {
    const alice = await submit(payload());
    const bob = await submit(near());
    await match(alice.twinCode, alice.token);
    await call('DELETE', `/v1/submissions/${bob.twinCode}`, { token: bob.token });
    const view = await match(alice.twinCode, alice.token);
    expect(view.closestMatch).toBeNull();
    expect(view.closestMatchChanged).toBe(true);
    expect(view.poolSize).toBe(1);
  });
});
