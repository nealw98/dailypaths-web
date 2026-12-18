// Site-wide search (/search/). Searches the daily readings (/readings-search.json)
// and the longer pages (/search-pages.json, built from the finished site) and
// shows the results in groups. When nothing matches, it tries the related words
// in data/search-related-words.json and says so plainly.
(function () {
  'use strict';

  var form = document.querySelector('[data-site-search]');
  if (!form) return;
  var input = form.querySelector('input[name="q"]');
  var status = document.querySelector('[data-site-status]');
  var groupsBox = document.querySelector('[data-site-groups]');
  var empty = document.querySelector('[data-site-empty]');
  var related = {};
  try { related = JSON.parse(document.getElementById('search-related-words').textContent); } catch (e) { related = {}; }

  var GROUPS = {
    article: { label: 'Articles', first: 10 },
    guide: { label: 'Guides', first: 10 },
    reading: { label: 'Daily reflections', first: 5 },
    more: { label: 'Steps and more', first: 5 },
  };
  var url = new URL(location.href);
  var from = url.searchParams.get('from') || '';
  var ORDER = from === 'reflections'
    ? ['reading', 'article', 'guide', 'more']
    : ['article', 'guide', 'reading', 'more'];

  var normalize = function (value) {
    return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toLowerCase();
  };
  // Same as normalize, but keeps every character in place (no "…" -> "..."), so
  // positions found in it can be used to cut and mark the original text.
  var normalizeInPlace = function (value) {
    return String(value || '').split('').map(function (ch) { return normalize(ch).charAt(0) || ch; }).join('');
  };
  // "worrying" also finds "worry" and "worried": compare word starts, not whole words.
  function stem(term) {
    if (term.length > 5) return term.replace(/(ing|ed|es|s)$/, '');
    return term;
  }

  var dataPromise;
  function loadData() {
    if (!dataPromise) {
      var get = function (path) {
        return fetch(path).then(function (r) { if (!r.ok) throw new Error(path); return r.json(); });
      };
      dataPromise = Promise.all([get('/readings-search.json'), get('/search-pages.json')]).then(function (both) {
        var items = both[0].map(function (r) {
          return {
            type: 'reading', url: '/' + r.slug + '/', title: r.title,
            meta: [r.date, (r.themes || [])[0]].filter(Boolean).join(', '),
            topics: (r.themes || []).join(' '), text: r.text || '', order: r.day,
          };
        }).concat(both[1].map(function (p, i) {
          return {
            type: p.type, url: p.url, title: p.title, meta: '', description: p.description || '',
            topics: (p.headings || '') + ' ' + (p.description || ''), text: p.text || '', order: i,
          };
        }));
        items.forEach(function (item) {
          item.nTitle = normalize(item.title);
          item.nTopics = normalize(item.topics);
          item.nText = normalize(item.text);
        });
        return items;
      }).catch(function (error) { dataPromise = null; throw error; });
    }
    return dataPromise;
  }

  // Every word must appear somewhere; titles and topics count for more.
  function match(items, words) {
    return items.map(function (item) {
      var all = item.nTitle + ' ' + item.nTopics + ' ' + item.nText;
      if (!words.every(function (w) { return all.indexOf(w) >= 0; })) return null;
      var score = 0;
      words.forEach(function (w) {
        if (item.nTitle.indexOf(w) >= 0) score += 12;
        if (item.nTopics.indexOf(w) >= 0) score += 6;
        var count = item.nText.split(w).length - 1;
        score += Math.min(count, 8);
      });
      return { item: item, score: score, words: words };
    }).filter(Boolean);
  }

  // Related words: any one of them is enough.
  function matchAny(items, alternatives) {
    var best = {};
    alternatives.forEach(function (alt) {
      match(items, [normalize(alt)]).forEach(function (found) {
        var key = found.item.url;
        if (!best[key]) best[key] = { item: found.item, score: 0, words: [] };
        best[key].score += found.score;
        best[key].words = best[key].words.concat(found.words);
      });
    });
    return Object.keys(best).map(function (k) { return best[k]; });
  }

  function excerpt(item, words) {
    var text = item.text;
    var lower = normalizeInPlace(text);
    var first = Infinity;
    words.forEach(function (w) { var at = lower.indexOf(w); if (at >= 0 && at < first) first = at; });
    if (!isFinite(first)) return item.description || text.slice(0, 160) + (text.length > 160 ? '…' : '');
    var start = Math.max(0, first - 60);
    var end = Math.min(text.length, start + 180);
    if (start) start = text.indexOf(' ', start) + 1 || start;
    if (end < text.length) end = text.lastIndexOf(' ', end) || end;
    return (start ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
  }

  // Builds text with the matched words wrapped in <mark>, without using innerHTML.
  function highlighted(text, words) {
    var frag = document.createDocumentFragment();
    var lower = normalizeInPlace(text);
    var pos = 0;
    while (pos < text.length) {
      var next = -1, len = 0;
      words.forEach(function (w) {
        var at = lower.indexOf(w, pos);
        if (at >= 0 && (next < 0 || at < next)) { next = at; len = w.length; }
      });
      if (next < 0) break;
      // Extend to the end of the word so "worr" marks "worrying".
      var stop = next + len;
      while (stop < text.length && /[a-z]/i.test(text[stop])) stop++;
      if (next > pos) frag.appendChild(document.createTextNode(text.slice(pos, next)));
      var mark = document.createElement('mark');
      mark.textContent = text.slice(next, stop);
      frag.appendChild(mark);
      pos = stop;
    }
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    return frag;
  }

  function resultLink(found) {
    var item = found.item;
    var a = document.createElement('a');
    a.className = 'reflection-search-item';
    a.href = item.url;
    if (item.meta) {
      var meta = document.createElement('span');
      meta.className = 'reflection-search-meta';
      meta.textContent = item.meta;
      a.appendChild(meta);
    }
    var title = document.createElement('span');
    title.className = 'reflection-search-title';
    title.appendChild(highlighted(item.title, found.words));
    var snip = document.createElement('span');
    snip.className = 'reflection-search-excerpt';
    snip.appendChild(highlighted(excerpt(item, found.words), found.words));
    a.append(title, snip);
    return a;
  }

  function render(results) {
    groupsBox.replaceChildren();
    var byType = {};
    results.forEach(function (r) { (byType[r.item.type] = byType[r.item.type] || []).push(r); });
    var present = ORDER.filter(function (t) { return byType[t]; });
    if (present.length > 1) {
      var jump = document.createElement('nav');
      jump.className = 'dp-sr-jump';
      jump.setAttribute('aria-label', 'Jump to results');
      present.forEach(function (t) {
        var link = document.createElement('a');
        link.href = '#sr-' + t;
        link.textContent = GROUPS[t].label + ' ';
        var count = document.createElement('span');
        count.textContent = byType[t].length;
        link.appendChild(count);
        jump.appendChild(link);
      });
      groupsBox.appendChild(jump);
    }
    present.forEach(function (t) {
      var list = byType[t].sort(function (a, b) { return b.score - a.score || a.item.order - b.item.order; });
      var section = document.createElement('section');
      section.className = 'dp-sr-group';
      section.id = 'sr-' + t;
      var h = document.createElement('h2');
      h.textContent = GROUPS[t].label + ' ';
      var c = document.createElement('span');
      c.className = 'dp-sr-count';
      c.textContent = list.length;
      h.appendChild(c);
      section.appendChild(h);
      var box = document.createElement('div');
      section.appendChild(box);
      var shown = 0;
      function showMore(n) {
        list.slice(shown, shown + n).forEach(function (r) { box.appendChild(resultLink(r)); });
        shown = Math.min(list.length, shown + n);
      }
      showMore(GROUPS[t].first);
      if (list.length > shown) {
        var more = document.createElement('button');
        more.type = 'button';
        more.className = 'dp-sr-more';
        more.textContent = 'Show all ' + list.length + ' ' + GROUPS[t].label.toLowerCase();
        more.addEventListener('click', function () { showMore(list.length); more.remove(); });
        section.appendChild(more);
      }
      groupsBox.appendChild(section);
    });
  }

  function note(text, strong) {
    status.replaceChildren(document.createTextNode(text));
    if (strong) {
      var b = document.createElement('strong');
      b.textContent = strong;
      status.append(b, document.createTextNode('.'));
    }
  }

  function track(query, count, usedRelated) {
    if (window.Analytics && Analytics.trackEvent) {
      Analytics.trackEvent('Site Search', { query: query, results: count, related_words: usedRelated, from: from || 'search' });
    }
  }

  var lastTracked = '';
  function run(fromSubmit) {
    var query = input.value.trim();
    var u = new URL(location.href);
    if (query) u.searchParams.set('q', query); else u.searchParams.delete('q');
    history.replaceState(null, '', u);
    if (!query) {
      groupsBox.replaceChildren();
      status.textContent = '';
      status.className = 'dp-sr-status';
      empty.hidden = false;
      return;
    }
    status.className = 'dp-sr-status';
    status.textContent = 'Searching…';
    loadData().then(function (items) {
      if (input.value.trim() !== query) return;
      var words = normalize(query).split(/\s+/).filter(Boolean).map(stem);
      var results = match(items, words);
      var usedRelated = false;
      if (!results.length) {
        var key = normalize(query);
        var alts = related[key] || related[stem(key)];
        if (alts) {
          results = matchAny(items, alts);
          usedRelated = results.length > 0;
        }
      }
      render(results);
      empty.hidden = results.length > 0;
      if (usedRelated) {
        status.className = 'dp-sr-status dp-sr-note';
        var named = [];
        alts.forEach(function (a) {
          if (named.length < 5 && !named.some(function (n) { return n.slice(0, 4) === a.slice(0, 4); })) named.push(a);
        });
        note('No page uses the word “' + query + '” yet, so here are pages about the same thing: ', named.join(', '));
      } else if (!results.length) {
        status.className = 'dp-sr-status dp-sr-note';
        note('Nothing matches “' + query + '”. Try a shorter or more common word, such as worry, fear, control or acceptance.');
      } else {
        status.textContent = (results.length === 1 ? '1 result' : results.length + ' results') + ' for “' + query + '”';
      }
      if (fromSubmit && query !== lastTracked) { lastTracked = query; track(query, results.length, usedRelated); }
    }).catch(function () {
      status.textContent = 'Search is unavailable right now. Please try again in a moment.';
    });
  }

  var timer;
  form.addEventListener('submit', function (event) { event.preventDefault(); clearTimeout(timer); run(true); input.blur(); });
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { run(false); }, 250); });

  var initial = url.searchParams.get('q');
  if (initial) { input.value = initial; run(true); }
  else { empty.hidden = false; input.focus(); }
}());
