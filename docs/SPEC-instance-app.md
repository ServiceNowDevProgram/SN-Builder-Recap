# Builder Recap: instance app spec

> **Changes since this spec was written:** verification changed the data source (`sys_metadata`, record-days instead of saves, V5), the preflight ping and a few other details. `docs/DECISIONS.md` is the authority where it differs from the text below.

## 1. App basics

- **Created with:** Now SDK pinned to `4.14.4` (latest stable on 2026-12-07, V16), template `typescript.react` (V10). Re-check for a newer stable release before packaging.
- **Supported releases:** tested on Australia and Brazil. Older releases are expected to work (React UI Page, ES2021 server scripts) but are untested, and preflight passes them with a note (V19). "Any instance" means any instance on a tested release, plus older ones at the user's own risk.
- **Scope:** `x_snc_bldrecap`, or whatever prefix the verification instance produces. The scope is never referenced in payload logic.
- **Name and UI:** the app is named "Builder Recap". The UI shows "Builder Recap {year}".
- **Distribution:** an update set XML via `now-sdk pack` on GitHub releases. The source is published for SDK users, with a README note that they can change the scope in `now.config.json` before deploying.

## 2. Configuration (system properties)

| Property | Default | Purpose |
|----------|---------|---------|
| `x_snc_bldrecap.endpoint_url` | Worker URL | Matching service base URL |
| `x_snc_bldrecap.analysis_year` | `2026` | Analysis year, pinned per release so a recap run any time in 2027 still covers exactly 2026. Empty means the contract default (previous year during January, current year otherwise) |
| `x_snc_bldrecap.results_retention_days` | 30 | Days after `completed_at` before local results and payload are purged |
| `x_snc_bldrecap.min_saves_to_share` | 10 | Minimum activity before sharing |
| `x_snc_bldrecap.min_saves_per_era` | 10 | Minimum saves for a month to count as an era |
| `x_snc_bldrecap.max_script_records_scanned` | 2000 | Cap for code habit scans |
| `x_snc_bldrecap.max_scan_rows` | 50000 | Cap on version rows read by the `scan` stage per run |
| `x_snc_bldrecap.max_month_query_ms` | 5000 | If one month takes longer in `prepare`'s timing probe, `scan` switches to week chunks (V3) |
| `x_snc_bldrecap.request_timeout_ms` | 15000 | Outbound REST timeout |
| `x_snc_bldrecap.github_url` | repo URL | "How it works" link |
| `x_snc_bldrecap.share_url` | short link to the project | added to the pre-written post text; empty leaves it out |
| `x_snc_bldrecap.shipped_content_filter` | `admin` | Leave out shipped content: `admin` (only for the `admin` account), `always` (plugin and Store app records for everyone), or `off`. Records with no package are left out for `admin` only |

## 3. The one table: `x_snc_bldrecap_run`

There's one record per user per year. A re-run overwrites that record.

| Field | Type | Notes |
|-------|------|-------|
| `user` | Reference sys_user | Owner |
| `year` | Integer | |
| `status` | Choice | `queued`, `running`, `complete`, `failed`, `cancelled`, `purged` |
| `current_stage` | String | Stage id |
| `progress_percent` | Integer | 0 to 100 |
| `stage_log` | String (large) | JSON array of `{ stageId, status, startedAt, finishedAt, teaser }` |
| `results` | String (large) | Aggregates only: counts, proportions, buckets, genre ids, monthly eras, archetype id. No record names, no update set names, no script text. Top tracks are stored as update record `name` keys (for example `sys_script_<sys_id>`) and resolved to display names live when the story is viewed |
| `payload` | String (large) | The exact JSON that will be or was shared |
| `purge_after` | Date/Time | `completed_at` plus `results_retention_days` |
| `share_opt_in` | True/False | |
| `twin_code` | String | From the Worker |
| `share_token` | Password (2 Way Encrypted) | From the Worker (V13) |
| `last_match` | String (large) | Last `match` object |
| `last_match_checked_at` | Date/Time | |
| `error_message` | String | Human-readable failure reason |
| `started_at`, `completed_at` | Date/Time | |

