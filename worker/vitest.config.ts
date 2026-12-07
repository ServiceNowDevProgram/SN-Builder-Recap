import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./migrations');
  return {
    plugins: [
      cloudflareTest({
        main: './src/index.ts',
        miniflare: {
          compatibilityDate: '2026-11-01',
          d1Databases: ['DB'],
          bindings: {
            TEST_MIGRATIONS: migrations,
            TWINSIES_MIN_SIMILARITY_PERCENT: '75',
            TWINSIES_MIN_POOL_SIZE: '50',
            CROWD_MIN_POOL_SIZE: '50',
            CROWD_MIN_GENRE_SIZE: '10',
            CONSTELLATION_MAX_NODES: '50',
            CONSTELLATION_NEAR_LINKS: '0',
            CONSTELLATION_NEAR_DEPTH: '0',
            AUTH_REQUESTS_PER_HOUR: '30'
          }
        }
      })
    ],
    test: {
      setupFiles: ['./test/apply-migrations.ts'],
      testTimeout: 120000
    }
  };
});
