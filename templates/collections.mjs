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
 * The wording of the Traditions and Concepts themselves is not here. Supply it in
 * TRADITION_ENTRIES/CONCEPT_ENTRIES as `text` when it has been written and
 * checked, and each section will render it; until then the sections carry their
 * reflections alone rather than invented copy.
 */

import { wrapInLayout } from './base.mjs';
import { dpBand } from './ui.mjs';
import { bp } from '../helpers/config.mjs';
import { readingSlug } from '../helpers/slug-utils.mjs';
import { COLLECTION_PAGES } from '../helpers/collection-pages.mjs';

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
    lede: 'The Traditions help Al-Anon groups stay united and focused on helping families and friends affected by alcoholism. They address how groups make decisions, welcome members, support themselves, and protect anonymity. Written for groups, they also offer principles we can apply in our own recovery: listening to others, keeping our focus, and placing principles above personalities.',
    metaSubject: 'the Twelve Traditions of Al-Anon',
  },
  '/concepts/': {
    ...COLLECTION_PAGES.find(page => page.path === '/concepts/'),
    entries: CONCEPT_ENTRIES,
    label: 'Concept',
    slugPrefix: 'concept',
    lede: 'The Concepts of Service describe how responsibility and authority are shared throughout Al-Anon’s service structure. They address participation, delegation, clear roles, and the importance of hearing minority voices. We can apply these principles in our own recovery by sharing responsibility without taking over, trusting others to do their part, and listening when someone sees things differently.',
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
  const collection = COLLECTIONS[path];
  if (!collection) throw new Error(`Unknown collection page: ${path}`);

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
        ${entry.text ? `<p class="dp-ts-text">${entry.text}</p>` : ''}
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
      <p>${collection.lede}</p>
${sections}
    </div>
    <aside class="dp-side" aria-label="On this page">
      <div class="dp-box dp-contents dp-ts-contents"><h2>${collection.title}</h2><ul>${contents}</ul>
      <p class="dp-side-more"><a href="${bp(other[0])}">${other[1]}</a></p>
      <p class="dp-side-more"><a href="${bp('/reflections/')}">All reflections</a></p></div>
    </aside>
  </div></section>`;

  return wrapInLayout({
    title: `${collection.title} — Daily Reflections | Daily Paths`,
    description: `${total} daily reflections written alongside ${collection.metaSubject}.`,
    canonicalPath: path,
    bodyContent,
    bodyClass: 'page-month-archive dp-only',
    navSection: 'reflection',
  });
}
