import { HttpError } from './http.ts';
import { RATE_WINDOW_LENGTH, TWIN_CODE_PATTERN } from './config.ts';
import { SUBMISSION_COLUMNS, type SubmissionRow } from './store.ts';

const HEX_RADIX = 16;
const HEX_WIDTH = 2;

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(HEX_RADIX).padStart(HEX_WIDTH, '0')).join('');
}

// Compares two strings without an early exit on the first mismatch.
export function constantTimeEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header) return null;
  const match = /^Bearer (\S+)$/.exec(header);
  return match ? match[1]! : null;
}

// Counts one request against the code's hourly window. Returns false when over the limit.
async function consumeBudget(db: D1Database, twinCode: string, now: Date, limit: number): Promise<boolean> {
  const windowStart = now.toISOString().slice(0, RATE_WINDOW_LENGTH);
  const [counted] = await db.batch<{ count: number }>([
    db
      .prepare(
        'INSERT INTO rate_limit (twin_code, window_start, count) VALUES (?, ?, 1) ON CONFLICT (twin_code, window_start) DO UPDATE SET count = count + 1 RETURNING count'
      )
      .bind(twinCode, windowStart),
    db.prepare('DELETE FROM rate_limit WHERE window_start < ?').bind(windowStart)
  ]);
  return (counted!.results[0]?.count ?? 0) <= limit;
}

// Order: unknown code (404), then token (401, costs no budget), then rate limit (429).
export async function authenticate(
  request: Request,
  db: D1Database,
  twinCode: string,
  now: Date,
  limit: number
): Promise<SubmissionRow> {
  if (!TWIN_CODE_PATTERN.test(twinCode)) throw new HttpError('not_found', 'No such submission.');
  const row = await db
    .prepare(`SELECT ${SUBMISSION_COLUMNS} FROM submissions WHERE twin_code = ?`)
    .bind(twinCode)
    .first<SubmissionRow>();
  if (!row) throw new HttpError('not_found', 'No such submission.');
  const presented = bearerToken(request);
  const presentedHash = await sha256Hex(presented ?? '');
  if (!presented || !constantTimeEqual(presentedHash, row.token_hash)) {
    throw new HttpError('unauthorized', 'Missing or wrong token.');
  }
  if (!(await consumeBudget(db, twinCode, now, limit))) {
    throw new HttpError('rate_limited', 'Too many requests for this code. Try again later.');
  }
  return row;
}
