# Builder Recap: shared contract

The only interface between the instance app and the Worker. The machine-readable versions live in `contract/`. If this doc and the JSON disagree, fix the JSON and this doc together.

## 1. Analysis window

- **Year:** the analysis year comes from the `x_snc_bldrecap.analysis_year` property. When the property is empty, it defaults to the current calendar year, except during January, when it defaults to the previous year (so a January run still recaps the year that just ended).
- **Window:** January 1 00:00 of the analysis year to the earlier of the run start and December 31 23:59:59, in the instance's UTC storage time.
- **Matching:** the Worker only matches submissions with the same `year`.

## 2. Build genres ("what you build")

Each artifact save maps to exactly one genre by the source record's class. Anything unmapped is `experimental`. All class names are subject to V12.

**How a save is classified.** Update records carry no class column. The class comes from the update record's `name` (for example `sys_script_include_<sys_id>`, but also `sys_dictionary_incident_u_field` or `sys_choice_incident_state`). Classification is a **longest-prefix match** of `name` against every class in the table below, so `sys_script_include_` wins over `sys_script_`. The classifier sorts classes by length, longest first, and lives in one function used by the `scan` stage.

**Prefix entries.** Besides exact classes, the table holds prefix entries ending in `_`, which cover a whole family: `sp_` (portal), `sys_hub_` (flow), `sys_ux_` (UI Builder), `sn_aia_`, `sn_nowassist_skill_` and `sys_generative_ai_` (AI), `sys_pd_` (playbooks), `sys_atf_` (ATF). Longest match still wins, so a specific class beats its family prefix: `sys_ux_lib_asset` (React UI Page bundles from the SDK) is `ui_punk`, not `uib_techno`.

**Ignored classes.** Some saves are noise, not building: `sys_scope_privilege` (created automatically by runtime access tracking), `mb_` (MetricBase jobs, seen saving every 10 minutes as `admin`), `sys_user_preference`, `sys_user_list` (personal list layouts), and `ua_` (usage analytics). V12 re-checks this list against real names before the analyzer ships. They're listed in `taxonomy.json` under `ignoredClasses` and dropped before anything is counted, including the headline total.

**What is counted.** Raw version rows are inflated: every `now-sdk install` re-saves every file of the app, and some tools save in bursts (V18). So:

- **Record-days** drive the build mix, place mix, eras, top genre, the share vector, `activityBucket` and the `min_saves_to_share` check. A record-day is one record (one update record `name`) saved on one calendar day in the user's timezone, however many times.
- **Activity minutes** drive the rhythm blocks: distinct minutes in which the user saved anything. A 300-file deploy is one minute, so it doesn't turn someone into a night owl.
- **Raw saves** are used only for local fun stats: the headline total and top tracks ("One Business Rule got 214 saves").

**Child records count.** Low-code tools save many child records per visible change (flow steps, form layout elements, UI Builder elements). Those child classes are mapped to their parent's genre, so low-code builders don't end up in `experimental`.

