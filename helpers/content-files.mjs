// Articles, guides and Step essays, written as text files in content/.
//
// This replaces the Story Room. Each file is a few labelled fields at the top
// (title, summary, author, picture, related readings) and then the text in
// Markdown: ## for a section heading, > for a pull quote, **bold**, *italic*,
// [links](/path/). The look of every page — fonts, colours, layout, sidebar —
// is set here and in the site's style sheets, never in the text files, so a
// design change reaches every piece at once.
//
// A few boxes that plain Markdown has no word for are written as
//   ::: story      a shaded story or practice box
//   ::: safety     the pink safety box
//   ::: checklist  the boxed checklist in Setting Boundaries
//   ::: illustration  a picture that enlarges, with its text description
//   ::: more Title    a fold-out list
// and closed with a line holding only ":::". The editor at /editor/ writes
// these for you.
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';
import yaml from 'js-yaml';
import { wrapInLayout } from '../templates/base.mjs';
import { LAUNCH_REVIEW } from './launch-review.mjs';
import { keepAlAnonTogether } from './editorial-policy.mjs';

export const CONTENT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');
const SECTIONS = { articles: 'article', guides: 'guide', steps: 'step' };

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
export const headingId = text => plain(text).toLowerCase()
  .replace(/&[a-z]+;/g, ' ').replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-');

/** Every published file in content/, as the build's list of pieces. */
export function loadContent(dir = CONTENT_DIR) {
  const items = [];
  for (const [folder, type] of Object.entries(SECTIONS)) {
    const path = join(dir, folder);
    if (!existsSync(path)) continue;
    for (const file of readdirSync(path).filter(f => f.endsWith('.md')).sort()) {
      const source = readFileSync(join(path, file), 'utf8');
      const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
      if (!match) throw new Error(`content/${folder}/${file} has no labelled fields at the top (between two --- lines).`);
      const fields = yaml.load(match[1]) || {};
      if (!fields.title) throw new Error(`content/${folder}/${file} has no title.`);
      if (fields.draft === true) continue;
      const slug = file.replace(/\.md$/, '');
      items.push({
        ...fields,
        id: `${folder}/${slug}`,
        slug,
        content_type: type,
        path: type === 'step' ? fields.step_page || `/steps/${slug}/` : `/${folder}/${slug}/`,
        card_title: fields.card_title || fields.title,
        author: fields.author || '',
        summary: fields.summary || '',
        hero_url: fields.hero_image || '',
        hero_alt: fields.hero_alt || '',
        readings: Array.isArray(fields.readings) ? fields.readings.filter(r => r && r.path && r.title) : [],
        body: match[2],
      });
    }
  }
  return items;
}

/** Markdown to the page's article HTML. */
export function renderBody(markdown) {
  const md = new Marked({ gfm: true });
  const used = new Map();
  const uniqueId = text => {
    const base = headingId(text) || 'section';
    const n = used.get(base) || 0;
    used.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
  let figures = 0;
  md.use({
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        return `<h${depth} id="${uniqueId(inner)}">${inner}</h${depth}>\n`;
      },
      blockquote({ tokens }) {
        return `<blockquote class="tg-thesis">${this.parser.parse(tokens)}</blockquote>\n`;
      },
    },
  });
  const blocks = [];
  const keep = html => `\n\n<!--block:${blocks.push(html) - 1}-->\n\n`;
  const text = String(markdown).replace(/\r\n/g, '\n').replace(/^:::[ \t]*([a-z-]+)[ \t]*(.*)\n([\s\S]*?)\n:::[ \t]*$/gm, (_, kind, arg, inner) => {
    if (kind === 'illustration') {
      const fields = {};
      const lines = inner.split('\n');
      while (lines.length && /^[a-z]+:\s/.test(lines[0])) {
        const [, key, value] = lines.shift().match(/^([a-z]+):\s*(.*)$/);
        fields[key] = value.trim();
      }
      const description = lines.join('\n').split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).join('\n');
      const n = ++figures;
      return keep(`<figure class="story-insert"><button type="button" data-story-insert="" aria-label="Enlarge ${esc(fields.name || fields.alt)}"><img src="${esc(fields.image)}" alt="${esc(fields.alt)}" loading="lazy"${description ? ` aria-describedby="story-insert-transcript-${n}"` : ''}></button>${description ? `<div class="story-insert-transcript" id="story-insert-transcript-${n}">\n${esc(description)}</div>` : ''}</figure>`);
    }
    const html = md.parse(inner);
    if (kind === 'more') return keep(`<details class="surrender-more"><summary>${esc(arg || 'More')}</summary>${html}</details>`);
    if (kind === 'safety') return keep(`<aside class="dp-text-panel dp-text-panel--safety" aria-label="Safety information">${html}</aside>`);
    if (kind === 'checklist') {
      const label = html.match(/<h[2-4] id="([^"]+)"/)?.[1];
      return keep(`<aside class="boundary-insert boundary-insert--preparation"${label ? ` aria-labelledby="${label}"` : ''}>${html}</aside>`);
    }
    return keep(`<aside class="dp-text-panel dp-text-panel--story" aria-label="Story insert">${html}</aside>`);
  });
  return md.parse(text).replace(/<!--block:(\d+)-->/g, (_, n) => blocks[n]).trim();
}

