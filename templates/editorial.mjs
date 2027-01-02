import { themePath } from '../helpers/theme-pages.mjs';
import { wrapInLayout } from './base.mjs';
import { appSection } from './ui.mjs';
import { STEPS } from './steps.mjs';
import { textToHtmlParagraphs, parseQuote } from '../helpers/markdown.mjs';
import { dayToMonthIndex } from '../helpers/slug-utils.mjs';
import { IS_PREVIEW, bp } from '../helpers/config.mjs';
import { readingSlug } from '../helpers/slug-utils.mjs';
import { GUIDES, ARTICLES } from '../helpers/content-catalog.mjs';
import { launchItems } from '../helpers/launch-review.mjs';
import { renderReflectionsIndexPage } from './steps.mjs';
import { homepageStructuredData } from '../helpers/seo.mjs';
import { loadFavoriteReadings } from '../helpers/favorite-readings.mjs';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plain = value => String(value || '').replace(/<[^>]*>/g, '').replace(/\\n/g, ' ').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();

const NUMBER_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const programWords = tag => String(tag || '').replace(/\b(\d+)\b/, m => NUMBER_WORDS[Number(m) - 1] || m);

export function renderHomePage(reading, allReadings = [], favoriteScores = new Map()) {
  // This month's five most loved readings from the app, by the adjusted score in
  // helpers/monthly-favorites.mjs (likes and saves, compared with the other
  // readings shown the same week). The list turns over on the 1st with the
  // month's Step. Today's reading is already the page, so it is left out. With
  // no scores at all, the hand-chosen favorites stand in.
  const readingMonth = dayToMonthIndex(reading.day_of_year);
  const score = day => favoriteScores.get(day) || 0;
  const monthRanked = allReadings
    .filter(r => dayToMonthIndex(r.day_of_year) === readingMonth && r.day_of_year !== reading.day_of_year && score(r.day_of_year) > 0)
    .sort((a, b) => score(b.day_of_year) - score(a.day_of_year) || a.day_of_year - b.day_of_year)
    .slice(0, 5);
  const favoriteByDay = new Map(allReadings.map(r => [r.day_of_year, r]));
  const favoriteReadings = monthRanked.length >= 3 ? monthRanked
    : (loadFavoriteReadings() || []).map(day => favoriteByDay.get(day)).filter(Boolean).slice(0, 5);
  const favoritesHeading = monthRanked.length >= 3 ? 'This month’s favorites' : 'Readers’ favorites';
  const guides = launchItems(GUIDES, IS_PREVIEW);
  const articles = launchItems(ARTICLES, IS_PREVIEW);
  const featuredGuides = [themePath('powerlessness'), themePath('boundaries'), themePath('detachment')].map(path => guides.find(g => g.path === path)).filter(Boolean);
  // The newest article gets the feature box for its first 30 days, then moves to
  // the top of the list below it. The other places in the list are chosen by hand.
  const newest = articles.filter(a => addedOn(a)).sort((a, b) => addedOn(b).localeCompare(addedOn(a)))[0];
  const feature = newest && isNew(newest) && newest.image ? newest : null;
  const featuredArticles = [feature ? null : newest?.path, themePath('letting-go'), '/articles/the-line-i-kept-moving/', '/articles/the-stories-we-tell-ourselves/']
    .map(path => path && articles.find(a => a.path === path)).filter(Boolean).slice(0, 3);
  const slug = readingSlug(reading.day_of_year, reading.title);
  const monthIdx = dayToMonthIndex(reading.day_of_year);

  // Two full paragraphs and the start of a third, faded, then "Continue reading".
  const paras = [...(textToHtmlParagraphs(reading.opening) + '\n' + textToHtmlParagraphs(reading.body)).matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => m[1]);
  const third = paras[2] ? plain(paras[2]) : '';
  const preview = paras.slice(0, 2).map(p => `<p>${p}</p>`).join('\n        ')
    + (third ? `\n        <p class="dp-fade">${esc(third.length > 150 ? third.slice(0, 150).replace(/\s+\S*$/, '') + '…' : third)}</p>` : '');
  const { paragraphs: quoteParas, citation } = parseQuote(reading.quote);
  const thought = reading.thought_for_day ? plain(reading.thought_for_day) : '';
  // Dec 17 (Neal): the Thought for the Day sits in the teal band; the reading's quote
  // opens the preview in the light teal box.
  const quote = quoteParas.length ? `<figure class="dp-lead-quote" data-today-quote><blockquote><p>${quoted(quoteParas.join(' '))}</p></blockquote>${citation ? `<figcaption class="dp-cite">${citation}</figcaption>` : ''}</figure>` : '';
  const reminder = thought ? `<div class="dp-tease"><p data-today-reminder>${esc(thought)}</p></div>` : '';

  const rack = STEPS.map((step, i) => {
    const now = i === monthIdx;
    return `<li><a href="${bp(`/months/${step.monthSlug}/`)}"${now ? ' class="dp-now" aria-current="true"' : ''}><span class="dp-n">${step.number}</span><span class="dp-m"><b>Step ${NUMBER_WORDS[i]}</b>${step.month}${now ? ', now' : ''}</span></a></li>`;
  }).join('\n        ');

  const entry = (item, byline = false) => `<div class="dp-entry" data-cms-path="${esc(item.path)}"><a href="${bp(item.path)}">${esc(item.title)}</a><p>${esc(item.description)}${byline && item.author && item.author !== 'Daily Paths' ? ` By ${esc(String(item.author).replace(/\.+$/, ''))}.` : ''}</p></div>`;

  return wrapInLayout({
    // The page's own subject first, then the brand. The search data says the
    // demand is for daily readings; "Daily Paths" alone matched none of it.
    title: 'Al-Anon Daily Reflections & Recovery Guides | Daily Paths',
    description: 'A new Al-Anon reflection every day, plus guides to detachment, boundaries and surrender for anyone affected by someone else’s drinking.',
    canonicalPath: '/', bodyClass: 'page-home dp-only', navSection: 'home',
    structuredData: homepageStructuredData(),
    bodyContent: `
  <div class="dp-hello"><div class="dp-wrap"><p>New to <span class="dp-nw">Al-Anon</span>? If someone else’s drinking is affecting you, <a href="#new">start here</a>.</p></div></div>
  <section class="dp-cover" aria-labelledby="today-title">
    <div class="dp-wrap">
      <div>
        <h1>Al-Anon daily reflections</h1>
        <p class="dp-cover-date">Today, <span data-today-date>${esc(reading.display_date)}</span>${reading.step_theme ? `<span data-today-step> &nbsp;|&nbsp; ${esc(programWords(reading.step_theme))}</span>` : ''}</p>
        <h2 id="today-title"><a data-today-link data-today-title href="${bp(`/${slug}/`)}" style="text-decoration:none">${esc(reading.title)}</a></h2>
      </div>
      ${reminder}
    </div>
  </section>

  <section class="dp-preview" aria-label="Today’s reading">
    <div class="dp-wrap">
      <div class="dp-col">
        ${quote}
        <div data-today-preview data-slug="${slug}">
        ${preview}
        </div>
        <div class="dp-actions">
          <a class="dp-btn" data-today-cta href="${bp(`/${slug}/`)}">Continue reading</a>
          <a class="dp-link" href="${bp('/reflections/')}">All reflections</a>
        </div>
      </div>
      <aside class="dp-side" aria-label="The Twelve Steps and readers’ favorites">
        <a class="dp-steps-callout" href="${bp('/guides/twelve-steps/')}"><b>The Twelve Steps of Al-Anon</b><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        ${favoriteReadings.length ? `<h2 class="dp-side-next">${favoritesHeading}</h2>
        <ul class="dp-week">
          ${favoriteReadings.map(r => `<li><a href="${bp(`/${readingSlug(r.day_of_year, r.title)}/`)}"><span class="dp-t">${esc(r.title)}</span><span class="dp-d">${esc(shortDate(r.display_date))}</span></a></li>`).join('\n          ')}
        </ul>
        <a class="dp-more" href="${bp('/reflections/favorites/')}">See all favorites</a>` : ''}
      </aside>
    </div>
  </section>

  <section class="dp-section" id="steps" aria-labelledby="steps-heading">
    <div class="dp-wrap">
      <h2 class="dp-sec" id="steps-heading">A reading for every day of the year</h2>
      <p class="dp-lede">Each month follows one of the <a href="${bp('/guides/twelve-steps/')}">Twelve Steps</a>, with readings on the <a href="${bp('/traditions/')}">Traditions</a> and <a href="${bp('/concepts/')}">Concepts</a> too. Pick a Step to read that month’s reflections.</p>
      <ul class="dp-rack">
        ${rack}
      </ul>
    </div>
  </section>

  <section class="dp-section" id="read" aria-labelledby="read-heading">
    <div class="dp-wrap">
      <h2 class="dp-sec" id="read-heading">Articles and guides</h2>
      <p class="dp-lede">Longer pieces on resentment, letting go, boundaries, detachment and your first meeting.</p>
      ${feature ? featureBox(feature) : ''}
      <div class="dp-two">
        <div>
          <h3>Articles</h3>
          ${featuredArticles.map(a => entry(a, true)).join('\n          ')}
          <a class="dp-all" href="${bp('/articles/')}">All articles</a>
        </div>
        <div>
          <h3>Guides</h3>
          ${featuredGuides.map(g => entry(g)).join('\n          ')}
          <a class="dp-all" href="${bp('/guides/')}">All guides</a>
        </div>
      </div>
    </div>
  </section>

  <section class="dp-section dp-newcomer" id="new" aria-labelledby="new-heading">
    <div class="dp-wrap">
      <div>
        <h2 class="dp-sec" id="new-heading">Is someone else’s drinking affecting your life?</h2>
        <p>You may have come here because of someone else, a partner, a parent or a grown child, and their drinking is affecting your life.</p>
        <p>Al-Anon is a fellowship of people in that position. It is not treatment for the drinker, and it is not advice on how to make them stop. You don’t need a diagnosis, a referral, or a clear story to begin. You can spend your first meeting listening.</p>
        <p class="dp-fine">Daily Paths is an independent project, not part of Al-Anon Family Groups. The readings here are original writing grounded in the Twelve Steps, not Conference Approved Literature. For meeting times and official information, go to <a href="https://al-anon.org/" target="_blank" rel="noopener noreferrer">al-anon.org</a>.</p>
      </div>
      <div>
        <ul class="dp-links">
          <li><a href="${bp('/guides/finding-help/')}">Could Al-Anon be for you?</a></li>
          <li><a href="${bp('/articles/your-first-al-anon-meeting/')}">Your first Al-Anon meeting: what to expect</a></li>
          <li><a href="${bp('/articles/understanding-the-disease/')}">Understanding the disease</a></li>
          <li><a href="${bp('/guides/twelve-steps/')}">The Twelve Steps</a></li>
        </ul>
      </div>
    </div>
  </section>

  ${appSection()}`,
  });
}

