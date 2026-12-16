/* Waxwing Studio — free ads request. Posts to the same Make.com webhook as bookings, marked type=ads. */
(function () {
  'use strict';
  var box = document.getElementById('fa');
  if (!box) return;
  var WW = window.WW || {};
  var animate0 = WW.animate || function () { return null; };
  function animate() { return animate0.apply(null, arguments) || { cancel: function () {} }; }
  var HOOK = box.getAttribute('data-hook');
  var form = document.getElementById('fa-form');
  var view = box.querySelector('.bk-view');
  var errEl = box.querySelector('[data-err]');
  var doneEl = box.querySelector('[data-done]');
  var btn = form.querySelector('[data-submit]');
  var live = document.createElement('p'); live.className = 'sr'; live.setAttribute('aria-live', 'polite'); box.appendChild(live);
  function fld(n) { return form.elements.namedItem(n); }
  function showErr(msg) { errEl.textContent = msg; errEl.hidden = !msg; }

  [].forEach.call(form.querySelectorAll('input[required]'), function (i) {
    i.addEventListener('input', function () { i.removeAttribute('aria-invalid'); });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showErr('');
    var bad = null;
    [].forEach.call(form.querySelectorAll('input[required]'), function (i) {
      var ok = i.value.trim() && (i.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.value.trim()));
      if (!ok) { i.setAttribute('aria-invalid', 'true'); bad = bad || i; }
    });
    if (bad) { showErr('Please fill in the highlighted boxes.'); bad.focus(); return; }

    var data = new FormData();
    data.set('type', 'ads');
    ['business', 'kind', 'town', 'link', 'name', 'email', 'phone', 'company'].forEach(function (n) { data.set(n, fld(n).value.trim()); });
    ['goal', 'stage', 'budget'].forEach(function (n) { data.set(n, (form.querySelector('input[name="' + n + '"]:checked') || {}).value || ''); });
    var qs = new URLSearchParams(location.search);
    data.set('src', (qs.get('src') || fld('src').value || '').slice(0, 40));
    data.set('ref', (qs.get('b') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40));
    data.set('partner', (qs.get('p') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40));
    data.set('page', location.pathname);
    btn.classList.add('is-busy'); btn.disabled = true;

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { ctrl && ctrl.abort(); }, 30000);
    fetch(HOOK, { method: 'POST', body: data, signal: ctrl && ctrl.signal })
      .then(function (r) {
        clearTimeout(timer);
        if (r.status >= 400) throw new Error('status ' + r.status);
        done();
      })
      .catch(function () {
        clearTimeout(timer);
        btn.classList.remove('is-busy'); btn.disabled = false;
        showErr('We couldn’t send that. Please check your connection and try again, or email info@waxwingstudio.co.uk.');
      });
  });

  function done() {
    var h0 = view.offsetHeight;
    form.hidden = true; doneEl.hidden = false;
    var h1 = view.offsetHeight;
    animate(view, [{ height: h0 + 'px' }, { height: h1 + 'px' }], 1, 0.45).onfinish = function () { this.cancel(); };
    animate(doneEl, [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], 0.8, 0.5);
    animate(doneEl.querySelector('.done-badge'), [{ transform: 'scale(.4)' }, { transform: 'none' }], 0.6, 0.55, { delay: 80 });
    doneEl.focus({ preventScroll: true });
    var r = box.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.6) box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    live.textContent = 'Got it. Your ads are on the way.';
  }
})();
