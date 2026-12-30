/**
 * The one piece each daily reading recommends.
 *
 * data/reading-links.json is chosen by hand, reading by reading: a day is listed
 * only when the page truly extends that day's reading. Every other day shows the
 * general link to Articles and guides, because a poor match costs more trust than
 * no match (Neal, December 30).
 *
 * Titles and descriptions always come from the page itself, so an edit in the
 * article editor reaches every reading that recommends it. The app reads the same
 * list from /reading-links.json.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from './content-files.mjs';

const LINKS_PATH = join(dirname(fileURLToPath(import.meta.url)), '../data/reading-links.json');

/** Where a reading without its own match leads: the homepage's Articles and guides. */
export const GENERAL_LINK = {
  path: '/#read',
  title: 'Articles and guides',
  description: 'Longer pieces on letting go, boundaries, detachment and your first meeting.',
};

let links;

/** day of year → { path, title, description }, leaving out any page that is not published. */
function readingLinks() {
  if (links) return links;
  links = new Map();
  if (!existsSync(LINKS_PATH)) return links;
  const pages = new Map(loadContent().map(item => [item.path, item]));
  for (const [day, path] of Object.entries(JSON.parse(readFileSync(LINKS_PATH, 'utf8')).links || {})) {
    const page = pages.get(path);
    if (!page) {
      console.warn(`  ⚠ data/reading-links.json: day ${day} points to ${path}, which is not published. Using the general link.`);
      continue;
    }
    links.set(Number(day), { path, title: page.title, description: page.summary || page.description || '' });
  }
  return links;
}

/** The piece chosen for this day, or null when the general link should show. */
export function readingLink(dayOfYear) {
  return readingLinks().get(dayOfYear) || null;
}

/** The list the app downloads: { links: { "1": { title, path } } }. */
export function readingLinksFeed() {
  return {
    links: Object.fromEntries([...readingLinks()].map(([day, { title, path }]) => [day, { title, path }])),
  };
}
