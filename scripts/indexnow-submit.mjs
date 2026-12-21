#!/usr/bin/env node
/**
 * Tells IndexNow (Bing and friends) which pages changed in this build.
 *
 *   node scripts/indexnow-submit.mjs <seo-lastmod before> <seo-lastmod after> [--dry-run]
 *
 * seo-lastmod.json holds a hash of every page in the sitemap, so a page whose
 * hash is new or different since the last build is a page that changed.
 * A failure here never breaks the build: the site is already published, and
 * Bing still finds the change through the sitemap, only later.
 */
import { readFileSync, existsSync } from 'node:fs';
import { BASE_URL } from '../helpers/config.mjs';
import { INDEXNOW_KEY, INDEXNOW_ENDPOINT } from '../helpers/indexnow.mjs';

const [beforePath, afterPath] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const dryRun = process.argv.includes('--dry-run');
if (!afterPath) {
  console.error('Usage: node scripts/indexnow-submit.mjs <before.json> <after.json> [--dry-run]');
  process.exit(1);
}

const pagesOf = (path) => (path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf-8')).pages || {} : {});
const before = pagesOf(beforePath);
const after = pagesOf(afterPath);

const changed = Object.entries(after)
  .filter(([path, page]) => before[path]?.hash !== page.hash)
  .map(([path]) => new URL(path, BASE_URL).href);

if (changed.length === 0) {
  console.log('IndexNow: no pages changed, nothing to send');
  process.exit(0);
}

const host = new URL(BASE_URL).host;
const body = {
  host,
  key: INDEXNOW_KEY,
  keyLocation: `${BASE_URL}/${INDEXNOW_KEY}.txt`,
  urlList: changed.slice(0, 10000),
};

console.log(`IndexNow: ${changed.length} changed page(s)`);
for (const url of changed.slice(0, 20)) console.log(`  ${url}`);
if (changed.length > 20) console.log(`  …and ${changed.length - 20} more`);

if (dryRun) {
  console.log('IndexNow: dry run, not sending');
  process.exit(0);
}

try {
  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  // 200 = accepted, 202 = accepted while the key is being checked.
  if (res.ok) {
    console.log(`IndexNow: sent (HTTP ${res.status})`);
  } else {
    console.warn(`::warning::IndexNow answered HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
} catch (err) {
  console.warn(`::warning::IndexNow could not be reached: ${err.message}`);
}
