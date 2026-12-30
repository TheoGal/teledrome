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
  // after a page change: forget the lists no longer on screen (every row / card finds its item through its list,
  // so a list nothing on screen points to is never read again); otherwise every list ever drawn stays in memory
  function pruneLists() {
    var keep = {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-list]'), function (el) { keep[el.getAttribute('data-list')] = 1; });
    Object.keys(lists).forEach(function (id) { if (!keep[id]) { delete lists[id]; delete tableOpts[id]; } });
  }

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
  /* Blurred cover background, cheap for the TV: a CSS blur (or even a CSS colour filter) on a big background is redrawn
     on every change on top of it (it made Now playing lag, worst when moving focus). Instead the cover is fetched small and
     drawn ONCE into a small canvas with the blur and the colours baked in; CSS only stretches the canvas like a plain image
     (smooth, since its source is already blurred). Drawing a server image into a canvas needs no CORS (nothing is read back).
     The cover is drawn with a margin so the blur's faded edges fall outside. */
  var BG_FX = { 'np-bg': 'saturate(1.6) brightness(.5)', 'hero-bg': 'saturate(1.4) brightness(.6)', 'dh-bg': 'saturate(1.5) var' };
  function blurBg(id, cls) {
    if (!id) return '';
    return '<canvas class="' + cls + '" width="64" height="64"></canvas><img class="bg-src" alt="" src="' + esc(API.coverUrl(id, 32)) + '" onload="UI.paintBg(this)" onerror="this.remove()">';
  }
  function paintBg(im) {
    var cv = im.previousElementSibling;
    im.remove();
    if (cv && cv.tagName === 'CANVAS') drawBlur(cv, im);
  }
  function drawBlur(cv, im) {
    var w = cv.clientWidth || 1, h = cv.clientHeight || 1, W = 64, H = Math.max(8, Math.round(W * h / w));
    cv.width = W; cv.height = H;
    var fx = BG_FX[cv.classList[0]] || '';
    // the headers' brightness / opacity depends on the theme (--head-blur)
    if (fx.slice(-3) === 'var') fx = fx.slice(0, -3) + getComputedStyle(document.documentElement).getPropertyValue('--head-blur');
    var x = cv.getContext('2d'), m = 6, s = Math.max((W + 2 * m) / im.naturalWidth, (H + 2 * m) / im.naturalHeight);
    x.filter = 'blur(3px) ' + fx;
    x.drawImage(im, (W - im.naturalWidth * s) / 2, (H - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
  }
  function artPh(im) {
    if (im.naturalWidth !== 300 || im.naturalHeight !== 300) { im.classList.remove('chk'); return; }
    var head = im.closest('.detail-head'), bg = head && head.querySelector('.dh-bg');
    if (bg) bg.remove(); // the artist page's background is the same placeholder
    im.remove();
  }

  // internet radio station artwork (uploaded in Navidrome's web UI); the radio icon when there is none
  function radioArt(st, size, cls) {
    var src = st && st.coverArt ? API.coverUrl(st.coverArt, size) : '';
    return '<div class="ph fold ' + (cls || '') + '">' + icon('radio') +
      (src ? '<img loading="lazy" decoding="async" src="' + esc(src) + '" onerror="this.remove()">' : '') + '</div>';
  }

  // play buttons over the cover, shown only while the Magic Remote pointer is on the card
  // a function, so the Queue icons setting applies without a restart
  function cardActs() { return '<div class="card-acts"><span class="ca" data-act="card-next" title="Play next">' + icon('queue-next') + '</span><span class="ca big" data-act="card-play" title="Play">' + icon('play') + '</span><span class="ca" data-act="card-last" title="Add to queue">' + icon('queue-last') + '</span></div>'; }
  function albumCard(a, lid, i) {
    var sub = [artistText(a.artist, a.artists), a.year].filter(Boolean).join(' • ');
    return '<div class="card f" tabindex="-1" data-act="open-album" data-id="' + esc(a.id) + '" data-play="album" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art">' + img(a.coverArt || a.id, 300) + cardActs() + '</div>' +
      '<div class="card-title">' + esc(a.name || a.title) + '</div>' +
      '<div class="card-sub">' + esc(sub) + '</div></div>';
  }
  function artistCard(a, lid, i) {
    return '<div class="card artist f" tabindex="-1" data-act="open-artist" data-id="' + esc(a.id) + '" data-play="artist" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art round">' + artistImg(a.coverArt || a.id, 300, 'round') + cardActs() + '</div>' +
      '<div class="card-title">' + esc(a.name) + '</div>' +
      '<div class="card-sub">' + (a.albumCount != null ? plural(a.albumCount, 'album') : 'Artist') + '</div></div>';
  }
  function playlistCard(p, lid, i) {
    return '<div class="card f" tabindex="-1" data-act="open-playlist" data-id="' + esc(p.id) + '" data-play="playlist" data-list="' + lid + '" data-i="' + i + '">' +
      '<div class="card-art">' + img(p.coverArt || p.id, 300) + (p.smart ? '<div class="smart-badge">' + icon('sparkles') + '</div>' : '') + cardActs() + '</div>' +
      '<div class="card-title">' + esc(p.name) + '</div>' +
      '<div class="card-sub">' + (p.smart ? 'Smart playlist • ' : '') + plural(p.songCount || 0, 'track') + '</div></div>';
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

  function cardFn(kind) { return kind === 'artist' ? artistCard : kind === 'playlist' ? playlistCard : albumCard; }
  function grid(kind, items, gid, opts) {
    var virt = opts && opts.virtual || items.length > VIRTUAL_MIN;
    if (!virt) return '<div class="grid" id="' + (gid || '') + '" data-group="grid-' + (gid || 'x') + '">' + cards(kind, items) + '</div>';
    var lid = register(items), fn = cardFn(kind), first = '';
    // draw a first batch so card size and column count can be measured, then only what's near the screen
    for (var i = 0; i < Math.min(items.length, 30); i++) first += fn(items[i], lid, i);
    return '<div class="grid" id="' + (gid || '') + '" data-virtual data-kind="' + kind + '" data-list="' + lid + '" data-group="grid-' + (gid || 'x') + '">' + first + '</div>';
  }

  /* List view for albums, artists, playlists, genres, folders and radio */
  var ITEM_COLS = {
    album: [['Year', '120px', function (a) { return a.year || ''; }], ['Tracks', '120px', function (a) { return a.songCount != null ? a.songCount : ''; }]],
    artist: [['Albums', '120px', function (a) { return a.albumCount != null ? a.albumCount : ''; }], ['Tracks', '120px', function (a) { return a.songCount != null ? a.songCount : ''; }]],
    playlist: [['Tracks', '120px', function (p) { return p.songCount != null ? p.songCount : ''; }], ['Duration', '150px', function (p) { return p.duration ? longDur(p.duration) : ''; }],
      ['Public', '110px', function (p) { return p.public ? 'Yes' : 'No'; }], ['Last updated', '170px', function (p) { return shortDate(p.changed); }]],
    genre: [['Albums', '140px', function (g) { return g.albumCount || 0; }], ['Tracks', '140px', function (g) { return g.songCount || 0; }]],
    folder: [],
    radio: [['Website', '460px', function (r) { return hostOf(r.homePageUrl); }]]
  };
  var ITEM_ACT = { album: 'open-album', artist: 'open-artist', playlist: 'open-playlist', genre: 'open-genre', folder: 'open-folder', radio: 'play-radio' };
  function hostOf(u) { var m = /^[a-z]+:\/\/([^\/?#]+)/i.exec(u || ''); return m ? m[1].replace(/^www\./, '') : ''; }
  var RATED = { album: 1, artist: 1 };
  var ALBUM_DUR = ['Duration', '150px', function (a) { return a.duration ? longDur(a.duration) : ''; }];
  var ITEM_MENU = { album: 1, artist: 1, playlist: 1 }; // ⋯ at the end of the row
  // albums / artists: with stars or hearts hidden, Plays (either) and Last played (both) fill the room
  function itemDefs(kind) {
    var d = ITEM_COLS[kind].slice();
    if (RATED[kind]) {
      var m = marks();
      if (kind === 'album') { if (m.a) d.push(ALBUM_DUR); if (m.b) d.push(EXTRA.plays); }
      else { if (m.a) d.push(EXTRA.plays); if (m.b) d.push(EXTRA.last); }
    }
    return d;
  }
  function itemCols(kind) { return '70px minmax(0, 1fr) ' + itemDefs(kind).map(function (c) { return c[1]; }).join(' ') + (kind === 'folder' ? ' 40px' : ''); }
  function itemRow(kind, x, lid, i) {
    var sub = kind === 'album' ? artistText(x.artist, x.artists) : kind === 'playlist' ? (x.comment || '') : '';
    var thumb = kind === 'genre' ? '<div class="g-dot" style="--h:' + (Math.abs(hashStr(x.name)) % 360) + '"></div>'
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
      itemDefs(kind).map(function (c) { var v = c[2](x); return '<div class="c-i">' + (v && v.html ? v.html : esc(v)) + '</div>'; }).join('') +
      (kind === 'folder' ? icon('chevron-right', 'fl-go') : '') +
      // albums / artists in list view: stars, heart, ⋯ like track rows; playlists: ⋯ only
      '</div>' + (ITEM_MENU[kind] ? '<div class="ir-x' + (RATED[kind] ? '' : ' pl') + '">' + (RATED[kind] ? rateBtn(kind, x, dl) +
      '<button class="ib f fav' + (x.starred ? ' on' : '') + '" tabindex="-1" data-act="star-item" data-kind="' + kind + '"' + dl + '>' + icon('heart') + '</button>' : '') +
      '<button class="ib f" tabindex="-1" data-act="menu-item" data-kind="' + kind + '"' + dl + '>' + icon('ellipsis') + '</button></div>' : '') + '</div>';
  }
  function itemTable(kind, items, id, opts) {
    var lid = register(items);
    var virt = opts && opts.virtual || items.length > VIRTUAL_MIN;
    return '<div class="tt it" id="' + (id || '') + '" data-kind="' + kind + '" data-list="' + lid + '"' + (virt ? ' data-virtual' : '') + ' data-group="it-' + (id || lid) + '" data-restore>' +
      '<div class="tt-head"><div class="tt-hm" style="grid-template-columns:' + itemCols(kind) + '"><div class="c-n">#</div><div class="c-t">Name</div>' +
      itemDefs(kind).map(function (c) { return '<div class="c-i">' + c[0] + '</div>'; }).join('') + (kind === 'folder' ? '<div></div>' : '') + '</div>' +
      (ITEM_MENU[kind] ? '<div class="ir-x' + (RATED[kind] ? '' : ' pl') + '">' + (RATED[kind] ? '<span class="ir-h">Rating</span>' : '') + '</div>' : '') + '</div>' +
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
    var lid = register(items);
    return '<div class="genre-grid" id="' + (id || '') + '" data-group="grid-' + id + '">' + items.map(function (g, i) { return genreCard(g, lid, i); }).join('') + '</div>';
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

  /* Track table, Feishin style */
  /* Columns (fixed per page, decided with Ted). With stars or hearts hidden (Settings), extra columns fill the room:
     A when either is hidden, A + B when both are. Pages pass opts.extra = [A, B, order] ('ba' = B drawn before A). */
  // the folded sidebar frees about as much room as hiding both stars and hearts, so it counts as "both hidden"
  // (not for Up next / Related: they're in the full-screen Now playing, where the sidebar doesn't matter: noFold)
  function marks(noFold) {
    var b = document.body.classList, st = !b.contains('no-stars'), he = !b.contains('no-hearts');
    if (!noFold && b.contains('side-mini')) return { a: true, b: true };
    return { a: !(st && he), b: !st && !he };
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function shortDate(iso) {
    if (!iso) return '';
    var d = new Date(iso); if (isNaN(d) || d.getFullYear() < 1971) return '';
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  var EXTRA = {
    year: ['Year', '90px', function (x) { return x.year || ''; }],
    plays: ['Plays', '90px', function (x) { return x.playCount || 0; }],
    last: ['Last played', '170px', function (x) { return shortDate(x.played); }]
  };
  function extraKeys(opts) {
    var e = opts.extra || ['year', 'plays'], m = marks(opts.noFold), out = [];
    if (m.a && e[0]) out.push(e[0]);
    if (m.b && e[1]) { if (e[2] === 'ba') out.unshift(e[1]); else out.push(e[1]); }
    return out;
  }
  // the columns of a track table: [class, width, header, value]
  function trackCols(opts) {
    var c = [['c-n', '70px', '#'], ['c-t', 'minmax(0, 3fr)', 'Title']];
    if (!opts.noAlbum) c.push(['c-a', 'minmax(0, 2fr)', 'Album', function (s) { return s.album || ''; }]);
    if (opts.genre) c.push(['c-g', opts.noAlbum ? '280px' : 'minmax(0, 1.2fr)', 'Genre', function (s) { return s.genre || ''; }]);
    if (opts.genreYear) c.push(['c-e', '90px', 'Year', EXTRA.year[2]]); // genre page: Year in Genre's place
    extraKeys(opts).forEach(function (k) { c.push(['c-e', EXTRA[k][1], EXTRA[k][0], EXTRA[k][2]]); });
    c.push(['c-d', '110px', icon('clock-3')]);
    return c;
  }
  function trackTable(songs, opts) {
    opts = opts || {};
    var lid = register(songs);
    var cur = Player.current, cols = trackCols(opts);
    opts._cols = cols;
    var tpl = cols.map(function (c) { return c[1]; }).join(' ');
    var head = opts.noHead ? '' : '<div class="tt-head"><div class="tt-hm">' + cols.map(function (c) { return '<div class="' + c[0] + '">' + (c[0] === 'c-d' ? c[2] : esc(c[2])) + '</div>'; }).join('') +
      '</div><div class="c-x">Rating</div></div>';
    tableOpts[lid] = opts;
    var virt = opts.virtual || songs.length > VIRTUAL_MIN;
    var rows = virt ? '' : songs.map(function (s, i) { return trackRow(s, i, lid, opts, cur); }).join('');
    return '<div class="tt' + (opts.queue ? ' q-table' : '') + '" style="--cols: ' + tpl + '"' + (virt ? ' data-virtual' : '') +
      ' data-list="' + lid + '" data-group="tt-' + lid + '" data-restore>' + head + '<div class="tt-body">' + rows + '</div></div>';
  }
  function trackRow(s, i, lid, opts, cur) {
    var q = opts.queue, qi = Player.index, cols = opts._cols || trackCols(opts);
    var playing = q ? i === qi : cur && cur.id === s.id;
    var num = opts.numbers === 'track' ? (s.track || i + 1) : i + 1;
    return '<div class="tr' + (playing ? ' playing' : '') + (q && i < qi ? ' past' : '') + '" data-song="' + esc(s.id) + '">' +
      '<div class="tr-main f" tabindex="-1" data-act="' + (q ? 'q-go' : 'play-track') + '" data-list="' + lid + '" data-i="' + i + '">' +
      cols.map(function (c) {
        if (c[0] === 'c-n') return '<div class="c-n"><span class="num">' + num + '</span><span class="eq">' + icon('play') + '</span></div>';
        if (c[0] === 'c-t') return '<div class="c-t">' + (opts.noCover ? '' : img(s.coverArt || s.albumId, 100, 'tiny')) +
          '<div class="tt-txt"><div class="t1">' + esc(s.title) + '</div><div class="t2">' + esc(artistText(s.artist, s.artists)) +
          (opts.subAlbum && s.album ? ' · ' + esc(s.album) : '') + '</div></div></div>'; // (artist · album under the title, unused for now)
        if (c[0] === 'c-d') return '<div class="c-d">' + dur(s.duration) + '</div>';
        return '<div class="' + c[0] + '">' + esc(c[3](s)) + '</div>';
      }).join('') + '</div>' +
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
    var fn = cardFn(kind);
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

  // The artist line as Feishin draws it (JoinedArtists): the ARTIST / ALBUMARTIST text as tagged, with each artist
  // of the list (ARTISTS / ALBUMARTISTS) found in it as its own part, then the artists the text leaves out after ", "
  // (ARTIST "Kwartz" with ARTISTS Kwartz, Monrella -> "Kwartz, Monrella"). When none is found (e.g. "Various Artists"
  // with ALBUMARTISTS A, B), the list itself, joined with ", ".
  function artistParts(display, list, fallbackId) {
    display = display || '';
    list = (list || []).filter(function (p) { return p && p.id && p.name; });
    // where each name appears in the text, whatever the order of the list (case-insensitive, longer names first
    // so "Oscar Mulero" wins over "Oscar"), as Feishin does
    var low = display.toLowerCase(), hits = [];
    list.slice().sort(function (a, b) { return b.name.length - a.name.length; }).forEach(function (p) {
      var from = 0, i;
      while ((i = low.indexOf(p.name.toLowerCase(), from)) >= 0) {
        var end = i + p.name.length;
        if (!hits.some(function (h) { return i < h.end && end > h.start; })) { hits.push({ start: i, end: end, p: p }); break; }
        from = i + 1;
      }
    });
    hits.sort(function (a, b) { return a.start - b.start; });
    var parts = [], last = 0;
    hits.forEach(function (h) {
      if (h.start > last) parts.push(display.slice(last, h.start));
      parts.push({ id: h.p.id, name: display.slice(h.start, h.end) }); last = h.end;
    });
    if (hits.length) {
      if (last < display.length) parts.push(display.slice(last));
      var shown = {};
      parts.forEach(function (p) { if (typeof p !== 'string') shown[p.id] = 1; });
      list.forEach(function (p) { if (!shown[p.id]) { shown[p.id] = 1; parts.push(', '); parts.push({ id: p.id, name: p.name }); } });
      return parts;
    }
    if (!list.length) return display ? [{ id: fallbackId, name: display }] : [];
    list.forEach(function (p, k) { if (k) parts.push(', '); parts.push({ id: p.id, name: p.name }); });
    return parts;
  }
  // as links (player bar, Now playing, album header)
  function artistLinks(display, list, fallbackId, cls) {
    return artistParts(display, list, fallbackId).map(function (p) {
      if (typeof p === 'string') return '<span>' + esc(p) + '</span>';
      return '<button class="meta-link f' + (cls ? ' ' + cls : '') + '" tabindex="-1" data-act="open-artist" data-id="' + esc(p.id || '') + '">' + esc(p.name) + '</button>';
    }).join('');
  }
  // as plain text (the line under album covers and in list rows)
  function artistText(display, list) {
    return artistParts(display, list).map(function (p) { return typeof p === 'string' ? p : p.name; }).join('');
  }



  return {
    artistLinks: artistLinks, artistText: artistText,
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
    esc: esc, dur: dur, isVirtual: function (el) { return el && el.hasAttribute && el.hasAttribute('data-virtual'); }, stars: stars, rateBtn: rateBtn, blurBg: blurBg, paintBg: paintBg, drawBlur: drawBlur, longDur: longDur, plural: plural, img: img, artistImg: artistImg, artPh: artPh, radioArt: radioArt,
    register: register, list: list, pruneLists: pruneLists,
    row: row, grid: grid, collection: collection, appendCollection: appendCollection, trackTable: trackTable, appendRows: appendRows, appendCards: appendCards,
    markPlaying: markPlaying, loading: loading, empty: empty, toast: toast,
    openOverlay: openOverlay, closeOverlay: closeOverlay, hasOverlay: hasOverlay, topOverlay: topOverlay, menu: menu
  };
})();
