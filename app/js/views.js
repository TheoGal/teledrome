/* Pages */
var Views = (function () {
  var esc = UI.esc;
  var PAGE = 60;

  function setView(html) { document.getElementById('view').innerHTML = html; }
  function $(sel) { return document.querySelector('#view ' + sel); }

  var BACK = '<button class="ib back f" tabindex="-1" data-act="go-back" title="Back">' + icon('chevron-left') + '</button>';
  // sub-pages (a genre, a folder) get a Back button next to the title
  // lead: shown before the title (the list Play button, as in Feishin)
  function pageHead(title, sub, extra, back, lead) {
    return '<header class="page-head"><div class="ph-t">' + (back ? BACK : '') + (lead || '') + '<div><h1>' + esc(title) + '</h1>' +
      (sub ? '<div class="page-sub">' + sub + '</div>' : '') + '</div></div>' + (extra || '') + '</header>';
  }

  // infinite list helper
  function infinite(el, loader) {
    var done = false, busy = false;
    el.setAttribute('data-more', '');
    el._hasMore = function () { return !done; };
    el._loadMore = function () {
      if (done || busy) return;
      busy = true;
      loader().then(function (got) { busy = false; if (!got) done = true; }).catch(function () { busy = false; done = true; });
    };
  }

  /* Sort options per list page: [value, label, natural direction]. The first one is the default (Name).
     Albums use Navidrome's own sort keys. */
  var SORTS = {
    // one order everywhere (each page skips what doesn't apply): what it is (name, artist, album, year, size), your history
    // (added, played), your opinion (rated, favorited), random
    albums: [['name', 'Name', 'asc'], ['artist', 'Artist', 'asc'], ['max_year', 'Year', 'desc'], ['recently_added', 'Recently added', 'desc'], ['play_date', 'Recently played', 'desc'], ['play_count', 'Most played', 'desc'], ['rating', 'Top rated', 'desc'], ['starred_at', 'Recently favorited', 'desc'], ['random', 'Random', '']],
    artists: [['name', 'Name', 'asc'], ['albums', 'Most albums', 'desc'], ['tracks', 'Most tracks', 'desc'], ['rating', 'Top rated', 'desc'], ['favorited', 'Recently favorited', 'desc'], ['random', 'Random', '']],
    tracks: [['title', 'Name', 'asc'], ['artist', 'Artist', 'asc'], ['album', 'Album', 'asc'], ['year', 'Year', 'desc'], ['duration', 'Duration', 'asc'], ['createdAt', 'Recently added', 'desc'], ['playDate', 'Recently played', 'desc'], ['playCount', 'Most played', 'desc'], ['rating', 'Top rated', 'desc'], ['starredAt', 'Recently favorited', 'desc'], ['random', 'Random', '']],
    playlists: [['name', 'Name', 'asc'], ['tracks', 'Most tracks', 'desc'], ['duration', 'Longest', 'desc'], ['changed', 'Recently updated', 'desc']],
    genres: [['name', 'Name', 'asc'], ['albums', 'Most albums', 'desc'], ['tracks', 'Most tracks', 'desc']]
  };
  SORTS['genre-albums'] = SORTS.albums;
  SORTS['genre-tracks'] = SORTS.tracks;
  // Favorites / Top rated tabs: the page's own sort first (the default), then the usual order
  function first(list, keys) { return list.filter(function (x) { return keys.indexOf(x[0]) >= 0; }).concat(list.filter(function (x) { return keys.indexOf(x[0]) < 0; })); }
  var FAV_KEYS = ['starred_at', 'favorited', 'starredAt'];
  ['albums', 'artists', 'tracks'].forEach(function (t) {
    SORTS['fav-' + t] = first(SORTS[t], FAV_KEYS);
    SORTS['top-' + t] = first(SORTS[t], ['rating']);
  });
  // sorts that only make sense on part of the list switch on the matching filter, visibly (Filters panel shows it):
  // Top rated -> rated only, Recently favorited -> favorites only, Albums' Recently / Most played -> played only
  var IMPLIED = { rating: { has_rating: 'true' }, starred_at: { starred: true }, favorited: { starred: true }, starredAt: { starred: true },
    play_date: { played: 'true' }, play_count: { played: 'true' } };
  function impliedFor(page, sort) {
    var imp = IMPLIED[sort], defs = Filters.DEFS[page] || [], out = null;
    if (!imp) return null;
    Object.keys(imp).forEach(function (k) {
      if (defs.some(function (d) { return d.k === k; })) { out = out || {}; out[k] = imp[k]; }
    });
    return out;
  }
  var GRID_PAGES = { albums: 1, artists: 1, playlists: 1, genres: 1, 'genre-albums': 1, 'fav-albums': 1, 'fav-artists': 1, 'top-albums': 1, 'top-artists': 1 };

  // per page: { sort, dir, view }, kept between launches
  // filters a page opens with until the user changes them (shown as an applied filter; Clear all = none)
  var DEFAULT_FILTERS = { artists: { role: 'artist' } };
  function prefsAll() { try { return JSON.parse(localStorage.getItem('teledrome.sorts') || '{}'); } catch (e) { return {}; } }
  // on a collection's page, its sort / filters / view come from (and are saved to) the collection, not the page's own prefs
  var curCol = null;
  function prefs(page, p) {
    var saved = curCol && curCol.page === page ? curCol : prefsAll()[page];
    if (typeof saved !== 'object' || !saved) saved = {};
    var sort = p.sort || saved.sort;
    var opt = SORTS[page].filter(function (o) { return o[0] === sort; })[0] || SORTS[page][0];
    var dir = p.dir || (saved.sort === opt[0] ? saved.dir : null) || opt[2];
    var view = p.view || saved.view || 'grid';
    var filters = p.filters || saved.filters || DEFAULT_FILTERS[page] || {};
    var imp = impliedFor(page, opt[0]);
    if (imp) filters = Object.assign({}, filters, imp);
    return { sort: opt[0], label: opt[1], natural: opt[2], dir: opt[2] ? dir : '', view: view, filters: filters };
  }
  function savePrefs(page, o) {
    if (curCol && curCol.page === page) {
      ['sort', 'dir', 'filters', 'view'].forEach(function (k) { if (k in o) curCol[k] = o[k]; });
      var list = API.collections().map(function (c) { return c.id === curCol.id ? curCol : c; });
      API.saveCollections(list);
      return;
    }
    var all = prefsAll(), cur = (typeof all[page] === 'object' && all[page]) || {};
    Object.keys(o).forEach(function (k) { cur[k] = o[k]; });
    all[page] = cur;
    try { localStorage.setItem('teledrome.sorts', JSON.stringify(all)); } catch (e) {}
  }
  function controls(page, pr) {
    var html = '<button class="pill f" tabindex="-1" data-act="sort-menu" data-page="' + page + '" data-v="' + pr.sort + '">' + icon('arrow-up-down') + 'Sort: ' + esc(pr.label) + '</button>';
    if (pr.dir) html += '<button class="pill f" tabindex="-1" data-act="sort-dir" data-page="' + page + '" data-v="' + pr.dir + '">' +
      icon(pr.dir === 'asc' ? 'arrow-up-narrow-wide' : 'arrow-down-wide-narrow') + (pr.dir === 'asc' ? 'Ascending' : 'Descending') + '</button>';
    if (Filters.DEFS[page]) {
      var n = Filters.count(pr.filters);
      html += '<button class="pill f' + (n ? ' active' : '') + '" tabindex="-1" data-act="filter-open" data-page="' + page + '">' + icon('list-filter') + 'Filter' + (n ? ' \u2022 ' + n : '') + '</button>';
    }
    if (GRID_PAGES[page]) html += '<button class="pill f" tabindex="-1" data-act="view-toggle" data-page="' + page + '" data-v="' + pr.view + '">' +
      icon(pr.view === 'list' ? 'list' : 'layout-grid') + (pr.view === 'list' ? 'List' : 'Grid') + '</button>';
    return html;
  }
  // Albums list (Albums page and genre pages). fixed = filters that are always on, e.g. the genre.
  /* Some sorts bring their own filter, as in Navidrome's web UI: Top rated shows only rated items,
     Recently played and Most played only albums played at least once. */
  var SORT_FILTER = {
    album: { rating: { has_rating: 'true' }, play_date: { recently_played: 'true' }, play_count: { recently_played: 'true' }, starred_at: { starred: 'true' } },
    artist: { rating: { has_rating: 'true' }, favorited: { starred: 'true' } },
    song: { rating: { has_rating: 'true' }, starredAt: { starred: 'true' } }
  };
  // the list on screen (kind, sort, filters), for its Play all button
  var listQuery = null;
  // Play all on list pages (Albums, Artists, Tracks, Genres, Favorites / Top rated tabs, collections): a round Play
  // button; pressing it brings up Play next / Play / Add to queue for the whole list as sorted and filtered, like
  // Feishin's (app.js 'play-pop', 'play-list', 'play-list-next', 'play-list-last')
  var PLAY_ALL = '<span class="pa"><button class="pill f primary pa-btn" tabindex="-1" data-act="play-pop" title="Play">' + icon('play') + '</button>' +
    '<span class="card-acts pa-acts"><span class="ca" data-act="play-list-next" title="Play next">' + icon('queue-next') + '</span>' +
    '<span class="ca big" data-act="play-list" title="Play">' + icon('play') + '</span>' +
    '<span class="ca" data-act="play-list-last" title="Add to queue">' + icon('queue-last') + '</span></span></span>';
  function albumList(page, pr, fixed, ctx) {
    var order = pr.dir === 'desc' ? 'DESC' : 'ASC', pos = 0;
    var params = Object.assign(Filters.toParams(page, pr.filters), fixed, SORT_FILTER.album[pr.sort]);
    listQuery = { kind: 'album', sort: pr.sort, order: order, params: params };
    function load(start) { return API.ndAlbums(pr.sort, order, start, start + PAGE, params); }
    return load(0).then(function (r) {
      if (!ctx.alive()) return;
      pos = r.albums.length;
      if (r.total != null) setSub(UI.plural(r.total, 'album'));
      $('#albums-grid-wrap').innerHTML = pos ? UI.collection('album', r.albums, 'albums', pr.view, { virtual: true }) : noneMsg(pr, 'albums');
      var g = $('#albums');
      if (g && pr.sort !== 'random') infinite(g, function () {
        return load(pos).then(function (m) {
          if (!ctx.alive() || !m.albums.length) return false;
          pos += m.albums.length; UI.appendCollection(g, 'album', m.albums); return m.albums.length === PAGE;
        });
      });
    });
  }
  /* Artists: paged, sorted and filtered by Navidrome, like albums. The Role filter picks which credits count
     (no role = All; the Artists page opens with Album Artists set as a filter); album counts follow the role. */
  var ARTIST_SORT = { name: 'name', albums: 'album_count', tracks: 'song_count', rating: 'rated_at', random: 'random', favorited: 'starred_at' };
  // page 'artists', 'fav-artists' or 'top-artists'
  function artistList(pr, ctx, page, fixed) {
    page = page || 'artists';
    var order = pr.dir === 'desc' ? 'DESC' : 'ASC', pos = 0, sort = ARTIST_SORT[pr.sort] || 'name';
    var role = (pr.filters && pr.filters.role) || '';
    var params = Object.assign(Filters.toParams(page, pr.filters), fixed || {}, SORT_FILTER.artist[pr.sort]);
    listQuery = { kind: 'artist', sort: sort, order: order, params: params, role: role };
    function load(start) { return API.ndArtists(sort, order, start, start + PAGE, params); }
    return load(0).then(function (r) {
      if (!ctx.alive()) return;
      pos = r.artists.length;
      if (r.total != null) setSub(UI.plural(r.total, 'artist') + ' • ' + esc(Filters.label(page, 'role', role)));
      $('#artists-wrap').innerHTML = pos ? UI.collection('artist', r.artists, 'artists', pr.view, { virtual: true }) : noneMsg(pr, 'artists');
      var g = $('#artists');
      if (g && pr.sort !== 'random' && pos === PAGE) infinite(g, function () {
        return load(pos).then(function (m) {
          if (!ctx.alive() || !m.artists.length) return false;
          pos += m.artists.length; UI.appendCollection(g, 'artist', m.artists); return m.artists.length === PAGE;
        });
      });
    });
  }
  function trackList(page, pr, fixed, ctx) {
    // a small first page shows up fast; the rest comes in pages of 100 before you reach the end
    var order = pr.dir === 'desc' ? 'DESC' : 'ASC', pos = 0, FIRST = 50, N = 100;
    var fp = Object.assign(Filters.toParams(page, pr.filters), fixed, SORT_FILTER.song[pr.sort]);
    listQuery = { kind: 'track', sort: pr.sort, order: order, params: fp };
    return API.ndSongs(pr.sort, order, 0, FIRST, fp).then(function (r) {
      if (!ctx.alive()) return;
      pos = r.songs.length;
      if (r.total != null) setSub(UI.plural(r.total, 'track'));
      $('#tracks-wrap').innerHTML = r.songs.length ? UI.trackTable(r.songs, page === 'genre-tracks' ? { genreYear: true, extra: ['plays', 'last'], virtual: true } : { genre: true, virtual: true }) : noneMsg(pr, 'tracks');
      var t = $('#tracks-wrap .tt');
      if (t && r.songs.length === FIRST) infinite(t, function () {
        return API.ndSongs(pr.sort, order, pos, pos + N, fp).then(function (m) {
          if (!ctx.alive() || !m.songs.length) return false;
          pos += m.songs.length; UI.appendRows(t, m.songs); return m.songs.length === N;
        });
      });
    });
  }
  // Subsonic genres have no id; Navidrome's own filters need it
  function genreId(name) {
    return API.ndGenres().then(function (list) {
      var g = list.filter(function (x) { return x.name === name; })[0] || list.filter(function (x) { return String(x.name).toLowerCase() === String(name).toLowerCase(); })[0];
      return g ? g.id : null;
    }).catch(function () { return null; });
  }

  function noneMsg(pr, what) { return UI.empty(Filters.count(pr.filters) ? 'Nothing matches these filters' : 'No ' + what); }
  function headActions(html) { return '<div class="head-actions" data-group="head-actions">' + html + '</div>'; }
  // the label above an album's title: all its release types (as Navidrome splits the tag, with the separator set on the
  // server), plus "Compilation" when Navidrome's compilation flag is set and it isn't already one of them; "Album" if none
  // artist page groups (Feishin's types, Ted's order); the most specific type wins: an "Album; Live" release goes to Live,
  // a compilation (flag or type) to Compilations; plain ones to their primary type; not album artist -> Appears on
  var PRIMARY = ['album', 'ep', 'single', 'broadcast', 'other'];
  var SECONDARY = ['compilation', 'live', 'remix', 'soundtrack', 'dj-mix', 'demo', 'mixtape/street', 'audiobook', 'audio drama', 'interview', 'field recording', 'spokenword'];
  var GROUP_ORDER = PRIMARY.concat(['appears']).concat(SECONDARY);
  var GROUP_NAME = { album: 'Albums', ep: 'EPs', single: 'Singles', broadcast: 'Broadcasts', other: 'Other', appears: 'Appears on', compilation: 'Compilations', live: 'Live', remix: 'Remixes', soundtrack: 'Soundtracks', 'dj-mix': 'DJ mixes', demo: 'Demos', 'mixtape/street': 'Mixtapes', audiobook: 'Audiobooks', 'audio drama': 'Audio dramas', interview: 'Interviews', 'field recording': 'Field recordings', spokenword: 'Spoken word' };
  function releaseGroup(a, artistId) {
    if (a.albumArtistIds && a.albumArtistIds.length && a.albumArtistIds.indexOf(artistId) < 0) return 'appears';
    var t = (a.releaseTypes || []).map(function (x) { return String(x).trim().toLowerCase().replace(/^spoken word$/, 'spokenword').replace(/^dj mix$/, 'dj-mix').replace(/^mixtape$/, 'mixtape/street'); });
    if (a.isCompilation) t.push('compilation');
    var sec = SECONDARY.filter(function (x) { return t.indexOf(x) >= 0; })[0];
    if (sec) return sec;
    return PRIMARY.filter(function (x) { return t.indexOf(x) >= 0; })[0] || (t.length ? 'other' : 'album');
  }

  function releaseLabel(a) {
    var rt = (a.releaseTypes || []).filter(function (x) { return x && x.trim(); });
    if (a.isCompilation && !rt.some(function (x) { return x.trim().toLowerCase() === 'compilation'; })) rt.push('Compilation');
    return rt.length ? rt.join(', ') : 'Album';
  }
  function sortItems(list, pr, numKey) {
    if (pr.sort === 'random') { list.sort(function () { return Math.random() - 0.5; }); return list; }
    if (pr.sort === 'name') list.sort(byName);
    else if (numKey) list.sort(function (a, b) { return (numKey(a) || 0) - (numKey(b) || 0) || byName(a, b); });
    if (pr.dir === 'desc') list.reverse();
    return list;
  }
  function byName(a, b) { return String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base', numeric: true }); }

  function detailHeader(o) {
    return '<header class="detail-head' + (o.top ? ' top' : '') + '">' + '<div class="dh-back" data-group="dh-back">' + BACK + '</div>' +
      UI.blurBg(o.cover, 'dh-bg') +
      '<div class="dh-shade"></div>' +
      '<div class="dh-inner">' + (o.round ? UI.artistImg(o.cover, 600, 'dh-art round') : UI.img(o.cover, 600, 'dh-art')) +
      '<div class="dh-txt">' + (o.kind ? '<div class="dh-kind">' + esc(o.kind) + '</div>' : '') + '<h1 class="' + (o.title.length > 40 ? 'long' : '') + '">' + esc(o.title) + '</h1>' +
      (o.sub ? '<div class="dh-sub">' + o.sub + '</div>' : '') +
      '<div class="dh-meta">' + (o.meta || '') + '</div>' +
      (o.label ? '<div class="dh-label"><span class="dh-label-k">LABEL:</span> ' + esc(o.label) + '</div>' : '') +
      (o.desc || '') +
      (o.rate ? '<div class="dh-rate">' + o.rate + '</div>' : '') + '</div></div></header>' +
      '<div class="actions" data-group="actions" data-restore>' +
      '<button class="play-btn f autofocus" tabindex="-1" data-act="' + o.playAct + '">' + icon('play') + '</button>' +
      (o.starAct ? '<button class="ib big f fav' + (o.starred ? ' on' : '') + '" tabindex="-1" data-act="' + o.starAct + '">' + icon('heart') + '</button>' : '') +
      // what used to be in the ... menu, as buttons (the artist name above is already a link)
      (o.nextAct ? '<button class="pill f" tabindex="-1" data-act="' + o.nextAct + '">' + icon('queue-next') + 'Play next</button>' : '') +
      (o.lastAct ? '<button class="pill f" tabindex="-1" data-act="' + o.lastAct + '">' + icon('queue-last') + 'Add to queue</button>' : '') +
      '</div>';
  }

  /* ---------- Collections (like Feishin's): a saved Albums / Tracks / genre list with its sort, filters and view ----------
     { id, name, page: albums | tracks | genre-albums | genre-tracks, genre (name, genre pages), sort, dir, filters, view } */
  function SAVE_COL(page) { return '<button class="pill f" tabindex="-1" data-act="col-save" data-page="' + page + '">' + icon('package-2') + 'Save as collection</button>'; }
  var COL_KIND = { albums: 'Albums', tracks: 'Tracks', 'genre-albums': 'Albums', 'genre-tracks': 'Tracks' };
  function colSub(c) { return COL_KIND[c.page] + (c.genre ? ' \u2022 ' + c.genre : ''); }
  function colFixed(c) { return c.genre ? genreId(c.genre).then(function (gid) { return gid ? { genre_id: gid } : null; }) : Promise.resolve({}); }
  // 2x2 mosaic: covers of the collection's first four albums (for tracks: of the first four different albums among them),
  // in its own sort; fewer than four = the first cover alone; none = the icon
  // the same request also gives the collection's count (shown in the card subtitle and the list's Count column)
  function colMosaic(c, el, size) {
    // the collection's own sort / filters, not the page's current ones
    var page = c.page, pr = prefs(page, { sort: c.sort, dir: c.dir, filters: c.filters || {} }), order = pr.dir === 'desc' ? 'DESC' : 'ASC', isAlb = page.indexOf('albums') >= 0;
    var big = size || 300, small = Math.round(big / 2);
    colFixed(c).then(function (fixed) {
      if (!fixed) return { ids: [], total: 0 };
      var params = Object.assign(Filters.toParams(page, pr.filters), fixed, (isAlb ? SORT_FILTER.album : SORT_FILTER.song)[pr.sort]);
      return isAlb ? API.ndAlbums(pr.sort, order, 0, 4, params).then(function (r) { return { ids: r.albums.map(function (a) { return a.coverArt || a.id; }), total: r.total }; })
        : API.ndSongs(pr.sort, order, 0, 40, params).then(function (r) {
          var seen = {}, out = [];
          r.songs.forEach(function (s) { if (out.length < 4 && s.albumId && !seen[s.albumId]) { seen[s.albumId] = 1; out.push(s.albumId); } });
          return { ids: out, total: r.total };
        });
    }).then(function (res) {
      if (res.total != null) Array.prototype.forEach.call(document.querySelectorAll('[data-count="' + c.id + '"]'), function (n) {
        n.textContent = UI.plural(res.total, isAlb ? 'album' : 'track') + (n.getAttribute('data-post') || '');
      });
      if (!el.isConnected || !res.ids.length) return;
      el.innerHTML = res.ids.length < 4 ? UI.img(res.ids[0], big) : '<div class="mosaic">' + res.ids.map(function (id) { return UI.img(id, small); }).join('') + '</div>';
    }).catch(function () {});
  }
  function colSort(c) {
    var o = (SORTS[c.page] || []).filter(function (x) { return x[0] === c.sort; })[0];
    return o ? o[1] + (c.dir ? ', ' + (c.dir === 'desc' ? 'descending' : 'ascending') : '') : '';
  }
  var COL_COLS = '70px minmax(0, 1fr) 220px 320px';

  var views = {
    collections: function (p, ctx) {
      var list = API.collections(), saved = prefsAll().collections || {}, view = p.view || saved.view || 'grid';
      var phIc = function (c) { return '<div class="ph">' + icon(c.page.indexOf('albums') >= 0 ? 'disc-3' : 'music', 'ph-ic') + '</div>'; };
      var toggle = list.length ? headActions('<button class="pill f" tabindex="-1" data-act="view-toggle" data-page="collections" data-v="' + view + '">' +
        icon(view === 'list' ? 'list' : 'layout-grid') + (view === 'list' ? 'List' : 'Grid') + '</button>') : '';
      var body;
      if (!list.length) body = UI.empty('No collections saved yet');
      else if (view === 'list')
        // list view: small mosaic, name (type underneath), Count, Sort
        body = '<div class="tt it" id="collections" data-group="it-collections" data-restore>' +
          '<div class="tt-head"><div class="tt-hm" style="grid-template-columns:' + COL_COLS + '"><div class="c-n">#</div><div class="c-t">Name</div><div class="c-i">Count</div><div class="c-i">Sort</div></div></div>' +
          '<div class="tt-body">' + list.map(function (c, i) {
            return '<div class="ir"><div class="ir-main f" tabindex="-1" style="grid-template-columns:' + COL_COLS + '" data-act="open-collection" data-id="' + esc(c.id) + '">' +
              '<div class="c-n">' + (i + 1) + '</div>' +
              '<div class="c-t"><div class="ph tiny col-art" data-cid="' + esc(c.id) + '">' + icon(c.page.indexOf('albums') >= 0 ? 'disc-3' : 'music', 'ph-ic') + '</div>' +
              '<div class="tt-txt"><div class="t1">' + esc(c.name) + '</div><div class="t2">' + esc(colSub(c)) + '</div></div></div>' +
              '<div class="c-i" data-count="' + esc(c.id) + '"></div><div class="c-i">' + esc(colSort(c)) + '</div></div></div>';
          }).join('') + '</div></div>';
      else body = '<div class="grid" id="collections" data-group="grid-collections">' + list.map(function (c) {
          return '<div class="card f" tabindex="-1" data-act="open-collection" data-id="' + esc(c.id) + '">' +
            '<div class="card-art col-art" data-cid="' + esc(c.id) + '">' + phIc(c) + '</div>' +
            '<div class="card-title">' + esc(c.name) + '</div><div class="card-sub" data-count="' + esc(c.id) + '" data-post="' + (c.genre ? esc(' \u2022 ' + c.genre) : '') + '">' + esc(colSub(c)) + '</div></div>';
        }).join('') + '</div>';
      setView('<div class="page">' + pageHead('Collections', list.length ? UI.plural(list.length, 'collection') : '', toggle) + body + '</div>');
      list.forEach(function (c) { var el = $('.col-art[data-cid="' + c.id + '"]'); if (el) colMosaic(c, el, view === 'list' ? 100 : 300); });
    },

    collection: function (p, ctx) {
      var c = API.collections().filter(function (x) { return x.id === p.id; })[0];
      if (!c) { setView('<div class="page">' + pageHead('Collection', '', '', true) + UI.empty('This collection no longer exists') + '</div>'); return; }
      curCol = c;
      var page = c.page, pr = prefs(page, p), isAlb = page.indexOf('albums') >= 0;
      var acts = controls(page, pr) +
        '<button class="pill f" tabindex="-1" data-act="col-rename">' + icon('pencil') + 'Rename</button>' +
        '<button class="pill f" tabindex="-1" data-act="col-delete">' + icon('trash-2') + 'Delete</button>';
      setView('<div class="page">' + pageHead(c.name, '', headActions(acts), true, PLAY_ALL) +
        '<div id="' + (isAlb ? 'albums-grid-wrap' : 'tracks-wrap') + '">' + UI.loading() + '</div></div>');
      return colFixed(c).then(function (fixed) {
        if (!ctx.alive()) return;
        if (!fixed) { $(isAlb ? '#albums-grid-wrap' : '#tracks-wrap').innerHTML = UI.empty('Could not find this genre on the server'); return; }
        return isAlb ? albumList(page, pr, fixed, ctx) : trackList(page, pr, fixed, ctx);
      });
    },

    home: function (p, ctx) {
      setView(UI.loading());
      return Promise.all([
        API.albumList('random', 20).catch(function () { return []; }),
        API.albumList('recent', 20).catch(function () { return []; }),
        API.albumList('newest', 20).catch(function () { return []; }),
        API.albumList('frequent', 20).catch(function () { return []; })
      ]).then(function (r) {
        if (!ctx.alive()) return;
        var feat = r[0].slice(0, 5), lid = UI.register(feat);
        var hero = feat.length ? '<section class="hero" data-group="hero" data-restore>' +
          feat.map(function (a, i) {
            return '<div class="hero-slide' + (i === 0 ? ' on' : '') + '" data-i="' + i + '">' +
              UI.blurBg(a.coverArt || a.id, 'hero-bg') + '<div class="hero-shade"></div>' +
              '<div class="hero-inner">' + UI.img(a.coverArt || a.id, 600, 'hero-art') +
              '<div class="hero-txt"><div class="dh-kind">Explore from your library</div><h1>' + esc(a.name) + '</h1>' +
              '<div class="hero-sub">' + esc([a.artist, a.year, a.genre].filter(Boolean).join(' • ')) + '</div></div></div></div>';
          }).join('') +
          '<div class="hero-ctl">' +
          '<button class="pill f primary" tabindex="-1" data-act="hero-play" data-list="' + lid + '">' + icon('play') + 'Play</button>' +
          '<button class="pill f" tabindex="-1" data-act="hero-open" data-list="' + lid + '">' + icon('disc-3') + 'Open album</button>' +
          '<button class="ib big f" tabindex="-1" data-act="hero-prev">' + icon('chevron-left') + '</button>' +
          '<button class="ib big f" tabindex="-1" data-act="hero-next">' + icon('chevron-right') + '</button>' +
          '<div class="hero-dots">' + feat.map(function (_, i) { return '<i class="' + (i === 0 ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
          '</div></section>' : '';
        // same lists, in the same order, as the album lists in Navidrome's web UI sidebar
        var html = hero +
          UI.row('Explore from your library', 'album', r[0].slice(5), { key: 'random', more: 'goto-albums-random' }) +
          UI.row('Recently added', 'album', r[2], { key: 'newest', more: 'goto-albums-newest' }) +
          UI.row('Recently played', 'album', r[1], { key: 'recent', more: 'goto-albums-recent' }) +
          UI.row('Most played', 'album', r[3], { key: 'frequent', more: 'goto-albums-frequent' });
        if (!r[0].length && !r[2].length) html = pageHead('Home') + UI.empty('Your library looks empty. Check the server connection in Settings.');
        setView('<div class="page home">' + html + '</div>');
        App.startHero();
      });
    },

    albums: function (p, ctx) {
      var pr = prefs('albums', p);
      setView('<div class="page">' + pageHead('Albums', '', headActions(controls('albums', pr) + SAVE_COL('albums')), false, PLAY_ALL) + '<div id="albums-grid-wrap">' + UI.loading() + '</div></div>');
      return albumList('albums', pr, {}, ctx);
    },

    artists: function (p, ctx) {
      var pr = prefs('artists', p);
      setView('<div class="page">' + pageHead('Artists', '', headActions(controls('artists', pr)), false, PLAY_ALL) + '<div id="artists-wrap">' + UI.loading() + '</div></div>');
      return artistList(pr, ctx);
    },

    tracks: function (p, ctx) {
      var pr = prefs('tracks', p);
      setView('<div class="page">' + pageHead('Tracks', '', headActions(controls('tracks', pr) + SAVE_COL('tracks')), false, PLAY_ALL) +
        '<div id="tracks-wrap">' + UI.loading() + '</div></div>');
      return trackList('tracks', pr, {}, ctx);
    },

    playlists: function (p, ctx) {
      var pr = prefs('playlists', p);
      setView('<div class="page">' + pageHead('Playlists', '', headActions(controls('playlists', pr))) + UI.loading() + '</div>');
      return playlistsWithSmart().then(function (list) {
        if (!ctx.alive()) return;
        list = Filters.applyLocal('playlists', list, pr.filters);
        if (pr.sort === 'changed') { list.sort(function (a, b) { return String(a.changed || '').localeCompare(String(b.changed || '')); }); if (pr.dir === 'desc') list.reverse(); }
        else sortItems(list, pr, pr.sort === 'tracks' ? function (x) { return x.songCount; } : function (x) { return x.duration; });
        setView('<div class="page">' + pageHead('Playlists', UI.plural(list.length, 'playlist'), headActions(controls('playlists', pr))) +
          (list.length ? UI.collection('playlist', list, 'playlists', pr.view) : noneMsg(pr, 'playlists')) + '</div>');
      });
    },

    genres: function (p, ctx) {
      var pr = prefs('genres', p);
      setView('<div class="page">' + pageHead('Genres', '', headActions(controls('genres', pr))) + UI.loading() + '</div>');
      return API.genreList().then(function (list) {
        if (!ctx.alive()) return;
        sortItems(list, pr, pr.sort === 'albums' ? function (g) { return g.albumCount; } : function (g) { return g.songCount; });
        setView('<div class="page">' + pageHead('Genres', UI.plural(list.length, 'genre'), headActions(controls('genres', pr))) +
          (list.length ? UI.collection('genre', list, 'genres', pr.view) : noneMsg(pr, 'genres')) + '</div>');
      });
    },

    genre: function (p, ctx) {
      var tab = p.tab === 'tracks' ? 'tracks' : 'albums', page = 'genre-' + tab, pr = prefs(page, p);
      var tabs = '<div class="tabs-row" data-group="genre-tabs" data-restore>' +
        '<button class="tab f' + (tab === 'albums' ? ' on' : '') + '" tabindex="-1" data-act="genre-tab" data-v="albums">Albums</button>' +
        '<button class="tab f' + (tab === 'tracks' ? ' on' : '') + '" tabindex="-1" data-act="genre-tab" data-v="tracks">Tracks</button></div>';
      setView('<div class="page">' + pageHead(p.name, '', headActions(controls(page, pr) + SAVE_COL(page)), true, PLAY_ALL) + tabs +
        '<div id="' + (tab === 'albums' ? 'albums-grid-wrap' : 'tracks-wrap') + '">' + UI.loading() + '</div></div>');
      return genreId(p.name).then(function (gid) {
        if (!ctx.alive()) return;
        if (!gid) { $(tab === 'albums' ? '#albums-grid-wrap' : '#tracks-wrap').innerHTML = UI.empty('Could not find this genre on the server'); return; }
        return tab === 'albums' ? albumList(page, pr, { genre_id: gid }, ctx) : trackList(page, pr, { genre_id: gid }, ctx);
      });
    },

    folders: function (p, ctx) {
      var trail = p.trail || [];
      var sub = '<span class="crumbs">' + ['Folders'].concat(trail).map(esc).join(' <span class="dot">/</span> ') + '</span>';
      setView('<div class="page">' + pageHead(p.name || 'Folders', sub, '', !!p.id) + UI.loading() + '</div>');
      return (p.id ? API.musicDirectory(p.id) : API.musicFolders()).then(function (r) {
        if (!ctx.alive()) return;
        App.ctxFolder = p.id ? { id: p.id, name: p.name } : null;
        var acts = p.id ? headActions('<button class="pill f primary" tabindex="-1" data-act="folder-play">' + icon('play') + 'Play</button>') : '';
        var html = '';
        if (r.dirs.length) html += UI.collection('folder', r.dirs, 'folders', 'list');
        if (r.songs.length) html += '<section class="sec"><h2>Tracks</h2>' + UI.trackTable(r.songs) + '</section>';
        if (!html) html = UI.empty('This folder is empty');
        setView('<div class="page">' + pageHead(p.name || 'Folders', sub, acts, !!p.id) + html + '</div>');
      });
    },

    radio: function (p, ctx) {
      setView('<div class="page">' + pageHead('Radio') + UI.loading() + '</div>');
      return API.radioStations().then(function (list) {
        if (!ctx.alive()) return;
        list.sort(byName);
        setView('<div class="page">' + pageHead('Radio', UI.plural(list.length, 'station')) +
          (list.length ? UI.collection('radio', list, 'radio', 'list') : UI.empty('No radio stations yet. They are added in Navidrome\'s web interface.')) + '</div>');
        UI.markPlaying();
      });
    },

    // Favorites: the Albums / Artists / Tracks lists with "favorites only" fixed on, one tab at a time
    favorites: function (p, ctx) {
      var saved; try { saved = localStorage.getItem('teledrome.favtab'); } catch (e) {}
      var tab = p.tab || saved || 'albums'; if (['albums', 'artists', 'tracks'].indexOf(tab) < 0) tab = 'albums';
      var page = 'fav-' + tab, pr = prefs(page, p), fixed = { starred: 'true' };
      var tabs = '<div class="tabs-row" data-group="fav-tabs" data-restore>' + [['albums', 'Albums'], ['artists', 'Artists'], ['tracks', 'Tracks']].map(function (t) {
        return '<button class="tab f' + (tab === t[0] ? ' on' : '') + '" tabindex="-1" data-act="fav-tab" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';
      var wrap = tab === 'albums' ? 'albums-grid-wrap' : tab === 'artists' ? 'artists-wrap' : 'tracks-wrap';
      setView('<div class="page">' + pageHead('Favorites', '', headActions(controls(page, pr)), false, PLAY_ALL) + tabs + '<div id="' + wrap + '">' + UI.loading() + '</div></div>');
      return tab === 'albums' ? albumList(page, pr, fixed, ctx) : tab === 'artists' ? artistList(pr, ctx, page, fixed) : trackList(page, pr, fixed, ctx);
    },

    // like Favorites, with rated items only (unrated ones don't appear), best first
    toprated: function (p, ctx) {
      var saved; try { saved = localStorage.getItem('teledrome.toptab'); } catch (e) {}
      var tab = p.tab || saved || 'albums'; if (['albums', 'artists', 'tracks'].indexOf(tab) < 0) tab = 'albums';
      var page = 'top-' + tab, pr = prefs(page, p), fixed = { has_rating: 'true' };
      var tabs = '<div class="tabs-row" data-group="top-tabs" data-restore>' + [['albums', 'Albums'], ['artists', 'Artists'], ['tracks', 'Tracks']].map(function (t) {
        return '<button class="tab f' + (tab === t[0] ? ' on' : '') + '" tabindex="-1" data-act="top-tab" data-v="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div>';
      var wrap = tab === 'albums' ? 'albums-grid-wrap' : tab === 'artists' ? 'artists-wrap' : 'tracks-wrap';
      setView('<div class="page">' + pageHead('Top rated', '', headActions(controls(page, pr)), false, PLAY_ALL) + tabs + '<div id="' + wrap + '">' + UI.loading() + '</div></div>');
      return tab === 'albums' ? albumList(page, pr, fixed, ctx) : tab === 'artists' ? artistList(pr, ctx, page, fixed) : trackList(page, pr, fixed, ctx);
    },

    search: function (p, ctx) {
      setView('<div class="page">' + pageHead('Search') +
        '<div class="search-box" data-group="search"><span class="search-ic">' + icon('search') + '</span>' +
        '<input id="q" class="f" tabindex="-1" type="text" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Artists, albums, tracks..." value="' + esc(p.q || '') + '"></div>' +
        '<div id="results"></div></div>');
      var input = $('#q'), timer;
      function run() {
        if (!ctx.alive()) return; // left the page before the delayed search ran
        var q = input.value.trim();
        App.replaceParams({ q: q });
        if (!q) { $('#results').innerHTML = ''; return; }
        $('#results').innerHTML = UI.loading();
        API.search(q).then(function (r) {
          if (!ctx.alive() || input.value.trim() !== q) return;
          var html = UI.row('Artists', 'artist', r.artists, { key: 's-artists' }) + UI.row('Albums', 'album', r.albums, { key: 's-albums' });
          if (r.songs.length) html += '<section class="sec"><h2>Tracks</h2>' + UI.trackTable(r.songs) + '</section>';
          $('#results').innerHTML = html || UI.empty('No results for "' + q + '"');
        }).catch(function (e) { if (ctx.alive()) $('#results').innerHTML = UI.empty(e.message); });
      }
      input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 450); });
      input.addEventListener('submit-input', function () { clearTimeout(timer); run(); input.blur(); var f = $('#results .f'); if (f) Nav.focus(f); });
      if (p.q) run();
      ctx.focusFirst = function () { Nav.focus(input); };
      return Promise.resolve();
    },

    album: function (p, ctx) {
      setView(UI.loading());
      return API.album(p.id).then(function (a) {
        if (!ctx.alive()) return;
        var songs = a.song || [];
        App.ctxSongs = songs; App.ctxItem = a;
        var discs = {};
        songs.forEach(function (s) { discs[s.discNumber || 1] = 1; });
        var multi = Object.keys(discs).length > 1;
        // disc subtitles (DISCSUBTITLE / TSST tags), sent by Navidrome as OpenSubsonic discTitles: "Disc 2 - Live"
        var discTitle = {};
        (a.discTitles || []).forEach(function (t) { if (t.title) discTitle[t.disc] = t.title; });
        // album name, then the artist on its own (bigger) row, then the info, then the stars on their own row (easier D-pad)
        var sub = UI.artistLinks(a.artist, a.artists, a.artistId);
        // year range when the tracks span several years (as Navidrome's own album header), from the track tags;
        // with an original year (remasters, reissues) that one comes first, then the release year(s): "1994 • Released 2011"
        var ys = songs.map(function (t) { return t.year; }).filter(Boolean), y0 = ys.length ? Math.min.apply(null, ys) : 0, y1 = ys.length ? Math.max.apply(null, ys) : 0;
        var yr = y0 && y1 > y0 ? y0 + ' - ' + y1 : (y1 || a.year);
        var orig = a.originalReleaseDate && a.originalReleaseDate.year;
        var years = orig && y1 && (orig < y0 || orig > y1) ? [orig, 'Released ' + yr] : [yr];
        // the release type (RELEASETYPE tag, Album when untagged) leads the info line instead of a label above the title
        var meta = [releaseLabel(a)].concat(years).concat([a.genre, UI.plural(a.songCount || songs.length, 'track'), UI.longDur(a.duration)]).filter(Boolean).map(function (x, i) { return (i ? '<span class="dot">•</span>' : '') + '<span>' + esc(x) + '</span>'; }).join('');
        var body = '';
        if (multi) {
          Object.keys(discs).sort(function (x, y) { return x - y; }).forEach(function (d) {
            var ds = songs.filter(function (s) { return (s.discNumber || 1) == d; });
            body += '<div class="disc">' + icon('disc-3') + ' Disc ' + d + (discTitle[d] ? ' - ' + esc(discTitle[d]) : '') + '</div>' + UI.trackTable(ds, { extra: ['plays', 'last'], noAlbum: true, noCover: true, numbers: 'track', genre: true });
          });
        } else body = UI.trackTable(songs, { extra: ['plays', 'last'], noAlbum: true, noCover: true, numbers: 'track', genre: true });
        setView('<div class="page detail">' + detailHeader({
          top: true, title: a.name, cover: a.coverArt || a.id, sub: sub, meta: meta, rate: UI.rateBtn('album', a),
          // record label (RECORDLABEL / LABEL / PUBLISHER / TPUB tags), sent by Navidrome as OpenSubsonic recordLabels
          label: (a.recordLabels || []).map(function (l) { return l && l.name; }).filter(Boolean).join(', '),
          desc: '<div class="dh-desc" id="adesc" hidden></div>',
          playAct: 'play-ctx', nextAct: 'next-ctx', lastAct: 'last-ctx', starAct: 'star-album', starred: !!a.starred
        }) + '<div class="detail-body">' + body + '</div><div id="more-by"></div></div>');
        // album description (Navidrome's album notes, getAlbumInfo2): 2 lines, More opens it in place and pushes the tracks down
        API.albumInfo(a.id).then(function (info) {
          var el = $('#adesc');
          if (!ctx.alive() || !el || !info.notes) return;
          var d = document.createElement('div'); d.innerHTML = String(info.notes).replace(/<br\s*\/?>|<\/p>/gi, '\n');
          var txt = (d.textContent || '').replace(/\s*Read more on Last\.fm.*$/i, '').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
          if (!txt) return;
          el.textContent = txt; el.hidden = false;
          if (el.scrollHeight > el.clientHeight + 2) el.insertAdjacentHTML('afterend', '<button class="meta-link more-btn f" tabindex="-1" data-act="desc-more">More</button>');
        });
        API.artist(a.artistId).then(function (ar) {
          if (!ctx.alive() || !ar) return;
          var others = (ar.album || []).filter(function (x) { return x.id !== a.id; });
          if (others.length) $('#more-by').innerHTML = UI.row('More from ' + ar.name, 'album', others, { key: 'more-by' });
        }).catch(function () {});
      });
    },

    playlist: function (p, ctx) {
      setView(UI.loading());
      var smartIds = {};
      return API.ndSmartPlaylists().catch(function () { return {}; }).then(function (ids) {
        smartIds = ids;
        return API.playlist(p.id);
      }).then(function (pl) {
        if (!ctx.alive()) return;
        var songs = pl.entry || [];
        App.ctxSongs = songs; App.ctxItem = pl;
        var meta = [pl.owner, UI.plural(pl.songCount || songs.length, 'track'), UI.longDur(pl.duration)].filter(Boolean).map(function (x, i) {
          return (i ? '<span class="dot">•</span>' : '') + '<span>' + esc(x) + '</span>';
        }).join('') + (pl.comment ? '<div class="dh-desc">' + esc(pl.comment) + '</div>' : '');
        setView('<div class="page detail">' + detailHeader({
          kind: smartIds[pl.id] ? 'Smart playlist' : 'Playlist', title: pl.name, cover: pl.coverArt || pl.id, meta: meta,
          playAct: 'play-ctx', nextAct: 'next-ctx', lastAct: 'last-ctx'
        }) + '<div class="detail-body">' + (songs.length ? UI.trackTable(songs) : UI.empty('This playlist is empty')) + '</div></div>');
      });
    },

    artist: function (p, ctx) {
      setView(UI.loading());
      return API.artist(p.id).then(function (ar) {
        if (!ctx.alive()) return;
        App.ctxItem = ar; App.ctxSongs = null;
        var meta = '<span>' + UI.plural(ar.albumCount || (ar.album || []).length, 'album') + '</span>' + UI.rateBtn('artist', ar);
        setView('<div class="page detail">' + detailHeader({
          kind: 'Artist', top: true, title: ar.name, cover: ar.coverArt || ar.id, round: true, meta: meta + '<div class="dh-desc" id="bio"></div>',
          playAct: 'play-artist', nextAct: 'next-artist', lastAct: 'last-artist', starAct: 'star-artist', starred: !!ar.starred
        }) + '<div class="detail-body"><div id="top-tracks"></div><div id="fav-tracks"></div><div id="releases">' + UI.loading() + '</div><div id="similar"></div></div></div>');
        API.artistTopTracks(ar.id).then(function (top) {
          if (!ctx.alive() || !top.length) return;
          $('#top-tracks').innerHTML = '<section class="sec"><h2>Top tracks</h2>' + UI.trackTable(top) + '</section>';
        });
        // hearted and / or rated, following Settings > Stars / Hearts; both hidden: no section
        var hearts = !document.body.classList.contains('no-hearts'), stars = !document.body.classList.contains('no-stars');
        if (hearts || stars) API.artistFavTracks(ar.id, hearts, stars).then(function (fav) {
          if (!ctx.alive() || !fav.length) return;
          $('#fav-tracks').innerHTML = '<section class="sec"><h2>Favorite tracks</h2>' + UI.trackTable(fav) + '</section>';
        });
        API.artistAlbums(ar.id).catch(function () { return ar.album || []; }).then(function (albums) {
          if (!ctx.alive()) return;
          var g = {};
          albums.forEach(function (a) { var k = releaseGroup(a, ar.id); (g[k] = g[k] || []).push(a); });
          $('#releases').innerHTML = GROUP_ORDER.filter(function (k) { return g[k]; }).map(function (k) {
            return UI.row(GROUP_NAME[k], 'album', g[k], { key: 'rel-' + k });
          }).join('');
        });
        API.artistInfo(ar.id).then(function (info) {
          if (!ctx.alive()) return;
          if (info.biography) {
            var d = document.createElement('div'); d.innerHTML = info.biography.replace(/<br\s*\/?>|<\/p>/gi, '\n'); // keep paragraph breaks for More
            var txt = (d.textContent || '').replace(/\s*Read more on Last\.fm.*$/i, '').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
            var bio = $('#bio');
            if (txt && bio) {
              bio.textContent = txt;
              // longer than the 3 visible lines: More opens it in place, like the album description
              if (bio.scrollHeight > bio.clientHeight + 2) bio.insertAdjacentHTML('afterend', '<button class="meta-link more-btn f" tabindex="-1" data-act="desc-more">More</button>');
            }
          }
          var sim = (info.similarArtist || []).filter(function (x) { return x.id; });
          if (sim.length) $('#similar').innerHTML = UI.row('Related artists', 'artist', sim, { key: 'similar' });
        });
      });
    },

    settings: function (p, ctx) {
      var s = App.settings;
      // an icon as it is, not swapped by the Queue icons setting (the chips show both pairs)
      function raw(n) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[n] + '</svg>'; }
      function opt(key, val, label) {
        return '<button class="chip f' + (String(s[key]) === String(val) ? ' on' : '') + '" tabindex="-1" data-act="set" data-k="' + key + '" data-v="' + val + '">' + esc(label) + '</button>';
      }
      var accents = [['', 'Theme default'], ['#3574fc', 'Blue'], ['#8b5cf6', 'Violet'], ['#e64980', 'Pink'], ['#f76707', 'Orange'], ['#40c057', 'Green'], ['#15aabf', 'Cyan'], ['#d8d8d8', 'White']];
      var themes = '<div class="theme-grid" data-group="set-t">' + THEMES.map(function (t) {
        var c = t.c;
        return '<button class="theme f' + (s.theme === t.id ? ' on' : '') + '" tabindex="-1" data-act="set" data-k="theme" data-v="' + t.id + '">' +
          '<div class="theme-pv" style="background:' + c.bg + '"><div class="s" style="background:' + c.side + '"></div>' +
          '<div class="m"><i style="background:' + c.text + ';width:70%"></i><i style="background:' + c.text3 + ';width:45%"></i><b style="background:' + t.accent + '"></b></div>' +
          '<div style="background:' + c.side + ';border-top:1px solid ' + c.border + '"></div></div>' +
          '<div class="theme-name"><span>' + esc(t.name) + '</span>' + icon('check') + '</div></button>';
      }).join('') + '</div>';
      setView('<div class="page settings">' + pageHead('Settings') +
        '<section class="set"><h3>Theme</h3>' + themes + '</section>' +
        '<section class="set"><h3>Accounts</h3><div class="muted small">Each account is a user on a Navidrome server, on the same server or different ones. Teledrome opens with the account used last.</div><div class="acct-list">' +
        API.accounts().map(function (a) {
          var cur = API.cfg && a.id === API.cfg.id;
          return '<div class="set-row acct' + (cur ? ' cur' : '') + '" data-group="acct-' + a.id + '"><div class="set-info"><div>' + esc(a.user) + '</div><div class="muted">' + esc(a.server) + '</div></div>' +
            (cur ? '<span class="acct-on">' + icon('check') + 'In use</span>' : '<button class="pill f" tabindex="-1" data-act="acct-switch" data-v="' + a.id + '">' + icon('log-in') + 'Switch</button>') +
            '<button class="pill f" tabindex="-1" data-act="acct-remove" data-v="' + a.id + '">' + icon(cur ? 'log-out' : 'trash-2') + (cur ? 'Sign out' : 'Remove') + '</button></div>';
        }).join('') + '</div><div class="chips"><button class="pill f" tabindex="-1" data-act="acct-add">' + icon('plus') + 'Add account</button></div></section>' +
        '<section class="set" id="set-libs" hidden></section>' +
        '<section class="set"><h3>Streaming quality</h3><div class="chips" data-group="set-q">' +
        opt('maxBitRate', 0, 'Original') + opt('maxBitRate', 320, '320 kbps') + opt('maxBitRate', 256, '256 kbps') + opt('maxBitRate', 192, '192 kbps') + opt('maxBitRate', 128, '128 kbps') + '</div></section>' +
        '<section class="set"><h3>Transcode format</h3><div class="muted small">Used when a bitrate limit is set or the TV cannot play the original file.</div><div class="chips" data-group="set-f">' +
        opt('format', 'raw', 'Server default') + opt('format', 'mp3', 'MP3') + opt('format', 'opus', 'Opus') + opt('format', 'aac', 'AAC') + '</div></section>' +
        '<section class="set"><h3>Scrobbling</h3><div class="chips" data-group="set-s">' + opt('scrobble', true, 'On') + opt('scrobble', false, 'Off') + '</div></section>' +
        '<section class="set"><h3>Sidebar</h3>' +
        '<div class="set-sub">Entries and order</div><div class="nav-order">' + App.navAll().map(function (e, i, all) {
          var n = e.item;
          // eye before the arrows: shown (accent eye) / hidden (grey eye with a slash); Home, Search, Albums, Artists, Tracks,
          // Playlists are always shown: no eye, just its room, so the arrows line up
          var eye = e.optional ? '<button class="ib f vis' + (e.shown ? ' on' : '') + '" tabindex="-1" data-act="nav-show" data-v="' + n[0] + '" title="' + (e.shown ? 'Hide' : 'Show') + '">' + icon(e.shown ? 'eye' : 'eye-off') + '</button>' : '<span class="vis-none"></span>';
          return '<div class="no-row' + (e.shown ? '' : ' off') + '" data-group="no-' + n[0] + '">' + icon(n[1]) + '<span>' + esc(n[2]) + '</span>' + eye +
            '<button class="ib f" tabindex="-1" data-act="nav-move" data-v="' + n[0] + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '>' + icon('chevron-up') + '</button>' +
            '<button class="ib f" tabindex="-1" data-act="nav-move" data-v="' + n[0] + '" data-d="1"' + (i === all.length - 1 ? ' disabled' : '') + '>' + icon('chevron-down') + '</button></div>';
        }).join('') + '</div>' +
        '<div class="chips"><button class="pill f" tabindex="-1" data-act="nav-reset">Reset to default order</button></div></section>' +
        '<section class="set"><h3>Ratings and favorites</h3><div class="muted small">Hides them from view only. Ratings and favorites still work, and you can still sort and filter by them.</div>' +
        '<div class="set-sub">Stars</div><div class="chips" data-group="set-st">' + opt('showStars', true, 'Show') + opt('showStars', false, 'Hide') + '</div>' +
        '<div class="set-sub">Hearts</div><div class="chips" data-group="set-he">' + opt('showHearts', true, 'Show') + opt('showHearts', false, 'Hide') + '</div></section>' +
        // Play next / Add to queue icons everywhere: ours (default) or Feishin's; each chip shows its pair
        '<section class="set"><h3>Queue icons</h3><div class="muted small">Icons for Play next and Add to queue, everywhere in the app.</div><div class="chips" data-group="set-qi">' +
        [['teledrome', 'Teledrome', 'queue-next', 'queue-last'], ['feishin', 'Feishin', 'fs-next', 'fs-last']].map(function (o) {
          return '<button class="chip f' + ((s.queueIcons || 'teledrome') === o[0] ? ' on' : '') + '" tabindex="-1" data-act="set" data-k="queueIcons" data-v="' + o[0] + '"><span class="qi-pair">' + raw(o[2]) + raw(o[3]) + '</span>' + o[1] + '</button>';
        }).join('') + '</div></section>' +
        '<section class="set"><h3>Accent color</h3><div class="chips" data-group="set-a">' + accents.map(function (a) {
          return '<button class="chip swatch f' + ((s.accent || '') === a[0] ? ' on' : '') + '" tabindex="-1" data-act="set" data-k="accent" data-v="' + a[0] + '"><i style="background:' + (a[0] || 'conic-gradient(#3574fc, #bd93f9, #fabd2f, #88c0d0, #3574fc)') + '"></i>' + a[1] + '</button>';
        }).join('') + '</div></section>' +
        '<section class="set"><h3>Remote shortcuts</h3><div class="keys">' +
        '<div><b>Red</b> play / pause</div><div><b>Blue</b> open now playing</div>' +
        '<div><b>Green</b> play focused item next</div><div><b>Yellow</b> add focused item to the end of the queue</div>' +
        '<div><b>CH +/-</b> tap: next / previous track</div><div><b>CH +/-</b> hold: fast forward / rewind</div></div></section>' +
        '<div class="muted small about">Teledrome ' + App.version + ' • Navidrome client for LG webOS</div></div>');
      // Libraries: only when the user can see more than one
      return API.libraries().then(function (list) {
        var box = $('#set-libs'); if (!ctx.alive() || !box || list.length < 2) return;
        var sel = API.libs;
        box.hidden = false;
        // like Navidrome and Feishin: "None" = no library filter, so all of the user's libraries
        box.innerHTML = '<h3>Libraries</h3><div class="muted small">Albums, artists, tracks, Home, search and favorites only show music from the picked libraries. None picked: all of them.</div>' +
          '<div class="chips" data-group="set-lib"><button class="chip f' + (sel ? '' : ' on') + '" tabindex="-1" data-act="lib-all">None</button>' +
          list.map(function (l) {
            return '<button class="chip f' + (sel && sel.indexOf(l.id) >= 0 ? ' on' : '') + '" tabindex="-1" data-act="lib-toggle" data-v="' + esc(l.id) + '">' + esc(l.name) + '</button>';
          }).join('') + '</div>';
      }).catch(function () {});
    }
  };

  function setSub(text) {
    var head = $('.page-head .ph-t > div:last-child'); if (!head) return;
    var sub = head.querySelector('.page-sub');
    if (!sub) { head.insertAdjacentHTML('beforeend', '<div class="page-sub"></div>'); sub = head.querySelector('.page-sub'); }
    sub.textContent = text;
  }

  function playlistsWithSmart() {
    return Promise.all([API.playlists(), API.ndPlaylists().catch(function () { return []; })])
      .then(function (r) {
        var nd = {};
        r[1].forEach(function (p) { nd[p.id] = p; });
        r[0].forEach(function (p) { p.smart = !!(nd[p.id] || {}).rules; });
        return r[0];
      });
  }


  views.playlistsWithSmart = playlistsWithSmart;
  views.SORTS = SORTS;
  views.prefs = prefs;
  views.savePrefs = savePrefs;
  views.resetCol = function () { curCol = null; };
  views.listQuery = function () { return listQuery; };
  views.colSub = colSub;
  views.impliedFor = impliedFor;
  return views;
})();
