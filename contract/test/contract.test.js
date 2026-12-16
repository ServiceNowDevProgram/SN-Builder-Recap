import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validatePayload, buildVector, cosine, similarityPercent, createClassifier } from '../src/index.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const taxonomy = read('../taxonomy.json');
const schema = read('../payload.schema.json');
const wordlists = read('../wordlists.json');
const validPayload = () => structuredClone(read('../examples/payload.valid.json'));
const check = (payload) => validatePayload(payload, schema, taxonomy);
const classifier = createClassifier(taxonomy);

test('taxonomy has 18 genres and 8 places with unique ids and code words', () => {
  assert.equal(taxonomy.genres.length, 18);
  assert.equal(taxonomy.places.length, 8);
  assert.equal(new Set(taxonomy.genres.map((genre) => genre.id)).size, 18);
  assert.equal(new Set(taxonomy.genres.map((genre) => genre.codeWord)).size, 18);
  assert.equal(new Set(taxonomy.places.map((place) => place.id)).size, 8);
});

test('vector weights sum to 1 and every genre family member exists', () => {
  const total = Object.values(taxonomy.vectorWeights).reduce((sum, weight) => sum + weight, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
  const ids = new Set(taxonomy.genres.map((genre) => genre.id));
  [...taxonomy.genreFamilies.lowCode, ...taxonomy.genreFamilies.proCode].forEach((id) => assert.ok(ids.has(id), id));
});

test('wordlist has at least 150 unique uppercase animals', () => {
  assert.ok(wordlists.animals.length >= 150);
  assert.equal(new Set(wordlists.animals).size, wordlists.animals.length);
  wordlists.animals.forEach((animal) => assert.match(animal, /^[A-Z]+$/));
});

test('schema enumerates exactly the taxonomy ids and forbids unknown fields everywhere', () => {
  assert.deepEqual(Object.keys(schema.properties.build.properties), taxonomy.genres.map((genre) => genre.id));
  assert.deepEqual(Object.keys(schema.properties.place.properties), taxonomy.places.map((place) => place.id));
  const visit = (node) => {
    if (node && node.type === 'object') assert.equal(node.additionalProperties, false);
    Object.values(node || {}).forEach((child) => typeof child === 'object' && visit(child));
  };
  visit(schema);
});

test('valid example payload passes', () => {
  assert.deepEqual(check(validPayload()), { ok: true, errors: [] });
});

test('rejects unknown top-level and nested fields', () => {
  const topLevel = validPayload();
  topLevel.email = 'someone@example.com';
  assert.equal(check(topLevel).ok, false);
  const nested = validPayload();
  nested.summary.nickname = 'x';
  assert.equal(check(nested).ok, false);
  const extraKey = validPayload();
  extraKey.build.x_acme_payroll = 0;
  assert.equal(check(extraKey).ok, false);
});

test('rejects a bad sum, a bad enum, a bad semver and an extra string', () => {
  const badSum = validPayload();
  badSum.hours = [0.5, 0.5, 0.5, 0, 0, 0];
  assert.equal(check(badSum).ok, false);
  const badEnum = validPayload();
  badEnum.summary.topBuildGenre = 'jazz_fusion';
  assert.equal(check(badEnum).ok, false);
  const badVersion = validPayload();
  badVersion.appVersion = '1.0.0-rc1 test';
  assert.equal(check(badVersion).ok, false);
  const stringInArray = validPayload();
  stringInArray.hours[0] = 'night';
  assert.equal(check(stringInArray).ok, false);
});

test('rejects a wrong array length, wrong schema version and an inconsistent top genre', () => {
  const shortHours = validPayload();
  shortHours.hours = [0.5, 0.5];
  assert.equal(check(shortHours).ok, false);
  const wrongVersion = validPayload();
  wrongVersion.schemaVersion = 2;
  assert.equal(check(wrongVersion).ok, false);
  const wrongTop = validPayload();
  wrongTop.summary.topBuildGenre = 'cs_pop';
  assert.equal(check(wrongTop).ok, false);
  const sameSecond = validPayload();
  sameSecond.summary.secondBuildGenre = 'br_metal';
  assert.equal(check(sameSecond).ok, false);
});

test('identical payloads give 100 percent similarity and disjoint mixes give a low one', () => {
  const payload = validPayload();
  assert.equal(similarityPercent(cosine(buildVector(payload, taxonomy), buildVector(payload, taxonomy))), 100);
  const other = validPayload();
  other.build = { atf_classical: 1 };
  other.place = { hr: 1 };
  other.hours = [1, 0, 0, 0, 0, 0];
  other.weekdays = [0, 0, 0, 0, 0, 1, 0];
  const percent = similarityPercent(cosine(buildVector(payload, taxonomy), buildVector(other, taxonomy)));
  assert.ok(percent < 15, `expected a low similarity, got ${percent}`);
});

test('vector has 39 dimensions', () => {
  assert.equal(buildVector(validPayload(), taxonomy).length, 18 + 8 + 6 + 7);
});

test('classifier: longest prefix wins', () => {
  const cases = {
    sys_script_aaaa1111: 'br_metal',
    sys_script_include_aaaa1111: 'si_jazz',
    sys_script_client_aaaa1111: 'cs_pop',
    sys_script_fix_aaaa1111: 'experimental',
    sys_ux_lib_asset_aaaa1111: 'ui_punk',
    sys_ux_macroponent_aaaa1111: 'uib_techno',
    sys_ux_something_new_aaaa1111: 'uib_techno',
    sys_ui_policy_action_aaaa1111: 'uip_easy',
    sys_ui_page_aaaa1111: 'ui_punk',
    sys_hub_flow_aaaa1111: 'flow_fi',
    sys_hub_unknown_thing_aaaa1111: 'flow_fi',
    sp_carousel_slide_aaaa1111: 'portal_indie',
    sys_module_x_snc_demo_bom_json: 'si_jazz',
    sys_dictionary_incident_u_field: 'schema_drone',
    sys_choice_incident_state: 'schema_drone',
    sn_aia_agent_aaaa1111: 'ai_hyperpop',
    sys_generative_ai_config_aaaa1111: 'ai_hyperpop',
    sys_atf_step_aaaa1111: 'atf_classical',
    sys_pd_lane_aaaa1111: 'decision_prog',
    sys_cs_topic_aaaa1111: 'experimental',
    some_unknown_table_aaaa1111: 'experimental'
  };
  Object.entries(cases).forEach(([name, genre]) => assert.equal(classifier.classifyName(name), genre, name));
});

test('classifier: ignored classes are dropped', () => {
  ['sys_scope_privilege_aaaa1111', 'mb_dashboard_stats_aaaa1111', 'sys_user_preference_aaaa1111', 'sys_user_list_aaaa1111', 'sys_metadata_delete', 'ua_aaaa1111'].forEach((name) =>
    assert.equal(classifier.classifyName(name), null, name)
  );
  assert.equal(classifier.classifyName('sys_user_group_aaaa1111'), 'experimental');
});

test('place rules run top to bottom, first match wins', () => {
  assert.equal(classifier.classifyScope(''), 'global_citizen');
  assert.equal(classifier.classifyScope('global'), 'global_citizen');
  assert.equal(classifier.classifyScope('x_acme_payroll'), 'custom_builder');
  assert.equal(classifier.classifyScope('sn_hr_core'), 'hr');
  assert.equal(classifier.classifyScope('sn_customerservice'), 'csm');
  assert.equal(classifier.classifyScope('sn_sec_cmn'), 'security');
  assert.equal(classifier.classifyScope('sn_grc'), 'grc');
  assert.equal(classifier.classifyScope('sn_compliance'), 'grc');
  assert.equal(classifier.classifyScope('sn_aia'), 'platform_tinkerer');
  assert.equal(classifier.classifyScope('com.glide.thing'), 'other');
});

test('activity buckets', () => {
  assert.equal(classifier.activityBucketFor(9), null);
  assert.equal(classifier.activityBucketFor(10), '10-99');
  assert.equal(classifier.activityBucketFor(19), '10-99');
  assert.equal(classifier.activityBucketFor(99), '10-99');
  assert.equal(classifier.activityBucketFor(100), '100-499');
  assert.equal(classifier.activityBucketFor(1999), '500-1999');
  assert.equal(classifier.activityBucketFor(2000), '2000+');
  assert.equal(classifier.activityBucketFor(90000), '2000+');
});