| id | Label | Code word | Classes |
|----|-------|-----------|---------|
| `br_metal` | Business Rule Metal | METAL | `sys_script` |
| `si_jazz` | Script Include Jazz | JAZZ | `sys_script_include`, `sys_module` (SDK server modules) |
| `cs_pop` | Client Script Pop | POP | `sys_script_client`, `catalog_script_client` |
| `uip_easy` | UI Policy Easy Listening | EASY | `sys_ui_policy`, `sys_ui_policy_action`, `catalog_ui_policy`, `catalog_ui_policy_action`, `sys_data_policy2`, `sys_data_policy_rule` |
| `flow_fi` | Flow-fi | FLOWFI | `sys_hub_flow`, `sys_hub_flow_snapshot`, `sys_hub_action_type_definition`, `sys_hub_action_type_snapshot`, `sys_hub_action_instance`, `sys_hub_flow_logic`, `sys_hub_sub_flow_instance`, `sys_hub_trigger_instance`, `sys_hub_step_instance`, `sys_hub_flow_input`, `sys_hub_flow_output`, `sys_hub_flow_variable`, `sys_variable_value`, prefix `sys_hub_` |
| `catalog_country` | Catalog Country | COUNTRY | `sc_cat_item`, `sc_cat_item_producer`, `item_option_new`, `item_option_new_set`, `question_choice` |
| `portal_indie` | Portal Indie | INDIE | `sp_widget`, `sp_page`, `sp_angular_provider`, `sp_instance`, `sp_column`, `sp_row`, `sp_container`, `sp_portal`, `sp_theme`, `sp_css`, prefix `sp_` |
| `integration_dubstep` | Integration Dubstep | DUBSTEP | `sys_rest_message`, `sys_rest_message_fn`, `sys_ws_definition`, `sys_ws_operation`, `sys_transform_map`, `sys_transform_entry`, `sys_transform_script`, `sys_data_source`, `sys_alias` |
| `acl_hardcore` | ACL Hardcore | HARDCORE | `sys_security_acl`, `sys_security_acl_role` |
| `atf_classical` | ATF Classical | CLASSICAL | `sys_atf_test`, `sys_atf_step`, `sys_atf_test_suite`, prefix `sys_atf_` |
| `ui_punk` | UI Punk | PUNK | `sys_ui_action`, `sys_ui_page`, `sys_ui_macro`, `sys_ui_section`, `sys_ui_element`, `sys_ui_form`, `sys_ui_form_section`, `sys_ui_list`, `sys_ui_list_element`, `sys_ui_related_list`, `sys_ui_related_list_entry`, `sys_ui_view`, `sys_ui_action_role`, `sys_app_module`, `sys_app_application`, `sys_ux_lib_asset` (SDK React UI Page bundles) |
| `uib_techno` | UI Builder Techno | TECHNO | `sys_ux_macroponent`, `sys_ux_page_registry`, `sys_ux_screen`, `sys_ux_screen_type`, `sys_ux_app_route`, `sys_ux_app_config`, `sys_ux_client_script`, `sys_ux_data_broker_transform`, `sys_ux_page_property`, `sys_ux_list`, `sys_ux_list_category`, `sys_ux_theme_asset`, prefix `sys_ux_` |
| `ai_hyperpop` | AI Agent Hyperpop | HYPERPOP | `sn_aia_agent`, `sn_aia_usecase`, `sn_aia_tool`, `sn_aia_agent_tool_m2m`, `sn_aia_trigger_configuration`, `sn_aia_team`, `sn_aia_agent_skill`, `sn_nowassist_skill_config`, `sys_generative_ai_config`, `sys_generative_ai_prompt_config`, prefixes `sn_aia_`, `sn_nowassist_skill_`, `sys_generative_ai_` |
| `decision_prog` | Decision Prog Rock | PROG | `sys_decision`, `sys_decision_question`, `sys_decision_input`, `sys_pd_process_definition`, `sys_pd_lane`, `sys_pd_activity`, `sys_pd_trigger_instance`, prefix `sys_pd_` |
| `schema_drone` | Schema Drone | DRONE | `sys_db_object`, `sys_dictionary`, `sys_dictionary_override`, `sys_documentation`, `sys_choice`, `sys_choice_set` |
| `event_synthwave` | Notification Synthwave | SYNTH | `sysevent_email_action`, `sysevent_email_template`, `sysevent_script_action`, `sysevent_register` |
| `job_ambient` | Scheduled Job Ambient | AMBIENT | `sysauto_script` |
| `experimental` | Experimental | EXPERIMENTAL | everything else |

Virtual Agent records (`sys_cs_topic` and friends) stay in `experimental` by decision.

**Low-code family.** For archetypes (instance app spec, section 5), these genres count as low-code: `uip_easy`, `flow_fi`, `catalog_country`, `uib_techno`, `ai_hyperpop`, `decision_prog`. These count as pro-code: `br_metal`, `si_jazz`, `cs_pop`, `portal_indie`, `integration_dubstep`. The lists live in `taxonomy.json` under `genreFamilies`.

## 3. Place families ("where you build")

Classified by the record's scope. Rules run top to bottom and the first match wins. All prefixes are subject to V12.

| id | Label | Rule |
|----|-------|------|
| `global_citizen` | Global Citizen | scope is `global` |
| `custom_builder` | Custom App Builder | scope starts with `x_` |
| `hr` | HR Realm | scope starts with `sn_hr_` |
| `csm` | Customer Service District | scope starts with `sn_customerservice` |
| `security` | SecOps Underground | scope starts with `sn_si` or `sn_sec` |
| `grc` | GRC Vault | scope starts with `sn_grc`, `sn_compliance` or `sn_risk` |
| `platform_tinkerer` | Platform Tinkerer | any other scope starting with `sn_` |
| `other` | Elsewhere | anything else |

## 4. Rhythm buckets

