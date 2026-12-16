# Builder Recap: verification log

Instance: a ServiceNow developer instance, release Australia patch 5. Probes were read-only background scripts. Probe scripts are not kept in the repo.

**Read V5 first.** V1 to V4 describe the global update tables as measured from a global background script. The scoped app cannot read them (V5), so the shipped analyzer reads `sys_metadata` instead. V1 to V4 stay because they explain why that source was the first choice and what the numbers look like.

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

## V5: read access from the app scope (done, changed the design)

- **`sys_update_version` and `sys_update_xml` cannot be read from a scoped app**, even with an allowed `CrossScopePrivilege` record. Reads are refused by the platform's cross-scope policy for these tables.
- **`sys_metadata` can be read** with a privilege record, and it carries the last updater (`sys_updated_by`), the creator (`sys_created_by`), the timestamps and `sys_class_name`.
- **Decision:** the analyzer reads `sys_metadata` and classifies by `sys_class_name` with the longest-prefix taxonomy. See `docs/DECISIONS.md` ("Data source").
- **Consequence for counting:** `sys_metadata` holds one row per record, so the unit is the **record-day** (one record touched on one day by one person), not raw saves. Activity minutes (distinct minutes with a touch) feed the rhythm buckets. Both are explained in the README.
- The app ships 11 read privilege records (`sys_metadata`, `sys_scope`, `sys_update_set`, `sys_upgrade_history` (added later for the admin cutoff), `sys_script`, `sys_script_include`, `sys_script_client`, `sysauto_script`, `sys_ui_action`, `sysevent_queue`, `sysevent_register`). Of these, `sysevent_queue` and `sysevent_register` stay unreadable from the scope, so preflight does not read them (see V11).
- `now-sdk` generates only one privilege record from a loop, so they are written out one by one.

## V6: Restricted Caller Access (partial)

- The analyzer needs none: it reads through ordinary cross-scope privilege records, which ship in the package.
- Whether RCA records can be packaged was not needed, so it was not pursued. If a customer instance enforces RCA for a table, preflight reports the failing table and says what to allow.

## V7: outbound headers (open)

Not yet run. Procedure: deploy the dev Worker with a temporary handler that returns the incoming header names (names only, no values), call it once with `sn_ws.RESTMessageV2` from the app, record the names here, then redeploy without the handler. The Worker never reads headers other than `Authorization` in its shipped form, so nothing is stored either way. The README states that the instance's HTTP client adds its own standard headers and the Worker ignores them.

## V8: custom table licensing (done)

Confirmed: tables in the app's scope **do count** toward a customer's custom table entitlement when installed via update set. The app has exactly one table, and the README, install notes and How it works page say so upfront. The app is meant for dev instances.

## V9: uninstall steps (done)

Run on a fresh developer instance. "Delete shared data" removed the entry from the matching service and stopped sharing. The app did not remove itself: the application record still had to be deleted by hand. The in-app guide and the README say so.

## V10: React UI Page, fonts, PNG export, graph library (done)

- The pinned SDK builds a React UI Page. `.woff2` files referenced from CSS `@font-face` are bundled as assets, so no base64 fallback is needed.
- `d3-force` bundles normally. Cards are drawn on a 2D canvas and exported with `canvas.toBlob`; the page waits for the bundled fonts (`document.fonts.load`) before drawing so the PNG never falls back to a system font.
- Card rendering is tested in Node with `@napi-rs/canvas` (all 9 card types, both formats).
- Not yet checked in a real browser on the instance: that is on the maintainer's test steps.

## V11: stage chaining (done)

