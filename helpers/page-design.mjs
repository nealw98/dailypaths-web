// Sets a Story Room article or guide in the new page design (css/paths.css):
// a teal title band, the photo inside the reading column, and a sidebar.
// The approved article markup itself is left untouched.
//
// Self-contained on purpose: scripts/package-cms-preview.mjs embeds this
// function as text in the preview server, like the other page helpers.
export function designCmsPage(html, pathname) {
  if (!html || /class="dp-band[" ]/.test(html)) return html;
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (!mainMatch) return html;
  const path = pathname || (html.match(/<link\b[^>]*rel="canonical"[^>]*href="https?:\/\/[^/]+([^"?]+)/i) || [])[1] || '';
  const isGuide = path.startsWith('/guides/');
  if (!isGuide && !path.startsWith('/articles/')) return html;
  let main = mainMatch[1];
  const articleMatch = main.match(/<article\b[^>]*class=["'][^"']*\brd-article\b[^"']*["'][^>]*>[\s\S]*?<\/article>/i);
  const heroMatch = main.match(/<header\b[^>]*class="[^"]*\b(?:photo|boundary)-hero\b[^"]*"[^>]*>[\s\S]*?<\/header>/i);
  if (!articleMatch || !heroMatch) return html;
  const hero = heroMatch[0];
  const img = (hero.match(/<img\b[^>]*>/i) || [''])[0].replace(/\s*class="[^"]*"/, '');
  const title = (hero.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '';
  const sub = (hero.match(/<p\b[^>]*class="[^"]*(?:photo|boundary)-hero-sub[^"]*"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '';
  let article = articleMatch[0];

  // A guide's "In this guide" contents move to the sidebar.
  let contents = '';
  article = article.replace(/<nav\b[^>]*class="[^"]*\bboundary-contents\b[^"]*"[^>]*>[\s\S]*?<\/nav>/i, nav => { contents = nav; return ''; });
  // Rebuild the contents from the guide's own section headings (H2s), so it lists
  // every section in order and never mixes in sub-steps.
  // Guides whose Story Room copy has no contents list get one built the same way.
  if (contents || /^\/guides\//.test(pathname || '')) {
    const sections = [...article.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi)]
      .map(m => [m[1], m[2].replace(/<[^>]+>/g, '').trim()]).filter(([, t]) => t);
    if (sections.length >= (contents ? 2 : 4)) {
      const heading = (contents.match(/<h2\b[^>]*>[\s\S]*?<\/h2>/i) || ['<h2>In this guide</h2>'])[0];
      const open = (contents.match(/<nav\b[^>]*>/i) || ['<nav class="boundary-contents" aria-label="In this guide">'])[0];
      contents = `${open}${heading}<ul>${sections.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join('')}</ul></nav>`;
    }
  }

  // Everything after the article: reading cards become sidebar links and a
  // "More readings" row; the old full app band is dropped (the layout adds the slim one).
  const tail = main.slice(main.indexOf(articleMatch[0]) + articleMatch[0].length);
  const readings = [];
  const cardRe = /<a\b[^>]*href="([^"]+)"[^>]*class="reading-card[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let card;
  while ((card = cardRe.exec(tail))) {
    const inner = card[2];
    const name = (inner.match(/class="(?:featured-card-title|reading-card-title)">([^<]*)</) || [])[1];
    const meta = (inner.match(/class="(?:featured-card-meta|reading-card-date)">([^<]*)</) || [])[1] || '';
    if (name) readings.push({ href: card[1], title: name.trim(), date: meta.replace(/^.*·\s*/, '').trim() });
  }
  const themeName = (tail.match(/<h2 class="section-title">Daily Reflections on ([^<]+)<\/h2>/) || [])[1];
  let rest = tail
    .replace(/<section\b[^>]*class="sd-app"[\s\S]*?<\/section>/gi, '')
    .replace(/<section\b[^>]*class="wrap section--lg"[^>]*>[\s\S]*?<\/section>/gi, '');

  const guides = [
    ['/guides/finding-help/', 'Finding Help', 'Could Al-Anon be for you?'],
    ['/guides/surrender/', 'Surrender', 'Letting go of control over someone else’s drinking'],
    ['/guides/detachment-with-love/', 'Detachment with Love', 'Caring without taking over'],
    ['/guides/boundaries/', 'Setting Boundaries', 'Decide, explain, follow through'],
  ].filter(g => g[0] !== path).slice(isGuide ? 0 : 1, isGuide ? 3 : 3);
  const sideReadings = readings.slice(0, 5);
  const moreReadings = readings.slice(5, 11);
  const box = (heading, items) => `<div class="dp-box"><h2>${heading}</h2><ul>${items.map(i => `<li><a href="${i[0]}">${i[1]}</a><span>${i[2]}</span></li>`).join('')}</ul></div>`;
  const side = [
    contents ? `<div class="dp-box dp-contents">${contents}</div>` : '',
    box(isGuide ? 'Other guides' : 'Guides for this', guides),
    sideReadings.length ? box(themeName ? `Readings on ${themeName.toLowerCase()}` : 'Related readings', sideReadings.map(r => [r.href, r.title, r.date])) : '',
  ].filter(Boolean).join('\n        ');

  const section = isGuide ? ['Guides', '/guides/'] : ['Articles', '/articles/'];
  const newMain = `
  <section class="dp-band dp-band--light" aria-labelledby="page-title"><div class="dp-wrap">
    <p class="dp-crumbs"><a href="/">Daily Paths</a> &nbsp;/&nbsp; <a href="${section[1]}">${section[0]}</a></p>
    <h1 id="page-title" data-cms-title>${title.trim()}</h1>
    ${sub ? `<p class="dp-sub">${sub.trim()}</p>` : ''}
  </div></section>
  <section class="dp-page dp-cms"><div class="dp-wrap">
    <div class="dp-col">
      ${img && !isGuide ? `<figure class="dp-hero-img">${img}</figure>` : ''/* Dec 17: photos back on articles only (Neal); guides stay without */}
      ${article}
    </div>
    <aside class="dp-side" aria-label="Go deeper">
        ${side}
    </aside>
  </div></section>
  ${moreReadings.length ? `<section class="dp-related" aria-labelledby="more-readings"><div class="dp-wrap"><h2 id="more-readings">${themeName ? `More daily reflections on ${themeName.toLowerCase()}` : 'More daily reflections'}</h2><div class="dp-cards">${moreReadings.map(r => `<a href="${r.href}"><span class="dp-d">${r.date}</span><span class="dp-t">${r.title}</span></a>`).join('')}</div></div></section>` : ''}
  ${rest.trim()}
`;
  return html.replace(mainMatch[0], () => mainMatch[0].replace(mainMatch[1], () => newMain));
}

// A Step essay published from the Story Room arrives in the old Step page
// markup. Its approved text is set into the current guide-chapter page that the
// build generated for that Step (base), so it gets the same layout as the rest.
export function keepStepChapter(base, html) {
  if (!base || !/<div class="dp-essay">/.test(base)) return html;
  const article = html.match(/<article\b[^>]*class=["'][^"']*\brd-article\b[^"']*["'][^>]*>([\s\S]*?)<\/article>/i);
  if (!article) return html;
  const essay = article[1]
    .replace(/<a\b[^>]*class="step-return-link"[^>]*>[\s\S]*?<\/a>/gi, '')
    .replace(/<blockquote\b[^>]*class="tg-thesis"[^>]*>[\s\S]*?<\/blockquote>/i, '')
    .replace(/<div class="step-body-section">/g, '<div>')
    .trim();
  const start = base.indexOf('<div class="dp-essay">');
  const pagerAt = base.indexOf('<p class="dp-about">', start);
  const close = base.lastIndexOf('</div>', pagerAt);
  if (start < 0 || pagerAt < 0 || close < start) return html;
  const shell = base.slice(0, start) + `<div class="dp-essay">\n${essay}\n      ` + base.slice(close);
  const title = html.match(/<title>[\s\S]*?<\/title>/i)?.[0];
  return title ? shell.replace(/<title>[\s\S]*?<\/title>/i, () => title) : shell;
}
