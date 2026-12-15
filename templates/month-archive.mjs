import { wrapInLayout } from './base.mjs';
import { bp } from '../helpers/config.mjs';
import { readingSlug, stepRecordSlug, MONTHS, DAYS_IN_MONTH } from '../helpers/slug-utils.mjs';
import { STEPS, STEP_HOOKS } from './steps.mjs';
import { markdownToHtml } from '../helpers/markdown.mjs';
import { STEP_ONE_OPENING } from './step-one-essay.mjs';
import { STEP_TWO_OPENING } from './step-two-essay.mjs';
import { STEP_THREE_OPENING } from './step-three-essay.mjs';
import { STEP_FOUR_OPENING } from './step-four-essay.mjs';
import { STEP_FIVE_OPENING } from './step-five-essay.mjs';
import { STEP_SIX_OPENING } from './step-six-essay.mjs';
import { STEP_SEVEN_OPENING } from './step-seven-essay.mjs';
import { STEP_EIGHT_OPENING } from './step-eight-essay.mjs';
import { STEP_NINE_OPENING } from './step-nine-essay.mjs';
import { STEP_TEN_OPENING } from './step-ten-essay.mjs';
import { STEP_ELEVEN_OPENING } from './step-eleven-essay.mjs';
import { STEP_TWELVE_OPENING } from './step-twelve-essay.mjs';

// Stable collection URLs are retained; membership is determined by primary theme.
const STEP_WORDS = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'];

export function renderMonthArchivePage(monthIndex, readings) {
  const monthName = MONTHS[monthIndex];
  const step = STEPS[monthIndex];
  const stepName = `Step ${STEP_WORDS[monthIndex]}`;
  const stepOpening = ({ 1: STEP_ONE_OPENING, 2: STEP_TWO_OPENING, 3: STEP_THREE_OPENING, 4: STEP_FOUR_OPENING, 5: STEP_FIVE_OPENING, 6: STEP_SIX_OPENING, 7: STEP_SEVEN_OPENING, 8: STEP_EIGHT_OPENING, 9: STEP_NINE_OPENING, 10: STEP_TEN_OPENING, 11: STEP_ELEVEN_OPENING, 12: STEP_TWELVE_OPENING })[step.number] || (step.description || []).find(p => !/^\s*\*\*/.test(p)) || '';
  const previous = MONTHS[(monthIndex + 11) % 12];
  const next = MONTHS[(monthIndex + 1) % 12];

  const stepReadings = readings.filter(r => (r.step_theme || '').trim() === `Step ${step.number}`)
    .sort((a, b) => a.day_of_year - b.day_of_year);
  const readingItems = stepReadings.map(r => {
    let day = r.day_of_year;
    let month = 0;
    while (day > DAYS_IN_MONTH[month]) day -= DAYS_IN_MONTH[month++];
    const date = `${MONTHS[month][0].toUpperCase()}${MONTHS[month].slice(1)} ${day}`;
    return `        <li><a href="${bp(`/${readingSlug(r.day_of_year, r.title)}/`)}"><span>${date}</span><b>${r.title || 'Daily Reading'}</b></a></li>`;
  });
  const prevIndex = (monthIndex + 11) % 12, nextIndex = (monthIndex + 1) % 12;
  const cap = m => m[0].toUpperCase() + m.slice(1);
  const bodyContent = `
  <section class="dp-band" aria-labelledby="page-title"><div class="dp-wrap">
    <p class="dp-crumbs"><a href="${bp('/')}">Daily Paths</a> &nbsp;/&nbsp; <a href="${bp('/reflections/')}">Reflections</a></p>
    <h1 id="page-title">${stepName}: ${step.principle}</h1>
    <p class="dp-sub">Daily reflections for ${cap(monthName)}.</p>
  </div></section>
  <section class="dp-page"><div class="dp-wrap">
    <div class="dp-col dp-prose">
      <figure class="dp-quote"><blockquote><p>“${step.text.replace(/\.$/, '')}.”</p></blockquote><figcaption>${stepName}</figcaption></figure>
      <p>${markdownToHtml(stepOpening.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')).replace(/^<p>|<\/p>$/g, '')}</p>
      <p class="dp-about"><a href="${bp(`/steps/${stepRecordSlug(step)}/`)}">About ${stepName}</a><span>What this Step asks of us, from the Twelve Steps guide</span></p>
      <h2>Readings on ${stepName}</h2>
      <ul class="dp-list">
${readingItems.join('\n')}
      </ul>
      <nav class="dp-pager" aria-label="Other Steps">
        <a href="${bp('/months/' + previous + '/')}"><span>Previous Step</span><b>Step ${STEP_WORDS[prevIndex]}: ${STEPS[prevIndex].principle}</b></a>
        <a class="dp-next" href="${bp('/months/' + next + '/')}"><span>Next Step</span><b>Step ${STEP_WORDS[nextIndex]}: ${STEPS[nextIndex].principle}</b></a>
      </nav>
    </div>
    <aside class="dp-side" aria-label="Go deeper">
      <div class="dp-box"><h2>About this Step</h2><ul><li><a href="${bp(`/steps/${stepRecordSlug(step)}/`)}">${stepName} essay</a><span>${STEP_HOOKS[step.number]}</span></li><li><a href="${bp('/guides/twelve-steps/')}">The Twelve Steps</a><span>A summary of every Step</span></li></ul></div>
      <div class="dp-box"><h2>More reflections</h2><ul><li><a href="${bp('/reflections/')}">All reflections</a><span>Every Step, Tradition and Concept</span></li><li><a href="${bp('/traditions/')}">The Traditions</a><span>Readings on the Twelve Traditions</span></li></ul></div>
    </aside>
  </div></section>`;

  return wrapInLayout({
    title: `${stepName}: ${step.principle} — Daily Reflections | Daily Paths`,
    description: `Daily reflections on ${stepName}, ${step.principle}. ${STEP_HOOKS[step.number]}`,
    canonicalPath: `/months/${monthName}/`,
    bodyContent,
    bodyClass: 'page-month-archive dp-only',
    navSection: 'reflection',
  });
}
