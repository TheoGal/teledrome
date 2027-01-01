/* Spatial (D-pad) navigation for the LG remote, plus Magic Remote pointer support */
var Nav = (function () {
  var KEYS = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 461, ESC: 27, BACKSPACE: 8,
    PLAY: 415, PAUSE: 19, PLAYPAUSE: 10252, STOP: 413, FF: 417, RW: 412,
    CH_UP: 33, CH_DOWN: 34, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406
  };
  var groupMemory = {};
  var backHandler = null, keyHandler = null, barDown = null;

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
      return !el.disabled && !el.classList.contains('dis') && visible(el); // .dis: shown greyed out, not focusable
    });
  }

  function groupOf(el) { var g = el && el.closest('[data-group]'); return g ? g : null; }

  function remember(el) {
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

  var lastMove = 0;
  function scrollTo(el) {
    // smooth for single presses, instant while a key is held / pressed quickly so the list keeps up
    var now = Date.now(), behavior = now - lastMove < 180 ? 'auto' : 'smooth';
    lastMove = now;
    // horizontal rows
    var row = el.closest('.hscroll');
    if (row) {
      var rr = row.getBoundingClientRect(), er = el.getBoundingClientRect(), pad = 60;
      if (er.left < rr.left + pad) row.scrollBy({ left: er.left - rr.left - pad, behavior: behavior });
      else if (er.right > rr.right - pad) row.scrollBy({ left: er.right - rr.right + pad, behavior: behavior });
    }
    var sc = el.closest('.vscroll');
    if (sc) {
      var sr = sc.getBoundingClientRect(), r = el.getBoundingClientRect();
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
      if (!above) { if (sc.scrollTop > 0) sc.scrollTo({ top: 0, behavior: behavior }); return; }
      if (!below) { sc.scrollTo({ top: sc.scrollHeight, behavior: behavior }); return; }
      var m = Math.min(140, sr.height / 3), top = sr.top + m, bottom = sr.bottom - m;
      if (r.top < top) sc.scrollBy({ top: r.top - top, behavior: behavior });
      else if (r.bottom > bottom) sc.scrollBy({ top: r.bottom - bottom, behavior: behavior });
    }
  }

  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  var REGION_MOVES = {
    main: { left: 'sidebar', down: 'playerbar' },
    sidebar: { right: 'main' },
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
    // the player bar is always entered on Play / Pause, wherever focus comes from
    if (name === 'playerbar') { var pp = list.filter(function (el) { return regionOf(el) === name && el.getAttribute('data-act') === 'toggle'; })[0]; if (pp) return pp; }
    // screen-natural: the item nearest to where focus is now (e.g. the sidebar item at about the same height),
    // not the one last focused there
    var inRegion = list.filter(function (el) { return regionOf(el) === name; });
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
    // data-bar (Now playing: the tabs and Clear / All on one line): Down from any of them goes where the app says
    // (the track or station playing now), nothing is above it
    var bar = cur.closest('[data-bar]');
    if (bar && dir === 'up') return null;
    // Right stays in the bar (rows scrolled up behind it are on the same line for the picker)
    if (bar && dir === 'right') return pick(cur, pool.filter(function (el) { return bar.contains(el); }), dir);
    if (bar && dir === 'down' && barDown) { var bd = barDown(); return bd && visible(bd) ? bd : null; }
    // data-left on an area (Now playing: the list, the tab and pill bars, all to Back): Left moves within the same row or bar,
    // and once there's nothing more to its left, always lands on the area's data-left target
    // data-right-direct (Now playing's stars, alone on their line): Right goes straight to the data-right column's target (the playing track)
    if (dir === 'right' && cur.closest('[data-right-direct]')) {
      var drc0 = (cur.closest('.overlay') || document).querySelector('[data-right]');
      var drd = drc0 && drc0.querySelector(drc0.getAttribute('data-right'));
      if (drd && list.indexOf(drd) >= 0) return drd;
    }
    // data-right-to (Now playing's Back): Right always lands on that target (the Up next tab)
    var drt0 = dir === 'right' && cur.closest('[data-right-to]');
    if (drt0) {
      var rto = (cur.closest('.overlay') || document).querySelector(drt0.getAttribute('data-right-to'));
      if (rto && list.indexOf(rto) >= 0) return rto;
    }
    var dl = dir === 'left' && cur.closest('[data-left]');
    if (dl) {
      var unit = cur.closest('.tr, .ir') || groupOf(cur) || dl;
      var same = pick(cur, pool.filter(function (el) { return unit.contains(el) && dl.contains(el); }), dir);
      if (same) return same;
      var tgt = (cur.closest('.overlay') || document).querySelector(dl.getAttribute('data-left'));
      if (tgt && list.indexOf(tgt) >= 0) return tgt;
    }
    var bestEl = (col && (dir === 'up' || dir === 'down')) ? pick(cur, pool.filter(function (el) { return col.contains(el); }), dir) : null;
    if (!bestEl) bestEl = pick(cur, pool, dir);
    // Up into a data-bar lands on its selected tab, never on a button like Clear
    var ub = dir === 'up' && bestEl && bestEl.closest('[data-bar]');
    if (ub) return ub.querySelector('.tab.on') || bestEl;
    // nothing to the right (Now playing on radio: the greyed-out controls end at Play): a data-right column next to it still takes Right
    if (!bestEl && dir === 'right' && col) {
      var drc = (cur.closest('.overlay') || document).querySelector('[data-right]');
      var drt = drc && !drc.contains(cur) && drc.querySelector(drc.getAttribute('data-right'));
      if (drt && list.indexOf(drt) >= 0) return drt;
    }
    if (!bestEl && reg) {
      var to = REGION_MOVES[reg] && REGION_MOVES[reg][dir];
      return to ? enterRegion(to, cur, dir, list) : null;
    }
    if (!bestEl) return null;
    // data-right on a column (Now playing's right half): Right into it from outside lands on its data-right target
    // (the track or station playing now) when there is one
    var dr = dir === 'right' && bestEl.closest('[data-right]');
    if (dr && !dr.contains(cur)) {
      var rt = dr.querySelector(dr.getAttribute('data-right'));
      if (rt && list.indexOf(rt) >= 0) return rt;
    }
    // entering another group: restore its remembered element
    var g1 = groupOf(cur), g2 = groupOf(bestEl), vert = dir === 'up' || dir === 'down';
    // rows of covers keep where they were scrolled (they only start over when the page is opened again);
    // moving up / down into a row lands on the cover in view nearest to where focus is now (screen-natural)
    if (vert && g2 && g1 !== g2 && g2.classList.contains('hscroll')) {
      var gr = g2.getBoundingClientRect(), cx = center(cur.getBoundingClientRect()).x, near = null, nd = Infinity;
      list.forEach(function (c) {
        if (!g2.contains(c) || c.closest('.card-acts')) return;
        var r = c.getBoundingClientRect();
        if (r.left < gr.left - 2 || r.right > gr.right + 2) return; // only covers fully in view
        var d = Math.abs(center(r).x - cx);
        if (d < nd) { nd = d; near = c; }
      });
      if (near) return near;
    }
    if (g2 && g1 !== g2) {
      var mem = groupMemory[g2.getAttribute('data-group')];
      if (mem && mem !== bestEl && g2.contains(mem) && visible(mem) && list.indexOf(mem) >= 0) {
        var preferMem = g2.hasAttribute('data-restore') || (dir === 'left' || dir === 'right') !== g2.classList.contains('hscroll');
        if (preferMem) return mem;
      }
    }
    return bestEl;
  }

  // lists and grids: holding Up / Down stops at their end instead of running on into the next control
  // (a single press still leaves them as usual); moving on into a list of the same kind (disc 1 to disc 2,
  // one Home row to the next) is fine, into anything else (e.g. tracks to a row of covers) it stops
  var LISTS = '.tt, .grid, .genre-grid, .hscroll';
  function listKind(el) {
    var l = el.closest(LISTS);
    return !l ? null : l.classList.contains('tt') ? 'tt' : l.classList.contains('hscroll') ? 'row' : 'grid';
  }
  function move(dir, held) {
    var cur = document.activeElement;
    if (!cur || !cur.classList || !cur.classList.contains('f') || !layer().contains(cur)) {
      var list = candidates();
      focus(list.filter(function (el) { return el.closest('#view'); })[0] || list[0]);
      return;
    }
    var next = best(cur, dir);
    if (next && held && (dir === 'up' || dir === 'down') && listKind(cur) && listKind(cur) !== listKind(next)) return;
    // held Left / Right: stay inside the row or list (e.g. a Home row's first cover doesn't run on into the sidebar)
    if (next && held && (dir === 'left' || dir === 'right') && cur.closest(LISTS) && cur.closest(LISTS) !== next.closest(LISTS)) return;
    // held Right along a data-bar stops at the last tab: the buttons after it (Clear) need their own press
    if (next && held && dir === 'right' && cur.classList.contains('tab') && cur.closest('[data-bar]') && !next.classList.contains('tab')) return;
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

  // a key counts as held when it repeats (e.repeat, or the same key again within 180 ms: some remotes don't set repeat)
  var lastKey = 0, lastKeyAt = 0;
  function onKey(e) {
    var k = e.keyCode, el = document.activeElement, now = Date.now();
    var held = e.repeat || (k === lastKey && now - lastKeyAt < 180);
    lastKey = k; lastKeyAt = now;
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
      case KEYS.LEFT: move('left', held); break;
      case KEYS.RIGHT: move('right', held); break;
      case KEYS.UP: move('up', held); break;
      case KEYS.DOWN: move('down', held); break;
      case KEYS.ENTER:
        if (el && el.classList && el.classList.contains('f')) {
          if (isInput) { el.dispatchEvent(new CustomEvent('submit-input')); }
          else el.click();
        } else focus(candidates()[0]);
        break;
      case KEYS.BACK: case KEYS.ESC: case KEYS.BACKSPACE:
        if (backHandler) backHandler();
        break;
      default: return;
    }
    e.preventDefault();
  }

  document.addEventListener('keydown', onKey, true);

  // Magic Remote pointer: hovering focuses, moving off an item leaves nothing focused
  // While typing (TV keyboard up, a field focused), hovering only marks items (.hov): the field keeps focus until you click elsewhere
  function typing() { var a = document.activeElement; return document.body.classList.contains('kb') && a && a.tagName === 'INPUT'; }
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('.f');
    if (t && t !== document.activeElement && typing()) { t.classList.add('hov'); return; }
    if (t && layer().contains(t)) {
      if (t !== document.activeElement) t.focus({ preventScroll: true });
      remember(t);
      if (pointer) target = t;
    }
  });
  document.addEventListener('mouseout', function (e) {
    var t = e.target.closest && e.target.closest('.f');
    if (!t || (e.relatedTarget && t.contains(e.relatedTarget))) return;
    t.classList.remove('hov');
    if (!pointer) return;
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
    setBarDown: function (fn) { barDown = fn; }, // Down from a data-bar: fn returns the element to focus, or null
    setKeyHandler: function (fn) { keyHandler = fn; },
    remember: remember,
    scrollTo: scrollTo
  };
})();
