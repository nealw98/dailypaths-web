#!/usr/bin/env node
import {emailFeed} from './helpers/email-feed.mjs';
import {applyEditorialPolicy} from './helpers/editorial-policy.mjs';
import { TYPOGRAPHY_REVIEW_DAY, TYPOGRAPHY_REVIEW_PATH, GUIDE_REVIEW_PATH } from './helpers/typography-review.mjs';

/**
 * Daily Paths Static Site Generator
 *
 * Fetches 366 readings from Supabase and generates a full static site.
 *
 * Usage:
 *   node build.mjs              # Build with default CSS (version-a)
 *   node build.mjs --version=a  # Build with version A CSS
 *   node build.mjs --version=b  # Build with version B CSS
 */

import 'dotenv/config';
import './helpers/public-config.mjs'; // public Supabase URL/key fallback so any session can build
import { mkdirSync, writeFileSync, readFileSync, cpSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { fetchAllReadings } from './helpers/fetch-readings.mjs';
import { fetchAllSteps } from './helpers/fetch-steps.mjs';
import { fetchAllThemes } from './helpers/fetch-themes.mjs';
import { fetchReadingRatings } from './helpers/fetch-ratings.mjs';
import { fetchAdjustedFavoriteScores } from './helpers/monthly-favorites.mjs';
import { dayToSlug, readingSlug, stepRecordSlug, useFrozenReadingSlugs } from './helpers/slug-utils.mjs';
import { loadReadingSlugs, createSlugResolver } from './helpers/reading-slugs.mjs';
import { generateSitemap, generateRobotsTxt } from './helpers/seo.mjs';
import { readingLinksFeed } from './helpers/reading-links.mjs';
import { createLastmodIndex } from './helpers/lastmod.mjs';
import { loadFavoritesSnapshot, saveFavoritesSnapshot } from './helpers/favorites-snapshot.mjs';
import { generateOgImage } from './helpers/og-image.mjs';

import { renderReadingPage } from './templates/reading.mjs';
import { renderTopicsIndexPage, renderTopicPage, TOPICS } from './templates/topics.mjs';
import { TOPIC_PULL_QUOTES, TOPIC_TOOLS, TOPIC_THEME_TAGS, THEME_TO_TOPIC } from './helpers/theme-data.mjs';
import { reflectionHeroImage } from './helpers/reflection-images.mjs';
import { renderSubmitPage } from './templates/submit.mjs';
import { renderEmailManagePage } from './templates/email-manage.mjs';
import { renderPage } from './helpers/page-files.mjs';
import { renderStepPage, STEPS, STEP_TOOLS, STEP_HOOKS, STEP_TAGLINES, PULL_QUOTES } from './templates/steps.mjs';
import { renderMonthArchivePage } from './templates/month-archive.mjs';
import { renderCollectionPage } from './templates/collections.mjs';
import { COLLECTION_PAGES } from './helpers/collection-pages.mjs';
import { renderFavoriteReadingsPage } from './templates/favorite-readings.mjs';
import { renderStartPage } from './templates/start.mjs';
import { renderAdminPage } from './templates/admin.mjs';
import { wrapInLayout } from './templates/base.mjs';
import { designPlainPage } from './templates/ui.mjs';
import { renderEssentialsPage } from './templates/essentials.mjs';
import { renderSearchPage } from './templates/search.mjs';
import {loadContent,syncCatalog,applyContent} from './helpers/content-files.mjs';
import {ARTICLES,GUIDES} from './helpers/content-catalog.mjs';
import {ARTICLE_PLACEHOLDERS,renderArticlePlaceholder} from './templates/article-placeholders.mjs';
import {LAUNCH_REVIEW,transformLaunchPreview} from './helpers/launch-review.mjs';
import { bp, IS_PREVIEW, BASE_URL } from './helpers/config.mjs';
import { renderVoicesFromTheGrave, VOICES_ARTICLE } from './templates/articles/voices-from-the-grave.mjs';
import { renderLineIKeptMoving, STORY } from './templates/articles/the-line-i-kept-moving.mjs';
import { renderTwelveStepsGuide } from './templates/theme-guides/twelve-steps.mjs';
import { renderHomePage, renderArticlesPage, renderGuidesPage, renderReflectionsPage } from './templates/editorial.mjs';
import { themePath, movedThemeRedirects, CONSOLIDATED_THEMES } from './helpers/theme-pages.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;

// Parse CLI args
const args = process.argv.slice(2);
const versionArg = args.find(a => a.startsWith('--version='));
const cssVersion = versionArg ? versionArg.split('=')[1] : 'c';
const outDir = join(ROOT, IS_PREVIEW ? 'dist' : 'docs');

console.log(`\nDaily Paths Static Site Generator`);
console.log(`  CSS version: ${cssVersion}`);
console.log(`  Output: ${outDir}\n`);

const start = Date.now();
// Articles, guides and Step essays come from the text files in content/.
const cmsItems=loadContent();
console.log(`  Content: ${cmsItems.length} articles, guides and Step essays`);
syncCatalog(cmsItems,ARTICLES,GUIDES);

// --- Step 1: Fetch readings, steps, themes ---
console.log('Fetching readings from Supabase...');
const readings = await fetchAllReadings();

// Addresses are frozen, so editing a title in the Reading Room no longer moves
// a published page. Every slug caller resolves through this map.
const slugMapPath = join(ROOT, 'data', 'reading-slugs.json');
const slugResolver = createSlugResolver(loadReadingSlugs(slugMapPath), readings);
useFrozenReadingSlugs(slugResolver.slugs);
const newlyFrozen = slugResolver.save(slugMapPath);
console.log(`  Addresses: ${slugResolver.slugs.size} frozen${newlyFrozen ? `, ${newlyFrozen} newly recorded` : ''}, ${slugResolver.retiredSlugs.length} retired to redirect`);

// Fetch steps from Supabase (optional — falls back to hardcoded STEPS)
console.log('Fetching steps from Supabase...');
const supabaseSteps = await fetchAllSteps().catch(err => {
  console.warn('  Steps fetch failed, using hardcoded data:', err.message);
  return null;
});

// Merge Supabase steps into STEPS array and lookup objects if available
if (supabaseSteps) {
  for (const dbStep of supabaseSteps) {
    const n = dbStep.number;
    const existing = STEPS.find(s => s.number === n);
    if (existing) {
      if (dbStep.description && dbStep.description.length > 0) existing.description = dbStep.description;
      if (dbStep.questions && dbStep.questions.length > 0) existing.questions = dbStep.questions;
    }
    // Update global lookup objects
    if (dbStep.hook && !STEP_HOOKS[n]) STEP_HOOKS[n] = dbStep.hook;
    if (dbStep.tagline && !STEP_TAGLINES[n]) STEP_TAGLINES[n] = dbStep.tagline;
    if (dbStep.pull_quote) PULL_QUOTES[n] = dbStep.pull_quote;
    if (dbStep.tools && dbStep.tools.length > 0) STEP_TOOLS[n] = dbStep.tools;
  }
  console.log(`  Merged ${supabaseSteps.length} steps from Supabase`);
}

// Fetch themes from Supabase (optional — falls back to hardcoded TOPICS)
console.log('Fetching themes from Supabase...');
const supabaseThemes = await fetchAllThemes().catch(err => {
  console.warn('  Themes fetch failed, using hardcoded data:', err.message);
  return null;
});

// Merge Supabase themes into TOPICS array and lookup objects if available
if (supabaseThemes) {
  for (const dbTheme of supabaseThemes) {
    const slug = dbTheme.slug;
    const existing = TOPICS.find(t => t.slug === slug);
    if (existing) {
      if (dbTheme.body && !existing.localEditorialOverride) existing.body = dbTheme.body;
      if (dbTheme.short_description && !existing.localEditorialOverride) existing.shortDescription = dbTheme.short_description;
      if (dbTheme.meta_description && !existing.localEditorialOverride) existing.metaDescription = dbTheme.meta_description;
      if (dbTheme.featured_days && dbTheme.featured_days.length > 0) existing.featuredDays = dbTheme.featured_days;
    }
    // Update global lookup objects
    if (dbTheme.pull_quote && !existing?.localEditorialOverride) TOPIC_PULL_QUOTES[slug] = dbTheme.pull_quote;
    if (dbTheme.tools && dbTheme.tools.length > 0) TOPIC_TOOLS[slug] = dbTheme.tools;
    if (dbTheme.theme_tags && dbTheme.theme_tags.length > 0) TOPIC_THEME_TAGS[slug] = dbTheme.theme_tags;
  }
  console.log(`  Merged ${supabaseThemes.length} themes from Supabase`);
}

// Reader favorites decide card ordering and the featured readings. They are
// captured on a schedule (scripts/capture-favorites.mjs) so a nightly rebuild
// cannot reshuffle pages on its own, and an unreachable Supabase cannot publish
// a site with the favorites missing.
console.log('Reading captured reader favorites...');
const favoritesPath = join(ROOT, 'data', 'favorites-snapshot.json');
const favorites = loadFavoritesSnapshot(favoritesPath);
let ratingsMap;
if (favorites) {
  ratingsMap = favorites.ratings;
  console.log(`  Captured ${favorites.capturedAt} — ${ratingsMap.size} days`);
} else {
  // First build only. A failure here stops the build rather than quietly
  // publishing pages with no favorites.
  console.log('  No snapshot yet; capturing one now');
  ratingsMap = await fetchReadingRatings(readings);
  if (ratingsMap.size === 0) throw new Error('Supabase returned no reader favorites; refusing to publish without them.');
  saveFavoritesSnapshot(favoritesPath, ratingsMap, new Date().toISOString().split('T')[0]);
  console.log(`  Captured ${ratingsMap.size} days`);
}

// --- Step 2: Clean and create output directory ---
console.log('Preparing output directory...');
if (existsSync(outDir)) {
  rmSync(outDir, { recursive: true });
}

const dirs = [
  outDir,
  join(outDir, 'css'),
  join(outDir, 'js'),
  join(outDir, 'assets'),
  join(outDir, 'topics'),
  join(outDir, 'privacy'),
  join(outDir, 'support'),
  join(outDir, 'app'),
  join(outDir, 'terms'),
  join(outDir, 'email', 'confirm'),
  join(outDir, 'email', 'unsubscribe'),
  join(outDir, 'start'),
  join(outDir, 'about-project'),
  join(outDir, 'about-alanon'),
  join(outDir, 'steps'),
  ...STEPS.map(s => join(outDir, 'steps', stepRecordSlug(s))),
  // Old step slugs (for redirects)
  ...Array.from({ length: 12 }, (_, i) => join(outDir, 'steps', `step-${i + 1}`)),
  join(outDir, 'admin'),
  join(outDir, 'reflections', 'favorites'),
  join(outDir, 'months'),
  ...Array.from({ length: 12 }, (_, i) => {
    const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
    return join(outDir, 'months', months[i]);
  }),
  ...COLLECTION_PAGES.map(page => join(outDir, page.path.replace(/^\/|\/$/g, ''))),
];
dirs.forEach(d => mkdirSync(d, { recursive: true }));

// Create reading page directories (new descriptive slugs + old slugs for redirects)
for (const reading of readings) {
  const newSlug = readingSlug(reading.day_of_year, reading.title);
  const oldSlug = dayToSlug(reading.day_of_year);
  mkdirSync(join(outDir, newSlug), { recursive: true });
  mkdirSync(join(outDir, oldSlug), { recursive: true });
}

// Create topic page directories
for (const topic of TOPICS) {
  mkdirSync(join(outDir, themePath(topic.slug).replace(/^\/+|\/+$/g, '')), { recursive: true });
}

// --- Step 3: Generate pages ---
let pageCount = 0;

function writePage(filePath, html) {
  writeFileSync(filePath, applyEditorialPolicy(html), 'utf-8');
  pageCount++;
}

// Separate editorial homepage with a real daily reflection as its lead.
console.log("Generating editorial homepage...");
// "Today" is the New York calendar date whatever clock the build runs on, so the
// homepage turns over at midnight Eastern even when a scheduled run starts late.
// Held at midnight UTC of that date so a rerun the same day changes nothing.
const [nyYear, nyMonth, nyDay] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' })
  .format(new Date()).split('-').map(Number);
const now = new Date(Date.UTC(nyYear, nyMonth - 1, nyDay));
const todayMonth = now.getUTCMonth(); // 0-indexed
const todayDate = now.getUTCDate();
const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
let todayDayOfYear = todayDate;
for (let m = 0; m < todayMonth; m++) todayDayOfYear += daysInMonth[m];
const todayIdx = readings.findIndex(r => r.day_of_year === todayDayOfYear);
const todayReading = readings[todayIdx >= 0 ? todayIdx : 0];
const todayPrev = readings[(todayIdx - 1 + readings.length) % readings.length];
const todayNext = readings[(todayIdx + 1) % readings.length];

// "This month's favorites" in the homepage sidebar: app likes and favorites,
// each reading compared with the others shown the same week (see
// helpers/monthly-favorites.mjs), read fresh each night. Only the homepage uses
// these; every other page keeps the captured snapshot above. If Supabase can't
// be reached, the snapshot's plain totals stand in.
let monthFavoriteScores = new Map([...ratingsMap].map(([day, c]) => [day, (c.positive || 0) + 2 * (c.favorites || 0)]));
try {
  const adjusted = await fetchAdjustedFavoriteScores(readings, now);
  if (adjusted.size > 0) monthFavoriteScores = adjusted;
} catch (error) {
  console.warn(`  Adjusted favorites unavailable (${error.message}); using the snapshot`);
}
writePage(join(outDir, 'index.html'), renderHomePage(todayReading, readings, monthFavoriteScores));

for (const [path, render] of [['articles', renderArticlesPage], ['guides', renderGuidesPage], ['reflections', () => renderReflectionsPage(todayReading, readings)]]) {
  mkdirSync(join(outDir, path), {recursive:true});
  writePage(join(outDir,path,'index.html'), render());
}
mkdirSync(join(outDir, 'guides', 'twelve-steps'), { recursive: true });
writePage(join(outDir, 'guides', 'twelve-steps', 'index.html'), renderTwelveStepsGuide());
writePage(join(outDir, 'reflections', 'favorites', 'index.html'), renderFavoriteReadingsPage(readings, ratingsMap));

// Original member story, with related readings resolved from the current collection.
mkdirSync(join(outDir, STORY.path), { recursive: true });
writePage(join(outDir, STORY.path, 'index.html'), renderLineIKeptMoving(readings));
mkdirSync(join(outDir, VOICES_ARTICLE.path), { recursive: true });
writePage(join(outDir, VOICES_ARTICLE.path, 'index.html'), renderVoicesFromTheGrave());

// Reading pages
console.log('Generating 366 reading pages...');
for (let i = 0; i < readings.length; i++) {
  const reading = readings[i];
  const prev = readings[(i - 1 + readings.length) % readings.length];
  const next = readings[(i + 1) % readings.length];
  const newSlug = readingSlug(reading.day_of_year, reading.title);
  writePage(join(outDir, newSlug, 'index.html'), renderReadingPage(reading, prev, next, readings, ratingsMap));
}

// One stable, complete reading for page-by-page typography review; private only.
if (IS_PREVIEW) {
  const i = readings.findIndex(r => r.day_of_year === TYPOGRAPHY_REVIEW_DAY);
  if (i < 0) throw new Error('Missing typography review reflection');
  const reviewDir = join(outDir, TYPOGRAPHY_REVIEW_PATH.slice(1));
  mkdirSync(reviewDir, { recursive: true });
  writePage(join(reviewDir, 'index.html'), renderReadingPage(
    readings[i], readings[(i - 1 + readings.length) % readings.length],
    readings[(i + 1) % readings.length], readings, ratingsMap, { typographyPreview: true }
  ));
  const guideReviewDir = join(outDir, GUIDE_REVIEW_PATH.slice(1));
  mkdirSync(guideReviewDir, { recursive: true });
  writePage(join(guideReviewDir, 'index.html'), renderStartPage(readings, { typographyPreview: true }));
}

// Principles index + individual principle pages
console.log(`Generating principle pages (${TOPICS.length} principles)...`);
mkdirSync(join(outDir, 'essentials'), { recursive: true });
writePage(join(outDir, 'essentials', 'index.html'), renderEssentialsPage());

// One search for the whole site (its index is built at the end, from the finished pages)
mkdirSync(join(outDir, 'search'), { recursive: true });
writePage(join(outDir, 'search', 'index.html'), renderSearchPage());

// /topics/ was an old index over the guides and articles; it forwards to Guides.
writePage(join(outDir, 'topics', 'index.html'), redirectHtml('/guides/'));

// Build a readings lookup by day_of_year for featured reading resolution
const readingsByDay = new Map();
for (const reading of readings) {
  readingsByDay.set(reading.day_of_year, reading);
}

for (const topic of TOPICS) {
  // Auto-select top-rated readings as featured for this principle
  if (CONSOLIDATED_THEMES.has(topic.slug)) continue;
  const themeTags = TOPIC_THEME_TAGS[topic.slug] || [];
  const matchedReadings = readings.filter(
    r => r.secondary_theme && themeTags.includes(r.secondary_theme)
  );

  let featuredReadings;
  if (ratingsMap.size > 0 && matchedReadings.length > 0) {
    // Sort by positive rating count (highest first), then by total ratings
    featuredReadings = matchedReadings
      .slice()
      .sort((a, b) => {
        const ra = ratingsMap.get(a.day_of_year) || { positive: 0, total: 0 };
        const rb = ratingsMap.get(b.day_of_year) || { positive: 0, total: 0 };
        if (rb.positive !== ra.positive) return rb.positive - ra.positive;
        return rb.total - ra.total;
      })
      .slice(0, 5);
  } else {
    // Fallback to manual featured_days if no ratings data
    featuredReadings = (topic.featuredDays || [])
      .map(day => readingsByDay.get(day))
      .filter(Boolean);
  }

  writePage(
    join(outDir, themePath(topic.slug).replace(/^\/+|\/+$/g, ''), 'index.html'),
    renderTopicPage(topic, featuredReadings, readings)
  );
}

// Static content pages
console.log('Generating static pages...');
writePage(join(outDir, 'privacy', 'index.html'), renderPage('privacy'));
writePage(join(outDir, 'support', 'index.html'), renderPage('support'));
mkdirSync(join(outDir, 'submit'), { recursive: true });
writePage(join(outDir, 'submit', 'index.html'), renderSubmitPage());
writePage(join(outDir, 'terms', 'index.html'), renderPage('terms'));
writePage(join(outDir, 'email', 'confirm', 'index.html'), renderEmailManagePage('confirm'));
writePage(join(outDir, 'email', 'unsubscribe', 'index.html'), renderEmailManagePage('unsubscribe'));
// /start/ is retired into Finding Help; the button on the homepage already points there.
writePage(join(outDir, 'start', 'index.html'), redirectHtml('/guides/finding-help/'));
writePage(join(outDir, 'about-project', 'index.html'), renderPage('about-project'));
// Admin page
console.log('Generating admin page...');
if (!IS_PREVIEW) writePage(join(outDir, 'admin', 'index.html'), renderAdminPage());

// /steps/ is the address people search for ("12 steps of al-anon"), so it forwards
// to the Twelve Steps guide, not the reflection library. The individual Step URLs
// remain available as supporting long-form articles.
console.log('Generating Step articles and Steps index redirect...');
writePage(join(outDir, 'steps', 'index.html'), redirectHtml('/guides/twelve-steps/'));
for (const step of STEPS) {
  writePage(
    join(outDir, 'steps', stepRecordSlug(step), 'index.html'),
    renderStepPage(step)
  );
}

// Month archive pages (one per month)
console.log('Generating month archive pages (12 months)...');
const monthNames = ['january','february','march','april','may','june','july','august','september','october','november','december'];
for (let m = 0; m < 12; m++) {
  writePage(
    join(outDir, 'months', monthNames[m], 'index.html'),
    renderMonthArchivePage(m, readings)
  );
}

// The Traditions and Concepts collections — the 63 reflections whose step_theme
// is not a Step had no page of their own and no working category pill.
console.log(`Generating collection pages (${COLLECTION_PAGES.length})...`);
for (const page of COLLECTION_PAGES) {
  writePage(
    join(outDir, page.path.replace(/^\/|\/$/g, ''), 'index.html'),
    renderCollectionPage(page.path, readings)
  );
}


// 404 page
const notFoundHtml = wrapInLayout({
  title: 'Page Not Found | Al-Anon Daily Paths',
  description: 'The page you are looking for could not be found.',
  canonicalPath: '/404.html',
  bodyContent: designPlainPage(`
        <h1 class="page-title">Page not found</h1>
        <p class="page-description">The page you’re looking for isn’t here.</p>
        <p>Try one of these:</p>
        <ul>
          <li><a href="${bp('/')}">Today’s reading</a></li>
          <li><a href="${bp('/reflections/')}">All reflections</a></li>
          <li><a href="${bp('/guides/')}">Guides</a> and <a href="${bp('/articles/')}">articles</a></li>
        </ul>`),
  bodyClass: 'page-404 dp-only',
  noindex: true,
});
writePage(join(outDir, '404.html'), notFoundHtml);

// --- Step 3b: Generate readings manifest for calendar ---
console.log('Generating readings manifest...');
const manifest = readings.map(r => ({
  d: r.day_of_year,
  title: r.title,
  date: r.display_date,
  thought: (r.thought_for_day || '').replace(/\\n/g, ' ').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').slice(0, 120),
  excerpt: (r.opening || r.body || '').replace(/<[^>]*>/g, '').replace(/\\n/g, ' ').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim().slice(0, 205),
  theme: r.secondary_theme || '',
  hero: `/assets/${reflectionHeroImage(r.day_of_year, THEME_TO_TOPIC[r.secondary_theme]?.slug)}`,
  slug: readingSlug(r.day_of_year, r.title),
}));
writeFileSync(join(outDir, 'readings-manifest.json'), JSON.stringify(manifest), 'utf-8');

// The piece each reading recommends, for the app's link on the reading page.
writeFileSync(join(outDir, 'reading-links.json'), JSON.stringify(readingLinksFeed()), 'utf-8');

// The reflection hub searches the actual published readings, including their
// full text and editorial theme labels. Keep this separate from the small
// homepage/calendar manifest so those pages do not download the corpus.
const searchText = value => String(value || '')
  .replace(/\\n/g, ' ').replace(/<[^>]*>/g, ' ')
  .replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1')
  .replace(/&(?:mdash|ndash|ldquo|rdquo|lsquo|rsquo|amp|nbsp|hellip);/g, entity => ({
    '&mdash;': '—', '&ndash;': '–', '&ldquo;': '“', '&rdquo;': '”',
    '&lsquo;': '‘', '&rsquo;': '’', '&amp;': '&', '&nbsp;': ' ', '&hellip;': '…',
  })[entity])
  .replace(/\s+/g, ' ').trim();
const searchIndex = readings.map(r => ({
  day: r.day_of_year,
  title: r.title,
  date: r.display_date,
  slug: readingSlug(r.day_of_year, r.title),
  themes: [...new Set([r.step_theme, r.secondary_theme, r.link_theme].map(searchText).filter(Boolean))],
  secondaryTheme: searchText(r.secondary_theme),
  text: searchText([r.opening, r.body, r.quote, r.thought_for_day, r.application].filter(Boolean).join(' ')),
}));
writeFileSync(join(outDir, 'readings-search.json'), JSON.stringify(searchIndex), 'utf-8');

// --- Step 4: Generate OG images for reading pages ---
console.log('Generating 366 OG images...');
const ogStart = Date.now();
const BATCH_SIZE = 50;
for (let i = 0; i < readings.length; i += BATCH_SIZE) {
  const batch = readings.slice(i, i + BATCH_SIZE);
  await Promise.all(batch.map(async (reading) => {
    const newSlug = readingSlug(reading.day_of_year, reading.title);
    const jpeg = await generateOgImage(reading);
    writeFileSync(join(outDir, newSlug, 'og.jpg'), jpeg);
  }));
}
const ogElapsed = ((Date.now() - ogStart) / 1000).toFixed(1);
console.log(`  OG images generated in ${ogElapsed}s`);

// --- Step 5: Generate SEO artifacts ---
// A reserved address holds a coming-soon page until a file in content/ publishes
// something there, at which point the real article takes over. applyPublished
// would overwrite the placeholder below anyway, but skipping it keeps the
// changeover legible: once the piece exists, nothing builds a placeholder for it.
if (IS_PREVIEW) for (const article of ARTICLE_PLACEHOLDERS) {
  if (cmsItems.some(item => item.path === article.path)) continue;
  mkdirSync(join(outDir,article.path),{recursive:true});
  writePage(join(outDir,article.path,'index.html'),renderArticlePlaceholder(article));
}
// Each article, guide and Step essay in content/ is set in the current page design.
applyContent(outDir,cmsItems,{origin:BASE_URL});
// The three September 21 review manuscripts — Detachment, Finding Help and Your
// First Al-Anon Meeting — are published from the Story Room and reviewed, so the
// preview renders the approved pages like every other route. FOUNDATION.md asked
// for the overrides to be retired deliberately rather than left to lapse, which
// is what this is: the manuscripts stay in editorial/launch-review/ as the record
// of what was reviewed, and nothing renders them as pages any more.
if (IS_PREVIEW) {
  function prepareLaunchDirectory(directory) {
    for (const entry of readdirSync(directory, {withFileTypes:true})) {
      const filename=join(directory,entry.name);
      if(entry.isDirectory()) prepareLaunchDirectory(filename);
      else if(entry.name.endsWith('.html')) {
        const original=readFileSync(filename,'utf8');
        const prepared=transformLaunchPreview(original);
        if(prepared!==original) writeFileSync(filename,prepared);
      }
    }
  }
  prepareLaunchDirectory(outDir);
}
writeFileSync(join(outDir, 'reflections.xml'), emailFeed(readings, BASE_URL, now), 'utf-8');
console.log('Generating sitemap and robots.txt...');
// The private preview is disallowed to crawlers outright, so it keeps no date
// history; production tracks real per-page dates in a committed manifest.
const lastmodIndex = IS_PREVIEW ? null : createLastmodIndex({
  manifestPath: join(ROOT, 'seo-lastmod.json'),
  outDir,
  today: now.toISOString().split('T')[0],
});
writeFileSync(
  join(outDir, 'sitemap.xml'),
  generateSitemap(readings, TOPICS, STEPS, lastmodIndex?.lastmodFor),
  'utf-8'
);
lastmodIndex?.save();
writeFileSync(join(outDir, 'robots.txt'), generateRobotsTxt(), 'utf-8');

// --- Step 5b: Generate redirect pages for old slugs ---
console.log('Generating redirect pages for old slugs...');
// About Al-Anon and About the Al-Anon Program were consolidated into Finding
// Help on September 29. Only the former production address needs a redirect.
writePage(join(outDir, 'about-alanon', 'index.html'), redirectHtml('/guides/finding-help/'));
writeFileSync(join(outDir, '_redirects'), '/about-alanon /guides/finding-help/ 301\n/about-alanon/ /guides/finding-help/ 301\n/about-alanon/index.html /guides/finding-help/ 301\n');


function redirectHtml(newPath) {
  const canonicalUrl = `${BASE_URL}${newPath}`;
  return `<!DOCTYPE html>
<html><head>
<meta http-equiv="refresh" content="0;url=${newPath}">
<link rel="canonical" href="${canonicalUrl}">
<meta name="robots" content="noindex">
<title>Redirecting&hellip;</title>
</head><body><a href="${newPath}">Continue</a></body></html>`;
}

// Keep a historical reading address used inside an approved Story Room guide
// working without rewriting the guide's published manuscript.
mkdirSync(join(outDir,'february-27-i-cannot-do-everything'),{recursive:true});
writeFileSync(join(outDir,'february-27-i-cannot-do-everything','index.html'),redirectHtml('/february-27-i-cant-do-everything/'),'utf-8');

// A retired path that points at a bare date slug has to follow that slug's own
// redirect, or the reader arrives at a page that sends them straight back. Keep
// the live reading paths on hand so a retired entry can never overwrite one.
const liveReadingPaths = new Set(readings.map(r => `/${readingSlug(r.day_of_year, r.title)}/`));

function resolveRedirect(target) {
  const bare = target.replace(/^\/+|\/+$/g, '');
  const reading = readings.find(r => dayToSlug(r.day_of_year) === bare);
  return reading ? `/${readingSlug(reading.day_of_year, reading.title)}/` : target;
}

// Addresses a reflection has published under before. Recovered from the
// deployed sitemap's history and kept in data/reading-slugs.json, so a retitle
// can never abandon a URL again.
for (const [oldSlug, currentSlug] of slugResolver.retiredSlugs) {
  mkdirSync(join(outDir, oldSlug), { recursive: true });
  writeFileSync(join(outDir, oldSlug, 'index.html'), redirectHtml(`/${currentSlug}/`), 'utf-8');
}

// Reclassified themes forward from their old /topics/ address, alongside the
// handful of one-off retirements.
const retiredPaths = Object.fromEntries([
  ...movedThemeRedirects(),
  ['prayers', '/essentials/'],
]);
for (const [oldPath,newPath] of Object.entries(retiredPaths)) {
 if (liveReadingPaths.has(`/${oldPath}/`)) {
  console.warn(`  Retired path /${oldPath}/ is the current reading path; leaving the reflection in place`);
  continue;
 }
 mkdirSync(join(outDir,oldPath),{recursive:true});
 writeFileSync(join(outDir,oldPath,'index.html'),redirectHtml(resolveRedirect(newPath)));
}

// Reading redirects: /january-1/ → /january-1-new-title-slug/
for (const reading of readings) {
  const oldSlug = dayToSlug(reading.day_of_year);
  const newSlug = readingSlug(reading.day_of_year, reading.title);
  if (oldSlug !== newSlug) {
    writeFileSync(join(outDir, oldSlug, 'index.html'), redirectHtml(`/${newSlug}/`), 'utf-8');
  }
}

// Legacy Step routes point to the stable individual Step articles.
for (const step of STEPS) {
  const oldPath = `step-${step.number}`;
  writeFileSync(join(outDir, 'steps', oldPath, 'index.html'), redirectHtml(`/steps/${stepRecordSlug(step)}/`), 'utf-8');
}

// The literature pages are gone. Four book pages of 144 to 159 words each, built
// from descriptions of books we do not hold the rights to — thin and a copyright
// exposure at once. They used to forward to About Al-Anon, which has itself been
// retired into Finding Help; that guide points to al-anon.org for the real thing,
// so they forward straight there rather than through a retired address.
const RETIRED_LITERATURE = ['courage-to-change', 'paths-to-recovery', 'one-day-at-a-time', 'how-al-anon-works'];
mkdirSync(join(outDir, 'literature'), { recursive: true });
writeFileSync(join(outDir, 'literature', 'index.html'), redirectHtml('/guides/finding-help/'), 'utf-8');
for (const slug of RETIRED_LITERATURE) {
  mkdirSync(join(outDir, 'literature', slug), { recursive: true });
  writeFileSync(join(outDir, 'literature', slug, 'index.html'), redirectHtml('/guides/finding-help/'), 'utf-8');
}

// Theme redirects: /themes/... → wherever that theme's page lives now (plus
// renamed slugs). Resolved through themePath() rather than pointed at /topics/,
// so a theme reclassified as an article or a guide is reached in one hop instead
// of forwarding to an address that forwards again.
const LEGACY_TOPIC_SLUGS = { 'letting-go': ['letting-go-of-control'] };
mkdirSync(join(outDir, 'themes'), { recursive: true });
writeFileSync(join(outDir, 'themes', 'index.html'), redirectHtml('/guides/'), 'utf-8');
for (const topic of TOPICS) {
  const oldSlugs = [topic.slug, ...(LEGACY_TOPIC_SLUGS[topic.slug] || [])];
  for (const oldSlug of oldSlugs) {
    mkdirSync(join(outDir, 'themes', oldSlug), { recursive: true });
    writeFileSync(join(outDir, 'themes', oldSlug, 'index.html'), redirectHtml(themePath(topic.slug)), 'utf-8');
  }
}
console.log('  Redirect pages generated');

// --- Step 6: Copy static assets ---
console.log('Copying static assets...');

// CSS
const cssSource = join(__dirname, 'css', `version-${cssVersion}.css`);
if (!existsSync(cssSource)) {
  console.error(`CSS file not found: ${cssSource}`);
  process.exit(1);
}
// Preserve each stylesheet intact. The shared system stylesheet loads last and
// owns the final typography cascade; attempting to remove declarations with a
// regex also removed resets, tokens, and layout rules from complex selectors.
writeFileSync(join(outDir, 'css', 'style.css'), readFileSync(cssSource, 'utf8'));
for (const name of ['soft-daylight.css', 'editorial-home.css', 'boundaries.css', 'surrender.css', 'launch-review.css', 'inserts.css', 'article-content.css']) {
  writeFileSync(join(outDir, 'css', name), readFileSync(join(ROOT, 'css', name), 'utf8'));
}
cpSync(join(ROOT, 'css', 'site-system.css'), join(outDir, 'css', 'site-system.css'));
cpSync(join(ROOT, 'css', 'paths.css'), join(outDir, 'css', 'paths.css'));
mkdirSync(join(outDir, 'css', 'tokens'), { recursive: true });
cpSync(join(ROOT, 'css', 'tokens', 'fonts.css'), join(outDir, 'css', 'tokens', 'fonts.css'));
cpSync(join(ROOT, 'assets', 'fonts'), join(outDir, 'assets', 'fonts'), { recursive: true });
if (IS_PREVIEW) {
  const reviewLayout = ['version-c.css', 'soft-daylight.css'].map(name =>
    readFileSync(join(ROOT, 'css', name), 'utf8')
  ).join('\n');
  writeFileSync(join(outDir, 'css', 'typography-review-layout.css'), reviewLayout);
}


// JS
cpSync(join(__dirname, 'js', 'newsletter.js'), join(outDir, 'js', 'newsletter.js'));
cpSync(join(__dirname, 'js', 'submit.js'), join(outDir, 'js', 'submit.js'));
cpSync(join(__dirname, 'js', 'edit-link.js'), join(outDir, 'js', 'edit-link.js'));
cpSync(join(__dirname, 'js', 'email-manage.js'), join(outDir, 'js', 'email-manage.js'));
cpSync(join(__dirname, 'js', 'story-insert-view.js'), join(outDir, 'js', 'story-insert-view.js'));
cpSync(join(__dirname, 'js', 'guide-contents.js'), join(outDir, 'js', 'guide-contents.js'));
cpSync(join(__dirname, 'js', 'main.js'), join(outDir, 'js', 'main.js'));
cpSync(join(__dirname, 'js', 'reflection-search.js'), join(outDir, 'js', 'reflection-search.js'));
cpSync(join(__dirname, 'js', 'site-search.js'), join(outDir, 'js', 'site-search.js'));
cpSync(join(__dirname, 'js', 'steps-glance.js'), join(outDir, 'js', 'steps-glance.js'));
if (!IS_PREVIEW) cpSync(join(__dirname, 'js', 'admin.js'), join(outDir, 'js', 'admin.js'));
cpSync(join(__dirname, 'js', 'analytics.js'), join(outDir, 'js', 'analytics.js'));
cpSync(join(__dirname, 'js', 'calendar.js'), join(outDir, 'js', 'calendar.js'));
cpSync(join(__dirname, 'js', 'boundaries.js'), join(outDir, 'js', 'boundaries.js'));
cpSync(join(__dirname, 'js', 'inserts.js'), join(outDir, 'js', 'inserts.js'));
cpSync(join(__dirname, 'js', 'surrender.js'), join(outDir, 'js', 'surrender.js'));

// Admin CSS
cpSync(join(__dirname, 'css', 'admin.css'), join(outDir, 'css', 'admin.css'));

// Assets — copy from existing repo if available, otherwise from local assets
const existingAssetsDir = join(ROOT, 'src', 'assets');
const localAssetsDir = join(__dirname, 'assets');
cpSync(join(localAssetsDir, 'inserts'), join(outDir, 'assets', 'inserts'), { recursive: true });

// Logo
const logoSources = [
  join(localAssetsDir, 'logo.png'),
  join(existingAssetsDir, 'logo.png'),
];
for (const src of logoSources) {
  if (existsSync(src)) {
    cpSync(src, join(outDir, 'assets', 'logo.png'));
    break;
  }
}

// App icon — the header brand lockup (38px) and the home app CTA (64px)
if (existsSync(join(localAssetsDir, 'app-icon.png'))) {
  cpSync(join(localAssetsDir, 'app-icon.png'), join(outDir, 'assets', 'app-icon.png'));
}

// Favicons
const faviconSources = [
  { src: join(localAssetsDir, 'favicon.png'), dest: 'favicon.png' },
  { src: join(localAssetsDir, 'favicon.ico'), dest: 'favicon.ico' },
  { src: join(localAssetsDir, 'favicon-48.png'), dest: 'favicon-48.png' },
];
for (const f of faviconSources) {
  if (existsSync(f.src)) {
    cpSync(f.src, join(outDir, 'assets', f.dest));
  }
}
// Also copy favicon.ico to site root for search engine discovery
if (existsSync(join(localAssetsDir, 'favicon.ico'))) {
  cpSync(join(localAssetsDir, 'favicon.ico'), join(outDir, 'favicon.ico'));
}

// App Store badge
if (existsSync(join(localAssetsDir, 'app-store-badge.svg'))) {
  cpSync(join(localAssetsDir, 'app-store-badge.svg'), join(outDir, 'assets', 'app-store-badge.svg'));
}

// OG image
if (existsSync(join(localAssetsDir, 'og-image.png'))) {
  cpSync(join(localAssetsDir, 'og-image.png'), join(outDir, 'assets', 'og-image.png'));
}

// Homepage banner
if (existsSync(join(localAssetsDir, 'hero-image.jpg'))) {
  cpSync(join(localAssetsDir, 'hero-image.jpg'), join(outDir, 'assets', 'hero-image.jpg'));
}

// Article hero images
const articlesAssetsDir = join(localAssetsDir, 'articles');
if (existsSync(articlesAssetsDir)) {
  cpSync(articlesAssetsDir, join(outDir, 'assets', 'articles'), { recursive: true });
}

// Guide media
const guidesAssetsDir = join(localAssetsDir, 'guides');
if (existsSync(guidesAssetsDir)) {
  cpSync(guidesAssetsDir, join(outDir, 'assets', 'guides'), { recursive: true });
}

// App screenshots — shipped as uploaded; the band renders them unaltered
cpSync(join(localAssetsDir, 'reflections'), join(outDir, 'assets', 'reflections'), { recursive: true });
const screenshotsAssetsDir = join(localAssetsDir, 'Screenshots');
if (existsSync(screenshotsAssetsDir)) {
  cpSync(screenshotsAssetsDir, join(outDir, 'assets', 'Screenshots'), { recursive: true });
}

// Theme images
const themesAssetsDir = join(localAssetsDir, 'themes');
if (existsSync(themesAssetsDir)) {
  cpSync(themesAssetsDir, join(outDir, 'assets', 'themes'), { recursive: true });
}


// Pictures used by articles and guides: the ones brought over from the Story Room,
// and ones added later through the editor.
for (const folder of ['story-room', 'uploads']) {
  if (existsSync(join(localAssetsDir, folder))) cpSync(join(localAssetsDir, folder), join(outDir, 'assets', folder), { recursive: true });
}

// The article editor (Decap CMS) at /editor/. It saves into content/ in GitHub.
cpSync(join(__dirname, 'editor'), join(outDir, 'editor'), { recursive: true });
// Its preview pane renders text with the same code as this build.
mkdirSync(join(outDir, 'editor', 'lib'), { recursive: true });
cpSync(join(__dirname, 'helpers', 'render-markdown.mjs'), join(outDir, 'editor', 'lib', 'render-markdown.js'));
cpSync(join(__dirname, 'node_modules', 'marked', 'lib', 'marked.esm.js'), join(outDir, 'editor', 'lib', 'marked.esm.js'));

// Serve remaining JPG/PNG photos and diagrams as WebP
import { optimizeImages } from './helpers/optimize-images.mjs';
const opt = await optimizeImages({ outDir });
console.log(`Images: ${opt.converted} converted to WebP, ${opt.savedKB} KB saved per full download`);

// Breadcrumb trail for pages that don't build their own
import { addBreadcrumbs } from './helpers/breadcrumbs.mjs';
console.log(`Breadcrumbs added to ${addBreadcrumbs({ outDir, origin: BASE_URL })} pages`);

// Index of articles, guides and Step pages for the site-wide search page
import { buildSiteSearchIndex } from './helpers/site-search.mjs';
import { INDEXNOW_KEY } from './helpers/indexnow.mjs';
console.log(`Site search: ${buildSiteSearchIndex(outDir)} pages indexed`);

// CNAME for GitHub Pages custom domain
if (!IS_PREVIEW) writeFileSync(join(outDir, 'CNAME'), 'dailypaths.org', 'utf-8');
// IndexNow key file: proves to Bing that we own the site (see helpers/indexnow.mjs)
if (!IS_PREVIEW) writeFileSync(join(outDir, `${INDEXNOW_KEY}.txt`), INDEXNOW_KEY, 'utf-8');

// --- Done ---
const elapsed = ((Date.now() - start) / 1000).toFixed(2);
console.log(`\nDone! Generated ${pageCount} pages in ${elapsed}s`);
console.log(`Output: ${outDir}`);
