// The booking works first. Motion only decorates it. All sums come from hotel.js.
(function () {
  var H = window.Hotel, $ = P.$, $$ = P.$$, el = P.el, box = $('#stage');
  if (!H || !box) return;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var now = new Date(), today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  var st = H.newState();
  // invented full nights, relative to today so the sample never goes stale
  [['garden', 6], ['garden', 7], ['court', 9], ['court', 10], ['court', 11], ['suite', 4], ['suite', 5], ['suite', 12]].forEach(function (p) { H.block(st, p[0], H.addDays(today, p[1]), true); });
  var sel = { room: 'court', ci: H.addDays(today, 2), co: H.addDays(today, 4), guests: 2, meal: 'none', pickup: false, eventHours: 0 };
  var view = today.slice(0, 7), step = 0, msg = '', mode = 'card', errs = {}, done = null;
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var inr = function (n) { return 'INR ' + P.num(n); };
  function nice(d) {
    var x = new Date(H.parse(d));
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + MON[x.getUTCMonth()].slice(0, 3);
  }
  function btn(cls, text, parent, fn, type) { var b = el('button', cls, text, parent); b.type = type || 'button'; if (fn) b.onclick = fn; return b; }

  function setStep(n) {
    step = n; msg = '';
    $$('#steps li').forEach(function (l, i) { l.classList.toggle('on', i <= n); if (i === n) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); });
    draw(true); if (n) box.focus({ preventScroll: true });
  }
  function draw(anim) {
    box.textContent = '';
    [stay, extras, pay, finish][step]();
    folio();
    if (anim && P.motion) gsap.from(box.children, { x: 28, duration: 0.35, stagger: 0.04, ease: 'power3.out', clearProps: 'transform' });
  }
  function say(t) { msg = t; var m = $('#msg'); if (m) m.textContent = t; }

  // ---- step 1: stay
  function stay() {
    el('h2', '', 'Choose your stay', box);
    var f = el('fieldset', 'rooms', null, box); el('legend', '', 'Room type', f);
    Object.keys(st.rooms).forEach(function (k) {
      var r = st.rooms[k], l = el('label', 'room' + (sel.room === k ? ' on' : ''), null, f), i = el('input', '', null, l);
      i.type = 'radio'; i.name = 'room'; i.checked = sel.room === k; i.onchange = function () { sel.room = k; sel.guests = Math.min(sel.guests, r.max); recheck(); draw(); };
      el('b', '', r.name, l); el('span', '', inr(r.rate) + ' a night, up to ' + r.max + ' guests', l);
    });
    var g = el('label', 'guests', 'Guests', box), s = el('select', '', null, g);
    for (var n = 1; n <= st.rooms[sel.room].max; n++) { var o = el('option', '', n + (n === 1 ? ' guest' : ' guests'), s); o.value = n; }
    s.value = sel.guests; s.onchange = function () { sel.guests = +s.value; folio(); };
    cal();
    el('p', 'range', null, box).id = 'range';
    var m = el('p', 'msg', msg, box); m.id = 'msg'; m.setAttribute('role', 'status');
    var nx = btn('go', 'Next, extras', box, function () { setStep(1); }); nx.id = 'next1';
    range();
  }
  function ok() { return H.canStay(st, sel.room, sel.ci || '', sel.co || '', today).ok && H.guestsOk(st, sel.room, sel.guests); }
  function range() {
    var r = $('#range'); if (!r) return;
    var n = sel.co ? H.nights(sel.ci, sel.co) : 0;
    r.textContent = sel.co ? 'In ' + nice(sel.ci) + ', out ' + nice(sel.co) + ', ' + n + (n === 1 ? ' night.' : ' nights.') : sel.ci ? 'In ' + nice(sel.ci) + '. Now choose check-out.' : 'Choose check-in.';
    var b = $('#next1'); if (b) b.disabled = !ok();
  }
  function recheck() {
    if (!sel.ci || !sel.co) return;
    var c = H.canStay(st, sel.room, sel.ci, sel.co, today);
    if (!c.ok) { msg = c.why + ' Choose new dates.'; sel.co = null; if (sel.ci < today || H.isFull(st, sel.room, sel.ci)) sel.ci = null; }
  }
  function cal() {
    var w = el('div', 'cal', null, box), y = +view.slice(0, 4), mo = +view.slice(5, 7);
    var hd = el('div', 'calhead', null, w);
    var prev = btn('cn', '‹', hd, function () { view = mv(-1); draw(); }); prev.setAttribute('aria-label', 'Previous month'); prev.disabled = view <= today.slice(0, 7);
    el('b', '', MON[mo - 1] + ' ' + y, hd);
    var nxt = btn('cn', '›', hd, function () { view = mv(1); draw(); }); nxt.setAttribute('aria-label', 'Next month');
    var gr = el('div', 'days', null, w); gr.setAttribute('role', 'group'); gr.setAttribute('aria-label', 'Dates for ' + MON[mo - 1] + ' ' + y);
    DOW.forEach(function (d) { el('span', 'dow', d, gr).setAttribute('aria-hidden', 'true'); });
    var lead = (new Date(H.parse(view + '-01')).getUTCDay() + 6) % 7;
    for (var i = 0; i < lead; i++) el('span', 'blank', '', gr);
    var cnt = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    for (var d = 1; d <= cnt; d++) {
      var iso = view + '-' + pad(d), past = iso < today, full = !past && H.isFull(st, sel.room, iso);
      var mid = sel.ci && sel.co && iso > sel.ci && iso < sel.co;
      var b = btn('day' + (past ? ' past' : '') + (full ? ' full' : '') + (iso === sel.ci ? ' ci' : '') + (iso === sel.co ? ' co' : '') + (mid ? ' mid' : ''), String(d), gr, pickDate(iso));
      b.dataset.d = iso;
      b.setAttribute('aria-label', nice(iso) + (past ? ', past' : full ? ', full' : ', available') + (iso === sel.ci ? ', check-in' : iso === sel.co ? ', check-out' : ''));
      if (past) b.disabled = true; else if (full) b.setAttribute('aria-disabled', 'true');
    }
    gr.onkeydown = function (e) {
      var k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!k) return;
      var all = $$('.day', gr), i = all.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); var j = i + k; while (all[j] && all[j].disabled) j += k; if (all[j]) all[j].focus();
    };
    var lg = el('p', 'legend', null, w); el('span', 'k a', 'available', lg); el('span', 'k f', 'full', lg); el('span', 'k p', 'past', lg);
  }
  function mv(n) { return new Date(Date.UTC(+view.slice(0, 4), +view.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7); }
  function pickDate(iso) {
    return function () {
      if (!sel.ci || sel.co || iso <= sel.ci) {
        if (H.isFull(st, sel.room, iso)) { say(nice(iso) + ' is full for this room. Choose another check-in.'); return; }
        sel.ci = iso; sel.co = null; msg = '';
      } else {
        var c = H.canStay(st, sel.room, sel.ci, iso, today);
        if (!c.ok) { say(c.why); return; }
        sel.co = iso; msg = '';
      }
      draw(); var b = $('.day[data-d="' + iso + '"]'); if (b) b.focus();
    };
  }

  // ---- step 2: extras
  function extras() {
    el('h2', '', 'Add to this stay', box);
    var f = el('fieldset', 'opts', null, box); el('legend', '', 'Meals', f);
    [['none', 'No meals', ''], ['breakfast', 'Breakfast', inr(H.ADDONS.breakfast) + ' per guest a night'], ['dinner', 'Dinner', inr(H.ADDONS.dinner) + ' per guest a night']].forEach(function (m) {
      var l = el('label', 'opt', null, f), i = el('input', '', null, l); i.type = 'radio'; i.name = 'meal'; i.checked = sel.meal === m[0];
      i.onchange = function () { sel.meal = m[0]; folio(); }; el('b', '', m[1], l); if (m[2]) el('span', '', m[2], l);
    });
    var p = el('label', 'opt solo', null, box), pc = el('input', '', null, p); pc.type = 'checkbox'; pc.checked = sel.pickup; pc.onchange = function () { sel.pickup = pc.checked; folio(); };
    el('b', '', 'Airport pickup', p); el('span', '', inr(H.ADDONS.pickup) + ' once', p);
    var e = el('label', 'guests', 'Event space on the day of check-in', box), s = el('select', '', null, e);
    for (var h = 0; h <= H.MAX_EVENT_HOURS; h++) { var o = el('option', '', h ? h + (h === 1 ? ' hour' : ' hours') + ', ' + inr(H.ADDONS.eventHour * h) : 'No event space', s); o.value = h; }
    s.value = sel.eventHours; s.onchange = function () { sel.eventHours = +s.value; folio(); };
    var r = el('div', 'row', null, box); btn('back', 'Back', r, function () { setStep(0); }); btn('go', 'Next, pay', r, function () { setStep(2); });
  }

  // ---- step 3: pay, test mode only
  function pay() {
    var q = H.quote(st, sel);
    el('h2', '', 'Pay in full', box);
    el('p', 'testflag', 'Test mode. No real payment is taken and nothing is sent anywhere. Use the test card 4242 4242 4242 4242, any future expiry and any 3 digit code.', box);
    var tabs = el('div', 'mode', null, box); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Payment method');
    [['card', 'Card'], ['upi', 'UPI']].forEach(function (m) { var b = btn('', m[1], tabs, function () { mode = m[0]; errs = {}; draw(); }); b.setAttribute('aria-pressed', String(mode === m[0])); });
    var f = el('form', 'pf', null, box); f.noValidate = true;
    function field(par, key, label, ph) {
      var l = el('label', '', label, par), i = el('input', '', null, l); i.name = key; i.placeholder = ph; i.autocomplete = 'off'; i.id = 'f-' + key;
      if (errs[key]) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'e-' + key); el('span', 'err', errs[key], l).id = 'e-' + key; }
    }
    if (mode === 'card') {
      field(f, 'number', 'Card number', '4242 4242 4242 4242');
      var row = el('div', 'two', null, f); field(row, 'expiry', 'Expiry, MM/YY', '12/30'); field(row, 'cvv', 'Security code', '123');
      field(f, 'name', 'Name on card', 'Name');
    } else field(f, 'upi', 'UPI ID', 'name@bank');
    var go = btn('go', 'Pay ' + inr(q.total) + ' in test mode', f, null, 'submit');
    f.onsubmit = function (e) {
      e.preventDefault();
      var p = { mode: mode }; $$('input', f).forEach(function (i) { p[i.name] = i.value; });
      errs = H.checkPay(p, today);
      if (Object.keys(errs).length) { var k = Object.keys(errs)[0]; draw(); $('#f-' + k).focus(); return; }
      go.disabled = true; go.textContent = 'Working in test mode';
      setTimeout(function () { if (H.canStay(st, sel.room, sel.ci, sel.co, today).ok) confirmed(); else { setStep(0); say('Those dates just changed. Choose again.'); } }, 600);
    };
    btn('back', 'Back', box, function () { setStep(1); });
  }
  function confirmed() {
    for (var i = 0, n = H.nights(sel.ci, sel.co); i < n; i++) H.block(st, sel.room, H.addDays(sel.ci, i), true);
    done = { ref: H.reference(sel), q: H.quote(st, sel), sel: JSON.parse(JSON.stringify(sel)) };
    setStep(3);
  }
  function finish() {
    el('h2', '', 'Booking confirmed', box);
    var s = el('div', 'stub', null, box); el('b', '', done.ref, s);
    el('p', '', st.rooms[done.sel.room].name + ', ' + nice(done.sel.ci) + ' to ' + nice(done.sel.co) + ', ' + done.sel.guests + (done.sel.guests === 1 ? ' guest' : ' guests') + '. Total ' + inr(done.q.total) + '.', s);
    el('p', 'testflag', 'This was test mode. No money moved and no email was sent. Those nights are now full in the room calendar, as they would be after a real booking.', box);
    btn('go', 'Make another booking', box, function () { sel.ci = H.addDays(today, 2); sel.co = H.addDays(today, 3); sel.meal = 'none'; sel.pickup = false; sel.eventHours = 0; done = null; recheck(); setStep(0); });
  }

  // ---- the live folio under every step
  function folio() {
    var old = $('#folio'); if (old) old.remove();
    var q = H.quote(st, sel), f = el('div', 'bill' + (step === 3 ? ' paid' : ''), null, box.parentNode); f.id = 'folio';
    el('h3', '', step === 3 ? 'Folio, paid in test mode' : 'Folio', f);
    if (!q.nights) { el('p', 'empty', 'Choose check-in and check-out to see the total.', f); return; }
    var b = el('tbody', '', null, el('table', '', null, f));
    q.lines.forEach(function (l) { var r = el('tr', '', null, b); el('td', '', l.label, r); el('td', '', inr(l.amount), r); });
    var r = el('tr', '', null, b); el('td', '', 'Sample tax at ' + H.TAX_PCT + ' percent', r); el('td', '', inr(q.tax), r);
    r = el('tr', 'tot', null, b); el('td', '', 'Total', r); el('td', '', inr(q.total), r);
    range();
  }

  // ---- your side
  var os = $('#oroom'), od = $('#odate'), orate = $('#orate'), said = $('#said');
  Object.keys(st.rooms).forEach(function (k) { var o = el('option', '', st.rooms[k].name, os); o.value = k; });
  od.min = today; od.value = H.addDays(today, 14); os.value = sel.room;
  function syncRate() { orate.value = st.rooms[os.value].rate; }
  os.onchange = syncRate; syncRate();
  function refresh(t) { said.textContent = t; recheck(); draw(); }
  $('#owner').onsubmit = function (e) {
    e.preventDefault();
    if (!od.value || od.value < today) { said.textContent = 'Choose a date from today on.'; return; }
    var on = !H.isFull(st, os.value, od.value); H.block(st, os.value, od.value, on);
    refresh(st.rooms[os.value].name + ', ' + nice(od.value) + (on ? ' is now full. Guests cannot pick it.' : ' is open again.'));
  };
  $('#orateb').onclick = function () {
    if (!H.setRate(st, os.value, orate.value)) { said.textContent = 'Enter a whole number of rupees from 500 to 50000.'; return; }
    refresh(st.rooms[os.value].name + ' is now ' + inr(st.rooms[os.value].rate) + ' a night. The folio above uses it.');
  };
  setStep(0);

  // ---- scroll
  P.title('.get h2,.stay h2,.pay h2,.worry h2,.final h2', { y: 22, opacity: 0 });
  if (P.motion) {
    gsap.from('.fac .lit path',{opacity:0.1,stagger:0.2,ease:'none',scrollTrigger:{trigger:'#open',start:'top top',end:'bottom 30%',scrub:0.5}});
    P.pin('#stay', 1.4, function (tl) {
      tl.from('#strip .fill', { scaleY: 0, duration: 1, stagger: 1, transformOrigin: '50% 100%' }, 0);
      tl.from('#strip .out b', { opacity: 0, duration: 0.6 }, 2.4);
      tl.from('.folio tr.r,.folio tr.tot', { backgroundSize: '0% 100%', duration: 0.6, stagger: 0.6 }, 0.2);
    });
    P.deco('.rail i', { scaleX: 0 }, { scaleX: 1 });
  }
})();
