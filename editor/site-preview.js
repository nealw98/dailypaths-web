// The editor's preview pane, shown as the real page.
//
// It loads the published page (or, for a new piece, one of the same kind) to
// get the site's header, footer and style sheets, then swaps in what is being
// edited, rendered by the same code the site build uses
// (helpers/render-markdown.mjs, copied here as lib/render-markdown.js).
import { Marked } from 'marked';
import { esc, renderBody, contentMain, pageContent, guideBox, guideByline, keepAlAnonTogetherIn } from './lib/render-markdown.js';

const CMS = window.CMS, h = window.h, createClass = window.createClass;
const ROOT = new URL('../', location.href);           // the site's home, wherever the editor is served
const url = p => new URL(String(p).replace(/^\//, ''), ROOT).href;
const WORDS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

// Which published page shows each piece, and a page of the same kind for new ones.
const PAGE_PATHS = {
  'about-project': '/about-project/', support: '/support/', privacy: '/privacy/', terms: '/terms/',
  essentials: '/essentials/', 'twelve-steps': '/guides/twelve-steps/', traditions: '/traditions/', concepts: '/concepts/',
};
const FALLBACK = { articles: '/articles/letting-go/', guides: '/guides/detachment-with-love/', steps: '/steps/al-anon-step-1-honesty/' };
const PAGE_LAYOUT = { 'about-project': 'about', support: 'plain', privacy: 'plain', terms: 'plain' };

const pages = {};
function loadPage(path) {
  if (!pages[path]) {
    pages[path] = fetch(url(path), { cache: 'no-cache' })
      .then(r => (r.ok ? r.text() : null))
      .then(text => {
        if (!text || !/<main\b/.test(text)) return null;
        const doc = new DOMParser().parseFromString(text, 'text/html');
        fixUrls(doc, url(path));
        return doc;
      })
      .catch(() => null);
  }
  return pages[path];
}
async function pageFor(kind, name, data) {
  const own = kind === 'articles' || kind === 'guides' ? `/${kind}/${name}/`
    : kind === 'steps' ? (data.step_page || `/steps/${name}/`)
    : PAGE_PATHS[name];
  return (own && name && await loadPage(own)) || (FALLBACK[kind] && await loadPage(FALLBACK[kind])) || null;
}

// Links and pictures point at the site, wherever the editor runs. "/x" means the
// site's home; other relative addresses are relative to the page they are on.
const fixUrls = (root, base) => {
  root.querySelectorAll('[src], [href]').forEach(el => {
    for (const attr of ['src', 'href']) {
      const v = el.getAttribute(attr);
      if (!v || /^(?:[a-z]+:|#|\/\/)/i.test(v)) continue;
      el.setAttribute(attr, v.startsWith('/') ? url(v) : new URL(v, base).href);
    }
  });
};
const setText = (el, text) => { if (el) el.textContent = text; };
// Sets, adds or removes the grey line under the title.
function setSub(doc, text, html) {
  const band = doc.querySelector('main .dp-band .dp-wrap');
  if (!band) return;
  let sub = band.querySelector('.dp-sub');
  if (!text) { if (sub) sub.remove(); return; }
  if (!sub) { sub = doc.createElement('p'); sub.className = 'dp-sub'; band.appendChild(sub); }
  if (html) sub.innerHTML = text; else sub.textContent = text;
}
// Replaces whatever comes before the first section in the page's text column.
function setIntro(col, html) {
  if (!col) return;
  const first = col.querySelector(':scope > section');
  while (col.firstChild && col.firstChild !== first) col.removeChild(col.firstChild);
  const box = document.createElement('div');
  box.innerHTML = html;
  [...box.childNodes].forEach(n => col.insertBefore(n, first));
}

function fill(doc, kind, name, data, getAsset) {
  const main = doc.querySelector('main');
  const md = new Marked({ gfm: true });
  if (kind === 'articles' || kind === 'guides') {
    const hero = data.hero_image ? String(getAsset(data.hero_image) || data.hero_image) : '';
    const item = {
      ...data, slug: name, path: `/${kind}/${name}/`,
      content_type: kind === 'guides' ? 'guide' : 'article',
      hero_url: hero, hero_alt: data.hero_alt || '', author: data.author || '',
      readings: (data.readings || []).filter(r => r && r.path && r.title),
      body: data.body || '',
    };
    let html = contentMain(item).replaceAll('prose-lora', 'prose-reading');
    if (kind === 'articles') html = html.replace('class="tg-thesis"', 'class="tg-thesis type-thesis-quote"');
    main.innerHTML = html;
  } else if (kind === 'steps') {
    setSub(doc, String(data.title || '').replace(/^Step [^:]+:\s*/, ''));
    const essay = main.querySelector('.dp-essay');
    if (essay) essay.innerHTML = `<div>\n${renderBody(data.body || '').replace(/<ul>/g, '<ul class="step-essay-list">')}\n</div>`;
  } else if (PAGE_LAYOUT[name]) {
    const buttons = doc.querySelector('.dp-get');
    const box = document.createElement('div');
    box.innerHTML = pageContent({ ...data, body: data.body || '' }, PAGE_LAYOUT[name], buttons ? buttons.outerHTML : '');
    const title = box.querySelector('h1.page-title'); if (title) title.remove();
    const lead = box.querySelector('p.page-description'); if (lead) lead.remove();
    setText(main.querySelector('#page-title'), data.title || '');
    setSub(doc, esc(data.subtitle || ''), true);
    const col = main.querySelector('.dp-col.dp-prose');
    if (col) col.innerHTML = box.innerHTML;
  } else if (name === 'twelve-steps') {
    setText(main.querySelector('.dp-band h1'), data.title || '');
    setSub(doc, data.subtitle || '');
    const byline = guideByline(data);
    let by = main.querySelector('.dp-band .dp-by');
    if (by && !byline) by.remove();
    else if (byline) {
      if (!by) { by = doc.createElement('p'); by.className = 'dp-by'; main.querySelector('.dp-band .dp-wrap').append(by); }
      by.innerHTML = byline;
    }
    const oldBox = main.querySelector('.dp-takeaways');
    if (oldBox) oldBox.remove();
    const wrap = main.querySelector('.dp-page .dp-wrap');
    if (wrap) wrap.insertAdjacentHTML('afterbegin', guideBox(data));
    const col = main.querySelector('.dp-col.dp-prose');
    setIntro(col, md.parse(String(data.body || '').trim()));
    const sections = col ? col.querySelectorAll(':scope > section.dp-ts') : [];
    (data.steps || []).forEach((step, i) => {
      const s = sections[i]; if (!s || !step) return;
      setText(s.querySelector('h2'), `Step ${WORDS[i]}: ${step.title || ''}`);
      setText(s.querySelector('.dp-ts-principle'), `Core principle: ${step.principle || ''}`);
      const ul = s.querySelector('ul');
      if (ul) ul.innerHTML = (step.points || []).map(p => { const c = String(p).indexOf(':'); return `<li><strong>${esc(String(p).slice(0, c + 1))}</strong> ${esc(String(p).slice(c + 1).trim())}</li>`; }).join('');
    });
    main.querySelectorAll('.dp-ts-contents li a').forEach((a, i) => { const s = (data.steps || [])[i]; if (s) a.textContent = `Step ${WORDS[i]}: ${s.title || ''}`; });
  } else if (name === 'essentials') {
    setText(main.querySelector('#page-title'), data.title || '');
    setSub(doc, data.subtitle || '');
    const blocks = item => String(item.text || '').trim().split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
    const textOf = item => item.layout === 'lines'
      ? blocks(item).map(b => `<p class="dp-verse">${b.split('\n').map(l => esc(l.trim())).join('<br>')}</p>`).join('')
      : blocks(item).map(b => `<p>${esc(b.replace(/\s*\n\s*/g, ' '))}</p>`).join('');
    const section = item => `<section class="dp-ess" id="${esc(item.id)}"><h2>${esc(item.title)}</h2>${textOf(item)}${item.source ? `<p class="dp-ess-note">${esc(item.source)}</p>` : ''}</section>`;
    const col = main.querySelector('.dp-col.dp-prose');
    if (col) col.innerHTML = `<h2 class="dp-ess-group">Readings</h2>${(data.readings || []).map(section).join('')}<h2 class="dp-ess-group" id="prayers">Prayers</h2>${(data.prayers || []).map(section).join('')}`;
  } else if (name === 'traditions' || name === 'concepts') {
    setText(main.querySelector('#page-title'), data.title || '');
    const col = main.querySelector('.dp-col.dp-prose');
    setIntro(col, md.parse(String(data.body || '').trim()));
    const sections = col ? col.querySelectorAll(':scope > section.dp-ts') : [];
    sections.forEach((s, i) => {
      const text = (data.wording || [])[i];
      let p = s.querySelector('.dp-ts-text');
      if (!text) { if (p) p.remove(); return; }
      if (!p) { p = doc.createElement('p'); p.className = 'dp-ts-text'; s.querySelector('h2').after(p); }
      p.textContent = text;
    });
  }
  main.innerHTML = keepAlAnonTogetherIn(main.innerHTML);
}

const SitePreview = createClass({
  getInitialState() { return { page: null, failed: false }; },
  componentDidMount() { this.load(); },
  componentDidUpdate() { this.load(); },
  kindAndName() {
    const kind = this.props.collection.get('name');
    const name = kind === 'pages' ? (this.props.entry.get('slug') || '') : (this.props.entry.get('slug') || '');
    return [kind, name];
  },
  load() {
    const [kind, name] = this.kindAndName();
    const key = kind + '/' + name;
    if (this.key === key) return;
    this.key = key;
    pageFor(kind, name, this.props.entry.get('data').toJS()).then(page => {
      if (this.key === key) this.setState({ page, failed: !page });
    });
  },
  render() {
    const { page, failed } = this.state;
    const frame = this.props.document;
    const [kind, name] = this.kindAndName();
    const data = this.props.entry.get('data').toJS();
    if (!page) return h('p', { style: { font: '15px system-ui', padding: '24px', color: '#666' } }, failed ? 'The page preview could not load the website’s design.' : 'Loading the page design…');

    // The page's own style sheets and body class, so the preview is styled exactly like the site.
    if (frame) {
      const wanted = [...page.querySelectorAll('link[rel="stylesheet"]')].map(l => l.href);
      frame.head.querySelectorAll('link[data-site-style]').forEach(l => { if (!wanted.includes(l.href)) l.remove(); });
      wanted.forEach(href => {
        if (![...frame.head.querySelectorAll('link[data-site-style]')].some(l => l.href === href)) {
          const link = frame.createElement('link'); link.rel = 'stylesheet'; link.href = href; link.setAttribute('data-site-style', '');
          frame.head.appendChild(link);
        }
      });
      frame.body.className = kind === 'articles' || kind === 'guides'
        ? page.body.className.replace(/\bpage-(?!topic-detail\b)[\w-]+/, 'page-' + name) : page.body.className;
      frame.documentElement.style.background = '#fff';
    }

    const doc = page.cloneNode(true);
    doc.querySelectorAll('script, .skip-link, noscript').forEach(el => el.remove());
    fill(doc, kind, name, data, this.props.getAsset);
    fixUrls(doc.body, location.href);
    return h('div', { className: 'dp-site-preview', dangerouslySetInnerHTML: { __html: doc.body.innerHTML } });
  },
});

// Articles and guides have their own preview (editor/live-preview.js).
CMS.registerPreviewTemplate('steps', SitePreview);
['pages', ...Object.keys(PAGE_PATHS)].forEach(name => CMS.registerPreviewTemplate(name, SitePreview));
