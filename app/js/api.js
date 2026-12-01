/* Navidrome client: Navidrome's own API + its Subsonic API */
var API = (function () {
  var CLIENT = 'Teledrome-webOS';
  var cfg = null; // {server, user, pass}

  function load() {
    try { cfg = JSON.parse(localStorage.getItem('teledrome.auth') || 'null'); } catch (e) { cfg = null; }
    return cfg;
  }
  function save(c) { cfg = c; clearCache(); try { localStorage.setItem('teledrome.auth', JSON.stringify(c)); } catch (e) {} }
  function clear() { cfg = null; clearCache(); nd.token = null; nd.ok = false; try { localStorage.removeItem('teledrome.auth'); } catch (e) {} }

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
  var CACHEABLE = { getIndexes: 1, getMusicDirectory: 1, getAlbumList2: 1, getAlbum: 1, getArtists: 1, getArtist: 1, getArtistInfo2: 1, getTopSongs: 1, getPlaylists: 1, getPlaylist: 1, getGenres: 1, search3: 1, getStarred2: 1, getInternetRadioStations: 1, getLyricsBySongId: 1 };
  function cached(key, ok, fn) {
    if (!ok) return fn();
    var hit = memo[key];
    if (hit && Date.now() - hit.t < CACHE_MS) return hit.p;
    var pr = fn();
    memo[key] = { t: Date.now(), p: pr };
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

  function ndGet(path, params, retried) {
    var ok = !retried && !(params && params._sort === 'random');
    return cached('n:' + path + JSON.stringify(params || {}), ok, function () { return ndFetch(path, params, retried); });
  }
  function ndFetch(path, params, retried) {
    if (!nd.ok) return Promise.reject(new Error('Navidrome API not available'));
    var q = Object.keys(params || {}).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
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

  // native album -> Subsonic-shaped album
  function ndAlbum(a) {
    return {
      id: a.id, name: a.name, artist: a.albumArtist || a.artist, artistId: a.albumArtistId || a.artistId, coverArt: a.id,
      year: a.maxYear || a.minYear || a.year, songCount: a.songCount, duration: Math.round(a.duration || 0),
      genre: a.genre, starred: a.starred ? (a.starredAt || true) : undefined, userRating: a.rating || undefined
    };
  }

  // native artist -> Subsonic-shaped artist
  function ndArtist(a) {
    var st = a.stats || {}, aa = st.albumartist || st.total || {};
    return {
      id: a.id, name: a.name, coverArt: 'ar-' + a.id, albumCount: a.albumCount != null ? a.albumCount : aa.a,
      starred: a.starred ? (a.starredAt || true) : undefined, userRating: a.rating || undefined
    };
  }

  // native song -> Subsonic-shaped song, so the rest of the app needs no changes
  function ndSong(s) {
    return {
      id: s.id, title: s.title, artist: s.artist, artistId: s.artistId, album: s.album, albumId: s.albumId,
      coverArt: s.albumId, duration: Math.round(s.duration || 0), track: s.trackNumber, discNumber: s.discNumber,
      year: s.year, genre: s.genre || (s.genres && s.genres[0] && s.genres[0].name), starred: s.starred ? (s.starredAt || true) : undefined,
      suffix: s.suffix, bitRate: s.bitRate, samplingRate: s.sampleRate, playCount: s.playCount, userRating: s.rating || undefined
    };
  }

  return {
    load: load, save: save, clear: clear, normServer: normServer,
    get cfg() { return cfg; },
    clearCache: clearCache,
    get native() { return nd.ok; },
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
    ndGenres: function () { return ndGet('genre', { _sort: 'name', _order: 'ASC', _start: 0, _end: 2000 }).then(function (r) { return r.data || []; }); },
    ndTags: function () { return ndGet('tag', { _sort: 'name', _order: 'ASC', _start: 0, _end: 20000 }).then(function (r) { return r.data || []; }); },
    ndArtistSearch: function (q) {
      var p = { _sort: 'name', _order: 'ASC', _start: 0, _end: 40 };
      if (q) p.name = q;
      return ndGet('artist', p).then(function (r) { return r.data || []; });
    },
    ndPlaylists: function () { return ndGet('playlist', { _start: 0, _end: 1000 }).then(function (r) { return r.data || []; }); },
    musicFolders: function () {
      return call('getIndexes').then(function (r) {
        var dirs = [];
        arr(r.indexes && r.indexes.index).forEach(function (ix) { arr(ix.artist).forEach(function (a) { dirs.push({ id: a.id, name: a.name }); }); });
        return { dirs: dirs, songs: arr(r.indexes && r.indexes.child).filter(function (c) { return !c.isDir; }) };
      });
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
    ndCount: function (resource) {
      return ndGet(resource, { _start: 0, _end: 1 }).then(function (r) { return r.total; });
    },
    // playlist ids that are smart playlists (they carry rules)
    ndSmartPlaylists: function () {
      return ndGet('playlist', { _start: 0, _end: 1000 }).then(function (r) {
        var ids = {};
        (r.data || []).forEach(function (p) { if (p.rules) ids[p.id] = true; });
        return ids;
      });
    },
    ping: function (c) { return call('ping', {}, c); },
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
      return call('getAlbumList2', Object.assign({ type: type, size: size || 30, offset: offset || 0 }, extra || {}))
        .then(function (r) { return arr(r.albumList2 && r.albumList2.album); });
    },
    radioStations: function () {
      return call('getInternetRadioStations').then(function (r) { return arr(r.internetRadioStations && r.internetRadioStations.internetRadioStation); });
    },
    album: function (id) { return call('getAlbum', { id: id }).then(function (r) { return r.album; }); },
    artists: function () {
      return call('getArtists').then(function (r) {
        var out = [];
        arr(r.artists && r.artists.index).forEach(function (ix) { arr(ix.artist).forEach(function (a) { out.push(a); }); });
        return out;
      });
    },
    artist: function (id) { return call('getArtist', { id: id }).then(function (r) { return r.artist; }); },
    artistInfo: function (id) {
      return call('getArtistInfo2', { id: id }).then(function (r) { return r.artistInfo2 || {}; }).catch(function () { return {}; });
    },
    topSongs: function (name) {
      return call('getTopSongs', { artist: name, count: 10 }).then(function (r) { return arr(r.topSongs && r.topSongs.song); }).catch(function () { return []; });
    },
    similarSongs: function (id, count) {
      return call('getSimilarSongs2', { id: id, count: count || 50 }).then(function (r) { return arr(r.similarSongs2 && r.similarSongs2.song); }).catch(function () { return []; });
    },
    playlists: function () { return call('getPlaylists').then(function (r) { return arr(r.playlists && r.playlists.playlist); }); },
    playlist: function (id) { return call('getPlaylist', { id: id }).then(function (r) { return r.playlist; }); },
    genres: function () {
      return call('getGenres').then(function (r) {
        return arr(r.genres && r.genres.genre).map(function (g) {
          return { name: g.value, songCount: g.songCount, albumCount: g.albumCount };
        });
      });
    },
    search: function (q, counts) {
      counts = counts || {};
      return call('search3', {
        query: q, artistCount: counts.artist || 20, albumCount: counts.album || 30, songCount: counts.song || 50,
        songOffset: counts.songOffset || 0, albumOffset: counts.albumOffset || 0, artistOffset: counts.artistOffset || 0
      }).then(function (r) {
        var s = r.searchResult3 || {};
        return { artists: arr(s.artist), albums: arr(s.album), songs: arr(s.song) };
      });
    },
    starred: function () {
      return call('getStarred2').then(function (r) {
        var s = r.starred2 || {};
        return { artists: arr(s.artist), albums: arr(s.album), songs: arr(s.song) };
      });
    },
    star: function (id, on, kind) {
      var p = {}; p[kind === 'album' ? 'albumId' : kind === 'artist' ? 'artistId' : 'id'] = id;
      clearCache(); // favorites show up in many lists
      return call(on ? 'star' : 'unstar', p);
    },
    randomSongs: function (size, extra) {
      return call('getRandomSongs', Object.assign({ size: size || 50 }, extra || {})).then(function (r) { return arr(r.randomSongs && r.randomSongs.song); });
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
    },
    savePlayQueue: function (ids, current, pos) {
      return call('savePlayQueue', { id: ids, current: current, position: Math.floor(pos || 0) }).catch(function () {});
    }
  };
})();
