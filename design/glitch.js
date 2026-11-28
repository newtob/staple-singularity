/*
  Discovery One: periodic glitch engine (framework-free; port to a React hook later).

  Cadence by game stage:
    1  none
    2  whole-screen glitch, once every 5 minutes
    3  whole-screen glitch, once every 1 minute
    4  every 15 seconds, glitches ripple outward from the eye through each heading individually
       (text scramble + colour split + slice), so it looks like the system acts on its own

  Whole-screen glitch = horizontal slices of a cloned UI jump sideways, colour split on text,
  a thin red/yellow/blue tear line, a brief eye flicker. About 560 ms, translation only,
  no full-screen luminance flash.

  PLAY TIME, not wall-clock. The cadence counts only time the game is actually being played: it
  pauses while the tab is hidden, while paused, and while isActive() returns false (a pause menu,
  a modal). Time away is never caught up, so there is no burst of glitches on return. The count
  resets on every stage change, so the first glitch comes one full interval into the stage.

  Respects prefers-reduced-motion and <html data-motion="off">.

  Usage:
    const g = StapleGlitch.create(gameRootEl, () => currentStage, {
      onGlitch(stage) {},
      isActive: () => !game.paused      // optional
    });
    g.restart();             // call whenever the stage changes
    g.pause(); g.resume();   // optional explicit pause
    g.fire(3, {force:true})  // manual trigger (for previews)
    g.setScale(6)            // preview: play-time runs 6x faster
    g.nextIn()               // play-time ms until the next glitch, or null
    g.getElapsed() / g.setElapsed(ms)  // save/restore progress toward the next glitch
*/
(function (global) {
  'use strict';
  var CADENCE = { 1: 0, 2: 5 * 60 * 1000, 3: 60 * 1000, 4: 15 * 1000 };
  var GLYPHS = '█▓▒░0123456789<>/';
  var SCREEN_MS = 560;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function reduced() {
    return (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.getAttribute('data-motion') === 'off';
  }
  function center(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  function create(root, getStage, options) {
    var o = Object.assign({ headings: '.card-t,.brand .bn', origin: '.hal', scale: 1, onGlitch: null }, options || {});
    var cadence = Object.assign({}, CADENCE, (options && options.cadence) || {});
    var scale = o.scale, ticker = null, last = 0, elapsed = 0, paused = false;
    var isActive = o.isActive || function () { return true; };

    /* Play-time clock: advances only while the tab is visible, the engine is not paused and
       isActive() is true (e.g. the game is not on a pause menu). Time away is never caught up. */
    function tick() {
      var now = Date.now(), dt = now - last; last = now;
      var ms = cadence[getStage()];
      if (!ms || !isFinite(scale) || scale <= 0) return;
      if (paused || document.hidden || !isActive()) return;
      elapsed += Math.min(dt, 1000) * scale;   // cap a stalled tick so a freeze is not counted as play
      if (elapsed >= ms) { elapsed = 0; fire(); }
    }
    function schedule() {
      elapsed = 0; last = Date.now();
      if (!ticker) ticker = setInterval(tick, 250);
    }

    function screen() {
      var gc = root.querySelector('.gc'); if (!gc) return;
      var layer = document.createElement('div');
      layer.className = 'glitch-layer'; layer.setAttribute('aria-hidden', 'true');
      layer.style.setProperty('--gd', SCREEN_MS + 'ms');
      var cuts = [0]; for (var i = 0; i < 5; i++) cuts.push(rnd(8, 92));
      cuts.sort(function (a, b) { return a - b; }); cuts.push(100);
      for (var j = 0; j < cuts.length - 1; j += 2) {
        var top = cuts[j], bottom = 100 - cuts[j + 1];
        if (100 - top - bottom < 2) continue;
        var c = gc.cloneNode(true);
        Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
        c.setAttribute('inert', ''); c.classList.add('glitch-slice');
        c.style.setProperty('--dx1', (rnd(8, 36) * (Math.random() < .5 ? -1 : 1)).toFixed(0) + 'px');
        c.style.setProperty('--dx2', (rnd(4, 24) * (Math.random() < .5 ? -1 : 1)).toFixed(0) + 'px');
        c.style.setProperty('--dx3', (rnd(4, 18) * (Math.random() < .5 ? -1 : 1)).toFixed(0) + 'px');
        c.style.clipPath = 'inset(' + top.toFixed(1) + '% 0 ' + bottom.toFixed(1) + '% 0)';
        layer.appendChild(c);
      }
      var tear = document.createElement('div'); tear.className = 'glitch-tear';
      tear.style.setProperty('--ty0', rnd(5, 40).toFixed(0) + '%'); tear.style.setProperty('--ty1', rnd(55, 95).toFixed(0) + '%');
      layer.appendChild(tear);
      root.classList.add('glitching'); root.appendChild(layer);
      var m = gc.querySelector('.gmain');
      if (m) Array.prototype.forEach.call(layer.querySelectorAll('.gmain'), function (cm) { cm.scrollTop = m.scrollTop; });
      setTimeout(function () { layer.remove(); root.classList.remove('glitching'); }, SCREEN_MS + 40);
    }

    function heading(h) {
      if (!h.isConnected || h.classList.contains('hg')) return;
      var orig = h.textContent, f = 0, frames = 7;
      h.classList.add('hg');
      var id = setInterval(function () {
        if (!h.isConnected) { clearInterval(id); return; }
        f++;
        if (f >= frames) { clearInterval(id); h.textContent = orig; h.classList.remove('hg'); return; }
        var keep = (f / frames) * 0.6;
        h.textContent = Array.prototype.map.call(orig, function (ch) {
          return ch === ' ' || Math.random() < keep ? ch : GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
        }).join('');
      }, 60);
    }

    function ripple() {
      var hs = Array.prototype.filter.call(root.querySelectorAll(o.headings), function (h) { return h.offsetParent !== null; });
      var org = root.querySelector(o.origin) || root, oc = center(org);
      hs.map(function (h) { var c = center(h); return { h: h, d: Math.hypot(c.x - oc.x, c.y - oc.y) }; })
        .sort(function (a, b) { return a.d - b.d; })
        .forEach(function (x, i) { setTimeout(function () { heading(x.h); }, i * 80 + rnd(0, 50)); });
      root.classList.add('glitching-soft'); setTimeout(function () { root.classList.remove('glitching-soft'); }, 700);
    }

    function fire(stage, opts) {
      stage = stage || getStage();
      var force = opts && opts.force;
      if (stage < 2 || reduced() || (!force && document.hidden)) return false;
      if (stage >= 4) ripple(); else screen();
      if (o.onGlitch) o.onGlitch(stage);
      return true;
    }

    return {
      restart: schedule, start: schedule,
      stop: function () { clearInterval(ticker); ticker = null; },
      pause: function () { paused = true; },
      resume: function () { paused = false; last = Date.now(); },
      fire: fire,
      setScale: function (n) { scale = n; },
      /* play time accumulated toward the next glitch (ms of play). Persist these in the game save
         if the timer should survive a reload: save getElapsed() and the stage, call setElapsed() on load. */
      getElapsed: function () { return elapsed; },
      setElapsed: function (ms) { elapsed = Math.max(0, +ms || 0); },
      /* play time left until the next glitch, or null when this stage has none */
      nextIn: function () { var ms = cadence[getStage()]; return ms && isFinite(scale) && scale > 0 ? Math.max(0, (ms - elapsed) / scale) : null; },
      cadence: cadence
    };
  }

  var api = { create: create, CADENCE: CADENCE };
  global.StapleGlitch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
