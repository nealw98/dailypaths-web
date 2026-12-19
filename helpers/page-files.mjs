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
import { Marked } from 'marked';
import yaml from 'js-yaml';
import { wrapInLayout } from '../templates/base.mjs';
import { designPlainPage, storeButtons } from '../templates/ui.mjs';
import { keepAlAnonTogether } from './editorial-policy.mjs';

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

// "{.a .b}" or "{#id}" at the end of some text.
const ATTR = /\s*\{((?:[.#][\w-]+\s*)+)\}\s*$/;
function attrs(spec) {
  const classes = [...spec.matchAll(/\.([\w-]+)/g)].map(m => m[1]);
  const id = spec.match(/#([\w-]+)/)?.[1];
  return { classes, id };
}

function markdown(text) {
  const md = new Marked({ gfm: true });
  // A link written [text](url){.name} gets class="name".
  let html = md.parse(String(text || '').trim());
  html = html.replace(/(<a\b[^>]*?)>([\s\S]*?)<\/a>\{((?:\.[\w-]+\s*)+)\}/g, (m, open, label, spec) => `${open} class="${attrs(spec).classes.join(' ')}">${label}</a>`);
  // A paragraph ending in {.name} gets class="name".
  html = html.replace(/<p>([\s\S]*?)<\/p>/g, (m, inner) => {
    const a = inner.match(ATTR);
    return a ? `<p class="${attrs(a[1]).classes.join(' ')}">${inner.replace(ATTR, '')}</p>` : m;
  });
  // Links to other sites open in a new tab, as before.
  html = html.replace(/<a href="(https?:\/\/(?!dailypaths\.org)[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener noreferrer"');
  return html;
}

function renderBody(body, layout) {
  // Custom blocks first, so Markdown leaves them alone.
  const kept = [];
  const keep = html => `\n\n<!--keep:${kept.push(html) - 1}-->\n\n`;
  let text = String(body || '').replace(/\r\n/g, '\n');
  text = text.replace(/^::: faq (.+)\n([\s\S]*?)\n:::$/gm, (m, q, a) => keep(`<details class="faq-item">\n<summary>${esc(q.trim())}</summary>\n${markdown(a)}</details>`));
  text = text.replace(/^::: app-buttons\n?:::$/gm, () => keep(storeButtons()));
  let html = markdown(text).replace(/<!--keep:(\d+)-->/g, (m, n) => kept[n]);

  // Split into sections at each heading.
  const parts = html.split(/(?=<h[123]>)/);
  const out = [];
  for (const part of parts) {
    const h = part.match(/^<h([123])>([\s\S]*?)<\/h\1>\s*/);
    if (!h) { if (part.trim()) out.push(part.trim()); continue; }
    let title = h[2];
    const a = title.match(ATTR);
    const { classes, id } = a ? attrs(a[1]) : { classes: [], id: null };
    title = title.replace(ATTR, '');
    const rest = part.slice(h[0].length).trim();
    if (h[1] === '1') {
      out.push(`<h2 class="privacy-part"${id ? ` id="${id}"` : ''}>${title}</h2>`);
      if (rest) out.push(rest);
      continue;
    }
    if (layout === 'about') {
      // Paragraphs sit together in the editorial column; lists follow them.
      const inner = rest.replace(/(?:<p\b[\s\S]*?<\/p>\s*)+/g, ps => `<div class="ap-editorial">\n${ps.trim()}\n</div>\n`).replace(/<ul>/g, '<ul class="ap-resource-list">');
      out.push(`<section class="${['ap-section', ...classes].join(' ')}"${id ? ` id="${id}"` : ''}>\n<h2 class="ap-section-heading">${title}</h2>\n${inner.trim()}\n</section>`);
    } else {
      out.push(`<section class="${['content-section', ...classes].join(' ')}"${id ? ` id="${id}"` : ''}>\n<h${h[1]}>${title}</h${h[1]}>\n${rest}\n</section>`);
    }
  }
  return out.join('\n\n');
}

export function renderPage(slug) {
  const page = PAGES[slug];
  const item = loadPage(slug);
  const sections = renderBody(item.body, page.layout);
  const head = `<h1 class="page-title">${esc(item.title)}</h1>${item.subtitle ? `\n<p class="page-description">${esc(item.subtitle)}</p>` : ''}${item.updated ? `\n<p class="page-meta">Last updated: ${esc(item.updated)}</p>` : ''}`;
  const bodyContent = page.layout === 'about'
    ? `<span itemprop="author" itemscope itemtype="https://schema.org/Person"><meta itemprop="name" content="Neal W."></span>
<div class="content-page"><div class="content-container">
${head}
</div></div>
<div class="ap-body"><div class="ap-body-inner">
${sections}
</div></div>`
    : `<div class="content-page"><div class="content-container">
${head}
${sections}
</div></div>`;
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
