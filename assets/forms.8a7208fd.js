/* Waxwing Studio: small website forms (calculator plan, partner sign-up, referrals). Each posts to the same Make.com webhook, marked with its type. */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  [].forEach.call(document.querySelectorAll('form[data-wwform]'), function (form) {
    var box = form.closest('[data-hook]');
    if (!box) return;
    var HOOK = box.getAttribute('data-hook');
    var errEl = form.querySelector('[data-err]');
    var doneEl = box.querySelector('[data-done]');
    var btn = form.querySelector('[type=submit]');
    function showErr(m) { errEl.textContent = m; errEl.hidden = !m; }
    [].forEach.call(form.querySelectorAll('input[required]'), function (i) {
      i.addEventListener('input', function () { i.removeAttribute('aria-invalid'); });
      i.addEventListener('change', function () { i.removeAttribute('aria-invalid'); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      showErr('');
      var bad = null;
      [].forEach.call(form.querySelectorAll('input[required]'), function (i) {
        var v = i.value.trim();
        var ok = i.type === 'checkbox' ? i.checked : v && (i.type !== 'email' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
        if (!ok) { i.setAttribute('aria-invalid', 'true'); bad = bad || i; }
      });
      if (bad) { showErr(bad.type === 'checkbox' ? 'Please confirm they’re happy for us to get in touch.' : 'Please fill in the highlighted boxes.'); bad.focus(); return; }
      var data = new FormData();
      [].forEach.call(form.querySelectorAll('input[name],select[name],textarea[name]'), function (i) {
        if ((i.type === 'checkbox' || i.type === 'radio') && !i.checked) return;
        data.set(i.name, String(i.value).trim().slice(0, 300));
      });
      data.set('type', form.getAttribute('data-wwform'));
      data.set('src', (qs.get('src') || '').slice(0, 40));
      data.set('partner', (qs.get('p') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40));
      data.set('page', location.pathname);
      var extra = form.getAttribute('data-extra');
      if (extra && typeof window[extra] === 'function') { try { window[extra](data); } catch (er) {} }
      btn.disabled = true; btn.classList.add('is-busy');
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { ctrl && ctrl.abort(); }, 30000);
      fetch(HOOK, { method: 'POST', body: data, signal: ctrl && ctrl.signal })
        .then(function (r) {
          clearTimeout(timer);
          if (r.status >= 400) throw new Error('status ' + r.status);
          form.hidden = true; doneEl.hidden = false; doneEl.focus({ preventScroll: true });
          var rc = box.getBoundingClientRect();
          if (rc.top < 0 || rc.top > window.innerHeight * 0.6) box.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        })
        .catch(function () {
          clearTimeout(timer);
          btn.disabled = false; btn.classList.remove('is-busy');
          showErr('We couldn’t send that. Please check your connection and try again, or email info@waxwingstudio.co.uk.');
        });
    });
  });
})();
