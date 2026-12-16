import { readFileSync } from 'node:fs';
import { wrapInLayout } from '../base.mjs';
import { STEPS } from '../steps.mjs';
const WORDS = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'];
import { bp } from '../../helpers/config.mjs';
import { stepRecordSlug } from '../../helpers/slug-utils.mjs';

export const TWELVE_STEPS_PATH = '/guides/twelve-steps/';
const TITLE = 'The Twelve Steps of Al-Anon';
// PLACEHOLDER intro — not approved launch copy. The Step cards below reuse the
// existing "12 Steps at a glance" key takeaways (helpers/steps-glance.json).
const SUBTITLE = 'Key takeaways and core principles for each Step, with links to explore each Step and its daily reflections.';
const INTRO = 'The Twelve Steps are Al-Anon’s program of recovery. You do not have to take them in order, or all at once. Each section below summarizes one Step; follow its link to read more, or go straight to the reflections gathered under it.';

const glance = JSON.parse(readFileSync(new URL('../../helpers/steps-glance.json', import.meta.url), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function section(item) {
  const step = STEPS.find(s => s.number === item.number);
  const points = item.points.map(p => {
    const i = p.indexOf(':');
    return `<li><strong>${esc(p.slice(0, i + 1))}</strong> ${esc(p.slice(i + 1).trim())}</li>`;
  }).join('');
  return `<section class="dp-ts" id="step-${item.number}" aria-labelledby="ts-step-${item.number}">
        <h2 id="ts-step-${item.number}">Step ${WORDS[item.number - 1]}: ${esc(item.title)}</h2>
        <p class="dp-ts-text">${step.text}</p>
        <p class="dp-ts-principle">Core principle: ${esc(item.principle)}</p>
        <ul>${points}</ul>
        <p class="dp-ts-links"><a href="${bp(`/steps/${stepRecordSlug(step)}/`)}">Read about Step ${WORDS[item.number - 1]}</a><a href="${bp(`/months/${step.monthSlug}/`)}">${step.month} reflections on Step ${WORDS[item.number - 1]}</a></p>
      </section>`;
}

export function renderTwelveStepsGuide() {
  const contents = glance.map(i => `<li><a href="#step-${i.number}">Step ${WORDS[i.number - 1]}: ${esc(i.title)}</a></li>`).join('');
  const bodyContent = `
  <section class="dp-band" aria-labelledby="twelve-steps-title"><div class="dp-wrap">
    <p class="dp-crumbs"><a href="${bp('/')}">Daily Paths</a> &nbsp;/&nbsp; <a href="${bp('/guides/')}">Guides</a></p>
    <h1 id="twelve-steps-title">${TITLE}</h1>
    <p class="dp-sub">${SUBTITLE}</p>
  </div></section>
  <section class="dp-page dp-ts-page"><div class="dp-wrap">
    <div class="dp-col dp-prose">
      <figure class="dp-hero-img"><img src="${bp('/assets/guides/twelve-steps/stone-steps-hero.webp')}" alt="Worn stone steps rise through a leafy garden toward a sunlit opening." width="1672" height="941" fetchpriority="high"></figure>
      <p>${INTRO}</p>
      ${glance.map(section).join('\n      ')}
    </div>
    <aside class="dp-side" aria-label="In this guide">
      <div class="dp-box dp-contents dp-ts-contents"><h2>The Steps</h2><ul>${contents}</ul></div>
    </aside>
  </div></section>`;
  return wrapInLayout({
    title: 'The 12 Steps of Al-Anon: Key Takeaways for Each Step | Daily Paths',
    description: 'The 12 Steps of Al-Anon at a glance: the key takeaways and core principle of each Step, with links to the full Step and its daily reflections.',
    canonicalPath: TWELVE_STEPS_PATH,
    bodyContent,
    bodyClass: 'page-editorial page-twelve-steps dp-only',
    ogType: 'article',
    navSection: 'guides',
    hasAppPanel: true,
  });
}