- **Hour of day:** six buckets in the user's timezone: `[00-04, 04-08, 08-12, 12-16, 16-20, 20-24)`. Counts are aggregated per UTC hour and then shifted by the user's `sys_user.time_zone` offset in script, so the result doesn't depend on the session timezone of the background job (V4). A DST transition can move a handful of saves by one hour; that's accepted.
- **Day of week:** seven buckets, Monday first.

## 5. Feature vector and similarity

The vector is made of four blocks. Every block contains proportions that sum to 1, which is what normalization means here: it compares *how* someone works, not how much.

| Block | Dimensions | Weight |
|-------|------------|--------|
| build | 18 (genres, in table order) | 0.50 |
| place | 8 (families, in table order) | 0.20 |
| hours | 6 | 0.15 |
| weekdays | 7 | 0.15 |

- **Weighting:** multiply each block by `sqrt(weight)`, then concatenate the blocks.
- **Similarity:** cosine similarity between two concatenated vectors. Every value is non-negative, so the result is in `[0, 1]`.
- **Displayed value:** `similarityPercent = round(cosine * 100)`.
- **Ownership:** weights live in `contract/taxonomy.json` under `vectorWeights`. The Worker computes the vector from the payload; the instance never sends a pre-weighted vector.
- **Minimum activity:** a user needs at least `x_snc_bldrecap.min_saves_to_share` record-days (default 10) to share. Below that, the UI explains that there isn't enough signal yet.

## 6. Payload (`contract/payload.schema.json`)

```json
{
  "schemaVersion": 1,
  "appVersion": "1.0.0",
  "year": 2026,
  "build":    { "br_metal": 0.31, "flow_fi": 0.22, "si_jazz": 0.12, "...": 0.0 },
  "place":    { "global_citizen": 0.70, "custom_builder": 0.30 },
  "hours":    [0.02, 0.01, 0.30, 0.35, 0.22, 0.10],
  "weekdays": [0.21, 0.22, 0.20, 0.19, 0.14, 0.02, 0.02],
  "summary": {
    "topBuildGenre": "br_metal",
    "secondBuildGenre": "flow_fi",
    "topPlace": "global_citizen",
    "activityBucket": "100-499"
  },
  "visibility": { "showCodeInConstellations": true }
}
```

Rules:

- **Structure:** `additionalProperties: false` at every level.
- **Keys:** must be ids from `taxonomy.json`. Omitted genre or family keys count as 0.
- **Values:** every proportion block sums to 1, with a tolerance of ±0.01.
- **`activityBucket`:** record-days, one of `10-99`, `100-499`, `500-1999` or `2000+`. Exact counts are never sent. The Worker also accepts `20-99`, which 1.0.x versions of the app sent.
- **`visibility.showCodeInConstellations`:** a boolean. The UI defaults it to true, so it's an opt-out. When false, this person's code is never returned to anyone else in a constellation. They still appear as an unlabeled node.
- **Strings:** the only free strings allowed are `appVersion`, which must be semver, and the enum ids. No other strings exist in the payload.

## 7. API (base URL from the `x_snc_bldrecap.endpoint_url` property)