- A custom sequential `sysevent_queue`, a registered event and a Script Action work together in a scoped app. Each stage runs in its own transaction and queues the next one.
- The Script Action runs as `system`, so the run record carries the user and the engine impersonates nothing.
- A Script Action that throws is still marked processed, so the engine catches errors itself and records `failed` with a purge date.
- `now-sdk install` did **not** create the `sysevent_queue` row from the package on the verification instance (the queue record sits in the package's `unload` folder). It was created by hand there. Preflight reports a missing queue with the exact fix, and `docs/PDI-TEST.md` checks what an update-set install does.
- The app cannot read `sysevent` tables, so preflight verifies the queue by firing a `ping` event and watching an app property.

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

## V13: decrypting a Password2 field in scope (done)

A scoped app can write and decrypt its own Password (2 Way Encrypted) field. The token is stored this way and read only by the owner's ACL.

## V14: font licenses (done)

Unbounded and JetBrains Mono are both SIL Open Font License 1.1, which allows bundling and redistribution. Latin and Latin Extended subsets of regular and bold are bundled in `instance-app/src/client/fonts/`. The README carries the license notice.

## V15: install on a different vendor prefix (done)

The release XML (from the GitHub release, no local build) was imported, previewed and committed on a fresh developer instance with a different vendor prefix. The install worked, and a full recap, share, match and PNG download completed there. The app's own queue is not shipped: the app uses the default event queue, which worked.

## V16: Now SDK version (done)

4.14.4 is the latest stable release (npm, 2026-12-04). Pinned. Re-check before packaging a release.

## V17: scope name (partial)

- No `sys_scope` starting with `x_snc_bldrec` on this instance.
- `x_snc_bldrecap` is 14 characters, under the 18 character scope limit.
- Open: a Store search.

## V18: SDK-deployed work (done)

- **Yes, credited.** `now-sdk install` writes records that show up as the installing developer's updates. One developer's top 2026 classes include `sys_ux_lib_asset`, `sys_module` package files and `sys_ui_page`.
- **But inflated:** each install re-saves every file of the app. With record-days as the unit, a deploy counts once per record per day, which keeps the inflation modest. Documented as a known limit.

## V19: oldest supported release (partial)

Tested on Australia and Brazil. Older releases were not tested, because no older instance was available. They are expected to work, but that is an expectation, not a finding. The `x_snc_bldrecap.min_release_family` property is `Australia` (oldest tested family), and preflight passes anything older with a note (no warning, no block).

## V20: production flag (partial)

- `glide.installation.production` exists and is `false` on this instance.
- Open: confirm it reads `true` on a production instance. Until then preflight shows the production warning when it reads `true` and treats the flag as advisory.

## Noise found during verification

- A background job saved `mb_dashboard_stats` every 10 minutes **as `admin`**: 8,640 version rows in November. On a PDI, where the developer usually is `admin`, this would land in their recap. `mb_` (MetricBase) is on the ignore list, along with `sys_metadata_delete` and runtime-created privilege records.
- `system` created 35,512 of 44,480 November version rows (upgrades, plugins). Attribution by user name excludes them.

## PDI admin noise (done)

Measured on 2026-12-15 on a developer instance (PDI) where nothing was built (Builder Recap was installed, run and deleted a few times), so every row is noise. Rows are `sys_metadata` with `sys_updated_by=admin` in 2026, grouped by the class of `sys_package`:

| Package | Rows |
|---------|------|
| Plugin (`sys_plugins`) | 8,262 |
| Store app (`sys_store_app`) | 8,153 |
| Empty package (as REST shows it) | 738 |
| App developed on the instance (`sys_app`) | 350 |
| Global | 11 |

- 16,725 of 17,514 rows (96%) are shipped content, spread from January to September, matching release build dates rather than anything done on the PDI. Rows by `sys_created_by=admin` look the same (12,901 rows, at least 12,032 of them shipped).
- Of the 738 empty-package rows the filter keeps 401. The rest sit in Store app scopes, plus 149 Now Assist mapping rows whose package and dates the REST API hides through field ACLs; the database-level condition sees their real package and treats them as shipped.
- Most kept empty-package rows are out-of-box child records (Flow Designer inputs and outputs, dashboard migration scripts). They cannot be told apart from real work by package alone: on the verification instance, 13,059 of 77,594 non-admin 2026 rows (17%) have an empty package, including `sys_dictionary`. So empty packages are kept for everyone except `admin`.
- Filter levels against the 17,514 rows (Builder Recap's own 353 always excluded): `standard` keeps 437 and leaves out 16,725, `strict` keeps 36 and leaves out 17,126. Each adds up to the total. The 36 are mostly property records plus a handful of scripts.
- After the first update-set install and run on the PDI: the dot-walked conditions run fine from the app scope, with no read privilege on `sys_package`. The run showed September as the busiest month from the 36 leftovers, whose dates predate the PDI. The PDI's oldest `sys_upgrade_history` entry is from 2026-11-19, the image it was built from; with that as a cutoff, 4 records remain (property records and an ECC authorization policy from the days Builder Recap was installed).
- **Query gotcha:** a dot-walked `sys_package.sys_class_name!=...` also drops rows with an empty package. Keep and drop counts only add up to the total with explicit `ISEMPTY` alternatives.
- **Decision:** see DECISIONS, "Shipped content is left out for `admin`".

## Pending, summary

| ID | State |
|----|-------|
| V7 | open, procedure above |
| V9, V15 | done on a fresh developer instance |
| V19 | tested on Australia and Brazil; older releases untested, pass with a note |
| V17 | Store search outstanding |
| V20 | confirm on a production instance |
