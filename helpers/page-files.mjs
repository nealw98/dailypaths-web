// Plain pages (About, Support, Privacy, Terms) written in content/pages/*.md
// and edited in the article editor. The words live in those files; the look
// lives here and in the style sheets.
//
// What can be written in a page's text, beyond ordinary formatting:
//   ## Heading           starts a new section (### also does, for Privacy)
//   # Part title {#id}   a part divider between groups of sections (Privacy);
//                        {#id} is the name used to link straight to it
//   ::: faq Question     a question that opens to show its answer (Support)
//   ::: app-buttons      the App Store and Google Play buttons (About)
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { wrapInLayout } from '../templates/base.mjs';
import { designPlainPage, storeButtons } from '../templates/ui.mjs';
import { keepAlAnonTogether } from './editorial-policy.mjs';
import { pageContent } from './render-markdown.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// How each page is laid out. `about` uses the About page's own section style.
const PAGES = {
  'about-project': { path: '/about-project/', bodyClass: 'page-about-project dp-only', layout: 'about' },
  support: { path: '/support/', bodyClass: 'page-support dp-only', layout: 'plain' },
  privacy: { path: '/privacy/', bodyClass: 'page-privacy dp-only', layout: 'plain' },
  terms: { path: '/terms/', bodyClass: 'page-terms dp-only', layout: 'plain' },
};

export function loadPage(slug) {
  const file = join(ROOT, 'content', 'pages', `${slug}.md`);
  if (!existsSync(file)) throw new Error(`content/pages/${slug}.md is missing.`);
  const m = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`content/pages/${slug}.md has no labelled fields at the top (between two --- lines).`);
  return { ...(yaml.load(m[1]) || {}), slug, body: m[2] };
}

export function renderPage(slug) {
  const page = PAGES[slug];
  const item = loadPage(slug);
  const bodyContent = pageContent(item, page.layout, storeButtons());
  const html = wrapInLayout({
    title: `${item.seo_title || item.title} | Al-Anon Daily Paths`,
    description: item.description || item.subtitle || '',
    canonicalPath: page.path,
    bodyContent: designPlainPage(bodyContent),
    bodyClass: page.bodyClass,
    ...(item.share_image ? { ogImage: item.share_image } : {}),
  });
  return keepAlAnonTogether(html.replace('</body>', () => `<script defer src="/js/edit-link.js" data-entry="pages/${slug}"></script>\n</body>`));
}

export const PAGE_SLUGS = Object.keys(PAGES);
