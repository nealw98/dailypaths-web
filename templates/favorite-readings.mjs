import { wrapInLayout } from './base.mjs';
import { dpBand } from './ui.mjs';
import { bp } from '../helpers/config.mjs';
import { readingSlug } from '../helpers/slug-utils.mjs';
import { loadFavoriteReadings, readingTeaser } from '../helpers/favorite-readings.mjs';

/**
 * Render the ten chosen reflections.
 *
 * The list is fixed in data/favorite-readings.json rather than ranked live, so
 * this page can be changed as often as you like without moving the sibling cards
 * on 366 reflection pages. Falls back to the highest-rated days when no list has
 * been chosen, which keeps the page populated on a fresh checkout.
 */
export function renderFavoriteReadingsPage(readings, ratingsMap = new Map()) {
  const byDay = new Map(readings.map(reading => [reading.day_of_year, reading]));
  const chosen = loadFavoriteReadings();

  const favorites = chosen
    ? chosen.map(day => byDay.get(day)).filter(Boolean)
    : [...readings].sort((a, b) => {
      const score = reading => {
        const stats = ratingsMap.get(reading.day_of_year) || {};
        return (stats.positive || 0) + (stats.favorites || 0);
      };
      return score(b) - score(a) || a.day_of_year - b.day_of_year;
    }).slice(0, 10);

  const excerptFor = reading => {
    const text = String(reading.opening || reading.body || '')
      .replace(/\\n/g, ' ')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/\*\*?|__?/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length <= 175) return text;
    const sentenceEnds = [...text.slice(0, 175).matchAll(/[.!?](?=\s|$)/g)];
    const end = sentenceEnds.find(match => match.index >= 80)?.index;
    return end !== undefined ? text.slice(0, end + 1) : text.slice(0, 150).replace(/\s+\S*$/, '') + '…';
  };

  const cards = favorites.map(reading => {
    const thought = readingTeaser(reading, Infinity);
    const excerpt = excerptFor(reading);
    const href = bp(`/${readingSlug(reading.day_of_year, reading.title)}/`);
    return `
        <li class="dp-fav">
          <p class="dp-fav-date">${escapeHtml(reading.display_date)}</p>
          <h2><a href="${href}">${escapeHtml(reading.title || 'Daily Reading')}</a></h2>
          ${thought ? `<p class="dp-ts-text">${escapeHtml(thought)}</p>` : ''}
          ${excerpt ? `<p>${escapeHtml(excerpt)}</p>` : ''}
        </li>`;
  }).join('');

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  const bodyContent = `
  ${dpBand({ title: 'Favorite Readings', sub: 'The reflections readers return to most.', crumbs: [['Reflections', bp('/reflections/')]] })}
  <section class="dp-page"><div class="dp-wrap">
    <div class="dp-col dp-prose">
      <ol class="dp-favs">${cards}
      </ol>
    </div>
    <aside class="dp-side" aria-label="More reflections">
      <div class="dp-box"><h2>More reflections</h2><ul><li><a href="${bp('/')}">Today’s reading</a><span>The reflection for today</span></li><li><a href="${bp('/reflections/')}">All reflections</a><span>Every Step, Tradition and Concept</span></li></ul></div>
    </aside>
  </div></section>`;

  return wrapInLayout({
    title: 'Favorite Daily Reflections — Daily Paths',
    description: 'Ten reader favorite daily reflections, each with its Thought for the Day and an excerpt from the reading.',
    canonicalPath: '/reflections/favorites/',
    bodyContent,
    bodyClass: 'page-month-archive page-favorite-readings dp-only',
    navSection: 'reflection',
    hasAppPanel: true,
  });
}
