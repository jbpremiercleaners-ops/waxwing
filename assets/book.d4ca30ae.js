/* Backstamp Studio — booking. Talks to two Make.com webhooks backed by Google Calendar. */
(function () {
  'use strict';
  var box = document.getElementById('booker');
  if (!box) return;
  var WW = window.WW || {};
  var animate0 = WW.animate || function () { return null; }, settle = WW.settle || function () {};
  function animate() { return animate0.apply(null, arguments) || { cancel: function () {} }; }
  var AVAIL = box.getAttribute('data-avail'), BOOK = box.getAttribute('data-book');
  var TZ = 'Europe/London';
  var form = document.getElementById('bk-form');
  function fld(n) { return form.elements.namedItem(n); }
  var view = box.querySelector('.bk-view');
  var steps = [].slice.call(box.querySelectorAll('.bk-step'));
  var dots = [].slice.call(box.querySelectorAll('[data-step-dot]'));
  var daysEl = box.querySelector('[data-days]'), slotsEl = box.querySelector('[data-slots]');
  var slotNote = box.querySelector('[data-slot-note]');
  var errEl = box.querySelector('[data-err]');
  var doneEl = box.querySelector('[data-done]');
  var live = document.createElement('p'); live.className = 'sr'; live.setAttribute('aria-live', 'polite'); box.appendChild(live);

  var state = { step: 1, busy: null, taken: [], busyAt: 0, day: null, slot: null, loading: false };

  /* ----- Time helpers (everything shown in UK time) ----- */
  var partsFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
  function londonParts(d) {
    var o = {};
    partsFmt.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd: o.weekday };
  }
  function offsetMs(d) { var p = londonParts(d); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(d.getTime() / 1000) * 1000; }
  function londonToDate(y, m, d, h, mi) {
    var guess = Date.UTC(y, m - 1, d, h, mi), t = guess - offsetMs(new Date(guess));
    return new Date(guess - offsetMs(new Date(t)));
  }
  var dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
  var timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true });
  var wdFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' });
  var monFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'short' });
  function niceTime(d) { return timeFmt.format(d).replace(':00', '').replace(' ', ''); }
  function stamp(d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }

  /* ----- Opening rules ----- */
  function callType() { var c = form.querySelector('input[name="call"]:checked'); return c ? c.value : 'video call'; }
  function minutes() { return callType() === 'in-person chat' ? 60 : 30; }
  function startsFor(wd) {
    var list = [], h, mm;
    if (callType() === 'in-person chat') return wd === 'Sat' ? [[10, 0], [11, 30], [13, 0]] : [];
    if (wd === 'Sat') { for (h = 10; h <= 14; h++) for (mm = 0; mm < 60; mm += 30) list.push([h, mm]); return list; }
    if (wd === 'Sun') return [];
    for (h = 18; h <= 20; h++) for (mm = 0; mm < 60; mm += 30) list.push([h, mm]);
    return list;
  }
  var LEAD = 18 * 3600e3, RANGE = 21;

  function overlaps(a0, a1) {
    var list = (state.busy || []).concat(state.taken);
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (a0 < b[1] && a1 > b[0]) return true; }
    return false;
  }
  function buildDays() {
    var now = new Date(), out = [], mins = minutes();
    var t = londonParts(now);
    for (var i = 0; i <= RANGE; i++) {
      var noon = londonToDate(t.y, t.m, t.d + i, 12, 0);
      var p = londonParts(noon);
      var slots = startsFor(p.wd).map(function (hm) {
        var s = londonToDate(p.y, p.m, p.d, hm[0], hm[1]);
        return { start: s, end: new Date(s.getTime() + mins * 60e3) };
      }).filter(function (s) { return s.start.getTime() - now.getTime() >= LEAD && !overlaps(s.start.getTime(), s.end.getTime()); });
      if (slots.length) out.push({ key: p.y + '-' + p.m + '-' + p.d, date: noon, slots: slots });
    }
    return out;
  }

  /* ----- Availability (via Make) ----- */
  function fetchBusy(force) {
    if (!AVAIL) { state.busy = []; return Promise.resolve(); }
    if (!force && state.busy && Date.now() - state.busyAt < 60e3) return Promise.resolve();
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { ctrl && ctrl.abort(); }, 9000);
    return fetch(AVAIL + '?t=' + Date.now(), { method: 'GET', signal: ctrl && ctrl.signal, cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var list = [];
        if (j && j.ok && j.s) {
          var s = String(j.s).split(','), e = String(j.e || '').split(',');
          s.forEach(function (v, i) { var a = Date.parse(v), b = Date.parse(e[i]); if (a && b) list.push([a, b]); });
        }
        state.busy = list; state.busyAt = Date.now();
      })
      .catch(function () { state.busy = state.busy || []; })
      .then(function () { clearTimeout(timer); });
  }

  /* ----- Rendering ----- */
  function renderDays() {
    var days = buildDays();
    daysEl.innerHTML = ''; slotsEl.innerHTML = '';
    if (!days.length) {
      slotNote.textContent = 'There are no free times in the next three weeks. Try the other call type, or check back soon.';
      setNext(2, false); return;
    }
    slotNote.textContent = '';
    if (!state.day || !days.some(function (d) { return d.key === state.day; })) state.day = days[0].key;
    days.forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'day'; b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(d.key === state.day));
      b.setAttribute('aria-label', dayFmt.format(d.date));
      b.innerHTML = '<small>' + wdFmt.format(d.date) + '</small><b>' + londonParts(d.date).d + '</b><i>' + monFmt.format(d.date) + '</i>';
      b.addEventListener('click', function () { state.day = d.key; state.slot = null; renderDays(); });
      daysEl.appendChild(b);
    });
    var day = days.filter(function (d) { return d.key === state.day; })[0];
    day.slots.forEach(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'slot'; b.setAttribute('role', 'option');
      var sel = state.slot && state.slot.start.getTime() === s.start.getTime();
      b.setAttribute('aria-selected', String(!!sel));
      b.textContent = niceTime(s.start);
      b.addEventListener('click', function () {
        state.slot = s;
        slotsEl.querySelectorAll('.slot').forEach(function (o) { o.setAttribute('aria-selected', String(o === b)); });
        setNext(2, true);
      });
      slotsEl.appendChild(b);
      if (!WW.reduce) animate(b, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 1, 0.3, { delay: i * 18 });
    });
    if (!state.slot) setNext(2, false);
    var sel = daysEl.querySelector('[aria-selected="true"]');
    if (sel && sel.scrollIntoView) { var l = sel.offsetLeft - daysEl.offsetLeft - 8; if (l > daysEl.scrollLeft + daysEl.clientWidth - 80 || l < daysEl.scrollLeft) daysEl.scrollLeft = l; }
  }
  function skeleton() {
    daysEl.innerHTML = ''; slotsEl.innerHTML = '';
    for (var i = 0; i < 6; i++) { var s = document.createElement('div'); s.className = 'skel'; slotsEl.appendChild(s); }
  }
  function setNext(n, on) { var b = steps[n - 1].querySelector('[data-next]'); if (b) b.disabled = !on; }

  /* ----- Steps with height + slide transitions ----- */
  function go(n, dir) {
    var from = steps[state.step - 1], to = steps[n - 1];
    if (from === to) return;
    var h0 = view.offsetHeight;
    settle(view); settle(from); settle(to);
    from.hidden = true; to.hidden = false;
    var h1 = view.offsetHeight;
    animate(view, [{ height: h0 + 'px' }, { height: h1 + 'px' }], 1, 0.42).onfinish = function () { this.cancel(); };
    animate(to, [{ opacity: 0, transform: 'translateX(' + (dir > 0 ? 28 : -28) + 'px)' }, { opacity: 1, transform: 'none' }], 0.9, 0.42);
    state.step = n;
    dots.forEach(function (d, i) { d.classList.toggle('on', i === n - 1); d.classList.toggle('done', i < n - 1); });
    var legend = to.querySelector('legend');
    live.textContent = 'Step ' + n + ' of 3. ' + (legend ? legend.textContent : '');
    var top = box.getBoundingClientRect().top;
    if (top < 70) window.scrollBy({ top: top - 90, behavior: WW.reduce ? 'auto' : 'smooth' });
  }

  function enterTimes() {
    go(2, 1);
    if (!state.busy) { skeleton(); slotNote.textContent = 'Checking the calendar…'; }
    fetchBusy(false).then(renderDays);
  }

  box.querySelectorAll('[data-next]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (state.step === 1) enterTimes();
      else if (state.step === 2 && state.slot) {
        box.querySelector('[data-when]').innerHTML = whenHTML();
        go(3, 1);
        var f = form.querySelector('input[name="name"]'); setTimeout(function () { f && f.focus({ preventScroll: true }); }, 350);
      }
    });
  });
  box.querySelectorAll('[data-back]').forEach(function (b) { b.addEventListener('click', function () { go(state.step - 1, -1); }); });

  form.querySelectorAll('input[name="call"]').forEach(function (r) {
    r.addEventListener('change', function () {
      var inPerson = callType() === 'in-person chat';
      box.querySelector('[data-inperson-hint]').hidden = !inPerson;
      box.querySelector('[data-location]').hidden = !inPerson;
      state.slot = null;
    });
  });

  function whenHTML() {
    var s = state.slot;
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>' +
      dayFmt.format(s.start) + ', ' + niceTime(s.start) + ' to ' + niceTime(s.end) + ' (' + (callType() === 'in-person chat' ? 'in person' : 'video or phone') + ')';
  }

  /* ----- Prefill from links like /book/?business=Morrow&type=cafes ----- */
  (function prefill() {
    var q = new URLSearchParams(location.search);
    var biz = q.get('business'); if (biz) fld('business').value = biz.slice(0, 80);
    var about = q.get('about') || '', plan = q.get('plan') || '';
    var map = { 'social-media-ads': 'Ads and social media', 'social-media-management': 'Ads and social media', 'local-seo': 'Ads and social media', 'website-design': 'A website', 'app-development': 'An app', 'automation': 'Everything or not sure', growth: 'Ads and social media', website: 'A website', everything: 'Everything or not sure' };
    var v = map[about] || map[plan];
    if (v) { var r = form.querySelector('input[name="service"][value="' + v + '"]'); if (r) r.checked = true; }
    var type = q.get('type');
    if (type) form.dataset.type = type;
    /* Where the booking came from, e.g. /book/?src=gbp (Google Business Profile) or a utm_source */
    var src = (q.get('src') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 30);
    if (src) form.dataset.src = src;
    var vid = (q.get('utm_content') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 30);
    if (vid) form.dataset.vid = vid;
  })();
  var SRC_NAMES = { gbp: 'Google Business Profile', google: 'Google', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', linkedin: 'LinkedIn', youtube: 'YouTube', partner: 'a partner', referral: 'a referral', letter: 'a letter', email: 'an email' };

  /* ----- Submit ----- */
  function showErr(msg) { errEl.textContent = msg; errEl.hidden = !msg; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showErr('');
    var name = fld('name').value.trim(), email = fld('email').value.trim();
    var bad = null;
    fld('name').setAttribute('aria-invalid', String(!name));
    var emailOK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    fld('email').setAttribute('aria-invalid', String(!emailOK));
    if (!name) bad = fld('name'); else if (!emailOK) bad = fld('email');
    if (bad) { showErr(!name ? 'Please add your name.' : 'Please check your email address.'); bad.focus(); return; }
    if (!state.slot) { go(2, -1); return; }

    var btn = form.querySelector('[data-submit]');
    btn.classList.add('is-busy'); btn.disabled = true;
    var s = state.slot;
    var data = new URLSearchParams();
    data.set('name', name);
    data.set('email', email);
    data.set('phone', fld('phone').value.trim());
    data.set('business', fld('business').value.trim());
    data.set('service', (form.querySelector('input[name="service"]:checked') || {}).value || '');
    data.set('call', callType());
    data.set('minutes', String(minutes()));
    data.set('start', s.start.toISOString());
    data.set('end', s.end.toISOString());
    data.set('location', callType() === 'in-person chat' ? fld('location').value.trim() : '');
    var notes = fld('notes').value.trim();
    if (form.dataset.type) notes = (notes ? notes + '\n\n' : '') + 'Came from the ' + form.dataset.type + ' concept.';
    if (form.dataset.src) notes = (notes ? notes + '\n\n' : '') + 'Booked via ' + (SRC_NAMES[form.dataset.src] || form.dataset.src) + (form.dataset.vid ? ' (video ' + form.dataset.vid + ')' : '') + '.';
    data.set('notes', notes);
    data.set('company', fld('company').value);
    data.set('page', location.pathname);
    data.set('src', form.dataset.src || '');
    data.set('vid', form.dataset.vid || '');

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { ctrl && ctrl.abort(); }, 30000);
    fetch(BOOK, { method: 'POST', body: data, signal: ctrl && ctrl.signal })
      .then(function (r) {
        return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (err) {} return { status: r.status, json: j, text: t }; });
      })
      .then(function (res) {
        clearTimeout(timer);
        if (res.status === 409 || (res.json && res.json.reason === 'taken')) {
          state.taken.push([s.start.getTime(), s.end.getTime()]);
          state.slot = null;
          btn.classList.remove('is-busy'); btn.disabled = false;
          go(2, -1);
          fetchBusy(true).then(function () { renderDays(); slotNote.textContent = 'Sorry, that time was just taken. Please pick another.'; });
          return;
        }
        if (res.status >= 500) throw new Error('server');
        var confirmed = res.json && res.json.ok && res.json.status === 'confirmed';
        finish(confirmed);
      })
      .catch(function () {
        clearTimeout(timer);
        btn.classList.remove('is-busy'); btn.disabled = false;
        showErr('We couldn’t send your booking. Please check your connection and try again.');
      });
  });

  function finish(confirmed) {
    var s = state.slot;
    var title = 'Call with Backstamp Studio';
    var details = 'Your free ' + minutes() + '-minute ' + (callType() === 'in-person chat' ? 'chat' : 'call') + ' with Backstamp Studio.';
    var loc = callType() === 'in-person chat' ? (fld('location').value.trim() || 'In person') : 'Phone or video (we’ll send details)';
    var g = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) +
      '&dates=' + stamp(s.start) + '/' + stamp(s.end) + '&details=' + encodeURIComponent(details) + '&location=' + encodeURIComponent(loc);
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Backstamp Studio//Booking//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
      'UID:' + Date.now() + '-' + Math.random().toString(36).slice(2) + '@backstamp.co.uk', 'DTSTAMP:' + stamp(new Date()),
      'DTSTART:' + stamp(s.start), 'DTEND:' + stamp(s.end), 'SUMMARY:' + title, 'DESCRIPTION:' + details.replace(/,/g, '\\,'),
      'LOCATION:' + loc.replace(/,/g, '\\,'), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    doneEl.querySelector('[data-gcal]').href = g;
    doneEl.querySelector('[data-ics]').href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    doneEl.querySelector('[data-done-when]').innerHTML = whenHTML();
    if (!confirmed) {
      doneEl.querySelector('[data-done-h]').textContent = 'Request received.';
      doneEl.querySelector('[data-done-p]').textContent = 'We’ve got your request and will confirm the time by email shortly.';
    }
    var h0 = view.offsetHeight;
    form.hidden = true; doneEl.hidden = false;
    var h1 = view.offsetHeight;
    animate(view, [{ height: h0 + 'px' }, { height: h1 + 'px' }], 1, 0.45).onfinish = function () { this.cancel(); };
    animate(doneEl, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 0.8, 0.5);
    animate(doneEl.querySelector('.done-badge'), [{ transform: 'scale(.4)' }, { transform: 'none' }], 0.6, 0.55, { delay: 80 });
    dots.forEach(function (d) { d.classList.remove('on'); d.classList.add('done'); });
    doneEl.focus({ preventScroll: true });
    live.textContent = confirmed ? 'You’re booked in.' : 'Request received.';
  }

  // Start checking the calendar early so step 2 is instant.
  if ('requestIdleCallback' in window) requestIdleCallback(function () { fetchBusy(false); }); else setTimeout(function () { fetchBusy(false); }, 1500);
})();
