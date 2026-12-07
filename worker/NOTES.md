# Worker notes

Judgment calls and operational notes for the maintainer. Spec: `docs/SPEC-worker.md`, `docs/CONTRACT.md`.

## Commands

```
npm install
npm test                 # vitest in the Workers runtime (real D1 via miniflare)
npm run typecheck
npm run migrate:local    # local dev D1
npm run seed -- --target dev [--count 300] [--remote] [--dry-run]
npm run dev
npm run deploy:dev
npm run deploy:prod
```

## Test setup

`vitest` with `@cloudflare/vitest-plugin` (the renamed successor of `@cloudflare/vitest-pool-workers`, which is deprecated). Tests run inside workerd with a real D1 binding from miniflare, and call `handleRequest(request, env, deps)` directly. `deps` injects the RNG (forced twin code collisions) and the clock (rate limit windows). Config values are overridden per call by passing a modified `env`.

## Contract reuse

The Worker imports `contract/*.json` and `contract/src/*.js` directly (`src/contract.ts`). Nothing is copied or forked. wrangler's bundler resolves them (checked with `wrangler deploy --dry-run`). `tsconfig.json` uses `allowJs` so the JS modules are typed by inference.

## Privacy

- Reads only the body and `Authorization`. The body size limit is enforced while streaming, so `Content-Length` is never read either, and `Content-Type` is ignored.
- No `console.*` in `src/`. Observability is disabled in `wrangler.toml` for the top level and for both environments (wrangler does not inherit it). No `logpush`, no `head_sampling_rate`, no `[observability.logs]`.
- No CORS headers and no `OPTIONS` handling.
- The raw payload is discarded after validation. Stored: `build_json` (as submitted, unweighted), `vector_json`, `top_build_genre`, `show_code`, `schema_version`, `year`. `appVersion`, `summary.*` other than the top genre, and everything else are dropped. A test dumps every table and asserts this.
- Validation error messages list schema paths, never submitted values. Unknown field names are removed from the path, because a key name is attacker-chosen text.

## Rate limiting

Per twin code, 30 authenticated requests per hour (`AUTH_REQUESTS_PER_HOUR`), stored in a second table `rate_limit (twin_code, window_start, count)` (migration `0002_rate_limit.sql`). `window_start` is the UTC hour (`2026-12-07T10`). One `INSERT ... ON CONFLICT DO UPDATE ... RETURNING count` per request, batched with a delete of older windows, so old rows are cleaned opportunistically. Chosen over Cloudflare's rate limiting binding because that binding is keyed by an arbitrary string with per-location counters and a 10 or 60 second period only, so it cannot express "per hour per code".

Order of checks: malformed or unknown code (404), then token (401), then budget (429). A wrong or missing token returns 401 and consumes **no** budget at all, so a stranger who knows a code cannot lock the owner out. Tokens are 256 bits, so unthrottled guessing is not a practical concern. Rows for a code are deleted with the submission.

POST abuse limiting is not implemented in the Worker: it has no twin code yet and must not use IPs. Add a Cloudflare WAF rate limiting rule on `POST /v1/submissions` in the dashboard, which acts in Cloudflare's layer without the Worker seeing or storing anything.

## Matching decisions

- **Pool size** is the number of rows in the year, including the caller. `poolSize` in the response, the Twinsies minimum, the crowd minimum and the crowd percentage all use that one number. `genreTribeCount` excludes the caller; the crowd genre minimum includes the caller (spec).
- **Similarity percent** is `round(cosine * 100)`; the lock floor compares the rounded percent.
- **Tie-break:** equal cosine goes to the earliest `created_at`, then to the lexically smaller twin code (deterministic).
- **`closest_changed`** means "changed since the owner was last told". It is set on other rows when their closest code changes, and cleared whenever a response that contains `match` reports it (GET match, and also POST and PUT, which return `match` too). The caller's own change during their own POST or PUT is reported in that response directly and not persisted.
- **Recompute rules.** PUT recomputes every row whose closest was the updated entry against the whole pool. DELETE does the same for rows that pointed at the deleted code (flag set, `closest_code` becomes null if nobody is left) and then runs the lock check for them.
- **Locked rows** keep their `closest_*` fields updating, and stay in the pool.
- **Lazy lock** on GET match uses two light queries (the caller's closest row and a COUNT), not a pool load.
- **Writes** go in one D1 batch. If a pathological write set exceeds 400 statements it is split into several batches (`WRITE_BATCH_SIZE`); each batch is still atomic.
- **Crowd** is computed in SQL (`json_extract(build_json, '$.<genre>') > caller share`), one COUNT, only when both minimums are met.
- **Timestamps:** `created_at`/`updated_at` are ISO with milliseconds (tie-break precision). `lockedAt` is ISO without milliseconds, as in the contract example.

## Hidden codes (UI note)

`closestMatch.twinCode` and `twinsies.twinCode` are **null** when that person has `show_code = 0`. `similarityPercent` and `topBuildGenre` are still returned for the closest match. When a Twinsie deleted their data (`partnerLeft: true`), their `twinCode` is also null: the row is gone, so their visibility choice cannot be checked, and the safe default is to hide. The UI must handle a null code (for example "your closest match prefers to stay unnamed").

## PUT

The year cannot change on PUT (`400 invalid_payload`), because the pool and every link are per year. A new year is a new POST with a new code. PUT replaces `build_json`, `vector_json`, `top_build_genre`, `show_code`, `schema_version` and keeps the twin code, token and any lock. The twin code word does not change when the top genre changes.

## Constellation

Breadth-first with one batched query pair per level (rows pointing at the frontier, rows the frontier points at), using `idx_closest`. Node order in the response is shuffled and ids are fresh random values, so neither order nor id correlates across requests. `truncated` is true only when an unvisited neighbour was actually left out by the cap.

## Spec observations

- SPEC-worker.md section 1 mentions a JSON Schema validator or zod; the contract's own `validatePayload` is used instead, as requested.
- `closest_changed` reset on POST/PUT is an extension of the spec (which only mentions GET match). It keeps the flag consistent.
- GET match is a "write" request (lazy lock, flag reset) but is rate limited like the rest; the app opens it once per open, well under 30/hour.
- Every POST and PUT reads the whole year pool (about 700 bytes per row). At 5,000 rows that is 5,000 D1 rows read per submission. Fine for D1 pricing at expected volume; revisit if the pool grows to tens of thousands.

## Performance (local miniflare, 5,000 synthetic rows, one year)

Measured by `test/performance.test.ts` (wall clock including local SQLite, not production D1 latency):

- POST `/v1/submissions` including matching: about 23 ms average, 29 ms max (5 runs)
- GET match including crowd comparison: about 5 ms
- GET constellation (13 nodes, cap 50): about 3 ms average

The test asserts generous 5 s upper bounds. Run `npx vitest run test/performance.test.ts --silent=false` to print the numbers.
