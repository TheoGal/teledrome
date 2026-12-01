/* Spatial (D-pad) navigation for the LG remote, plus Magic Remote pointer support */
var Nav = (function () {
  var KEYS = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 461, ESC: 27, BACKSPACE: 8,
    PLAY: 415, PAUSE: 19, PLAYPAUSE: 10252, STOP: 413, FF: 417, RW: 412,
    CH_UP: 33, CH_DOWN: 34, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406
  };
  var groupMemory = {};
  var backHandler = null, keyHandler = null;

  function visible(el) {
    if (!el.isConnected) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    var s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none';
  }

  function layer() {
    var layers = document.querySelectorAll('[data-layer]');
    return layers.length ? layers[layers.length - 1] : document.getElementById('app');
  }

  function candidates() {
    return Array.prototype.filter.call(layer().querySelectorAll('.f'), function (el) {
      return !el.disabled && visible(el);
    });
  }

  function groupOf(el) { var g = el && el.closest('[data-group]'); return g ? g : null; }

  function remember(el) {
    var rg = regionOf(el);
    if (rg) regionMem[rg] = el;
    var g = groupOf(el);
    if (g) groupMemory[g.getAttribute('data-group')] = el;
  }

  function focus(el, opts) {
    if (!el) return;
    remember(el);
    // pointer on screen: only hovering shows focus; remember where D-pad focus should land when it goes away
    if (pointer && el.tagName !== 'INPUT') { target = el; return; }
    el.focus({ preventScroll: true });
    if (!(opts && opts.noScroll)) scrollTo(el);
  }

  /* Glide scrolling: the D-pad sets a target and the list eases toward it every frame. While a key is held the
     target keeps moving ahead, so the list follows at a steady speed instead of jumping one row per key repeat. */
  var gliding = [], glideRaf = 0, MAX_SPEED = 12;
  function prop(ax) { return ax === 'x' ? 'scrollLeft' : 'scrollTop'; }
  function maxScroll(el, ax) { return ax === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight; }
  // where the element is heading (its target while gliding, else where it is)
  function glideTarget(el, ax) { var g = el._glide; return g && g[ax] != null ? g[ax] : el[prop(ax)]; }
  // how far it still has to go: rectangles measured now are this much off from where they will end up
  function pending(el, ax) { return glideTarget(el, ax) - el[prop(ax)]; } // vs the real (drawn) position, which rects reflect
  function glideTo(el, ax, v) {
    v = Math.max(0, Math.min(maxScroll(el, ax), Math.round(v)));
    el._glide = el._glide || {};
    el._glide[ax] = v;
    if (gliding.indexOf(el) < 0) gliding.push(el);
    if (!glideRaf) glideRaf = requestAnimationFrame(glideStep);
  }
  function glideStep() {
    glideRaf = 0;
    gliding = gliding.filter(function (el) {
      var g = el._glide, busy = false;
      if (!g || !el.isConnected) { el._glide = null; return false; }
      ['x', 'y'].forEach(function (ax) {
        if (g[ax] == null) return;
        var p = prop(ax), real = el[p], vk = 'v' + ax, pk = 'p' + ax;
        // our own (fractional) position, unless something else moved the list meanwhile
        var pos = g[pk] != null && Math.abs(g[pk] - real) < 2 ? g[pk] : real;
        var d = g[ax] - pos, v = g[vk] || 0;
        // smoothed velocity follower: steady speed while a key is held (the target keeps moving ahead),
        // a soft ease-out with no overshoot when it stops (k / a tuned so a single row settles in ~1/3 s)
        v += (d * 0.13 - v) * 0.35;
        // speed cap: the TV can't keep up with faster scrolling (12 px a frame, like the pointer's row arrows Ted found smooth)
        if (v > MAX_SPEED) v = MAX_SPEED; else if (v < -MAX_SPEED) v = -MAX_SPEED;
        if (Math.abs(d) < 1 && Math.abs(v) < 0.5) { el[p] = g[ax]; g[ax] = g[vk] = g[pk] = null; return; }
        pos += v;
        el[p] = pos;
        if (Math.abs(el[p] - real) < 0.01 && Math.abs(v) >= 1) { g[ax] = g[vk] = g[pk] = null; return; } // blocked at an edge
        g[vk] = v; g[pk] = pos;
        busy = true;
      });
      if (!busy) el._glide = null;
      return busy;
    });
    if (gliding.length) glideRaf = requestAnimationFrame(glideStep);
  }
  // stop a glide (the row was reset, the wheel or pointer took over)
  function stopGlide(el) { if (el) el._glide = null; }
  document.addEventListener('wheel', function (e) { var sc = e.target.closest && e.target.closest('.vscroll, .hscroll'); stopGlide(sc); }, { passive: true, capture: true });

  function scrollTo(el) {
    // horizontal rows
    var row = el.closest('.hscroll');
    if (row) {
      var rr = row.getBoundingClientRect(), er = el.getBoundingClientRect(), pad = 60, px = pending(row, 'x');
      var l = er.left - px, rt = er.right - px; // where the cover will be once the row arrives
      if (l < rr.left + pad) glideTo(row, 'x', glideTarget(row, 'x') + l - rr.left - pad);
      else if (rt > rr.right - pad) glideTo(row, 'x', glideTarget(row, 'x') + rt - rr.right + pad);
    }
    var sc = el.closest('.vscroll');
    if (sc) {
      var sr = sc.getBoundingClientRect(), r = el.getBoundingClientRect(), py = pending(sc, 'y');
      // first / last focusable row: show everything up to the top / down to the bottom (banners, notes under the last control)
      var above = false, below = false, all = sc.querySelectorAll('.f');
      for (var i = 0; i < all.length && !(above && below); i++) {
        var c = all[i];
        if (c === el || c.disabled || el.contains(c) || c.contains(el)) continue;
        var cr = c.getBoundingClientRect();
        if (cr.height < 1) continue;
        if (cr.bottom <= r.top + 8) above = true;
        if (cr.top >= r.bottom - 8) below = true;
      }
      if (!above) { if (glideTarget(sc, 'y') > 0) glideTo(sc, 'y', 0); return; }
      if (!below) { glideTo(sc, 'y', maxScroll(sc, 'y')); return; }
      var m = Math.min(140, sr.height / 3), top = sr.top + m, bottom = sr.bottom - m;
      var t = r.top - py, b = r.bottom - py;
      if (t < top) glideTo(sc, 'y', glideTarget(sc, 'y') + t - top);
      else if (b > bottom) glideTo(sc, 'y', glideTarget(sc, 'y') + b - bottom);
    }
  }

  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  var regionMem = {};
  var REGION_MOVES = {
    main: { left: 'sidebar', down: 'playerbar' },
    sidebar: { right: 'main', down: 'playerbar' },
    playerbar: { up: 'main' }
  };
  function regionOf(el) { var r = el && el.closest('[data-region]'); return r ? r.getAttribute('data-region') : null; }

  // an item only counts as being in a direction if its center is clearly past ours (8px), so items on the
  // same row/column are never picked because of rounding or a focused item's zoom
  function score(cr, r, dir) {
    var cc = center(cr), c = center(r), main, cross;
    if (dir === 'left') { if (r.right > cr.left + 2 && c.x >= cc.x - 8) return Infinity; main = cr.left - r.right; cross = Math.max(0, Math.max(r.top - cr.bottom, cr.top - r.bottom)); }
    else if (dir === 'right') { if (r.left < cr.right - 2 && c.x <= cc.x + 8) return Infinity; main = r.left - cr.right; cross = Math.max(0, Math.max(r.top - cr.bottom, cr.top - r.bottom)); }
    else if (dir === 'up') { if (r.bottom > cr.top + 2 && c.y >= cc.y - 8) return Infinity; main = cr.top - r.bottom; cross = Math.max(0, Math.max(r.left - cr.right, cr.left - r.right)); }
    else { if (r.top < cr.bottom - 2 && c.y <= cc.y + 8) return Infinity; main = r.top - cr.bottom; cross = Math.max(0, Math.max(r.left - cr.right, cr.left - r.right)); }
    var align = (dir === 'left' || dir === 'right') ? Math.abs(c.y - cc.y) : Math.abs(c.x - cc.x);
    return Math.max(0, main) + cross * 4 + align * 0.3;
  }

  function overlaps(cr, r, dir) {
    if (dir === 'left' || dir === 'right') return Math.min(cr.bottom, r.bottom) - Math.max(cr.top, r.top) > -20;
    return Math.min(cr.right, r.right) - Math.max(cr.left, r.left) > -20;
  }
  function pick(cur, list, dir) {
    var cr = cur.getBoundingClientRect();
    function run(strict) {
      var bestEl = null, bestScore = Infinity;
      list.forEach(function (el) {
        if (el === cur) return;
        var r = el.getBoundingClientRect();
        if (strict && !overlaps(cr, r, dir)) return;
        var sc = score(cr, r, dir);
        if (sc < bestScore) { bestScore = sc; bestEl = el; }
      });
      return bestEl;
    }
    // left/right only moves to things on the same line
    if (dir === 'left' || dir === 'right') return run(true);
    // up/down: go to the nearest row in that direction, then the closest item on it
    var rows = [], minMain = Infinity, curRow = cur.closest('.hscroll');
    list.forEach(function (el) {
      if (el === cur) return;
      // never up / down within the same row of covers (the shorter View all tile would look 'above')
      if (curRow && curRow.contains(el)) return;
      var r = el.getBoundingClientRect();
      if (score(cr, r, dir) === Infinity) return;
      var main = Math.max(0, dir === 'down' ? r.top - cr.bottom : cr.top - r.bottom);
      rows.push({ el: el, r: r, main: main });
      if (main < minMain) minMain = main;
    });
    var cc = center(cr), bestEl = null, bestD = Infinity;
    rows.forEach(function (o) {
      if (o.main > minMain + 24) return;
      var gap = Math.max(0, Math.max(o.r.left - cr.right, cr.left - o.r.right));
      var d = gap * 2 + Math.abs(center(o.r).x - cc.x) * 0.1;
      if (d < bestD) { bestD = d; bestEl = o.el; }
    });
    return bestEl;
  }

  function inView(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }

  function enterRegion(name, cur, dir, list) {
    var mem = regionMem[name];
    if (mem && list.indexOf(mem) >= 0) return mem;
    var inRegion = list.filter(function (el) { return regionOf(el) === name; });
    if (name === 'sidebar') { var on = inRegion.filter(function (el) { return el.classList.contains('on'); })[0]; if (on) return on; }
    var vis = inRegion.filter(inView);
    if (!vis.length) return inRegion[0] || null;
    // nearest visible element, ignoring the direction constraint
    var cr = cur.getBoundingClientRect(), cc = center(cr), bestEl = null, bestD = Infinity;
    vis.forEach(function (el) {
      var c = center(el.getBoundingClientRect());
      var d = (dir === 'up' || dir === 'down') ? Math.abs(c.x - cc.x) + Math.abs(c.y - cc.y) * 0.2 : Math.abs(c.y - cc.y) + Math.abs(c.x - cc.x) * 0.2;
      if (d < bestD) { bestD = d; bestEl = el; }
    });
    return bestEl;
  }

  function best(cur, dir) {
    var list = candidates();
    if (!cur || list.indexOf(cur) < 0) return list[0];
    var reg = regionOf(cur), pool = list;
    if (reg) pool = list.filter(function (el) { return regionOf(el) === reg; });
    // columns (data-col, e.g. Now playing's left and right halves): Up / Down stay inside the column when they can
    var col = cur.closest('[data-col]');
    var bestEl = (col && (dir === 'up' || dir === 'down')) ? pick(cur, pool.filter(function (el) { return col.contains(el); }), dir) : null;
    if (!bestEl) bestEl = pick(cur, pool, dir);
    if (!bestEl && reg) {
      var target = REGION_MOVES[reg] && REGION_MOVES[reg][dir];
      return target ? enterRegion(target, cur, dir, list) : null;
    }
    if (!bestEl) return null;
    // entering another group: restore its remembered element
    var g1 = groupOf(cur), g2 = groupOf(bestEl), vert = dir === 'up' || dir === 'down';
    // rows of covers: moving up / down always lands on the row's first cover (row scrolled back to the start),
    // and the row being left resets to its start too
    if (vert && g2 && g1 !== g2 && g2.classList.contains('hscroll')) {
      var first = list.filter(function (c) { return g2.contains(c) && !c.closest('.card-acts'); })[0];
      if (first) { resetRow(g1); stopGlide(g2); g2.scrollLeft = 0; return first; }
    }
    if (vert && g1 && g1 !== g2) resetRow(g1);
    if (g2 && g1 !== g2) {
      var mem = groupMemory[g2.getAttribute('data-group')];
      if (mem && mem !== bestEl && g2.contains(mem) && visible(mem) && list.indexOf(mem) >= 0) {
        var preferMem = g2.hasAttribute('data-restore') || (dir === 'left' || dir === 'right') !== g2.classList.contains('hscroll');
        if (preferMem) return mem;
      }
    }
    return bestEl;
  }

  function resetRow(g) {
    if (!g || !g.classList.contains('hscroll') || (!g.scrollLeft && !g._glide)) return;
    stopGlide(g);
    g.scrollLeft = 0;
    delete groupMemory[g.getAttribute('data-group')];
  }

  // focus never runs ahead of the list: while the list still has more than a short way to go (its speed is capped),
  // key repeats are skipped, so a held key moves focus only as fast as the list can follow
  function lagging(cur, dir) {
    var ax = dir === 'left' || dir === 'right' ? 'x' : 'y';
    var sc = cur.closest(ax === 'x' ? '.hscroll' : '.vscroll');
    return !!(sc && sc._glide && Math.abs(pending(sc, ax)) > 160);
  }

  function move(dir) {
    var cur = document.activeElement;
    if (cur && cur.closest && lagging(cur, dir)) return;
    if (!cur || !cur.classList || !cur.classList.contains('f') || !layer().contains(cur)) {
      var list = candidates();
      focus(list.filter(function (el) { return el.closest('#view'); })[0] || list[0]);
      return;
    }
    var next = best(cur, dir);
    if (next) focus(next);
    else if (cur.dataset.edge) document.dispatchEvent(new CustomEvent('nav-edge', { detail: { dir: dir, el: cur } }));
  }

  /* ---------- Magic Remote pointer ----------
     While the pointer is on screen nothing is focused except what it hovers. When it goes away,
     the last hovered item (or wherever the app moved focus meanwhile) gets D-pad focus back. */
  var pointer = false, target = null, hiddenAt = 0;
  function isF(el) { return el && el.classList && el.classList.contains('f'); }
  function usable(el) { return el && el.isConnected && !el.disabled && visible(el) && layer().contains(el); }
  function restore() {
    var t = usable(target) ? target : null;
    if (!t) {
      // the hovered item scrolled out of a long list: take the first one on screen instead
      var vh = window.innerHeight;
      t = candidates().filter(function (c) { var r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= vh && c.closest('#main'); })[0] || candidates()[0];
    }
    target = null;
    if (t) { t.focus({ preventScroll: true }); remember(t); }
  }
  function setPointer(on) {
    if (on === pointer) return;
    pointer = on;
    document.body.classList.toggle('pointer', on);
    var a = document.activeElement;
    if (on) {
      target = isF(a) ? a : null;
      if (isF(a) && a.tagName !== 'INPUT') a.blur();
    } else {
      hiddenAt = Date.now();
      if (!(a && a.tagName === 'INPUT')) restore();
    }
  }
  document.addEventListener('cursorStateChange', function (e) { setPointer(!!(e.detail && e.detail.visibility)); });
  try { var sys = window.webOSSystem || window.PalmSystem; if (sys && sys.cursor && sys.cursor.visibility) setPointer(true); } catch (e) {}

  function onKey(e) {
    var k = e.keyCode, el = document.activeElement;
    // an arrow press that hides the pointer (or finds nothing focused) only brings focus back, it doesn't move it
    if (k === KEYS.LEFT || k === KEYS.RIGHT || k === KEYS.UP || k === KEYS.DOWN) {
      if (pointer) { setPointer(false); e.preventDefault(); return; }
      if (Date.now() - hiddenAt < 150 || !isF(el)) {
        if (!isF(el)) restore();
        hiddenAt = 0; e.preventDefault(); return;
      }
    }
    if (keyHandler && keyHandler(e) === true) { e.preventDefault(); return; }

    // text inputs: keep left/right for the caret, Enter submits
    var isInput = el && el.tagName === 'INPUT' && el.type !== 'range';
    if (isInput && (k === KEYS.LEFT || k === KEYS.RIGHT)) {
      var atStart = el.selectionStart === 0 && el.selectionEnd === 0;
      var atEnd = el.selectionStart === el.value.length;
      if ((k === KEYS.LEFT && !atStart) || (k === KEYS.RIGHT && !atEnd)) return;
    }
    if (isInput && k === KEYS.BACKSPACE) return;

    // horizontal sliders: left/right adjust
    if (el && el.hasAttribute && el.hasAttribute('data-slider') && (k === KEYS.LEFT || k === KEYS.RIGHT)) {
      el.dispatchEvent(new CustomEvent('slide', { detail: k === KEYS.LEFT ? -1 : 1 }));
      e.preventDefault(); return;
    }

    switch (k) {
      case KEYS.LEFT: move('left'); break;
      case KEYS.RIGHT: move('right'); break;
      case KEYS.UP: move('up'); break;
      case KEYS.DOWN: move('down'); break;
      case KEYS.ENTER:
        if (el && el.classList && el.classList.contains('f')) {
          if (isInput) { el.dispatchEvent(new CustomEvent('submit-input')); }
          else el.click();
        } else focus(candidates()[0]);
        break;
      case KEYS.BACK: case KEYS.ESC:
        if (backHandler) backHandler();
        break;
      case KEYS.BACKSPACE:
        if (backHandler) backHandler();
        break;
      default: return;
    }
    e.preventDefault();
  }

  document.addEventListener('keydown', onKey, true);

  // Magic Remote pointer: hovering focuses, moving off an item leaves nothing focused
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('.f');
    if (t && layer().contains(t)) {
      if (t !== document.activeElement) t.focus({ preventScroll: true });
      remember(t);
      if (pointer) target = t;
    }
  });
  document.addEventListener('mouseout', function (e) {
    if (!pointer) return;
    var t = e.target.closest && e.target.closest('.f');
    if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
    if (t === document.activeElement && t.tagName !== 'INPUT') t.blur();
  });

  return {
    KEYS: KEYS,
    focus: focus,
    candidates: candidates,
    first: function (root) {
      var el = (root || layer()).querySelector('.f');
      if (el) focus(el);
      return el;
    },
    setBack: function (fn) { backHandler = fn; },
    setKeyHandler: function (fn) { keyHandler = fn; },
    remember: remember,
    forget: function (name) { delete groupMemory[name]; },
    forgetRegion: function (name) { delete regionMem[name]; },
    memory: function (name) { return groupMemory[name]; },
    scrollTo: scrollTo,
    get pointer() { return pointer; }
  };
})();
