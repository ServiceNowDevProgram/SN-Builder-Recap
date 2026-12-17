# Builder Recap: decisions log

Every place where the specs left a detail open, or where verification changed the plan. Each entry says what was chosen and why, so they can be reviewed in one place.

## Data source and counting

- **Source is `sys_metadata`, not `sys_update_version`.** A scoped app cannot read the update tables (V5). `sys_metadata` exposes the last updater, creator, timestamps and `sys_class_name`, and it is readable with a privilege record. Credit still comes from the records themselves, never from an update set's creator.
- **Unit is the record-day.** `sys_metadata` has one row per record, so "saves" cannot be counted. A record-day is one record touched by the user on one day. The headline says "record-days" everywhere, and the README explains it. Deploy inflation (V18) shrinks accordingly.
- **Rhythm uses activity minutes.** The number of distinct minutes with a touch feeds the hour and weekday buckets, so a burst of 200 saves in one minute weighs the same as one.
- **Classification uses `sys_class_name`** with the longest-prefix rule from `contract/taxonomy.json`, instead of parsing version names.
- **Time zones are precomputed.** Scoped apps have no `Intl` and `GlideDateTime.setTZ` is disallowed, so the start request computes the user's UTC offset per day of the year and stores it with the run. The scan then applies offsets by lookup.
- **Top tracks store only genre and record id.** An early version stored the class name, which for custom classes embeds the scope. The leak test caught it. The record name is resolved from the record id when the state is requested, shown on screen, and never stored or sent.
- **Shipped content is left out for `admin`.** Plugin and Store app records keep their build-time author, which on a PDI is mostly `admin` (see VERIFICATION, "PDI admin noise"). The filter is a query condition on `sys_package` and `sys_scope` class, so excluded rows never count toward `max_scan_rows`. Levels: `off`, `standard` (plugin and Store app records) and `strict` (also records with no package). `admin` always gets `strict`: on an untouched PDI the empty-package records are out-of-box leftovers, and an admin's flows and tables still count through their parent records. Everyone else gets `off`, or `standard` with mode `always`, because 17% of real developer rows on the verification instance have an empty package, including dictionary entries. The level is fixed when a run starts. The count of left-out records comes from one aggregate per chunk on last update, so each record counts once, and it is shown on the summary slide instead of changing numbers silently. Strict also cuts off everything dated before the instance was set up, taken from the oldest `sys_upgrade_history` entry: on an untouched PDI the 36 records left after the package rules carried dates from before the PDI existed, and gave it a September "busiest month". Only strict gets the cutoff, because on a long-lived instance upgrade history may have been pruned or cloned in, and a too-recent cutoff would hide real work. If the table cannot be read, there is no cutoff. Records before the cutoff are counted in the left-out note.
- **Builder Recap's own scope never counts.** Installing an update set credits the installer, so every installer would otherwise get about 350 records of Builder Recap in their recap. The one casualty is the maintainer, whose work on Builder Recap itself does not count.
- **The release pins the analysis year.** `analysis_year` ships as `2026`, so a recap run during a promo in February 2027 or later still covers exactly 2026 instead of a thin 2027. The scan window ends at the start of the next year (UTC). Next year's release bumps the value. Admins can still change it, and empty brings back the January rule.
- **Update sets follow the same rules.** On the untouched PDI all 16 update sets credited to `admin` were Builder Recap's own: imported sets plus the platform's "Default" sets in its scope. So update sets in Builder Recap's scope never count, Store app sets are left out when the filter is on, and the setup-date cutoff applies for `admin`.
- **A blocked share step explains only the block.** Below the record-day threshold there is nothing to opt into, so the share step shows the threshold and the user's record-days and a Continue button, without the opt-in explanation, payload review or visibility toggle.
- **An empty year says so.** A finished run with no activity has no story, so the landing screen explains it instead of silently showing the start button again.
- **Scan caps.** One chunk per event, `max_scan_rows` per run, `max_month_query_ms` for the timing probe that switches month chunks to week chunks.

## Stage engine

- **Own queue.** A custom sequential `sysevent_queue` (`x_snc_bldrecap.runner`), a registered event and a Script Action. The Script Action runs as `system`, so every stage reads the user from the run record, never from the session.
- **Failures are recorded by the engine.** A throwing Script Action is still marked processed (V11), so the engine catches errors, sets `failed` and stamps a purge date.
- **Queue creation.** The queue record is marked `first install` because its upgrade-time provisioning does not run. `now-sdk install` did not create it on the verification instance, so preflight tells the admin exactly how to create it, and `docs/PDI-TEST.md` checks what an update-set install does.
- **Preflight ping uses app properties.** The app cannot read `sysevent` tables, so the ping event writes `x_snc_bldrecap.last_ping` and preflight watches that. Status is `pending` until the ping lands, and the UI polls.
- **Resume.** A failed run resumes at the stage that failed. A cancelled run starts over, because cancelling abandons the chunk in flight.

