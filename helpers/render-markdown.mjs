// How articles, guides, Step essays and site pages turn from Markdown into the
// page's HTML. Shared by the site build (Node) and the editor's preview pane
// (the browser, for Step essays and site pages), so the preview shows exactly
// what will be published. editor/live-preview.js still repeats renderBody and
// contentMain for articles and guides: change it too when these change. Keep this
// file free of Node-only imports: it may import only "marked".
import { Marked } from 'marked';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plain = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
export const headingId = text => plain(text).toLowerCase()
  .replace(/&[a-z]+;/g, ' ').replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-');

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

// Page design for a piece. One guide keeps the extra styling it was written with.
export const GUIDE_STYLE = {
  surrender: { article: 'boundaries-guide surrender-guide', body: 'prose-reading boundary-body surrender-body', css: ['/css/boundaries.css', '/css/surrender.css'] },
};
const OTHER_GUIDES = [
  ['/guides/finding-help/', 'Finding Help', 'Could Al-Anon be for you?'],
  ['/guides/surrender/', 'Surrender', 'Letting go of control over someone else’s drinking'],
  ['/guides/detachment-with-love/', 'Detachment with Love', 'Caring without taking over'],
  ['/guides/boundaries/', 'Setting Boundaries', 'Decide, explain, follow through'],
];

