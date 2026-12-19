// One-time (December 2026): turned the About, Support, Privacy and Terms page code into
// content/pages/*.md. Kept for reference only: those
// templates are removed, and the pages are edited in the editor now.
await import('../helpers/public-config.mjs');
import { writeFileSync } from 'node:fs';
import TurndownService from 'turndown';
const pages = {
  privacy: ['../templates/privacy.mjs', 'renderPrivacyPage'],
  terms: ['../templates/terms.mjs', 'renderTermsPage'],
  support: ['../templates/support.mjs', 'renderSupportPage'],
  'about-project': ['../templates/about-project.mjs', 'renderAboutProjectPage'],
};
const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*' });
td.addRule('nw', { filter: n => n.nodeName === 'SPAN' && /dp-nw/.test(n.getAttribute('class') || ''), replacement: c => c });
td.addRule('cls-link', { filter: n => n.nodeName === 'A' && n.getAttribute('class'), replacement: (c, n) => `[${c.trim()}](${n.getAttribute('href')}){${n.getAttribute('class').split(/\s+/).map(x => '.' + x).join(' ')}}` });
td.addRule('cls-p', { filter: n => n.nodeName === 'P' && n.getAttribute('class'), replacement: (c, n) => `\n\n${c.trim()} {${n.getAttribute('class').split(/\s+/).map(x => '.' + x).join(' ')}}\n\n` });
td.addRule('faq', { filter: n => n.nodeName === 'DETAILS', replacement: (c, n) => { const q = n.querySelector('summary').textContent.trim(); const body = td.turndown(n.innerHTML.replace(/<summary>[\s\S]*?<\/summary>/, '')); return `\n\n::: faq ${q}\n${body}\n:::\n\n`; } });
td.addRule('app', { filter: n => n.nodeName === 'DIV' && /dp-get/.test(n.getAttribute('class') || ''), replacement: () => '\n\n::: app-buttons\n:::\n\n' });
td.addRule('part', { filter: n => n.nodeName === 'H2' && /privacy-part/.test(n.getAttribute('class') || ''), replacement: (c, n) => `\n\n# ${c.trim()} ${n.getAttribute('id') ? `{#${n.getAttribute('id')}}` : ''}\n\n` });
td.addRule('section', { filter: n => n.nodeName === 'SECTION', replacement: (c, n) => { const extra = (n.getAttribute('class') || '').split(/\s+/).filter(x => x && !['content-section', 'ap-section'].includes(x)); return extra.length ? c.replace(/^(\s*#{2,3} .*?)\s*$/m, `$1 {${extra.map(x => '.' + x).join(' ')}}`) : c; } });
for (const [slug, [mod, fn]] of Object.entries(pages)) {
  const html = (await import(mod))[fn]();
  const title = html.match(/<title>([^<]*)<\/title>/)[1].replace(/ \| Al-Anon Daily Paths$/, '').replace(/&amp;/g, '&');
  const description = html.match(/name="description" content="([^"]*)"/)[1].replace(/&#39;|&rsquo;/g, '’').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const h1 = main.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '').trim();
  const sub = (main.match(/<p class="dp-sub">([\s\S]*?)<\/p>/) || [])[1];
  const updated = (main.match(/<p class="page-meta">Last updated: ([^<]*)<\/p>/) || [])[1];
  let body = main.slice(main.indexOf('dp-col dp-prose'));
  body = body.slice(body.indexOf('>') + 1).replace(/<p class="page-meta">[\s\S]*?<\/p>/, '').replace(/<span itemprop="author"[\s\S]*?<\/span>/, '');
  let md = td.turndown(body).replace(/\n{3,}/g, '\n\n').replace(/^(-)\s+/gm, '- ').trim();
  const fm = { title: h1, ...(sub ? { subtitle: sub.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().replace(/&rsquo;/g, '’') } : {}), ...(updated ? { updated } : {}), ...(title !== h1 ? { seo_title: title } : {}), description };
  writeFileSync(new URL(`../content/pages/${slug}.md`, import.meta.url), `---\n${Object.entries(fm).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n${md}\n`);
  console.log(slug, md.length);
}
