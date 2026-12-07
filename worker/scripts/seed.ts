// Seeds synthetic submissions into the DEV database only.
//   npm run seed -- --target dev [--count 300] [--year 2026] [--remote] [--dry-run]
// Local D1 is the default. --remote writes to the dev database on the Cloudflare account.
// The script refuses any target other than "dev" and always passes --env dev to wrangler.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildVector, taxonomy } from '../src/contract.ts';
import { cryptoRng } from '../src/random.ts';
import { generateTwinCode } from '../src/twincode.ts';
import { sha256Hex } from '../src/auth.ts';
import { applyEntry, lockEligible, type LockRule, type PoolRow } from '../src/matching.ts';
import { makeArchetypes, mulberry32, syntheticPayload } from './synthetic.ts';

const DEFAULT_COUNT = 300;
const HIDDEN_SHARE = 0.1;
const SPREAD_DAYS = 60;
const MS_PER_DAY = 86400000;
const SEED_RNG_SEED = 20261207;

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv: string[]): Map<string, string> {
  const args = new Map<string, string>();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]!;
    if (!token.startsWith('--')) continue;
    const next = argv[index + 1];
    if (next !== undefined && !next.startsWith('--')) {
      args.set(token.slice(2), next);
      index += 1;
    } else {
      args.set(token.slice(2), 'true');
    }
  }
  return args;
}

function readDevVar(name: string): number {
  const toml = readFileSync(resolve(root, 'wrangler.toml'), 'utf8');
  const devSection = toml.slice(toml.indexOf('[env.dev.vars]'));
  const found = new RegExp(`^${name}\\s*=\\s*"?(\\d+)"?`, 'm').exec(devSection);
  if (!found) throw new Error(`${name} not found in wrangler.toml [env.dev.vars]`);
  return Number(found[1]);
}

function quote(value: string | number | null): string {
  if (value === null) return 'NULL';
  return typeof value === 'number' ? String(value) : `'${value.replace(/'/g, "''")}'`;
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.get('target') !== 'dev') {
    console.error('Refusing to run: pass --target dev. The seed only ever writes to the dev database.');
    process.exit(1);
  }
  const count = Number(args.get('count') ?? DEFAULT_COUNT);
  const year = Number(args.get('year') ?? new Date().getUTCFullYear());
  const rule: LockRule = {
    minSimilarityPercent: readDevVar('TWINSIES_MIN_SIMILARITY_PERCENT'),
    minPoolSize: readDevVar('TWINSIES_MIN_POOL_SIZE')
  };

  const rng = mulberry32(SEED_RNG_SEED);
  const archetypes = makeArchetypes(rng);
  const pool = new Map<string, PoolRow>();
  const meta = new Map<string, { build: string; top: string; show: number; tokenHash: string }>();
  const start = Date.now() - SPREAD_DAYS * MS_PER_DAY;
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

  for (let index = 0; index < count; index += 1) {
    const payload = syntheticPayload(rng, year, archetypes);
    let twinCode = generateTwinCode(payload.summary.topBuildGenre, cryptoRng);
    while (pool.has(twinCode)) twinCode = generateTwinCode(payload.summary.topBuildGenre, cryptoRng);
    const createdAt = new Date(start + Math.floor((index / count) * SPREAD_DAYS * MS_PER_DAY)).toISOString();
    const row: PoolRow = {
      twinCode,
      vector: buildVector(payload, taxonomy),
      createdAt,
      closestCode: null,
      closestSimilarity: null,
      closestChanged: 0,
      twinsiesCode: null,
      twinsiesLockedAt: null
    };
    pool.set(twinCode, row);
    applyEntry(pool, row, rule, now);
    const randomToken = crypto.randomUUID(); // discarded: seeded rows cannot be authenticated
    meta.set(twinCode, {
      build: JSON.stringify(payload.build),
      top: payload.summary.topBuildGenre,
      show: rng() < HIDDEN_SHARE ? 0 : 1,
      tokenHash: await sha256Hex(randomToken)
    });
  }
  // Pairs that were mutual before the pool reached its minimum lock now, as the lazy check would.
  lockEligible(pool.values(), pool, rule, now);

  const lines: string[] = [];
  for (const row of pool.values()) {
    const info = meta.get(row.twinCode)!;
    lines.push(
      `INSERT INTO submissions (twin_code, token_hash, schema_version, year, build_json, vector_json, top_build_genre, show_code, closest_code, closest_similarity, closest_changed, twinsies_code, twinsies_locked_at, twinsies_partner_left, created_at, updated_at) VALUES (${[
        quote(row.twinCode), quote(info.tokenHash), taxonomy.schemaVersion, year, quote(info.build), quote(JSON.stringify(row.vector)),
        quote(info.top), info.show, quote(row.closestCode), row.closestSimilarity ?? 'NULL', row.closestChanged,
        quote(row.twinsiesCode), quote(row.twinsiesLockedAt), 0, quote(row.createdAt), quote(row.createdAt)
      ].join(', ')});`
    );
  }
  const outputPath = resolve(root, '.wrangler', 'seed.sql');
  mkdirSync(dirname(outputPath), { recursive: true });
  writeFileSync(outputPath, lines.join('\n') + '\n');
  const locked = [...pool.values()].filter((row) => row.twinsiesCode).length / 2;
  console.log(`Generated ${count} synthetic submissions for ${year} (${locked} Twinsies pairs) in ${outputPath}`);
  if (args.has('dry-run')) return;

  const mode = args.has('remote') ? '--remote' : '--local';
  const result = spawnSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--env', 'dev', mode, '-c', 'wrangler.local.toml', '--file', outputPath], {
    cwd: root,
    stdio: 'inherit'
  });
  process.exit(result.status ?? 1);
}

await main();
