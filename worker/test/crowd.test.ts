import { beforeEach, describe, expect, it } from 'vitest';
import { call, envWith, insertFillers, payload, resetDatabase, submit } from './helpers.ts';

beforeEach(resetDatabase);

const SMALL = envWith({ CROWD_MIN_POOL_SIZE: '5', CROWD_MIN_GENRE_SIZE: '3' });

async function crowdFor(twinCode: string, token: string, env: Cloudflare.Env) {
  return (await call('GET', `/v1/submissions/${twinCode}/match`, { token, env })).json.match;
}

const metal = (share: number) => payload({ build: { br_metal: share, flow_fi: 1 - share } });

describe('crowd comparison', () => {
  it('is null below the pool minimum', async () => {
    const caller = await submit(metal(0.9), { env: SMALL });
    await insertFillers(2, { genre: 'br_metal', share: 0.5 });
    const match = await crowdFor(caller.twinCode, caller.token, SMALL);
    expect(match.poolSize).toBe(3);
    expect(match.crowd).toBeNull();
  });

  it('is null below the genre minimum even when the pool is big enough', async () => {
    const caller = await submit(metal(0.9), { env: SMALL });
    await insertFillers(8, { genre: 'schema_drone', build: { schema_drone: 1 } });
    await insertFillers(1, { genre: 'br_metal', share: 0.5 }, 100);
    const match = await crowdFor(caller.twinCode, caller.token, SMALL);
    expect(match.poolSize).toBe(10);
    expect(match.crowd).toBeNull();
  });

  it('a sole leader gets ceil(100 / poolSize)', async () => {
    const caller = await submit(metal(0.9), { env: SMALL });
    await insertFillers(6, { genre: 'br_metal', share: 0.5 });
    const match = await crowdFor(caller.twinCode, caller.token, SMALL);
    expect(match.poolSize).toBe(7);
    expect(match.crowd).toEqual({ genre: 'br_metal', topPercent: Math.ceil(100 / 7) });
  });

  it('ties count in the caller favour (only strictly higher shares rank above)', async () => {
    const caller = await submit(metal(0.6), { env: SMALL });
    await insertFillers(2, { genre: 'br_metal', share: 0.6 }, 0);
    await insertFillers(1, { genre: 'br_metal', share: 0.7 }, 10);
    await insertFillers(1, { genre: 'br_metal', share: 0.55 }, 20);
    const match = await crowdFor(caller.twinCode, caller.token, SMALL);
    expect(match.poolSize).toBe(5);
    // one strictly higher (0.7): rank 2 of 5
    expect(match.crowd).toEqual({ genre: 'br_metal', topPercent: 40 });
  });

  it('uses the default thresholds from config (50 and 10)', async () => {
    const caller = await submit(metal(0.9));
    await insertFillers(49, { genre: 'br_metal', share: 0.5 });
    expect((await crowdFor(caller.twinCode, caller.token, envWith({}))).crowd).toEqual({ genre: 'br_metal', topPercent: 2 });
  });

  it('is included in POST and PUT responses', async () => {
    await insertFillers(6, { genre: 'br_metal', share: 0.5 });
    const caller = await submit(metal(0.9), { env: SMALL });
    expect(caller.match.crowd).toEqual({ genre: 'br_metal', topPercent: Math.ceil(100 / 7) });
    const put = await call('PUT', `/v1/submissions/${caller.twinCode}`, { token: caller.token, env: SMALL, body: metal(0.9) });
    expect(put.json.match.crowd.topPercent).toBe(Math.ceil(100 / 7));
  });
});
