// Pure, in-memory matching (SPEC-worker.md section 5). No I/O, so the seed script reuses it.
import { cosine, similarityPercent } from './contract.ts';

export interface PoolRow {
  twinCode: string;
  vector: number[];
  createdAt: string;
  closestCode: string | null;
  closestSimilarity: number | null;
  closestChanged: number;
  twinsiesCode: string | null;
  twinsiesLockedAt: string | null;
}

export interface LockRule {
  minSimilarityPercent: number;
  minPoolSize: number;
}

export interface MatchResult {
  // Rows (other than the entry) whose stored fields changed and must be written.
  touched: Set<PoolRow>;
  // True when the entry's closest match changed from what it had before.
  entryClosestChanged: boolean;
}

interface Best {
  code: string;
  similarity: number;
  createdAt: string;
}

// Earliest created_at wins ties; twin code is the final deterministic tie-break.
function beats(candidate: Best, current: Best | null): boolean {
  if (!current) return true;
  if (candidate.similarity !== current.similarity) return candidate.similarity > current.similarity;
  if (candidate.createdAt !== current.createdAt) return candidate.createdAt < current.createdAt;
  return candidate.code < current.code;
}

export function findClosest(subject: PoolRow, pool: Iterable<PoolRow>): Best | null {
  let best: Best | null = null;
  for (const candidate of pool) {
    if (candidate.twinCode === subject.twinCode) continue;
    const found: Best = {
      code: candidate.twinCode,
      similarity: cosine(subject.vector, candidate.vector),
      createdAt: candidate.createdAt
    };
    if (beats(found, best)) best = found;
  }
  return best;
}

function assignClosest(row: PoolRow, best: Best | null, flagChange: boolean): boolean {
  const newCode = best ? best.code : null;
  const codeChanged = row.closestCode !== newCode;
  row.closestCode = newCode;
  row.closestSimilarity = best ? best.similarity : null;
  if (codeChanged && flagChange) row.closestChanged = 1;
  return codeChanged;
}

// Locked pair rule (CONTRACT.md section 7). Pool size is passed in, rows are looked up by the caller.
export function canLock(first: PoolRow, second: PoolRow | undefined, poolSize: number, rule: LockRule): boolean {
  if (!second) return false;
  if (first.twinsiesCode || second.twinsiesCode) return false;
  if (first.closestCode !== second.twinCode || second.closestCode !== first.twinCode) return false;
  if (first.closestSimilarity === null) return false;
  if (poolSize < rule.minPoolSize) return false;
  return similarityPercent(first.closestSimilarity) >= rule.minSimilarityPercent;
}

export function lockPair(first: PoolRow, second: PoolRow, lockedAt: string): void {
  first.twinsiesCode = second.twinCode;
  second.twinsiesCode = first.twinCode;
  first.twinsiesLockedAt = lockedAt;
  second.twinsiesLockedAt = lockedAt;
}

// Runs the lock check for each row. Returns rows that were locked.
export function lockEligible(
  candidates: Iterable<PoolRow>,
  pool: Map<string, PoolRow>,
  rule: LockRule,
  lockedAt: string
): PoolRow[] {
  const locked: PoolRow[] = [];
  for (const row of candidates) {
    const partner = row.closestCode ? pool.get(row.closestCode) : undefined;
    if (partner && canLock(row, partner, pool.size, rule)) {
      lockPair(row, partner, lockedAt);
      locked.push(row, partner);
    }
  }
  return locked;
}

// Applies a created or updated entry. The entry must already be in `pool` with its new vector.
export function applyEntry(pool: Map<string, PoolRow>, entry: PoolRow, rule: LockRule, now: string): MatchResult {
  const touched = new Set<PoolRow>();
  const closestChangedRows = new Set<PoolRow>([entry]);

  const entryChanged = assignClosest(entry, findClosest(entry, pool.values()), false);

  for (const other of pool.values()) {
    if (other === entry) continue;
    if (other.closestCode === entry.twinCode) {
      // The entry's vector may have changed (PUT): recompute against the whole pool.
      const codeChanged = assignClosest(other, findClosest(other, pool.values()), true);
      touched.add(other);
      if (codeChanged) closestChangedRows.add(other);
      continue;
    }
    const similarity = cosine(other.vector, entry.vector);
    const current: Best | null =
      other.closestCode && other.closestSimilarity !== null
        ? {
            code: other.closestCode,
            similarity: other.closestSimilarity,
            createdAt: pool.get(other.closestCode)?.createdAt ?? ''
          }
        : null;
    const challenger: Best = { code: entry.twinCode, similarity, createdAt: entry.createdAt };
    if (beats(challenger, current)) {
      assignClosest(other, challenger, true);
      touched.add(other);
      closestChangedRows.add(other);
    }
  }

  for (const row of lockEligible(closestChangedRows, pool, rule, now)) {
    if (row !== entry) touched.add(row);
  }
  return { touched, entryClosestChanged: entryChanged };
}

// Recomputes the closest match for rows that pointed at a removed entry. `pool` must exclude the removed entry.
export function recomputeAfterRemoval(
  pool: Map<string, PoolRow>,
  affected: PoolRow[],
  rule: LockRule,
  now: string
): Set<PoolRow> {
  const touched = new Set<PoolRow>();
  for (const row of affected) {
    assignClosest(row, findClosest(row, pool.values()), false);
    row.closestChanged = 1;
    touched.add(row);
  }
  for (const row of lockEligible(affected, pool, rule, now)) touched.add(row);
  return touched;
}