Every request body is JSON. Auth is `Authorization: Bearer <token>` where marked.

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/v1/health` | none | Preflight reachability. Returns `{ "ok": true, "schemaVersions": [1] }` |
| POST | `/v1/submissions` | none | First share. Returns `201 { twinCode, token, match }` |
| PUT | `/v1/submissions/{twinCode}` | bearer | Re-share after a re-run. Returns `200 { match }` |
| PATCH | `/v1/submissions/{twinCode}/visibility` | bearer | Change constellation visibility only. Body `{ "showCodeInConstellations": false }`, `additionalProperties: false`. Returns `204`. Works after local results were purged, because it needs no payload. |
| GET | `/v1/submissions/{twinCode}/match` | bearer | Check matches. Returns `200 { match }` |
| GET | `/v1/submissions/{twinCode}/constellation` | bearer | Your cluster as a graph. Returns `200 { constellation }` |
| DELETE | `/v1/submissions/{twinCode}` | bearer | Delete everything for this code. Returns `204` |

The `match` object:

```json
{
  "poolSize": 412,
  "genreTribeCount": 37,
  "closestMatch": { "twinCode": "JAZZ-OTTER-0193", "similarityPercent": 81, "topBuildGenre": "si_jazz", "pairedElsewhere": false },
  "closestMatchChanged": true,
  "twinsies": { "twinCode": "JAZZ-OTTER-0193", "lockedAt": "2026-12-20T10:14:00Z", "partnerLeft": false },
  "twinsiesRule": { "minSimilarityPercent": 75, "minPoolSize": 50 },
  "crowd": { "genre": "br_metal", "topPercent": 4 }
}
```

- `closestMatch` is null when the pool has no one else. `pairedElsewhere` is true when your closest match is locked in a Twinsies with someone else. Locks are permanent, so you cannot pair with them, and the UI says so.
- `twinsies` is null until locked.
- `genreTribeCount` counts others with the same `topBuildGenre` in the same year.
- `twinsiesRule` echoes the Worker's current lock rule, so the UI can explain why a mutual match hasn't locked yet ("You're each other's closest match. Twinsies lock at 75% once 50 builders are in the pool."). The values come from Worker config, never hardcoded in the app.
- **Twinsies lock rule:** a pair locks only when all of these hold: each is the other's closest match, their `similarityPercent` is at least `minSimilarityPercent`, the year's `poolSize` is at least `minPoolSize`, and neither already has a lock.
- `crowd` is the crowd comparison for the caller's top build genre, or null. `topPercent` is `ceil(rank / poolSize * 100)`, where `rank` is 1 plus the number of people in the year's pool whose share of that genre is strictly higher than the caller's. It's null unless `poolSize` is at least `crowdMinPoolSize` (default 50) and the number of people with that top genre, the caller included, is at least `crowdMinGenreSize` (default 10). Both live in Worker config.

The `constellation` object:

```json
{
  "size": 14,
  "truncated": false,
  "nodes": [
    { "id": "n1", "twinCode": "FLOWFI-FALCON-4821", "topBuildGenre": "flow_fi", "isYou": true },
    { "id": "n2", "twinCode": null, "topBuildGenre": "si_jazz", "isYou": false }
  ],
  "edges": [
    { "from": "n1", "to": "n2", "type": "closest" },
    { "from": "n2", "to": "n3", "type": "near" },
    { "from": "n2", "to": "n1", "type": "twinsies" }
  ]
}
```

- **The cluster:** all people connected to the caller through closest-match links, followed in either direction, plus a neighbourhood of looser links. Each person in the cluster also points at their next closest people (`constellationNearLinks`, default 2), and this repeats `constellationNearDepth` times (default 2). The closest-match chains and Twinsies anchors are unchanged; the looser links only add people and `near` edges.
- **Truncation:** collected breadth-first from the caller and capped at `constellationMaxNodes`, a Worker config value defaulting to 50. `truncated` is true when the cap was hit.
- **Edges:**
  - A `closest` edge points from a person to their closest match.
  - A `near` edge points from a person to one of their 2nd to Nth closest people. It is drawn faint and carries no similarity or rank.
  - A `twinsies` edge is drawn for every locked pair inside the cluster, even if the pair is no longer mutual closest.
- **Node ids:** opaque and freshly generated per response, so hidden nodes can't be correlated across requests.
- **Hidden nodes:** `twinCode` is null when that person opted out. The caller's own node always includes their code.

The error body is always `{ "error": "<code>", "message": "<human text>" }`. The codes:

| Code | Status |
|------|--------|
| `invalid_payload` | 400 |
| `unsupported_schema` | 400 |
| `unauthorized` | 401 |
| `not_found` | 404 |
| `rate_limited` | 429 |
| `server_error` | 500 |

## 8. Twin code

- **Format:** `{CODEWORD}-{ANIMAL}-{NNNN}`, for example `FLOWFI-FALCON-4821`.
  - The code word is the user's top build genre at first share.
  - The animal is picked at random from `wordlists.json`, which holds at least 150 animals.
  - The four digits are random.
- **Issuer:** the Worker generates codes. Uniqueness comes from the primary key, with up to 5 retries on collision.
- **Permanence:** a code never changes, even if the top genre later does.

## 9. Token

- **Generation:** 32 random bytes from the Worker's crypto RNG, base64url encoded. It's returned once, on creation.
- **Worker side:** the Worker stores only its SHA-256 hash.
- **Instance side:** the instance stores it in an encrypted field (V13). The UI lets the owner copy it as a backup, because without it shared data can't be deleted after uninstalling.

## 10. Versioning

- **Payload changes:** any payload change bumps `schemaVersion`. The Worker lists the versions it supports in `/v1/health`. Preflight blocks sharing on a mismatch and explains why.
- **Taxonomy changes:** any change to the taxonomy changes the vector meaning, so it also bumps `schemaVersion`.
