# Builder Recap: Worker spec

## 1. Stack

- **Runtime and storage:** Cloudflare Workers (TypeScript) and D1, on the maintainer's Workers Paid account.
- **Tooling:** wrangler for config and deploys.
- **Validation:** against `contract/payload.schema.json`. Use a small JSON Schema validator, or zod generated to match the schema. Whichever is chosen, the schema file stays the source of truth.
- **Dependencies:** no rendering libraries and no external services.

## 2. Privacy rules (enforced in code and config)

- **Read only what's needed:** the request body and the `Authorization` header. Ignore every other header, and never write IPs, headers or user agents to D1 or logs.
- **Logging off:** Workers observability and logs stay off in `wrangler.toml` (check the current config keys). The one exception is a temporary dev-only header dump for V7, removed afterwards with a note in `docs/VERIFICATION.md`.
- **No browser traffic:** CORS is not enabled. Only instance server-to-server calls are expected.
- **Reject unknown fields:** the schema uses `additionalProperties: false` everywhere.
- **README section:** "What the Worker stores", listing the D1 columns below and nothing else.

## 3. D1 schema

```sql
CREATE TABLE submissions (
  twin_code             TEXT PRIMARY KEY,
  token_hash            TEXT NOT NULL,
  schema_version        INTEGER NOT NULL,
  year                  INTEGER NOT NULL,
  build_json            TEXT NOT NULL,  -- unweighted build proportions, for crowd comparison
  vector_json           TEXT NOT NULL,
  top_build_genre       TEXT NOT NULL,
  show_code             INTEGER NOT NULL DEFAULT 1,
  closest_code          TEXT,
  closest_similarity    REAL,
  closest_changed       INTEGER NOT NULL DEFAULT 0,
  twinsies_code         TEXT,
  twinsies_locked_at    TEXT,
  twinsies_partner_left INTEGER NOT NULL DEFAULT 0,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
);
CREATE INDEX idx_year_genre ON submissions (year, top_build_genre);
CREATE INDEX idx_year ON submissions (year);
CREATE INDEX idx_closest ON submissions (closest_code);
CREATE INDEX idx_twinsies ON submissions (twinsies_code);
```

Migrations live in `worker/migrations/`.

The raw payload is **not stored**. It's validated, turned into `build_json`, `vector_json`, `top_build_genre` and `show_code`, and then discarded. Store only what matching, crowd comparison and constellations need.

## 3a. Config (`wrangler.toml` vars)

| Var | Default | Purpose |
|-----|---------|---------|
| `TWINSIES_MIN_SIMILARITY_PERCENT` | 75 | Lock floor |
| `TWINSIES_MIN_POOL_SIZE` | 50 | Pool size before any pair can lock |
| `CROWD_MIN_POOL_SIZE` | 50 | Pool size before crowd comparison is returned |
| `CROWD_MIN_GENRE_SIZE` | 10 | People with the same top genre, caller included |
| `CONSTELLATION_MAX_NODES` | 50 | Constellation cap |
| `CONSTELLATION_NEAR_LINKS` | 2 | Extra next-closest people each cluster member links to (0 turns looser links off) |
| `CONSTELLATION_NEAR_DEPTH` | 2 | How many rounds the looser links expand the cluster |
| `AUTH_REQUESTS_PER_HOUR` | 30 | Per twin code rate limit |

## 4. Endpoints

These are the endpoints from `CONTRACT.md` section 7:

- **POST:** validate, compute the vector (contract section 5), generate a twin code (retry on PK collision, max 5) and a token, store the token hash, run matching, and return `201`.
- **PUT:** authenticate, validate, replace the payload and vector, re-run matching for this entry, and return the match. The twin code doesn't change, and locked Twinsies stay locked.
- **GET match:** authenticate, run the lazy lock check (section 5, step 4) for the caller, compute `crowd` (section 5a), return the match, then reset `closest_changed` to 0 after reading.
- **PATCH visibility:** authenticate, validate the body, update `show_code`, return `204`. No re-matching, because visibility doesn't change the vector.
- **DELETE:**
  - Authenticate, then delete the row.
  - Any rows whose `twinsies_code` points to the deleted code get `twinsies_partner_left = 1`. Their lock stays intact as a memory of better times, and the UI says "Your Twinsie left the pool."
  - Any rows whose `closest_code` points to it are recomputed.
- **GET constellation:**
  - Authenticate, then walk the cluster breadth-first.
  - Outgoing links come from `closest_code`. Incoming links come from rows with `closest_code` equal to the current node, which is what the index is for.
  - Stop at the node cap.
  - Generate fresh opaque node ids, null out `twinCode` for nodes with `show_code = 0` (never for the caller), and add `twinsies` edges for locked pairs within the result.
