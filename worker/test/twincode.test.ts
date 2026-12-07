import { beforeEach, describe, expect, it } from 'vitest';
import { animals, taxonomy } from '../src/contract.ts';
import { generateTwinCode } from '../src/twincode.ts';
import { call, insertRow, oppositePayload, payload, resetDatabase, seededRng } from './helpers.ts';

beforeEach(resetDatabase);

describe('twin codes', () => {
  it('follows CODEWORD-ANIMAL-NNNN with the top genre code word', async () => {
    const created = await call('POST', '/v1/submissions', { body: payload() });
    expect(created.json.twinCode).toMatch(/^METAL-[A-Z]+-\d{4}$/);
    const animal = created.json.twinCode.split('-')[1];
    expect(animals).toContain(animal);
    const drone = await call('POST', '/v1/submissions', { body: oppositePayload() });
    expect(drone.json.twinCode.startsWith('DRONE-')).toBe(true);
    expect(taxonomy.genres.find((genre) => genre.id === 'schema_drone')!.codeWord).toBe('DRONE');
  });

  it('zero pads the digits', () => {
    expect(generateTwinCode('br_metal', () => 0)).toBe(`METAL-${animals[0]}-0000`);
  });

  it('retries on collision using the injected RNG', async () => {
    const firstDraw = generateTwinCode('br_metal', seededRng(42));
    await insertRow({ twinCode: firstDraw });
    const created = await call('POST', '/v1/submissions', { body: payload(), deps: { rng: seededRng(42) } });
    expect(created.status).toBe(201);
    expect(created.json.twinCode).not.toBe(firstDraw);
    expect(created.json.twinCode).toMatch(/^METAL-/);
  });

  it('gives up with server_error after 5 colliding attempts', async () => {
    const constant = () => 0.5;
    await insertRow({ twinCode: generateTwinCode('br_metal', constant) });
    const created = await call('POST', '/v1/submissions', { body: payload(), deps: { rng: constant } });
    expect(created.status).toBe(500);
    expect(created.json.error).toBe('server_error');
  });

  it('succeeds on the fifth attempt when four collide', async () => {
    const draws = [0.1, 0.2, 0.3, 0.4, 0.5];
    const sequence = draws.flatMap((value) => [value, value]);
    for (const value of draws.slice(0, 4)) await insertRow({ twinCode: generateTwinCode('br_metal', () => value) });
    let index = 0;
    const created = await call('POST', '/v1/submissions', { body: payload(), deps: { rng: () => sequence[index++ % sequence.length]! } });
    expect(created.status).toBe(201);
    expect(created.json.twinCode).toBe(generateTwinCode('br_metal', () => 0.5));
  });
});
