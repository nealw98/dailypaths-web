import { wrapInLayout } from './base.mjs';
import { bp } from '../helpers/config.mjs';
import { readFileSync } from 'node:fs';

// One search for the whole site. The page itself is a shell: js/site-search.js
// reads ?q= and fills the results from /readings-search.json (daily readings)
// and /search-pages.json (articles, guides and the rest). The related-words list
// is written into the page so a search for a word the site never uses (such as
// "overthinking") can still find pages about the same thing.
export function renderSearchPage() {
  const related = JSON.parse(readFileSync(new URL('../data/search-related-words.json', import.meta.url), 'utf8'));
  delete related._about;
  const relatedJson = JSON.stringify(related).replace(/</g, '\\u003c');
  const bodyContent = `
<section class="dp-band" aria-labelledby="search-title"><div class="dp-wrap">
  <h1 id="search-title">Search</h1>
  <p class="dp-sub">Daily reflections, articles and guides, all in one place.</p>
  <form class="dp-search" role="search" action="${bp('/search/')}" data-site-search>
    <label class="sr-only" for="site-search-input">Search Daily Paths</label>
    <input id="site-search-input" type="search" name="q" autocomplete="off" placeholder="Search readings, articles and guides" aria-controls="site-search-results">
    <button type="submit">Search</button>
  </form>
</div></section>
<section class="dp-hub"><div class="dp-wrap dp-results dp-sr" id="site-search-results" data-site-results>
  <p class="dp-sr-status" data-site-status role="status" aria-live="polite"></p>
  <div data-site-groups></div>
  <div class="dp-sr-empty" data-site-empty>
    <h2>Not sure where to start?</h2>
    <ul>
      <li><a href="${bp('/')}">Today’s reading</a></li>
      <li><a href="${bp('/guides/finding-help/')}">New to Al-Anon</a></li>
      <li><a href="${bp('/reflections/')}">All daily reflections</a></li>
      <li><a href="${bp('/articles/')}">Articles</a> and <a href="${bp('/guides/')}">guides</a></li>
    </ul>
  </div>
  <noscript><p>Search needs JavaScript. You can browse the <a href="${bp('/reflections/')}">daily reflections</a>, <a href="${bp('/articles/')}">articles</a> and <a href="${bp('/guides/')}">guides</a> instead.</p></noscript>
</div></section>
<script type="application/json" id="search-related-words">${relatedJson}</script>`;
  return wrapInLayout({
    title: 'Search | Daily Paths',
    description: 'Search the Daily Paths daily reflections, articles and guides.',
    canonicalPath: '/search/',
    bodyContent,
    bodyClass: 'page-search dp-only',
    navSection: 'search',
    noindex: true,
  });
}
