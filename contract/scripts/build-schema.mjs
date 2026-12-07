// Generates payload.schema.json from taxonomy.json so ids can never drift.
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('..', import.meta.url);
const taxonomy = JSON.parse(readFileSync(new URL('taxonomy.json', here), 'utf8'));
const genreIds = taxonomy.genres.map((genre) => genre.id);
const placeIds = taxonomy.places.map((place) => place.id);
const proportion = { type: 'number', minimum: 0, maximum: 1 };
const proportionBlock = (ids) => ({
  type: 'object',
  properties: Object.fromEntries(ids.map((id) => [id, proportion])),
  additionalProperties: false
});
const fixedArray = (length) => ({ type: 'array', items: proportion, minItems: length, maxItems: length });
const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Builder Recap payload',
  type: 'object',
  required: ['schemaVersion', 'appVersion', 'year', 'build', 'place', 'hours', 'weekdays', 'summary', 'visibility'],
  properties: {
    schemaVersion: { type: 'integer', const: taxonomy.schemaVersion },
    appVersion: { type: 'string', pattern: '^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)$', maxLength: 16 },
    year: { type: 'integer', minimum: 2000, maximum: 2100 },
    build: proportionBlock(genreIds),
    place: proportionBlock(placeIds),
    hours: fixedArray(taxonomy.hourBuckets.length),
    weekdays: fixedArray(taxonomy.weekdays.length),
    summary: {
      type: 'object',
      required: ['topBuildGenre', 'topPlace', 'activityBucket'],
      properties: {
        topBuildGenre: { type: 'string', enum: genreIds },
        secondBuildGenre: { type: 'string', enum: genreIds },
        topPlace: { type: 'string', enum: placeIds },
        activityBucket: { type: 'string', enum: taxonomy.activityBuckets.map((bucket) => bucket.id) }
      },
      additionalProperties: false
    },
    visibility: {
      type: 'object',
      required: ['showCodeInConstellations'],
      properties: { showCodeInConstellations: { type: 'boolean' } },
      additionalProperties: false
    }
  },
  additionalProperties: false
};
writeFileSync(new URL('payload.schema.json', here), JSON.stringify(schema, null, 2) + '\n');
const visibilitySchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Builder Recap visibility patch',
  type: 'object',
  required: ['showCodeInConstellations'],
  properties: { showCodeInConstellations: { type: 'boolean' } },
  additionalProperties: false
};
writeFileSync(new URL('visibility.schema.json', here), JSON.stringify(visibilitySchema, null, 2) + '\n');
console.log('schemas written');
