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

  function persist(force) {
    if (radio && !force) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(queueKey(), JSON.stringify({
          queue: queue.slice(0, 2000), index: index, time: audio.currentTime || 0,
          shuffle: shuffle, repeat: repeat, original: original ? original.slice(0, 2000) : null, v2: true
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
      // older builds switched shuffle mode on with every Shuffle button: start once with it off (queue order kept)
      if (!s.v2) { shuffle = false; original = null; }
      load(false, s.time || 0);
    } catch (e) {}
  }

  function load(autoplay, startAt) {
    radio = null;
    var s = current();
    scrobbled = false;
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

  function playRadio(st) {
    if (!st || !st.streamUrl) return;
    radio = { id: st.id, title: st.name, artist: 'Internet radio', radio: true, streamUrl: st.streamUrl, homePageUrl: st.homePageUrl };
    errors = 0;
    audio.src = st.streamUrl;
    var p = audio.play();
    if (p && p.catch) p.catch(function () {});
    emit('track', radio);
  }

  function playList(songs, start, opts) {
    if (!songs || !songs.length) return;
    opts = opts || {};
    queue = songs.slice();
    original = null;
    index = start || 0;
    if (opts.shuffle) {
      // a Shuffle button (album, artist, favorites...): play this list once in random order.
      // It does not switch the player's shuffle mode on; that is only the shuffle button in the player bar.
      queue = shuffleArr(queue);
      index = 0;
    } else if (shuffle) {
      // keep shuffle mode on: shuffle the rest after the chosen track
      original = queue.slice();
      var chosen = queue.splice(index, 1)[0];
      queue = [chosen].concat(shuffleArr(queue));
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
    if (original) original = next ? original.concat(songs) : original.concat(songs);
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
    else if (repeat === 'all' || !auto) { if (repeat === 'all') go(0); }
    else { audio.pause(); emit('state'); }
  }

  function prev() {
    if (radio) return;
    if (audio.currentTime > 4 || index === 0) { audio.currentTime = 0; return; }
    go(index - 1);
  }

  function toggle() {
    if (!current()) return;
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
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

  function remove(i) {
    if (i < 0 || i >= queue.length) return;
    var wasCurrent = i === index;
    var removed = queue.splice(i, 1)[0];
    if (original) { var oi = original.indexOf(removed); if (oi >= 0) original.splice(oi, 1); }
    if (i < index) index--;
    if (wasCurrent) { if (index >= queue.length) index = queue.length - 1; load(!audio.paused); }
    else { emit('queue'); persist(); }
  }

  // Shuffle in the queue: mix up the tracks after the one playing now, once
  function shuffleUpcoming() {
    if (radio || index < 0 || index >= queue.length - 2) return;
    queue = queue.slice(0, index + 1).concat(shuffleArr(queue.slice(index + 1)));
    emit('queue'); persist();
  }

  // Clear in the queue: keep only the track playing now (it keeps playing), drop everything before and after it
  function clearOthers() {
    var cur = queue[index];
    if (radio) { queue = []; index = -1; original = null; emit('queue'); persist(true); return; } // nothing of the queue is playing
    if (!cur) { clear(); return; }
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
    if (s && !scrobbled && d && (audio.currentTime > d / 2 || audio.currentTime > 240)) {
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
    playNow: playNow,
    playNext: function (songs) { insert(songs, true); UI.toast(songs.length > 1 ? songs.length + ' tracks will play next' : 'Playing next'); },
    addToQueue: function (songs) { insert(songs, false); UI.toast(songs.length > 1 ? songs.length + ' tracks added to queue' : 'Added to queue'); },
    next: function () { next(false); }, prev: prev, toggle: toggle, go: go, remove: remove, clear: clear, clearOthers: clearOthers, shuffleUpcoming: shuffleUpcoming,
    play: function () { if (current() && audio.paused) toggle(); },
    pause: function () { audio.pause(); },
    stop: function () { audio.pause(); audio.currentTime = 0; },
    seek: function (t) { if (current() && !radio && isFinite(t)) audio.currentTime = Math.max(0, t); },
    seekBy: function (d) { if (current() && !radio) audio.currentTime = Math.max(0, audio.currentTime + d); },
    setShuffle: setShuffle, cycleRepeat: cycleRepeat,
    get queue() { return queue; }, get index() { return index; }, get current() { return current(); },
    get paused() { return audio.paused; }, get shuffle() { return shuffle; }, get repeat() { return repeat; },
    get time() { return audio.currentTime || 0; },
    get duration() { return radio ? 0 : audio.duration || (current() && current().duration) || 0; },
    reloadSource: function () { if (current() && !radio) { var t = audio.currentTime, p = !audio.paused; load(p, t); } }
  };
})();
