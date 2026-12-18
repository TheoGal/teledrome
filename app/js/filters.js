/* Filters for the list pages. Tracks, Albums and Artists are filtered by Navidrome itself (so lists stay paged);
   Playlists are loaded in full, so they are filtered here. */
var Filters = (function () {
  var esc = UI.esc;
  var FAV = { k: 'starred', label: 'Favorites only', type: 'toggle' };
  var RATED = { k: 'has_rating', label: 'Rating', type: 'choice', opts: [['', 'Any'], ['true', 'Rated'], ['false', 'Unrated']] };
  var DEFS = {
    tracks: [FAV, RATED,
      { k: 'genre_id', label: 'Genre', type: 'genre' },
      { k: 'artists_id', label: 'Artist', type: 'artist' },
      { k: 'tag', label: 'Tag', type: 'tag' },
      { k: 'title', label: 'Name contains', type: 'text' }],
    albums: [FAV, RATED,
      { k: 'played', label: 'Played', type: 'choice', opts: [['', 'Any'], ['true', 'Played'], ['false', 'Never played']] },
      { k: 'compilation', label: 'Compilations', type: 'choice', opts: [['', 'Any'], ['true', 'Only compilations'], ['false', 'Hide compilations']] },
      { k: 'year', label: 'Year', type: 'year' },
      { k: 'genre_id', label: 'Genre', type: 'genre' },
      { k: 'artist_id', label: 'Artist', type: 'artist' },
      { k: 'tag', label: 'Tag', type: 'tag' },
      { k: 'name', label: 'Name contains', type: 'text' }],
    // Navidrome artist roles; '' = All (no role filter). The Artists page opens with Artists set (Views DEFAULT_FILTERS)
    artists: [{ k: 'role', label: 'Role', type: 'list', opts: [['', 'All'], ['albumartist', 'Album Artists'], ['artist', 'Artists'], ['composer', 'Composers'],
      ['lyricist', 'Lyricists'], ['arranger', 'Arrangers'], ['conductor', 'Conductors'], ['performer', 'Performers'], ['producer', 'Producers'],
      ['engineer', 'Engineers'], ['mixer', 'Mixers'], ['remixer', 'Remixers'], ['djmixer', 'DJ Mixers'], ['director', 'Directors']] },
      FAV, RATED, { k: 'name', label: 'Name contains', type: 'text' }],
    playlists: [{ k: 'smart', label: 'Type', type: 'choice', opts: [['', 'Any'], ['true', 'Smart'], ['false', 'Regular']] },
      { k: 'name', label: 'Name contains', type: 'text' }]
  };
  // genre pages: same filters minus Genre (the page already sets it)
  DEFS['genre-albums'] = DEFS.albums.filter(function (d) { return d.k !== 'genre_id'; });
  DEFS['genre-tracks'] = DEFS.tracks.filter(function (d) { return d.k !== 'genre_id'; });
  // Favorites tabs: favorites-only is always on there (artists start with no role filter)
  DEFS['fav-albums'] = DEFS.albums.filter(function (d) { return d.k !== 'starred'; });
  DEFS['fav-tracks'] = DEFS.tracks.filter(function (d) { return d.k !== 'starred'; });
  DEFS['fav-artists'] = DEFS.artists.filter(function (d) { return d.k !== 'starred'; });

  // Top rated tabs: rated-only is always on there
  ['albums', 'tracks', 'artists'].forEach(function (t) {
    DEFS['top-' + t] = DEFS[t].filter(function (d) { return d !== RATED; });
  });

  function isSet(v) { return v !== undefined && v !== null && v !== '' && v !== false; }
  function count(f) { return Object.keys(f || {}).filter(function (k) { return isSet(f[k]); }).length; }

  function valueLabel(def, v) {
    if (def.type === 'list') { var l = def.opts.filter(function (x) { return x[0] === (v || ''); })[0]; return l ? l[1] : v; }
    if (!isSet(v)) return def.type === 'toggle' ? 'Off' : 'Any';
    if (def.type === 'toggle') return 'On';
    if (def.type === 'choice') { var o = def.opts.filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : v; }
    if (typeof v === 'object') return v.label;
    return String(v);
  }

  // query parameters for Navidrome's own API
  function toParams(page, f) {
    var p = {};
    (DEFS[page] || []).forEach(function (d) {
      var v = f && f[d.k];
      if (!isSet(v)) return;
      if (d.type === 'toggle') p[d.k] = 'true';
      else if (d.type === 'tag') p[v.name] = v.id;
      else if (typeof v === 'object') p[d.k] = v.id;
      else p[d.k] = v;
    });
    return p;
  }

  // filtering for lists that are fully loaded (playlists)
  function applyLocal(page, list, f) {
    if (!count(f)) return list;
    var name = f.name ? String(f.name).toLowerCase() : '';
    return list.filter(function (x) {
      if (f.smart === 'true' && !x.smart) return false;
      if (f.smart === 'false' && x.smart) return false;
      if (name && String(x.name || '').toLowerCase().indexOf(name) < 0) return false;
      return true;
    });
  }

  /* ---------- Panel ---------- */
  var draft = null, panelPage = null, before = '';

  function rowHtml(d) {
    var v = draft[d.k];
    if (d.type === 'text') {
      return '<div class="fl-row fl-text"><span class="fl-label">' + esc(d.label) + '</span>' +
        '<input class="f" tabindex="-1" type="text" data-k="' + d.k + '" value="' + esc(v || '') + '" placeholder="Type to filter" autocomplete="off" spellcheck="false"></div>';
    }
    var picker = d.type !== 'toggle' && d.type !== 'choice';
    return '<button class="fl-row f' + (isSet(v) ? ' on' : '') + '" tabindex="-1" data-act="fl-row" data-k="' + d.k + '">' +
      '<span class="fl-label">' + esc(d.label) + '</span><span class="fl-val">' + esc(valueLabel(d, v)) + '</span>' +
      (picker ? icon('chevron-right', 'fl-go') : '') + '</button>';
  }

  function open(page) {
    panelPage = page;
    var all = Views.prefs(page, {});
    draft = JSON.parse(JSON.stringify(all.filters || {}));
    before = JSON.stringify(draft);
    var el = UI.openOverlay('<div class="drawer fl-drawer"><div class="drawer-head"><h2>Filters</h2>' +
      '<div class="drawer-actions"><button class="pill f primary" tabindex="-1" data-act="fl-done">' + icon('check') + 'Done</button>' +
      '<button class="pill f" tabindex="-1" data-act="fl-clear">' + icon('x') + 'Clear all</button></div></div>' +
      '<div class="drawer-body vscroll" data-group="fl-rows" data-restore>' + DEFS[page].map(rowHtml).join('') + '</div></div>', 'filter-ov', apply);
    Array.prototype.forEach.call(el.querySelectorAll('.fl-text input'), function (inp) {
      inp.addEventListener('input', function () { draft[inp.getAttribute('data-k')] = inp.value.trim(); });
      inp.addEventListener('submit-input', function () { inp.blur(); Nav.focus(inp); });
    });
  }

  // when the panel closes, re-list the page if anything changed
  function apply() {
    var page = panelPage, now = JSON.stringify(draft || {});
    var clean = {};
    Object.keys(draft || {}).forEach(function (k) { if (isSet(draft[k])) clean[k] = draft[k]; });
    draft = null;
    if (now === before) return;
    // the sort's own filter (Top rated -> Rated, ...) isn't saved, it comes with the sort; changed to anything else,
    // the sort no longer makes sense and goes back to the page's first one (Name)
    var cur = Views.prefs(page, {}), imp = Views.impliedFor(page, cur.sort), change = { filters: clean };
    if (imp) {
      var broken = Object.keys(imp).some(function (k) { return String(clean[k]) !== String(imp[k]); });
      Object.keys(imp).forEach(function (k) { if (String(clean[k]) === String(imp[k])) delete clean[k]; });
      if (broken) { var s0 = Views.SORTS[page][0]; change.sort = s0[0]; change.dir = s0[2]; }
    }
    Views.savePrefs(page, change);
    setTimeout(function () { App.relist(change, 'filter-open'); }, 0);
  }

  function refreshRow(k) {
    var d = DEFS[panelPage].filter(function (x) { return x.k === k; })[0];
    var row = document.querySelector('.fl-row[data-k="' + k + '"]'); if (!row || !d) return;
    row.classList.toggle('on', isSet(draft[k]));
    row.querySelector('.fl-val').textContent = valueLabel(d, draft[k]);
  }

  function rowAction(el) {
    var k = el.getAttribute('data-k');
    var d = DEFS[panelPage].filter(function (x) { return x.k === k; })[0];
    if (d.type === 'toggle') { draft[k] = draft[k] ? '' : true; return refreshRow(k); }
    if (d.type === 'choice') {
      var i = d.opts.map(function (o) { return o[0]; }).indexOf(draft[k] || '');
      draft[k] = d.opts[(i + 1) % d.opts.length][0];
      return refreshRow(k);
    }
    var set = function (v) { draft[k] = v; refreshRow(k); };
    if (d.type === 'genre') pickGenre(set);
    else if (d.type === 'artist') pickArtist(set);
    else if (d.type === 'tag') pickTag(set);
    else if (d.type === 'year') pickYear(set);
    else if (d.type === 'list') pickList(d, draft[k] || '', set);
  }

  function clearAll() {
    Object.keys(draft).forEach(function (k) { draft[k] = ''; });
    Array.prototype.forEach.call(document.querySelectorAll('.fl-row[data-k]'), function (r) { refreshRow(r.getAttribute('data-k')); });
    Array.prototype.forEach.call(document.querySelectorAll('.fl-text input'), function (i) { i.value = ''; });
  }

  /* ---------- Pickers ---------- */
  // items: [{ label, sub, value, open }]; value picks and closes, open() drills down
  function picker(title, load, opts) {
    opts = opts || {};
    var el = UI.openOverlay('<div class="pick-panel"><h2>' + esc(title) + '</h2>' +
      (opts.search ? '<div class="pick-search">' + icon('search') + '<input class="f" tabindex="-1" type="text" placeholder="' + esc(opts.search) + '" autocomplete="off" spellcheck="false"></div>' : '') +
      '<div class="pick-list vscroll" data-group="pick" data-restore>' + UI.loading() + '</div></div>', 'pick-ov');
    var list = el.querySelector('.pick-list'), input = el.querySelector('.pick-search input'), items = [], timer;
    function draw(q) {
      var shown = items;
      if (q && !opts.remote) { q = q.toLowerCase(); shown = items.filter(function (it) { return it.any || String(it.label).toLowerCase().indexOf(q) >= 0; }); }
      shown = shown.slice(0, 400);
      list.innerHTML = shown.length ? shown.map(function (it, i) {
        return '<button class="menu-item f" tabindex="-1" data-pi="' + items.indexOf(it) + '">' + (it.icon ? icon(it.icon) : '') +
          '<span>' + esc(it.label) + '</span>' + (it.sub ? '<span class="pick-sub">' + esc(it.sub) + '</span>' : '') +
          (it.open ? icon('chevron-right', 'fl-go') : '') + '</button>';
      }).join('') : UI.empty('Nothing found');
    }
    function run(q) {
      list.innerHTML = UI.loading();
      load(q).then(function (r) { items = r; draw(opts.remote ? '' : q); if (!input) { var f = list.querySelector('.f'); if (f) Nav.focus(f); } })
        .catch(function (e) { list.innerHTML = UI.empty('Could not load: ' + e.message); });
    }
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pi]'); if (!b) return;
      var it = items[+b.getAttribute('data-pi')];
      if (it.open) { it.open(); return; }
      UI.closeOverlay(el);
      opts.done(it.value);
    });
    if (input) {
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () { if (opts.remote) run(input.value.trim()); else draw(input.value.trim()); }, 350);
      });
      input.addEventListener('submit-input', function () { input.blur(); var f = list.querySelector('.f'); if (f) Nav.focus(f); });
    }
    run('');
    return el;
  }
  var ANY = { label: 'Any', value: '', any: true, icon: 'circle-x' };

  function pickGenre(set) {
    picker('Genre', function () {
      return API.ndGenres().then(function (g) { return [ANY].concat(g.map(function (x) { return { label: x.name, value: { id: x.id, label: x.name } }; })); });
    }, { search: 'Search genres', done: set });
  }
  function pickArtist(set) {
    picker('Artist', function (q) {
      return API.ndArtistSearch(q).then(function (a) { return [ANY].concat(a.map(function (x) { return { label: x.name, value: { id: x.id, label: x.name } }; })); });
    }, { search: 'Search artists', remote: true, done: set });
  }
  // Navidrome tag names are lowercase single words ("recordlabel"): show them as "Record Label".
  // Words are split for the tags Navidrome knows; any other tag is capitalized as it is, "_" turned into spaces.
  var TAG_LABEL = {
    recordlabel: 'Record Label', releasetype: 'Release Type', releasecountry: 'Release Country', releasestatus: 'Release Status',
    releasedate: 'Release Date', originaldate: 'Original Date', recordingdate: 'Recording Date', catalognumber: 'Catalog Number',
    albumversion: 'Album Version', discsubtitle: 'Disc Subtitle', explicitstatus: 'Explicit Status', encodedby: 'Encoded By',
    encodersettings: 'Encoder Settings', movementname: 'Movement Name', movementtotal: 'Movement Total', tracktotal: 'Track Total',
    disctotal: 'Disc Total', djmixer: 'DJ Mixer', albumartist: 'Album Artist', isrc: 'ISRC', asin: 'ASIN', bpm: 'BPM'
  };
  function tagLabel(n) {
    if (TAG_LABEL[n]) return TAG_LABEL[n];
    return String(n).replace(/_/g, ' ').replace(/(^|\s)(\S)/g, function (m, sp, c) { return sp + c.toUpperCase(); });
  }
  function pickTag(set) {
    var tags = null;
    function load() { return tags ? Promise.resolve(tags) : API.ndTags().then(function (t) { tags = t; return t; }); }
    picker('Tag', function () {
      return load().then(function (t) {
        var names = {};
        t.forEach(function (x) { if (x.tagName && x.tagName !== 'genre') names[x.tagName] = (names[x.tagName] || 0) + 1; });
        return [ANY].concat(Object.keys(names).sort(function (a, b) { return tagLabel(a).localeCompare(tagLabel(b)); }).map(function (n) {
          var L = tagLabel(n);
          return { label: L, sub: UI.plural(names[n], 'value'), open: function () {
            picker(L, function () {
              return Promise.resolve(t.filter(function (x) { return x.tagName === n; }).map(function (x) {
                return { label: x.tagValue, value: { name: n, id: x.id, label: L + ': ' + x.tagValue } };
              }));
            }, { search: 'Search ' + L, done: function (v) { UI.closeOverlay(); set(v); } });
          } };
        }));
      });
    }, { done: set });
  }
  // a fixed list of choices, too long to cycle through with OK
  function pickList(d, cur, set) {
    picker(d.label, function () {
      return Promise.resolve(d.opts.map(function (o) { return { label: o[1], value: o[0], icon: o[0] === cur ? 'check' : '' }; }));
    }, { done: set });
  }
  function pickYear(set) {
    var now = new Date().getFullYear(), decades = [];
    for (var d = Math.floor(now / 10) * 10; d >= 1950; d -= 10) decades.push(d);
    picker('Year', function () {
      return Promise.resolve([ANY].concat(decades.map(function (dec) {
        return { label: dec + 's', open: function () {
          var years = [];
          for (var y = Math.min(dec + 9, now); y >= dec; y--) years.push({ label: String(y), value: String(y) });
          picker(dec + 's', function () { return Promise.resolve(years); }, { done: function (v) { UI.closeOverlay(); set(v); } });
        } };
      })).concat([{ label: 'Older', open: function () {
        var years = [];
        for (var y = 1949; y >= 1900; y--) years.push({ label: String(y), value: String(y) });
        picker('Before 1950', function () { return Promise.resolve(years); }, { done: function (v) { UI.closeOverlay(); set(v); } });
      } }]));
    }, { done: set });
  }

  function label(page, k, v) { var d = (DEFS[page] || []).filter(function (x) { return x.k === k; })[0]; return d ? valueLabel(d, v) : v; }

  return { DEFS: DEFS, count: count, label: label, toParams: toParams, applyLocal: applyLocal, open: open, rowAction: rowAction, clearAll: clearAll };
})();
