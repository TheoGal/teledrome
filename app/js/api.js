/* Navidrome client: Navidrome's own API + its Subsonic API */
var API = (function () {
  var CLIENT = 'Teledrome-webOS';
  var cfg = null; // the account in use: {id, server, user, pass}

  /* ---------- Saved accounts ----------
     teledrome.accounts = [{id, server, user, pass}], teledrome.current = id of the last one used (opened at launch).
     Queue and library choice are kept per account (keys end in .<id>). */
  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function accountId(c) { return md5(String(c.server).toLowerCase() + '|' + String(c.user).toLowerCase()).slice(0, 10); }
  function accounts() { return lsGet('teledrome.accounts', []); }
  function load() {
    var list = accounts(), cur = lsGet('teledrome.current', null);
    cfg = list.filter(function (a) { return a.id === cur; })[0] || list[0] || null;
    libSel = cfg ? lsGet('teledrome.libs.' + cfg.id, null) : null;
    libActive = cfg ? lsGet('teledrome.libActive.' + cfg.id, null) : null;
    return cfg;
  }
  // add or update an account (same server + user = same account) and make it the current one
  function save(c) {
    c = { id: accountId(c), server: c.server, user: c.user, pass: c.pass };
    var list = accounts().filter(function (a) { return a.id !== c.id; });
    list.unshift(c);
    lsSet('teledrome.accounts', list); lsSet('teledrome.current', c.id);
    cfg = c; libSel = lsGet('teledrome.libs.' + c.id, null); libActive = lsGet('teledrome.libActive.' + c.id, null); clearCache();
  }
  function switchTo(id) { lsSet('teledrome.current', id); }
  function removeAccount(id) {
    var list = accounts().filter(function (a) { return a.id !== id; });
    lsSet('teledrome.accounts', list);
    lsSet('teledrome.queue.' + id, null); lsSet('teledrome.libs.' + id, null); lsSet('teledrome.libActive.' + id, null); lsSet('teledrome.collections.' + id, null);
    if (lsGet('teledrome.current', null) === id) lsSet('teledrome.current', list[0] ? list[0].id : null);
  }
  function clear() { cfg = null; clearCache(); nd.token = null; nd.ok = false; }

  // Subsonic album list types -> Navidrome sort, order, filters (used when several libraries are picked)
  var NATIVE_LIST = {
    random: ['random', 'ASC'], newest: ['recently_added', 'DESC'], recent: ['play_date', 'DESC', { recently_played: 'true' }],
    frequent: ['play_count', 'DESC', { recently_played: 'true' }], highest: ['rating', 'DESC', { has_rating: 'true' }], alphabeticalByName: ['name', 'ASC'], starred: ['starred_at', 'DESC', { starred: 'true' }]
  };
  // run a Subsonic call once per picked library (musicFolderId) and merge, or once for all
  function perLib(fn, merge) {
    var L = libs();
    if (!L) return fn({});
    if (L.length === 1) return fn({ musicFolderId: L[0] });
    return Promise.all(L.map(function (id) { return fn({ musicFolderId: id }); })).then(merge);
  }
  function mergeById(rs, key) {
    var seen = {}, out = [];
    rs.forEach(function (r) { (r[key] || []).forEach(function (x) { if (!seen[x.id]) { seen[x.id] = 1; out.push(x); } }); });
    return out;
  }
  function mergeLists(rs) { return { artists: mergeById(rs, 'artists'), albums: mergeById(rs, 'albums'), songs: mergeById(rs, 'songs') }; }

  /* ---------- Libraries (Navidrome multi-library) ----------
     libSel = the ids picked in Settings (null = None = all libraries). With two or more picked, the sidebar's library
     switcher shows them and one is active at a time (libActive, remembered per account, like Plex); the filter is then
     that one library. Native lists get library_id (like Navidrome's own web UI); Subsonic calls get musicFolderId for one
     library, or are merged / sent to the native API for several. */
  var libSel = null, libActive = null;
  function picked() { return libSel && libSel.length ? libSel : null; }
  function switchable() { var p = picked(); return p && p.length >= 2 ? p : null; }
  // 'all' = every picked library at once (the switcher's "All libraries" entry)
  function active() { var p = switchable(); return !p ? null : libActive === 'all' || p.indexOf(libActive) >= 0 ? libActive : p[0]; }
  function libs() { var a = active(); return a && a !== 'all' ? [a] : picked(); }

  function normServer(s) {
    s = (s || '').trim().replace(/\/+$/, '');
    if (s && !/^https?:\/\//i.test(s)) s = 'https://' + s;
    return s;
  }

  // One salt per session: a fresh salt on every call made every cover art URL unique,
  // so the TV could never reuse an image it had already downloaded.
  var authCache = { key: null, value: null };
  function authParams(c) {
    c = c || cfg;
    var key = c.server + '|' + c.user + '|' + c.pass;
    if (authCache.key !== key) {
      var salt = Math.random().toString(36).slice(2, 10);
      authCache = { key: key, value: 'u=' + encodeURIComponent(c.user) + '&t=' + md5(c.pass + salt) + '&s=' + salt +
        '&v=1.16.1&c=' + encodeURIComponent(CLIENT) };
    }
    return authCache.value;
  }

  /* Short-lived memory cache, so going back to a page doesn't fetch it all again (Feishin does the same).
     Random lists are never cached; favorites changes clear it. */
  var CACHE_MS = 5 * 60 * 1000, memo = {};
  var CACHEABLE = { getIndexes: 1, getMusicDirectory: 1, getAlbumList2: 1, getAlbum: 1, getArtist: 1, getArtistInfo2: 1, getAlbumInfo2: 1, getTopSongs: 1, getPlaylists: 1, getPlaylist: 1, search3: 1, getStarred2: 1, getInternetRadioStations: 1, getMusicFolders: 1, getLyricsBySongId: 1 };
  function cached(key, ok, fn) {
    if (!ok) return fn();
    var hit = memo[key];
    if (hit && Date.now() - hit.t < CACHE_MS) return hit.p;
    var pr = fn(), now = Date.now();
    // expired entries are dropped as new ones come in (they would only be fetched again), so the cache doesn't keep growing
    Object.keys(memo).forEach(function (k) { if (now - memo[k].t >= CACHE_MS) delete memo[k]; });
    memo[key] = { t: now, p: pr };
    pr.catch(function () { if (memo[key] && memo[key].p === pr) delete memo[key]; });
    return pr;
  }
  function clearCache() { memo = {}; }

  function qs(params) {
    var out = [];
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (v === undefined || v === null || v === '') return;
      if (Array.isArray(v)) v.forEach(function (x) { out.push(k + '=' + encodeURIComponent(x)); });
      else out.push(k + '=' + encodeURIComponent(v));
    });
    return out.length ? '&' + out.join('&') : '';
  }

  function url(endpoint, params, c) {
    c = c || cfg;
    return c.server + '/rest/' + endpoint + '?' + authParams(c) + qs(params);
  }

  function call(endpoint, params, c) {
    var ok = !c && CACHEABLE[endpoint] && !(params && params.type === 'random');
    return cached('s:' + endpoint + JSON.stringify(params || {}), ok, function () { return rawCall(endpoint, params, c); });
  }
  function rawCall(endpoint, params, c) {
    return fetch(url(endpoint + '.view', Object.assign({ f: 'json' }, params || {}), c))
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (j) {
        var res = j['subsonic-response'];
        if (!res) throw new Error('Not a Subsonic server');
        if (res.status !== 'ok') throw new Error((res.error && res.error.message) || 'Request failed');
        return res;
      });
  }

  function arr(x) { return x ? (Array.isArray(x) ? x : [x]) : []; }

  /* ---- Navidrome's own API: login, sorting, counts, smart playlists. Subsonic API: everything else, like Feishin ---- */
  var nd = { token: null, ok: false };

  var MIN_VERSION = [0, 65, 0];
  function tooOld(v) {
    var m = /(\d+)\.(\d+)\.(\d+)/.exec(v || '');
    if (!m) return true;
    for (var i = 0; i < 3; i++) { var d = +m[i + 1] - MIN_VERSION[i]; if (d) return d < 0; }
    return false;
  }

  // Resolves to { ok, reason }: reason is 'auth' (wrong login), 'notnd' (not a Navidrome server), 'old' (before 0.65.0) or 'network'
  function ndLogin(c) {
    c = c || cfg;
    return fetch(c.server + '/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: c.user, password: c.pass })
    }).then(function (r) {
      if (r.status === 401) return { ok: false, reason: 'auth' };
      if (!r.ok) return { ok: false, reason: 'notnd' };
      return r.json().then(function (j) {
        if (!j.token) return { ok: false, reason: 'notnd' };
        return call('ping', {}, c).then(function (p) {
          if (p.type !== 'navidrome') return { ok: false, reason: 'notnd' };
          if (tooOld(p.serverVersion)) return { ok: false, reason: 'old' };
          nd.token = j.token; nd.ok = true;
          return { ok: true };
        }, function () { return { ok: false, reason: 'auth' }; });
      }, function () { return { ok: false, reason: 'notnd' }; });
    }, function () { return { ok: false, reason: 'network' }; }).then(function (res) {
      if (!res.ok) { nd.token = null; nd.ok = false; }
      return res;
    });
  }

  var LIB_SCOPED = { album: 1, song: 1, artist: 1, tag: 1, genre: 1 };
  function ndGet(path, params, retried) {
    if (LIB_SCOPED[path] && libs() && !(params && params.library_id)) params = Object.assign({ library_id: libs() }, params);
    var ok = !retried && !(params && params._sort === 'random');
    return cached('n:' + path + JSON.stringify(params || {}), ok, function () { return ndFetch(path, params, retried); });
  }
  function ndFetch(path, params, retried) {
    if (!nd.ok) return Promise.reject(new Error('Navidrome API not available'));
    var q = qs(params).slice(1); // arrays become repeated parameters (library_id=1&library_id=2)
    return fetch(cfg.server + '/api/' + path + (q ? '?' + q : ''), { headers: { 'x-nd-authorization': 'Bearer ' + nd.token } })
      .then(function (r) {
        if (r.status === 401 && !retried) return ndLogin().then(function (res) { if (!res.ok) throw new Error('Session expired'); return ndFetch(path, params, true); });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var fresh = r.headers.get('x-nd-authorization');
        if (fresh) nd.token = fresh.replace(/^Bearer\s+/i, '');
        var total = parseInt(r.headers.get('x-total-count') || '', 10);
        return r.json().then(function (data) { return { data: data, total: isNaN(total) ? null : total }; });
      });
  }

  // [{ id, name, ... }] -> [{ id, name }] (OpenSubsonic artists list)
  function idNames(l) { return l && l.length ? l.map(function (p) { return { id: p.id, name: p.name }; }) : undefined; }

  // native album -> Subsonic-shaped album
  function ndAlbum(a) {
    return {
      id: a.id, name: a.name, artist: a.albumArtist || a.artist, artistId: a.albumArtistId || a.artistId, coverArt: a.id,
      // original year first, as Navidrome's Subsonic API does for albums (and its year sort)
      year: a.maxOriginalYear || a.maxYear || a.minYear || a.year, songCount: a.songCount, duration: Math.round(a.duration || 0),
      genre: a.genre, starred: a.starred ? (a.starredAt || true) : undefined, userRating: a.rating || undefined,
      playCount: a.playCount, played: a.playDate,
      releaseTypes: (a.tags && a.tags.releasetype) || [], isCompilation: !!a.compilation,
      albumArtistIds: ((a.participants && a.participants.albumartist) || []).map(function (p) { return p.id; }).concat(a.albumArtistId ? [a.albumArtistId] : []),
      artists: idNames(a.participants && a.participants.albumartist) // album artists, as OpenSubsonic's album "artists"
    };
  }

  // native artist -> Subsonic-shaped artist
  function ndArtist(a) {
    var st = a.stats || {}, aa = st.albumartist || st.total || {};
    return {
      id: a.id, name: a.name, coverArt: 'ar-' + a.id, albumCount: a.albumCount != null ? a.albumCount : aa.a,
      songCount: a.songCount != null ? a.songCount : aa.s,
      starred: a.starred ? (a.starredAt || true) : undefined, userRating: a.rating || undefined,
      playCount: a.playCount, played: a.playDate
    };
  }

  // native song -> Subsonic-shaped song, so the rest of the app needs no changes
  function ndSong(s) {
    return {
      id: s.id, title: s.title, artist: s.artist, artistId: s.artistId, albumArtistId: s.albumArtistId, album: s.album, albumId: s.albumId,
      coverArt: s.albumId, duration: Math.round(s.duration || 0), track: s.trackNumber, discNumber: s.discNumber,
      year: s.year, genre: s.genre || (s.genres && s.genres[0] && s.genres[0].name), starred: s.starred ? (s.starredAt || true) : undefined,
      participants: s.participants, // { composer: [{ id, name }], ... } (native API), for role-based Play all
      artists: idNames(s.participants && s.participants.artist), albumArtists: idNames(s.participants && s.participants.albumartist),
      suffix: s.suffix, bitRate: s.bitRate, samplingRate: s.sampleRate, playCount: s.playCount, played: s.playDate, userRating: s.rating || undefined
    };
  }

  return {
    load: load, save: save, clear: clear, normServer: normServer,
    accounts: accounts, switchTo: switchTo, removeAccount: removeAccount,
    get libs() { return picked(); },          // the libraries picked in Settings (null = None)
    get libSwitch() { return switchable(); }, // the switcher's libraries (two or more picked), else null
    get libActive() { return active(); },
    // collections (saved album / track lists with their sort and filters, like Feishin's), kept per account on the TV
    collections: function () { return cfg ? lsGet('teledrome.collections.' + cfg.id, []) : []; },
    saveCollections: function (list) { if (cfg) lsSet('teledrome.collections.' + cfg.id, list && list.length ? list : null); },
    setLibActive: function (id) { libActive = id; lsSet('teledrome.libActive.' + cfg.id, id); clearCache(); },
    setLibs: function (ids) { libSel = ids && ids.length ? ids : null; lsSet('teledrome.libs.' + cfg.id, libSel); clearCache(); },
    libraries: function () {
      return call('getMusicFolders').then(function (r) { return arr(r.musicFolders && r.musicFolders.musicFolder).map(function (f) { return { id: String(f.id), name: f.name }; }); });
    },
    get cfg() { return cfg; },
    ndLogin: ndLogin,
    // Tracks with server-side sorting and a total count (Navidrome only)
    ndSongs: function (sort, order, start, end, filters) {
      return ndGet('song', Object.assign({ _sort: sort, _order: order, _start: start, _end: end }, filters || {})).then(function (r) {
        return { songs: (r.data || []).map(ndSong), total: r.total };
      });
    },
    // Albums with server-side sorting in either direction (Navidrome only)
    ndAlbums: function (sort, order, start, end, filters) {
      return ndGet('album', Object.assign({ _sort: sort, _order: order, _start: start, _end: end }, filters || {})).then(function (r) {
        return { albums: (r.data || []).map(ndAlbum), total: r.total };
      });
    },
    // Artists paged and sorted by Navidrome (like Feishin); filters.role picks artist or albumartist
    ndArtists: function (sort, order, start, end, filters) {
      return ndGet('artist', Object.assign({ _sort: sort, _order: order, _start: start, _end: end }, filters || {})).then(function (r) {
        return { artists: (r.data || []).map(ndArtist), total: r.total };
      });
    },
    // lists for the filter pickers
    // Genres page: genres are tags in Navidrome; /api/tag gives album and song counts for the picked libraries
    // (/api/genre has no counts, Subsonic getGenres ignores libraries)
    genreList: function () {
      return ndGet('tag', { tag_name: 'genre', _sort: 'name', _order: 'ASC', _start: 0, _end: 5000 }).then(function (r) {
        return (r.data || []).filter(function (t) { return t.tagName === 'genre' && (t.songCount || t.albumCount); })
          .map(function (t) { return { id: t.id, name: t.tagValue, albumCount: t.albumCount || 0, songCount: t.songCount || 0 }; });
      });
    },
    ndGenres: function () { return ndGet('genre', { _sort: 'name', _order: 'ASC', _start: 0, _end: 2000 }).then(function (r) { return r.data || []; }); },
    ndTags: function () { return ndGet('tag', { _sort: 'name', _order: 'ASC', _start: 0, _end: 20000 }).then(function (r) { return r.data || []; }); },
    ndArtistSearch: function (q) {
      var p = { _sort: 'name', _order: 'ASC', _start: 0, _end: 40 };
      if (q) p.name = q;
      return ndGet('artist', p).then(function (r) { return r.data || []; });
    },
    ndPlaylists: function () { return ndGet('playlist', { _start: 0, _end: 1000 }).then(function (r) { return r.data || []; }); },
    musicFolders: function () {
      return perLib(function (extra) {
        return call('getIndexes', extra).then(function (r) {
          var dirs = [];
          arr(r.indexes && r.indexes.index).forEach(function (ix) { arr(ix.artist).forEach(function (a) { dirs.push({ id: a.id, name: a.name }); }); });
          return { dirs: dirs, songs: arr(r.indexes && r.indexes.child).filter(function (c) { return !c.isDir; }) };
        });
      }, function (rs) { return { dirs: mergeById(rs, 'dirs'), songs: mergeById(rs, 'songs') }; });
    },
    musicDirectory: function (id) {
      return call('getMusicDirectory', { id: id }).then(function (r) {
        var kids = arr(r.directory && r.directory.child);
        return {
          dirs: kids.filter(function (c) { return c.isDir; }).map(function (c) { return { id: c.id, name: c.title, coverArt: c.coverArt }; }),
          songs: kids.filter(function (c) { return !c.isDir; })
        };
      });
    },
    setRating: function (id, rating) {
      clearCache();
      return call('setRating', { id: id, rating: rating || 0 });
    },
    // playlist ids that are smart playlists (they carry rules)
    ndSmartPlaylists: function () {
      return ndGet('playlist', { _start: 0, _end: 1000 }).then(function (r) {
        var ids = {};
        (r.data || []).forEach(function (p) { if (p.rules) ids[p.id] = true; });
        return ids;
      });
    },
    coverUrl: function (id, size) {
      if (!id || !cfg) return '';
      return url('getCoverArt', { id: id, size: size || 300 });
    },
    streamUrl: function (id, opts) {
      opts = opts || {};
      var p = { id: id };
      if (opts.maxBitRate) p.maxBitRate = opts.maxBitRate;
      if (opts.format) p.format = opts.format;
      return url('stream', p);
    },
    albumList: function (type, size, offset, extra) {
      size = size || 30; offset = offset || 0;
      var L = libs(), nat = NATIVE_LIST[type];
      // several libraries: Subsonic takes only one, so ask Navidrome's own API (it takes a list)
      if (L && L.length > 1 && nat) return API.ndAlbums(nat[0], nat[1], offset, offset + size, nat[2] || {}).then(function (r) { return r.albums; });
      var p = Object.assign({ type: type, size: size, offset: offset }, extra || {});
      if (L) p.musicFolderId = L[0];
      return call('getAlbumList2', p).then(function (r) { return arr(r.albumList2 && r.albumList2.album); });
    },
    radioStations: function () {
      return call('getInternetRadioStations').then(function (r) { return arr(r.internetRadioStations && r.internetRadioStations.internetRadioStation); });
    },
    album: function (id) { return call('getAlbum', { id: id }).then(function (r) { return r.album; }); },
    artist: function (id) { return call('getArtist', { id: id }).then(function (r) { return r.artist; }); },
    albumInfo: function (id) {
      return call('getAlbumInfo2', { id: id }).then(function (r) { return r.albumInfo || {}; }).catch(function () { return {}; });
    },
    artistInfo: function (id) {
      return call('getArtistInfo2', { id: id }).then(function (r) { return r.artistInfo2 || {}; }).catch(function () { return {}; });
    },
    // every album the artist is on (album artist or track artist; the latter is "Appears on"), newest first
    artistAlbums: function (id) {
      return API.ndAlbums('max_year', 'DESC', 0, 1000, { artist_id: id }).then(function (r) { return r.albums; });
    },
    // the artist's most played tracks (played ones only)
    artistTopTracks: function (id) {
      return API.ndSongs('play_count', 'DESC', 0, 10, { artists_id: id }).then(function (r) {
        return r.songs.filter(function (s) { return s.playCount > 0; });
      });
    },
    // hearted and / or rated tracks of the artist: rated first (best first), then hearted-only ones
    artistFavTracks: function (id, hearts, stars) {
      var get = function (on, sort, f) { return on ? API.ndSongs(sort, 'DESC', 0, 10, Object.assign({ artists_id: id }, f)).then(function (r) { return r.songs; }) : Promise.resolve([]); };
      return Promise.all([get(stars, 'rating', { has_rating: true }), get(hearts, 'starred_at', { starred: true })]).then(function (r) {
        var seen = {}, out = [];
        r[0].concat(r[1]).forEach(function (s) { if (!seen[s.id]) { seen[s.id] = 1; out.push(s); } });
        return out.slice(0, 10);
      });
    },
    similarSongs: function (id, count) {
      return call('getSimilarSongs2', { id: id, count: count || 50 }).then(function (r) { return arr(r.similarSongs2 && r.similarSongs2.song); }).catch(function () { return []; });
    },
    playlists: function () { return call('getPlaylists').then(function (r) { return arr(r.playlists && r.playlists.playlist); }); },
    playlist: function (id) { return call('getPlaylist', { id: id }).then(function (r) { return r.playlist; }); },
    search: function (q, counts) {
      counts = counts || {};
      return perLib(function (extra) {
        return call('search3', Object.assign({
          query: q, artistCount: counts.artist || 20, albumCount: counts.album || 30, songCount: counts.song || 50,
          songOffset: counts.songOffset || 0, albumOffset: counts.albumOffset || 0, artistOffset: counts.artistOffset || 0
        }, extra)).then(function (r) {
          var s = r.searchResult3 || {};
          return { artists: arr(s.artist), albums: arr(s.album), songs: arr(s.song) };
        });
      }, mergeLists);
    },
    starred: function () {
      return perLib(function (extra) {
        return call('getStarred2', extra).then(function (r) {
          var s = r.starred2 || {};
          return { artists: arr(s.artist), albums: arr(s.album), songs: arr(s.song) };
        });
      }, mergeLists);
    },
    star: function (id, on, kind) {
      var p = {}; p[kind === 'album' ? 'albumId' : kind === 'artist' ? 'artistId' : 'id'] = id;
      clearCache(); // favorites show up in many lists
      return call(on ? 'star' : 'unstar', p);
    },
    scrobble: function (id, submission) {
      return call('scrobble', { id: id, submission: submission ? 'true' : 'false', time: Date.now() }).catch(function () {});
    },
    lyrics: function (song) {
      // synced lyrics first, plain ones otherwise
      return call('getLyricsBySongId', { id: song.id }).then(function (r) {
        var list = arr(r.lyricsList && r.lyricsList.structuredLyrics);
        if (!list.length) return null;
        var best = list.filter(function (l) { return l.synced; })[0] || list[0];
        return { synced: !!best.synced, lines: arr(best.line).map(function (l) { return { t: l.start, v: l.value }; }) };
      }).catch(function () { return null; });
    }
  };
})();
