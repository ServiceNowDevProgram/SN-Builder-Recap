import { beforeEach, describe, expect, it } from 'vitest';
import { testEnv, call, envWith, fillerCode, insertRow, payload, resetDatabase, submit } from './helpers.ts';

beforeEach(resetDatabase);

const CODES = { y: fillerCode(1), z: fillerCode(2), w: fillerCode(3), v: fillerCode(4), u: fillerCode(5), t: fillerCode(6) };

// caller X -> Y; Z -> X; W -> Z; V -> Y (reachable through Y's incoming links); U -> T (unrelated)
async function buildGraph(options: { hideY?: boolean; hideCaller?: boolean } = {}) {
  const caller = await submit(payload());
  await insertRow({ twinCode: CODES.y, genre: 'flow_fi', showCode: options.hideY ? 0 : 1 });
  await insertRow({ twinCode: CODES.z, genre: 'cs_pop', closestCode: caller.twinCode });
  await insertRow({ twinCode: CODES.w, genre: 'si_jazz', closestCode: CODES.z });
  await insertRow({ twinCode: CODES.v, genre: 'ui_punk', closestCode: CODES.y });
  await insertRow({ twinCode: CODES.t, genre: 'schema_drone' });
  await insertRow({ twinCode: CODES.u, genre: 'schema_drone', closestCode: CODES.t });
  await testEnv.DB.prepare('UPDATE submissions SET closest_code = ?, show_code = ? WHERE twin_code = ?')
    .bind(CODES.y, options.hideCaller ? 0 : 1, caller.twinCode)
    .run();
  return caller;
}

async function constellation(twinCode: string, token: string, env?: Cloudflare.Env) {
  const result = await call('GET', `/v1/submissions/${twinCode}/constellation`, { token, env });
  expect(result.status).toBe(200);
  return result.json.constellation;
}

