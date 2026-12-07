export interface Config {
  twinsiesMinSimilarityPercent: number;
  twinsiesMinPoolSize: number;
  crowdMinPoolSize: number;
  crowdMinGenreSize: number;
  constellationMaxNodes: number;
  constellationNearLinks: number;
  constellationNearDepth: number;
  authRequestsPerHour: number;
}

// Fixed implementation limits (not tuning knobs, so not env vars).
export const BODY_LIMIT_BYTES = 16 * 1024;
export const TWIN_CODE_MAX_ATTEMPTS = 5;
export const TOKEN_BYTES = 32;
export const TWIN_CODE_DIGITS = 4;
export const WRITE_BATCH_SIZE = 400;
export const IN_LIST_CHUNK_SIZE = 90;
export const RATE_WINDOW_LENGTH = 13; // "YYYY-MM-DDTHH" of an ISO timestamp
export const TWIN_CODE_PATTERN = /^[A-Z]+-[A-Z]+-\d{4}$/;
export const MAX_REPORTED_ERRORS = 10;

function readPositiveInteger(env: Cloudflare.Env, name: keyof Cloudflare.Env): number {
  const value = Number(env[name]);
  if (!Number.isInteger(value) || value < 0) throw new Error(`Invalid config ${String(name)}`);
  return value;
}

export function readConfig(env: Cloudflare.Env): Config {
  return {
    twinsiesMinSimilarityPercent: readPositiveInteger(env, 'TWINSIES_MIN_SIMILARITY_PERCENT'),
    twinsiesMinPoolSize: readPositiveInteger(env, 'TWINSIES_MIN_POOL_SIZE'),
    crowdMinPoolSize: readPositiveInteger(env, 'CROWD_MIN_POOL_SIZE'),
    crowdMinGenreSize: readPositiveInteger(env, 'CROWD_MIN_GENRE_SIZE'),
    constellationMaxNodes: readPositiveInteger(env, 'CONSTELLATION_MAX_NODES'),
    constellationNearLinks: readPositiveInteger(env, 'CONSTELLATION_NEAR_LINKS'),
    constellationNearDepth: readPositiveInteger(env, 'CONSTELLATION_NEAR_DEPTH'),
    authRequestsPerHour: readPositiveInteger(env, 'AUTH_REQUESTS_PER_HOUR')
  };
}
