/* Backstamp Studio — interactions. No libraries. */
(function () {
  'use strict';
  window.__ww = true;
  var doc = document, root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Springs (damping ratio + response, Apple style) ---------- */
  var linearOK = window.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)');
  var springCache = {};
  function spring(damping, response) {
    var key = damping + ':' + response;
    if (springCache[key]) return springCache[key];
    var w0 = 2 * Math.PI / response, z = damping, dur = 0, t, x;
    function pos(t) {
      if (z >= 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
      var wd = w0 * Math.sqrt(1 - z * z);
      return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
    }
    for (t = 0; t < 3; t += 0.004) { x = pos(t); if (Math.abs(1 - x) > 0.0015) dur = t; }
    dur = Math.max(dur, 0.12);
    var pts = [];
    for (var i = 0; i <= 48; i++) pts.push(+pos(dur * i / 48).toFixed(4));
    pts[48] = 1;
    var out = { duration: Math.round(dur * 1000), easing: linearOK ? 'linear(' + pts.join(',') + ')' : 'cubic-bezier(.22,1,.36,1)' };
    springCache[key] = out;
    return out;
  }
  function animate(el, frames, damping, response, extra) {
    var s = spring(damping || 1, response || 0.4);
    var opts = { duration: reduce ? 1 : s.duration, easing: s.easing, fill: 'both' };
    if (extra) for (var k in extra) opts[k] = extra[k];
    try { return el.animate(frames, opts); } catch (e) { return null; }
  }
  // Freeze any running animation where it is, so the next one starts from what's on screen.
  function settle(el) {
    if (!el || !el.getAnimations) return;
    el.getAnimations().forEach(function (a) { try { a.commitStyles(); } catch (e) {} a.cancel(); });
  }
  window.WW = { spring: spring, animate: animate, settle: settle, reduce: reduce };

  /* ---------- Nav ---------- */
  var nav = doc.querySelector('.nav');
  var lastY = -1;
  function onScroll() {
    var y = window.scrollY;
    if ((y > 8) !== (lastY > 8)) nav && nav.classList.toggle('is-scrolled', y > 8);
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var menuBtn = doc.querySelector('.nav-menu'), menu = doc.getElementById('menu');
  function setMenu(open) {
    if (!menu) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    settle(menu);
    if (open) {
      menu.hidden = false;
      animate(menu, [{ opacity: 0, transform: 'scale(.94) translateY(-8px)' }, { opacity: 1, transform: 'none' }], 0.86, 0.32);
      var first = menu.querySelector('a'); first && first.focus({ preventScroll: true });
    } else {
      var a = animate(menu, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96) translateY(-6px)' }], 1, 0.22);
      if (a) a.onfinish = function () { if (menuBtn.getAttribute('aria-expanded') === 'false') { menu.hidden = true; a.cancel(); } };
      else menu.hidden = true;
    }
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') { setMenu(false); menuBtn.focus(); } });
    doc.addEventListener('click', function (e) { if (menuBtn.getAttribute('aria-expanded') === 'true' && !e.target.closest('.nav')) setMenu(false); });
  }

  /* ---------- Reveal on scroll ---------- */
  var reveals = [].slice.call(doc.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, sibs = el.parentElement ? [].filter.call(el.parentElement.children, function (c) { return c.classList.contains('reveal'); }) : [];
        var i = Math.max(0, sibs.indexOf(el));
        el.style.transitionDelay = Math.min(i, 5) * 70 + 'ms';
        el.classList.add('in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- FAQ: animated details ---------- */
  doc.querySelectorAll('.faq-item').forEach(function (d) {
    var sum = d.querySelector('summary'), body = d.querySelector('.faq-a');
    sum.addEventListener('click', function (e) {
      if (reduce || !body.animate) return;
      e.preventDefault();
      settle(body);
      var opening = !d.open || d.classList.contains('is-closing');
      if (opening) {
        d.classList.remove('is-closing');
        var from = d.open ? body.offsetHeight : 0;
        d.open = true;
        var to = body.scrollHeight;
        var a = animate(body, [{ height: from + 'px', opacity: from ? 1 : 0 }, { height: to + 'px', opacity: 1 }], 1, 0.38);
        if (a) a.onfinish = function () { a.cancel(); body.style.height = ''; body.style.opacity = ''; };
      } else {
        d.classList.add('is-closing');
        var h = body.offsetHeight;
        var b = animate(body, [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], 1, 0.3);
        if (b) b.onfinish = function () { if (d.classList.contains('is-closing')) { d.open = false; d.classList.remove('is-closing'); } b.cancel(); body.style.height = ''; body.style.opacity = ''; };
      }
    });
  });

  /* ---------- Hero: try it on your business ---------- */
  var stage = doc.querySelector('.stage');
  var tryIn = doc.getElementById('try-name');
  if (stage) {
    var trios = [].slice.call(stage.querySelectorAll('.trio'));
    var chips = [].slice.call(doc.querySelectorAll('.try-chips .chip'));
    var cur = trios[0];
    var makeReal = doc.querySelectorAll('[data-make-real]');

    function mark(t) { t.querySelectorAll('[data-name]').forEach(function (n) { if (!n.hasAttribute('data-orig')) n.setAttribute('data-orig', n.textContent); }); }
    // Other presets are kept in <template>s until first shown, so the page stays light.
    function hydrate(t) {
      var tpl = t.querySelector('template');
      if (!tpl) return;
      t.appendChild(tpl.content.cloneNode(true)); tpl.remove(); mark(t); applyName();
    }
    trios.forEach(mark);
    function slug(s) { return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '').slice(0, 24); }
    function applyName() {
      var v = (tryIn && tryIn.value || '').replace(/\s+/g, ' ').trim();
      trios.forEach(function (t) {
        t.querySelectorAll('[data-name]').forEach(function (n) { n.textContent = v || n.getAttribute('data-orig'); });
        var dom = t.querySelector('[data-domain]');
        if (dom) dom.textContent = v ? (slug(v) || 'yourbusiness') + '.co.uk' : t.getAttribute('data-domain-base');
        t.querySelectorAll('.post-av').forEach(function (av) {
          var nm = av.closest('.post').querySelector('[data-name]');
          var src = v || (nm && nm.getAttribute('data-orig')) || '';
          av.textContent = src.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
        });
      });
      updateCTA();
    }
    function updateCTA() {
      var v = (tryIn && tryIn.value || '').trim();
      makeReal.forEach(function (a) {
        var base = a.getAttribute('href').split('?')[0];
        var q = [];
        if (v) q.push('business=' + encodeURIComponent(v));
        q.push('type=' + encodeURIComponent(cur.getAttribute('data-preset')));
        a.setAttribute('href', base + '?' + q.join('&'));
      });
    }
    if (tryIn) tryIn.addEventListener('input', applyName);

    function parts(t) { return [t.querySelector('.st-site'), t.querySelector('.st-app'), t.querySelector('.st-ad')].filter(Boolean); }
    function show(next) {
      if (next === cur) return;
      hydrate(next);
      var prev = cur; cur = next;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-preset') === next.getAttribute('data-preset'))); });
      // Load images for the incoming preset straight away.
      next.querySelectorAll('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; });
      trios.forEach(function (t) { if (t !== prev && t !== next) { t.hidden = true; t.classList.remove('is-on'); parts(t).forEach(settle); } });
      prev.classList.remove('is-on');
      parts(prev).forEach(function (p, i) {
        settle(p);
        var a = animate(p, [{ opacity: getComputedStyle(p).opacity }, { opacity: 0, transform: 'translateY(14px) scale(.96)' }], 1, 0.28);
        if (a) a.onfinish = function () { if (cur !== prev) { prev.hidden = true; a.cancel(); } };
      });
      next.hidden = false; next.classList.add('is-on');
      parts(next).forEach(function (p, i) {
        settle(p);
        animate(p, [{ opacity: 0, transform: 'translateY(26px) scale(.94)' }, { opacity: 1, transform: 'none' }], 0.82, 0.5, { delay: reduce ? 0 : 60 + i * 70 });
      });
      updateCTA();
    }
    chips.forEach(function (c) {
      c.addEventListener('pointerenter', function () {
        var t = stage.querySelector('.trio[data-preset="' + c.getAttribute('data-preset') + '"]');
        if (t && t.querySelector('template')) { hydrate(t); t.querySelectorAll('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; }); }
      });
      c.addEventListener('click', function () {
        var t = stage.querySelector('.trio[data-preset="' + c.getAttribute('data-preset') + '"]');
        if (t) show(t);
      });
    });
    updateCTA();

    // Gentle depth: devices follow the pointer.
    if (finePointer && !reduce) {
      var hero = stage.closest('section'), tx = 0, ty = 0, vx = 0, vy = 0, gx = 0, gy = 0, raf = 0;
      var layers = [['.st-site', 10], ['.st-app', 22], ['.st-ad', 30]];
      function tick() {
        // critically damped follow
        var k = 0.09, d = 0.62;
        vx = (vx + (gx - tx) * k) * d; vy = (vy + (gy - ty) * k) * d;
        tx += vx; ty += vy;
        layers.forEach(function (l) {
          cur.querySelectorAll(l[0]).forEach(function (el) { el.style.translate = (tx * l[1]).toFixed(2) + 'px ' + (ty * l[1]).toFixed(2) + 'px'; });
        });
        if (Math.abs(gx - tx) > 0.001 || Math.abs(gy - ty) > 0.001 || Math.abs(vx) > 0.001) raf = requestAnimationFrame(tick); else raf = 0;
      }
      hero.addEventListener('pointermove', function (e) {
        var r = hero.getBoundingClientRect();
        gx = (e.clientX - r.left) / r.width - 0.5; gy = (e.clientY - r.top) / r.height - 0.5;
        if (!raf) raf = requestAnimationFrame(tick);
      });
      hero.addEventListener('pointerleave', function () { gx = 0; gy = 0; if (!raf) raf = requestAnimationFrame(tick); });
    }
  }

  /* ---------- Rail: drag, fling and snap ---------- */
  doc.querySelectorAll('[data-rail]').forEach(function (rail) {
    var track = rail.querySelector('.rail-track');
    var cards = [].slice.call(rail.querySelectorAll('.rail-card'));
    var btns = rail.parentElement.querySelectorAll('.rail-btn');
    var anim = 0;
    function maxScroll() { return rail.scrollWidth - rail.clientWidth; }
    function snaps() {
      var pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      return cards.map(function (c) { return Math.min(maxScroll(), Math.max(0, c.offsetLeft - pad)); });
    }
    function nearest(x) {
      var s = snaps(), best = s[0];
      s.forEach(function (v) { if (Math.abs(v - x) < Math.abs(best - x)) best = v; });
      return best;
    }
    // Spring scrollLeft to a target, starting with the given velocity (px/s).
    function springTo(target, v0) {
      cancelAnimationFrame(anim);
      if (reduce) { rail.scrollLeft = target; done(); return; }
      var x = rail.scrollLeft, v = v0 || 0, w0 = 2 * Math.PI / 0.45, z = 1, last = performance.now();
      function step(now) {
        var dt = Math.min(0.032, (now - last) / 1000); last = now;
        var a = -w0 * w0 * (x - target) - 2 * z * w0 * v;
        v += a * dt; x += v * dt;
        rail.scrollLeft = x;
        if (Math.abs(x - target) < 0.5 && Math.abs(v) < 8) { rail.scrollLeft = target; done(); return; }
        anim = requestAnimationFrame(step);
      }
      rail.classList.add('is-drag');
      anim = requestAnimationFrame(step);
    }
    function done() { rail.classList.remove('is-drag'); track.style.transform = ''; }

    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var dir = +b.getAttribute('data-dir'), s = snaps(), x = rail.scrollLeft, i;
        if (dir > 0) { for (i = 0; i < s.length; i++) if (s[i] > x + 4) break; springTo(s[Math.min(i, s.length - 1)], 0); }
        else { for (i = s.length - 1; i >= 0; i--) if (s[i] < x - 4) break; springTo(s[Math.max(i, 0)], 0); }
      });
    });

    // Mouse drag only; touch uses native momentum scrolling.
    var down = false, moved = false, startX = 0, startScroll = 0, hist = [], over = 0;
    function rubber(o, dim) { var c = 0.55; return (o * dim * c) / (dim + c * Math.abs(o)); }
    rail.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      cancelAnimationFrame(anim);
      down = true; moved = false; startX = e.clientX; startScroll = rail.scrollLeft; hist = [[e.clientX, e.timeStamp]];
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) { moved = true; rail.classList.add('is-drag'); try { rail.setPointerCapture(e.pointerId); } catch (err) {} }
      if (!moved) return;
      var want = startScroll - dx, max = maxScroll();
      over = 0;
      if (want < 0) { over = want; want = 0; } else if (want > max) { over = want - max; want = max; }
      rail.scrollLeft = want;
      track.style.transform = over ? 'translateX(' + (-rubber(over, rail.clientWidth)).toFixed(1) + 'px)' : '';
      hist.push([e.clientX, e.timeStamp]); if (hist.length > 6) hist.shift();
    });
    window.addEventListener('pointerup', function (e) {
      if (!down) return; down = false;
      if (!moved) return;
      var a = hist[0], b = hist[hist.length - 1], dt = Math.max(1, b[1] - a[1]);
      var vPointer = (b[0] - a[0]) / dt * 1000;           // px/s, pointer moving right = positive
      var vScroll = -vPointer;                             // scroll velocity
      if (performance.now() - b[1] > 80) vScroll = 0;      // held still before letting go
      var d = 0.998, projected = rail.scrollLeft + (vScroll / 1000) * d / (1 - d);
      if (over) {
        // Spring the rubber band back first, then settle.
        var start = -rubber(over, rail.clientWidth);
        var ra = track.animate([{ transform: 'translateX(' + start + 'px)' }, { transform: 'none' }], { duration: spring(1, 0.4).duration, easing: spring(1, 0.4).easing });
        track.style.transform = '';
        ra.onfinish = done;
        return;
      }
      springTo(nearest(Math.max(0, Math.min(maxScroll(), projected))), vScroll);
      // Swallow the click that follows a drag.
      rail.addEventListener('click', function swallow(ev) { ev.preventDefault(); ev.stopPropagation(); rail.removeEventListener('click', swallow, true); }, true);
    });
  });

  /* ---------- Work filter ---------- */
  var filters = doc.querySelectorAll('[data-filter]');
  filters.forEach(function (f) {
    f.addEventListener('click', function () {
      var g = f.getAttribute('data-filter');
      filters.forEach(function (o) { o.setAttribute('aria-pressed', String(o === f)); });
      doc.querySelectorAll('.wk').forEach(function (w) {
        var show = g === 'all' || w.getAttribute('data-group') === g;
        if (show && w.classList.contains('is-hidden')) {
          w.classList.remove('is-hidden'); w.classList.add('in');
          animate(w, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 0.9, 0.4);
        } else if (!show) w.classList.add('is-hidden');
      });
    });
  });
})();