// A direct quotation, shown with ordinary quotation marks (no decorative glyph).
const quoted = t => /^[“"]/.test(t.trim()) ? t : `“${t.trim()}”`;
const shortDate = d => String(d || '').replace(/^(\w{3})\w*/, '$1');

function hubBand(title, sub) {
  return `<section class="dp-band" aria-labelledby="hub-title"><div class="dp-wrap">
  <p class="dp-crumbs"><a href="${bp('/')}">Daily Paths</a> &nbsp;/&nbsp; ${title}</p>
  <h1 id="hub-title">${title}</h1>
  <p class="dp-sub">${sub}</p>
</div></section>`;
}

function hubPart(id, heading, line, rows, numbered = false) {
  if (!rows.length) return '';
  const tag = numbered ? 'ol' : 'ul';
  return `<section class="dp-part" aria-labelledby="${id}"><header><h2 id="${id}">${heading}</h2><p>${line}</p></header>
    <${tag} class="dp-toc${numbered ? '' : ' dp-nonum'}">${rows.map((r, i) => `<li${r.path ? ` data-cms-path="${esc(r.path)}"` : ''}${r.thumb ? ' class="dp-has-thumb"' : ''}>${numbered ? `<span class="dp-num">${i + 1}</span>` : ''}${r.thumb ? `<img class="dp-thumb" src="${esc(r.thumb)}" alt="" width="480" height="320" loading="lazy" decoding="async">` : ''}<div><a class="dp-t" href="${bp(r.href || r.path)}">${esc(r.title)}</a>${r.isNew ? ' <span class="dp-new">New</span>' : ''}<p class="dp-d">${esc(r.description)}</p></div><span class="dp-meta">${r.meta || ''}</span></li>`).join('\n')}</${tag}></section>`;
}

// Dec 17 (Neal): small square photo beside each article in the Articles list.
// The image is the article's Story Room hero (localized to /assets/story-room/ at build).
const thumbSrc = img => !img ? '' : /^https?:/.test(img) ? img : bp(img.startsWith('/') ? img : `/assets/${img}`);

// Home page: the newest article with its photo and opening lines.
const featureBox = a => `<article class="dp-feature" data-cms-path="${esc(a.path)}">
        <img src="${esc(thumbSrc(a.image))}" alt="${esc(a.alt)}" width="960" height="640" loading="lazy" decoding="async">
        <div>
          <span class="dp-new">New</span>
          <h3><a href="${bp(a.path)}">${esc(a.title)}</a></h3>
          ${byline(a) ? `<p class="dp-by">${byline(a)}</p>` : ''}
          <p>${esc(a.opening || a.description)}</p>
          <a class="dp-btn" href="${bp(a.path)}" aria-label="Read more: ${esc(a.title)}">Read more</a>
        </div>
      </article>`;

const byline = item => item.author && item.author !== 'Daily Paths' ? `By ${esc(String(item.author).replace(/\.+$/, ''))}` : '';

// The articles the redesign launched with keep their hand-set order. Anything
// published after that goes above them, newest first, and carries a "New" badge
// for its first 30 days. The nightly rebuild takes the badge off by itself.
const LAUNCH_ARTICLES_THROUGH = '2026-12-31';
const NEW_FOR_DAYS = 30;
const addedOn = a => (a.published || '') > LAUNCH_ARTICLES_THROUGH ? a.published : '';
const isNew = (a, now = Date.now()) => !!addedOn(a) && now - Date.parse(addedOn(a)) < NEW_FOR_DAYS * 86400000;

export function renderArticlesPage() {
  const articles = launchItems(ARTICLES, IS_PREVIEW);
  const guides = launchItems(GUIDES, IS_PREVIEW);
  // The homepage carries the newcomer block; here the first-meeting article is
  // simply the first of the basics, with no "start here" box.
  const basics = ['/articles/your-first-al-anon-meeting/', '/articles/understanding-the-disease/'];
  const understanding = basics.map(p => articles.find(a => a.path === p)).filter(Boolean);
  const stories = articles.filter(a => !basics.includes(a.path))
    .sort((a, b) => addedOn(b).localeCompare(addedOn(a)));
  return wrapInLayout({ title:'Articles — Daily Paths', description:'Personal stories and articles about living with the effects of someone else’s drinking.', canonicalPath:'/articles/', bodyClass:'page-editorial page-articles-hub dp-only', navSection:'articles',
    bodyContent:`${hubBand('Articles', 'Personal stories and articles about living with the effects of someone else’s drinking.')}
<section class="dp-hub"><div class="dp-wrap">
  ${hubPart('articles-basics', 'Understanding Al-Anon', 'The basics, in plain words.', understanding.map(a => ({ ...a, meta: byline(a), thumb: thumbSrc(a.image) })))}
  ${hubPart('articles-stories', 'Stories and reflections', 'Members writing about what changed for them.', stories.map(a => ({ ...a, meta: byline(a), thumb: thumbSrc(a.image), isNew: isNew(a) })))}
  ${hubPart('articles-share', 'Share your experience', 'Members write most of these articles. You can send yours privately.', [{ title: 'Send us an article', href: '/submit/', description: 'We read every submission and will let you know if we’d like to publish it.' }])}
  ${hubPart('articles-guides', 'Looking for practical help?', 'Guides walk through one skill, step by step.', [{ title: 'See all guides', href: '/guides/', description: 'Surrender, detachment with love, setting boundaries, and finding help.', meta: `${guides.length} guides` }])}
</div></section>`});
}

export function renderGuidesPage() {
  const guides = launchItems(GUIDES, IS_PREVIEW);
  const articles = launchItems(ARTICLES, IS_PREVIEW);
  const leadPath = '/guides/finding-help/';
  const stepsPath = '/guides/twelve-steps/';
  const findingHelp = guides.filter(g => g.path === leadPath);
  const order = [themePath('powerlessness'), themePath('detachment'), themePath('boundaries')];
  const skills = guides.filter(g => g.path !== leadPath && g.path !== stepsPath)
    .sort((a, b) => (order.indexOf(a.path) + 1 || 99) - (order.indexOf(b.path) + 1 || 99));
  const steps = guides.filter(g => g.path === stepsPath).map(g => ({ ...g, meta: '12 Steps' }));
  const related = [themePath('letting-go'), '/articles/the-line-i-kept-moving/'].map(p => articles.find(a => a.path === p)).filter(Boolean)
    .map(a => ({ ...a, meta: a.author && a.author !== 'Daily Paths' ? `Article, by ${esc(String(a.author).replace(/\.+$/, ''))}` : 'Article' }));
  return wrapInLayout({ title:'Guides — Daily Paths', description:'Practical help with boundaries, detachment, surrender, and finding support.', canonicalPath:'/guides/', bodyClass:'page-editorial page-guides-hub dp-only', navSection:'guides',
    bodyContent:`${hubBand('Guides', 'Practical help with boundaries, detachment, surrender, and finding support.')}
<section class="dp-hub"><div class="dp-wrap">
  ${hubPart('guides-steps', 'The Twelve Steps', 'A short guide to every Step.', steps)}
  ${hubPart('guides-skills', 'Working the program', 'Skills most of us come back to again and again.', skills)}
  ${hubPart('guides-help', 'Finding help', 'Whether Al-Anon might be for you, and how to find a meeting.', findingHelp)}
  ${hubPart('guides-related', 'Related reading', 'Articles that pair well with these guides.', related)}
</div></section>`});
}

export function renderReflectionsPage(reading, allReadings = []) {
  return renderReflectionsIndexPage(reading, allReadings);
}
