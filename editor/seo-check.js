// The "SEO check" box in the article editor.
// It runs entirely in the browser: it reads what is typed into the form and
// lists what Google and people sharing the page will see. Nothing is sent
// anywhere and nothing is saved by this box.
(function () {
  var SUFFIX = ' | Daily Paths';
  function suffix(collection) { return collection === 'pages' ? ' | Al-Anon Daily Paths' : SUFFIX; }
  var SITE = 'dailypaths.org';

  function plain(md) {
    return String(md || '')
      .replace(/^::: illustration\n(?:[a-z]+:.*\n)*/gm, '')
      .replace(/^:::.*$/gm, '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/[*_`>#]/g, '')
      .replace(/[ \t]+/g, ' ');
  }
  function words(text) { return (String(text).match(/[A-Za-z0-9\u00C0-\u024F'’-]+/g) || []).length; }
  function norm(s) { return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function has(hay, phrase) { return phrase && (' ' + norm(hay) + ' ').indexOf(' ' + norm(phrase) + ' ') >= 0; }
  function slugify(s) { return norm(s).replace(/ /g, '-'); }

  function analyze(d, collection, slug) {
    var out = [];
    function add(level, text) { out.push({ level: level, text: text }); }
    var kind = collection === 'guides' || collection === 'steps' ? collection : collection === 'pages' ? '' : 'articles';
    var title = String(d.title || '').trim();
    var googleTitle = (String(d.seo_title || '').trim() || title) + suffix(collection);
    var desc = String(d.description || '').trim() || String(d.summary || '').trim();
    // Pages built from lists (Essentials, the Twelve Steps guide) count the words in their lists too.
    var listed = [];
    (function walk(v) { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if (k !== 'id' && k !== 'layout') walk(v[k]); }); else if (typeof v === 'string') listed.push(v); })(['readings', 'prayers', 'steps', 'wording'].map(function (k) { return d[k]; }));
    var body = String(d.body || '') + (listed.length ? '\n\n' + listed.join('\n\n') : '');
    var text = plain(body);
    var count = words(text);
    var phrase = String(d.focus_keyphrase || '').trim();
    var address = slug || slugify(title);

    // Title
    if (!title) add('bad', 'The article has no title.');
    else if (googleTitle.length > 65) add('warn', 'Google title is ' + googleTitle.length + ' characters with "' + suffix(collection).trim() + '". Google usually cuts off after about 60. Fill in a shorter Google title.');
    else if (googleTitle.length < 30) add('warn', 'Google title is only ' + googleTitle.length + ' characters. A few more words that say what the page is about will help.');
    else add('good', 'Google title length is good (' + googleTitle.length + ' characters).');

    // Description
    if (!desc) add('bad', 'There is no summary or Google description. Google will make one up from the page.');
    else if (desc.length > 160) add('warn', 'Google description is ' + desc.length + ' characters. Google usually cuts it off after about 155.');
    else if (desc.length < 70) add('warn', 'Google description is only ' + desc.length + ' characters. Aim for 70 to 160.');
    else add('good', 'Google description length is good (' + desc.length + ' characters).');

    // Main search phrase
    if (!phrase) {
      add('warn', 'No main search phrase. Add the words someone might type into Google, and the check will look for them in the right places.');
    } else {
      var firstPara = (text.split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean)[0]) || '';
      var heads = (body.match(/^#{2,3} .*$/gm) || []).join('\n');
      var times = (' ' + norm(text) + ' ').split(' ' + norm(phrase) + ' ').length - 1;
      add(has(googleTitle, phrase) ? 'good' : 'warn', has(googleTitle, phrase) ? 'The search phrase is in the Google title.' : 'The search phrase is not in the Google title.');
      add(has(desc, phrase) ? 'good' : 'warn', has(desc, phrase) ? 'The search phrase is in the description.' : 'The search phrase is not in the description.');
      add(has(firstPara, phrase) ? 'good' : 'warn', has(firstPara, phrase) ? 'The search phrase appears in the first paragraph.' : 'The search phrase does not appear in the first paragraph.');
      if (heads) add(has(heads, phrase) ? 'good' : 'warn', has(heads, phrase) ? 'The search phrase is in a subheading.' : 'The search phrase is not in any subheading.');
      add(times > 0 ? 'good' : 'bad', times > 0 ? 'The search phrase appears ' + times + ' time' + (times === 1 ? '' : 's') + ' in the text.' : 'The search phrase never appears in the text.');
      if (count && times / count > 0.03) add('warn', 'The search phrase is used a lot (' + times + ' times). Repeating it too often can read as spam.');
    }

    // Address
    if (address.length > 60) add('warn', 'The page address (/' + (kind ? kind + '/' : '') + address + '/) is long. Shorter addresses are easier to share.');

    // Length
    if (count < 300) add('bad', 'The text is ' + count + ' words. Pages under 300 words rarely do well in Google.');
    else if (count < 600) add('warn', 'The text is ' + count + ' words. That is fine, though 600 or more usually does better.');
    else add('good', 'The text is ' + count + ' words.');

    // Headings
    var h1 = (body.match(/^# .*$/gm) || []).length;
    var h2 = (body.match(/^## .*$/gm) || []).length;
    var h3 = (body.match(/^### .*$/gm) || []).length;
    if (h1) add('warn', 'The text has a top-level heading (#). The title is already the top heading; use Heading 2 instead.');
    if (count >= 500 && !h2) add('warn', 'No subheadings. Breaking a long piece into sections with Heading 2 helps readers and Google.');
    else if (h2) add('good', h2 + ' subheading' + (h2 === 1 ? '' : 's') + '.');
    if (h3 && !h2) add('warn', 'There are Heading 3s but no Heading 2. Use Heading 2 for main sections.');

    // Paragraphs
    var longParas = text.split(/\n\s*\n/).filter(function (p) { return words(p) > 150; }).length;
    if (longParas) add('warn', longParas + ' paragraph' + (longParas === 1 ? ' is' : 's are') + ' over 150 words. Shorter paragraphs are easier to read on a phone.');

    // Links
    var links = [];
    body.replace(/(?:^|[^!])\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g, function (m, label, href) { links.push({ label: label, href: href }); return m; });
    var internal = links.filter(function (l) { return l.href.charAt(0) === '/' || l.href.indexOf(SITE) >= 0; }).length;
    var readings = (d.readings || []).length;
    if (internal) add('good', internal + ' link' + (internal === 1 ? '' : 's') + ' to other Daily Paths pages in the text.');
    else add('warn', 'No links to other Daily Paths pages in the text. A link or two to a related reading or guide helps people (and Google) find more.');
    if (readings) add('good', readings + ' related daily reading' + (readings === 1 ? '' : 's') + ' listed.');
    else add('warn', 'No related daily readings listed.');
    var vague = links.filter(function (l) { return /^(click here|here|this|link|read more|more)$/i.test(l.label.trim()); }).length;
    if (vague) add('warn', vague + ' link' + (vague === 1 ? ' says' : 's say') + ' only "here" or "click here". Use words that say where the link goes.');

    // Pictures
    var shareImg = d.share_image || d.hero_image;
    if (shareImg) add('good', 'There is a picture for when the page is shared.');
    else add('warn', 'No picture. Shared links will show the plain Daily Paths image.');
    if (d.hero_image && !String(d.hero_alt || '').trim()) add('bad', 'The main picture has no description (for people who can\'t see it, and for Google).');
    var noAlt = (body.match(/!\[\s*\]\(/g) || []).length + (body.match(/^alt:\s*$/gm) || []).length;
    if (noAlt) add('bad', noAlt + ' picture' + (noAlt === 1 ? ' in the text has' : 's in the text have') + ' no description.');

    return out;
  }

  var ICON = { good: '✓', warn: '!', bad: '✕' };
  var COLOR = { good: '#2e7d32', warn: '#9a6700', bad: '#c62828' };

  function snippet(d, collection, slug) {
    var title = (String(d.seo_title || '').trim() || String(d.title || '').trim() || 'Your title') + suffix(collection);
    var desc = String(d.description || '').trim() || String(d.summary || '').trim() || 'Add a summary so Google has something to show here.';
    var cut = function (s, n) { return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + ' …' : s; };
    var kind = collection === 'guides' || collection === 'steps' ? collection : collection === 'pages' ? '' : 'articles';
    return h('div', { style: { border: '1px solid #dfe1e5', borderRadius: '8px', padding: '12px 14px', background: '#fff', fontFamily: 'Arial, sans-serif', maxWidth: '600px' } },
      h('div', { style: { fontSize: '12px', color: '#4d5156' } }, [SITE, kind, slug || slugify(d.title || '') || '…'].filter(Boolean).join(' › ')),
      h('div', { style: { fontSize: '19px', color: '#1a0dab', lineHeight: '1.3', margin: '4px 0' } }, cut(title, 62)),
      h('div', { style: { fontSize: '14px', color: '#4d5156', lineHeight: '1.5' } }, cut(desc, 158)));
  }

  var Control = createClass({
    getInitialState: function () { return { data: {}, report: null }; },
    read: function () {
      var entry = this.props.getEntry ? this.props.getEntry() : this.props.entry;
      if (!entry) return;
      var data = entry.get('data');
      data = data && data.toJS ? data.toJS() : {};
      var key = JSON.stringify(data);
      if (key !== this.lastKey) { this.lastKey = key; this.setState({ data: data }); }
    },
    componentDidMount: function () { var self = this; this.read(); this.timer = setInterval(function () { self.read(); }, 1000); },
    componentWillUnmount: function () { clearInterval(this.timer); },
    info: function () {
      var entry = this.props.getEntry ? this.props.getEntry() : this.props.entry;
      return { collection: this.props.collection ? this.props.collection.get('name') : '', slug: entry && entry.get('slug') };
    },
    run: function (e) {
      if (e) e.preventDefault();
      this.read();
      var i = this.info();
      this.setState({ report: analyze(this.state.data, i.collection, i.slug) });
    },
    render: function () {
      var d = this.state.data, i = this.info();
      var all = analyze(d, i.collection, i.slug);
      var quick = all.filter(function (r) { return /^Google (title|description)|picture for when|^No picture|no summary/.test(r.text); });
      var row = function (r, n) {
        return h('li', { key: n, style: { display: 'flex', gap: '8px', margin: '6px 0', listStyle: 'none' } },
          h('span', { style: { color: COLOR[r.level], fontWeight: 700, width: '1em', flex: 'none' } }, ICON[r.level]),
          h('span', {}, r.text));
      };
      var report = this.state.report;
      var counts = report ? report.reduce(function (c, r) { c[r.level]++; return c; }, { good: 0, warn: 0, bad: 0 }) : null;
      return h('div', { className: this.props.classNameWrapper, style: { padding: '16px', lineHeight: '1.45' } },
        h('div', { style: { fontWeight: 600, marginBottom: '8px' } }, 'How it looks in Google'),
        snippet(d, i.collection, i.slug),
        h('ul', { style: { padding: 0, margin: '12px 0' } }, quick.map(row)),
        h('button', { type: 'button', onClick: this.run, style: { background: '#3a6b5c', color: '#fff', border: 0, borderRadius: '6px', padding: '10px 16px', fontSize: '15px', cursor: 'pointer' } }, report ? 'Check again' : 'Run full SEO check'),
        report ? h('div', { style: { marginTop: '14px' } },
          h('div', { style: { fontWeight: 600 } }, counts.bad ? counts.bad + ' to fix, ' + counts.warn + ' to consider, ' + counts.good + ' good' : counts.warn ? 'Nothing to fix. ' + counts.warn + ' to consider, ' + counts.good + ' good.' : 'All good. Ready to publish.'),
          h('ul', { style: { padding: 0, margin: '8px 0 0' } },
            report.filter(function (r) { return r.level === 'bad'; })
              .concat(report.filter(function (r) { return r.level === 'warn'; }))
              .concat(report.filter(function (r) { return r.level === 'good'; })).map(row)),
          h('p', { style: { fontSize: '13px', color: '#666', marginTop: '10px' } }, 'These are guides, not rules. A heartfelt story can be right even if a few items show "!".')) : null);
    },
  });

  var Nothing = function () { return null; };
  CMS.registerWidget('seo', Control, Nothing);
  // For checks outside the editor.
  window.dailyPathsSeoCheck = analyze;
})();
