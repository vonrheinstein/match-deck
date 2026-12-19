/*!
 * match-deck v1.0.0 – a tiny, dependency-free swipe card deck
 * MIT License
 */
(function (global, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define(factory);
  } else {
    global.MatchDeck = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULTS = {
    cards: [],          // array of card objects
    visible: 3,         // how many cards are rendered in the stack
    threshold: 0.32,    // share of the card width (or height for "up") that counts as a swipe
    flick: 0.55,        // px per ms – a fast flick swipes even below the threshold
    maxRotate: 14,      // degrees of tilt while dragging
    superLike: true,    // allow swiping up
    keyboard: true,     // ← nope, → like, ↑ super like, Backspace undo
    labels: { like: 'Like', nope: 'Nope', super: 'Super', liked: 'Liked', passed: 'Passed', superLiked: 'Super liked', empty: 'No more cards' },
    render: null,       // optional (card) => HTMLElement to replace the default card body
    onSwipe: null,      // (card, direction) direction: 'left' | 'right' | 'up'
    onUndo: null,       // (card)
    onEmpty: null       // ()
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }

  function MatchDeck(root, options) {
    if (!(this instanceof MatchDeck)) { return new MatchDeck(root, options); }
    if (!root || !root.nodeType) { throw new Error('MatchDeck: root element missing'); }
    var o = {}, k;
    options = options || {};
    for (k in DEFAULTS) { o[k] = options[k] !== undefined ? options[k] : DEFAULTS[k]; }
    o.labels = {};
    for (k in DEFAULTS.labels) { o.labels[k] = (options.labels && options.labels[k]) || DEFAULTS.labels[k]; }

    this.root = root;
    this.o = o;
    this.cards = (o.cards || []).slice();
    this.els = [];
    this.history = [];
    this.drag = null;
    this.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    root.classList.add('md-deck');
    root.setAttribute('data-empty', o.labels.empty);
    if (!root.hasAttribute('tabindex')) { root.setAttribute('tabindex', '0'); }
    if (!root.hasAttribute('aria-label')) { root.setAttribute('aria-label', 'Cards'); }
    this.live = el('span', 'md-live');
    this.live.setAttribute('aria-live', 'polite');
    root.appendChild(this.live);

    this._down = this._down.bind(this);
    this._move = this._move.bind(this);
    this._up = this._up.bind(this);
    this._key = this._key.bind(this);
    root.addEventListener('pointerdown', this._down);
    root.addEventListener('pointermove', this._move);
    root.addEventListener('pointerup', this._up);
    root.addEventListener('pointercancel', this._up);
    if (o.keyboard) { root.addEventListener('keydown', this._key); }

    this._fill();
  }

  MatchDeck.prototype = {
    /* ---------- public ---------- */

    /** Swipe the top card: 'left' (nope), 'right' (like) or 'up' (super like). */
    swipe: function (dir) {
      if (this.drag || !this.els.length || (dir === 'up' && !this.o.superLike)) { return false; }
      this._fly(dir, 0, 0, 0, 0);
      return true;
    },

    /** Bring back the last swiped card. */
    undo: function () {
      var last = this.history.pop();
      if (!last) { return false; }
      this.cards.unshift(last.card);
      var c = this._make(last.card);
      var out = this._outside(last.dir, 0, 0);
      c.style.transition = 'none';
      c.style.transform = out.t;
      c.style.opacity = '0';
      this.root.appendChild(c);
      this.els.unshift(c);
      while (this.els.length > this.o.visible) { this.els.pop().remove(); }
      void c.offsetWidth;
      c.style.transition = '';
      c.style.transform = '';
      c.style.opacity = '';
      this.root.classList.remove('is-empty');
      this._stack();
      this._say(last.card, null);
      if (typeof this.o.onUndo === 'function') { this.o.onUndo(last.card); }
      this._emit('undo', { card: last.card });
      return true;
    },

    /** Append more cards to the end of the deck. */
    add: function (cards) {
      this.cards = this.cards.concat(cards || []);
      this.root.classList.toggle('is-empty', !this.cards.length);
      this._fill();
    },

    /** The card object currently on top (or null). */
    current: function () {
      return this.cards[0] || null;
    },

    /** Remove listeners and rendered cards. */
    destroy: function () {
      var r = this.root;
      r.removeEventListener('pointerdown', this._down);
      r.removeEventListener('pointermove', this._move);
      r.removeEventListener('pointerup', this._up);
      r.removeEventListener('pointercancel', this._up);
      r.removeEventListener('keydown', this._key);
      this.els.forEach(function (c) { c.remove(); });
      this.live.remove();
      this.els = [];
      r.classList.remove('md-deck', 'is-empty');
    },

    /* ---------- rendering ---------- */

    _make: function (card) {
      var c = el('article', 'md-card');
      c.setAttribute('aria-label', [card.name, card.age].filter(Boolean).join(', '));
      if (typeof this.o.render === 'function') {
        c.appendChild(this.o.render(card));
      } else {
        var photo = el('div', 'md-photo');
        if (card.image) {
          photo.style.backgroundImage = 'url("' + String(card.image).replace(/"/g, '%22') + '")';
        } else {
          photo.style.background = card.color || 'linear-gradient(160deg,#c9d6ff,#e2e2e2)';
          photo.appendChild(el('span', 'md-initial', (card.name || '?').charAt(0)));
        }
        var info = el('div', 'md-info');
        var h = el('h3', 'md-name', card.name || '');
        if (card.age) { h.appendChild(el('span', 'md-age', ' ' + card.age)); }
        info.appendChild(h);
        if (card.city) { info.appendChild(el('p', 'md-city', card.city)); }
        if (card.tags && card.tags.length) {
          var ul = el('ul', 'md-tags');
          card.tags.forEach(function (t) { ul.appendChild(el('li', null, t)); });
          info.appendChild(ul);
        }
        c.appendChild(photo);
        c.appendChild(info);
      }
      var L = this.o.labels;
      c.appendChild(el('span', 'md-stamp md-stamp--like', L.like));
      c.appendChild(el('span', 'md-stamp md-stamp--nope', L.nope));
      if (this.o.superLike) { c.appendChild(el('span', 'md-stamp md-stamp--super', L.super)); }
      return c;
    },

    _fill: function () {
      while (this.els.length < Math.min(this.o.visible, this.cards.length)) {
        var c = this._make(this.cards[this.els.length]);
        c.classList.add('is-new');
        c.style.setProperty('--i', this.els.length);
        this.root.appendChild(c);
        this.els.push(c);
        void c.offsetWidth; // start the fade-in from the hidden state
        c.classList.remove('is-new');
      }
      this._stack();
    },

    _stack: function () {
      this.els.forEach(function (c, i) {
        c.style.setProperty('--i', i);
        c.classList.toggle('is-top', i === 0);
        c.setAttribute('aria-hidden', i === 0 ? 'false' : 'true');
      });
    },

    /* ---------- dragging ---------- */

    _down: function (e) {
      var top = this.els[0];
      if (!top || this.drag || (e.button !== undefined && e.button > 0) || !top.contains(e.target)) { return; }
      try { top.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
      this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, c: top, w: top.offsetWidth, h: top.offsetHeight, hist: [[performance.now(), e.clientX, e.clientY]] };
      top.classList.add('is-dragging');
    },

    _move: function (e) {
      var d = this.drag;
      if (!d || e.pointerId !== d.id) { return; }
      d.dx = e.clientX - d.x0;
      d.dy = e.clientY - d.y0;
      d.hist.push([performance.now(), e.clientX, e.clientY]);
      if (d.hist.length > 6) { d.hist.shift(); }
      this._pose(d.c, d.dx, d.dy, d.w, d.h);
    },

    _up: function (e) {
      var d = this.drag;
      if (!d || e.pointerId !== d.id) { return; }
      this.drag = null;
      d.c.classList.remove('is-dragging');
      var a = d.hist[0], b = d.hist[d.hist.length - 1], dt = Math.max(1, b[0] - a[0]);
      var vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt;
      var tx = d.w * this.o.threshold, ty = d.h * this.o.threshold, f = this.o.flick, dir = null;
      var hor = Math.abs(d.dx) >= Math.abs(d.dy);
      if (this.o.superLike && !hor && (d.dy < -ty || (vy < -f && d.dy < -30))) {
        dir = 'up';
      } else if (d.dx > tx || (vx > f && d.dx > 30)) {
        dir = 'right';
      } else if (d.dx < -tx || (vx < -f && d.dx < -30)) {
        dir = 'left';
      }
      if (dir) {
        this._fly(dir, d.dx, d.dy, vx, vy);
      } else {
        this._back(d.c);
      }
    },

    _pose: function (c, dx, dy, w, h) {
      var t = this.o.threshold;
      c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (dx / w) * this.o.maxRotate + 'deg)';
      var px = Math.min(1, Math.abs(dx) / (w * t));
      var py = this.o.superLike && dy < 0 && -dy > Math.abs(dx) ? Math.min(1, -dy / (h * t)) : 0;
      c.style.setProperty('--like', dx > 0 && !py ? px : 0);
      c.style.setProperty('--nope', dx < 0 && !py ? px : 0);
      c.style.setProperty('--super', py);
    },

    _back: function (c) {
      c.style.transform = '';
      c.style.setProperty('--like', 0);
      c.style.setProperty('--nope', 0);
      c.style.setProperty('--super', 0);
    },

    _outside: function (dir, dx, dy) {
      var W = Math.max(window.innerWidth, 400), H = Math.max(window.innerHeight, 400);
      if (dir === 'up') { return { t: 'translate(' + dx + 'px,' + (-H * 1.1) + 'px) rotate(0deg)' }; }
      var s = dir === 'right' ? 1 : -1;
      return { t: 'translate(' + (s * W * 1.1) + 'px,' + (dy + 40) + 'px) rotate(' + (s * this.o.maxRotate * 1.6) + 'deg)' };
    },

    _fly: function (dir, dx, dy, vx, vy) {
      var c = this.els.shift(), card = this.cards.shift();
      if (!c) { return; }
      c.classList.remove('is-top', 'is-dragging');
      c.classList.add('is-gone');
      c.style.setProperty('--like', dir === 'right' ? 1 : 0);
      c.style.setProperty('--nope', dir === 'left' ? 1 : 0);
      c.style.setProperty('--super', dir === 'up' ? 1 : 0);
      if (!this.reduced) { c.style.transform = this._outside(dir, dx, dy).t; }
      c.style.opacity = '0';
      setTimeout(function () { c.remove(); }, this.reduced ? 250 : 520);

      this.history.push({ card: card, dir: dir });
      this._fill();
      this._say(card, dir);
      if (typeof this.o.onSwipe === 'function') { this.o.onSwipe(card, dir); }
      this._emit('swipe', { card: card, direction: dir });
      if (!this.cards.length) {
        this.root.classList.add('is-empty');
        if (typeof this.o.onEmpty === 'function') { this.o.onEmpty(); }
        this._emit('empty', {});
      }
    },

    /* ---------- keyboard, events, screen readers ---------- */

    _key: function (e) {
      var map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up' };
      if (map[e.key]) {
        e.preventDefault();
        this.swipe(map[e.key]);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        this.undo();
      }
    },

    _emit: function (name, detail) {
      try { this.root.dispatchEvent(new CustomEvent('matchdeck:' + name, { detail: detail })); } catch (err) { /* IE */ }
    },

    _say: function (card, dir) {
      var L = this.o.labels, w = dir === 'right' ? L.liked : dir === 'left' ? L.passed : dir === 'up' ? L.superLiked : '';
      this.live.textContent = (w ? w + ': ' : '') + (card && card.name ? card.name : '');
    }
  };

  MatchDeck.version = '1.0.0';
  return MatchDeck;
}));