- **Size limits:** set max lengths based on real result sizes measured on the verification instance.
- **ACLs:** a user can only read and write their own record. Admins can read records, and the landing page and "How it works" page both say so plainly. Only the owner can decrypt `share_token`.
- **Why minimize:** on a customer instance this record is a profile of one employee's working hours and habits. Keeping only aggregates and purging them on a schedule is what keeps the app acceptable to admins and works councils.
- **Purge:** a daily Scheduled Script, `Builder Recap: purge expired results`, clears `results`, `payload`, `stage_log` and `last_match` on records past `purge_after`, and sets `status` to `purged`. It keeps `user`, `year`, `share_opt_in`, `twin_code` and `share_token`, so match checks, the visibility toggle and deletion still work. The story then offers "Run it again" instead. Add `purged` to the `status` choices.
- **Field names in results:** the story resolves top-track names live, so a deleted record shows as "a record that no longer exists". Code habit stats hold counts and lengths only.

## 4. Preflight

This runs before the first analysis and from a "Run checks again" button. Each check shows pass, warn or fail, plus fix guidance.

| Check | How | Fix guidance |
|-------|-----|--------------|
| Table read access | A limited GlideRecord query per target table, catching cross-scope and RCA errors | Deep link to the app's `sys_scope_privilege` records or the RCA list, with step-by-step text. One-click fix only if V5/V6 show the app can do it safely. |
| Outbound REST | `GET /v1/health` | The exact error text, plus a note that outbound REST may be blocked by instance policy |
| Schema compatibility | Payload `schemaVersion` is in the health response | "Update the app" message |
| Background processing | Queue a no-op stage event on the app's queue and wait for it to complete | Guidance if events aren't processed |
| Instance type | A production flag property if one exists (V20), otherwise the instance name containing "dev", "test" or "sandbox". Shown locally only | On production: a clear warning that this profiles your activity on a shared instance and is best run on dev. Never blocking |
| Release | The instance's release family against the oldest tested family (V19) | Never blocks or warns: a pass with the note "tested on Australia and newer, older releases untested" |
| Running as `admin` | The current user's `user_name` is `admin` | Warning: background jobs also save as `admin`, so a few of their saves can end up in your recap. A personal user account gives a cleaner result. Never blocking |

The target tables are `sys_metadata`, `sys_update_set` and every class table read in the code habit and flow stages.

## 5. Stage engine

- **Script include:** `BuilderRecapRunner` with `start()`, `cancel()` and `resume()`.
- **Stage chaining:** each stage is a function in `BuilderRecapStages`. Event `x_snc_bldrecap.run_stage` triggers Script Action `Builder Recap: run stage` (V11). It runs one stage, writes progress and the stage log, then queues the next stage.
- **Own queue:** the event is registered on a custom, sequential `sysevent_queue` owned by the app (`x_snc_bldrecap.runner`), never the default queue. A slow stage then can't delay other apps' events (email, notifications), and only one stage runs at a time across the instance. Query `sysevent_queue` before naming it.
- **Who the run is for:** Script Actions run as `system`, so the run record's sys_id goes in `parm1` and the stage reads the user from the record. The Scripted REST API that starts a run takes the user from the session (`gs.getUserID()`), never from a request parameter, so nobody can analyze someone else.
- **Index gate (V3):** month chunking only helps if the date and author fields are indexed. If V3 shows a one-month query on a large instance scanning the whole table, chunking switches to a key that is indexed (decided in V3), and this spec is updated before the analyzer is built.
- **Cancel:** the Script Action checks `status === 'cancelled'` before starting any stage.
- **Failure:** a failure marks the run `failed`, stores the error, and keeps completed stage results. "Resume" restarts from the failed stage.
- **Stage size:** every stage processes month chunks and should stay well under transaction limits (V11). A stage that needs more work re-queues itself with a cursor, for example the next month.

Stages:

| Stage id | Work | Teaser example |
|----------|------|----------------|
| `prepare` | Window, user, property snapshot | "Locating your year. It was here a second ago." |
| `scan` | Per month, iterate the user's version rows with GlideRecord, reading only `name`, `application` and `sys_created_on`, capped by `x_snc_bldrecap.max_scan_rows`. Drop ignored classes, classify by the contract's longest-prefix rule, and aggregate in memory: raw saves, record-days per genre and per place family, record-days per month (eras), activity minutes per hour and weekday bucket in the user's timezone, and raw saves per record `name` (top tracks). One pass feeds every row-based stat; `addTrend` isn't used (V4) | "You saved things 1,284 times. Some of them twice on purpose." / "Mostly global. Bold." / "Friday afternoons seem to be your thing. Interesting choice." |
| `code_habits` | Scan scripts the user created in the window, capped by `max_script_records_scanned`: longest script, counts of `current.update()` in Business Rules and `gs.log(` across scripts, with string matching only. Stores counts and lengths, never script text. Skipped with a friendly note when the user wrote no scripts | "3 current.update() calls in Business Rules. We won't tell." |
| `low_code` | Flows and subflows created, average steps per flow, subflows reused by other flows, decision tables created, playbooks created, UI Builder pages created, AI agents created, ATF tests created, and flows created vs scripts created | "Tests written: 0. Confidence: infinite." |
| `update_sets` | Update sets the user created, plus the count matching `/test|asdf|fix|temp/i`. Stores counts only | "4 update sets named 'test'. Classic." |
| `assemble` | Compute eras and archetype, build `results` and `payload`, validate the payload against the schema | "Adding it all up. Carry the one." |

- **Eras:** for each month with at least `x_snc_bldrecap.min_saves_per_era` record-days (default 10), the era is that month's top genre. Consecutive months with the same genre merge into one era ("March to May: your Flow-fi era"). Months below the minimum are "quiet months". Local only, never sent.
- **Archetype:** one label per user, picked by the first matching rule in `instance-app/src/config/archetypes.json`. Local only, never sent. The rules use only the proportions already computed. Initial set, thresholds in the JSON file:

| id | Label | Rule |
|----|-------|------|
| `night_owl` | Night Owl | hour buckets `20-24` + `00-04` at least 35% |
| `early_bird` | Early Bird | hour bucket `04-08` at least 20% |
| `weekend_warrior` | Weekend Warrior | Saturday + Sunday at least 20% |
| `one_genre_wonder` | One-Genre Wonder | top genre at least 60% |
| `low_code_maestro` | Low-Code Maestro | low-code family (contract section 2) at least 60% |
| `script_purist` | Script Purist | pro-code family at least 70% |
| `genre_hopper` | Genre Hopper | at least 6 genres at 5% or more |
| `nine_to_fiver` | Nine-to-Fiver | `08-12` + `12-16` at least 70% and weekdays at least 95% |
| `steady_builder` | Steady Builder | fallback |

  Each archetype has a one-line description and two or three copy variants in the same file, written in the copy voice from section 10.

- **Attribution:** only version rows with `sys_created_by` equal to the user name are counted (V1). `sys_update_xml` isn't used for counts: it keeps only the last editor and loses 60 to 85% of saves (V2). Attribution excludes `system`, `maint` and plugin-authored records automatically.
- **PDI noise:** on a PDI the developer is usually `admin`, and background jobs running as `admin` save records too (V12 found MetricBase every 10 minutes). The ignore list removes the known ones, and record-days blunt the rest. The bigger noise is shipped content: plugin and Store app records keep the author and timestamps they were built with, which on a PDI is mostly `admin` and spread across the year. For `admin` (property `shipped_content_filter`), `scan`, `low_code` and `code_habits` leave out records whose package is a plugin or Store app, whose scope is a Store app, or that have no package, and anything dated before the instance was set up (oldest `sys_upgrade_history` entry, read in `prepare`). The summary slide states how many were left out, How it works explains why, and a run that finds nothing says so on the landing screen. Builder Recap's own scope is left out for everyone: installing it is not building it.
- **SDK-deployed work (V18):** `now-sdk install` does create version rows credited to the developer, but each install re-saves every file. Record-days keep a daily deploy habit from swamping the mix. The SDK's own classes are mapped: `sys_ux_lib_asset` and `sys_ui_page` to `ui_punk`, `sys_module` to `si_jazz`.
- **What the instance remembers:** history covers only this instance. PDIs get reclaimed and dev instances get cloned over, which erases it. The landing copy says the recap covers "what this instance remembers about your year".
- **Teasers:** teaser numbers come from completed stages, so the waiting screen shows real data.