- **PUT** also updates `show_code` from `visibility.showCodeInConstellations`. The UI's standalone toggle uses PATCH instead, so it works even after the instance purged its local payload.
- **Health:** return `{ ok: true, schemaVersions: [...] }`.
- **Auth:** compare `SHA-256(token)` to `token_hash` with a constant-time comparison. A wrong or missing token returns `401`, and an unknown code returns `404`.

## 5. Matching

Brute force, deliberately. The pool is expected to be hundreds to low thousands, so a vector DB is unnecessary.

When an entry E is created or updated, within E's year:

1. **Load the pool:** load all other rows' `twin_code`, `vector_json`, `closest_code`, `closest_similarity` and `twinsies_code`.
2. **E's closest match:** the max cosine similarity, with ties broken by the earliest `created_at`. If it differs from E's stored closest, set `closest_changed = 1`.
3. **Update others:**
   - For every other row R whose stored `closest_similarity` is lower than `sim(R, E)`, or whose `closest_code` is null, set R's closest to E and `closest_changed = 1`.
   - On PUT, E's vector changed, so also recompute any R whose `closest_code` was E.
4. **Twinsies:** lock E and R to each other with `twinsies_locked_at = now` only when the contract's lock rule holds: E's closest is R, R's closest is E, `round(sim * 100) >= TWINSIES_MIN_SIMILARITY_PERCENT`, the year's pool size is at least `TWINSIES_MIN_POOL_SIZE`, and neither has `twinsies_code` set. Run this check for E and for every row whose closest changed in this batch.
   - **Lazy check:** a mutual pair can become eligible later, when the pool grows past the minimum without either of them changing. So GET match runs the same check for the caller and their closest, and locks if it holds. Because the app re-checks on every open, eligible pairs lock the next time either of them opens the app.
5. **Write once:** write all changes in a single D1 batch.

- **Locks are permanent:** a locked pair never unlocks through matching. Locked rows stay in everyone else's candidate pool, and their `closest_*` fields keep updating normally.
- **Same person, two instances:** someone who shares from a PDI and a work instance can match, and lock with, themselves. Without identity there's no way to deduplicate. That's accepted, and the How it works page jokes about it.

## 5a. Crowd comparison

- **When:** computed on every response that returns `match`.
- **How:** take the caller's `top_build_genre` g. Count the year's pool (`poolSize`) and the rows with `top_build_genre = g` (the caller included). If either is below `CROWD_MIN_POOL_SIZE` or `CROWD_MIN_GENRE_SIZE`, return `crowd: null`. Otherwise read `build_json` for the year, count the rows whose share of g is strictly higher than the caller's, and return `topPercent = ceil((higher + 1) / poolSize * 100)`.
- **Cost:** one pass over the year's `build_json`, the same order as matching. Include it in the 5,000-row performance measurement.
- **Performance:** measure CPU time per submission, and per constellation request, at 5,000 synthetic rows in a test, and document both.

## 6. Rate limiting

- **Per twin code:** max 30 authenticated requests per hour, tracked by code. That's not personal data.
- **Creation abuse:** use Cloudflare's rate limiting binding for POST, if it's available on the account. Check current availability and config. Any IP-based limiting must happen in Cloudflare's layer without the Worker persisting IPs.

## 7. Tests

- **Validation:** schema accepts and rejects payloads correctly, including unknown fields, a bad sum, a bad enum or an extra string.
- **Similarity:** vector math: identical vectors give 100, and disjoint genre mixes give a low similarity.
- **Matching:**
  - Closest match updates for both new and existing rows.
  - Mutual matches lock as Twinsies only above the similarity floor and pool minimum. Locks persist through later submissions and PUTs.
  - A mutual pair below the pool minimum locks lazily on GET match once the pool reaches it.
  - A mutual pair below the similarity floor never locks.
- **Crowd:** null below either minimum. Ties count in the caller's favor. A sole leader gets `topPercent = ceil(100 / poolSize)`.
- **Visibility:** PATCH flips `show_code` and rejects unknown fields.
- **Storage:** no column or log holds the raw payload.
  - DELETE sets `partnerLeft` and recomputes the affected closest matches.
- **Security:** an unknown code returns 404. A wrong token returns 401 and consumes no rate budget beyond the one request.
- **Constellation:**
  - Correct cluster membership across both link directions.
  - The node cap and the `truncated` flag work.
  - Hidden codes are null for others but present for the caller.
  - Node ids differ between two identical requests.
  - Twinsies edges are included for locked pairs.
- **Twin codes:** collision retry, tested by forcing collisions with a seeded RNG.

## 8. Deploy

- **Environments:** `dev` (workers.dev subdomain) and `prod`, both in `wrangler.toml`. Production runs on its own workers.dev subdomain until a custom domain is chosen; the instance reads the URL from `x_snc_bldrecap.endpoint_url`, so swapping it later needs no app change.
- **Seeding:** a `seed` script inserts synthetic submissions into dev only, for UI testing of matches and Twinsies.