## Instance app

- **Role `x_snc_bldrecap.user`** gates the UI. Admins pass without it. ACLs let only the owner read or write a run record, plus admin read and delete. The token field is owner-only.
- **One table.** `x_snc_bldrecap_run`, package private, no web service access.
- **Purge keeps identity.** The daily purge clears results, payload, stage log and last match, but keeps twin code, token and opt-in so a user can still delete or manage shared data after a purge.
- **The payload is built once** at the end of the run and stored as the exact string that is reviewed and sent. The visibility toggle edits that string, so what you reviewed is what leaves.
- **Visibility is `POST /visibility`** on the instance API, and the instance calls the Worker's `PATCH /visibility`. The browser only ever talks to the instance API, so the route verb is an internal choice.
- **Client contract copy.** The taxonomy is copied by `sync-contract` into `src/server/contract/` and `src/client/contract/`. Both are generated and gitignored. JSON imports fail at runtime in scoped server code, so they are emitted as JS modules.
- **Endpoint URL** comes from the `BUILDER_RECAP_ENDPOINT` build variable, written into a generated Fluent file. The default is a placeholder, so a source checkout never ships a real URL. A release build sets it.
- **Release floor is empty** until V19 is checked on a PDI, so the preflight release check passes with a note.
- **Production check.** `glide.installation.production` is used as an advisory warning, never blocking (V20 partial).

## Worker

- **Pool size includes the caller.** Thresholds are about how many people are in the pool, and the caller is one of them.
- **Hidden codes return `twinCode: null`** in match and constellation results. Hidden people still count and appear as unlabeled dots.
- **A bad token consumes no rate budget (401)**, so a stranger cannot lock out an owner.
- **The year cannot change on update.** A user who wants another year creates a new entry.
- **POST abuse limiting** is left to a Cloudflare WAF rule, because the Worker must not use IPs.
- **The production URL is a workers.dev address** under the maintainer's account subdomain. Decided: no custom domain. The release update set carries the address (the app cannot work without it), and the URL itself is never committed to the repo. The instance reads it from `x_snc_bldrecap.endpoint_url`, so it can be changed later with a new release.

## UI and cards

- **Palette values are placeholders**, marked in `src/client/tokens.ts`. Everything else reads from that file.
- **Genre colors** walk a hue range from acid green through violet to magenta with alternating lightness. A test asserts 4.5:1 contrast on the card background.
- **Cards are canvas drawings** with no raster assets, so the repo carries no image licensing questions. The same drawing code runs in the browser and in Node tests.
- **Fonts:** Latin and Latin Extended, regular and bold, bundled as woff2 and loaded by `@font-face`. The PNG exporter waits for them.
- **Top-track name** is shown on screen only. The card shows the genre and save count.
- **Share button** downloads the PNG and copies the post text in one click. There is no social integration.
- **Reopen behavior:** a completed, shared run re-checks the match on open and loads the constellation before showing the story.
- **Twinsies reveal** plays once, then becomes a badge in the nav.
- **No tagline.** The UI says "Builder Recap {year}" and nothing else.

## Guided story and robot (feedback round)

- **One guided experience.** The recap is a single story. Sharing is a step inside it, after the stats and before the match: one slide explains what sharing means, shows the exact JSON on request, and offers "Share and find my match" or "Not now". Match, crowd, Twinsies and constellation slides appear only after opting in. The left sidebar lists every chapter and a "Sharing: on/off" line, so the choice can be changed at any time ("Stop sharing" deletes the entry).
- **Auto-advance.** Slides advance every 14 seconds (7 was too fast to read) with a segmented progress bar, paused while the share box is open and on slides with controls. An Autoplay ON/OFF toggle below the color swatches (in the nav row on slides without a card) turns auto-play off or on and remembers the choice. Hovering does not pause. With `prefers-reduced-motion` it starts off.
- **Every slide is a card.** Text-only slides became drawn cards (intro, place, rhythm, code, low-code, tests, update sets, outro), so each has art and can be downloaded.
- **Card color swatches** (genre color, acid green, violet) replace the "Another look" button. They change the pose, accent color, tint and wording of the card, not only the text.
- **Robot character.** Poses are generated art made from the maintainer's base robot (kept with its chest mark, confirmed by the maintainer). `instance-app/scripts/process-robots.mjs` turns raw renders into small transparent webp files in `src/client/robot/`. On cards the green parts are tinted toward the genre color. Cards are still drawn in code, with the robot as one drawn image.
- **Name kept: "record-day".** "Build day" or "touch day" would read as a count of days (at most 365), while the figure is in the thousands. The first card now says "One record touched on one day counts once."
- **Copy fixes.** The genre aside no longer says "experimenting with Experimental": Experimental gets its own wording (work that fits no genre). Articles agree ("an Experimental record"). Rhythm says "your time zone" and the story names the zone on screen only, never on a card.
- **Repo link.** `x_snc_bldrecap.github_url` points to the project repository, and How it works and Your data link to it (and to the README uninstall section).

