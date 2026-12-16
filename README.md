<h1 align="center">Builder Recap</h1>

<p align="center"><b>Your year of building on ServiceNow, played back like a year-end music recap.</b><br>
18 made-up genres. One robot. Zero identifying data leaving your instance.</p>

<p align="center">
  <img src="docs/images/card-intro.jpg" width="19%" alt="Intro card">
  <img src="docs/images/card-genre.jpg" width="19%" alt="Top genre card with the robot wearing headphones">
  <img src="docs/images/card-rhythm.jpg" width="19%" alt="Rhythm card with hour and weekday bars">
  <img src="docs/images/card-twinsies.jpg" width="19%" alt="Twinsies card with two robots high-fiving">
  <img src="docs/images/card-constellation-big.jpg" width="19%" alt="Constellation card with a network of builders">
</p>
<p align="center"><sub>Cards rendered from synthetic test data. Every card downloads as a PNG, story (9:16) or square (1:1).</sub></p>

## The short version

- **What:** your 2026 on ServiceNow as a story of cards, sorted into made-up genres. Optional: find the builder who works most like you.
- **Install:** download `builder_recap_1_0_6.xml` from the [latest release](https://github.com/ServiceNowDevProgram/SN-Builder-Recap/releases/latest), import it in **Retrieved Update Sets**, Preview, Commit. Then open `/x_snc_bldrecap_recap.do`. [Step by step](#install).
- **Where:** a dev instance or PDI, not production. Adds **1 custom table**.
- **Run it as the account you build with.** On a PDI that is usually `admin`, and that's fine: records that came with the platform, plugins and Store apps are left out, so ServiceNow's work doesn't count as yours.
- **It covers 2026 only,** whenever you run it, and only what this instance remembers. If you built elsewhere, run it there.
- **Privacy:** the analysis runs on your instance. Nothing leaves unless you press share, and then only proportions you can read first. No names, no instance, no record names.
- **Uninstall:** [one section](#uninstall).

## What is this?

Builder Recap looks at which records you touched on your instance this year, files them into genres (Business Rule Metal, Flow-fi, UI Builder Techno, AI Agent Hyperpop...), and tells your story as a guided, auto-playing set of cards, starring a small robot who has opinions about your weekends.

If you want, it also finds the builder who works most like you. Your closest match, a **Twinsies!** lock when two people pick each other, and a **constellation** of everyone near you.

Pro-code and low-code builders are both first-class. This is for fun and for finding your people. It is not a productivity score, and it will not rank you against anyone.

## The experience

- **One guided flow.** Open the page, press start, and the recap plays: your year, top genre, eras, home turf, rhythm, archetype, top track, code habits, low-code, tests, update sets. A left sidebar lets you jump around, and auto-play can be switched off.
- **Sharing is a step inside the story,** after you have seen your numbers. You see exactly what would be sent (one click, collapsed by default), then opt in or skip. Skip, and the match chapters simply do not appear. Change your mind any time from the sidebar.
- **Cards you can post.** Pick a color (acid green, your genre color or violet), press share, and you get a PNG plus ready-to-paste post text. No LinkedIn integration, no tracking.
- **Matching.** Closest match with a similarity percentage, a crowd comparison ("top 4% of Business Rule Metal builders") once the pool is big enough, Twinsies for mutual matches, and a constellation of your neighbourhood.

<p align="center">
  <img src="docs/images/card-archetype.jpg" width="24%" alt="Archetype card">
  <img src="docs/images/card-toptrack.jpg" width="24%" alt="Top track card">
  <img src="docs/images/card-crowd.jpg" width="24%" alt="Crowd comparison card">
  <img src="docs/images/card-genre-square.jpg" width="24%" alt="Square format card">
</p>

## Privacy in one paragraph

Everything is analysed **on your instance**. Nothing leaves unless you press share, and then only a small JSON of proportions and buckets that you can read first: no names, emails, instance names, scope names, record names or sys_ids. The Worker rejects unknown fields, stores no IPs or headers, and renders nothing. We don't store anything that identifies you or your instance. Your twin code is a persistent pseudonym though, so if you post it next to your name, people can connect the two. Details, field by field, are [below](#what-is-sent).

## Status

The instance app, the Worker, the contract and the tests are built. The release update set was installed on a fresh developer instance with a different vendor prefix from the release XML, and a full recap, sharing, matching and uninstall were run there (V9, V15). Releases: tested on Australia and Brazil. Older releases are expected to work but are untested, and the in-app preflight passes them with a note.

## Two parts

1. **Instance app** (`instance-app/`): a scoped app built with the Now SDK. It analyses your year on the instance, in the background, and shows the result in a React UI Page.
2. **Worker** (`worker/`): a Cloudflare Worker with D1. It only does anything if you opt in to sharing. It receives proportions and buckets, matches people by working style, and returns match results. It renders nothing.

## Install

Builder Recap is a scoped app. Install it on a **development instance**, not production.

1. Download `builder_recap_1_0_6.xml` from the [latest release](https://github.com/ServiceNowDevProgram/SN-Builder-Recap/releases/latest). It is a normal update set file. No SDK needed.
2. Import it. The file is about 6.5 MB, so the upload and the preview can take a few minutes. That is normal. In the navigator type **Retrieved Update Sets** (under System Update Sets), open it, and click **Import Update Set from XML** (a link at the top of the list). Choose the file, click **Upload**.
3. You land on the list again. Open **Builder Recap 1.0.6**, which has the state "Loaded". Click **Preview Update Set** and wait for it to finish. It should report no problems. If it lists any, do not commit; open an issue with the text.
4. Click **Commit Update Set**. Wait for it to finish. It should end with no errors.
5. Reload the browser tab so the navigator picks up the new menu.
6. Open `/x_snc_bldrecap_recap.do` (or find "Builder Recap" in the application navigator). A short preflight check tells you if anything is missing, then you press start.

**If the page says "Requested URI does not represent any resource"** right after install, the instance has not picked up the new REST API yet. Open `/cache.do` and run it again, reload the tab, and try once more. One extra pass has been needed on a fresh developer instance.

**The year is pinned.** This release analyzes 2026 and stops at the end of 2026, whenever you run it. To pick another year, set `x_snc_bldrecap.analysis_year`; empty means the current year, or the previous one during January.

You need the `x_snc_bldrecap.user` role (admins have it automatically). Matching and sharing are optional and need outbound HTTPS from the instance. The recap itself works without it.

**One custom table.** The app adds exactly one (`x_snc_bldrecap_run`). Tables in an app's scope can count toward a customer's custom table entitlement, so check your licensing if that matters to you.

## Fork it and run your own

The released app talks to the matching service run by the project. If you want your own copy, with your own genres, your own matching pool or a different scope, fork the repo and run both halves yourself. Nothing here is needed to just use the app.

**The instance app** (Node 20 or later, Now SDK 4.14.4):

```
cd instance-app
npm ci
npx now-sdk auth --add https://<your-instance>.service-now.com --type basic
BUILDER_RECAP_ENDPOINT="https://<your-worker>.workers.dev" npm run build
npx now-sdk install
```

To change the scope (the default is `x_snc_bldrecap`), edit `now.config.json` and the scope-prefixed names in `src/fluent` and `src/server`, then rebuild.

**The Worker** (Cloudflare, with a D1 database). A fork needs its own, because the app's `BUILDER_RECAP_ENDPOINT` is baked in at build time:

```
cd worker
npm ci
npm test
npm run config:local          # writes a gitignored wrangler.local.toml with your D1 ids
npm run migrate:dev
npm run deploy:dev
```

Add a Cloudflare WAF rate limiting rule on `POST /v1/submissions`. The Worker cannot rate-limit unauthenticated creation by IP, because it must not use IPs.

## How it works

1. You open the page and preflight checks the instance (read access, outbound REST, background processing, release, production flag).
2. You press start. A run record is created and the **stage engine** takes over: `prepare`, `scan`, `code_habits`, `low_code`, `update_sets`, `assemble`. Each stage is one small bounded job.
3. The stages are chained through events (on the app's own sequential queue `x_snc_bldrecap.runner` when it exists, otherwise the platform's default event queue): each stage does its work, saves progress, and queues the next. You can close the tab. Progress is persisted and the page polls.
4. The result is a set of aggregates stored on your run record, plus one JSON payload built from a whitelist.

### Why it is safe for the instance

- **Every query is bounded** to the analysis year and chunked by month. A timing probe switches month chunks to week chunks if a month is slow (`max_month_query_ms`).
- **Iteration is capped:** `max_scan_rows` for the scan, `max_script_records_scanned` for the code habits.
- **Aggregates first:** GlideAggregate is used wherever the platform can count for us.
- **No syslog, ever.** The app never writes to the system log.
- **Never inside a UI transaction.** The page only starts a run and reads progress.
- **Queue.** SDK installs get a dedicated sequential queue. Installs from the update set use the default event queue, because update sets cannot carry a queue. Stages chain themselves, so both work.
- A failed stage is recorded and can be resumed. A cancelled run stops at the next stage boundary.

## Methodology

### Data source and attribution

Credit comes from the records themselves: the last updater (`sys_updated_by`) and creator (`sys_created_by`) on `sys_metadata`, classified by `sys_class_name`. It never comes from an update set's creator or committer. A scoped app cannot read `sys_update_version` (V5), which is why `sys_metadata` is the source.

Shipped content is left out for `admin`. Plugins and Store apps install records that keep the author they were built with, and on a PDI that is mostly `admin`, with timestamps spread across the year. On one PDI, 96% of the records `admin` "updated" in 2026 came from plugins and Store apps. So when you run as `admin`, records whose package is a plugin or Store app, whose scope is a Store app, or that have no package at all are left out, and so is anything dated before the instance was set up (its oldest `sys_upgrade_history` entry; no cutoff if that cannot be read). This applies to the scan, the low-code counts and the code habits. The summary slide says how many. Your own edits to out-of-box records go too, and so do child records such as flow inputs, though the flows themselves still count. The property `x_snc_bldrecap.shipped_content_filter` sets this: `admin` (default), `always` (plugin and Store app records for everyone; empty packages still only for `admin`) or `off`. On a PDI where nothing was built, 4 of 17,514 records survive the filter, all side effects of installing Builder Recap.

Builder Recap's own records never count, for anyone: installing an update set credits the installer, and installing is not building.

Consequence, stated plainly: this is **what this instance remembers about your year**. Work done on other instances, or records since deleted, is not here.

### Record-days, activity minutes, raw saves

- **Record-day:** one record you touched on one day. This is the headline unit. Ten saves of one business rule on a Tuesday are one record-day.
- **Activity minutes:** the number of distinct minutes in which you touched something. These drive the hour and weekday rhythm, so a burst of saves counts once per minute.
- **Raw saves:** not available from `sys_metadata`, so the app does not claim them.

### Genres and places

18 genres ("what you build") and 8 places ("where you build"), defined in `contract/taxonomy.json` and applied with a longest-prefix rule on the class name.

Genres: Business Rule Metal, Script Include Jazz, Client Script Pop, UI Policy Easy Listening, Flow-fi, Catalog Country, Portal Indie, Integration Dubstep, ACL Hardcore, ATF Classical, UI Punk, UI Builder Techno, AI Agent Hyperpop, Decision Prog Rock, Schema Drone, Notification Synthwave, Scheduled Job Ambient, Experimental.

Places: Global Citizen, Custom App Builder, HR Realm, Customer Service District, SecOps Underground, GRC Vault, Platform Tinkerer, Elsewhere.

**Ignored classes** are noise, not work: runtime-created privilege records, deletion markers, MetricBase stats and similar, listed in the taxonomy file. Virtual Agent stays in Experimental.

### Archetypes and eras

Nine archetypes (Night Owl, Early Bird, Weekend Warrior, One-Genre Wonder, Low-Code Maestro, Script Purist, Genre Hopper, Nine-to-Fiver, Steady Builder) are chosen by simple rules over your own stats, with the two stats that earned it shown. Monthly **eras** mark months with enough activity (`min_saves_per_era` record-days) and their top genre. Both are computed on the instance and **never sent**. There are no superlatives and no streaks.

### Matching

Your payload becomes a vector: genre shares (weight 0.5), place shares (0.2), hours (0.15) and weekdays (0.15), each block scaled by the square root of its weight. **Similarity** is cosine similarity, shown as a percentage. Your **closest match** is the nearest neighbour, with no threshold. When two people are each other's closest match **and** they are at least 75% similar **and** the year's pool has at least 50 people, they become **Twinsies!** and are locked permanently. Both numbers are Worker config.

**Crowd comparison** ("Top 4% in Business Rule Metal": you put more of your year into it than about 96% of the pool, by share of record-days) appears only when the pool has at least 50 people and at least 10 share your top genre. Until you have a match you see a genre tribe count, which works at any pool size.

### Constellations

Every person points at their closest match. Those links form clusters, and every cluster contains a mutual pair. Because one link per person makes small clusters, each person in your cluster also links to their next closest people (`CONSTELLATION_NEAR_LINKS`, default 2, for `CONSTELLATION_NEAR_DEPTH` rounds, default 2), drawn as faint lines. The app shows the whole neighbourhood as a graph, capped in size (`CONSTELLATION_MAX_NODES`). A cluster of three or fewer is drawn as a pair view instead. You can opt out of having your code shown. People who opt out still appear as unlabeled dots in their genre color.

## What it touches on the instance

| Table | Access | Why |
|-------|--------|-----|
| `x_snc_bldrecap_run` (the one custom table) | read and write | your run, results, payload, twin code, token |
| `sys_metadata` | read | records you last updated or created, by class and date |
| `sys_scope` | read | place families from scope prefixes |
| `sys_upgrade_history` | read, one row | only when running as `admin`: when the instance was set up, so older records are not counted as yours |
| `sys_update_set` | read | update set naming stat |
| `sys_script`, `sys_script_include`, `sys_script_client`, `sysauto_script`, `sys_ui_action` | read | code habits (length, `update()` calls, `gs.log` calls), capped |
| `sysevent_queue`, `sysevent_register` | none at run time | the app registers its own event and fires only that; SDK installs also get their own queue |
| `sys_properties` | read | its own `x_snc_bldrecap.*` properties |
| `sys_user` | read | your time zone |

It also ships a REST API (`/api/x_snc_bldrecap/recap`), a UI page, a Script Action, a daily purge job and a role. The Script Action reads the user from the run record, not from the session.

## What stays local

- The run record holds **aggregates only**: counts, proportions, eras, archetype, the stage log. No record names, update set names or script text. The top track's name is looked up live when you open the app and is never stored.
- It is purged `results_retention_days` after completion (default 30). The purge keeps your twin code, token and opt-in so you can still manage your shared entry.
- **Admins can read this table.** On a customer instance, it is a profile of one employee's working habits. The app says so on the landing page.
- You can delete local results at any time under "Your data".

## What is sent

Only if you press the share button, and only the JSON you were shown. It is collapsed by default and one click away. This is an annotated example:

```json
{
  "schemaVersion": 1,                  // payload format
  "appVersion": "1.0.6",               // app version
  "year": 2026,                        // analysis year
  "build": { "br_metal": 0.31, ... },  // share of record-days per genre
  "place": { "global_citizen": 0.7, "custom_builder": 0.3 },  // share per place
  "hours": [0.02, 0.01, 0.3, 0.35, 0.22, 0.1],   // six four-hour blocks
  "weekdays": [0.21, 0.22, 0.2, 0.19, 0.14, 0.02, 0.02],  // Monday first
  "summary": { "topBuildGenre": "br_metal", "secondBuildGenre": "flow_fi", "topPlace": "global_citizen", "activityBucket": "100-499" },
  "visibility": { "showCodeInConstellations": true }
}
```

Never sent: user names, emails, instance names, scope names, app names, custom table names, record names, sys_ids, update set names, script text, archetypes or eras. The Worker rejects unknown fields (`additionalProperties: false` everywhere). The instance's HTTP client adds its own standard headers; the Worker ignores them (V7 records the exact list once checked).

## What the Worker stores

One table, `submissions`, one row per person per year:

| Column | Holds |
|--------|-------|
| `twin_code` | the code the Worker issued |
| `token_hash` | SHA-256 of your secret token (the token itself lives only on your instance) |
| `schema_version`, `year` | payload version and year |
| `build_json` | genre proportions, for crowd comparison |
| `vector_json` | the weighted vector, for matching |
| `top_build_genre` | for genre tribes and crowd comparison |
| `show_code` | your constellation visibility choice |
| `closest_code`, `closest_similarity`, `closest_changed` | cached closest match |
| `twinsies_code`, `twinsies_locked_at`, `twinsies_partner_left` | the lock |
| `created_at`, `updated_at` | timestamps |

A second table, `rate_limit`, holds a twin code, an hour and a count.

**It never stores:** IP addresses, request headers, the raw payload, or anything that identifies you or your instance. Logging and observability are off in `wrangler.toml`.

**A note on honesty.** We don't store anything that identifies you or your instance. But your twin code is a persistent pseudonym. If you post it next to your name, anyone can connect the two, so we don't call the data anonymous.

**Delete your data:** "Your data" has a delete button, which removes your row and clears your code and token on the instance. Keep the token backup: if you uninstall the app before deleting, the token is the only way to do it.

## Known limits

- **"What this instance remembers":** only this instance's metadata. Deleted records and other instances are invisible.
- **`admin` noise:** on a PDI you are usually `admin`. Shipped records are left out for `admin` (see Methodology), but edits you made to out-of-box records go with them, and background jobs also save as `admin`. A PDI where nothing was built can still show a handful of leftover records, too few to share. A personal user account gives a cleaner recap from then on; work already credited to `admin` stays there. Preflight warns.
- **Matching yourself across instances:** running on two instances and sharing both creates two entries. They may match each other.
- **SDK deploy inflation:** each `now-sdk install` touches every file of the app, which counts as record-days. Using record-days instead of saves keeps this modest, not zero.
- **Platform differences:** optional plugins differ per instance, so some genres will simply be empty elsewhere.

## Uninstall

Tested on a fresh developer instance (V9):

1. **Delete your shared data first**, under "Your data". This removes your entry from the matching service and stops sharing. Uninstalling does not reach the Worker, so skip this and your entry stays.
2. Remove the app. An app installed from an update set does not uninstall itself: delete the application record from System Applications yourself.
3. Check that nothing is left over: the table `x_snc_bldrecap_run` and, if you created it by hand, the `x_snc_bldrecap.runner` queue.

## Repo layout

```
contract/       taxonomy, wordlists, payload schema and shared logic, consumed by both halves
worker/         Cloudflare Worker (TypeScript, D1)
instance-app/   Now SDK scoped app (Fluent, server scripts, React client)
docs/           specs, contract, verification log, decisions, PDI checklist
```

## Tests

```
cd contract && npm test               # contract (14)
cd worker && npm test                 # Worker (64)
cd instance-app && npm test           # analysis (16) and cards (5)
```

## Contributing

Issues are welcome from everyone. Pull requests are limited to collaborators. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report bugs and ideas, what to keep out of an issue, and the rules collaborators follow.

## License and robot art

The code is MIT, see `LICENSE`.

**The robot is not MIT.** The Builder Recap robot character and its images are the property of ServiceNow, Inc. You are welcome to use them with this project, but no other rights are granted. See `NOTICE.md`. A fork under another name should bring its own mascot.

Fonts: Unbounded and JetBrains Mono are bundled under the SIL Open Font License 1.1.
