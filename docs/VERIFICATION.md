# Builder Recap: verification log

Instance: a developer instance, release Australia patch 5. All probes were read-only background scripts via `now-sdk exec` . Probe scripts are not kept in the repo.

Status: **done**, **partial** (answered here, needs a follow-up elsewhere), **open**.

## V1: `sys_update_version` as the primary source (done)

- **Every save:** yes. Each save of a tracked record writes a version row. Duplicate rows per save are rare: 56 of 7,180 rows for one developer, 84 of 15,422 for another (about 1%). Ignore them.
- **Author:** `sys_created_by` holds the user name of whoever saved.
- **Class in `name`:** yes, `<class>_<sys_id>` for most records. Exceptions confirmed: `sys_module` names encode scope and package file (`sys_module_x_snc_..._bom_json`), and dictionary and choice records use table and field names. Longest-prefix matching handles all of them. These names can contain scope and app names, so they never leave the classifier.
- **Scope:** `application` (reference to `sys_scope`). It's empty for some global records, so empty counts as `global`.
- **Other fields:** `type` (table label, localized, don't use), `state` (`current`, `previous`, `history`), `source_table`/`source` (the update set or app that captured it), `record_name`.
- **Volume on this instance:** 353,199 rows in total, 220,452 created in 2026, 44,480 in November 2026.

## V2: `sys_update_xml` as fallback (done)

- One row per record per update set, overwritten on each save, so it keeps only the last editor. For the same two developers in 2026 it holds 2,841 and 2,070 rows against 7,180 and 15,422 versions: the fallback loses 60 to 85% of saves.
- Its `table` column is empty in samples, so it gives no class shortcut.
- **Decision:** versions are the primary and only source for counts. The fallback isn't worth building; preflight fails with guidance if versions are unreadable.

## V3: indexes and timing (done, with a guard)

- `sys_index` lists **no explicit indexes** on either update table. Any platform-level indexes aren't visible from there.
- Timings on this instance (GlideAggregate, background script):

| Query | Rows | Time |
|-------|------|------|
| COUNT all versions | 353,199 | 300 ms |
| COUNT 2026 | 220,452 | 75 ms |
| COUNT November | 44,480 | 77 ms |
| COUNT November for one user | 8,766 | 220 ms |
| November grouped by creator | 5 groups | 226 ms |
| November for one user grouped by `name` | 6 groups | 1,166 ms |
| 2026 for one user grouped by `name` + `sys_created_on` | 15,262 groups | well within the 300 s exec limit |

- **Conclusion:** month chunking is fine at this scale. Customer dev instances can hold 10 times more. Guard: the `prepare` stage times one month for the user first. If it exceeds `x_snc_bldrecap.max_month_query_ms` (new property, default 5,000), the run switches to week chunks and the progress estimate says so.

## V4: rhythm buckets (done: `addTrend` rejected)

- `addTrend('sys_created_on', 'Hour')` with `setGroup(false)` returned a single bucket labelled `15/2026`, and `DayOfWeek` returned `3/2026`. Neither is usable as tested.
- The background script session timezone was `America/Los_Angeles` (the running user's), so trend buckets would depend on who runs the job anyway.
- **Decision:** the `scan` stage iterates the user's version rows per month with GlideRecord, reading only `name`, `application` and `sys_created_on`, capped by `x_snc_bldrecap.max_scan_rows` (default 50,000). Rhythm counts activity minutes, not raw saves. It takes the UTC epoch milliseconds and converts them to the user's `time_zone` in script. The busiest developer here has about 15,000 rows a year, well under the cap. Converting timezones in a scoped app is re-checked in the probe app.

## V5, V6: cross-scope read access and RCA (open)

Needs the scoped probe app.

## V7: outbound headers (open)

Needs the dev Worker.

## V8: custom table licensing (done)

Confirmed: tables in the app's scope **do count** toward a customer's custom table entitlement when installed via update set. Keep it to one table where possible; more tables are acceptable when needed, as long as the README, install notes and How it works page state the count upfront. The app is meant for dev instances, not production.

## V9: uninstall steps (open)

Needs a fresh PDI.

## V10: React UI Page, fonts, PNG export, graph library (open)

Needs the probe app. Known from SDK docs: React 18.2, CSS imported via ESM, no CSS Modules, no `@import`, no CDNs.

## V11: event chaining (open)

Needs the probe app.

## V12: taxonomy tables (done for this instance)

- 109 of 110 listed tables exist. `sys_ui_form_sections` doesn't exist: the correct name is `sys_ui_form_section`, which the contract already uses.
- AI tables confirmed: `sn_aia_agent`, `sn_aia_usecase`, `sn_aia_tool`, `sn_aia_agent_tool_m2m`, `sn_aia_team`, `sn_aia_agent_skill`. Now Assist Skill Kit: `sn_nowassist_skill_config` (plus `_var`, `_var_set`), `sys_generative_ai_config`, `sys_generative_ai_prompt_config`.
- **Real class mix:** the top 25 classes of two active developers showed classes the taxonomy missed. They're now covered by prefixes or listed classes:
  - Portal: `sp_carousel_slide`.
  - Navigation: `sys_app_module`.
  - Roles: `sys_ui_action_role`.
  - SDK-produced classes: `sys_ux_lib_asset`, `sys_ux_theme_asset`, `sys_module`.
  - Images: `db_image`.
  - AI: `sys_generative_ai_config`.
  - Noise to ignore: `sys_scope_privilege` (auto-created by runtime access tracking), `mb_dashboard_stats`.
- Optional plugins differ per instance, so missing tables are normal elsewhere: the classifier works on names and never needs the table to exist.

## V13: decrypting a Password2 field in scope (open)

Needs the probe app.

## V14: font licenses (open)

Can be done without an instance.

## V15: install on a different vendor prefix (open)

Needs a fresh PDI.

## V16: Now SDK version (done)

4.14.4 is the latest stable release (npm, 2026-12-04). Pinned.

## V17: scope name (partial)

- No `sys_scope` starting with `x_snc_bldrec` on this instance.
- `x_snc_bldrecap` is 14 characters, under the 18 character scope limit.
- Open: a Store search.

## V18: SDK-deployed work (done)

- **Yes, credited.** `now-sdk install` creates version rows credited to the developer who installs. One developer's top 2026 classes include `sys_ux_lib_asset` (653), `sys_module` package files (281 + 84 + 73) and `sys_ui_page` (912).
- **But inflated:** each install re-saves every file of the app, so one deploy can count as hundreds of saves. See the counting decision in the specs.

## V19: oldest supported release (open)

Needs a PDI on the oldest release family the developer portal offers.

## V20: production flag (partial)

- `glide.installation.production` exists and is `false` on this instance.
- Open: confirm it reads `true` on a production instance before relying on it alone. Until then, preflight combines it with the instance name hint.

## Noise found during verification

- A background job saved `mb_dashboard_stats` every 10 minutes **as `admin`**: 8,640 version rows in November. On a PDI, where the developer usually is `admin`, this would land in their recap. `mb_` (MetricBase) goes on the ignore list.
- `system` created 35,512 of 44,480 November rows (upgrades, plugins). Attribution by user name already excludes them.