## Constellation: looser links (feedback round 2)

- **Decision:** the constellation keeps closest-match chains and Twinsies anchors, and adds `near` edges: each person in the cluster also links to their next closest people (2 by default), for 2 rounds, inside the same node cap.
- **Why:** with one outgoing link per person, nearest-neighbour components are small whatever the pool size (usually 2 to 5 people), so the graph was a pair of dots. Looser links turn it into a neighbourhood. The maintainer chose this over reseeding only.
- **How to apply:** `CONSTELLATION_NEAR_LINKS` and `CONSTELLATION_NEAR_DEPTH` are Worker config; 0 restores the old behaviour. Near links cost one pass over the year's pool per request, measured in the performance test. Clusters of 3 or fewer are drawn as a pair view (bigger dots, fixed positions, twins robot).
- **Card decoration:** the `X:... Y:...` microtext on cards is decorative, derived from a hash of the twin code. `REC` is the activity bucket.

## The app's own queue is optional

Apps cannot create records in `sysevent_queue` at runtime (create access is off for the table), and committing the queue record from an update set fails with an empty table name error. So the sequential queue `x_snc_bldrecap.runner` only exists on SDK installs. The update set leaves it out, the event registration names no queue, and the engine passes the queue name to `gs.eventQueue` only when the queue exists and has automatic processing on. Without it, stages run on the platform's default event queue. Stages chain themselves (each queues the next on completion), so correctness does not need a sequential queue. Verified on the verification instance with the queue removed: a full recap completes and the preflight's test event is processed. Users who want the isolation can create the queue by hand (suffix `runner`, application scope Builder Recap, sequential, automatic job scheduling on).

## Release support: tested floor, note below it

- **Decision:** the app is documented as tested on Australia and Brazil, expected to work on older releases, untested. `x_snc_bldrecap.min_release_family` is `Australia` (oldest tested family) and preflight passes older families with a neutral note (no warning, no failure), so officially supported releases such as Zurich do not look broken.
- **Why:** no older instance was available to test, so a hard floor would claim knowledge we do not have, while a block would stop people who could probably run it. The maintainer chose this wording.
- **How to apply:** if an older family is tested later, lower the property default and update the README and VERIFICATION V19.

## Robot poses follow the mood of the number

- **Decision:** a card whose number is zero or empty (no ATF tests, no flows, no scripts scanned, no update sets, no saves) draws a subdued pose (think, sleep or lonely) in every color variant, never a celebration. The pose lists were also reshuffled so neighbouring story cards never show the same pose in any variant (covered by a test).
- **Why:** a "0 ATF TESTS" card with a celebrating robot read as mockery. The pose library is small, so repetition is reduced by ordering, not removed.
- **How to apply:** new art is the real fix for repetition. Add the pose to `POSES` and to the card lists in `cards/render.ts`; the test keeps neighbours distinct.

## Twinsies explanation names the missing condition

- **Decision:** when there is a closest match but no Twinsies, the match screen says which condition is not met: pool under the minimum, similarity under the line, or (when both are fine) that the match must be mutual.
- **Why:** a 95% match with no Twinsies looked like a bug. The three conditions (pool of at least 50, at least 75%, mutual) all have to hold, and the screen only listed them.

## Ten new robot poses

- **Decision:** added shrug, facepalm, thumbsup, magnifier, coffee, bug, puzzle, fistbump, boxes and pointing (27 poses in total). Zero or empty cards now use shrug, facepalm or lonely. Other cards got poses that fit their subject (bug net on tests and code habits, boxes on update sets, puzzle on low-code, coffee on rhythm, fistbump on the closest match, pointing on the outro).
- **How they were made:** generated with the Codex CLI image tool from the maintainer's base robot render (laptop pose, lightning chest mark), on a black background, then turned into transparent webp files with `scripts/process-robots.mjs`. The raw renders are not committed. Each was reviewed by eye for being on-model.
- **Version:** released as 1.0.1 instead of moving the published 1.0.0 tag again.

## Twinsies wording and the share text (1.0.2)

