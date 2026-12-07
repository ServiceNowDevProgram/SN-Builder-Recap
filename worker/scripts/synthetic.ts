// Synthetic payload generator shared by the seed script and the tests. Not used by the Worker itself.
import { taxonomy, type SubmittedPayload } from '../src/contract.ts';
import type { Rng } from '../src/random.ts';

const PLACE_IDS = ['global_citizen', 'custom_builder', 'hr', 'csm', 'security', 'grc', 'platform_tinkerer', 'other'];
const HOUR_BUCKETS = 6;
const WEEKDAY_BUCKETS = 7;
const PROPORTION_DECIMALS = 10000;
const ARCHETYPE_COUNT = 6;
const NOISE_LEVEL = 0.15;
const MAX_GENRES_PER_ARCHETYPE = 3;
const WORKDAY_BUCKETS = 5;

export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function normalize(weights: number[]): number[] {
  const total = weights.reduce((sum, value) => sum + value, 0);
  return weights.map((value) => Math.round((value / total) * PROPORTION_DECIMALS) / PROPORTION_DECIMALS);
}

function pickIndexes(rng: Rng, poolSize: number, count: number): number[] {
  const chosen = new Set<number>();
  while (chosen.size < count) chosen.add(Math.floor(rng() * poolSize));
  return [...chosen];
}

interface Archetype {
  genres: number[];
  places: number[];
  peakHour: number;
  workdayHeavy: boolean;
}

export function makeArchetypes(rng: Rng): Archetype[] {
  return Array.from({ length: ARCHETYPE_COUNT }, () => ({
    genres: pickIndexes(rng, taxonomy.genres.length, 1 + Math.floor(rng() * MAX_GENRES_PER_ARCHETYPE)),
    places: pickIndexes(rng, PLACE_IDS.length, 1 + Math.floor(rng() * 2)),
    peakHour: Math.floor(rng() * HOUR_BUCKETS),
    workdayHeavy: rng() < 0.7
  }));
}

export function syntheticPayload(rng: Rng, year: number, archetypes: Archetype[]): SubmittedPayload {
  const archetype = archetypes[Math.floor(rng() * archetypes.length)]!;
  const genreWeights: number[] = taxonomy.genres.map((_genre, index) => {
    const base = archetype.genres.includes(index) ? 1 + rng() : 0;
    return base + (rng() < NOISE_LEVEL ? rng() * NOISE_LEVEL : 0);
  });
  if (Math.max(...genreWeights) === 0) genreWeights[archetype.genres[0]!] = 1;
  const placeWeights = PLACE_IDS.map((_place, index) => (archetype.places.includes(index) ? 1 + rng() : 0));
  const hourWeights = Array.from({ length: HOUR_BUCKETS }, (_unused, index) => (index === archetype.peakHour ? 1 : 0.1) + rng() * 0.2);
  const weekdayWeights = Array.from({ length: WEEKDAY_BUCKETS }, (_unused, index) =>
    (index < WORKDAY_BUCKETS ? (archetype.workdayHeavy ? 1 : 0.4) : archetype.workdayHeavy ? 0.1 : 0.8) + rng() * 0.2
  );

  const build = Object.fromEntries(
    normalize(genreWeights).map((share, index) => [taxonomy.genres[index]!.id, share] as const).filter(([, share]) => share > 0)
  );
  const place = Object.fromEntries(
    normalize(placeWeights).map((share, index) => [PLACE_IDS[index]!, share] as const).filter(([, share]) => share > 0)
  );
  const topBuildGenre = Object.entries(build).sort((left, right) => right[1] - left[1])[0]![0];
  const topPlace = Object.entries(place).sort((left, right) => right[1] - left[1])[0]![0];
  return {
    schemaVersion: taxonomy.schemaVersion,
    appVersion: '1.0.0',
    year,
    build,
    place,
    hours: normalize(hourWeights),
    weekdays: normalize(weekdayWeights),
    summary: { topBuildGenre, topPlace, activityBucket: '100-499' },
    visibility: { showCodeInConstellations: true }
  } as SubmittedPayload;
}