const longDate = value => {
  const d = value instanceof Date ? value : new Date(`${String(value).slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

const listBox = (heading, rows) => `<div class="dp-box"><h2>${heading}</h2><ul>${rows.map(r => `<li><a href="${esc(r[0])}">${esc(r[1])}</a><span>${esc(r[2])}</span></li>`).join('')}</ul></div>`;

// ---- Parts of the newer guide layout, shared with the Twelve Steps guide ----

/** The box at the top of a guide, or nothing when it has no points. The title is optional. */
export function guideBox(item) {
  const points = Array.isArray(item.takeaways) ? item.takeaways.filter(Boolean) : [];
  if (!points.length) return '';
  const title = String(item.takeaways_heading || '').trim();
  return `<section class="dp-text-panel dp-takeaways" ${title ? `aria-labelledby="main-takeaways"><h2 id="main-takeaways">${esc(title)}</h2>` : 'aria-label="Main points">'}<ul>${points.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`;
}
/** "By Daily Paths · Updated December 28, 2026" */
export function guideByline(item) {
  return [item.author && `By ${esc(item.author)}`, item.updated && longDate(item.updated) && `Updated ${longDate(item.updated)}`].filter(Boolean).join(' &nbsp;·&nbsp; ');
}
export const GUIDE_ABOUT = '<p class="dp-guide-about">Written by people with lived experience of someone else’s drinking who practice the Twelve Step program of recovery.</p>';
/** The list of other guides at the end of a guide. */
export const otherGuides = path => listBox('Other guides', OTHER_GUIDES.filter(g => g[0] !== path).slice(0, 3));

/** Everything inside <main> for an article or guide.
 *  A guide with "takeaways" gets the newer guide layout: takeaways first, a
 *  contents list that follows the reader, and the other guides at the end. */
export function contentMain(item) {
  const isGuide = item.content_type === 'guide';
  const style = (isGuide && GUIDE_STYLE[item.slug]) || {};
  const body = renderBody(item.body);
  const topBox = isGuide ? guideBox(item) : '';
  const newLayout = Boolean(topBox);
  const article = `<article class="rd-article tg-article${style.article ? ' ' + style.article : ''}">${item.author && !newLayout ? `<p class="story-byline">By ${esc(item.author)}</p>` : ''}<div class="${style.body || 'tg-section prose-reading'}">\n${body}\n</div></article>`;

  const sections = [...body.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi)].map(m => [m[1], m[2]]).filter(([, t]) => plain(t).trim());
  const contents = isGuide && sections.length >= 4
    ? `<div class="dp-box dp-contents"><nav class="boundary-contents" aria-label="In this guide"><h2>In this guide</h2><ul>${sections.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav></div>` : '';
  const guides = OTHER_GUIDES.filter(g => g[0] !== item.path).slice(isGuide ? 0 : 1, 3);
  const box = listBox;
  const topic = item.readings_topic ? String(item.readings_topic).toLowerCase() : '';
  const side = item.readings.slice(0, 5), more = item.readings.slice(5, 11);
  const sidebar = [
    contents,
    box(isGuide ? 'Other guides' : 'Guides for this', guides),
    side.length ? box(topic ? `Readings on ${esc(topic)}` : 'Related readings', side.map(r => [r.path, r.title, r.date])) : '',
  ].filter(Boolean).join('\n        ');
  const byline = newLayout ? guideByline(item) : '';
  const columns = newLayout ? `
    ${topBox}
    <aside class="dp-side" aria-label="Contents">
        ${contents}
    </aside>
    <div class="dp-col">
      ${article}
      ${GUIDE_ABOUT}
      <div class="dp-guide-next">${box('Other guides', guides)}${side.length ? box(topic ? `Readings on ${esc(topic)}` : 'Related readings', side.map(r => [r.path, r.title, r.date])) : ''}</div>
    </div>` : '';
  const crumb = isGuide ? ['Guides', '/guides/'] : ['Articles', '/articles/'];
  const main = `
  <section class="dp-band dp-band--light" aria-labelledby="page-title"><div class="dp-wrap">
    <p class="dp-crumbs"><a href="/">Daily Paths</a> &nbsp;/&nbsp; <a href="${crumb[1]}">${crumb[0]}</a></p>
    <h1 id="page-title">${esc(item.title)}</h1>
    ${item.subtitle ? `<p class="dp-sub">${esc(item.subtitle)}</p>` : ''}${byline ? `
    <p class="dp-by">${byline}</p>` : ''}
  </div></section>
  <section class="dp-page dp-cms${newLayout ? ' dp-guide' : ''}"><div class="dp-wrap">${newLayout ? columns : `
    <div class="dp-col">
      ${item.hero_url && !isGuide ? `<figure class="dp-hero-img"><img data-cms-hero="" src="${esc(item.hero_url)}" alt="${esc(item.hero_alt)}"></figure>` : ''}
      ${article}
    </div>
    <aside class="dp-side" aria-label="Go deeper">
        ${sidebar}
    </aside>`}
  </div></section>
  ${more.length ? `<section class="dp-related" aria-labelledby="more-readings"><div class="dp-wrap"><h2 id="more-readings">${topic ? `More daily reflections on ${esc(topic)}` : 'More daily reflections'}</h2><div class="dp-cards">${more.map(r => `<a href="${esc(r.path)}"><span class="dp-d">${esc(r.date)}</span><span class="dp-t">${esc(r.title)}</span></a>`).join('')}</div></div></section>` : ''}
`;
  return main;
}

/** Text with "Al-Anon" kept on one line (the build does this to whole pages). */
export function keepAlAnonTogetherIn(html) {
  return String(html).split(/(<[^>]+>)/).map((part, i, all) => i % 2 === 0 && part.includes('Al-Anon') && all[i - 1] !== '<span class="dp-nw">' ? part.replace(/Al-Anon/g, '<span class="dp-nw">Al-Anon</span>') : part).join('');
}

// ---- Site pages (About, Support, Privacy, Terms) ----

const escPage = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// "{.a .b}" or "{#id}" at the end of some text.
const ATTR = /\s*\{((?:[.#][\w-]+\s*)+)\}\s*$/;
function attrs(spec) {
  const classes = [...spec.matchAll(/\.([\w-]+)/g)].map(m => m[1]);
  const id = spec.match(/#([\w-]+)/)?.[1];
  return { classes, id };
}

export function pageMarkdown(text) {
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

/** A site page's body: sections at each heading. storeButtons is the app-store buttons HTML. */
export function renderPageSections(body, layout, storeButtons = '') {
  // Custom blocks first, so Markdown leaves them alone.
  const kept = [];
  const keep = html => `\n\n<!--keep:${kept.push(html) - 1}-->\n\n`;
  let text = String(body || '').replace(/\r\n/g, '\n');
  text = text.replace(/^::: faq (.+)\n([\s\S]*?)\n:::$/gm, (m, q, a) => keep(`<details class="faq-item">\n<summary>${escPage(q.trim())}</summary>\n${pageMarkdown(a)}</details>`));
  text = text.replace(/^::: app-buttons\n?:::$/gm, () => keep(storeButtons));
  let html = pageMarkdown(text).replace(/<!--keep:(\d+)-->/g, (m, n) => kept[n]);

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

/** The page content before the site's plain-page frame (title band) is added. */
export function pageContent(item, layout, storeButtons = '') {
  const sections = renderPageSections(item.body, layout, storeButtons);
  const head = `<h1 class="page-title">${escPage(item.title)}</h1>${item.subtitle ? `\n<p class="page-description">${escPage(item.subtitle)}</p>` : ''}${item.updated ? `\n<p class="page-meta">Last updated: ${escPage(item.updated)}</p>` : ''}`;
  const bodyContent = layout === 'about'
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
  return bodyContent;
}