// Page design for a piece. Two guides keep the extra styling they were written with.
const GUIDE_STYLE = {
  boundaries: { article: 'boundaries-guide', css: ['/css/boundaries.css'] },
  surrender: { article: 'boundaries-guide surrender-guide', body: 'prose-reading boundary-body surrender-body', css: ['/css/boundaries.css', '/css/surrender.css'] },
};
const OTHER_GUIDES = [
  ['/guides/finding-help/', 'Finding Help', 'Could Al-Anon be for you?'],
  ['/guides/surrender/', 'Surrender', 'Letting go of control over someone else’s drinking'],
  ['/guides/detachment-with-love/', 'Detachment with Love', 'Caring without taking over'],
  ['/guides/boundaries/', 'Setting Boundaries', 'Decide, explain, follow through'],
];

export function renderContentPage(item, { origin = '' } = {}) {
  const isGuide = item.content_type === 'guide';
  const style = (isGuide && GUIDE_STYLE[item.slug]) || {};
  const body = renderBody(item.body);
  const article = `<article class="rd-article tg-article${style.article ? ' ' + style.article : ''}">${item.author ? `<p class="story-byline">By ${esc(item.author)}</p>` : ''}<div class="${style.body || 'tg-section prose-reading'}">\n${body}\n</div></article>`;

  const sections = [...body.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi)].map(m => [m[1], m[2]]).filter(([, t]) => plain(t).trim());
  const contents = isGuide && sections.length >= 4
    ? `<div class="dp-box dp-contents"><nav class="boundary-contents" aria-label="In this guide"><h2>In this guide</h2><ul>${sections.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav></div>` : '';
  const guides = OTHER_GUIDES.filter(g => g[0] !== item.path).slice(isGuide ? 0 : 1, 3);
  const box = (heading, rows) => `<div class="dp-box"><h2>${heading}</h2><ul>${rows.map(r => `<li><a href="${esc(r[0])}">${esc(r[1])}</a><span>${esc(r[2])}</span></li>`).join('')}</ul></div>`;
  const topic = item.readings_topic ? String(item.readings_topic).toLowerCase() : '';
  const side = item.readings.slice(0, 5), more = item.readings.slice(5, 11);
  const sidebar = [
    contents,
    box(isGuide ? 'Other guides' : 'Guides for this', guides),
    side.length ? box(topic ? `Readings on ${esc(topic)}` : 'Related readings', side.map(r => [r.path, r.title, r.date])) : '',
  ].filter(Boolean).join('\n        ');
  const crumb = isGuide ? ['Guides', '/guides/'] : ['Articles', '/articles/'];
  const main = `
  <section class="dp-band dp-band--light" aria-labelledby="page-title"><div class="dp-wrap">
    <p class="dp-crumbs"><a href="/">Daily Paths</a> &nbsp;/&nbsp; <a href="${crumb[1]}">${crumb[0]}</a></p>
    <h1 id="page-title">${esc(item.title)}</h1>
    ${item.subtitle ? `<p class="dp-sub">${esc(item.subtitle)}</p>` : ''}
  </div></section>
  <section class="dp-page dp-cms"><div class="dp-wrap">
    <div class="dp-col">
      ${item.hero_url && !isGuide ? `<figure class="dp-hero-img"><img data-cms-hero="" src="${esc(item.hero_url)}" alt="${esc(item.hero_alt)}"></figure>` : ''}
      ${article}
    </div>
    <aside class="dp-side" aria-label="Go deeper">
        ${sidebar}
    </aside>
  </div></section>
  ${more.length ? `<section class="dp-related" aria-labelledby="more-readings"><div class="dp-wrap"><h2 id="more-readings">${topic ? `More daily reflections on ${esc(topic)}` : 'More daily reflections'}</h2><div class="dp-cards">${more.map(r => `<a href="${esc(r.path)}"><span class="dp-d">${esc(r.date)}</span><span class="dp-t">${esc(r.title)}</span></a>`).join('')}</div></div></section>` : ''}
`;
  const description = item.description || item.summary;
  const structured = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Article',
    headline: item.title, description,
    ...(item.hero_url ? { image: new URL(item.hero_url, origin || 'https://dailypaths.org').href } : {}),
    author: item.author && item.author !== 'Daily Paths' ? { '@type': 'Person', name: item.author } : { '@type': 'Organization', name: 'Daily Paths' },
    publisher: { '@type': 'Organization', name: 'Daily Paths' },
    ...(item.published ? { datePublished: String(item.published instanceof Date ? item.published.toISOString().slice(0, 10) : item.published) } : {}),
    mainEntityOfPage: (origin || 'https://dailypaths.org') + item.path,
  }, null, 2);
  let html = wrapInLayout({
    title: `${item.seo_title || item.title} | Daily Paths`,
    description,
    canonicalPath: item.path,
    bodyContent: main,
    structuredData: structured,
    ogType: 'article',
    ogImage: item.share_image || item.hero_url || undefined,
    bodyClass: `page-topic-detail page-${item.slug}`,
    navSection: isGuide ? 'guides' : 'articles',
  });
  const css = ['/css/article-content.css', ...(style.css || []), '/css/inserts.css?v=20260924'];
  html = html.replace('</head>', () => css.map(href => `<link rel="stylesheet" href="${href}">`).join('\n') + '\n</head>');
  const scripts = [body.includes('data-story-insert') ? '<script defer src="/js/story-insert-view.js"></script>' : '', '<script src="/js/inserts.js?v=20260924" defer></script>', editLink(item)].filter(Boolean);
  html = html.replace('</body>', () => scripts.join('\n') + '\n</body>');
  return keepAlAnonTogether(html);
}