## 6. Payload builder

- **Function:** `BuilderRecapPayloadBuilder.build(results)` maps results to the contract shape using whitelisted keys only.
- **Tests:** unit tests assert that the payload validates against `payload.schema.json`, and that given results containing a fake scope `x_acme_payroll`, a fake record name and a fake user name, none of those strings appear anywhere in the serialized payload.
- **Visibility flag:** `visibility.showCodeInConstellations` comes from the user's toggle, which defaults to true.
- **Single source:** the payload stored in `payload` is exactly the string that gets sent. It isn't rebuilt at send time.

## 7. Outbound calls

- **Client:** `sn_ws.RESTMessageV2`, inline, with the endpoint from the property.
- **Headers:** set only `Content-Type`, `Accept` and `Authorization`, the last one when required. Results from V7 decide whether anything else needs handling, and get documented in "How it works".
- **Failures:** on failure, show the HTTP status and the Worker's error message. Never fail silently.

## 8. UI (React UI Page)

These are screens, not tabs. Navigation feels like a story, with a persistent menu for "How it works" and "Your data".

1. **Landing**
   - What Builder Recap is, in three short sentences.
   - Start button.
   - Privacy summary in plain language, including that admins can read your local results and that they're deleted after `results_retention_days` days.
   - "This app adds 1 custom table" note.
   - "Covers what this instance remembers about your year" note.
2. **Preflight:** the check list from section 4.
3. **Progress**
   - A stage list with live status and teasers as they arrive.
   - A cancel button.
   - "You can close this tab. We'll keep working." with the last updated time.
   - Polls a Scripted REST API in the app scope every few seconds.
4. **Story:** a tap-through card sequence.
   - Intro
   - Total saves
   - Top genre, with the second genre as "but you've been experimenting with..."
   - Crowd comparison, only for users who shared and only when `match.crowd` is not null: "Top 4% in Business Rule Metal: you spend more of your year on it than about 96% of the pool". Otherwise the card is left out, and the genre tribe count appears on the Match screen instead.
   - Eras: the year as a timeline of genre eras and quiet months
   - Place
   - Rhythm
   - Archetype: the label, its one-liner, and the two stats that earned it
   - Top track, shown by type and save count with the name visible on screen only
   - Code habits (skipped when there are no scripts)
   - Low-code: flows vs scripts, steps per flow, subflow reuse, decision tables, UI Builder pages, AI agents
   - Tests
   - Update set naming
   - Outro
5. **Share**
   - The opt-in explanation.
   - "Review exactly what we send": collapsed JSON with a plain-language annotation per field.
   - A "Show my code in others' constellations" toggle, on by default. One line explains that codes aren't linked to them unless they post theirs publicly.
   - Send button.
   - Below the minimum activity, sharing is disabled with an explanation.
6. **Match**
   - Closest match code, similarity percentage and genre.
   - The "new closest match" note when it changed.
   - A "Check again" button.
   - Genre tribe count.
   - A Twinsies! reveal with its own celebratory card, shown once on first view and then as a badge.
   - When the match is mutual but not locked yet, explain why using `match.twinsiesRule` (similarity below the floor, or pool still too small). Never hardcode the numbers.
   - Text pointing to the Community thread for finding your match by code.
7. **Constellation**
   - A force-directed graph of the user's cluster, with nodes colored by genre and the user's own node highlighted.
   - Twinsies edges are drawn distinctly.
   - Hidden people appear as unlabeled dots.
   - Tapping a visible node shows its code and genre.
   - A short line explains the idea: "Everyone points to their closest match. Follow the arrows and every group ends in a pair."
   - When the user is alone, show their genre tribe count instead of an empty graph.
8. **How it works**
   - Methodology at a high level.
   - What's analyzed and what isn't, including "no syslog, ever".
   - What stays local, what gets sent, and what the Worker stores.
   - The admin visibility note.
   - The table count.
   - GitHub link.
