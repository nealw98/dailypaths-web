/**
 * The Traditions and Concepts collections.
 *
 * 63 reflections carry a step_theme of "Tradition N" or "Concept N" rather than
 * "Step N" — 35 and 28 of them. Their category pill has rendered as dead text
 * because reading.mjs matches only /^Step (\d+)$/, and nothing else on the site
 * links to them by subject: they were reachable only through their month and the
 * previous/next chain. These two pages give them a home and the pills a
 * destination.
 *
 * Each entry is an anchor (#tradition-3), so a pill lands on the right section
 * without 24 thin pages — the smallest Concept carries a single reflection.
 *
 * The page title, introduction and the wording of each Tradition or Concept are
 * in content/pages/traditions.md and concepts.md (a `wording` list of twelve,
 * edited in the article editor). Until the wording is written and checked, the
 * sections carry their reflections alone rather than invented copy.
 */

import { wrapInLayout } from './base.mjs';
import { dpBand } from './ui.mjs';
import { bp } from '../helpers/config.mjs';
import { readingSlug } from '../helpers/slug-utils.mjs';
import { COLLECTION_PAGES } from '../helpers/collection-pages.mjs';
import { loadPage } from '../helpers/page-files.mjs';
import { Marked } from 'marked';

const ORDINALS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

/** Twelve entries each, awaiting their text. */
export const TRADITION_ENTRIES = ORDINALS.map((word, i) => ({ number: i + 1, word }));
export const CONCEPT_ENTRIES = ORDINALS.map((word, i) => ({ number: i + 1, word }));

const COLLECTIONS = {
  '/traditions/': {
    ...COLLECTION_PAGES.find(page => page.path === '/traditions/'),
    entries: TRADITION_ENTRIES,
    label: 'Tradition',
    slugPrefix: 'tradition',
    metaSubject: 'the Twelve Traditions of Al-Anon',
  },
  '/concepts/': {
    ...COLLECTION_PAGES.find(page => page.path === '/concepts/'),
    entries: CONCEPT_ENTRIES,
    label: 'Concept',
    slugPrefix: 'concept',
    metaSubject: 'the Twelve Concepts of Service in Al-Anon',
  },
};

/** The step_theme values that belong to a collection, e.g. "Tradition 3". */
export function collectionReadings(readings, label) {
  const pattern = new RegExp(`^${label} (\\d+)$`);
  const byNumber = new Map();
  for (const reading of readings) {
    const match = pattern.exec((reading.step_theme || '').trim());
    if (!match) continue;
    const number = Number(match[1]);
    if (!byNumber.has(number)) byNumber.set(number, []);
    byNumber.get(number).push(reading);
  }
  for (const list of byNumber.values()) list.sort((a, b) => a.day_of_year - b.day_of_year);
  return byNumber;
}

/**
 * Render /traditions/ or /concepts/.
 *
 * @param {string} path - '/traditions/' or '/concepts/'
 * @param {Array} readings - all 366 readings
 */
export function renderCollectionPage(path, readings) {
  const base = COLLECTIONS[path];
  if (!base) throw new Error(`Unknown collection page: ${path}`);
  // The title, introduction and (optionally) the wording of each Tradition or
  // Concept are in content/pages/traditions.md and concepts.md, edited in the
  // article editor under Site pages.
  const slug = path.replace(/\//g, '');
  const page = loadPage(slug);
  const collection = { ...base, title: page.title || base.title, entries: base.entries.map((entry, i) => ({ ...entry, text: (page.wording || [])[i] || entry.text })) };
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const byNumber = collectionReadings(readings, collection.label);
  const total = [...byNumber.values()].reduce((sum, list) => sum + list.length, 0);

  const sections = collection.entries.map(entry => {
    const entryReadings = byNumber.get(entry.number) || [];
    const anchor = `${collection.slugPrefix}-${entry.number}`;
    const items = entryReadings.map(reading => `
          <li><a href="${bp(`/${readingSlug(reading.day_of_year, reading.title)}/`)}"><span>${reading.display_date}</span><b>${reading.title || 'Daily Reading'}</b></a></li>`).join('');
    const count = entryReadings.length === 1 ? '1 reflection' : `${entryReadings.length} reflections`;
    return `
      <section class="dp-ts" id="${anchor}">
        <h2>${collection.label} ${entry.word}</h2>
        ${entry.text ? `<p class="dp-ts-text">${esc(entry.text)}</p>` : ''}
        <p class="dp-ts-principle">${count}</p>
        ${items ? `<ul class="dp-list">${items}\n        </ul>` : ''}
      </section>`;
  }).join('\n');
  const contents = collection.entries.map(entry => `<li><a href="#${collection.slugPrefix}-${entry.number}">${collection.label} ${entry.word}</a></li>`).join('');
  const other = path === '/traditions/' ? ['/concepts/', 'The Concepts of Service'] : ['/traditions/', 'The Traditions'];

  const bodyContent = `
  ${dpBand({ title: collection.title, crumbs: [['Reflections', bp('/reflections/')]] })}
  <section class="dp-page"><div class="dp-wrap">
    <div class="dp-col dp-prose">
      ${new Marked({ gfm: true }).parse(page.body.trim()).trim()}
${sections}
    </div>
    <aside class="dp-side" aria-label="On this page">
      <div class="dp-box dp-contents dp-ts-contents"><h2>${collection.title}</h2><ul>${contents}</ul>
      <p class="dp-side-more"><a href="${bp(other[0])}">${other[1]}</a></p>
      <p class="dp-side-more"><a href="${bp('/reflections/')}">All reflections</a></p></div>
    </aside>
  </div></section>`;

  const html = wrapInLayout({
    title: `${page.seo_title || `${collection.title} — Daily Reflections`} | Daily Paths`,
    description: page.description || `${total} daily reflections written alongside ${collection.metaSubject}.`,
    ...(page.share_image ? { ogImage: page.share_image } : {}),
    canonicalPath: path,
    bodyContent,
    bodyClass: 'page-month-archive dp-only',
    navSection: 'reflection',
  });
  return html.replace('</body>', () => `<script defer src="/js/edit-link.js" data-entry="pages/${slug}"></script>\n</body>`);
}