/** The "Edit this page" button (js/edit-link.js shows it only to people signed in to the editor). */
export function editLink(item) {
  const collection = { article: 'articles', guide: 'guides', step: 'steps' }[item.content_type];
  return `<script defer src="/js/edit-link.js" data-entry="${collection}/${esc(item.slug)}"></script>`;
}

/** A Step essay goes into the Step's own chapter page, which the build has already written. */
export function placeStepEssay(page, item) {
  const start = page.indexOf('<div class="dp-essay">');
  const pagerAt = page.indexOf('<p class="dp-about">', start);
  const close = page.lastIndexOf('</div>', pagerAt);
  if (start < 0 || pagerAt < 0 || close < start) throw new Error(`Could not find where the essay goes on ${item.path}.`);
  const html = page.slice(0, start) + `<div class="dp-essay">\n<div>\n${renderBody(item.body)}\n</div>\n      ` + page.slice(close);
  return keepAlAnonTogether(html.replace('</body>', () => editLink(item) + '\n</body>'));
}

/** Writes every piece's page into the built site. */
export function applyContent(outDir, items, { origin } = {}) {
  for (const item of items) {
    const dest = join(outDir, item.path, 'index.html');
    if (item.content_type === 'step') {
      if (!existsSync(dest)) throw new Error(`${item.id}: no Step page at ${item.path} to put the essay in.`);
      writeFileSync(dest, placeStepEssay(readFileSync(dest, 'utf8'), item));
      continue;
    }
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, renderContentPage(item, { origin }));
  }
}

/** Article and guide hubs list each piece with its card title, summary and picture. */
export const REDIRECTS = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'content-redirects.json'), 'utf8')).redirects;
export function syncCatalog(items, articles, guides) {
  LAUNCH_REVIEW.deferred = LAUNCH_REVIEW.deferred.filter(p => !items.some(i => i.path === p));
  // An old address that now forwards to a newer piece is not listed again.
  const moved = new Set(REDIRECTS.map(r => r.path));
  for (const list of [articles, guides]) for (let n = list.length - 1; n >= 0; n--) if (moved.has(list[n].path)) list.splice(n, 1);
  for (const item of items) {
    if (item.content_type === 'step') continue;
    const wanted = item.content_type === 'guide' ? guides : articles;
    const other = item.content_type === 'guide' ? articles : guides;
    const old = other.findIndex(x => x.path === item.path);
    if (old >= 0) other.splice(old, 1);
    const data = { title: item.card_title, path: item.path, description: LAUNCH_REVIEW.metadata[item.path]?.description || item.summary, image: item.hero_url, alt: item.hero_alt, category: 'Article', author: LAUNCH_REVIEW.metadata[item.path]?.author || item.author, cms: true };
    const existing = wanted.find(x => x.path === item.path);
    if (existing) { data.category = existing.category; Object.assign(existing, data); } else wanted.push(data);
  }
}
