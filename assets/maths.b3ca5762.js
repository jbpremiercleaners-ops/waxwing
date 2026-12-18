/* Backstamp Studio: member maths calculator. Everything runs in the browser; nothing is sent unless the visitor asks for a plan. */
(function () {
  'use strict';
  var root = document.getElementById('calc');
  if (!root) return;
  var P = {
    gym: { model: 'monthly', price: 35, months: 10, many: 'members', one: 'member' },
    studio: { model: 'monthly', price: 80, months: 8, many: 'members', one: 'member' },
    pt: { model: 'monthly', price: 180, months: 6, many: 'clients', one: 'client' },
    physio: { model: 'visit', price: 50, visits: 5, many: 'patients', one: 'patient' },
    aesthetics: { model: 'visit', price: 180, visits: 3, many: 'clients', one: 'client' },
    salon: { model: 'visit', price: 60, visits: 6, many: 'clients', one: 'client' },
    other: { model: 'monthly', price: 50, months: 6, many: 'customers', one: 'customer' }
  };
  function f(n) { return root.querySelector('[name="' + n + '"]'); }
  function val(n) { var v = parseFloat(f(n).value); return isFinite(v) && v > 0 ? v : 0; }
  function money(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
  function out(k, v) { [].forEach.call(root.querySelectorAll('[data-out="' + k + '"]'), function (e) { e.textContent = v; }); }
  function model() { var r = root.querySelector('input[name=model]:checked'); return r ? r.value : 'monthly'; }
  function showModel(m) {
    [].forEach.call(root.querySelectorAll('[data-model]'), function (e) { e.hidden = e.getAttribute('data-model') !== m; });
  }
  function setType(t, fromUrl) {
    var p = P[t] || P.other;
    var r = root.querySelector('input[name=model][value=' + p.model + ']'); if (r) r.checked = true;
    showModel(p.model);
    f('price').value = p.price;
    f('months').value = p.months || 6;
    f('visits').value = p.visits || 4;
    [].forEach.call(root.querySelectorAll('[data-noun]'), function (e) { e.textContent = p.many; });
    [].forEach.call(root.querySelectorAll('[data-noun-one]'), function (e) { e.textContent = p.one; });
    calc();
  }
  var last = {};
  function calc() {
    var m = model(), price = val('price');
    var fyv = m === 'monthly' ? price * Math.min(val('months'), 12) : price * val('visits');
    var N = val('target'), E = val('enquiries'), k = Math.max(1, Math.min(10, val('rate') || 3)) / 10;
    var need = N ? Math.ceil(N / k) : 0, gap = Math.max(0, need - E), cap = fyv / 3, budget = N * cap;
    var p = P[f('type').value] || P.other;
    out('rate', Math.round(k * 10));
    out('fyv', money(fyv)); out('need', need);
    out('gap', !N ? 'set a target' : gap ? gap + ' more than you get now' : 'you already get enough');
    out('cap', money(cap)); out('budget', money(budget));
    var tips = [];
    if (k <= 0.3) tips.push('Fix replies before buying more enquiries. Research in Harvard Business Review found firms that respond within an hour are far more likely to turn an enquiry into a real conversation than those that wait.');
    if (N && gap) tips.push('You need about ' + gap + ' more enquiries a month. That’s the job for ads and content, and the number to judge them on.');
    if (N && !gap) tips.push('Your enquiries already cover the target. Turning more of them into ' + p.many + ' is cheaper than buying new ones.');
    if (fyv && cap < 40) tips.push('Each new ' + p.one + ' is worth less than £120 in year one, so paid ads will be tight. Referrals, Google and repeat visits will matter more.');
    if (N && fyv) tips.push('Hit the target every month and each month’s new ' + p.many + ' are worth about ' + money(N * fyv) + ' to you over their first year.');
    var ul = root.querySelector('[data-out="tips"]');
    ul.innerHTML = '';
    tips.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    last = { calc_type: f('type').value, calc_model: m, calc_price: price, calc_months: val('months'), calc_visits: val('visits'), calc_target: N, calc_enquiries: E, calc_rate: Math.round(k * 10) + ' in 10', calc_first_year_value: Math.round(fyv), calc_enquiries_needed: need, calc_max_cost_to_win: Math.round(cap), calc_budget: Math.round(budget) };
  }
  window.WWcalcExtra = function (data) { Object.keys(last).forEach(function (k) { data.set(k, String(last[k])); }); };
  root.addEventListener('input', function (e) { if (e.target.name === 'type') return; calc(); });
  root.addEventListener('change', function (e) {
    if (e.target.name === 'type') setType(e.target.value);
    else if (e.target.name === 'model') { showModel(model()); calc(); }
  });
  var t = new URLSearchParams(location.search).get('type');
  if (t && P[t]) f('type').value = t;
  setType(f('type').value);
})();
