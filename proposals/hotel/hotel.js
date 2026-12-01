// Booking logic with no DOM. Dates are 'YYYY-MM-DD' strings and all date maths runs in UTC, so time zones cannot shift a night.
(function (root) {
  var TAX_PCT = 12, MAX_NIGHTS = 14, MAX_EVENT_HOURS = 8;
  var ROOMS = {
    garden: { name: 'Garden room', rate: 2400, max: 2 },
    court: { name: 'Courtyard double', rate: 3600, max: 3 },
    suite: { name: 'Terrace suite', rate: 5800, max: 4 }
  };
  var ADDONS = { breakfast: 350, dinner: 600, pickup: 1200, eventHour: 1500 };

  function parse(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    if (!m) return NaN;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? t : NaN; // rejects 2026-02-30
  }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function addDays(s, n) { return iso(parse(s) + n * 864e5); }
  function nights(ci, co) {
    var a = parse(ci), b = parse(co);
    return isNaN(a) || isNaN(b) || b <= a ? 0 : Math.round((b - a) / 864e5);
  }
  function newState() {
    return { rooms: JSON.parse(JSON.stringify(ROOMS)), blocked: { garden: [], court: [], suite: [] } };
  }
  function isFull(st, room, d) { return (st.blocked[room] || []).indexOf(d) >= 0; }
  function block(st, room, d, on) {
    if (!st.blocked[room] || isNaN(parse(d))) return false;
    var list = st.blocked[room], i = list.indexOf(d);
    if (on && i < 0) list.push(d);
    if (!on && i >= 0) list.splice(i, 1);
    return true;
  }
  function setRate(st, room, rate) {
    rate = Number(rate);
    if (!st.rooms[room] || !isFinite(rate) || rate < 500 || rate > 50000 || Math.round(rate) !== rate) return false;
    st.rooms[room].rate = rate; return true;
  }
  function guestsOk(st, room, g) { return !!st.rooms[room] && Number.isInteger(g) && g >= 1 && g <= st.rooms[room].max; }
  // A stay is the nights from check-in up to, not including, check-out. Today itself can be booked.
  function canStay(st, room, ci, co, today) {
    if (!st.rooms[room]) return { ok: false, why: 'Choose a room type.' };
    if (isNaN(parse(ci)) || isNaN(parse(co))) return { ok: false, why: 'Choose check-in and check-out dates.' };
    if (ci < today) return { ok: false, why: 'Check-in cannot be in the past.' };
    var n = nights(ci, co);
    if (n < 1) return { ok: false, why: 'Check-out must be after check-in.' };
    if (n > MAX_NIGHTS) return { ok: false, why: 'The longest stay is ' + MAX_NIGHTS + ' nights.' };
    for (var i = 0; i < n; i++) if (isFull(st, room, addDays(ci, i))) return { ok: false, why: 'The room is full on ' + addDays(ci, i) + '.' };
    return { ok: true, nights: n };
  }
  // sel: { room, ci, co, guests, meal: 'none'|'breakfast'|'dinner', pickup: bool, eventHours: 0..8 }
  function quote(st, sel) {
    var r = st.rooms[sel.room], n = nights(sel.ci, sel.co), lines = [], g = sel.guests | 0;
    if (!r || !n) return { nights: 0, lines: [], subtotal: 0, tax: 0, total: 0 };
    lines.push({ key: 'room', label: r.name + ', ' + n + (n === 1 ? ' night' : ' nights'), amount: r.rate * n });
    if (sel.meal === 'breakfast' || sel.meal === 'dinner') lines.push({ key: 'meal', label: (sel.meal === 'breakfast' ? 'Breakfast' : 'Dinner') + ', ' + g + (g === 1 ? ' guest' : ' guests') + ', ' + n + (n === 1 ? ' night' : ' nights'), amount: ADDONS[sel.meal] * g * n });
    if (sel.pickup) lines.push({ key: 'pickup', label: 'Airport pickup', amount: ADDONS.pickup });
    var h = Math.max(0, Math.min(MAX_EVENT_HOURS, sel.eventHours | 0));
    if (h) lines.push({ key: 'event', label: 'Event space, ' + h + (h === 1 ? ' hour' : ' hours'), amount: ADDONS.eventHour * h });
    var subtotal = lines.reduce(function (s, l) { return s + l.amount; }, 0), tax = Math.round(subtotal * TAX_PCT / 100);
    return { nights: n, lines: lines, subtotal: subtotal, tax: tax, total: subtotal + tax };
  }
  function luhn(num) {
    var d = String(num).replace(/[\s-]/g, '');
    if (!/^\d{13,19}$/.test(d)) return false;
    var s = 0;
    for (var i = 0; i < d.length; i++) { var x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; }
    return s % 10 === 0;
  }
  // today is 'YYYY-MM-DD'. Expiry MM/YY is valid through the end of that month.
  function checkPay(p, today) {
    var e = {};
    if (p.mode === 'upi') {
      if (!/^[a-z0-9._-]{2,}@[a-z][a-z0-9]{1,}$/i.test((p.upi || '').trim())) e.upi = 'Enter a UPI ID like name@bank.';
      return e;
    }
    if (!luhn(p.number || '')) e.number = 'Enter a valid card number. The test card 4242 4242 4242 4242 works.';
    var m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(p.expiry || '');
    if (!m || +m[1] < 1 || +m[1] > 12) e.expiry = 'Enter expiry as MM/YY.';
    else if (2000 + +m[2] < +today.slice(0, 4) || (2000 + +m[2] === +today.slice(0, 4) && +m[1] < +today.slice(5, 7))) e.expiry = 'This card has expired.';
    if (!/^\d{3}$/.test(p.cvv || '')) e.cvv = 'Enter the 3 digit security code.';
    if (!(p.name || '').trim()) e.name = 'Enter the name on the card.';
    return e;
  }
  // Same stay and room always give the same reference, so a retry never invents a second booking.
  function reference(sel) {
    var s = [sel.room, sel.ci, sel.co, sel.guests].join('|'), h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return 'NC-' + sel.ci.replace(/-/g, '').slice(2) + '-' + h.toString(36).toUpperCase().slice(-4).padStart(4, 'X');
  }
  var api = { TAX_PCT: TAX_PCT, MAX_NIGHTS: MAX_NIGHTS, MAX_EVENT_HOURS: MAX_EVENT_HOURS, ROOMS: ROOMS, ADDONS: ADDONS, parse: parse, addDays: addDays, nights: nights, newState: newState, isFull: isFull, block: block, setRate: setRate, guestsOk: guestsOk, canStay: canStay, quote: quote, luhn: luhn, checkPay: checkPay, reference: reference };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Hotel = api;
})(typeof window !== 'undefined' ? window : this);
