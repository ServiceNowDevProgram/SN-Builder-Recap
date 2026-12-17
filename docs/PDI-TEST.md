# PDI test checklist (V9, V15 and the queue question)

Run this on a fresh personal developer instance whose vendor prefix differs from the verification instance. This was run once on a fresh instance against the published release (results in `docs/VERIFICATION.md`). Run it again before each release.

## 0. Get the package

Test what a regular user gets. Download `builder_recap_1_1_1.xml` from the latest GitHub release. Do not build anything.

## 1. V15: install on a different vendor prefix

1. On the PDI: System Update Sets, Retrieved Update Sets, import `builder_recap_1_1_1.xml` from the release.
2. Preview, resolve any problems, commit.
3. Expected: scope `x_snc_bldrecap` exists, one table `x_snc_bldrecap_run`, role `x_snc_bldrecap.user`, UI page `x_snc_bldrecap_recap.do`, REST API `recap`, Script Action `Builder Recap: run stage`, daily job, and the `x_snc_bldrecap.*` properties.
4. Record: preview problems, anything skipped, anything the instance renamed.
5. If the app opens with "Requested URI does not represent any resource", the REST API is not routed yet. Run `/cache.do`, reload, retry, and run `/cache.do` once more if it still fails. Record how many passes it took.

If it fails: note the exact preview error, then update `docs/VERIFICATION.md` (V15) and the README install section.

## 2. The queue question (V11 follow-up)

1. Open `sysevent_queue.list`. Look for `x_snc_bldrecap.runner`.
2. If missing: the package's `unload/` folder carries it and the platform did not apply it. Create it with the values in `src/fluent/engine/engine.now.ts` (sequential, automatic processing, jobs per node 1) and record that this step is required. Update the README install section.
3. Open `/x_snc_bldrecap_recap.do`, run the preflight, and wait for "Background processing" to leave `pending`.

## 3. Cross-scope read access (V5 on a fresh instance)

1. Preflight shows "Table read access". Expected: pass.
2. If a table fails, record which, and whether the privilege records arrived with the package.

## 4. V19: oldest supported release

1. Repeat steps 1 to 3 on a PDI of the oldest release family the developer portal offers (and on each newer one you care about).
2. Run a full recap. Expected: it completes and the story renders.
3. Optional: the app is already documented as tested on Australia and Brazil, with older releases untested and pass-with-note. If you do test an older family, the oldest that works becomes the new tested floor. Set property `x_snc_bldrecap.min_release_family` in `src/fluent/engine/engine.now.ts` and rewrite the README requirements line. If the oldest fails, record the error, move up one family and repeat.

## 5. A full run and share

1. Do some work first (save a few business rules, a flow, a script include) or the activity gate blocks sharing.
2. Start the recap. Expected: progress moves, you can close the tab and come back, and it completes.
3. Share. Expected: a twin code appears, the JSON you reviewed is what was sent.
4. Check match, constellation and a PNG download of two cards. Check the fonts in the PNG.

## 6. V9: uninstall

1. Press "Delete shared data" in Your data. Confirm the twin code disappears.
2. Uninstall: System Applications, Builder Recap, Uninstall (or the equivalent for apps installed through an update set on this release).
3. Record: what remained (the table `x_snc_bldrecap_run`, the `x_snc_bldrecap.runner` queue, properties, the role, scope record). Record anything that blocks the uninstall.
4. Update the uninstall guide in the README and in `src/client/screens/Info.tsx` with the real steps.

## What to update after the run

| Outcome | Update |
|---------|--------|
| Install works | README install section, VERIFICATION V15 to "done" |
| Queue missing after install | README install section and preflight text, DECISIONS "Queue creation" |
| Oldest working release | `min_release_family`, README requirements, VERIFICATION V19 |
| Uninstall leftovers | README uninstall, Info.tsx, VERIFICATION V9 |
