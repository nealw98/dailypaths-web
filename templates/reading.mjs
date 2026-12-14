import { wrapInLayout } from './base.mjs';
import { textToHtmlParagraphs, parseQuote, stripForMeta } from '../helpers/markdown.mjs';
import { dayToIsoDate, dayToMonthIndex, readingSlug, DAYS_IN_MONTH } from '../helpers/slug-utils.mjs';
import { readingStructuredData, breadcrumbStructuredData } from '../helpers/seo.mjs';
import { bp } from '../helpers/config.mjs';
import { THEME_TO_TOPIC, TOPICS } from '../helpers/theme-data.mjs';
import { themeDestination, pickSiblings, readingGroup, groupingTheme } from '../helpers/theme-destinations.mjs';
import { destinationMeta } from '../helpers/destination-catalog.mjs';
import { STEPS, STEP_HOOKS } from './steps.mjs';
import { TYPOGRAPHY_REVIEW_PATH } from '../helpers/typography-review.mjs';
import { themePath } from '../helpers/theme-pages.mjs';
import { COLLECTION_PAGES } from '../helpers/collection-pages.mjs';
import { readingTeaser } from '../helpers/favorite-readings.mjs';

const NUMBER_WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

// Themes are stored in title case and read as a phrase mid-sentence: "More on
// shame and guilt". Lowering only the first word left "shame and Guilt", so the
// whole name is lowered and the handful of proper nouns are put back.
const THEME_PROPER_NOUNS = [[/\bhigher power\b/g, 'Higher Power'], [/\bal-anon\b/g, 'Al-Anon'], [/\bgod\b/g, 'God']];
function lowerTheme(text) {
  if (!text) return text;
  return THEME_PROPER_NOUNS.reduce((s, [re, word]) => s.replace(re, word), text.toLowerCase());
}

/**
 * Generate the HTML for an individual reading page — the site's main hub
 * (the home page renders today's through this same template).
 *
 * A reflection hands you to its own topic, its own Step, and other readings
 * in that topic — nothing generic (design/handoff/daily-reflection-page.md):
 * hero → linked pills → quote → body → reminder → prev/next → calendar →
 * attribution → New here panel → Keep reading → Related topics → app CTA.
 *
 * @param {Object} reading - The reading data object
 * @param {Object} prevReading - Previous day's reading (for nav)
 * @param {Object} nextReading - Next day's reading (for nav)
 * @param {Array} [allReadings] - All 366 readings (for sibling selection)
 * @param {Map} [ratingsMap] - day_of_year → {positive, total}, ranks siblings
 */
