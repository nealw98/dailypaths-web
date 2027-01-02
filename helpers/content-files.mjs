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
import yaml from 'js-yaml';
import { wrapInLayout } from '../templates/base.mjs';
import { LAUNCH_REVIEW } from './launch-review.mjs';
import { keepAlAnonTogether } from './editorial-policy.mjs';
import { esc, headingId, renderBody, contentMain, GUIDE_STYLE } from './render-markdown.mjs';

export { headingId, renderBody };

export const CONTENT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');
const SECTIONS = { articles: 'article', guides: 'guide', steps: 'step' };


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

export function renderContentPage(item, { origin = '' } = {}) {
  const isGuide = item.content_type === 'guide';
  const style = (isGuide && GUIDE_STYLE[item.slug]) || {};
  const body = renderBody(item.body);
  const main = contentMain(item);
  const description = item.description || item.summary;
  const structured = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'Article',
    headline: item.title, description,
    ...(item.hero_url ? { image: new URL(item.hero_url, origin || 'https://dailypaths.org').href } : {}),
    author: item.author && item.author !== 'Daily Paths' ? { '@type': 'Person', name: item.author } : { '@type': 'Organization', name: 'Daily Paths' },
    publisher: { '@type': 'Organization', name: 'Daily Paths' },
    ...(item.published ? { datePublished: String(item.published instanceof Date ? item.published.toISOString().slice(0, 10) : item.published) } : {}),
    ...(item.updated ? { dateModified: String(item.updated instanceof Date ? item.updated.toISOString().slice(0, 10) : item.updated) } : {}),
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
  const scripts = [body.includes('data-story-insert') ? '<script defer src="/js/story-insert-view.js"></script>' : '', '<script src="/js/inserts.js?v=20260924" defer></script>', main.includes('dp-guide') ? '<script src="/js/guide-contents.js" defer></script>' : '', editLink(item)].filter(Boolean);
  html = html.replace('</body>', () => scripts.join('\n') + '\n</body>');
  return keepAlAnonTogether(html);
}

/** The "Edit this page" button (js/edit-link.js shows it only to people signed in to the editor). */
export function editLink(item) {
  const collection = { article: 'articles', guide: 'guides', step: 'steps' }[item.content_type];
  return `<script defer src="/js/edit-link.js" data-entry="${collection}/${esc(item.slug)}"></script>`;
}

/** Writes every piece's page into the built site. */
export function applyContent(outDir, items, { origin } = {}) {
  for (const item of items) {
    const dest = join(outDir, item.path, 'index.html');
    if (item.content_type === 'step') continue; // templates/steps.mjs builds the whole Step page
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, renderContentPage(item, { origin }));
  }
}

/** A date field as YYYY-MM-DD, whether or not the editor put quotes around it. */
const dateOnly = d => !d ? '' : d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10);

/** The first paragraph as plain text, cut at a sentence end, for the home page feature. */
function openingLines(body, max = 280) {
  const first = String(body || '').split(/\r?\n\s*\r?\n/).map(p => p.trim()).find(p => p && !/^(#|>|!|<|:::|[-*] |---)/.test(p)) || '';
  const text = first.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]*>/g, '').replace(/[*_`]/g, '').replace(/\s+/g, ' ');
  if (text.length <= max) return text;
  const cut = text.slice(0, max), end = Math.max(...['. ', '? ', '! '].map(s => cut.lastIndexOf(s)));
  return end > 80 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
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
    const data = { title: item.card_title, path: item.path, description: LAUNCH_REVIEW.metadata[item.path]?.description || item.summary, image: item.hero_url, alt: item.hero_alt, category: 'Article', author: LAUNCH_REVIEW.metadata[item.path]?.author || item.author, published: dateOnly(item.published), opening: openingLines(item.body), cms: true };
    const existing = wanted.find(x => x.path === item.path);
    if (existing) { data.category = existing.category; Object.assign(existing, data); } else wanted.push(data);
  }
}
