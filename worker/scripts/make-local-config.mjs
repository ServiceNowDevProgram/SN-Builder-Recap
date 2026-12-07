// Writes wrangler.local.toml (gitignored) from wrangler.toml with real D1 ids,
// so account details never land in the repo.
// Usage: node scripts/make-local-config.mjs <dev-database-id> <prod-database-id>
import { readFileSync, writeFileSync } from 'node:fs';
const [devId, prodId] = process.argv.slice(2);
if (!devId || !prodId) {
  console.error('usage: node scripts/make-local-config.mjs <dev-database-id> <prod-database-id>');
  process.exit(1);
}
const template = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const placeholder = 'REPLACE_WITH_DATABASE_ID';
const firstSplit = template.indexOf(placeholder);
const secondSplit = template.indexOf(placeholder, firstSplit + 1);
if (firstSplit < 0 || secondSplit < 0) throw new Error('expected two placeholders in wrangler.toml');
const output = template.slice(0, firstSplit) + devId + template.slice(firstSplit + placeholder.length, secondSplit) + prodId + template.slice(secondSplit + placeholder.length);
writeFileSync(new URL('../wrangler.local.toml', import.meta.url), output);
console.log('wrangler.local.toml written');
