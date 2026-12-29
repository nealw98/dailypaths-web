// The editor's preview for articles and guides, drawn the way the live site
// draws them.
//
// It takes the published page itself (its menu, footer, fonts and style
// sheets), and swaps in what is in the editor: title, subtitle, picture,
// byline, text and sidebar. The text is turned into a page with the same
// Markdown reader (marked) and the same rules as the site build
// (helpers/content-files.mjs, renderBody and renderContentPage): keep the two
// in step when one changes. The page is shown at a real screen width and
// shrunk to fit the pane, so line lengths and sizes match the site.
(function () {
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var plain = function (s) { return String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"'); };
  var headingId = function (text) {
    return plain(text).toLowerCase().replace(/&[a-z]+;/g, ' ').replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '-');
  };

  // Same as renderBody() in helpers/content-files.mjs.
  function renderBody(markdown) {
    var md = new marked.Marked({ gfm: true });
    var used = {};
    var uniqueId = function (text) {
      var base = headingId(text) || 'section';
      var n = used[base] || 0;
      used[base] = n + 1;
      return n ? base + '-' + n : base;
    };
    var figures = 0;
    md.use({
      renderer: {
        heading: function (t) {
          var inner = this.parser.parseInline(t.tokens);
          return '<h' + t.depth + ' id="' + uniqueId(inner) + '">' + inner + '</h' + t.depth + '>\n';
        },
        blockquote: function (t) {
          return '<blockquote class="tg-thesis">' + this.parser.parse(t.tokens) + '</blockquote>\n';
        },
      },
    });
    var blocks = [];
    var keep = function (html) { blocks.push(html); return '\n\n<!--block:' + (blocks.length - 1) + '-->\n\n'; };
    var text = String(markdown || '').replace(/\r\n/g, '\n').replace(/^:::[ \t]*([a-z-]+)[ \t]*(.*)\n([\s\S]*?)\n:::[ \t]*$/gm, function (_, kind, arg, inner) {
      if (kind === 'illustration') {
        var fields = {};
        var lines = inner.split('\n');
        while (lines.length && /^[a-z]+:\s/.test(lines[0])) {
          var m = lines.shift().match(/^([a-z]+):\s*(.*)$/);
          fields[m[1]] = m[2].trim();
        }
        var description = lines.join('\n').split(/\n\s*\n/).map(function (t) { return t.trim(); }).filter(Boolean).join('\n');
        var n = ++figures;
        return keep('<figure class="story-insert"><button type="button" data-story-insert="" aria-label="Enlarge ' + esc(fields.name || fields.alt) + '"><img src="' + esc(fields.image) + '" alt="' + esc(fields.alt) + '" loading="lazy"' + (description ? ' aria-describedby="story-insert-transcript-' + n + '"' : '') + '></button>' + (description ? '<div class="story-insert-transcript" id="story-insert-transcript-' + n + '">\n' + esc(description) + '</div>' : '') + '</figure>');
      }
      var html = md.parse(inner);
      if (kind === 'more') return keep('<details class="surrender-more"><summary>' + esc(arg || 'More') + '</summary>' + html + '</details>');
      if (kind === 'safety') return keep('<aside class="dp-text-panel dp-text-panel--safety" aria-label="Safety information">' + html + '</aside>');
      if (kind === 'checklist') {
        var label = (html.match(/<h[2-4] id="([^"]+)"/) || [])[1];
        return keep('<aside class="boundary-insert boundary-insert--preparation"' + (label ? ' aria-labelledby="' + label + '"' : '') + '>' + html + '</aside>');
      }
      if (kind === 'app-buttons') return keep('');
      return keep('<aside class="dp-text-panel dp-text-panel--story" aria-label="Story insert">' + html + '</aside>');
    });
    return md.parse(text).replace(/<!--block:(\d+)-->/g, function (_, n) { return blocks[n]; }).trim();
  }

  var GUIDE_STYLE = {
    surrender: { article: 'boundaries-guide surrender-guide', body: 'prose-reading boundary-body surrender-body' },
  };
  var OTHER_GUIDES = [
    ['/guides/finding-help/', 'Finding Help', 'Could Al-Anon be for you?'],
    ['/guides/surrender/', 'Surrender', 'Letting go of control over someone else’s drinking'],
    ['/guides/detachment-with-love/', 'Detachment with Love', 'Caring without taking over'],
    ['/guides/boundaries/', 'Setting Boundaries', 'Decide, explain, follow through'],
  ];

  function longDate(value) {
    if (!value) return '';
    var d = value instanceof Date ? value : new Date(String(value).slice(0, 10) + 'T00:00:00Z');
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }

  // Same as the <main> part of renderContentPage() in helpers/content-files.mjs.
  function renderMain(item) {
    var isGuide = item.content_type === 'guide';
    var style = (isGuide && GUIDE_STYLE[item.slug]) || {};
    var body = renderBody(item.body);
    var takeaways = isGuide ? (item.takeaways || []).filter(Boolean) : [];
    var newLayout = takeaways.length > 0;
    var article = '<article class="rd-article tg-article' + (style.article ? ' ' + style.article : '') + '">' + (item.author && !newLayout ? '<p class="story-byline">By ' + esc(item.author) + '</p>' : '') + '<div class="' + (style.body || 'tg-section prose-reading') + '">\n' + body + '\n</div></article>';
    var sections = [];
    body.replace(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi, function (_, id, t) { if (plain(t).trim()) sections.push([id, t]); });
    var contents = isGuide && sections.length >= 4
      ? '<div class="dp-box dp-contents"><nav class="boundary-contents" aria-label="In this guide"><h2>In this guide</h2><ul>' + sections.map(function (s) { return '<li><a href="#' + s[0] + '">' + s[1] + '</a></li>'; }).join('') + '</ul></nav></div>' : '';
    var guides = OTHER_GUIDES.filter(function (g) { return g[0] !== item.path; }).slice(isGuide ? 0 : 1, 3);
    var box = function (heading, rows) { return '<div class="dp-box"><h2>' + heading + '</h2><ul>' + rows.map(function (r) { return '<li><a href="' + esc(r[0]) + '">' + esc(r[1]) + '</a><span>' + esc(r[2]) + '</span></li>'; }).join('') + '</ul></div>'; };
    var topic = item.readings_topic ? String(item.readings_topic).toLowerCase() : '';
    var readings = (item.readings || []).filter(function (r) { return r && r.path && r.title; });
    var side = readings.slice(0, 5), more = readings.slice(5, 11);
    var sidebar = [
      contents,
      box(isGuide ? 'Other guides' : 'Guides for this', guides),
      side.length ? box(topic ? 'Readings on ' + esc(topic) : 'Related readings', side.map(function (r) { return [r.path, r.title, r.date]; })) : '',
    ].filter(Boolean).join('\n        ');
    var byline = newLayout ? [item.author && 'By ' + esc(item.author), longDate(item.updated) && 'Updated ' + longDate(item.updated)].filter(Boolean).join(' &nbsp;·&nbsp; ') : '';
    var boxTitle = String(item.takeaways_heading || '').trim(); // optional: no title, no heading
    var crumb = isGuide ? ['Guides', '/guides/'] : ['Articles', '/articles/'];
    var main = '\n  <section class="dp-band dp-band--light" aria-labelledby="page-title"><div class="dp-wrap">\n' +
      '    <p class="dp-crumbs"><a href="/">Daily Paths</a> &nbsp;/&nbsp; <a href="' + crumb[1] + '">' + crumb[0] + '</a></p>\n' +
      '    <h1 id="page-title">' + esc(item.title) + '</h1>\n' +
      (item.subtitle ? '    <p class="dp-sub">' + esc(item.subtitle) + '</p>\n' : '') +
      (byline ? '    <p class="dp-by">' + byline + '</p>\n' : '') +
      '  </div></section>\n' +
      (newLayout ? '  <section class="dp-page dp-cms dp-guide"><div class="dp-wrap">\n' +
      '    <section class="dp-text-panel dp-takeaways" ' + (boxTitle ? 'aria-labelledby="main-takeaways"><h2 id="main-takeaways">' + esc(boxTitle) + '</h2>' : 'aria-label="Main points">') + '<ul>' + takeaways.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></section>\n' +
      '    <aside class="dp-side" aria-label="Contents">\n        ' + contents + '\n    </aside>\n    <div class="dp-col">\n      ' + article + '\n' +
      '      <p class="dp-guide-about">Written by people with lived experience of someone else’s drinking who practice the Twelve Step program of recovery.</p>\n' +
      '      <div class="dp-guide-next">' + box('Other guides', guides) + (side.length ? box(topic ? 'Readings on ' + esc(topic) : 'Related readings', side.map(function (r) { return [r.path, r.title, r.date]; })) : '') + '</div>\n    </div>\n  </div></section>\n'
      : '  <section class="dp-page dp-cms"><div class="dp-wrap">\n    <div class="dp-col">\n' +
      (item.hero_url && !isGuide ? '      <figure class="dp-hero-img"><img data-cms-hero="" src="' + esc(item.hero_url) + '" alt="' + esc(item.hero_alt) + '"></figure>\n' : '') +
      '      ' + article + '\n    </div>\n    <aside class="dp-side" aria-label="Go deeper">\n        ' + sidebar + '\n    </aside>\n  </div></section>\n') +
      (more.length ? '  <section class="dp-related" aria-labelledby="more-readings"><div class="dp-wrap"><h2 id="more-readings">' + (topic ? 'More daily reflections on ' + esc(topic) : 'More daily reflections') + '</h2><div class="dp-cards">' + more.map(function (r) { return '<a href="' + esc(r.path) + '"><span class="dp-d">' + esc(r.date) + '</span><span class="dp-t">' + esc(r.title) + '</span></a>'; }).join('') + '</div></div></section>\n' : '');
    // On the live site an article's first pull quote gets the larger style.
    if (!isGuide) main = main.replace('class="tg-thesis"', 'class="tg-thesis type-thesis-quote"');
    return keepAlAnonTogether(main);
  }

  // Same as keepAlAnonTogether() in helpers/editorial-policy.mjs.
  function keepAlAnonTogether(html) {
    var parts = html.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<textarea\b[\s\S]*?<\/textarea>|<[^>]+>)/i);
    for (var i = 0; i < parts.length; i++) {
      if (i % 2 === 0 && parts[i].indexOf('Al-Anon') >= 0 && parts[i - 1] !== '<span class="dp-nw">') parts[i] = parts[i].replace(/Al-Anon/g, '<span class="dp-nw">Al-Anon</span>');
    }
    return parts.join('');
  }

  // The published page this piece lives on, or, for a new piece, another one
  // of the same kind, to borrow its menu, footer and style sheets.
  var shells = {};
  function loadShell(path, fallback) {
    var key = path + '|' + fallback;
    if (!shells[key]) {
      var get = function (url) { return fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }); };
      shells[key] = get(path).catch(function () { return get(fallback); }).then(function (html) {
        return html
          .replace(/<script\b[\s\S]*?<\/script>/gi, '') // no analytics, no "Edit this page" button
          .replace(/<head>/i, '<head><base href="' + location.origin + '/" target="_blank">');
      });
    }
    return shells[key];
  }

  var WIDTHS = { desktop: 1280, phone: 390 };

  window.DPLivePreview = function (h, createClass) {
    return createClass({
      getInitialState: function () { return { view: 'desktop', width: 0 }; },
      componentDidMount: function () {
        var self = this, win = this.wrap.ownerDocument.defaultView;
        this.onResize = function () { self.setState({ width: self.wrap.clientWidth }); };
        win.addEventListener('resize', this.onResize);
        this.onResize();
        this.draw();
      },
      componentWillUnmount: function () { this.wrap.ownerDocument.defaultView.removeEventListener('resize', this.onResize); },
      componentDidUpdate: function () {
        var self = this;
        clearTimeout(this.timer);
        this.timer = setTimeout(function () { self.draw(); }, 250);
      },
      item: function () {
        var entry = this.props.entry, get = function (k) { var v = entry.getIn(['data', k]); return v && v.toJS ? v.toJS() : v; };
        var kind = this.props.collection.get('name');
        var slug = entry.get('slug') || '';
        var picture = get('hero_image') ? this.props.getAsset(get('hero_image')) : null;
        return {
          content_type: kind === 'guides' ? 'guide' : 'article',
          slug: slug,
          path: '/' + kind + '/' + slug + '/',
          title: get('title') || '',
          subtitle: get('subtitle') || '',
          author: get('author') || '',
          updated: get('updated') || '',
          takeaways: get('takeaways') || [],
          takeaways_heading: get('takeaways_heading'),
          hero_url: picture ? picture.toString() : '',
          hero_alt: get('hero_alt') || '',
          readings: get('readings') || [],
          readings_topic: get('readings_topic') || '',
          body: get('body') || '',
        };
      },
      draw: function () {
        var self = this, item = this.item(), frame = this.frame;
        if (!frame) return;
        var fallback = item.content_type === 'guide' ? '/guides/finding-help/' : '/articles/learning-to-trust/';
        loadShell(item.slug ? item.path : fallback, fallback).then(function (shell) {
          var main = renderMain(item);
          var html = shell.replace(/(<main\b[^>]*>)[\s\S]*<\/main>/i, function (_, open) { return open + main + '</main>'; });
          var doc = frame.contentDocument;
          var y = doc && doc.defaultView ? doc.defaultView.scrollY : 0;
          frame.onload = function () {
            var d = frame.contentDocument;
            d.defaultView.scrollTo(0, y);
            frame.style.height = Math.max(d.documentElement.scrollHeight, 800) + 'px';
            self.fit();
            // Pictures arrive after the page; measure again once they have.
            Array.prototype.forEach.call(d.images, function (img) { img.addEventListener('load', function () { frame.style.height = d.documentElement.scrollHeight + 'px'; self.fit(); }); });
          };
          frame.srcdoc = html;
        }).catch(function (e) { if (self.wrap) self.wrap.textContent = 'The preview could not load the site page (' + e.message + ').'; });
      },
      fit: function () {
        if (!this.frame || !this.box) return;
        var w = WIDTHS[this.state.view], room = this.state.width || w;
        var scale = Math.min(1, room / w);
        this.frame.style.width = w + 'px';
        this.frame.style.transform = 'scale(' + scale + ')';
        this.box.style.width = (w * scale) + 'px';
        this.box.style.height = (parseFloat(this.frame.style.height || 800) * scale) + 'px';
      },
      render: function () {
        var self = this, view = this.state.view;
        var button = function (name, label) {
          return h('button', {
            type: 'button',
            onClick: function () { self.setState({ view: name }, function () { self.fit(); }); },
            style: { font: '600 13px/1 system-ui, sans-serif', padding: '7px 12px', marginRight: '6px', borderRadius: '6px', cursor: 'pointer', border: '1px solid #366662', background: view === name ? '#366662' : '#fff', color: view === name ? '#fff' : '#366662' },
          }, label);
        };
        return h('div', { ref: function (el) { self.wrap = el; }, style: { margin: '-1px', background: '#eef2f1', minHeight: '100vh' } },
          h('div', { style: { padding: '10px 12px', background: '#fff', borderBottom: '1px solid #dde5e3', position: 'sticky', top: 0, zIndex: 2 } },
            button('desktop', 'Computer'), button('phone', 'Phone'),
            h('span', { style: { font: '400 12px/1.4 system-ui, sans-serif', color: '#5b6b68', marginLeft: '6px' } }, 'Shown as on dailypaths.org' + (view === 'desktop' ? ', shrunk to fit' : ''))),
          h('div', { ref: function (el) { self.box = el; }, style: { overflow: 'hidden', margin: '0 auto', background: '#fff' } },
            h('iframe', { ref: function (el) { self.frame = el; }, title: 'Page preview', style: { border: 0, display: 'block', transformOrigin: '0 0', width: WIDTHS[view] + 'px', height: '800px' } })));
      },
    });
  };
  window.DPLivePreview.renderMain = renderMain; // for checking against the build
})();
