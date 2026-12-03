/* Rendering helpers shared by views */
var UI = (function () {
  var lists = {}, listSeq = 0;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function dur(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function longDur(sec) {
    sec = Math.floor(sec || 0);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    return h ? h + ' hr ' + m + ' min' : m + ' min';
  }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  function register(items) { var id = 'l' + (++listSeq); lists[id] = items; return id; }
  function list(id) { return lists[id] || []; }
  function resetLists() { lists = {}; }

  function img(id, size, cls) {
    var src = id ? API.coverUrl(id, size) : '';
    return '<div class="ph ' + (cls || '') + '">' + icon('music', 'ph-ic') +
      (src ? '<img loading="lazy" decoding="async" src="' + esc(src) + '" onerror="this.remove()">' : '') + '</div>';
  }

  // Artist images. With no artist image Navidrome sends its own placeholder (a light grey square with a white star,
  // always 300 x 300, never resized), far too bright on dark themes. Artist images are never asked at 300, so an image
  // that comes back exactly 300 x 300 is that placeholder: drop it and keep our own themed one (person icon).
  function artistImg(id, size, cls) {
    if (size === 300) size = 320;
    var src = id ? API.coverUrl(id, size) : '';
    return '<div class="ph ' + (cls || '') + '">' + icon('user', 'ph-ic') +
      (src ? '<img class="chk" loading="lazy" decoding="async" src="' + esc(src) + '" onload="UI.artPh(this)" onerror="this.remove()">' : '') + '</div>';
  }
  function artPh(im) {
    if (im.naturalWidth !== 300 || im.naturalHeight !== 300) { im.classList.remove('chk'); return; }
    var head = im.closest('.detail-head'), bg = head && head.querySelector('.dh-bg');
    if (bg) bg.remove(); // the artist page's blurred background is the same placeholder
    im.remove();
  }

  // internet radio station artwork (uploaded in Navidrome's web UI); the radio icon when there is none
  function radioArt(st, size, cls) {
    var src = st && st.coverArt ? API.coverUrl(st.coverArt, size) : '';
    return '<div class="ph fold ' + (cls || '') + '">' + icon('radio') +
      (src ? '<img loading="lazy" decoding="async" src="' + esc(src) + '" onerror="this.remove()">' : '') + '</div>';
  }

  // play buttons over the cover, shown only while the Magic Remote pointer is on the card
  var CARD_ACTS = '<div class="card-acts"><span class="ca" data-act="card-next" title="Play next">' + icon('queue-next') + '</span><span class="ca big" data-act="card-play" title="Play">' + icon('play') + '</span><span class="ca" data-act="card-last" title="Add to queue">' + icon('queue-last') + '</span></div>';
  function albumCard(a, lid, i) {
    var sub = [a.artist, a.year].filter(Boolean).join(' • ');
    return '<div class="card f" tabindex="-1" data-act="open-album" data-id="' + esc(a.id) + '" data-play="album" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art">' + img(a.coverArt || a.id, 300) + CARD_ACTS + '</div>' +
      '<div class="card-title">' + esc(a.name || a.title) + '</div>' +
      '<div class="card-sub">' + esc(sub) + '</div></div>';
  }
  function artistCard(a, lid, i) {
    return '<div class="card artist f" tabindex="-1" data-act="open-artist" data-id="' + esc(a.id) + '" data-play="artist" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art round">' + artistImg(a.coverArt || a.id, 300, 'round') + CARD_ACTS + '</div>' +
      '<div class="card-title">' + esc(a.name) + '</div>' +
      '<div class="card-sub">' + (a.albumCount != null ? plural(a.albumCount, 'album') : 'Artist') + '</div></div>';
  }
  function playlistCard(p, lid, i) {
    return '<div class="card f" tabindex="-1" data-act="open-playlist" data-id="' + esc(p.id) + '" data-play="playlist" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art">' + img(p.coverArt || p.id, 300) + (p.smart ? '<div class="smart-badge">' + icon('sparkles') + '</div>' : '') + CARD_ACTS + '</div>' +
      '<div class="card-title">' + esc(p.name) + '</div>' +
      '<div class="card-sub">' + (p.smart ? 'Smart playlist • ' : '') + plural(p.songCount || 0, 'track') + (p.owner && !p.smart ? ' • ' + esc(p.owner) : '') + '</div></div>';
  }
  // a single track as a card (Home: Top rated tracks): its album cover, then title and artist; selecting it plays only that track
  function songCard(s, lid, i) {
    return '<div class="card f" tabindex="-1" data-act="play-track" data-play="song" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art">' + img(s.coverArt || s.albumId, 300) + CARD_ACTS + '</div>' +
      '<div class="card-title">' + esc(s.title) + '</div>' +
      '<div class="card-sub">' + esc(s.artist || '') + '</div></div>';
  }
  function cards(kind, items) {
    var lid = register(items);
    var fn = cardFn(kind);
    return items.map(function (x, i) { return fn(x, lid, i); }).join('');
  }

  function row(title, kind, items, opts) {
    opts = opts || {};
    if (!items || !items.length) return '';
    /* "View all" is a last tile at the end of the row. Arrows at both ends scroll the row with the pointer. */
    return '<section class="row">' +
      '<div class="row-head"><h2>' + esc(title) + '</h2>' +
      '</div>' +
      '<div class="hs-wrap"><div class="hs-arrow l" data-d="-1"></div>' +
      '<div class="hscroll" data-group="row-' + esc(opts.key || title) + '" data-restore>' + cards(kind, items) +
      (opts.more ? '<button class="card more-tile f" tabindex="-1" data-act="' + opts.more + '"><div class="card-art more-art">' + icon('chevron-right') + '<span>View all</span></div></button>' : '') +
      '</div><div class="hs-arrow r" data-d="1"></div></div></section>';
  }

  function cardFn(kind) { return kind === 'artist' ? artistCard : kind === 'playlist' ? playlistCard : kind === 'song' ? songCard : albumCard; }
  function grid(kind, items, gid, opts) {
    var virt = opts && opts.virtual || items.length > VIRTUAL_MIN;
    if (!virt) return '<div class="grid" id="' + (gid || '') + '" data-group="grid-' + (gid || 'x') + '">' + cards(kind, items) + '</div>';
    var lid = register(items), fn = cardFn(kind), first = '';
    // draw a first batch so card size and column count can be measured, then only what's near the screen
    for (var i = 0; i < Math.min(items.length, 30); i++) first += fn(items[i], lid, i);
    return '<div class="grid" id="' + (gid || '') + '" data-virtual data-kind="' + kind + '" data-list="' + lid + '" data-group="grid-' + (gid || 'x') + '">' + first + '</div>';
  }

  /* List view for albums, artists, playlists and genres (columns to be decided later) */
  var ITEM_COLS = {
    album: [['Year', '120px', function (a) { return a.year || ''; }], ['Tracks', '120px', function (a) { return a.songCount != null ? a.songCount : ''; }], ['Duration', '130px', function (a) { return a.duration ? longDur(a.duration) : ''; }]],
    artist: [['Albums', '140px', function (a) { return a.albumCount != null ? a.albumCount : ''; }]],
    playlist: [['Tracks', '120px', function (p) { return p.songCount != null ? p.songCount : ''; }], ['Duration', '150px', function (p) { return p.duration ? longDur(p.duration) : ''; }]],
    genre: [['Albums', '140px', function (g) { return g.albumCount || 0; }], ['Tracks', '140px', function (g) { return g.songCount || 0; }]],
    folder: [],
    radio: [['Website', '460px', function (r) { return hostOf(r.homePageUrl); }]]
  };
  var ITEM_ACT = { album: 'open-album', artist: 'open-artist', playlist: 'open-playlist', genre: 'open-genre', folder: 'open-folder', radio: 'play-radio' };
  function hostOf(u) { var m = /^[a-z]+:\/\/([^\/?#]+)/i.exec(u || ''); return m ? m[1].replace(/^www\./, '') : ''; }
  var RATED = { album: 1, artist: 1 };
  function itemCols(kind) { return '70px minmax(0, 1fr) ' + ITEM_COLS[kind].map(function (c) { return c[1]; }).join(' ') + (kind === 'folder' ? ' 40px' : ''); }
  function itemRow(kind, x, lid, i) {
    var sub = kind === 'album' ? x.artist : kind === 'playlist' ? (x.smart ? 'Smart playlist' : x.owner) : '';
    var thumb = kind === 'genre' ? '<div class="ph tiny g-sw" style="--h:' + (Math.abs(hashStr(x.name)) % 360) + '"></div>'
      : kind === 'folder' ? '<div class="ph tiny fold">' + icon('folder') + '</div>'
      : kind === 'radio' ? radioArt(x, 100, 'tiny')
      : kind === 'artist' ? artistImg(x.coverArt || x.id, 100, 'tiny round')
      : img(x.coverArt || x.id, 100, 'tiny');
    var dl = ' data-list="' + lid + '" data-i="' + i + '"';
    return '<div class="ir"><div class="ir-main f" tabindex="-1" style="grid-template-columns:' + itemCols(kind) + '" data-act="' + ITEM_ACT[kind] + '"' +
      (kind !== 'genre' ? ' data-id="' + esc(x.id) + '"' : '') + (kind !== 'genre' && kind !== 'radio' ? ' data-play="' + kind + '"' : '') + ' data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="c-n">' + (i + 1) + '</div>' +
      '<div class="c-t">' + thumb + '<div class="tt-txt"><div class="t1">' + (x.smart ? icon('sparkles', 'smart-ic') + ' ' : '') + esc(x.name || x.title) + '</div>' +
      (sub ? '<div class="t2">' + esc(sub) + '</div>' : '') + '</div></div>' +
      ITEM_COLS[kind].map(function (c) { var v = c[2](x); return '<div class="c-i">' + (v && v.html ? v.html : esc(v)) + '</div>'; }).join('') +
      (kind === 'folder' ? icon('chevron-right', 'fl-go') : '') +
      // albums / artists in list view: stars and heart, like track rows
      '</div>' + (RATED[kind] ? '<div class="ir-x">' + rateBtn(kind, x, dl) +
      '<button class="ib f fav' + (x.starred ? ' on' : '') + '" tabindex="-1" data-act="star-item" data-kind="' + kind + '"' + dl + '>' + icon('heart') + '</button></div>' : '') + '</div>';
  }
  function itemTable(kind, items, id, opts) {
    var lid = register(items);
    var virt = opts && opts.virtual || items.length > VIRTUAL_MIN;
    return '<div class="tt it" id="' + (id || '') + '" data-kind="' + kind + '" data-list="' + lid + '"' + (virt ? ' data-virtual' : '') + ' data-group="it-' + (id || lid) + '" data-restore>' +
      '<div class="tt-head"><div class="tt-hm" style="grid-template-columns:' + itemCols(kind) + '"><div class="c-n">#</div><div class="c-t">Name</div>' +
      ITEM_COLS[kind].map(function (c) { return '<div class="c-i">' + c[0] + '</div>'; }).join('') + (kind === 'folder' ? '<div></div>' : '') + '</div>' +
      (RATED[kind] ? '<div class="ir-x"><span class="ir-h">Rating</span></div>' : '') + '</div>' +
      '<div class="tt-body">' + (virt ? '' : items.map(function (x, i) { return itemRow(kind, x, lid, i); }).join('')) + '</div></div>';
  }
  function genreCard(g, lid, i) {
    return '<button class="genre f" tabindex="-1" style="--h:' + (Math.abs(hashStr(g.name)) % 360) + '" data-act="open-genre" data-list="' + lid + '" data-i="' + i + '">' +
      '<span class="g-name">' + esc(g.name) + '</span><span class="g-sub">' + plural(g.albumCount || 0, 'album') + ' \u2022 ' + plural(g.songCount || 0, 'track') + '</span></button>';
  }
  // grid or list of albums / artists / playlists / genres
  function collection(kind, items, id, view, opts) {
    if (view === 'list') return itemTable(kind, items, id, opts);
    if (kind !== 'genre') return grid(kind, items, id, opts);
    if (kind === 'genre') { var lid = register(items); return '<div class="genre-grid" id="' + (id || '') + '" data-group="grid-' + id + '">' + items.map(function (g, i) { return genreCard(g, lid, i); }).join('') + '</div>'; }
    return grid(kind, items, id);
  }
  function appendCollection(el, kind, items) {
    if (!el.classList.contains('it')) return appendCards(el, kind, items);
    var lid = el.getAttribute('data-list'), arr = lists[lid], start = arr.length;
    items.forEach(function (x) { arr.push(x); });
    if (el.hasAttribute('data-virtual')) return vRender(el, true);
    el.querySelector('.tt-body').insertAdjacentHTML('beforeend', items.map(function (x, k) { return itemRow(kind, x, lid, start + k); }).join(''));
  }
  function hashStr(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  /* Virtual lists (like Feishin): long tables only keep the rows near the screen in the page.
     Spacers above and below keep the scroll height right, so scrolling and remote navigation behave as if
     every row were there. Rows have a fixed height. */
  // Long lists draw only the rows near the screen. They change in chunks: BUFFER rows are kept above and below what is
  // on screen, and nothing changes until fewer than MARGIN of them are left on a side; then ~BUFFER - MARGIN rows are
  // added / removed at once. While scrolling, the position comes from plain arithmetic (fixed row height, cached
  // offset), so no layout is forced every frame. (Row-by-row updates stuttered on the TV with the hover strips.)
  var VIRTUAL_MIN = 120, BUFFER = 24, MARGIN = 8, tableOpts = {};
  function rowHeight(el) { return el.classList.contains('it') ? 84 : 76; }
  function vRender(el, force, around) {
    if (!el.isConnected) return;
    var list = lists[el.getAttribute('data-list')] || [], h = rowHeight(el), body = el.querySelector('.tt-body');
    var sc = el.closest('.np-panel') || document.getElementById('main'), st = sc.scrollTop, v = el._v;
    function measure() { el._off = body.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop; el._vh = sc.clientHeight; }
    if (el._off == null || force || around != null) measure();
    var vis = Math.ceil(el._vh / h), top = Math.floor((st - el._off) / h);
    // still enough drawn rows on both sides: nothing to do (the common case while scrolling)
    if (v && !force && around == null && v.len === list.length &&
        (top - v.first >= MARGIN || v.first === 0) && (v.last - (top + vis) >= MARGIN || v.last === list.length)) return;
    if (v && !force && around == null) { measure(); top = Math.floor((st - el._off) / h); } // about to change: re-check the offset once
    var first, last;
    if (around != null) first = around - Math.floor(vis / 2) - BUFFER;
    else first = top - BUFFER;
    first = Math.max(0, Math.min(first, list.length - 1));
    last = Math.min(list.length, first + vis + BUFFER * 2);
    // never drop the focused row (the scroll can lag behind fast remote presses)
    var a = document.activeElement, fi = a && body.contains(a) ? +a.getAttribute('data-i') : NaN;
    if (!isNaN(fi) && fi >= first - 60 && fi <= last + 60) {
      if (fi - 4 < first) first = Math.max(0, fi - 4);
      if (fi + 5 > last) last = Math.min(list.length, fi + 5);
    }
    if (v && !force && v.first === first && v.last === last && v.len === list.length) return;
    var lid = el.getAttribute('data-list'), kind = el.getAttribute('data-kind'), o = tableOpts[lid] || {}, cur = Player.current;
    function rows(a, z) { var html = ''; for (var i = a; i < z; i++) html += kind ? itemRow(kind, list[i], lid, i) : trackRow(list[i], i, lid, o, cur); return html; }
    if (!v || first >= v.last || last <= v.first) {
      // nothing in common with what's drawn: draw from scratch
      body.innerHTML = '<div class="v-pad"></div>' + rows(first, last) + '<div class="v-pad"></div>';
    } else {
      // only add and remove rows at the edges, so the focused row is never replaced
      var kids = Array.prototype.slice.call(body.children, 1, body.children.length - 1);
      kids.forEach(function (r, k) { var i = v.first + k; if (i < first || i >= last) r.remove(); });
      if (first < v.first) body.firstElementChild.insertAdjacentHTML('afterend', rows(first, v.first));
      if (last > v.last) body.lastElementChild.insertAdjacentHTML('beforebegin', rows(v.last, last));
    }
    el._v = { first: first, last: last, len: list.length };
    body.firstElementChild.style.height = first * h + 'px';
    body.lastElementChild.style.height = (list.length - last) * h + 'px';
    // new rows are drawn with the playing mark already; only a full redraw re-checks the whole page
    if (!kind && (!v || first >= v.last || last <= v.first)) markPlaying();
  }
  /* Virtual grid: rows of cards. Padding above and below stands in for the rows that aren't drawn. */
  var GRID_PAD = 6, GRID_BUF = 2;
  function gridMetrics(el) {
    if (el._m) return el._m;
    var cardsEl = el.children;
    if (!cardsEl.length) return null;
    var cols = getComputedStyle(el).gridTemplateColumns.split(' ').length || 1;
    var rowH = cardsEl.length > cols ? cardsEl[cols].offsetTop - cardsEl[0].offsetTop
      : cardsEl[0].offsetHeight + parseFloat(getComputedStyle(el).rowGap || 0);
    if (!rowH) return null;
    return (el._m = { cols: cols, rowH: rowH });
  }
  function vGrid(el, force, around) {
    if (!el.isConnected) return;
    var m = gridMetrics(el); if (!m) return;
    var list = lists[el.getAttribute('data-list')] || [], cols = m.cols, h = m.rowH;
    var sc = document.getElementById('main'), sr = sc.getBoundingClientRect(), gr = el.getBoundingClientRect();
    var rows = Math.ceil(list.length / cols), vis = Math.ceil(sr.height / h) + 1, fr;
    if (around != null) fr = Math.floor(around / cols) - Math.floor(vis / 2) - GRID_BUF;
    else fr = Math.floor((sr.top - gr.top - GRID_PAD) / h) - GRID_BUF;
    fr = Math.max(0, Math.min(fr, rows - 1));
    var lr = Math.min(rows, fr + vis + GRID_BUF * 2);
    var a = document.activeElement, fi = a && el.contains(a) ? +a.getAttribute('data-i') : NaN;
    if (!isNaN(fi)) { var frow = Math.floor(fi / cols); if (frow >= fr - 10 && frow <= lr + 10) { fr = Math.min(fr, Math.max(0, frow - 1)); lr = Math.max(lr, Math.min(rows, frow + 2)); } }
    var first = fr * cols, last = Math.min(list.length, lr * cols), v = el._v;
    if (v && !force && v.first === first && v.last === last && v.len === list.length) return;
    var lid = el.getAttribute('data-list'), fn = cardFn(el.getAttribute('data-kind'));
    function html(x, z) { var o = ''; for (var i = x; i < z; i++) o += fn(list[i], lid, i); return o; }
    var vf = v ? v.first : 0, vl = v ? v.last : el.children.length;
    if (first >= vl || last <= vf) el.innerHTML = html(first, last);
    else {
      Array.prototype.slice.call(el.children).forEach(function (c, k) { var i = vf + k; if (i < first || i >= last) c.remove(); });
      if (first < vf) el.insertAdjacentHTML('afterbegin', html(first, vf));
      if (last > vl) el.insertAdjacentHTML('beforeend', html(vl, last));
    }
    el._v = { first: first, last: last, len: list.length };
    el.style.paddingTop = (GRID_PAD + fr * h) + 'px';
    el.style.paddingBottom = Math.max(0, rows - lr) * h + 'px';
  }
  function vAny(el, force, around) { if (el.classList.contains('grid')) vGrid(el, force, around); else vRender(el, force, around); }
  function vActivate() {
    Array.prototype.forEach.call(document.querySelectorAll('#view [data-virtual], #np-panel [data-virtual]'), function (el) { if (!el._v) vAny(el, true); });
  }
  var vTick = false;
  function vScroll() {
    if (vTick) return;
    vTick = true;
    requestAnimationFrame(function () {
      vTick = false;
      Array.prototype.forEach.call(document.querySelectorAll('#view [data-virtual], #np-panel [data-virtual]'), function (el) { vAny(el, false); });
    });
  }
  // keep the focused row well inside the rendered rows, even when the remote moves faster than the scroll
  function vFocus(el) {
    var t = el.closest && el.closest('[data-virtual]'); if (!t || !t._v) return;
    var i = +el.getAttribute('data-i'), edge = t.classList.contains('grid') && t._m ? t._m.cols * 2 : 6;
    if (i - t._v.first < edge || t._v.last - i < edge + 2) vAny(t, true, i);
  }
  document.getElementById('main').addEventListener('scroll', vScroll, { passive: true });
  document.addEventListener('scroll', function (e) { if (e.target.id === 'np-panel') vScroll(); }, true); // Up next in Now playing
  new MutationObserver(vActivate).observe(document.getElementById('view'), { childList: true, subtree: true });
  document.addEventListener('focusin', function (e) { vFocus(e.target); });

  /* Ratings: 5 stars. Each star can be clicked with the Magic Remote pointer; OK on the button opens the picker. */
  function stars(r) {
    var h = '<span class="stars">';
    for (var n = 1; n <= 5; n++) h += '<i class="st' + (n <= (r || 0) ? ' on' : '') + '" data-act="rate-set" data-v="' + n + '"></i>';
    return h + '</span>';
  }
  function rateBtn(kind, obj, attrs) {
    return '<button class="rate f" tabindex="-1" data-act="rate-open" data-kind="' + kind + '" data-rid="' + esc(obj.id) + '"' + (attrs || '') + '>' + stars(obj.userRating) + '</button>';
  }
  function starsStatic(r) { return '<span class="stars static">' + [1, 2, 3, 4, 5].map(function (n) { return '<i class="st' + (n <= (r || 0) ? ' on' : '') + '"></i>'; }).join('') + '</span>'; }

  /* Track table, Feishin style */
  function trackTable(songs, opts) {
    opts = opts || {};
    var lid = register(songs);
    var cur = Player.current;
    var head = opts.noHead ? '' : '<div class="tt-head"><div class="tt-hm"><div class="c-n">#</div><div class="c-t">Title</div>' +
      (opts.noAlbum ? '' : '<div class="c-a">Album</div>') +
      (opts.genre ? '<div class="c-g">Genre</div>' : '') + '<div class="c-d">' + icon('clock-3') + '</div></div><div class="c-x">Rating</div></div>';
    tableOpts[lid] = opts;
    var virt = opts.virtual || songs.length > VIRTUAL_MIN;
    var rows = virt ? '' : songs.map(function (s, i) { return trackRow(s, i, lid, opts, cur); }).join('');
    return '<div class="tt' + (opts.noAlbum ? ' no-album' : '') + (opts.genre ? ' with-genre' : '') + (opts.queue ? ' q-table' : '') + '"' + (virt ? ' data-virtual' : '') +
      ' data-list="' + lid + '" data-group="tt-' + lid + '" data-restore>' + head + '<div class="tt-body">' + rows + '</div></div>';
  }
  // opts.queue: the Up next list (rows are queue positions: select = jump there, X removes, played ones dimmed)
  function trackRow(s, i, lid, opts, cur) {
    var q = opts.queue, qi = Player.index;
    var playing = q ? i === qi : cur && cur.id === s.id;
    var num = opts.numbers === 'track' ? (s.track || i + 1) : i + 1;
    return '<div class="tr' + (playing ? ' playing' : '') + (q && i < qi ? ' past' : '') + '" data-song="' + esc(s.id) + '">' +
      '<div class="tr-main f" tabindex="-1" data-act="' + (q ? 'q-go' : 'play-track') + '" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="c-n"><span class="num">' + num + '</span><span class="eq"><i></i><i></i><i></i></span></div>' +
      '<div class="c-t">' + (opts.noCover ? '' : img(s.coverArt || s.albumId, 100, 'tiny')) +
      '<div class="tt-txt"><div class="t1">' + esc(s.title) + '</div><div class="t2">' + esc(s.artist || '') + '</div></div></div>' +
      (opts.noAlbum ? '' : '<div class="c-a">' + esc(s.album || '') + '</div>') +
      (opts.genre ? '<div class="c-g">' + esc(s.genre || '') + '</div>' : '') +
      '<div class="c-d">' + dur(s.duration) + '</div></div>' +
      '<div class="c-x">' + rateBtn('song', s, ' data-list="' + lid + '" data-i="' + i + '"') +
      '<button class="ib f fav' + (s.starred ? ' on' : '') + '" tabindex="-1" data-act="star-song" data-list="' + lid + '" data-i="' + i + '">' + icon('heart') + '</button>' +
      '<button class="ib f" tabindex="-1" data-act="' + (q ? 'menu-q' : 'menu-song') + '" data-list="' + lid + '" data-i="' + i + '">' + icon('ellipsis') + '</button>' +
      (q ? '<button class="ib f" tabindex="-1" data-act="q-remove" data-i="' + i + '">' + icon('x') + '</button>' : '') +
      '</div></div>';
  }
  function appendRows(table, songs) {
    var lid = table.getAttribute('data-list');
    var arr = lists[lid]; var start = arr.length;
    songs.forEach(function (s) { arr.push(s); });
    if (table.hasAttribute('data-virtual')) return vRender(table, true);
    var o = tableOpts[lid] || {};
    var html = songs.map(function (s, k) { return trackRow(s, start + k, lid, o, Player.current); }).join('');
    table.querySelector('.tt-body').insertAdjacentHTML('beforeend', html);
  }
  function appendCards(gridEl, kind, items) {
    if (gridEl.hasAttribute('data-virtual')) {
      var all = lists[gridEl.getAttribute('data-list')];
      items.forEach(function (x) { all.push(x); });
      return vGrid(gridEl, true);
    }
    var first = gridEl.querySelector('[data-list]');
    var lid = first ? first.getAttribute('data-list') : register([]);
    var arr = lists[lid]; var start = arr.length;
    items.forEach(function (x) { arr.push(x); });
    var fn = kind === 'artist' ? artistCard : kind === 'playlist' ? playlistCard : albumCard;
    gridEl.insertAdjacentHTML('beforeend', items.map(function (x, k) { return fn(x, lid, start + k); }).join(''));
  }

  function markPlaying() {
    var cur = Player.current, playing = !Player.paused;
    Array.prototype.forEach.call(document.querySelectorAll('.tr'), function (r) {
      // in Up next the playing row is the queue position (the same track can be in the queue twice)
      var on = r.parentNode.closest('.q-table') ? +r.firstElementChild.getAttribute('data-i') === Player.index : cur && r.getAttribute('data-song') === cur.id;
      r.classList.toggle('playing', !!on);
      r.classList.toggle('paused', !!on && !playing);
    });
    Array.prototype.forEach.call(document.querySelectorAll('.ir-main[data-act="play-radio"]'), function (r) {
      r.classList.toggle('playing', !!(cur && cur.radio && r.getAttribute('data-id') === cur.id));
    });
  }

  function loading() { return '<div class="loading"><div class="spin"></div></div>'; }
  function empty(msg) { return '<div class="empty">' + esc(msg) + '</div>'; }

  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* Overlays (menus, dialogs). Each is a navigation layer; Back closes the top one. */
  var overlays = [];
  function openOverlay(html, cls, onClose) {
    var root = document.getElementById('overlay-root');
    var el = document.createElement('div');
    el.className = 'overlay ' + (cls || '');
    el.setAttribute('data-layer', '');
    el.innerHTML = html;
    el._prevFocus = document.activeElement;
    el._onClose = onClose;
    root.appendChild(el);
    overlays.push(el);
    el.addEventListener('click', function (e) { if (e.target === el) closeOverlay(); });
    setTimeout(function () { var f = el.querySelector('.f.autofocus') || el.querySelector('.f'); if (f) Nav.focus(f); }, 0);
    return el;
  }
  function closeOverlay(el) {
    el = el || overlays[overlays.length - 1];
    if (!el) return false;
    overlays.splice(overlays.indexOf(el), 1);
    el.remove();
    if (el._onClose) el._onClose();
    if (el._prevFocus && el._prevFocus.isConnected) Nav.focus(el._prevFocus, { noScroll: true });
    else Nav.first();
    return true;
  }
  function hasOverlay(cls) {
    if (!cls) return overlays.length > 0;
    return overlays.some(function (o) { return o.classList.contains(cls); });
  }
  function topOverlay() { return overlays[overlays.length - 1]; }

  function menu(title, items) {
    var html = '<div class="menu">' + (title ? '<div class="menu-title">' + esc(title) + '</div>' : '') +
      items.map(function (it, i) {
        return '<button class="menu-item f' + (it.on ? ' autofocus' : '') + '" tabindex="-1" data-mi="' + i + '">' + icon(it.icon) + '<span>' + esc(it.label) + '</span></button>';
      }).join('') + '</div>';
    var el = openOverlay(html, 'menu-ov');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mi]');
      if (!b) return;
      var it = items[+b.getAttribute('data-mi')];
      closeOverlay(el);
      it.run();
    });
  }

  return {
    vActivate: vActivate,
    vRefresh: function () { Array.prototype.forEach.call(document.querySelectorAll('#view [data-virtual], #np-panel [data-virtual]'), function (el) { vAny(el, true); }); },
    // the page changed width (sidebar folded / unfolded): grids re-measure their columns, drawn around the focused item
    vRelayout: function () {
      var a = document.activeElement;
      Array.prototype.forEach.call(document.querySelectorAll('#view [data-virtual]'), function (el) {
        el._m = null;
        var fi = a && el.contains(a) ? +a.getAttribute('data-i') : NaN;
        vAny(el, true, isNaN(fi) ? undefined : fi);
      });
    },
    gridCols: function (el) { return el._m ? el._m.cols : 1; },
    esc: esc, dur: dur, isVirtual: function (el) { return el && el.hasAttribute && el.hasAttribute('data-virtual'); }, stars: stars, rateBtn: rateBtn, starsStatic: starsStatic, longDur: longDur, plural: plural, img: img, artistImg: artistImg, artPh: artPh, radioArt: radioArt,
    register: register, list: list, resetLists: resetLists,
    cards: cards, row: row, grid: grid, collection: collection, appendCollection: appendCollection, trackTable: trackTable, appendRows: appendRows, appendCards: appendCards,
    markPlaying: markPlaying, loading: loading, empty: empty, toast: toast,
    openOverlay: openOverlay, closeOverlay: closeOverlay, hasOverlay: hasOverlay, topOverlay: topOverlay, menu: menu
  };
})();