export function renderReadingPage(reading, prevReading, nextReading, allReadings = [], ratingsMap = new Map(), { typographyPreview = false } = {}) {
  const slug = readingSlug(reading.day_of_year, reading.title);
  const isoDate = dayToIsoDate(reading.day_of_year);
  const monthIdx = dayToMonthIndex(reading.day_of_year);
  let dayOfMonth = reading.day_of_year;
  for (let m = 0; m < monthIdx; m++) dayOfMonth -= DAYS_IN_MONTH[m];
  const prevSlug = readingSlug(prevReading.day_of_year, prevReading.title);
  const nextSlug = readingSlug(nextReading.day_of_year, nextReading.title);

  const metaDescription = `${reading.title}: ${stripForMeta(reading.opening || reading.body)}`;
  const structuredData = [
    readingStructuredData(reading, slug),
    breadcrumbStructuredData(reading, slug),
  ];

  // Step number, if this reading is tagged to one
  const stepMatch = (reading.step_theme || '').match(/^Step (\d+)$/);
  const stepNum = stepMatch ? parseInt(stepMatch[1], 10) : null;
  const stepWord = stepNum ? NUMBER_WORDS[stepNum - 1] : '';

  // Hero eyebrow: "Al-Anon daily reflection · August 9".
  //
  // The Step used to sit here too, an inch above a pill that says the same thing
  // and is a link. What was missing instead was any sign of what this page is: a
  // reader arriving from a search saw the site name, a date and a title, and the
  // word Al-Anon appeared nowhere until the fine print at the foot.
  //
  // Only the date goes inside <time>, so the machine-readable date does not end
  // up wrapping the words around it.
  const heroEyebrow = `Al-Anon daily reflection, <time datetime="${isoDate}">${reading.display_date}</time>`;

  // Theme destinations support the discovery sections below the reading.
  const theme = reading.secondary_theme;
  const topicMatch = theme ? THEME_TO_TOPIC[theme] : null;
  // Resolved once, for the Go deeper card and the grouping alike, so a
  // theme assigned in the table cannot reach one of them and not the others.
  // The grouping theme owns the destination once it is populated, since the table
  // is keyed to that vocabulary; secondary_theme answers until then.
  const destinationPath = themeDestination(groupingTheme(reading) || theme);
  const destination = destinationMeta(destinationPath);
  const stepData = stepNum ? STEPS.find(s => s.number === stepNum) : null;
  const stepPath = stepData ? `/months/${stepData.monthSlug}/` : null;

  // 63 reflections are tagged to a Tradition or a Concept rather than a Step, and
  // their pill rendered as dead text for want of a page to point at. Each now
  // lands on its own section of the matching collection.
  const collectionMatch = (reading.step_theme || '').match(/^(Tradition|Concept) (\d+)$/);
  const collectionPage = collectionMatch
    ? COLLECTION_PAGES.find(page => page.stepTag === collectionMatch[1])
    : null;
  const programPath = stepPath
    || (collectionPage ? `${collectionPage.path}#${collectionMatch[1].toLowerCase()}-${collectionMatch[2]}` : null);

  // Source quotation
  const { paragraphs: quoteParas, citation } = parseQuote(reading.quote);
  const openingHtml = textToHtmlParagraphs(reading.opening).replace('<p>', '<p class="type-lede">');
  const bodyHtml = textToHtmlParagraphs(reading.body);
  const applicationHtml = reading.application ? textToHtmlParagraphs(reading.application) : '';

  const thoughtHtml = reading.thought_for_day
    ? reading.thought_for_day
      .replace(/\\n/g, '\n')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
    : '';

  // Related reflections — the others whose theme sends the reader to the same
  // place. Each card carries its own theme word, because the variety is the
  // point: three different words on one destination read as three angles on an
  // idea, where three copies of "Trust" would read as a list of duplicates.
  // Where a theme has no destination yet, the group falls back to the Step,
  // Tradition or Concept this reflection belongs to, so the block appears on every
  // page rather than only on the ones whose theme has been assigned.
  const group = readingGroup(reading, allReadings);
  let keepReadingHtml = '';
  if (group && allReadings.length > 0) {
    const siblings = pickSiblings(reading, allReadings, {
      limit: 3,
      exclude: [prevReading.day_of_year, nextReading.day_of_year],
      ratingsMap,
    });

    if (siblings.length > 0) {
      // No eyebrow on the card. Every reflection here shares the heading's theme, so
      // printing it three times says nothing, and printing the older secondary_theme
      // instead showed the reader a vocabulary the site no longer files by — and
      // repeated a word on 31 pages where a small group had few distinct ones. The
      // date and title separate them; the heading says what they have in common.
      const cards = siblings.map(r => {
        const teaser = readingTeaser(r);
        return `
          <a href="${bp(`/${readingSlug(r.day_of_year, r.title)}/`)}"><span class="dp-d">${r.display_date}</span><span class="dp-t">${r.title}</span>${teaser ? `<span class="dp-x">${teaser}</span>` : ''}</a>`;
      }).join('');

      const programWords = group.kind === 'program'
        ? group.label.replace(/\b(\d+)\b/, m => NUMBER_WORDS[Number(m) - 1] || m)
        : '';
      // A grouping theme names itself — "More on amends" is what those fourteen
      // readings have in common, where the destination could only be named by
      // where they lead. Proper nouns inside a theme keep their capitals.
      const themeWords = group.kind === 'theme' ? lowerTheme(group.theme) : '';
      const heading = group.kind === 'theme'
        ? `More on ${themeWords}`
        : group.kind === 'destination'
          ? `More on ${(theme || 'this').toLowerCase()}`
          : `More on ${programWords}`;
      keepReadingHtml = `
  <section class="dp-related" aria-labelledby="keep-reading-heading">
    <div class="dp-wrap">
      <h2 id="keep-reading-heading">${heading}</h2>
      <div class="dp-cards">${cards}
      </div>
    </div>
  </section>`;
    }
  }

  // Go deeper — the piece this reflection's theme points at, labelled by what it
  // is, beside the collection the reflection belongs to. This replaces the
  // related-topics scaffolding, which offered two cards from a topic-adjacency
  // map and fell back to the same generic pair on every untagged reading.
  const programCard = stepData
    ? {
      label: 'Reflections', title: `Step ${stepWord}: ${stepData.principle}`,
      description: `${STEP_HOOKS[stepData.number]} Read every ${stepData.month} reflection on this Step.`,
      cta: 'Explore the collection', path: stepPath,
    }
    : collectionPage
      ? {
        label: 'Reflections', title: `${collectionPage.stepTag} ${NUMBER_WORDS[Number(collectionMatch[2]) - 1] || collectionMatch[2]}`,
        description: `Part of ${collectionPage.title}. Read the reflections written alongside it.`,
        cta: 'Explore the collection', path: programPath,
      }
      : null;

  // The band: this month's Step, the day count, and a row of the month's days.
  const monthStep = STEPS[monthIdx];
  const monthName = monthStep.month;
  const daysInMonth = DAYS_IN_MONTH[monthIdx];
  let firstDay = 1;
  for (let m = 0; m < monthIdx; m++) firstDay += DAYS_IN_MONTH[m];
  const byDay = new Map(allReadings.map(r => [r.day_of_year, r]));
  const dayRow = Array.from({ length: daysInMonth }, (_, i) => {
    const r = byDay.get(firstDay + i);
    const href = r ? `/${readingSlug(r.day_of_year, r.title)}/` : `/${monthStep.monthSlug}-${i + 1}/`;
    const current = i + 1 === dayOfMonth;
    return `<li><a href="${bp(href)}" aria-label="${monthName} ${i + 1}${r ? `: ${r.title.replace(/"/g, '&quot;')}` : ''}"${current ? ' aria-current="page"' : ''}>${i + 1}</a></li>`;
  }).join('');
  const readingTag = reading.step_theme ? reading.step_theme.replace(/\b(\d+)\b/, m => NUMBER_WORDS[Number(m) - 1] || m) : '';
  const tagLink = readingTag && programPath ? `<a href="${bp(programPath)}">${readingTag}</a>` : readingTag;

  // Sidebar: the reading's own Step (or Tradition/Concept), the guide or article
  // its theme points to, and a way in for newcomers.
  const sideBoxes = [];
  if (programCard) sideBoxes.push(`<div class="dp-box"><h2>${stepData ? 'This reading’s Step' : collectionMatch ? `This reading’s ${collectionMatch[1]}` : 'Reflections'}</h2><a class="dp-big" href="${bp(programCard.path)}">${programCard.title}</a><p>${programCard.description}</p></div>`);
  if (destination && destinationPath && destinationPath !== programCard?.path) sideBoxes.push(`<div class="dp-box"><h2>Go deeper</h2><a class="dp-big" href="${bp(destinationPath)}">${destination.title}</a><p>${destination.description}</p></div>`);
  sideBoxes.push(`<div class="dp-box"><h2>New to Al-Anon?</h2><p>If someone else’s drinking is affecting your life, <a href="${bp('/guides/finding-help/')}">start here</a>.</p></div>`);

  const quoteBox = quoteParas.length
    ? `<figure class="dp-quote"><blockquote>${quoteParas.map((p, i, all) => `<p>${i === 0 && !/^[“"]/.test(p.trim()) ? '“' : ''}${p}${i === all.length - 1 && !/[”"]$/.test(p.trim()) ? '”' : ''}</p>`).join('')}</blockquote>${citation ? `<figcaption>${citation}</figcaption>` : ''}</figure>`
    : '';

  const bodyContent = `
  <section class="dp-band" aria-labelledby="reading-title">
    <div class="dp-wrap">
      <p class="dp-running"><span><a href="${bp(`/months/${monthStep.monthSlug}/`)}">Step ${NUMBER_WORDS[monthIdx]}</a>&nbsp; ${monthName}</span><span>Day ${dayOfMonth} of ${daysInMonth}</span></p>
      <nav aria-label="Readings this month"><ol class="dp-days">${dayRow}</ol></nav>
      <p class="dp-band-date"><strong>${heroEyebrow}</strong>${tagLink ? ` &nbsp;|&nbsp; ${tagLink}` : ''}</p>
      <h1 id="reading-title">${reading.title}</h1>
    </div>
  </section>

  <section class="dp-page">
    <div class="dp-wrap">
      <article class="dp-col rd-article">
        ${quoteBox}
        <div class="dp-prose rd-body">
        ${openingHtml}
        ${bodyHtml}
        </div>
        ${thoughtHtml ? `<div class="dp-call"><h2>Today’s reminder</h2><p>${thoughtHtml}</p></div>` : ''}
        ${applicationHtml ? `<section class="dp-prose dp-practice" aria-labelledby="practice-heading">
          <h2 id="practice-heading">Practice</h2>
          ${applicationHtml}
        </section>` : ''}
        <nav class="dp-pager" aria-label="Previous and next reading">
          <a href="${bp(`/${prevSlug}/`)}"><span>Previous, ${prevReading.display_date}</span><b>${prevReading.title}</b></a>
          <a class="dp-next" href="${bp(`/${nextSlug}/`)}"><span>Next, ${nextReading.display_date}</span><b>${nextReading.title}</b></a>
        </nav>
        <p class="dp-after"><button type="button" data-calendar-trigger data-reading-month="${monthIdx}" data-reading-day="${dayOfMonth}">Reading calendar</button></p>
        <p class="dp-fine">Written by people with lived experience of someone else’s drinking who practice the Twelve Step program of recovery. Published by Daily Growth, LLC.</p>
      </article>
      <aside class="dp-side" aria-label="Related to this reading">
        ${sideBoxes.join('\n        ')}
      </aside>
    </div>
  </section>
${keepReadingHtml}`;

  return wrapInLayout({
    title: `${reading.title} – Al-Anon Daily Reflection for ${reading.display_date} | Daily Paths`,
    description: metaDescription,
    canonicalPath: typographyPreview ? TYPOGRAPHY_REVIEW_PATH : `/${slug}/`,
    bodyContent: typographyPreview ? bodyContent.replaceAll('prose-lora', 'prose-reading') : bodyContent,
    structuredData: typographyPreview ? undefined : structuredData,
    typographyPreview,
    noindex: typographyPreview,
    ogType: 'article',
    ogImage: `/${slug}/og.jpg`,
    bodyClass: typographyPreview ? 'page-reading' : 'page-reading dp-only',
    navSection: 'reflection',
  });
}
