import { similarityPercent } from './contract.ts';
import type { Config } from './config.ts';
import { canLock, lockPair, type PoolRow } from './matching.ts';
import { SUBMISSION_COLUMNS, matchUpdateStatement, type SubmissionRow } from './store.ts';

export interface MatchObject {
  poolSize: number;
  genreTribeCount: number;
  closestMatch: { twinCode: string | null; similarityPercent: number; topBuildGenre: string; pairedElsewhere: boolean } | null;
  closestMatchChanged: boolean;
  twinsies: { twinCode: string | null; lockedAt: string; partnerLeft: boolean } | null;
  twinsiesRule: { minSimilarityPercent: number; minPoolSize: number };
  crowd: { genre: string; topPercent: number } | null;
}

interface PublicRow {
  twin_code: string;
  show_code: number;
  top_build_genre: string;
  twinsies_code: string | null;
}

const PERCENT_SCALE = 100;
const LOCKED_AT_MS_SUFFIX = /\.\d{3}Z$/;

export function lockTimestamp(now: Date): string {
  return now.toISOString().replace(LOCKED_AT_MS_SUFFIX, 'Z');
}

function asPoolRow(row: SubmissionRow): PoolRow {
  return {
    twinCode: row.twin_code,
    vector: [],
    createdAt: row.created_at,
    closestCode: row.closest_code,
    closestSimilarity: row.closest_similarity,
    closestChanged: row.closest_changed,
    twinsiesCode: row.twinsies_code,
    twinsiesLockedAt: row.twinsies_locked_at
  };
}

// Lazy lock (SPEC-worker.md section 5, step 4): the caller and their closest match may have become
// eligible because the pool grew. Returns true when a lock was written.
export async function lazyLock(db: D1Database, config: Config, caller: SubmissionRow, now: Date): Promise<boolean> {
  if (caller.twinsies_code || !caller.closest_code) return false;
  const [closestResult, countResult] = await db.batch<SubmissionRow & { pool_size: number }>([
    db.prepare(`SELECT ${SUBMISSION_COLUMNS} FROM submissions WHERE twin_code = ?`).bind(caller.closest_code),
    db.prepare('SELECT COUNT(*) AS pool_size FROM submissions WHERE year = ?').bind(caller.year)
  ]);
  const closestRow = closestResult!.results[0];
  const poolSize = (countResult!.results[0] as unknown as { pool_size: number }).pool_size;
  if (!closestRow) return false;
  const callerPool = asPoolRow(caller);
  const closestPool = asPoolRow(closestRow);
  const rule = { minSimilarityPercent: config.twinsiesMinSimilarityPercent, minPoolSize: config.twinsiesMinPoolSize };
  if (!canLock(callerPool, closestPool, poolSize, rule)) return false;
  lockPair(callerPool, closestPool, lockTimestamp(now));
  await db.batch([matchUpdateStatement(db, callerPool), matchUpdateStatement(db, closestPool)]);
  return true;
}

// Builds the match object from stored state, then clears the closest_changed flag it just reported.
export async function buildMatch(
  db: D1Database,
  config: Config,
  twinCode: string,
  entryClosestChanged: boolean
): Promise<MatchObject> {
  const row = (await db
    .prepare(`SELECT ${SUBMISSION_COLUMNS} FROM submissions WHERE twin_code = ?`)
    .bind(twinCode)
    .first<SubmissionRow>())!;
  const genrePath = `$.${row.top_build_genre}`;
  const [poolResult, closestResult, partnerResult, shareResult] = await db.batch([
    db
      .prepare(
        'SELECT COUNT(*) AS pool_size, COALESCE(SUM(top_build_genre = ?), 0) AS genre_count FROM submissions WHERE year = ?'
      )
      .bind(row.top_build_genre, row.year),
    db
      .prepare('SELECT twin_code, show_code, top_build_genre, twinsies_code FROM submissions WHERE twin_code = ?')
      .bind(row.closest_code ?? ''),
    db
      .prepare('SELECT twin_code, show_code, top_build_genre, twinsies_code FROM submissions WHERE twin_code = ?')
      .bind(row.twinsies_code ?? ''),
    db.prepare('SELECT json_extract(build_json, ?) AS share FROM submissions WHERE twin_code = ?').bind(genrePath, twinCode)
  ]);
  const counts = poolResult!.results[0] as { pool_size: number; genre_count: number };
  const closestRow = closestResult!.results[0] as PublicRow | undefined;
  const partnerRow = partnerResult!.results[0] as PublicRow | undefined;
  const callerShare = (shareResult!.results[0] as { share: number | null }).share ?? 0;

  let crowd: MatchObject['crowd'] = null;
  if (counts.pool_size >= config.crowdMinPoolSize && counts.genre_count >= config.crowdMinGenreSize) {
    const higherRow = await db
      .prepare('SELECT COUNT(*) AS higher FROM submissions WHERE year = ? AND json_extract(build_json, ?) > ?')
      .bind(row.year, genrePath, callerShare)
      .first<{ higher: number }>();
    const rank = (higherRow?.higher ?? 0) + 1;
    crowd = { genre: row.top_build_genre, topPercent: Math.ceil((rank * PERCENT_SCALE) / counts.pool_size) };
  }

  const reportedChange = row.closest_changed === 1 || entryClosestChanged;
  if (row.closest_changed === 1) {
    await db.prepare('UPDATE submissions SET closest_changed = 0 WHERE twin_code = ?').bind(twinCode).run();
  }

  const visibleCode = (other: PublicRow): string | null => (other.show_code === 1 ? other.twin_code : null);
  return {
    poolSize: counts.pool_size,
    genreTribeCount: counts.genre_count - 1,
    closestMatch:
      row.closest_code && closestRow && row.closest_similarity !== null
        ? {
            twinCode: visibleCode(closestRow),
            similarityPercent: similarityPercent(row.closest_similarity),
            topBuildGenre: closestRow.top_build_genre,
            // Locks are permanent, so a closest match locked with someone else can never pair with the caller.
            pairedElsewhere: closestRow.twinsies_code !== null && closestRow.twinsies_code !== row.twin_code
          }
        : null,
    closestMatchChanged: reportedChange,
    twinsies:
      row.twinsies_code && row.twinsies_locked_at
        ? {
            twinCode: partnerRow ? visibleCode(partnerRow) : null,
            lockedAt: row.twinsies_locked_at,
            partnerLeft: row.twinsies_partner_left === 1 || !partnerRow
          }
        : null,
    twinsiesRule: { minSimilarityPercent: config.twinsiesMinSimilarityPercent, minPoolSize: config.twinsiesMinPoolSize },
    crowd
  };
}