- **Twinsies message.** It now defines the word first ("A Twinsies is a pair of builders who are each other's closest match"), then names what is missing. In the case where pool and similarity are fine it says that "alike" and "closest match" are different things: the closest match points one way, and identical profiles tie, with the earliest to join winning. So 100% alike can still be no pair. This is how the Worker's tie-break works (`beats` in `matching.ts`), and the app does not change it.
- **Post text.** Every variant now names the ServiceNow Builder Recap, asks the reader something and adds "Check it here: <link>". The link is the property `x_snc_bldrecap.share_url` (default the project short link). Empty leaves the link out. Hashtags stay at two, and facts come only from what the card shows.
- **Import time.** The README says the 6.5 MB update set can take a few minutes to upload and preview.

## The project link on the cards (1.0.3)

- **Decision:** every card shows the project short link in the footer, without `https://`, in the accent color. The pre-written post text keeps the full `https://` link so it is clickable. Both come from `x_snc_bldrecap.share_url`; empty removes the link from cards and posts.
- **Why:** a shared card is the main way someone discovers the app, so it should say where to get it.

## Five hashtags on the post text

- **Decision:** every pre-written post ends with `#ServiceNow #BuilderRecap #ServiceNowDeveloper #ServiceNowDev #ServiceNowCommunity`, replacing the two-hashtag limit.
- **Why:** the maintainer asked for the developer and community tags so posts reach those feeds. The set is fixed, not per card, so it never turns into hashtag soup.

## Closest match already paired: explain, do not change the rule

- **Finding:** a builder whose closest match is already locked into a Twinsies with someone else can never pair with them, because locks are permanent. In a pool of near-identical profiles this is common, and people saw "100% alike" with no Twinsies and a vague reason.
- **Decision:** the Twinsies rule stays as it is. The match object gains `closestMatch.pairedElsewhere`, and the app says plainly that the closest match is already paired and what would still give a Twinsies. The other no-Twinsies case (the closest match points at someone else) keeps its own explanation.
- **Considered and declined:** pairing among unpaired people only. The maintainer chose to keep the locked rule.

## Sharing minimum lowered from 20 to 10 record-days (version 1.1.0)

- **Decision:** `x_snc_bldrecap.min_saves_to_share` defaults to 10 instead of 20. The story is unaffected, since it always builds. The minimum only gates the payload, so sharing and matching.
- **Why:** on one shared developer instance with 124 user ids active in 2026, 35 reached 20 and 48 reached 10, so the old default shut out about a third of the people who could have shared. The median was 4, and a vector built from fewer than about 5 record-days is nearly one genre, which would produce confident but meaningless matches. 10 matches the per-era minimum. Counts were rows per user, an upper bound on record-days, from a single instance.
- **Considered and declined:** 5 (close to the median, too noisy to match on) and ungated sharing.
- **Tuning:** the property is still editable per instance, so a deployment can go back to 20 without a rebuild.
- **Bucket follows the minimum:** the lowest `activityBucket` is now `10-99`, not `20-99`, so the label is true for anyone who can share. Without it, a user with 12 record-days would have been labelled `20-99`. The payload schema keeps `20-99` in its enum so 1.0.x installs can still share. This changes the contract, so the Worker has to be redeployed with it before 1.1.0 users in the new bucket can share.

## Flow step counts, card footer and low-code copy (version 1.1.1)

- **Bug:** flow steps and subflow calls were counted from the `sys_metadata` class aggregate, but the step tables extend `sys_hub_flow_component`, not `sys_metadata`, so those counts were always 0 and the Low-code card printed "0 steps per flow".
- **Decision:** the low-code stage now counts the step tables directly (current and legacy names), one bounded GlideAggregate per month chunk and table, with the same creator, date and shipped-content filters. A table that does not exist on a release is skipped.
- **Card footer:** the dot pattern moved to sit above the footer and fade away from it, a soft dark pool sits behind the footer, and the footer text is near-white. The footer reads "RECORD-DAYS" and "EACH RECORD COUNTED ONCE PER DAY".
- **Low-code copy:** zeros stay, because they are usually true. The wording of the zero lines rotates between a few variants. The steps line is left out when the average is 0 with flows present, since that would mean the count missed them.
- **Verified on the verification instance:** the step tables hold thousands of 2026 rows with the creator filled in, while `sys_metadata` holds none of those classes. Run in the app scope, the per-month step count for the busiest creator matched the direct count. Ungrouped `addAggregate('COUNT', 'sys_id')` returned 1 instead of the real count there, so the step counts use plain `addAggregate('COUNT')`. The same ungrouped pattern was in `countUpdated` in the scan stage (the left-out count), which therefore reported 1 per chunk; it now uses plain `COUNT` too.
