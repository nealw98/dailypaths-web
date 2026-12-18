// Builds /search-pages.json for the site-wide search page (js/site-search.js).
// Daily readings already have their own index (/readings-search.json); this one
// covers the longer pieces: articles, guides, the Step essays and the reference
// pages. It reads the finished pages in the output folder, so whatever the Story
// Room published is what gets searched.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', hellip: '…' };
const decode = text => text
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name.toLowerCase()] ?? whole);
const plain = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function readPage(file) {
  const html = readFileSync(file, 'utf8');
  if (/http-equiv="refresh"/i.test(html)) return null; // a redirect, not a page
  let main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/) || [])[1];
  if (!main) return null;
  const title = plain((main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
  const description = decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '');
  // Drop the title band, the sidebar and everything after it (related links),
  // and anything that is not part of the piece itself.
  main = main.replace(/^\s*<section class="dp-band[\s\S]*?<\/section>/, '');
  const side = main.search(/<aside class="dp-side/);
  if (side >= 0) main = main.slice(0, side);
  main = main.replace(/<p class="story-byline"[\s\S]*?<\/p>/g, ' ');
  main = main.replace(/<(script|style|nav|form|button|figcaption|blockquote)\b[\s\S]*?<\/\1>/g, ' ');
  const headings = [];
  main = main.replace(/<(h[2-4])\b[^>]*>([\s\S]*?)<\/\1>/g, (_, tag, inner) => { headings.push(plain(inner)); return ' '; });
  const text = plain(main.replace(/<\/(p|li|div|section|td)>/g, ' $&'));
  if (!title || text.length < 80) return null;
  return { title, description, headings: headings.join(' · '), text };
}

function pagesUnder(outDir, folder) {
  const dir = join(outDir, folder);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && existsSync(join(dir, entry.name, 'index.html')))
    .map(entry => `/${folder}/${entry.name}/`);
}

export function buildSiteSearchIndex(outDir) {
  const groups = [
    ['article', pagesUnder(outDir, 'articles')],
    ['guide', pagesUnder(outDir, 'guides')],
    ['more', [...pagesUnder(outDir, 'steps'), '/essentials/', '/traditions/', '/concepts/']],
  ];
  const pages = [];
  for (const [type, paths] of groups) {
    for (const path of paths) {
      const file = join(outDir, path.slice(1), 'index.html');
      if (!existsSync(file)) continue;
      const page = readPage(file);
      if (page) pages.push({ type, url: path, ...page });
    }
  }
  writeFileSync(join(outDir, 'search-pages.json'), JSON.stringify(pages), 'utf-8');
  return pages.length;
}
