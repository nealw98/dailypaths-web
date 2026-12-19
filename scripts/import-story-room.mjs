// One-time move of the Story Room's published pieces into plain text files.
//
// Reads each piece as it currently appears on the built site (docs/), so every
// correction the old build layered on top of the Story Room copy is kept, and
// writes content/<articles|guides|steps>/<slug>.md: a few labelled fields at the
// top (title, summary, author, picture, related readings), then the text.
//
// Kept for the record and in case a piece published in the Story Room after
// December 19, 2026 needs bringing over:  node scripts/import-story-room.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import TurndownService from 'turndown';

const cache = JSON.parse(readFileSync('data/story-room-cache.json', 'utf8'));
const decode = s => String(s || '')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const yaml = v => JSON.stringify(String(v ?? ''));

const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*', strongDelimiter: '**', hr: '---' });
td.keep([]);
// Text that the site joins up on its own ("Al-Anon" kept on one line).
td.addRule('nowrap', { filter: n => n.nodeName === 'SPAN', replacement: c => c });
td.addRule('style', { filter: ['style', 'script'], replacement: () => '' });
// Pull quotes are plain Markdown quotes; the site styles every quote as one.
td.addRule('pullquote', {
  filter: 'blockquote',
  replacement: c => '\n\n' + c.trim().split('\n').map(l => ('> ' + l).trimEnd()).join('\n') + '\n\n',
});
const box = (kind, inner) => `\n\n::: ${kind}\n${td.turndown(inner).trim()}\n:::\n\n`;
td.addRule('panels', {
  filter: n => n.nodeName === 'ASIDE',
  replacement: (_, n) => {
    const c = n.getAttribute('class') || '';
    const kind = c.includes('--safety') ? 'safety' : c.includes('boundary-insert') ? 'checklist' : 'story';
    return box(kind, n.innerHTML);
  },
});
td.addRule('illustration', {
  filter: n => n.nodeName === 'FIGURE' && /story-insert/.test(n.getAttribute('class') || ''),
  replacement: (_, n) => {
    const img = n.querySelector('img');
    const name = (n.querySelector('button')?.getAttribute('aria-label') || '').replace(/^Enlarge\s*/, '');
    const text = n.querySelector('.story-insert-transcript')?.textContent || '';
    const src = (img?.getAttribute('src') || '').replace('https://dailypaths.org', '');
    return `\n\n::: illustration\nimage: ${src}\nalt: ${img?.getAttribute('alt') || ''}\nname: ${name}\n\n${text.split('⏎').map(t => t.trim()).filter(Boolean).join('\n\n')}\n:::\n\n`;
  },
});
td.addRule('more', {
  filter: n => n.nodeName === 'DETAILS',
  replacement: (_, n) => {
    const summary = n.querySelector('summary')?.textContent.trim() || 'More';
    n.querySelector('summary')?.remove();
    return `\n\n::: more ${summary}\n${td.turndown(n.innerHTML).trim()}\n:::\n\n`;
  },
});
td.addRule('contents', { filter: n => n.nodeName === 'NAV', replacement: () => '' });
td.addRule('byline', { filter: n => n.nodeName === 'P' && n.getAttribute('class') === 'story-byline', replacement: () => '' });

