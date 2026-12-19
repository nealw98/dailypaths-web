import { wrapInLayout } from './base.mjs';
import { bp, BASE_URL } from '../helpers/config.mjs';
import { dpBand } from './ui.mjs';

import { loadPage } from '../helpers/page-files.mjs';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Essentials: the readings and prayers members keep close (Just for Today,
 * Letting Go, the Promises, the Serenity Prayer and others), set as plain text
 * for reading aloud. The words are in content/pages/essentials.md, edited in
 * the article editor under Site pages.
 */
export function renderEssentialsPage() {
  const page = loadPage('essentials');
  const readings = page.readings || [];
  const prayers = page.prayers || [];
  const all = [...readings, ...prayers];
  // A blank line starts a new paragraph (or, for verse, a new stanza);
  // in verse each line keeps its own line.
  const blocks = item => String(item.text || '').trim().split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  const textOf = item => item.layout === 'lines'
    ? blocks(item).map(b => `<p class="dp-verse">${b.split('\n').map(l => esc(l.trim())).join('<br>')}</p>`).join('')
    : blocks(item).map(b => `<p>${esc(b.replace(/\s*\n\s*/g, ' '))}</p>`).join('');
  const note = item => item.source ? `<p class="dp-ess-note">${esc(item.source)}</p>` : '';
  const section = item => `
      <section class="dp-ess" id="${esc(item.id)}">
        <h2>${esc(item.title)}</h2>
        ${textOf(item)}
        ${note(item)}
      </section>`;

  const bodyContent = `
  ${dpBand({ title: esc(page.title), sub: esc(page.subtitle) })}
  <section class="dp-page"><div class="dp-wrap">
    <div class="dp-col dp-prose">
      <h2 class="dp-ess-group">Readings</h2>
${readings.map(section).join('\n')}
      <h2 class="dp-ess-group" id="prayers">Prayers</h2>
${prayers.map(section).join('\n')}
    </div>
    <aside class="dp-side" aria-label="On this page">
      <div class="dp-box dp-contents dp-ts-contents"><h2>Readings</h2><ul>${readings.map(r => `<li><a href="#${esc(r.id)}">${esc(r.title)}</a></li>`).join('')}</ul>
      <h2 style="margin-top:20px">Prayers</h2><ul>${prayers.map(r => `<li><a href="#${esc(r.id)}">${esc(r.title)}</a></li>`).join('')}</ul></div>
    </aside>
  </div></section>`;

  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: `${page.title} | Daily Paths`,
    description: page.description,
    author: { '@type': 'Person', name: 'Neal W.' },
    publisher: { '@type': 'Organization', name: 'Daily Growth, LLC', logo: { '@type': 'ImageObject', url: `${BASE_URL}/assets/favicon.png` } },
    mainEntityOfPage: { '@type': 'WebPage', '@id': `${BASE_URL}/essentials/` },
    hasPart: all.map((e, i) => ({ '@type': 'CreativeWork', name: e.title, position: i + 1 })),
  }, null, 2);

  const html = wrapInLayout({
    title: `${page.seo_title || page.title} | Daily Paths`,
    description: page.description,
    ...(page.share_image ? { ogImage: page.share_image } : {}),
    canonicalPath: '/essentials/',
    bodyContent,
    bodyClass: 'page-essentials dp-only',
    structuredData,
    navSection: 'essentials',
  });
  return html.replace('</body>', () => '<script defer src="/js/edit-link.js" data-entry="pages/essentials"></script>\n</body>');
}
