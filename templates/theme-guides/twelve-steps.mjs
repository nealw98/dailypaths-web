import { Marked } from 'marked';
import { wrapInLayout } from '../base.mjs';
import { STEPS } from '../steps.mjs';
const WORDS = ['One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve'];
import { bp } from '../../helpers/config.mjs';
import { stepRecordSlug } from '../../helpers/slug-utils.mjs';
import { loadPage } from '../../helpers/page-files.mjs';
import { guideBox, guideByline, otherGuides, GUIDE_ABOUT } from '../../helpers/render-markdown.mjs';

export const TWELVE_STEPS_PATH = '/guides/twelve-steps/';
// The words (title, introduction, and each Step's takeaways) are in
// content/pages/twelve-steps.md, edited in the article editor under Site pages.
const page = loadPage('twelve-steps');
const glance = page.steps.map((step, n) => ({ number: n + 1, ...step }));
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
  const byline = guideByline(page);
  const bodyContent = `
  <section class="dp-band dp-band--light" aria-labelledby="twelve-steps-title"><div class="dp-wrap">
    <p class="dp-crumbs"><a href="${bp('/')}">Daily Paths</a> &nbsp;/&nbsp; <a href="${bp('/guides/')}">Guides</a></p>
    <h1 id="twelve-steps-title">${esc(page.title)}</h1>
    <p class="dp-sub">${esc(page.subtitle)}</p>${byline ? `
    <p class="dp-by">${byline}</p>` : ''}
  </div></section>
  <section class="dp-page dp-guide dp-ts-page"><div class="dp-wrap">
    ${guideBox(page)}
    <aside class="dp-side" aria-label="Contents">
      <div class="dp-box dp-contents dp-ts-contents"><nav class="boundary-contents" aria-label="In this guide"><h2>In this guide</h2><ul>${contents}</ul></nav></div>
    </aside>
    <div class="dp-col dp-prose">
      ${new Marked({ gfm: true }).parse(page.body.trim()).trim()}
      ${glance.map(section).join('\n      ')}
      ${GUIDE_ABOUT}
      <div class="dp-guide-next">${otherGuides(TWELVE_STEPS_PATH)}</div>
    </div>
  </div></section>`;
  const html = wrapInLayout({
    title: `${page.seo_title || page.title} | Daily Paths`,
    description: page.description,
    ...(page.share_image ? { ogImage: page.share_image } : {}),
    canonicalPath: TWELVE_STEPS_PATH,
    bodyContent,
    bodyClass: 'page-editorial page-twelve-steps dp-only',
    ogType: 'article',
    navSection: 'guides',
    hasAppPanel: true,
  });
  return html.replace('</body>', () => '<script src="/js/guide-contents.js" defer></script>\n<script defer src="/js/edit-link.js" data-entry="pages/twelve-steps"></script>\n</body>');
}