9. **Your data**
   - Delete shared data, which calls DELETE and clears the code and token.
   - Copy token backup.
   - The constellation visibility toggle, which calls PATCH `/visibility`, so it works after a purge.
   - Delete local results now, and when the automatic purge will happen.
   - The uninstall guide (V9), opening with "Delete your shared data first."

On reopen: if a complete run exists and the user shared, the app automatically calls the match and constellation endpoints and goes straight to Story, with a Match badge.

## 9. Cards and post text

- **Rendering:** cards are rendered in the browser to PNG with a bundled library (V10). There's no server rendering.
- **Card types:** summary, top genre, archetype, eras, crowd comparison (only when available), top track, closest match, constellation and Twinsies!. The constellation card shows the graph shape without any codes except the user's own.
- **Formats:** every card exports as 1080x1920 (9:16, stories) and 1080x1080 (1:1, LinkedIn).
- **Card content rules:**
  - Never include record names, custom table names, scope names, instance names or user names.
  - Do include the year, genres, percentages, bucketed counts and the twin code if one exists.
- **Post text:**
  - Up to three variants per card type.
  - Copied to the clipboard and editable before posting.
  - Written in the maintainer's voice: witty, no hashtag soup. One fixed set of five hashtags: #ServiceNow #BuilderRecap #ServiceNowDeveloper #ServiceNowDev #ServiceNowCommunity.
- **Design:**
  - All design tokens live in one file: colors, type scale, spacing and motion.
  - **Direction:** references only, not prescriptive. The base is the maintainer's developer sub-brand trial deck: near-black backgrounds, acid green and violet as the two signal colors, soft fluid glow gradients between them, thin HUD corner brackets, mono labels in small caps with `//` and `[ ]` markers, and chips for states (filled, outlined, glowing). Story and share cards push further toward the acid poster moodboard: dither and halftone textures, pixel or bitmap display type for big numbers, scanlines, barcodes and coordinate-style microtext, wireframe globes and grids.
  - **Naming:** the trial deck is unofficial. Never use its names or titles in code, tokens, copy or docs, and don't put company logos on cards.
  - **Palette:** derived from the trial deck (black, acid green, violet, a pale lilac, a lime accent). Exact values come from the maintainer; until then, tokens hold close approximations, marked as placeholders.
  - **Genre colors:** each of the 18 genres gets a color for the constellation and cards, picked from the same palette family, and checked for contrast on black.
  - Unbounded and JetBrains Mono are bundled locally (V14). No external font loading; React UI Pages forbid CDNs. If the SDK bundler can't ship `.woff2` files (V10), inline them as base64 `@font-face` in CSS, subset to Latin and Latin Extended to keep the size down. The PNG exporter must embed the same fonts so cards don't fall back to system fonts.
  - Support `prefers-reduced-motion`.

## 10. Copy guidance

- Short, observational, slightly sarcastic, never mean about the user's code.
- Self-aware about the platform ("Global scope. We've all been there.").
- No em dashes, no marketing words ("unlock", "supercharge", "seamless").
- Privacy copy is plain and literal. No jokes in privacy text.

## 11. Acceptance criteria

- **Runs cleanly:** a full run on the verification instance completes without blocking other users, every stage stays within limits, and timings are recorded in `docs/VERIFICATION.md`.
- **Survives interruption:** cancel, failure and resume all work, and closing the tab mid-run doesn't lose progress.
- **No leaks:** payload leak tests pass, and the shared payload matches the reviewed JSON byte for byte.
- **Fresh install:** installing the update set on a fresh PDI with a different vendor prefix works, preflight passes, or every failure shows actionable guidance.
- **Visibility toggle works:** switching it off makes the user's code null in other users' constellation responses.
- **Data controls work:** delete shared data, followed by a match call, returns 404 and the UI handles it.
- **Purge works:** a record past `purge_after` loses its results and payload, keeps its twin code and token, and the visibility toggle and match check still work.
- **No names stored:** after a full run, `results` contains no record names, update set names or script text (asserted by a test with planted names).
- **Default queue untouched:** a full run puts no events on the default queue.
