declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    TWINSIES_MIN_SIMILARITY_PERCENT: string;
    TWINSIES_MIN_POOL_SIZE: string;
    CROWD_MIN_POOL_SIZE: string;
    CROWD_MIN_GENRE_SIZE: string;
    CONSTELLATION_MAX_NODES: string;
    CONSTELLATION_NEAR_LINKS: string;
    CONSTELLATION_NEAR_DEPTH: string;
    AUTH_REQUESTS_PER_HOUR: string;
    TEST_MIGRATIONS?: import('@cloudflare/vitest-plugin').D1Migration[];
  }
}