function readingsFrom(main) {
  const seen = new Map();
  const add = (path, title, date) => { if (path && /^\/[a-z0-9-]+\/$/.test(path) && !seen.has(path)) seen.set(path, { title: decode(title), path, date: decode(date) }); };
  const side = main.match(/<aside class="dp-side"[\s\S]*?<\/aside>/)?.[0] || '';
  for (const box of side.match(/<div class="dp-box">[\s\S]*?<\/div>/g) || []) {
    if (!/<h2>(Related readings|Readings on)/.test(box)) continue;
    for (const m of box.matchAll(/<li><a href="([^"]+)">([\s\S]*?)<\/a><span>([\s\S]*?)<\/span><\/li>/g)) add(m[1], m[2], m[3]);
  }
  for (const m of main.matchAll(/<a href="([^"]+)"><span class="dp-d">([\s\S]*?)<\/span><span class="dp-t">([\s\S]*?)<\/span><\/a>/g)) add(m[1], m[3], m[2]);
  for (const m of main.matchAll(/<a href="([^"]+)" class="reading-card[^"]*">\s*<span class="reading-card-date">([\s\S]*?)<\/span>\s*<span class="reading-card-title">([\s\S]*?)<\/span>/g)) add(m[1], m[3], m[2].replace(/^.*·\s*/, ''));
  for (const m of main.matchAll(/<article><p class="sd-kicker">([\s\S]*?)<\/p><h3><a href="([^"]+)">([\s\S]*?)<\/a><\/h3>/g)) add(m[2], m[3], m[1]);
  return [...seen.values()];
}
const topicFrom = main => decode(main.match(/<h2>Readings on ([^<]+)<\/h2>/)?.[1] || main.match(/More daily reflections on ([^<]+)<\/h2>/)?.[1] || '');

for (const item of cache.feed) {
  const html = readFileSync(`docs${item.path}index.html`, 'utf8');
  const main = html.match(/<main\b[\s\S]*?<\/main>/)[0];
  const [, section, slug] = item.path.match(/^\/(articles|guides|steps)\/([^/]+)\/$/);
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1]);
  const title = decode(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
  const pageTitle = decode(html.match(/<title>([\s\S]*?)<\/title>/)?.[1]).replace(/ \| Daily Paths$/, '');
  const subtitle = decode(main.match(/<p class="dp-sub">([\s\S]*?)<\/p>/)?.[1]);
  let body, fields;
  if (section === 'steps') {
    const start = main.indexOf('<div class="dp-essay">');
    const essay = main.slice(start + 22, main.indexOf('<p class="dp-about">', start));
    body = td.turndown(essay.replace(/<\/div>\s*$/, '').replace(/^\s*<div>/, ''));
    fields = { title, step_page: item.path, published: item.published_at?.slice(0, 10) };
  } else {
    // The picture descriptions keep their line breaks; mark them before the conversion folds whitespace.
    const article = main.match(/<article\b[^>]*rd-article[\s\S]*?<\/article>/)[0]
      .replace(/(<div class="story-insert-transcript"[^>]*>)([\s\S]*?)(<\/div>)/g, (_, o, t, c) => o + t.replace(/\n+/g, ' ⏎ ') + c);
    body = td.turndown(article);
    const readings = readingsFrom(main);
    const hero = (item.hero_url || '').replace(/^https:\/\/daily-paths-story-room[^/]+\/api\/room\/media\/(.+)$/, '/assets/story-room/$1.webp');
    fields = {
      title, seo_title: pageTitle !== title ? pageTitle : undefined, card_title: item.card_title !== title ? item.card_title : undefined,
      subtitle, summary: item.summary, description: description !== item.summary ? description : undefined,
      author: item.author, hero_image: hero, hero_alt: item.hero_alt,
      published: item.published_at?.slice(0, 10), readings_topic: topicFrom(main) || undefined, readings,
    };
  }
  let front = '---\n';
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      front += v.length ? `${k}:\n` + v.map(r => `  - title: ${yaml(r.title)}\n    path: ${yaml(r.path)}\n    date: ${yaml(r.date)}`).join('\n') + '\n' : `${k}: []\n`;
    } else front += `${k}: ${yaml(v)}\n`;
  }
  front += '---\n\n';
  body = body.replace(/^(\s*)-   /gm, '$1- ').replace(/^(\s*)(\d+\.)  /gm, '$1$2 ').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim() + '\n';
  mkdirSync(`content/${section}`, { recursive: true });
  writeFileSync(`content/${section}/${slug}.md`, front + body);
  console.log(`content/${section}/${slug}.md`);
}