describe('constellation', () => {
  it('contains the cluster across both link directions and nothing else', async () => {
    const caller = await buildGraph();
    const graph = await constellation(caller.twinCode, caller.token);
    expect(graph.size).toBe(5);
    expect(graph.truncated).toBe(false);
    const codes = graph.nodes.map((node: any) => node.twinCode).sort();
    expect(codes).toEqual([caller.twinCode, CODES.v, CODES.w, CODES.y, CODES.z].sort());
    expect(graph.nodes.filter((node: any) => node.isYou)).toHaveLength(1);
    expect(graph.nodes.find((node: any) => node.isYou).twinCode).toBe(caller.twinCode);
    expect(graph.nodes.find((node: any) => node.twinCode === CODES.y).topBuildGenre).toBe('flow_fi');
  });

  it('draws closest edges person -> their closest, only when both ends are in the result', async () => {
    const caller = await buildGraph();
    const graph = await constellation(caller.twinCode, caller.token);
    const codeOf = new Map(graph.nodes.map((node: any) => [node.id, node.twinCode]));
    const pairs = graph.edges.filter((edge: any) => edge.type === 'closest').map((edge: any) => `${codeOf.get(edge.from)}>${codeOf.get(edge.to)}`).sort();
    expect(pairs).toEqual([
      `${caller.twinCode}>${CODES.y}`,
      `${CODES.v}>${CODES.y}`,
      `${CODES.w}>${CODES.z}`,
      `${CODES.z}>${caller.twinCode}`
    ].sort());
  });

  it('applies the node cap and reports truncated', async () => {
    const caller = await buildGraph();
    const capped = await constellation(caller.twinCode, caller.token, envWith({ CONSTELLATION_MAX_NODES: '3' }));
    expect(capped.size).toBe(3);
    expect(capped.truncated).toBe(true);
    const exact = await constellation(caller.twinCode, caller.token, envWith({ CONSTELLATION_MAX_NODES: '5' }));
    expect(exact.size).toBe(5);
    expect(exact.truncated).toBe(false);
    for (const edge of capped.edges) {
      const ids = new Set(capped.nodes.map((node: any) => node.id));
      expect(ids.has(edge.from) && ids.has(edge.to)).toBe(true);
    }
  });

  it('nulls hidden codes for others but never for the caller', async () => {
    const caller = await buildGraph({ hideY: true, hideCaller: true });
    const graph = await constellation(caller.twinCode, caller.token);
    const hidden = graph.nodes.filter((node: any) => node.twinCode === null);
    expect(hidden).toHaveLength(1);
    expect(hidden[0].topBuildGenre).toBe('flow_fi');
    expect(graph.nodes.find((node: any) => node.isYou).twinCode).toBe(caller.twinCode);
    expect(JSON.stringify(graph)).not.toContain(CODES.y);
  });

  it('uses fresh opaque node ids on every response', async () => {
    const caller = await buildGraph();
    const first = await constellation(caller.twinCode, caller.token);
    const second = await constellation(caller.twinCode, caller.token);
    const firstIds = first.nodes.map((node: any) => node.id);
    const secondIds = second.nodes.map((node: any) => node.id);
    expect(firstIds.filter((id: string) => secondIds.includes(id))).toEqual([]);
    for (const id of firstIds) expect(id).not.toContain('FILLER');
  });

  it('adds one twinsies edge per locked pair inside the result, even when no longer mutual', async () => {
    const caller = await buildGraph();
    await testEnv.DB.batch([
      testEnv.DB.prepare('UPDATE submissions SET twinsies_code = ?, twinsies_locked_at = ? WHERE twin_code = ?').bind(CODES.w, '2026-12-01T00:00:00Z', caller.twinCode),
      testEnv.DB.prepare('UPDATE submissions SET twinsies_code = ?, twinsies_locked_at = ? WHERE twin_code = ?').bind(caller.twinCode, '2026-12-01T00:00:00Z', CODES.w),
      testEnv.DB.prepare('UPDATE submissions SET twinsies_code = ?, twinsies_locked_at = ? WHERE twin_code = ?').bind(CODES.t, '2026-12-01T00:00:00Z', CODES.v),
      testEnv.DB.prepare('UPDATE submissions SET twinsies_code = ?, twinsies_locked_at = ? WHERE twin_code = ?').bind(CODES.v, '2026-12-01T00:00:00Z', CODES.t)
    ]);
    const graph = await constellation(caller.twinCode, caller.token);
    const codeOf = new Map(graph.nodes.map((node: any) => [node.id, node.twinCode]));
    const twinsiesEdges = graph.edges.filter((edge: any) => edge.type === 'twinsies');
    expect(twinsiesEdges).toHaveLength(1);
    const ends = [codeOf.get(twinsiesEdges[0].from), codeOf.get(twinsiesEdges[0].to)].sort();
    expect(ends).toEqual([caller.twinCode, CODES.w].sort());
  });

  it('a lone submission is a one-node constellation', async () => {
    const caller = await submit(payload());
    const graph = await constellation(caller.twinCode, caller.token);
    expect(graph).toMatchObject({ size: 1, truncated: false, edges: [] });
  });
  describe('near links', () => {
    it('adds the next closest people as near edges and pulls them into the cluster', async () => {
      const caller = await submit(payload());
      // Same style as the caller, but their closest-match links point elsewhere, so only near links reach them.
      const near = [fillerCode(21), fillerCode(22), fillerCode(23)];
      for (const code of near) await insertRow({ twinCode: code, genre: 'br_metal', closestCode: fillerCode(30) });
      await insertRow({ twinCode: fillerCode(30), genre: 'schema_drone', share: 0.9 });
      const without = await constellation(caller.twinCode, caller.token);
      expect(without.edges.filter((edge: any) => edge.type === 'near')).toHaveLength(0);
      const withNear = await constellation(caller.twinCode, caller.token, envWith({ CONSTELLATION_NEAR_LINKS: '2', CONSTELLATION_NEAR_DEPTH: '1' }));
      expect(withNear.size).toBeGreaterThan(without.size);
      const nearEdges = withNear.edges.filter((edge: any) => edge.type === 'near');
      expect(nearEdges.length).toBeGreaterThanOrEqual(2);
      const youId = withNear.nodes.find((node: any) => node.isYou).id;
      expect(nearEdges.every((edge: any) => edge.from !== edge.to)).toBe(true);
      expect(nearEdges.some((edge: any) => edge.from === youId)).toBe(true);
    });

    it('still respects the node cap', async () => {
      const caller = await submit(payload());
      for (let index = 0; index < 8; index += 1) await insertRow({ twinCode: fillerCode(40 + index), genre: 'br_metal', closestCode: fillerCode(60) });
      await insertRow({ twinCode: fillerCode(60), genre: 'schema_drone', share: 0.9 });
      const capped = await constellation(caller.twinCode, caller.token, envWith({ CONSTELLATION_MAX_NODES: '4', CONSTELLATION_NEAR_LINKS: '3', CONSTELLATION_NEAR_DEPTH: '2' }));
      expect(capped.size).toBeLessThanOrEqual(4);
    });
  });
});
