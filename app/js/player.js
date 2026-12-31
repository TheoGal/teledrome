/* Playback engine: queue, shuffle, repeat, scrobbling, persistence */
var Player = (function () {
  var audio = document.getElementById('audio');
  var queue = [], index = -1, original = null;
  var shuffle = false, repeat = 'off'; // off | all | one
  var listeners = {};
  var scrobbled = false, errors = 0, saveTimer = null;
  // internet radio: plays outside the queue, which stays as it was; anything from the library ends it
  var radio = null;

  function emit(ev, data) { (listeners[ev] || []).forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }
  function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }

  function settings() { return App.settings; }

  function current() { return radio || queue[index] || null; }

  function shuffleArr(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // each saved account keeps its own queue
  function queueKey() { return 'teledrome.queue.' + (API.cfg ? API.cfg.id : ''); }

  // The saved queue keeps only the song fields the app reads (the same set as API's native song shape): full Subsonic
  // song objects made a long queue too big for the web engine's ~5 MB localStorage. While the app runs the queue keeps
  // full objects. A new field read from queue tracks must be added here, or it is missing after a restart.
  var KEEP = ['id', 'title', 'artist', 'artistId', 'album', 'albumId', 'coverArt', 'duration', 'track', 'discNumber',
    'year', 'genre', 'starred', 'userRating', 'suffix', 'bitRate', 'samplingRate', 'playCount', 'artists', 'albumArtists'];
  function slim(list) {
    return list.slice(0, 2000).map(function (s) {
      var o = {};
      KEEP.forEach(function (k) { if (s[k] != null && s[k] !== '') o[k] = s[k]; });
      return o;
    });
  }

  function persist(force) {
    if (radio && !force) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(queueKey(), JSON.stringify({
          queue: slim(queue), index: index, time: audio.currentTime || 0, scrobbled: scrobbled,
          shuffle: shuffle, repeat: repeat, original: original ? slim(original) : null
        }));
      } catch (e) {}
    }, 500);
  }

  function restore() {
    try {
      var s = JSON.parse(localStorage.getItem(queueKey()) || 'null');
      if (!s || !s.queue || !s.queue.length) return;
      queue = s.queue; index = Math.min(s.index || 0, queue.length - 1);
      shuffle = !!s.shuffle; repeat = s.repeat || 'off'; original = s.original || null;
      load(false, s.time || 0, !!s.scrobbled); // remember a scrobble already sent, so reopening doesn't send it again
    } catch (e) {}
  }

  function load(autoplay, startAt, wasScrobbled) {
    if (radio) icyStop();
    radio = null;
    var s = current();
    scrobbled = !!wasScrobbled;
    if (!s) { audio.removeAttribute('src'); audio.load(); emit('track', null); emit('state'); return; }
    var st = settings();
    audio.src = API.streamUrl(s.id, { maxBitRate: st.maxBitRate, format: st.format === 'raw' ? '' : st.format });
    if (startAt) {
      var once = function () { audio.removeEventListener('loadedmetadata', once); try { audio.currentTime = startAt; } catch (e) {} };
      audio.addEventListener('loadedmetadata', once);
    }
    if (autoplay) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    }
    emit('track', s);
    emit('queue');
    persist();
  }

  // Radio "now playing" (ICY metadata, like Feishin's web player): while the station plays, every 12s open a second
  // request with Icy-MetaData: 1, read up to the first metadata block (StreamTitle='Artist - Title';) and close it.
  // Only works when the station allows cross-origin requests (CORS) and exposes icy-metaint; otherwise nothing shows.
  var icy = { timer: null, ctrl: null, meta: null, url: null };
  function icyStop() {
    clearInterval(icy.timer); icy.timer = null; icy.url = null;
    if (icy.ctrl) { try { icy.ctrl.abort(); } catch (e) {} icy.ctrl = null; }
    if (icy.meta) { icy.meta = null; emit('meta', null); }
  }
  function icyStart(url) {
    icyStop();
    if (!window.fetch || !window.ReadableStream) return;
    icy.url = url;
    setTimeout(icyPoll, 1500);
    icy.timer = setInterval(icyPoll, 12000);
  }
  function icyDecode(bytes) {
    var t = '';
    try { t = new TextDecoder('utf-8').decode(bytes); if (t.indexOf('\ufffd') >= 0) t = new TextDecoder('iso-8859-1').decode(bytes); } catch (e) { return null; }
    var m = /StreamTitle='([\s\S]*?)';/.exec(t);
    var st = m ? m[1].replace(/\0+$/, '').trim() : '';
    if (!st) return null;
    // "Artist - Title" (also with an en / em dash); no separator: the whole thing is the title
    var p = /^(.*?)\s+[-\u2013\u2014]\s+(.+)$/.exec(st);
    return p ? { artist: p[1].trim(), title: p[2].trim() } : { artist: '', title: st };
  }
  function icyPoll() {
    var url = icy.url;
    if (!url || !radio || radio.streamUrl !== url || audio.paused || !audio.getAttribute('src') || icy.ctrl) return;
    var ctrl = window.AbortController ? new AbortController() : null;
    icy.ctrl = ctrl || {};
    var reader = null, done = function (meta) {
      if (reader) { try { reader.cancel(); } catch (e) {} }
      if (ctrl) { try { ctrl.abort(); } catch (e) {} }
      if (icy.ctrl === (ctrl || icy.ctrl)) icy.ctrl = null;
      if (meta === undefined || icy.url !== url) return; // failed or station changed: keep what is shown
      var a = icy.meta, same = a && meta && a.title === meta.title && a.artist === meta.artist;
      if (!same && (a || meta)) { icy.meta = meta; emit('meta', meta); }
    };
    fetch(url, { headers: { 'Icy-MetaData': '1' }, cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      var mi = parseInt(r.headers.get('icy-metaint'), 10);
      if (!r.ok || !mi || !r.body) return done();
      reader = r.body.getReader();
      // skip mi audio bytes, then 1 length byte (x16), then the metadata; an empty block: try the next one (3 at most)
      var skip = mi, len = -1, meta = null, got = 0, blocks = 0;
      var pump = function () {
        return reader.read().then(function (c) {
          if (c.done) return done();
          var b = c.value, i = 0;
          while (i < b.length) {
            if (skip > 0) { var n = Math.min(skip, b.length - i); skip -= n; i += n; continue; }
            if (len < 0) {
              len = b[i++] * 16;
              if (!len) { if (++blocks >= 3) return done(null); skip = mi; len = -1; }
              else { meta = new Uint8Array(len); got = 0; }
              continue;
            }
            var k = Math.min(len - got, b.length - i);
            meta.set(b.subarray(i, i + k), got); got += k; i += k;
            if (got === len) return done(icyDecode(meta));
          }
          return pump();
        });
      };
      return pump();
    }).catch(function () { done(); });
  }

  function playRadio(st) {
    if (!st || !st.streamUrl) return;
    radio = { id: st.id, title: st.name, artist: 'Internet radio', radio: true, streamUrl: st.streamUrl, homePageUrl: st.homePageUrl, coverArt: st.coverArt };
    errors = 0;
    audio.src = st.streamUrl;
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
    emit('track', radio);
    icyStart(st.streamUrl);
  }

  // Play a whole list (Play buttons). Shuffle is only a mode (player bar): when it is on, the list plays in random
  // order and switching it off goes back to the list's own order.
  function playList(songs, start) {
    if (!songs || !songs.length) return;
    queue = songs.slice();
    original = null;
    index = start || 0;
    if (shuffle) {
      original = queue.slice();
      var chosen = start ? queue.splice(index, 1) : [];
      queue = chosen.concat(shuffleArr(queue));
      index = 0;
    }
    errors = 0;
    load(true);
  }

  function insert(songs, next) {
    if (!songs || !songs.length) return;
    if (!queue.length) { playList(songs, 0); return; }
    var at = next ? index + 1 : queue.length;
    Array.prototype.splice.apply(queue, [at, 0].concat(songs));
    if (original) original = original.concat(songs);
    emit('queue'); persist();
  }

  // A single track picked anywhere: it plays now, put in the queue right after the current position;
  // the rest of the queue stays as it was and continues after it (Ted's rule)
  function playNow(s) {
    if (!s) return;
    if (!queue.length || index < 0) { playList([s], 0); return; }
    queue.splice(index + 1, 0, s);
    if (original) original.push(s);
    index++;
    load(true);
  }

  function go(i, autoplay) {
    if (i < 0 || i >= queue.length) return;
    index = i; load(autoplay !== false);
  }

  function next(auto) {
    if (radio) { if (auto) emit('state'); return; }
    if (!queue.length) return;
    if (auto && repeat === 'one') { audio.currentTime = 0; audio.play(); return; }
    if (index + 1 < queue.length) go(index + 1);
    else if (repeat === 'all' || !auto) {
      if (repeat !== 'all') return;
      // shuffle + repeat all: every round is a new random order (not the same shuffled order again)
      if (shuffle && queue.length > 2) { var last = queue[index]; queue = shuffleArr(queue.slice()); if (queue[0] === last) queue.push(queue.shift()); emit('queue'); }
      go(0);
    }
    else { audio.pause(); emit('state'); }
  }

  function prev() {
    if (radio) return;
    if (audio.currentTime > 4 || index === 0) { audio.currentTime = 0; return; }
    go(index - 1);
  }

  // radio has no real pause: pausing cuts the stream (nothing keeps downloading), Play reconnects to the live stream
  function cutRadio() { audio.pause(); audio.removeAttribute('src'); audio.load(); emit('state'); }
  function toggle() {
    if (!current()) return;
    if (audio.paused) {
      if (radio && !audio.getAttribute('src')) audio.src = radio.streamUrl;
      var p = audio.play(); if (p && p.catch) p.catch(function () {});
    } else if (radio) cutRadio();
    else audio.pause();
  }
  // leaving the app (Home, another app): pause; a track stays where it was, radio is cut
  function suspend() {
    if (radio) { if (audio.getAttribute('src')) cutRadio(); }
    else if (current() && !audio.paused) audio.pause();
  }

  function setShuffle(on) {
    if (on === shuffle) return;
    shuffle = on;
    var cur = current();
    if (on) {
      original = queue.slice();
      var rest = queue.slice(0, index).concat(queue.slice(index + 1));
      queue = (cur ? [cur] : []).concat(shuffleArr(rest));
      index = cur ? 0 : -1;
    } else if (original) {
      queue = original; original = null;
      index = cur ? Math.max(0, queue.findIndex(function (s) { return s.id === cur.id; })) : 0;
    }
    emit('queue'); emit('state'); persist();
  }

  function cycleRepeat() {
    repeat = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
    emit('state'); persist();
  }

  // move a queued track to right after the current one
  function moveNext(i) {
    if (i < 0 || i >= queue.length || i === index || i === index + 1) return;
    var s = queue.splice(i, 1)[0];
    if (i < index) index--;
    queue.splice(index + 1, 0, s);
    emit('queue'); persist();
  }

  function remove(i) {
    if (i < 0 || i >= queue.length) return;
    var wasCurrent = i === index;
    var removed = queue.splice(i, 1)[0];
    if (original) { var oi = original.indexOf(removed); if (oi < 0) oi = original.findIndex(function (s) { return s.id === removed.id; }); if (oi >= 0) original.splice(oi, 1); } // by id too: after a restart they are separate copies
    if (i < index) index--;
    if (wasCurrent) { if (index >= queue.length) index = queue.length - 1; load(!audio.paused); }
    else { emit('queue'); persist(); }
  }

  // Clear in the queue: keep only the track playing now (it keeps playing), drop everything before and after it
  // Clear: everything but what's playing; when nothing else is left (only the playing track, or radio with an
  // empty queue) it clears that too -> nothing playing. So two presses in a row always end with nothing playing.
  function clearOthers() {
    var cur = queue[index];
    if (radio) {
      if (!queue.length) { clear(); return; }
      queue = []; index = -1; original = null; emit('queue'); persist(true); return; // nothing of the queue is playing
    }
    if (!cur || queue.length === 1) { clear(); return; }
    queue = [cur]; index = 0; original = null;
    emit('queue'); persist();
  }

  function clear() {
    queue = []; index = -1; original = null; audio.pause(); load(false);
  }

  audio.addEventListener('play', function () { emit('state'); });
  audio.addEventListener('pause', function () { emit('state'); persist(); });
  audio.addEventListener('playing', function () {
    errors = 0;
    var s = current();
    if (s && !s.radio && App.settings.scrobble && audio.currentTime < 2) API.scrobble(s.id, false);
  });
  audio.addEventListener('timeupdate', function () {
    if (radio) { emit('time', { t: audio.currentTime, d: 0, live: true }); return; }
    emit('time', { t: audio.currentTime, d: audio.duration || (current() && current().duration) || 0 });
    var s = current(), d = audio.duration || (s && s.duration) || 0;
    // only while playing: jumping to a position (restore, seek while paused) never scrobbles by itself
    if (s && !scrobbled && !audio.paused && d && (audio.currentTime > d / 2 || audio.currentTime > 240)) {
      scrobbled = true;
      if (App.settings.scrobble) API.scrobble(s.id, true);
    }
    if (Math.floor(audio.currentTime) % 10 === 0) persist();
  });
  audio.addEventListener('ended', function () { next(true); });
  audio.addEventListener('error', function () {
    if (!audio.getAttribute('src')) return;
    if (radio) { UI.toast('Could not play ' + radio.title); emit('state'); return; }
    errors++;
    UI.toast('Playback error' + (current() ? ': ' + current().title : ''));
    if (errors < 5 && index + 1 < queue.length) setTimeout(function () { next(true); }, 1200);
  });

  return {
    on: on, restore: restore,
    playList: playList, playRadio: playRadio,
    get radio() { return radio; },
    get radioMeta() { return radio ? icy.meta : null; }, // { artist, title } from the station, or null
    playNow: playNow,
    playNext: function (songs) { insert(songs, true); UI.toast(songs.length > 1 ? songs.length + ' tracks will play next' : 'Playing next'); },
    addToQueue: function (songs) { insert(songs, false); UI.toast(songs.length > 1 ? songs.length + ' tracks added to queue' : 'Added to queue'); },
    next: function () { next(false); }, prev: prev, toggle: toggle, go: go, remove: remove, moveNext: moveNext, clear: clear, clearOthers: clearOthers,
    play: function () { if (current() && audio.paused) toggle(); },
    pause: function () { if (radio) cutRadio(); else audio.pause(); },
    suspend: suspend,
    stop: function () { audio.pause(); audio.currentTime = 0; },
    seek: function (t) { if (current() && !radio && isFinite(t)) audio.currentTime = Math.max(0, t); },
    seekBy: function (d) { if (current() && !radio) audio.currentTime = Math.max(0, audio.currentTime + d); },
    setShuffle: setShuffle, cycleRepeat: cycleRepeat,
    get queue() { return queue; }, get index() { return index; }, get current() { return current(); },
    get paused() { return audio.paused; }, get shuffle() { return shuffle; }, get repeat() { return repeat; },
    get time() { return audio.currentTime || 0; },
    get duration() { return radio ? 0 : audio.duration || (current() && current().duration) || 0; },
    reloadSource: function () { if (current() && !radio) { var t = audio.currentTime, p = !audio.paused; load(p, t, scrobbled); } } // a quality change keeps the scrobble state
  };
})();
