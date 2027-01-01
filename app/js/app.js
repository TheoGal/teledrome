/* App shell: router, sidebar, player bar, now playing, queue, login, remote keys */
var App = (function () {
  var VERSION = '1.1.7';
  var defaults = { maxBitRate: 0, format: 'raw', scrobble: true, theme: 'default', accent: '', navOrder: null, showRadio: true, showFolders: true, showCollections: true, showFavorites: true, showTopRated: true, showGenres: true, showStars: true, showHearts: true, sideMini: false, queueIcons: 'teledrome' };
  var settings = Object.assign({}, defaults);
  try {
    var saved = JSON.parse(localStorage.getItem('teledrome.settings') || '{}');
    Object.assign(settings, saved);
  } catch (e) {}
  function saveSettings() { try { localStorage.setItem('teledrome.settings', JSON.stringify(settings)); } catch (e) {} }
  function applyAccent() { applyTheme(settings.theme, settings.accent); }
  applyAccent();

  var esc = UI.esc;
  var $ = function (s) { return document.querySelector(s); };
  var stack = [], token = 0, kbVisible = false;

  /* ---------- Router ---------- */
  var NAV = [
    ['home', 'house', 'Home'], ['search', 'search', 'Search'], ['favorites', 'heart', 'Favorites'], ['toprated', 'star', 'Top rated'],
    ['albums', 'disc-3', 'Albums'], ['artists', 'user', 'Artists'],
    ['tracks', 'music', 'Tracks'], ['genres', 'tags', 'Genres'], ['collections', 'package-2', 'Collections'], ['folders', 'folder', 'Folders'],
    ['radio', 'radio', 'Radio'], ['playlists', 'list', 'Playlists']
  ];

  function snapshot() {
    var top = stack[stack.length - 1];
    if (!top) return;
    top.scroll = $('#main').scrollTop;
    var a = document.activeElement, list = Nav.candidates().filter(function (el) { return $('#view').contains(el); });
    top.focus = $('#view').contains(a) ? list.indexOf(a) : -1;
    // rows and cards are also remembered by what they are, which survives redrawn (virtual) lists
    top.focusKey = $('#view').contains(a) && a.getAttribute('data-i') != null ? [a.getAttribute('data-act'), a.getAttribute('data-i')] : null;
  }

  function go(name, params, opts) {
    opts = opts || {};
    snapshot();
    if (opts.root) stack = [];
    stack.push({ name: name, params: params || {} });
    render(stack[stack.length - 1], opts);
  }

  function render(entry, opts) {
    opts = opts || {};
    var my = ++token;
    var ctx = { alive: function () { return my === token; } };
    stopHero();
    updateSidebar(entry.name);
    document.body.setAttribute('data-view', entry.name);
    var keep = opts.keepScroll ? $('#main').scrollTop : 0;
    $('#main').scrollTop = 0;
    var fn = Views[entry.name];
    if (!fn) return;
    Views.resetCol(); // only a collection's page saves sort / filters into the collection
    var p = fn(entry.params, ctx);
    if (keep) $('#main').scrollTop = keep;
    if (opts.focusSel) { var fs = $(opts.focusSel); if (fs) Nav.focus(fs, { noScroll: true }); }
    (p || Promise.resolve()).then(function () {
      if (!ctx.alive()) return;
      if (opts.focusSel) { var fs2 = $(opts.focusSel); if (fs2) Nav.focus(fs2, { noScroll: true }); } else if (opts.restore) {
        $('#main').scrollTop = entry.scroll || 0;
        UI.vRefresh(); // draw the rows of long lists at the restored scroll position before refocusing
        var list = Nav.candidates().filter(function (el) { return $('#view').contains(el); });
        var k = entry.focusKey, el = (k && $('#view [data-act="' + k[0] + '"][data-i="' + k[1] + '"]')) || list[entry.focus] || list[0];
        if (el) Nav.focus(el, { noScroll: true });
      } else if (!opts.keepFocus) {
        if (ctx.focusFirst) ctx.focusFirst();
        else { var f = $('#view .autofocus') || $('#view .f'); if (f) Nav.focus(f, { noScroll: f.classList.contains('autofocus') }); }
      }
      UI.markPlaying();
      UI.pruneLists();
    }).catch(function (e) {
      if (!ctx.alive()) return;
      $('#view').innerHTML = '<div class="page"><div class="error-box">' + icon('x') + '<div><b>Could not load this page</b><div class="muted">' + esc(e.message) + '</div></div>' +
        '<button class="pill f" tabindex="-1" data-act="retry">Retry</button></div></div>';
      Nav.first($('#view'));
    });
  }

  /* Play all on list pages: the list on screen as sorted and filtered, up to PLAY_MAX tracks.
     Tracks: in list order. Albums / artists: their tracks album by album (artist by artist) in list order;
     an album in disc / track order, an artist's albums oldest first. In shuffle mode a random PLAY_MAX from all of them.
     2000 = what the saved queue keeps (player.js slim) and well within a TV app's memory. */
  var PLAY_MAX = 2000;
  // Navidrome's track search only knows album artist / artist credits (artists_id). For the other roles (Composers...)
  // Play all takes the albums where they have that role (album filter role_<role>_id), then keeps the tracks whose
  // credits (participants) list them in that role.
  var ROLE_PLAY = { composer: 1, lyricist: 1, arranger: 1, conductor: 1, performer: 1, producer: 1, engineer: 1, mixer: 1, remixer: 1, djmixer: 1, director: 1 };
  function playByRole(q, done, fail) {
    var role = q.role, LIMIT = Player.shuffle ? PLAY_MAX * 2 : PLAY_MAX; // shuffle: a random PLAY_MAX from (up to) twice as many of their tracks
    API.ndArtists(q.sort, q.order, 0, PLAY_MAX, q.params).then(function (r) {
      var ids = r.artists.map(function (x) { return x.id; }), out = [], i = 0;
      var next = function () {
        if (i >= ids.length || out.length >= LIMIT) {
          if (Player.shuffle) out = out.map(function (s) { return [Math.random(), s]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
          return done(out);
        }
        var batch = ids.slice(i, i + 5); i += 5;
        var rank = {}; batch.forEach(function (id, n) { rank[id] = n; });
        var af = {}; af['role_' + role + '_id'] = batch;
        return API.ndAlbums('max_year', 'ASC', 0, PLAY_MAX, af).then(function (ar) {
          var albumIds = ar.albums.map(function (a) { return a.id; }), songs = [], j = 0;
          var more = function () {
            if (j >= albumIds.length) return songs;
            var ab = albumIds.slice(j, j + 25); j += 25;
            return API.ndSongs('album', 'ASC', 0, PLAY_MAX * 2, { album_id: ab }).then(function (sr) { songs = songs.concat(sr.songs); return more(); });
          };
          return more().then(function (all) {
            var at = function (s) {
              var who = (s.participants && s.participants[role]) || [], best = 1e9;
              who.forEach(function (p) { if (rank[p.id] != null && rank[p.id] < best) best = rank[p.id]; });
              return best;
            };
            var mine = all.filter(function (s) { return at(s) < 1e9; });
            mine.sort(function (x, y) {
              return (at(x) - at(y)) || ((x.year || 0) - (y.year || 0)) || String(x.album).localeCompare(String(y.album)) ||
                String(x.albumId).localeCompare(String(y.albumId)) || ((x.discNumber || 0) - (y.discNumber || 0)) || ((x.track || 0) - (y.track || 0));
            });
            out = out.concat(mine);
            return next();
          });
        });
      };
      return next();
    }).catch(fail);
  }
  // mode: 'play' (replace the queue), 'next' (play next), 'last' (add to queue)
  function playList(q, mode) {
    var done = function (songs) {
      songs = songs.slice(0, PLAY_MAX);
      if (!songs.length) return UI.toast('No tracks');
      if (mode === 'next') Player.playNext(songs); else if (mode === 'last') Player.addToQueue(songs); else Player.playList(songs, 0);
    };
    var fail = function (e) { UI.toast((e && e.message) || 'Could not load the tracks'); };
    if (q.kind === 'track') return API.ndSongs(Player.shuffle ? 'random' : q.sort, q.order, 0, PLAY_MAX, q.params).then(function (r) { done(r.songs); }).catch(fail);
    if (q.kind === 'artist' && ROLE_PLAY[q.role]) return playByRole(q, done, fail);
    var isAlb = q.kind === 'album', key = isAlb ? 'album_id' : 'artists_id';
    (isAlb ? API.ndAlbums(q.sort, q.order, 0, PLAY_MAX, q.params).then(function (r) { return r.albums; })
      : API.ndArtists(q.sort, q.order, 0, PLAY_MAX, q.params).then(function (r) { return r.artists; })).then(function (items) {
      var ids = items.map(function (x) { return x.id; });
      if (!ids.length) return done([]);
      var f = function (batch) { var o = {}; o[key] = batch; return o; };
      if (Player.shuffle) return API.ndSongs('random', 'ASC', 0, PLAY_MAX, f(ids.slice(0, 200))).then(function (r) { done(r.songs); });
      var out = [], i = 0, step = isAlb ? 25 : 5;
      var next = function () {
        if (i >= ids.length || out.length >= PLAY_MAX) return done(out);
        var batch = ids.slice(i, i + step); i += step;
        var rank = {}; batch.forEach(function (id, n) { rank[id] = n; });
        var at = function (s) {
          if (isAlb) return rank[s.albumId];
          var a = rank[s.albumArtistId], b = rank[s.artistId];
          return Math.min(a == null ? 1e9 : a, b == null ? 1e9 : b);
        };
        return API.ndSongs('album', 'ASC', 0, PLAY_MAX, f(batch)).then(function (r) {
          r.songs.sort(function (x, y) {
            return (at(x) - at(y)) || (isAlb ? 0 : ((x.year || 0) - (y.year || 0)) || String(x.album).localeCompare(String(y.album))) ||
              String(x.albumId).localeCompare(String(y.albumId)) || ((x.discNumber || 0) - (y.discNumber || 0)) || ((x.track || 0) - (y.track || 0));
          });
          out = out.concat(r.songs);
          return next();
        });
      };
      return next();
    }).catch(fail);
  }
  function cardSongs(btn, fn) {
    var card = btn.closest('.card'), obj = card && item(card);
    if (obj) withSongs(card.getAttribute('data-play'), obj, fn);
  }

  function back() {
    var a = document.activeElement;
    if (a && a.tagName === 'INPUT' && kbVisible) { a.blur(); Nav.focus(a); return; }
    if (UI.hasOverlay('login')) { if (loginAdding) UI.closeOverlay(); else exitApp(); return; }
    if (UI.closeOverlay()) return;
    if (stack.length > 1) {
      stack.pop();
      render(stack[stack.length - 1], { restore: true });
      return;
    }
    if (stack[0] && stack[0].name !== 'home') { go('home', {}, { root: true }); return; }
    var sb = $('#sidebar');
    if (!sb.contains(document.activeElement)) { Nav.focus(sb.querySelector('.nav-item.on') || sb.querySelector('.f')); return; }
    exitApp();
  }

  function exitApp() {
    try {
      if (window.webOS && webOS.platformBack) webOS.platformBack();
      else if (window.PalmSystem && PalmSystem.platformBack) PalmSystem.platformBack();
      else window.close();
    } catch (e) { window.close(); }
  }

  /* ---------- Row hover strips (pointer only, invisible): active where the row can scroll, hover keeps scrolling ---------- */
  function hsUpdate(wrap) {
    var sc = wrap && wrap.querySelector('.hscroll'); if (!sc) return;
    var l = wrap.querySelector('.hs-arrow.l'), r = wrap.querySelector('.hs-arrow.r');
    if (l) l.classList.toggle('can', sc.scrollLeft > 4);
    if (r) r.classList.toggle('can', sc.scrollLeft + sc.clientWidth < sc.scrollWidth - 4);
  }
  // the strips are invisible, so keep every row's strips up to date while the pointer is out (not only the hovered row)
  var hsAllT = 0;
  function hsAll() {
    var now = Date.now(); if (now - hsAllT < 250) return; hsAllT = now;
    Array.prototype.forEach.call(document.querySelectorAll('.hs-wrap'), hsUpdate);
  }
  document.addEventListener('mousemove', function () { if (document.body.classList.contains('pointer')) hsAll(); }, { passive: true });
  var hsRun = null;
  function hsStop() { if (hsRun) { cancelAnimationFrame(hsRun.raf); hsRun = null; } }
  document.addEventListener('mouseover', function (e) {
    var wrap = e.target.closest && e.target.closest('.hs-wrap'); if (wrap) hsUpdate(wrap);
    var arrow = e.target.closest && e.target.closest('.hs-arrow');
    if (!arrow || (hsRun && hsRun.arrow === arrow)) return;
    hsStop();
    var sc = arrow.parentNode.querySelector('.hscroll'), d = +arrow.getAttribute('data-d');
    hsRun = { arrow: arrow };
    (function step() {
      sc.scrollLeft += d * 12; hsUpdate(arrow.parentNode);
      if (!arrow.classList.contains('can')) { hsStop(); return; } // reached the end: the strip goes, the cover under it gets the pointer
      if (hsRun && hsRun.arrow === arrow) hsRun.raf = requestAnimationFrame(step);
    })();
  });
  document.addEventListener('mouseout', function (e) {
    if (hsRun && e.target.closest && e.target.closest('.hs-arrow') === hsRun.arrow && !(e.relatedTarget && hsRun.arrow.contains(e.relatedTarget))) hsStop();
  });
  document.addEventListener('scroll', function (e) {
    if (e.target.classList && e.target.classList.contains('hscroll')) hsUpdate(e.target.parentNode);
  }, true);

  /* ---------- Sidebar ---------- */
  // sidebar entries in the user's order (Settings > Sidebar), minus the ones they hid
  function navOrder() {
    var ids = NAV.map(function (n) { return n[0]; }), saved = (settings.navOrder || []).filter(function (id) { return ids.indexOf(id) >= 0; });
    ids.forEach(function (id, i) { if (saved.indexOf(id) < 0) saved.splice(Math.min(i, saved.length), 0, id); });
    return saved;
  }
  // sidebar entries that can be hidden (eyes in Settings > Sidebar); the others are always shown
  var NAV_OPTIONAL = { favorites: 'showFavorites', toprated: 'showTopRated', genres: 'showGenres', folders: 'showFolders', radio: 'showRadio', collections: 'showCollections' };
  function navHidden(id) { var k = NAV_OPTIONAL[id]; return !!k && !settings[k]; }
  function navItems() {
    return navOrder().filter(function (id) { return !navHidden(id); }).map(function (id) { return NAV.filter(function (n) { return n[0] === id; })[0]; });
  }
  // library names for the switcher (fetched once per run; the button fills in when they arrive)
  var libNames = null;
  function libName(id) {
    if (id === 'all') return 'All libraries';
    if (libNames) { var l = libNames.filter(function (x) { return x.id === id; })[0]; return l ? l.name : ''; }
    API.libraries().then(function (list) { libNames = list; var el = $('#sb-lib-name'); if (el) el.textContent = libName(API.libActive); }).catch(function () {});
    return '';
  }
  // a small card asking for a name (Save as collection, Rename); Enter on the field or Save confirms
  function askName(title, value, done) {
    var el = UI.openOverlay('<div class="ask"><h3>' + esc(title) + '</h3>' +
      '<input class="f autofocus" tabindex="-1" type="text" id="ask-name" autocomplete="off" spellcheck="false" value="' + esc(value || '') + '">' +
      '<div class="ask-btns" data-group="ask-btns"><button class="pill f primary" tabindex="-1" id="ask-ok">' + icon('check') + 'Save</button>' +
      '<button class="pill f" tabindex="-1" data-act="close-overlay">Cancel</button></div></div>', 'ask-ov');
    var inp = el.querySelector('#ask-name');
    function ok() { var v = inp.value.trim(); if (!v) { Nav.focus(inp); return; } UI.closeOverlay(el); done(v); }
    inp.addEventListener('submit-input', function () { this.blur(); Nav.focus(el.querySelector('#ask-ok')); });
    el.querySelector('#ask-ok').addEventListener('click', ok);
  }
  // leaving the app (any launcher): webOS sends hidden, then freezes the app; pause (radio: cut the stream, nothing downloads)
  document.addEventListener('visibilitychange', function () { if (document.hidden) Player.suspend(); });
  // coming back: webOS resumes the audio on its own, so pause it again; it stays paused until Play
  var backAt = 0;
  document.addEventListener('webOSRelaunch', function () { backAt = Date.now(); Player.suspend(); });
  document.getElementById('audio').addEventListener('play', function () { if (Date.now() - backAt < 1500) Player.suspend(); });
  function buildSidebar() {
    $('#sidebar').innerHTML =
      // the logo folds / unfolds the sidebar: it turns into a chevron when focused or hovered
      '<div class="brand"><button class="logo f" tabindex="-1" data-act="side-fold" title="' + (settings.sideMini ? 'Unfold' : 'Fold') + ' sidebar">' +
      '<span class="lg">' + icon('teledrome', 'logo-ic') + '</span><span class="ch">' + icon(settings.sideMini ? 'chevron-right' : 'chevron-left') + '</span></button><span>Teledrome</span></div>' +
      // library switcher: only with two or more libraries picked in Settings (None or one: hidden)
      (API.libSwitch ? '<div class="sb-lib"><button class="nav-item lib-btn f" tabindex="-1" data-act="lib-switch">' + icon('library-big') +
        '<span id="sb-lib-name">' + esc(libName(API.libActive)) + '</span>' + icon('chevron-down', 'dd') + '</button></div>' : '') +
      '<nav>' + navItems().map(function (n) {
        return '<button class="nav-item f" tabindex="-1" data-act="nav" data-v="' + n[0] + '">' + icon(n[1]) + '<span>' + n[2] + '</span></button>';
      }).join('') + '</nav>' +
      '<div class="sb-spacer"></div>' +
      '<div class="sb-foot"><button class="nav-item f" tabindex="-1" data-act="nav" data-v="settings">' + icon('settings') + '<span>Settings</span></button></div>';
    var cur = stack[stack.length - 1];
    if (cur) updateSidebar(cur.name);
  }
  // folded sidebar (icons only): narrower column, so long lists and grids re-measure (more columns)
  // stars / hearts can be hidden from view (ratings and favorites still work, and sorting / filtering by them stays)
  function applyMarks() {
    document.body.classList.toggle('no-stars', !settings.showStars);
    document.body.classList.toggle('no-hearts', !settings.showHearts);
  }
  function applySideMini() {
    document.body.classList.toggle('side-mini', !!settings.sideMini);
    if (UI.vRelayout) UI.vRelayout();
  }
  function updateSidebar(name) {
    Array.prototype.forEach.call(document.querySelectorAll('#sidebar .nav-item'), function (b) {
      var on = b.getAttribute('data-v') === name;
      b.classList.toggle('on', on);
      if (on) Nav.remember(b);
    });
  }

  /* ---------- Player bar ---------- */
  function buildPlayerBar() {
    $('#playerbar').innerHTML =
      '<div class="pb-left">' +
      '<button class="pb-art f" tabindex="-1" data-act="open-np" id="pb-art"></button>' +
      '<div class="pb-txt"><button class="pb-title meta-link f" tabindex="-1" data-act="pb-album" id="pb-title">Nothing playing</button>' +
      '<div class="pb-artist" id="pb-artist"></div><div class="pb-station" id="pb-station"></div></div></div>' +
      '<div class="pb-center"><div class="pb-ctl">' +
      '<button class="ib f" tabindex="-1" data-act="shuffle" id="pb-shuffle">' + icon('shuffle') + '</button>' +
      '<button class="ib f" tabindex="-1" data-act="prev">' + icon('skip-back') + '</button>' +
      '<button class="pb-play f" tabindex="-1" data-act="toggle" id="pb-play">' + icon('play') + '</button>' +
      '<button class="ib f" tabindex="-1" data-act="next">' + icon('skip-forward') + '</button>' +
      '<button class="ib f" tabindex="-1" data-act="repeat" id="pb-repeat">' + icon('repeat') + '</button></div>' +
      '<div class="pb-prog"><span id="pb-t">0:00</span><div class="slider f" tabindex="-1" data-slider data-act="seek" id="pb-slider"><div class="sl-track"><div class="sl-fill"></div><div class="sl-knob"></div></div></div><span id="pb-d">0:00</span></div></div>' +
      '<div class="pb-right">' + UI.rateBtn('current', { id: '' }, ' id="pb-rate"') +
      '<button class="ib f fav" tabindex="-1" data-act="star-current" id="pb-fav">' + icon('heart') + '</button>' +
      '<button class="ib f" tabindex="-1" data-act="open-lyrics">' + icon('mic-vocal') + '</button>' +
      '<button class="ib f" tabindex="-1" data-act="open-np">' + icon('maximize-2') + '</button></div>';
    bindSlider($('#pb-slider'));
  }

  function bindSlider(sl) {
    sl.addEventListener('slide', function (e) { Player.seekBy(e.detail * 10); });
    sl.addEventListener('click', function (e) {
      if (!e.clientX) return;
      var r = sl.getBoundingClientRect();
      Player.seek(((e.clientX - r.left) / r.width) * Player.duration);
    });
  }

  function updateTrack() {
    var s = Player.current;
    var art = $('#pb-art');
    // keep the cover on screen until the next one is loaded and decoded (no empty placeholder flash on track change)
    var oi = art.querySelector('img'), id = s && (s.coverArt || s.albumId);
    if (id && oi && oi.complete && oi.naturalWidth) {
      var pre = new Image();
      pre.src = API.coverUrl(id, 150);
      art._want = pre.src;
      if (pre.src !== oi.src) {
        pre.onload = function () {
          var done = function () { if (art._want === pre.src && oi.isConnected) oi.parentNode.replaceChild(pre, oi); };
          if (pre.decode) pre.decode().then(done, done); else done();
        };
      }
    } else {
      art._want = null;
      art.innerHTML = id ? UI.img(id, 150) : '<div class="ph">' + icon('music', 'ph-ic') + '</div>';
    }
    $('#pb-title').textContent = s ? s.title : 'Nothing playing';
    $('#pb-artist').innerHTML = s && !s.radio ? UI.artistLinks(s.artist, s.artists, s.artistId) : esc(s ? s.artist || '' : '');
    radioMeta();
    $('#pb-fav').classList.toggle('on', !!(s && s.starred));
    var pr = $('#pb-rate');
    pr.setAttribute('data-rid', s && !s.radio ? s.id : '');
    Array.prototype.forEach.call(pr.querySelectorAll('.st'), function (st, k) { st.classList.toggle('on', !!(s && k < (s.userRating || 0))); });
    document.body.classList.toggle('radio-on', !!(s && s.radio));
    if (s && s.radio) art.innerHTML = UI.radioArt(s, 150);
    // radio: the controls that don't apply stay in place, greyed out, not focusable, not clickable
    Array.prototype.forEach.call(document.querySelectorAll(RADIO_OFF), function (el) { setOff(el, !!(s && s.radio)); });
    document.body.classList.toggle('has-track', !!s);
    UI.markPlaying();
    if (UI.hasOverlay('np-ov')) renderNP();
  }
  // the station's "now playing" (when it sends one): title, artist, then the station name as a third line
  function radioMeta() {
    var s = Player.current, m = s && s.radio ? Player.radioMeta : null;
    document.body.classList.toggle('radio-meta', !!m);
    if (s && s.radio) {
      $('#pb-title').textContent = m ? m.title : s.title;
      $('#pb-artist').textContent = m ? m.artist : s.artist;
      $('#pb-station').textContent = m ? s.title : '';
    }
    var nm = document.getElementById('np-radio-meta');
    if (nm && s && s.radio) nm.innerHTML = radioNPMeta(s, m);
  }
  function radioNPMeta(s, m) {
    var home = s.homePageUrl ? '<span class="dot">•</span><span>' + esc(s.homePageUrl.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')) + '</span>' : '';
    return m ? '<div class="np-title">' + esc(m.title) + '</div>' + (m.artist ? '<div class="np-sub"><span>' + esc(m.artist) + '</span></div>' : '') +
      '<div class="np-sub np-station"><span>' + esc(s.title) + '</span>' + home + '</div>'
      : '<div class="np-title">' + esc(s.title) + '</div><div class="np-sub"><span>Internet radio</span>' + home + '</div>';
  }
  var RADIO_OFF = '#pb-shuffle, #playerbar [data-act="prev"], #playerbar [data-act="next"], #pb-repeat, #pb-slider, #pb-rate, #pb-fav, #playerbar [data-act="open-lyrics"]';
  function setOff(el, off) {
    el.classList.toggle('dis', off);
    if (el.tagName === 'BUTTON') el.disabled = off;
    Array.prototype.forEach.call(el.querySelectorAll('button'), function (b) { b.disabled = off; }); // the rating's stars
  }
  function updateState() {
    $('#pb-play').innerHTML = icon(Player.paused ? 'play' : 'pause');
    $('#pb-shuffle').classList.toggle('on', Player.shuffle);
    $('#pb-repeat').classList.toggle('on', Player.repeat !== 'off');
    $('#pb-repeat').innerHTML = icon(Player.repeat === 'one' ? 'repeat-1' : 'repeat');
    document.body.classList.toggle('is-playing', !Player.paused);
    UI.markPlaying();
    var np = $('.np');
    if (np) {
      np.querySelector('.np-play').innerHTML = icon(Player.paused ? 'play' : 'pause');
      np.querySelector('.np-shuffle').classList.toggle('on', Player.shuffle);
      var r = np.querySelector('.np-repeat');
      r.classList.toggle('on', Player.repeat !== 'off');
      r.innerHTML = icon(Player.repeat === 'one' ? 'repeat-1' : 'repeat');
    }
  }
  function updateTime(d) {
    var pct = d.d ? Math.min(100, d.t / d.d * 100) : 0;
    Array.prototype.forEach.call(document.querySelectorAll('.slider'), function (sl) {
      sl.style.setProperty('--p', pct + '%');
    });
    $('#pb-t').textContent = d.live ? '' : UI.dur(d.t); $('#pb-d').textContent = d.live ? '' : UI.dur(d.d);
    var np = $('.np');
    if (np && d.live) return;
    if (np) { np.querySelector('.np-t').textContent = UI.dur(d.t); np.querySelector('.np-d').textContent = UI.dur(d.d); syncLyrics(d.t); }
  }

  /* ---------- Now playing (fullscreen) ---------- */
  var npTab = 'queue', lyr = null, lyrFor = null, lastLine = -1;
  function openNP(tab) {
    if (!Player.current) { UI.toast('Nothing is playing'); return; }
    if (tab) npTab = tab; else if (Player.current.radio) npTab = 'stations';
    if (UI.hasOverlay('np-ov')) { renderNP(); return; }
    // the page underneath is hidden while Now playing covers it (kept as is, so Back returns to the same spot), so the TV doesn't draw it
    document.body.classList.add('np-open');
    var el = UI.openOverlay('<div class="np-bgl"></div><div class="np"></div>', 'np-ov', function () { lastLine = -1; npBgId = null; document.body.classList.remove('np-open'); });
    renderNP(true);
    // from the queue button: land on the track playing now in Up next
    setTimeout(function () { var p = (tab === 'queue' && el.querySelector('#np-panel .tr.playing .tr-main')) || el.querySelector('.np-play'); if (p) Nav.focus(p); }, 0);
  }
  // Now playing's background, by album (Navidrome gives every track its own cover id, even on the same album): untouched
  // while the album stays the same; a new one is drawn into the same canvas once its image has loaded (no new element,
  // nothing empty in between), so a track change never flashes black
  var npBgId = null, relSongs = [];
  function setNPBg(id) {
    var layer = $('.np-bgl');
    if (!layer || id === npBgId) return;
    npBgId = id;
    if (!id) { layer.innerHTML = ''; return; }
    var im = new Image();
    im.onload = function () {
      if (npBgId !== id) return; // another album came meanwhile
      var cv = layer.querySelector('canvas');
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'np-bg'; layer.appendChild(cv); }
      UI.drawBlur(cv, im);
    };
    im.src = API.coverUrl(id, 32);
  }
  // the big cover: keep the one on screen until the new image is loaded and decoded, then swap in one step
  // (otherwise the rebuilt cover shows its empty placeholder for a moment on every track change)
  function keepNPArt(oldArt, np) {
    var art = np.querySelector('.np-art');
    if (!oldArt || !art) return;
    var ni = art.querySelector('img'), oi = oldArt.querySelector('img');
    if (!ni || !oi || !oi.complete || !oi.naturalWidth) return; // nothing worth keeping: show the new one as it loads
    art.parentNode.replaceChild(oldArt, art);
    if (ni.src === oi.src) return;
    var pre = new Image();
    pre.onload = function () {
      var done = function () { if (oldArt.isConnected) oi.parentNode.replaceChild(pre, oi); };
      if (pre.decode) pre.decode().then(done, done); else done();
    };
    pre.src = ni.src;
  }
  function renderNP(first) {
    var np = $('.np'); if (!np) return;
    var s = Player.current; if (!s) { UI.closeOverlay(); return; }
    var focusAct = document.activeElement && document.activeElement.getAttribute('data-act');
    // a row picked in the panel (Up next track, station): after the rebuild, focus goes back to that same row, at the same scroll
    var pa = document.activeElement, pp = $('#np-panel'), keep = null;
    if (pp && pa && pp.contains(pa)) keep = { act: pa.getAttribute('data-act'), i: pa.getAttribute('data-i'), id: pa.getAttribute('data-id'), top: pp.scrollTop, tab: npTab };
    if (s.radio) return renderRadioNP(np, s, first, focusAct, keep);
    if (npTab === 'stations') npTab = 'queue';
    setNPBg(s.albumId || s.coverArt);
    var oldArt = np.querySelector('.np-art');
    np.innerHTML =
      '<div class="np-shade"></div>' +
      '<div class="np-left" data-col><div class="np-back" data-group="np-back" data-right-to=".np-tabs [data-act=np-tab][data-v=queue]"><button class="ib back f" tabindex="-1" data-act="close-overlay" title="Back">' + icon('chevron-left') + '</button></div>' + UI.img(s.coverArt || s.albumId, 800, 'np-art') +
      '<div class="np-meta"><div class="np-title">' + esc(s.title) + '</div>' +
      '<div class="np-sub"><span class="np-artists">' + UI.artistLinks(s.artist, s.artists, s.artistId) + '</span>' +
      (s.album ? '<span class="dot">•</span><button class="meta-link f" tabindex="-1" data-act="np-album">' + esc(s.album) + '</button>' : '') +
      (s.year ? '<span class="dot">•</span><span>' + s.year + '</span>' : '') + '</div>' +
      '<div data-right-direct>' + UI.rateBtn('current', s) + '</div>' + // the stars are alone on their line: Right goes straight to the playing track
      '<div class="np-tech">' + esc([s.suffix && s.suffix.toUpperCase(), s.bitRate && s.bitRate + ' kbps', s.samplingRate && (s.samplingRate / 1000) + ' kHz'].filter(Boolean).join(' • ')) + '</div></div>' +
      '<div class="np-prog"><span class="np-t">' + UI.dur(Player.time) + '</span><div class="slider big f" tabindex="-1" data-slider data-act="seek" id="np-slider"><div class="sl-track"><div class="sl-fill"></div><div class="sl-knob"></div></div></div><span class="np-d">' + UI.dur(Player.duration) + '</span></div>' +
      '<div class="np-ctl" data-group="np-ctl" data-restore>' +
      '<button class="ib big f np-shuffle' + (Player.shuffle ? ' on' : '') + '" tabindex="-1" data-act="shuffle">' + icon('shuffle') + '</button>' +
      '<button class="ib big f" tabindex="-1" data-act="prev">' + icon('skip-back') + '</button>' +
      '<button class="np-play f" tabindex="-1" data-act="toggle">' + icon(Player.paused ? 'play' : 'pause') + '</button>' +
      '<button class="ib big f" tabindex="-1" data-act="next">' + icon('skip-forward') + '</button>' +
      '<button class="ib big f np-repeat' + (Player.repeat !== 'off' ? ' on' : '') + '" tabindex="-1" data-act="repeat">' + icon(Player.repeat === 'one' ? 'repeat-1' : 'repeat') + '</button>' +
      '<button class="ib big f fav' + (s.starred ? ' on' : '') + '" tabindex="-1" data-act="star-current">' + icon('heart') + '</button>' +
      '</div></div>' +
      '<div class="np-right" data-col data-right="#np-panel .playing .tr-main, #np-panel .playing .ir-main, #np-panel .ir-main.playing"><div class="np-top" data-bar data-group="np-top" data-left=".np-back .back"><div class="np-tabs">' +
      '<button class="tab f' + (npTab === 'queue' ? ' on' : '') + '" tabindex="-1" data-act="np-tab" data-v="queue">Up next</button>' +
      '<button class="tab f' + (npTab === 'lyrics' ? ' on' : '') + '" tabindex="-1" data-act="np-tab" data-v="lyrics">Lyrics</button>' +
      '<button class="tab f' + (npTab === 'related' ? ' on' : '') + '" tabindex="-1" data-act="np-tab" data-v="related">Related</button>' +
      '</div><div class="np-qbar" id="np-qbar"' + (npTab === 'queue' ? '' : ' hidden') + '><span class="muted" id="np-qcount"></span>' +
      '<button class="pill f" tabindex="-1" data-act="q-clear">' + icon('x') + 'Clear</button></div>' +
      '<div class="np-qbar" id="np-rbar" hidden><span class="muted" id="np-rcount"></span>' +
      '<button class="pill f" tabindex="-1" data-act="rel-play">' + icon('play') + 'All</button>' +
      '<button class="pill f" tabindex="-1" data-act="rel-next">' + icon('queue-next') + 'All</button>' +
      '<button class="pill f" tabindex="-1" data-act="rel-queue">' + icon('queue-last') + 'All</button></div></div>' +
      '<div class="np-panel vscroll" id="np-panel" data-left=".np-back .back"></div></div>';
    keepNPArt(oldArt, np);
    bindSlider(np.querySelector('#np-slider'));
    np.querySelector('#np-slider').style.setProperty('--p', (Player.duration ? Player.time / Player.duration * 100 : 0) + '%');
    renderNPPanel(keep && keep.tab === npTab ? keep : null);
    if (!first && focusAct && !(keep && keep.tab === npTab)) { var f = np.querySelector('[data-act="' + focusAct + '"]' + (focusAct === 'np-tab' ? '.on' : '')); if (f) Nav.focus(f, { noScroll: true }); }
  }
  // Now playing for an internet radio station: name, play / pause, and the other stations to switch to
  function renderRadioNP(np, s, first, focusAct, keep) {
    // with a station image: blurred like a track; without: the theme's page background
    setNPBg(s.coverArt || null);
    np.innerHTML = (s.coverArt ? '<div class="np-shade"></div>' : '') +
      '<div class="np-left" data-col><div class="np-back" data-group="np-back" data-right-to=".np-tabs [data-act=np-tab][data-v=queue]"><button class="ib back f" tabindex="-1" data-act="close-overlay" title="Back">' + icon('chevron-left') + '</button></div>' + UI.radioArt(s, 800, 'np-art') +
      '<div class="np-meta" id="np-radio-meta">' + radioNPMeta(s, Player.radioMeta) + '</div>' +
      // the same controls as for a track; all but Play / Pause greyed out, not focusable, not clickable
      '<div class="np-ctl" data-group="np-ctl" data-restore>' +
      '<button class="ib big f np-shuffle dis" tabindex="-1" data-act="shuffle" disabled>' + icon('shuffle') + '</button>' +
      '<button class="ib big f dis" tabindex="-1" data-act="prev" disabled>' + icon('skip-back') + '</button>' +
      '<button class="np-play f" tabindex="-1" data-act="toggle">' + icon(Player.paused ? 'play' : 'pause') + '</button>' +
      '<button class="ib big f dis" tabindex="-1" data-act="next" disabled>' + icon('skip-forward') + '</button>' +
      '<button class="ib big f np-repeat dis" tabindex="-1" data-act="repeat" disabled>' + icon('repeat') + '</button></div></div>' +
      // Stations to switch to, and the music queue (kept while the radio plays; picking a track there resumes it)
      '<div class="np-right" data-col data-right="#np-panel .playing .tr-main, #np-panel .playing .ir-main, #np-panel .ir-main.playing"><div class="np-top" data-bar data-group="np-top" data-left=".np-back .back"><div class="np-tabs">' +
      '<button class="tab f' + (npTab !== 'queue' ? ' on' : '') + '" tabindex="-1" data-act="np-tab" data-v="stations">Stations</button>' +
      '<button class="tab f' + (npTab === 'queue' ? ' on' : '') + '" tabindex="-1" data-act="np-tab" data-v="queue">Up next</button></div>' +
      '<div class="np-qbar" id="np-qbar" hidden><span class="muted" id="np-qcount"></span>' +
      '<button class="pill f" tabindex="-1" data-act="q-clear">' + icon('x') + 'Clear</button></div></div>' +
      '<div class="np-panel vscroll" id="np-panel" data-left=".np-back .back">' + UI.loading() + '</div></div>';
    if (npTab !== 'queue') npTab = 'stations';
    var kp = keep && keep.tab === npTab ? keep : null;
    renderNPPanel(kp);
    if (!first && focusAct && !kp) { var f = np.querySelector('[data-act="' + focusAct + '"]'); if (f) Nav.focus(f, { noScroll: true }); }
  }
  function renderNPPanel(keep) {
    var panel = $('#np-panel'); if (!panel) return;
    var s = Player.current;
    lastLine = -1;
    var qbar = $('#np-qbar'); if (qbar) qbar.hidden = npTab !== 'queue';
    var rbar = $('#np-rbar'); if (rbar) rbar.hidden = true; // shown once related tracks are found
    if (npTab === 'stations') {
      panel.innerHTML = UI.loading();
      API.radioStations().then(function (list) {
        var p = $('#np-panel'); if (!p || npTab !== 'stations') return;
        list = list.slice().sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
        p.innerHTML = UI.collection('radio', list, 'np-radio', 'list');
        UI.markPlaying();
        if (keep && keep.id) {
          var kf = p.querySelector('[data-act="' + keep.act + '"][data-id="' + keep.id + '"]');
          if (kf) { p.scrollTop = keep.top; Nav.focus(kf); }
        }
      });
      return;
    }
    if (npTab === 'queue') {
      // the whole queue: played tracks dimmed above the current one; keep focus on the same row when it changes
      var a = document.activeElement, keepI = panel.contains(a) ? a.getAttribute('data-i') : null, keepAct = a && a.getAttribute('data-act');
      if (keep && keep.i != null) { keepI = keep.i; keepAct = keep.act; }
      panel.innerHTML = queueList();
      UI.vActivate();
      if (keep) { panel.scrollTop = keep.top; UI.vRefresh(); } // the rebuilt panel starts at the top: back to where it was
      var qc = $('#np-qcount'); if (qc) qc.textContent = UI.plural(Player.queue.length, 'track');
      if (keepI != null) {
        var n = Math.min(+keepI, Player.queue.length - 1);
        var f = panel.querySelector('[data-act="' + keepAct + '"][data-i="' + n + '"]') || panel.querySelector('[data-act="q-go"][data-i="' + n + '"]');
        if (f) Nav.focus(f); else Nav.first(UI.topOverlay());
      } else {
        // start with the playing track near the top (rows are a fixed height, so this works for long, partly drawn queues too)
        if (Player.index > 0) { panel.scrollTop = Math.max(0, Player.index * 76 - 20); UI.vRefresh(); }
      }
    } else if (npTab === 'lyrics') {
      if (lyrFor === s.id && lyr !== undefined) return drawLyrics();
      panel.innerHTML = UI.loading();
      lyrFor = s.id; lyr = undefined;
      API.lyrics(s).then(function (l) { if (lyrFor !== s.id) return; lyr = l; drawLyrics(); });
    } else {
      panel.innerHTML = UI.loading();
      API.similarSongs(s.id, 30).then(function (songs) {
        if (npTab !== 'related' || !$('#np-panel')) return;
        relSongs = songs;
        var rb = $('#np-rbar'); if (rb) { rb.hidden = !songs.length; $('#np-rcount').textContent = UI.plural(songs.length, 'track'); }
        $('#np-panel').innerHTML = songs.length ? UI.trackTable(songs, { noAlbum: true, noHead: true, noFold: true, extra: ['year', null] }) : UI.empty('No related tracks found');
        UI.markPlaying();
      });
    }
  }
  // Down from the bar on top (tabs, Clear / All): the track or station playing now, else the first row; null = nothing to go to (Lyrics)
  Nav.setBarDown(function () {
    var panel = $('#np-panel'); if (!panel) return null;
    if (npTab === 'queue' && Player.index >= 0) {
      // long queues only draw the rows near the screen: scroll there first when the playing row isn't fully in view
      var top = Player.index * 76 + 20; // rows are a fixed height, under the panel's 20px padding
      if (top < panel.scrollTop || top + 76 > panel.scrollTop + panel.clientHeight) { panel.scrollTop = Math.max(0, top - 40); UI.vRefresh(); }
      var row = panel.querySelector('[data-act="q-go"][data-i="' + Player.index + '"]');
      if (row) return row;
    }
    return panel.querySelector('.playing .tr-main, .playing .ir-main, .ir-main.playing') || panel.querySelector('.tr-main, .ir-main');
  });
  function drawLyrics() {
    var panel = $('#np-panel'); if (!panel || npTab !== 'lyrics') return;
    if (!lyr || !lyr.lines.length) { panel.innerHTML = UI.empty('No lyrics for this track'); return; }
    panel.innerHTML = '<div class="lyrics' + (lyr.synced ? ' synced' : '') + '">' + lyr.lines.map(function (l, i) {
      return '<p data-i="' + i + '">' + (esc(l.v) || '&nbsp;') + '</p>';
    }).join('') + '</div>';
    syncLyrics(Player.time);
  }
  function syncLyrics(t) {
    if (npTab !== 'lyrics' || !lyr || !lyr.synced || lyrFor !== (Player.current && Player.current.id)) return;
    var ms = t * 1000, idx = -1;
    for (var i = 0; i < lyr.lines.length; i++) { if (lyr.lines[i].t <= ms) idx = i; else break; }
    if (idx === lastLine) return;
    lastLine = idx;
    var panel = $('#np-panel'); if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('.lyrics p'), function (p, i) {
      p.classList.toggle('on', i === idx); p.classList.toggle('past', i < idx);
    });
    var cur = panel.querySelector('.lyrics p.on');
    if (cur) panel.scrollTo({ top: cur.offsetTop - panel.clientHeight / 2 + cur.offsetHeight / 2, behavior: 'smooth' });
  }

  /* ---------- Queue drawer ---------- */
  // Up next: the whole queue as a track list (same columns as Related, no header) with an X per row
  function queueList() {
    var q = Player.queue;
    if (!q.length) return UI.empty('The queue is empty');
    return UI.trackTable(q, { noAlbum: true, noHead: true, queue: true, noFold: true, extra: [null, null] }); // artist only under the title (with the album it got too wide)
  }
  /* ---------- Helpers to resolve items ---------- */
  function item(el) { return UI.list(el.getAttribute('data-list'))[+el.getAttribute('data-i')]; }

  function songsFor(kind, obj) {
    if (kind === 'album') return API.album(obj.id).then(function (a) { return a.song || []; });
    if (kind === 'playlist') return API.playlist(obj.id).then(function (p) { return p.entry || []; });
    if (kind === 'artist') return API.artist(obj.id).then(function (ar) {
      var albums = (ar.album || []).slice().sort(function (x, y) { return (x.year || 0) - (y.year || 0); });
      return Promise.all(albums.map(function (a) { return API.album(a.id).catch(function () { return { song: [] }; }); }))
        .then(function (list) { return [].concat.apply([], list.map(function (a) { return a.song || []; })); });
    });
    if (kind === 'song') return Promise.resolve([obj]);
    if (kind === 'folder') return folderSongs(obj.id, PLAY_MAX);
    return Promise.resolve([]);
  }
  function folderSongs(id, max) {
    var out = [], queue = [id], visited = 0;
    function next() {
      if (!queue.length || out.length >= max || visited >= 60) return Promise.resolve(out.slice(0, max));
      visited++;
      return API.musicDirectory(queue.shift()).then(function (r) {
        out = out.concat(r.songs);
        r.dirs.forEach(function (d) { queue.push(d.id); });
        return next();
      });
    }
    return next();
  }
  function kindOf(el) {
    var k = el.getAttribute('data-play');
    if (k) return k;
    if (/song|track|q-/.test(el.getAttribute('data-act') || '')) return 'song';
    return null;
  }
  function withSongs(kind, obj, fn) {
    songsFor(kind, obj).then(function (songs) {
      if (!songs.length) { UI.toast('No tracks'); return; }
      fn(songs);
    }).catch(function (e) { UI.toast(e.message); });
  }

  function toggleStar(obj, kind, btn) {
    var on = !obj.starred;
    API.star(obj.id, on, kind).then(function () {
      obj.starred = on ? new Date().toISOString() : undefined;
      if (btn) btn.classList.toggle('on', on);
      var c = Player.current;
      if (c && kind === 'song' && c.id === obj.id) { c.starred = obj.starred; $('#pb-fav').classList.toggle('on', on); }
      Player.queue.forEach(function (q) { if (q.id === obj.id) q.starred = obj.starred; });
      UI.toast(on ? 'Added to favorites' : 'Removed from favorites');
    }).catch(function (e) { UI.toast(e.message); });
  }

  // "Go to <name>" for each artist, like Feishin: a track's artists (else its album artists), an album's album artists
  function goArtists(x, album) {
    var l = (x.artists && x.artists.length ? x.artists : !album && x.albumArtists) || [], seen = {}, out = [];
    if (!l.length && x.artistId) l = [{ id: x.artistId, name: x.artist }];
    l.forEach(function (p) {
      if (!p || !p.id || seen[p.id]) return; seen[p.id] = 1;
      out.push({ icon: 'user', label: 'Go to ' + (p.name || 'artist'), run: function () { closeAll(); go('artist', { id: p.id }); } });
    });
    return out;
  }
  function songMenu(s) {
    UI.menu(s.title, [
      { icon: 'play', label: 'Play now', run: function () { Player.playNow(s); } },
      { icon: 'queue-next', label: 'Play next', run: function () { Player.playNext([s]); } },
      { icon: 'queue-last', label: 'Add to queue', run: function () { Player.addToQueue([s]); } },
      { icon: 'radio', label: 'Start radio', run: function () { startRadio(s); } },
      { icon: 'disc-3', label: 'Go to album', run: function () { closeAll(); go('album', { id: s.albumId }); } }
    ].concat(goArtists(s))); // favorites: the heart button next to the menu
  }
  // the menu of a track in Up next (select the row to play it, X to remove it)
  function queueMenu(i) {
    var s = Player.queue[i]; if (!s) return;
    var items = [];
    if (i !== Player.index && i !== Player.index + 1) items.push({ icon: 'queue-next', label: 'Play next', run: function () { Player.moveNext(i); } });
    items.push(
      { icon: 'radio', label: 'Start radio', run: function () { startRadio(s); } },
      { icon: 'disc-3', label: 'Go to album', run: function () { closeAll(); go('album', { id: s.albumId }); } });
    UI.menu(s.title, items.concat(goArtists(s)));
  }
  function markFav(s) {
    Array.prototype.forEach.call(document.querySelectorAll('.tr[data-song="' + s.id + '"] .fav'), function (b) { b.classList.toggle('on', !!s.starred); });
  }
  function startRadio(s) {
    API.similarSongs(s.id, 50).then(function (list) {
      list = list.filter(function (x) { return x.id !== s.id; });
      if (!list.length) { UI.toast('No similar tracks found'); return; } // leave the queue alone
      Player.playList([s].concat(list), 0);
      UI.toast('Radio started from ' + s.title);
    });
  }
  // radio from an album / artist: tracks similar to the artist (wipes the queue, like Start radio on a track)
  function radioFrom(name, artistId) {
    if (!artistId) { UI.toast('No similar tracks found'); return; }
    API.similarSongs(artistId, 50).then(function (list) {
      if (!list.length) { UI.toast('No similar tracks found'); return; }
      Player.playList(list, 0);
      UI.toast('Radio started from ' + name);
    });
  }
  function closeAll() { while (UI.hasOverlay()) UI.closeOverlay(); }

  /* ---------- Ratings ---------- */
  function rateTarget(el) {
    var kind = el.getAttribute('data-kind');
    if (el.getAttribute('data-list')) return item(el);
    if (kind === 'current') return Player.current;
    return App.ctxItem; // album or artist page
  }
  function applyRating(obj, value) {
    if (!obj) return;
    API.setRating(obj.id, value).then(function () {
      obj.userRating = value || undefined;
      // the same item can be on screen more than once (track table, Now playing, queue copies)
      Player.queue.forEach(function (q) { if (q.id === obj.id) q.userRating = obj.userRating; });
      if (Player.current && Player.current.id === obj.id) Player.current.userRating = obj.userRating;
      Array.prototype.forEach.call(document.querySelectorAll('.rate[data-rid="' + obj.id + '"]'), function (b) {
        Array.prototype.forEach.call(b.querySelectorAll('.st'), function (st, k) { st.classList.toggle('on', k < (value || 0)); });
      });
      UI.toast(value ? 'Rated ' + value + (value === 1 ? ' star' : ' stars') : 'Rating removed');
    }).catch(function (e) { UI.toast(e.message); });
  }
  var ratePick = null;
  function openRatePicker(btn) {
    var obj = rateTarget(btn); if (!obj) return;
    ratePick = { obj: obj, value: obj.userRating || 0 };
    UI.openOverlay('<div class="rate-panel"><h2>' + esc(obj.title || obj.name || '') + '</h2>' +
      '<div class="muted">' + esc(obj.artist && obj.title ? obj.artist : '') + '</div>' +
      '<button class="rate-big f autofocus" tabindex="-1" data-act="rate-save">' + UI.stars(ratePick.value) + '</button>' +
      '<div class="rate-val"></div><div class="rate-help">Left / Right to choose, OK to save, Back to cancel</div></div>', 'rate-ov', function () { ratePick = null; });
    drawRatePick();
  }
  function drawRatePick() {
    var big = document.querySelector('.rate-big'); if (!big || !ratePick) return;
    Array.prototype.forEach.call(big.querySelectorAll('.st'), function (st, k) { st.classList.toggle('on', k < ratePick.value); st.setAttribute('data-act', 'rate-pick'); });
    document.querySelector('.rate-val').textContent = ratePick.value ? ratePick.value + (ratePick.value === 1 ? ' star' : ' stars') : 'No rating';
  }

  /* ---------- Actions ---------- */
  var heroTimer = null, heroIdx = 0;
  function heroShow(i) {
    var slides = document.querySelectorAll('.hero-slide'); if (!slides.length) return;
    heroIdx = (i + slides.length) % slides.length;
    Array.prototype.forEach.call(slides, function (s, k) { s.classList.toggle('on', k === heroIdx); });
    Array.prototype.forEach.call(document.querySelectorAll('.hero-dots i'), function (d, k) { d.classList.toggle('on', k === heroIdx); });
  }
  // reset: true when the Home page is (re)rendered, false when the user skips slides
  function startHero(reset) {
    stopHero();
    if (reset !== false) heroIdx = 0;
    heroTimer = setInterval(function () {
      var a = document.activeElement;
      // don't rotate while the user is on the banner, so Play / Open album act on the album they see
      if (document.hidden || (a && a.closest && a.closest('.hero'))) return;
      heroShow(heroIdx + 1);
    }, 9000);
  }
  function stopHero() { clearInterval(heroTimer); heroTimer = null; }

  // re-render the current list page with new sort / direction / view, keeping focus on the button used
  function relist(params, act, sel, keepScroll) {
    var top = stack[stack.length - 1];
    Object.keys(params).forEach(function (k) { top.params[k] = params[k]; });
    render(top, { focusSel: sel || '#view [data-act="' + act + '"]', keepScroll: keepScroll });
  }

  var actions = {
    nav: function (el) { closeAll(); go(el.getAttribute('data-v'), {}, { root: true, keepFocus: true }); },
    retry: function () { render(stack[stack.length - 1]); },
    'open-album': function (el) { closeAll(); go('album', { id: el.getAttribute('data-id') }); },
    'open-artist': function (el) { var id = el.getAttribute('data-id'); if (!id || id === 'undefined') return; closeAll(); go('artist', { id: id }); },
    'open-playlist': function (el) { closeAll(); go('playlist', { id: el.getAttribute('data-id') }); },
    'open-genre': function (el) { go('genre', { name: item(el).name }); },
    'sort-menu': function (el) {
      var page = el.getAttribute('data-page'), cur = el.getAttribute('data-v');
      UI.menu('Sort by', Views.SORTS[page].map(function (o) {
        return { icon: o[0] === cur ? 'check' : '', on: o[0] === cur, label: o[1], run: function () {
          Views.savePrefs(page, { sort: o[0], dir: o[2] }); // a new sort starts in its natural direction
          relist({ sort: o[0], dir: o[2] }, 'sort-menu');
        } };
      }));
    },
    'sort-dir': function (el) {
      var page = el.getAttribute('data-page'), dir = el.getAttribute('data-v') === 'asc' ? 'desc' : 'asc';
      Views.savePrefs(page, { dir: dir });
      relist({ dir: dir }, 'sort-dir');
    },
    'open-folder': function (el) {
      var top = stack[stack.length - 1], f = item(el);
      var trail = (top && top.name === 'folders' && top.params.trail ? top.params.trail : []).concat(f.name);
      go('folders', { id: f.id, name: f.name, trail: trail });
    },
    'folder-play': function () { var f = App.ctxFolder; if (f) withSongs('folder', f, function (s) { Player.playList(s, 0); }); },
    'genre-tab': function (el) {
      var v = el.getAttribute('data-v');
      relist({ tab: v, sort: undefined, dir: undefined, view: undefined, filters: undefined }, 'genre-tab', '#view .tab[data-v="' + v + '"]');
    },
    'filter-open': function (el) { Filters.open(el.getAttribute('data-page')); },
    'fl-row': function (el) { Filters.rowAction(el); },
    'fl-done': function () { UI.closeOverlay(); },
    'fl-clear': function () { Filters.clearAll(); },
    'view-toggle': function (el) {
      var page = el.getAttribute('data-page'), view = el.getAttribute('data-v') === 'list' ? 'grid' : 'list';
      Views.savePrefs(page, { view: view });
      relist({ view: view }, 'view-toggle');
    },
    // Home "See all": the Albums page with the matching sort (and its built-in filter), without the user's own filters
    'goto-albums-random': function () { go('albums', { sort: 'random', filters: {} }); },
    'goto-albums-newest': function () { go('albums', { sort: 'recently_added', dir: 'desc', filters: {} }); },
    'goto-albums-recent': function () { go('albums', { sort: 'play_date', dir: 'desc', filters: {} }); },
    'goto-albums-frequent': function () { go('albums', { sort: 'play_count', dir: 'desc', filters: {} }); },
    'go-back': function () { back(); },
    'play-radio': function (el) { var st = item(el); if (st) Player.playRadio(st); },
    'card-play': function (el) {
      cardSongs(el, function (s) { Player.playList(s, 0); });
    },
    'card-next': function (el) { cardSongs(el, function (s) { Player.playNext(s); }); },
    'card-last': function (el) { cardSongs(el, function (s) { Player.addToQueue(s); }); },
    'hero-play': function (el) { withSongs('album', UI.list(el.getAttribute('data-list'))[heroIdx], function (s) { Player.playList(s, 0); }); },
    'hero-open': function (el) { go('album', { id: UI.list(el.getAttribute('data-list'))[heroIdx].id }); },
    'hero-next': function () { heroShow(heroIdx + 1); startHero(false); },
    'hero-prev': function () { heroShow(heroIdx - 1); startHero(false); },
    'play-track': function (el) { Player.playNow(item(el)); },
    'star-song': function (el) { toggleStar(item(el), 'song', el); },
    'star-item': function (el) { toggleStar(item(el), el.getAttribute('data-kind'), el); },
    // ⋯ on an album / artist / playlist row in list view
    'menu-item': function (el) {
      var kind = el.getAttribute('data-kind'), x = item(el); if (!x) return;
      var items = [
        { icon: 'play', label: 'Play', run: function () { withSongs(kind, x, function (s) { Player.playList(s, 0); }); } },
        { icon: 'queue-next', label: 'Play next', run: function () { withSongs(kind, x, function (s) { Player.playNext(s); }); } },
        { icon: 'queue-last', label: 'Add to queue', run: function () { withSongs(kind, x, function (s) { Player.addToQueue(s); }); } }
      ];
      // radio from an album / artist: tracks similar to that artist
      if (kind !== 'playlist') items.push({ icon: 'radio', label: 'Start radio', run: function () { radioFrom(x.name, kind === 'artist' ? x.id : x.artistId); } });
      if (kind === 'album') items = items.concat(goArtists(x, true));
      UI.menu(x.name, items);
    },
    'menu-song': function (el) { songMenu(item(el)); },
    'menu-q': function (el) { queueMenu(+el.getAttribute('data-i')); },
    'play-ctx': function () { if (App.ctxSongs && App.ctxSongs.length) Player.playList(App.ctxSongs, 0); },
    'star-album': function (el) { toggleStar(App.ctxItem, 'album', el); },
    'star-artist': function (el) { toggleStar(App.ctxItem, 'artist', el); },
    'next-ctx': function () { if (App.ctxSongs && App.ctxSongs.length) Player.playNext(App.ctxSongs); },
    'last-ctx': function () { if (App.ctxSongs && App.ctxSongs.length) Player.addToQueue(App.ctxSongs); },
    'next-artist': function () { withSongs('artist', App.ctxItem, function (s) { Player.playNext(s); }); },
    'last-artist': function () { withSongs('artist', App.ctxItem, function (s) { Player.addToQueue(s); }); },
    'play-artist': function () { withSongs('artist', App.ctxItem, function (s) { Player.playList(s, 0); }); },
    'top-tab': function (el) {
      var v = el.getAttribute('data-v');
      try { localStorage.setItem('teledrome.toptab', v); } catch (e) {}
      relist({ tab: v, sort: undefined, dir: undefined, view: undefined, filters: undefined }, 'top-tab', '#view .tab[data-v="' + v + '"]');
    },
    // the round Play button of a list: shows Play next / Play / Add to queue (D-pad: Left / Right, OK; Back closes)
    'play-pop': function (el) {
      var w = el.closest('.pa'); if (!w) return;
      if (cardActs && cardActs.card === w) closeActs(); else openActs(w);
    },
    'play-list': function () { closeActs(); var q = Views.listQuery(); if (q) playList(q, 'play'); },
    'play-list-next': function () { closeActs(); var q = Views.listQuery(); if (q) playList(q, 'next'); },
    'play-list-last': function () { closeActs(); var q = Views.listQuery(); if (q) playList(q, 'last'); },
    'fav-tab': function (el) {
      var v = el.getAttribute('data-v');
      try { localStorage.setItem('teledrome.favtab', v); } catch (e) {}
      relist({ tab: v, sort: undefined, dir: undefined, view: undefined, filters: undefined }, 'fav-tab', '#view .tab[data-v="' + v + '"]');
    },
    /* ---------- Collections ---------- */
    'open-collection': function (el) { go('collection', { id: el.getAttribute('data-id') }); },
    // Save as collection (Albums, Tracks, genre pages): the list as it is now (sort, filters, view), under a name
    'col-save': function (el) {
      var page = el.getAttribute('data-page'), top = stack[stack.length - 1], pr = Views.prefs(page, top.params);
      var genre = page.indexOf('genre-') === 0 ? top.params.name : null;
      var what = page.indexOf('albums') >= 0 ? 'albums' : 'tracks';
      askName('Save as collection', (genre ? genre + ' ' + what : what.charAt(0).toUpperCase() + what.slice(1)) + ' (' + pr.label + ')', function (name) {
        var c = { id: Date.now().toString(36), name: name, page: page, sort: pr.sort, dir: pr.dir, filters: pr.filters, view: pr.view };
        if (genre) c.genre = genre;
        API.saveCollections(API.collections().concat([c]));
        UI.toast('Saved as collection "' + name + '"');
      });
    },
    'col-rename': function () {
      var top = stack[stack.length - 1], c = API.collections().filter(function (x) { return x.id === top.params.id; })[0];
      if (!c) return;
      askName('Rename collection', c.name, function (name) {
        API.saveCollections(API.collections().map(function (x) { if (x.id === c.id) x.name = name; return x; }));
        relist({}, 'col-rename', null, true);
      });
    },
    'col-delete': function () {
      var top = stack[stack.length - 1], c = API.collections().filter(function (x) { return x.id === top.params.id; })[0];
      if (!c) return;
      UI.menu('Delete "' + c.name + '"?', [
        { icon: 'trash-2', label: 'Delete collection', run: function () { API.saveCollections(API.collections().filter(function (x) { return x.id !== c.id; })); back(); } },
        { icon: 'x', label: 'Cancel', on: true, run: function () {} }
      ]);
    },
    toggle: function () { Player.toggle(); },
    next: function () { Player.next(); },
    prev: function () { Player.prev(); },
    shuffle: function () { Player.setShuffle(!Player.shuffle); UI.toast(Player.shuffle ? 'Shuffle on' : 'Shuffle off'); },
    repeat: function () { Player.cycleRepeat(); UI.toast({ off: 'Repeat off', all: 'Repeat all', one: 'Repeat one' }[Player.repeat]); },
    'star-current': function (el) { var s = Player.current; if (s) { toggleStar(s, 'song', el); setTimeout(function () { markFav(s); }, 400); } },
    'open-np': function () { openNP(); },
    'open-lyrics': function () { openNP('lyrics'); },
    'pb-album': function () { var s = Player.current; if (s && s.albumId) { closeAll(); go('album', { id: s.albumId }); } },
    'np-album': function () { actions['pb-album'](); },
    'np-tab': function (el) {
      npTab = el.getAttribute('data-v');
      Array.prototype.forEach.call(document.querySelectorAll('.np-tabs .tab'), function (t) { t.classList.toggle('on', t === el); });
      renderNPPanel();
    },
    // album description / artist bio: open in place (the header grows down, the content below moves down).
    // Less closes it and scrolls the page back to the top.
    'desc-more': function (el) {
      var d = el.previousElementSibling; if (!d || !d.classList.contains('dh-desc')) return;
      var open = d.classList.toggle('open');
      el.textContent = open ? 'Less' : 'More';
      if (!open) $('#main').scrollTop = 0;
    },
    'close-overlay': function () { UI.closeOverlay(); },
    'rate-open': function (el) { openRatePicker(el); },
    // Magic Remote pointer: clicking a star rates right away; clicking the current rating clears it
    'rate-set': function (el) {
      var btn = el.closest('.rate'), obj = btn && rateTarget(btn); if (!obj) return;
      var v = +el.getAttribute('data-v');
      applyRating(obj, v === obj.userRating ? 0 : v);
    },
    'rate-pick': function (el) { if (!ratePick) return; ratePick.value = +el.getAttribute('data-v'); var o = ratePick.obj, v = ratePick.value; UI.closeOverlay(); applyRating(o, v); },
    'rate-save': function () { if (!ratePick) return; var o = ratePick.obj, v = ratePick.value; UI.closeOverlay(); if (v !== (o.userRating || 0)) applyRating(o, v); },
    'q-go': function (el) { Player.go(+el.getAttribute('data-i')); },
    'q-remove': function (el) { Player.remove(+el.getAttribute('data-i')); },
    'q-clear': function () { Player.clearOthers(); },
    // Now playing > Related: the whole list
    'rel-play': function () { if (relSongs.length) Player.playList(relSongs.slice(), 0); },
    'rel-next': function () { if (relSongs.length) { Player.playNext(relSongs.slice()); UI.toast(UI.plural(relSongs.length, 'track') + ' will play next'); } },
    'rel-queue': function () { if (relSongs.length) { Player.addToQueue(relSongs.slice()); UI.toast(UI.plural(relSongs.length, 'track') + ' added to the queue'); } },
    set: function (el) {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      settings[k] = k === 'maxBitRate' ? +v : /^(scrobble|show[A-Z])/.test(k) ? v === 'true' : v;
      saveSettings();
      if (k === 'queueIcons') { relist({}, 'set', '#view [data-k="queueIcons"][data-v="' + v + '"]', true); return; }
      if (k === 'showStars' || k === 'showHearts') { applyMarks(); relist({}, 'set', '#view [data-k="' + k + '"][data-v="' + v + '"]', true); return; }
      Array.prototype.forEach.call(el.parentNode.children, function (c) { c.classList.toggle('on', c === el); });
      if (k === 'accent' || k === 'theme') applyAccent();
      if (k === 'maxBitRate' || k === 'format') Player.reloadSource();
    },
    // eye next to a sidebar entry in Settings: show / hide it (hidden entries stay in the order list)
    'nav-show': function (el) {
      var id = el.getAttribute('data-v'), k = NAV_OPTIONAL[id]; if (!k) return;
      settings[k] = !settings[k]; saveSettings(); buildSidebar();
      relist({}, 'nav-show', '#view [data-act="nav-show"][data-v="' + id + '"]', true);
      setTimeout(function () { Nav.scrollTo(document.activeElement); }, 50);
    },
    // Settings > Sidebar: move an entry up / down
    'nav-move': function (el) {
      var id = el.getAttribute('data-v'), d = +el.getAttribute('data-d'), order = navOrder();
      var i = order.indexOf(id), other = order[i + d];
      if (!other) return;
      order[i] = other; order[i + d] = id;
      settings.navOrder = order; saveSettings(); buildSidebar();
      var ni = i + d, fd = ni === 0 ? 1 : ni === order.length - 1 ? -1 : d; // at an end the button just used is disabled
      relist({}, 'nav-move', '#view [data-act="nav-move"][data-v="' + id + '"][data-d="' + fd + '"]', true);
      Nav.scrollTo(document.activeElement);
    },
    'side-fold': function () {
      settings.sideMini = !settings.sideMini; saveSettings();
      applySideMini();
      buildSidebar();
      // the page's columns depend on the sidebar width: redraw it (focus stays on the logo)
      relist({}, 'side-fold', '#sidebar .logo', true);
      Nav.focus(document.querySelector('#sidebar .logo'), { noScroll: true });
    },
    'nav-reset': function () { settings.navOrder = null; saveSettings(); buildSidebar(); relist({}, 'nav-reset', null, true); },
    /* Settings > Accounts */
    'acct-switch': function (el) { API.switchTo(el.getAttribute('data-v')); location.reload(); },
    'acct-add': function () { showLogin(null, { add: true }); },
    'acct-remove': function (el) {
      var id = el.getAttribute('data-v'), current = API.cfg && API.cfg.id === id;
      if (current) Player.clear();
      API.removeAccount(id);
      if (!current) { relist({}, 'acct-add', null, true); return; }
      if (API.accounts().length) { location.reload(); return; }
      API.clear(); showLogin();
    },
    /* Settings > Libraries: None (no filter = all, like Navidrome and Feishin), or any mix of the user's libraries */
    'lib-all': function () { API.setLibs(null); buildSidebar(); relist({}, 'lib-all', null, true); },
    // sidebar: pick the active library among those picked in Settings (like Plex)
    'lib-switch': function () {
      var cur = API.libActive;
      UI.menu('Library', ['all'].concat(API.libSwitch || []).map(function (id) {
        return { icon: id === cur ? 'check' : '', on: id === cur, label: libName(id) || id, run: function () {
          if (id === cur) return;
          API.setLibActive(id);
          buildSidebar();
          relist({}, 'lib-switch', '#sidebar .lib-btn'); // the page shows the new library (from the top); focus stays on the switcher
        } };
      }));
    },
    'lib-toggle': function (el) {
      var id = el.getAttribute('data-v');
      var sel = (API.libs || []).slice(), i = sel.indexOf(id);
      if (i >= 0) sel.splice(i, 1); else sel.push(id);
      API.setLibs(sel.length ? sel : null); // picking every library keeps them all picked (as Navidrome / Feishin); the last one off = None
      buildSidebar(); // the library switcher appears with two or more picked
      relist({}, 'lib-toggle', '#view [data-act="lib-toggle"][data-v="' + id + '"]', true);
    }
  };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var fn = actions[el.getAttribute('data-act')];
    if (fn) { e.preventDefault(); fn(el, e); }
  });

  // infinite loading when focus gets near the end of a list
  document.addEventListener('focusin', function (e) {
    var el = e.target, box = el.closest && el.closest('[data-more]');
    if (!box || !box._loadMore) return;
    if (UI.isVirtual(box)) {
      // virtual lists only hold a window of rows: compare the row's position with everything loaded so far
      var idx = +el.getAttribute('data-i'), len = UI.list(box.getAttribute('data-list')).length;
      if (idx >= len - 40) box._loadMore();
      return;
    }
    var items = box.querySelectorAll('.f'), i = Array.prototype.indexOf.call(items, el);
    if (i >= items.length - 24) box._loadMore();
  });
  $('#main').addEventListener('scroll', function () {
    var m = $('#main');
    if (m.scrollTop + m.clientHeight > m.scrollHeight - 600) {
      var box = $('#view [data-more]'); if (box && box._loadMore) box._loadMore();
    }
  });

  /* ---------- Remote keys ---------- */
  var K = Nav.KEYS;
  Nav.setBack(back);
  Nav.setKeyHandler(function (e) {
    var k = e.keyCode, el = document.activeElement;
    if (UI.hasOverlay('login')) return false;
    // OK on a cover: a short press opens it (on key up), a hold shows its Play next / Play / Add to queue buttons
    if (k === K.ENTER && okPress) return true; // auto-repeats while OK is held
    if (cardActs) {
      if (k === K.LEFT || k === K.RIGHT) {
        var ni = cardActs.i + (k === K.RIGHT ? 1 : -1);
        if (ni >= 0 && ni < cardActs.btns.length) { cardActs.i = ni; drawActs(); return true; }
        closeActs(); return false; // past the outer buttons: back to moving between items
      }
      if (k === K.ENTER) { var ab = cardActs.btns[cardActs.i]; closeActs(); actions[ab.getAttribute('data-act')](ab); return true; }
      if (k === K.BACK || k === K.ESC || k === K.BACKSPACE) { closeActs(); return true; }
      closeActs(); // Up / Down and other keys work as usual
    }
    var hold = k === K.ENTER && !document.body.classList.contains('pointer') && holdTarget(el);
    if (hold) {
      if (e.repeat) return true;
      okPress = { el: el, hold: hold, fired: false };
      okPress.timer = setTimeout(okHold, OK_HOLD_MS);
      return true;
    }
    if (UI.hasOverlay('rate-ov') && ratePick && (k === K.LEFT || k === K.RIGHT)) {
      ratePick.value = Math.max(0, Math.min(5, ratePick.value + (k === K.RIGHT ? 1 : -1)));
      drawRatePick();
      return true;
    }
    switch (k) {
      // a remote's Play / Pause key (one button may send Play, Pause or PlayPause): same as Red
      case K.PLAY: case K.PAUSE: case K.PLAYPAUSE: Player.toggle(); return true;
      case K.STOP: Player.stop(); return true;
      case K.FF: Player.seekBy(10); return true;
      case K.RW: Player.seekBy(-10); return true;
      case K.CH_UP: chDown(1); return true;
      case K.CH_DOWN: chDown(-1); return true;
      case K.RED: Player.toggle(); return true;
      case K.GREEN: case K.YELLOW:
        var kind = el && el.getAttribute ? kindOf(el) : null, obj = null;
        if (kind && el.getAttribute('data-list')) obj = item(el);
        if (!obj) { UI.toast('Select an album, artist, playlist or track first'); return true; }
        withSongs(kind, obj, function (s) { if (k === K.GREEN) Player.playNext(s); else Player.addToQueue(s); });
        return true;
      case K.BLUE: if (UI.hasOverlay('np-ov')) UI.closeOverlay(); else { closeAll(); openNP(); } return true;
      case K.DOWN:
        // at the last loaded row of a list that is still loading: wait for the next page instead of leaving the list
        var mb = el && el.closest && el.closest('[data-more]');
        var lastN = mb && mb.classList.contains('grid') ? UI.gridCols(mb) : 1;
        if (mb && UI.isVirtual(mb) && mb._hasMore && mb._hasMore() && +el.getAttribute('data-i') >= UI.list(mb.getAttribute('data-list')).length - lastN) {
          mb._loadMore();
          return true;
        }
        return false;
      case K.ENTER:
        if (el && el.tagName === 'INPUT' && !kbVisible && window.PalmSystem) { el.blur(); el.focus(); return true; }
        return false;
    }
    return false;
  });
  /* Long OK (D-pad): on a list row it opens the row's ⋯ menu; on a cover it shows the cover buttons.
     Cover buttons with the D-pad: hold OK on a cover -> Play next / Play / Add to queue appear with Play focused;
     Left / Right move between them, OK runs one, Back / Up / Down / past the outer ones closes them.
     Short vs long OK as in the Hearth launcher: the hold fires after OK_HOLD_MS while still held, a short press
     acts on key up (so a hold never opens the cover first); a key up without its key down is ignored. */
  var OK_HOLD_MS = 400;
  var okPress = null, cardActs = null;
  // what a long OK does on the focused item: a cover shows its buttons, a list row opens its ⋯ menu
  function holdTarget(el) {
    if (!el || !el.classList) return null;
    if (el.classList.contains('card') && el.querySelector('.card-acts')) return { acts: true };
    if (el.classList.contains('tr-main') || el.classList.contains('ir-main')) {
      var row = el.parentNode, menu = row && row.querySelector('[data-act="menu-song"], [data-act="menu-q"], [data-act="menu-item"]');
      if (menu) return { menu: menu };
    }
    return null;
  }
  function okHold() {
    var p = okPress; if (!p) return;
    p.fired = true;
    if (!p.el.isConnected || document.activeElement !== p.el) return;
    if (p.hold.acts) openActs(p.el); else if (p.hold.menu.isConnected) p.hold.menu.click();
  }
  function openActs(card) {
    closeActs();
    cardActs = { card: card, btns: Array.prototype.slice.call(card.querySelectorAll('.card-acts .ca')), i: 1 };
    card.classList.add('acts');
    drawActs();
  }
  function drawActs() { cardActs.btns.forEach(function (b, i) { b.classList.toggle('on', i === cardActs.i); }); }
  function closeActs() {
    if (!cardActs) return;
    cardActs.card.classList.remove('acts');
    cardActs.btns.forEach(function (b) { b.classList.remove('on'); });
    cardActs = null;
  }
  document.addEventListener('focusout', function (e) {
    if (!cardActs) return;
    if (e.target === cardActs.card) closeActs();
    // the list Play button: closes when focus moves elsewhere with the D-pad (the pointer clicks its buttons directly)
    else if (cardActs.card.classList.contains('pa') && cardActs.card.contains(e.target) && !document.body.classList.contains('pointer')) closeActs();
  });
  // pointer: a click outside the open list Play buttons closes them
  document.addEventListener('click', function (e) {
    if (cardActs && cardActs.card.classList.contains('pa') && !cardActs.card.contains(e.target)) closeActs();
  }, true);
  document.addEventListener('keyup', function (e) {
    if (e.keyCode !== K.ENTER || !okPress) return;
    var p = okPress; okPress = null; clearTimeout(p.timer);
    if (!p.fired && p.el.isConnected) p.el.click(); // a short press: open the cover as usual
  }, true);

  function seekFeedback(d) {
    if (!Player.current || Player.radio) return;
    Player.seekBy(d);
    UI.toast((d > 0 ? 'Forward ' : 'Back ') + UI.dur(Player.time) + ' / ' + UI.dur(Player.duration));
  }

  /* CH +/-: tap = next / previous track, hold = fast forward / rewind.
     Works with keyup events; if the TV sends none, auto-repeated keydowns tell us the key is still held. */
  var ch = null, keyupSeen = false;
  function chDown(dir) {
    var now = Date.now();
    if (ch && ch.dir === dir) { ch.last = now; ch.repeats++; return; }
    chEnd(false);
    ch = { dir: dir, start: now, last: now, repeats: 0, holding: false, lastSeek: 0 };
    ch.timer = setInterval(chTick, 100);
  }
  function chTick() {
    if (!ch) return;
    var now = Date.now();
    if (!ch.holding) {
      if (now - ch.start < 500) return;
      if (keyupSeen || ch.repeats > 0) ch.holding = true;
      else { chEnd(true); return; } // no keyup and no repeats: it was a tap
    }
    if ((!keyupSeen && now - ch.last > 350) || now - ch.start > 60000) { chEnd(false); return; } // repeats stopped = released
    if (now - ch.lastSeek >= 300) { ch.lastSeek = now; seekFeedback(ch.dir * 10); }
  }
  function chEnd(tap) {
    if (!ch) return;
    clearInterval(ch.timer);
    var c = ch; ch = null;
    if (tap) { if (c.dir > 0) Player.next(); else Player.prev(); }
  }
  document.addEventListener('keyup', function (e) {
    keyupSeen = true;
    if (ch && ((e.keyCode === K.CH_UP && ch.dir > 0) || (e.keyCode === K.CH_DOWN && ch.dir < 0))) chEnd(!ch.holding);
  }, true);

  document.addEventListener('keyboardStateChange', function (e) {
    kbVisible = !!(e.detail && e.detail.visibility);
    document.body.classList.toggle('kb', kbVisible);
    if (!kbVisible) Array.prototype.forEach.call(document.querySelectorAll('.hov'), function (h) { h.classList.remove('hov'); });
  });

  /* ---------- Login ---------- */
  // opts.add: adding another account from Settings (Cancel / Back returns to the app)
  var loginAdding = false;
  function showLogin(err, opts) {
    opts = opts || {};
    loginAdding = !!opts.add;
    closeAll();
    if (!loginAdding) document.body.classList.add('logged-out');
    var c = loginAdding ? { server: API.cfg ? API.cfg.server : '' } : (API.load() || {});
    var el = UI.openOverlay(
      '<div class="login"><div class="login-card">' +
      '<div class="brand big"><div class="logo">' + icon('teledrome', 'logo-ic') + '</div><span>Teledrome</span></div>' +
      '<p class="muted">Connect to your Navidrome server</p>' +
      '<label>Server address</label><input class="f autofocus" tabindex="-1" id="lg-server" type="url" placeholder="https://music.example.com" value="' + esc(c.server || '') + '">' +
      '<label>Username</label><input class="f" tabindex="-1" id="lg-user" type="text" autocomplete="off" value="' + esc(c.user || '') + '">' +
      '<label>Password</label><input class="f" tabindex="-1" id="lg-pass" type="password" value="' + esc(c.pass || '') + '">' +
      '<div class="login-err" id="lg-err">' + esc(err || '') + '</div>' +
      '<button class="pill f primary wide" tabindex="-1" id="lg-go">' + (loginAdding ? 'Add account' : 'Connect') + '</button>' +
      (loginAdding ? '<button class="pill f wide lg-cancel" tabindex="-1" data-act="close-overlay">Cancel</button>' : '') + '</div></div>', 'login');
    if (loginAdding) el.querySelector('.login-card > p').textContent = 'Add another account';
    var ids = ['lg-server', 'lg-user', 'lg-pass'];
    ids.forEach(function (id, i) {
      el.querySelector('#' + id).addEventListener('submit-input', function () {
        var nx = i < 2 ? el.querySelector('#' + ids[i + 1]) : el.querySelector('#lg-go');
        this.blur(); Nav.focus(nx);
      });
    });
    el.querySelector('#lg-go').addEventListener('click', function () {
      var cfg = { server: API.normServer(el.querySelector('#lg-server').value), user: el.querySelector('#lg-user').value.trim(), pass: el.querySelector('#lg-pass').value };
      var errEl = el.querySelector('#lg-err');
      if (!cfg.server || !cfg.user) { errEl.textContent = 'Server and username are required'; return; }
      errEl.textContent = 'Connecting...';
      API.ndLogin(cfg).then(function (res) {
        if (!res.ok) { errEl.textContent = LOGIN_ERRORS[res.reason]; return; }
        API.save(cfg); // becomes the account used from now on, also at the next launch
        if (loginAdding) { location.reload(); return; }
        UI.closeOverlay(el);
        start();
      }).catch(function (e) {
        errEl.textContent = 'Could not connect: ' + e.message;
      });
    });
  }

  var LOGIN_ERRORS = {
    auth: 'Wrong username or password',
    notnd: 'This does not look like a Navidrome server',
    old: 'Teledrome needs Navidrome 0.65.0 or newer',
    network: 'Could not reach the server'
  };

  function start() {
    document.body.classList.remove('logged-out');
    buildPlayerBar();
    document.body.classList.toggle('side-mini', !!settings.sideMini);
    applyMarks();
    buildSidebar();
    Player.restore();
    updateTrack(); updateState();
    go('home', {}, { root: true });
  }

  Player.on('track', function () { updateTrack(); });
  Player.on('meta', radioMeta);
  Player.on('queue', function () { if (UI.hasOverlay('np-ov') && npTab === 'queue') renderNPPanel(); });
  Player.on('state', updateState);
  Player.on('time', updateTime);

  // a startup error shows on screen (with Retry) instead of leaving a blank page
  function safeStart() {
    try { start(); } catch (e) {
      closeAll();
      document.body.classList.add('logged-out');
      var el = UI.openOverlay('<div class="login"><div class="login-card">' +
        '<div class="brand big"><div class="logo">' + icon('teledrome', 'logo-ic') + '</div><span>Teledrome</span></div>' +
        '<p class="muted">Teledrome could not start</p><div class="login-err">' + esc((e && e.message) || String(e)) + '</div>' +
        '<button class="pill f primary wide autofocus" tabindex="-1" id="st-retry">Retry</button></div></div>', 'login');
      el.querySelector('#st-retry').addEventListener('click', function () { location.reload(); });
    }
  }

  var BOOT_WAIT = 15000; // the startup login gives up after this; a request that never answers would otherwise leave a blank screen
  function boot() {
    if (!(API.load() && API.cfg.server)) { showLogin(); return; }
    var box = document.createElement('div');
    box.className = 'boot';
    box.innerHTML = '<div class="brand big"><div class="logo">' + icon('teledrome', 'logo-ic') + '</div><span>Teledrome</span></div>' + UI.loading() +
      '<p class="muted">Connecting to ' + esc(API.cfg.server.replace(/^https?:\/\//, '')) + '...</p>';
    document.body.appendChild(box);
    var done = false, timer = null;
    var finish = function (res) {
      if (done) return;
      done = true; clearTimeout(timer);
      if (box.parentNode) box.parentNode.removeChild(box);
      if (res.ok) safeStart();
      else showLogin(LOGIN_ERRORS[res.reason]); // saved details stay filled in, so Connect retries
    };
    timer = setTimeout(function () { finish({ ok: false, reason: 'network' }); }, BOOT_WAIT);
    API.ndLogin().then(finish, function () { finish({ ok: false, reason: 'network' }); });
  }

  return {
    version: VERSION, settings: settings, boot: boot, navAll: function () { return navOrder().map(function (id) { return { item: NAV.filter(function (n) { return n[0] === id; })[0], optional: !!NAV_OPTIONAL[id], shown: !navHidden(id) }; }); }, startHero: startHero,
    relist: relist,
    replaceParams: function (p) { var t = stack[stack.length - 1]; if (t) Object.assign(t.params, p); },
    ctxSongs: null, ctxItem: null, ctxFolder: null
  };
})();

App.boot();
