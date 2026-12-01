// The booking works first. Every sum comes from hotel.js. Each widget lives in its own scene panel and shares one selection.
(function () {
  var H = window.Hotel, q$ = function (s, r) { return (r || document).querySelector(s); }, q$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  if (!H || !q$('#ui-stay')) return;
  function el(tag, cls, text, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var now = new Date(), today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  var st = H.newState();
  // invented full nights, relative to today so the sample never goes stale
  [['garden', 6], ['garden', 7], ['court', 9], ['court', 10], ['court', 11], ['suite', 4], ['suite', 5], ['suite', 12]].forEach(function (p) { H.block(st, p[0], H.addDays(today, p[1]), true); });
  var sel = { room: 'court', ci: H.addDays(today, 2), co: H.addDays(today, 4), guests: 2, meal: 'none', pickup: false, eventHours: 0 };
  var view = today.slice(0, 7), msg = '', mode = 'card', errs = {}, done = null, paying = false;
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var num = function (n) { return Math.round(n).toLocaleString('en-IN'); }, inr = function (n) { return 'INR ' + num(n); };
  function nice(d) { var x = new Date(H.parse(d)); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + MON[x.getUTCMonth()].slice(0, 3); }
  function btn(cls, text, parent, fn, type) { var b = el('button', cls, text, parent); b.type = type || 'button'; if (fn) b.onclick = fn; return b; }
  var NC = window.NC = { sel: sel, st: st, listeners: [], quote: function () { return H.quote(st, sel); }, ok: ok, done: function () { return !!done; }, nice: nice, inr: inr };
  function emit(what) { NC.listeners.forEach(function (f) { f(what); }); }

  function ok() { return H.canStay(st, sel.room, sel.ci || '', sel.co || '', today).ok && H.guestsOk(st, sel.room, sel.guests); }
  function recheck() {
    if (done || !sel.ci || !sel.co) return;
    var c = H.canStay(st, sel.room, sel.ci, sel.co, today);
    if (!c.ok) { msg = c.why + ' Choose new dates.'; sel.co = null; if (sel.ci < today || H.isFull(st, sel.room, sel.ci)) sel.ci = null; }
  }
  function changed(only) { recheck(); (only || ['stay', 'meals', 'pickup', 'event', 'pay']).forEach(function (k) { R[k](); }); bar(); emit('state'); }

  // ---- scene 1, the room
  function stay() {
    var box = q$('#ui-stay'); box.textContent = '';
    var f = el('fieldset', 'rooms', null, box); el('legend', '', 'Room type', f);
    Object.keys(st.rooms).forEach(function (k) {
      var r = st.rooms[k], l = el('label', 'room' + (sel.room === k ? ' on' : ''), null, f), i = el('input', '', null, l);
      i.type = 'radio'; i.name = 'room'; i.checked = sel.room === k;
      i.onchange = function () { sel.room = k; sel.guests = Math.min(sel.guests, r.max); changed(); };
      el('b', '', r.name, l); el('span', 'rate', inr(r.rate), l); el('span', 'sub', 'a night, up to ' + r.max, l);
    });
    var g = el('div', 'guests', null, box); el('span', 'lab', 'Guests', g); var sp = el('span', 'step', null, g); sp.setAttribute('role', 'group'); sp.setAttribute('aria-label', 'Guests');
    var mn = btn('sb', '−', sp, function () { if (sel.guests > 1) { sel.guests--; changed(); q$('#ui-stay .step button:nth-child(1)').focus(); } }); mn.setAttribute('aria-label', 'One less guest'); mn.disabled = sel.guests <= 1;
    var v = el('output', 'n', String(sel.guests), sp); v.setAttribute('aria-live', 'polite');
    var pl = btn('sb', '+', sp, function () { if (sel.guests < st.rooms[sel.room].max) { sel.guests++; changed(); q$('#ui-stay .step button:nth-child(3)').focus(); } }); pl.setAttribute('aria-label', 'One more guest'); pl.disabled = sel.guests >= st.rooms[sel.room].max;
    el('span', 'hint', 'up to ' + st.rooms[sel.room].max + ' in this room', g);
    cal(box);
    var r = el('p', 'range', null, box); r.id = 'range'; r.setAttribute('role', 'status');
    var m = el('p', 'msg', msg, box); m.id = 'msg'; m.setAttribute('role', 'status');
    range();
  }
  function range() {
    var r = q$('#range'); if (!r) return;
    var n = sel.co ? H.nights(sel.ci, sel.co) : 0;
    r.textContent = sel.co ? 'In ' + nice(sel.ci) + ', out ' + nice(sel.co) + ', ' + n + (n === 1 ? ' night.' : ' nights.') : sel.ci ? 'In ' + nice(sel.ci) + '. Now choose check-out.' : 'Choose check-in.';
  }
  function mv(n) { return new Date(Date.UTC(+view.slice(0, 4), +view.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7); }
  function cal(box) {
    var w = el('div', 'cal', null, box), y = +view.slice(0, 4), mo = +view.slice(5, 7), hd = el('div', 'calhead', null, w);
    var prev = btn('cn', '‹', hd, function () { view = mv(-1); stay(); }); prev.setAttribute('aria-label', 'Previous month'); prev.disabled = view <= today.slice(0, 7);
    el('b', '', MON[mo - 1] + ' ' + y, hd);
    var nxt = btn('cn', '›', hd, function () { view = mv(1); stay(); }); nxt.setAttribute('aria-label', 'Next month');
    var gr = el('div', 'days', null, w); gr.setAttribute('role', 'group'); gr.setAttribute('aria-label', 'Dates for ' + MON[mo - 1] + ' ' + y);
    DOW.forEach(function (d) { el('span', 'dow', d, gr).setAttribute('aria-hidden', 'true'); });
    var lead = (new Date(H.parse(view + '-01')).getUTCDay() + 6) % 7;
    for (var i = 0; i < lead; i++) el('span', 'blank', '', gr);
    var cnt = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    for (var d = 1; d <= cnt; d++) {
      var iso = view + '-' + pad(d), past = iso < today, full = !past && H.isFull(st, sel.room, iso), mid = sel.ci && sel.co && iso > sel.ci && iso < sel.co;
      var b = btn('day' + (past ? ' past' : '') + (full ? ' full' : '') + (iso === sel.ci ? ' ci' : '') + (iso === sel.co ? ' co' : '') + (mid ? ' mid' : ''), String(d), gr, pickDate(iso));
      b.dataset.d = iso;
      b.setAttribute('aria-label', nice(iso) + (past ? ', past' : full ? ', full' : ', available') + (iso === sel.ci ? ', check-in' : iso === sel.co ? ', check-out' : ''));
      if (past) b.disabled = true; else if (full) b.setAttribute('aria-disabled', 'true');
    }
    gr.onkeydown = function (e) {
      var k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!k) return;
      var all = q$$('.day', gr), i = all.indexOf(document.activeElement); if (i < 0) return;
      e.preventDefault(); var j = i + k; while (all[j] && all[j].disabled) j += k; if (all[j]) all[j].focus();
    };
    var lg = el('p', 'legend', null, w); el('span', 'k a', 'open', lg); el('span', 'k f', 'full', lg); el('span', 'k p', 'past', lg);
  }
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
      changed(); var b = q$('.day[data-d="' + iso + '"]'); if (b) b.focus();
    };
  }
  function say(t) { msg = t; var m = q$('#msg'); if (m) m.textContent = t; }

  // ---- scene 2, the table
  function meals() {
    var box = q$('#ui-meals'); box.textContent = '';
    var f = el('fieldset', 'opts three', null, box); el('legend', '', 'Meals for every guest', f);
    [['none', 'No meals', 'Just the room', ''], ['breakfast', 'Breakfast', inr(H.ADDONS.breakfast), 'per guest a night'], ['dinner', 'Dinner', inr(H.ADDONS.dinner), 'per guest a night']].forEach(function (m) {
      var l = el('label', 'opt' + (sel.meal === m[0] ? ' on' : ''), null, f), i = el('input', '', null, l); i.type = 'radio'; i.name = 'meal'; i.checked = sel.meal === m[0];
      i.onchange = function () { sel.meal = m[0]; changed(['meals', 'pay']); };
      el('b', '', m[1], l); el('span', 'rate', m[2], l); if (m[3]) el('span', 'sub', m[3], l);
    });
    var q = H.quote(st, sel), ml = q.lines.filter(function (l) { return l.key === 'meal'; })[0];
    el('p', 'note', ml ? ml.label + ' comes to ' + inr(ml.amount) + '. The table sets a place for each guest.' : 'The table is set for ' + sel.guests + (sel.guests === 1 ? ' guest' : ' guests') + '. Choose breakfast or dinner to lay it.', box);
  }
  // ---- scene 3, the car
  function pickup() {
    var box = q$('#ui-pickup'); box.textContent = '';
    var l = el('label', 'sw' + (sel.pickup ? ' on' : ''), null, box), i = el('input', '', null, l); i.type = 'checkbox'; i.checked = sel.pickup;
    i.onchange = function () { sel.pickup = i.checked; changed(['pickup', 'pay']); };
    el('span', 'knob', null, l).setAttribute('aria-hidden', 'true'); var t = el('span', 'swt', null, l); el('b', '', 'Airport pickup', t); el('span', 'sub', inr(H.ADDONS.pickup) + ' once, for the whole booking', t);
    el('p', 'note', sel.pickup ? 'A driver meets the guest at arrivals. The car is on the road.' : 'The car waits in the lot. Switch on pickup and it drives to arrivals.', box);
  }
  // ---- scene 4, the hall
  function event() {
    var box = q$('#ui-event'); box.textContent = '';
    var g = el('div', 'guests', null, box); el('span', 'lab', 'Event space on the check-in day', g); var sp = el('span', 'step', null, g); sp.setAttribute('role', 'group'); sp.setAttribute('aria-label', 'Event hours');
    var mn = btn('sb', '−', sp, function () { if (sel.eventHours > 0) { sel.eventHours--; changed(['event', 'pay']); q$('#ui-event .step button:nth-child(1)').focus(); } }); mn.setAttribute('aria-label', 'One less hour'); mn.disabled = sel.eventHours <= 0;
    var v = el('output', 'n', String(sel.eventHours), sp); v.setAttribute('aria-live', 'polite');
    var pl = btn('sb', '+', sp, function () { if (sel.eventHours < H.MAX_EVENT_HOURS) { sel.eventHours++; changed(['event', 'pay']); q$('#ui-event .step button:nth-child(3)').focus(); } }); pl.setAttribute('aria-label', 'One more hour'); pl.disabled = sel.eventHours >= H.MAX_EVENT_HOURS;
    el('span', 'hint', 'hours, up to ' + H.MAX_EVENT_HOURS, g);
    el('p', 'note', sel.eventHours ? sel.eventHours + (sel.eventHours === 1 ? ' hour' : ' hours') + ' of the hall at ' + inr(H.ADDONS.eventHour) + ' an hour is ' + inr(H.ADDONS.eventHour * sel.eventHours) + '. The chandeliers come up with the hours.' : 'No event space. Add hours and the hall lights come up.', box);
  }

  // ---- scene 5, the desk: folio and test mode payment
  function pay() {
    var box = q$('#ui-pay'); box.textContent = ''; var q = done ? done.q : H.quote(st, sel);
    var fo = el('div', 'bill' + (done ? ' paid' : ''), null, box); el('h3', '', done ? 'Folio, paid in test mode' : 'Folio', fo);
    if (!q.nights) { el('p', 'empty', 'Choose check-in and check-out in the room to see the total.', fo); } else {
      var b = el('tbody', '', null, el('table', '', null, fo));
      q.lines.forEach(function (l) { var r = el('tr', '', null, b); el('td', '', l.label, r); el('td', '', inr(l.amount), r); });
      var r = el('tr', '', null, b); el('td', '', 'Sample tax at ' + H.TAX_PCT + ' percent', r); el('td', '', inr(q.tax), r);
      r = el('tr', 'tot', null, b); el('td', '', 'Total, paid in full', r); el('td', '', inr(q.total), r);
    }
    if (done) { finish(box); return; }
    el('p', 'testflag', 'Test mode. No real payment is taken and nothing is sent anywhere. Use the test card 4242 4242 4242 4242, any future expiry and any 3 digit code.', box);
    var tabs = el('div', 'mode', null, box); tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Payment method');
    [['card', 'Card'], ['upi', 'UPI']].forEach(function (m) { var b2 = btn(mode === m[0] ? 'on' : '', m[1], tabs, function () { mode = m[0]; errs = {}; pay(); }); b2.setAttribute('aria-pressed', String(mode === m[0])); });
    var f = el('form', 'pf', null, box); f.noValidate = true;
    function field(par, key, label, ph) {
      var l = el('label', '', label, par), i = el('input', '', null, l); i.name = key; i.placeholder = ph; i.autocomplete = 'off'; i.id = 'f-' + key;
      if (errs[key]) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'e-' + key); el('span', 'err', errs[key], l).id = 'e-' + key; }
    }
    if (mode === 'card') { field(f, 'number', 'Card number', '4242 4242 4242 4242'); var row = el('div', 'two', null, f); field(row, 'expiry', 'Expiry, MM/YY', '12/30'); field(row, 'cvv', 'Security code', '123'); field(f, 'name', 'Name on card', 'Name'); } else field(f, 'upi', 'UPI ID', 'name@bank');
    var go = btn('go', paying ? 'Working in test mode' : 'Pay ' + inr(q.total) + ' in test mode', f, null, 'submit'); go.disabled = !ok() || paying;
    if (!ok()) el('p', 'msg', 'Choose valid dates in the room first.', f);
    f.onsubmit = function (e) {
      e.preventDefault(); if (!ok()) return;
      var p = { mode: mode }; q$$('input', f).forEach(function (i) { p[i.name] = i.value; });
      errs = H.checkPay(p, today);
      if (Object.keys(errs).length) { var k = Object.keys(errs)[0]; pay(); q$('#f-' + k).focus(); return; }
      paying = true; go.disabled = true; go.textContent = 'Working in test mode';
      setTimeout(function () { paying = false; if (H.canStay(st, sel.room, sel.ci, sel.co, today).ok) confirmed(); else { say('Those dates just changed. Choose again.'); pay(); } }, 700);
    };
  }
  function confirmed() {
    for (var i = 0, n = H.nights(sel.ci, sel.co); i < n; i++) H.block(st, sel.room, H.addDays(sel.ci, i), true);
    done = { ref: H.reference(sel), q: H.quote(st, sel), sel: JSON.parse(JSON.stringify(sel)) };
    changed(['stay', 'pay']); emit('paid');
  }
  function finish(box) {
    var s = el('div', 'stub', null, box); s.setAttribute('role', 'status'); el('span', 'sub', 'Booking confirmed', s); el('b', '', done.ref, s);
    el('p', '', st.rooms[done.sel.room].name + ', ' + nice(done.sel.ci) + ' to ' + nice(done.sel.co) + ', ' + done.sel.guests + (done.sel.guests === 1 ? ' guest' : ' guests') + '. Total ' + inr(done.q.total) + '.', s);
    el('p', 'testflag', 'This was test mode. No money moved and no email was sent. Those nights are now full in the room calendar, as they would be after a real booking.', box);
    btn('go ghost', 'Make another booking', box, function () { sel.ci = H.addDays(today, 2); sel.co = H.addDays(today, 3); sel.meal = 'none'; sel.pickup = false; sel.eventHours = 0; done = null; recheck(); changed(); emit('reset'); });
  }
  var R = { stay: stay, meals: meals, pickup: pickup, event: event, pay: pay };

  // ---- the folio bar that follows the guest through every scene
  function bar() {
    var q = done ? done.q : H.quote(st, sel), t = q$('#bar-total'), n = q$('#bar-nights'), l = q$('#bar-lines');
    q$$('.panel header .step').forEach(function (s) { var p = s.querySelector('.pt') || el('span', 'pt', '', s); p.textContent = q.nights ? inr(q.total) : ''; });
    if (t) t.textContent = q.nights ? inr(q.total) : 'INR 0';
    if (n) n.textContent = q.nights ? q.nights + (q.nights === 1 ? ' night' : ' nights') + ', ' + sel.guests + (sel.guests === 1 ? ' guest' : ' guests') : 'Pick your nights';
    if (l) { l.textContent = ''; if (q.nights) { q.lines.forEach(function (x) { var li = el('li', '', null, l); el('span', '', x.label, li); el('b', '', inr(x.amount), li); }); var li = el('li', '', null, l); el('span', '', 'Sample tax at ' + H.TAX_PCT + ' percent', li); el('b', '', inr(q.tax), li); } }
  }

  // ---- your side
  var os = q$('#oroom'), od = q$('#odate'), orate = q$('#orate'), said = q$('#said');
  Object.keys(st.rooms).forEach(function (k) { var o = el('option', '', st.rooms[k].name, os); o.value = k; });
  od.min = today; od.value = H.addDays(today, 14); os.value = sel.room;
  function syncRate() { orate.value = st.rooms[os.value].rate; }
  os.onchange = syncRate; syncRate();
  function refresh(t) { said.textContent = t; changed(); }
  q$('#owner').onsubmit = function (e) {
    e.preventDefault();
    if (!od.value || od.value < today) { said.textContent = 'Choose a date from today on.'; return; }
    var on = !H.isFull(st, os.value, od.value); H.block(st, os.value, od.value, on);
    refresh(st.rooms[os.value].name + ', ' + nice(od.value) + (on ? ' is now full. Guests cannot pick it.' : ' is open again.'));
  };
  q$('#orateb').onclick = function () {
    if (!H.setRate(st, os.value, orate.value)) { said.textContent = 'Enter a whole number of rupees from 500 to 50000.'; return; }
    refresh(st.rooms[os.value].name + ' is now ' + inr(st.rooms[os.value].rate) + ' a night. The folio uses it.');
  };
  q$('#bar-btn').onclick = function () { var o = q$('#bar').classList.toggle('open'); this.setAttribute('aria-expanded', String(o)); };
  changed();
})();
