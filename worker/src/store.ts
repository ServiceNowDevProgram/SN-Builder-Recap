import { IN_LIST_CHUNK_SIZE, WRITE_BATCH_SIZE } from './config.ts';
import type { PoolRow } from './matching.ts';

export interface SubmissionRow {
  twin_code: string;
  token_hash: string;
  year: number;
  top_build_genre: string;
  show_code: number;
  closest_code: string | null;
  closest_similarity: number | null;
  closest_changed: number;
  twinsies_code: string | null;
  twinsies_locked_at: string | null;
  twinsies_partner_left: number;
  created_at: string;
}

// Everything except the two JSON blobs, which only matching and crowd comparison read.
export const SUBMISSION_COLUMNS =
  'twin_code, token_hash, year, top_build_genre, show_code, closest_code, closest_similarity, closest_changed, twinsies_code, twinsies_locked_at, twinsies_partner_left, created_at';

interface PoolDbRow {
  twin_code: string;
  vector_json: string;
  closest_code: string | null;
  closest_similarity: number | null;
  closest_changed: number;
  twinsies_code: string | null;
  twinsies_locked_at: string | null;
  created_at: string;
}

// One SELECT for the whole year pool.
export async function loadPool(db: D1Database, year: number): Promise<Map<string, PoolRow>> {
  const { results } = await db
    .prepare(
      'SELECT twin_code, vector_json, closest_code, closest_similarity, closest_changed, twinsies_code, twinsies_locked_at, created_at FROM submissions WHERE year = ?'
    )
    .bind(year)
    .all<PoolDbRow>();
  const pool = new Map<string, PoolRow>();
  for (const row of results) {
    pool.set(row.twin_code, {
      twinCode: row.twin_code,
      vector: JSON.parse(row.vector_json) as number[],
      createdAt: row.created_at,
      closestCode: row.closest_code,
      closestSimilarity: row.closest_similarity,
      closestChanged: row.closest_changed,
      twinsiesCode: row.twinsies_code,
      twinsiesLockedAt: row.twinsies_locked_at
    });
  }
  return pool;
}

export function matchUpdateStatement(db: D1Database, row: PoolRow): D1PreparedStatement {
  return db
    .prepare(
      'UPDATE submissions SET closest_code = ?, closest_similarity = ?, closest_changed = ?, twinsies_code = ?, twinsies_locked_at = ? WHERE twin_code = ?'
    )
    .bind(row.closestCode, row.closestSimilarity, row.closestChanged, row.twinsiesCode, row.twinsiesLockedAt, row.twinCode);
}

// D1 batches are transactional. Large write sets are split to stay inside per-invocation limits;
// the normal case (a handful of statements) is always exactly one batch.
export async function runInBatches(db: D1Database, statements: D1PreparedStatement[]): Promise<void> {
  for (let start = 0; start < statements.length; start += WRITE_BATCH_SIZE) {
    await db.batch(statements.slice(start, start + WRITE_BATCH_SIZE));
  }
}

export function chunk<T>(items: T[], size = IN_LIST_CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) chunks.push(items.slice(start, start + size));
  return chunks;
}

export function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(', ');
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && /UNIQUE|constraint/i.test(error.message);
}
