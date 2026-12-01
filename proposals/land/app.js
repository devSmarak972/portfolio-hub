// The preview. State lives in logic.js, this file only draws it and passes clicks on.
import * as L from './logic.js';
const $ = P.$, el = P.el, NS = 'http://www.w3.org/2000/svg';
const S = L.seed();
let f = { area: 'All', max: null }, sel = 'L2', day = 2, time = '10:00', kind = 'visit', name = 'Asha', phone = '9000000001', mine = null, fresh = null, tried = null;
const dayLabel = d => { const x = new Date(); x.setDate(x.getDate() + d); return x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
const visible = () => new Set(L.filterPlots(S, { area: f.area, maxPrice: f.max }).map(p => p.id));
const svg = (tag, a, parent, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
L.viewPlot(S, 'O4'); L.book(S, { plotId: 'O4', day: 2, time: '15:00', name: 'Ravi', phone: '9000000002' }); L.viewPlot(S, 'L2'); // a sample request, so the owner side is not empty
const STATUS = { available: 'Open', held: 'Held', sold: 'Sold', empty: 'Free' };

function render() {
  const k = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
  drawPlan(); drawDetail(); drawPhone(); drawAdmin();
  if (k) { const n = $('[data-k="' + k + '"]'); if (n) n.focus({ preventScroll: true }); }
}
function choose(id) {
  if (!visible().has(id)) return;
  if (L.viewPlot(S, id)) { sel = id; day = time = null; mine = null; tried = null; }
  render(); const d = $('#detail'); if (d && matchMedia('(max-width:1180px)').matches) d.scrollIntoView({ block: 'start', behavior: P.motion ? 'smooth' : 'auto' });
}

/* map */
// a phone gets a portrait plan so the text stays readable without panning
function geo(p) {
  if (!P.small) return p;
  const ai = L.AREAS.indexOf(p.area), i = S.plots.filter(q => q.area === p.area).indexOf(p), top = [44, 236, 428][ai];
  return { x: 10 + (i % 3) * 134, y: top + Math.floor(i / 3) * 76, w: 126, h: 68 };
}
function drawPlan() {
  const root = $('#plan'), vis = visible();
  root.textContent = ''; root.setAttribute('viewBox', P.small ? '0 0 420 620' : '0 0 840 520');
  const d = svg('defs', {}, root);
  const ph = svg('pattern', { id: 'phd', width: 10, height: 10, patternUnits: 'userSpaceOnUse' }, d); svg('rect', { width: 10, height: 10, fill: '#f7f2e2' }, ph); svg('circle', { cx: 5, cy: 5, r: 2.4, fill: '#d9a21b' }, ph);
  const ps = svg('pattern', { id: 'psd', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, d); svg('rect', { width: 8, height: 8, fill: '#cfc9b8' }, ps); svg('path', { d: 'M0 0H8', stroke: '#7d7766', 'stroke-width': 1.6 }, ps);
  if (P.small) { L.AREAS.forEach((n, i) => svg('text', { x: 10, y: [32, 224, 416][i], 'font-size': 19 }, root, n)); svg('rect', { class: 'string', x: 3, y: 3, width: 414, height: 570 }, root); }
  else {
    svg('rect', { class: 'road', x: 400, y: 0, width: 40, height: 222 }, root); svg('rect', { class: 'road', x: 0, y: 222, width: 840, height: 78 }, root);
    svg('text', { x: 20, y: 268, 'font-size': 19 }, root, 'Mill Road Extension');
    svg('text', { x: 20, y: 34, 'font-size': 19 }, root, L.AREAS[0]); svg('text', { x: 444, y: 34, 'font-size': 19 }, root, L.AREAS[1]);
    svg('rect', { class: 'string', x: 6, y: 6, width: 828, height: 468 }, root);
  }
  S.plots.forEach(q => {
    const p = Object.assign({}, q, geo(q)), on = vis.has(p.id) || p.status === 'empty';
    const g = svg('g', { class: 'pg ' + p.status + (on ? '' : ' dim') + (sel === q.id ? ' sel' : '') + (fresh === p.id ? ' fresh' : ''), transform: 'translate(' + p.x + ' ' + p.y + ')' }, root);
    svg('rect', { class: 'f', width: p.w, height: p.h }, g);
    if (p.status === 'empty') { svg('text', { class: 'st', x: 8, y: 30 }, g, 'Free parcel'); return; }
    svg('text', { class: 'id', x: 8, y: 28 }, g, p.id); svg('text', { class: 'st', x: 8, y: 52 }, g, STATUS[p.status]);
    svg('circle', { class: 'peg', cx: 0, cy: 0, r: 6 }, g);
    if (on) { g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', p.id + ', ' + p.area + ', ' + STATUS[p.status] + ', ' + p.sqft + ' sq ft, ' + L.money(p.price)); g.dataset.k = 'p' + p.id;
      g.onclick = () => choose(p.id); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(p.id); } }; }
  });
  const sq = sel && L.get(S, sel), sp = sq && Object.assign({}, sq, geo(sq));
  if (sp && vis.has(sp.id)) { const c = svg('g', { transform: 'translate(' + (sp.x + sp.w - 22) + ' ' + (sp.y + 30) + ')', 'pointer-events': 'none' }, root); svg('path', { d: 'M0 22C-12 6 -12 -6 0 -10C12 -6 12 6 0 22Z', fill: '#b83b26', stroke: '#fff', 'stroke-width': 2 }, c); svg('circle', { cx: 0, cy: 2, r: 4, fill: '#fff' }, c); }
  const by = P.small ? 600 : 498, bx = P.small ? 372 : 790;
  svg('path', { d: 'M20 ' + by + 'H140M20 ' + (by - 8) + 'V' + (by + 8) + 'M80 ' + (by - 6) + 'V' + (by + 6) + 'M140 ' + (by - 8) + 'V' + (by + 8), stroke: '#1b2b24', 'stroke-width': 2.5, fill: 'none' }, root); svg('text', { x: 156, y: by + 6, 'font-size': 17 }, root, 'Not to scale');
  const n = svg('g', { transform: 'translate(' + bx + ' ' + (by - 2) + ')' }, root); svg('path', { d: 'M0 -24L9 6L0 0L-9 6Z', fill: '#1b2b24' }, n); svg('text', { x: 14, y: 8, 'font-size': 19 }, n, 'N');
  const m = L.filterPlots(S, { area: f.area, maxPrice: f.max });
  $('#count').textContent = m.length + (m.length === 1 ? ' plot matches' : ' plots match') + ', ' + m.filter(p => p.status === 'available').length + ' open to book.';
}

/* details and booking */
function drawDetail() {
  const box = $('#detail'); box.textContent = '';
  const p = sel && L.get(S, sel);
  if (!p || !visible().has(p.id)) {
    sel = null; el('h2', '', 'Choose a plot', box); el('p', 'sub', 'Tap the map or pick from the list.', box);
    const ul = el('ul', 'pick', null, box);
    L.filterPlots(S, { area: f.area, maxPrice: f.max }).slice(0, 6).forEach(q => { const li = el('li', '', null, ul); const b = el('button', 'ghost', q.id + ', ' + q.sqft + ' sq ft, ' + L.money(q.price) + ', ' + STATUS[q.status].toLowerCase(), li); b.type = 'button'; b.dataset.k = 'l' + q.id; b.onclick = () => choose(q.id); });
    if (L.filterPlots(S, { area: f.area, maxPrice: f.max }).length > 6) el('p', 'msg', 'These are the first rows. The map and the filters reach the rest.', box);
    if (!ul.children.length) el('p', 'msg', 'No plot matches. Raise the price or pick another area.', box);
    return;
  }
  el('h2', '', 'Plot ' + p.id, box); el('p', 'sub', p.area + ', ' + STATUS[p.status].toLowerCase(), box);
  const dl = el('dl', 'facts', null, box);
  [['Size', p.sqft + ' sq ft'], ['Facing', p.facing], ['Price', L.money(p.price)], ['Nearby', p.near.join(', ')], ['Land use', p.use]].forEach(r => { el('dt', '', r[0], dl); el('dd', '', r[1], dl); });
  sketch(p, box);
  el('h3', '', 'Documents (invented)', box); const ul = el('ul', 'docs', null, box); p.docs.forEach(x => el('li', '', x, ul));
  if (mine && mine.plotId === p.id) return receipt(box, p);
  if (p.status !== 'available') { el('p', 'msg err', p.status === 'sold' ? 'Sold. It cannot be booked.' : 'Held. It cannot be booked right now.', box); return back(box); }
  el('h3', '', 'Pick a visit slot', box);
  const dd = el('div', 'days', null, box);
  L.DAYS.forEach(n => { const b = el('button', 'slot', dayLabel(n), dd); b.type = 'button'; b.dataset.k = 'd' + n; b.setAttribute('aria-pressed', day === n); b.onclick = () => { day = n; time = null; render(); }; });
  const tt = el('div', 'times', null, box);
  if (day == null) el('p', 'msg', 'Choose a day first.', tt);
  else L.TIMES.forEach(t => { const taken = L.slotTaken(S, day, t); const b = el('button', 'slot', t, tt); b.type = 'button'; b.disabled = taken; b.dataset.k = 't' + t; b.setAttribute('aria-pressed', time === t); if (taken) el('small', '', 'Taken', b); b.onclick = () => { time = t; render(); }; });
  const kd = el('div', 'kind', null, box);
  [['visit', 'Visit'], ['reserve', 'Reserve']].forEach(a => { const b = el('button', 'slot', a[1], kd); b.type = 'button'; b.dataset.k = 'k' + a[0]; b.setAttribute('aria-pressed', kind === a[0]); b.onclick = () => { kind = a[0]; render(); }; });
  [['Name', 'name', name, 'text'], ['Phone', 'phone', phone, 'tel']].forEach(a => { const l = el('label', 'fld', a[0], box); const i = el('input', '', null, l); i.type = a[3]; i.value = a[2]; i.dataset.k = 'i' + a[1]; i.autocomplete = a[1]; i.oninput = () => { if (a[1] === 'name') name = i.value; else phone = i.value; }; });
  if (day != null && time && name.trim() && phone.replace(/\D/g, '').length >= 10) {
    el('h3', '', 'Your confirmation, as it will read (sample)', box);
    const t = L.reminders(p, { ref: 'LB-' + (1041 + S.seq), name: name.trim(), time, kind }, dayLabel(day)), dl = el('dl', 'rem', null, box);
    [['Email', t.email], ['SMS', t.sms], ['Push', t.push]].forEach(x => { el('dt', '', x[0], dl); el('dd', '', x[1], dl); });
  }
  const go = el('button', 'go', kind === 'reserve' ? 'Confirm reservation' : 'Confirm visit', box); go.type = 'button'; go.dataset.k = 'go';
  const msg = el('p', 'msg err', tried || '', box); msg.setAttribute('role', 'alert');
  go.onclick = () => { const r = L.book(S, { plotId: p.id, day, time, name, phone, kind }); if (r.ok) { mine = r.booking; tried = null; } else tried = r.error; render(); if (r.ok) { box.focus(); } };
  back(box);
}
function sketch(p, box) {
  const s = svg('svg', { viewBox: '0 0 300 130', class: 'sk', 'aria-hidden': 'true' }, box);
  svg('rect', { x: 0, y: 98, width: 300, height: 32, fill: '#e3dbc2' }, s);
  svg('path', { d: 'M70 22L230 18L236 92L64 96Z', fill: p.status === 'sold' ? '#cfc9b8' : '#bfdcb0', stroke: '#1b2b24', 'stroke-width': 2.5 }, s);
  [[40, 40], [270, 70], [42, 76]].forEach(c => { svg('circle', { cx: c[0], cy: c[1], r: 9, fill: '#6e9b7d' }, s); });
  [[70, 22], [230, 18], [236, 92], [64, 96]].forEach(c => svg('circle', { cx: c[0], cy: c[1], r: 5, fill: '#b83b26' }, s));
  svg('path', { d: 'M150 70C138 54 138 42 150 38C162 42 162 54 150 70Z', fill: '#b83b26', stroke: '#fff', 'stroke-width': 2 }, s); svg('circle', { cx: 150, cy: 50, r: 4, fill: '#fff' }, s);
  svg('text', { x: 12, y: 120, 'font-size': 17, 'font-family': 'IBM Plex Mono,monospace', fill: '#1b2b24' }, s, 'Road side faces ' + p.facing.toLowerCase());
  svg('text', { x: 276, y: 24, 'font-size': 17, 'font-family': 'IBM Plex Mono,monospace', fill: '#1b2b24' }, s, 'N');
}
function back(box) { const b = el('button', 'ghost', 'All plots', box); b.type = 'button'; b.dataset.k = 'back'; b.onclick = () => { sel = null; mine = null; tried = null; render(); }; }
function receipt(box, p) {
  const b = mine, r = el('div', 'receipt', null, box);
  el('b', '', b.ref, r); el('p', 'msg', STATE_TEXT(b) + ', ' + dayLabel(b.day) + ' at ' + b.time + '. Sample only, nothing was sent.', r);
  if (b.status === 'cancelled') return back(box);
  const t = L.reminders(p, b, dayLabel(b.day)), dl = el('dl', 'rem', null, box);
  [['Email', t.email], ['SMS', t.sms], ['Push', t.push]].forEach(a => { el('dt', '', a[0], dl); el('dd', '', a[1], dl); });
  back(box);
}
const STATE_TEXT = b => ({ pending: 'Waiting for the owner', confirmed: 'Confirmed by the owner', rescheduled: 'Moved by the owner', cancelled: 'Cancelled, the plot was sold' }[b.status]);

/* phone */
function drawPhone() {
  const s = $('#phone'); s.textContent = ''; el('div', 'ph', 'Plots app', s);
  const p = sel && L.get(S, sel);
  if (mine) { const q = L.get(S, mine.plotId); const c = el('div', 'pc big on', null, s); el('b', '', mine.ref, c); el('span', '', q.id + ', ' + dayLabel(mine.day) + ' ' + mine.time, c); el('span', '', STATE_TEXT(mine), c); el('div', 'pbtn off', 'Add to calendar', s); return; }
  if (p && visible().has(p.id)) { const c = el('div', 'pc big', null, s); el('b', '', 'Plot ' + p.id, c); el('span', '', p.area, c); el('span', '', p.sqft + ' sq ft, ' + p.facing, c); el('b', '', L.money(p.price), c); const nb = el('div', 'pc', null, s); el('span', '', 'Nearby: ' + p.near.join(', '), nb); const dc = el('div', 'pc', null, s); el('span', '', 'Documents: ' + p.docs.slice(0, 3).join(', ') + (p.docs.length > 3 ? ' and more' : ''), dc);const st = el('div', 'pc', null, s); el('span', '', p.status === 'available' ? (day != null && time ? dayLabel(day) + ' at ' + time : 'Pick a slot on the left') : STATE_TEXT_PLOT(p), st); el('div', 'pbtn' + (p.status === 'available' ? '' : ' off'), p.status === 'available' ? 'Book this plot' : STATUS[p.status], s); return; }
  L.filterPlots(S, { area: f.area, maxPrice: f.max }).slice(0, 4).forEach(q => { const c = el('div', 'pc' + (q.status === 'available' ? ' on' : ''), null, s); el('b', '', q.id + ', ' + L.money(q.price), c); el('span', '', q.area + ', ' + STATUS[q.status], c); });
}
const STATE_TEXT_PLOT = p => p.status === 'sold' ? 'Sold' : 'Held for someone';

/* admin */
function drawAdmin() {
  const v = $('#visits'); v.textContent = '';
  const live = S.bookings.filter(b => b.status !== 'cancelled');
  live.forEach(b => {
    const li = el('li', '', null, v); el('b', '', b.ref + ', plot ' + b.plotId + ', ' + b.name, li); el('span', '', dayLabel(b.day) + ' at ' + b.time + ', ' + b.kind + ', ' + b.status, li);
    const row = el('div', 'row', null, li);
    const c = el('button', 'ghost', 'Confirm', row); c.type = 'button'; c.dataset.k = 'c' + b.ref; c.disabled = b.status === 'confirmed';
    c.onclick = () => { L.confirm(S, b.ref); $('#visitmsg').textContent = b.ref + ' confirmed.'; render(); };
    const r = el('button', 'ghost', 'Move to next free slot', row); r.type = 'button'; r.dataset.k = 'r' + b.ref;
    r.onclick = () => { const n = L.nextFree(S, b.day, b.time); if (!n) { $('#visitmsg').textContent = 'No free slot later in the calendar.'; return; } L.reschedule(S, b.ref, n[0], n[1]); $('#visitmsg').textContent = b.ref + ' moved to ' + dayLabel(n[0]) + ' at ' + n[1] + '.'; render(); };
  });
  if (!live.length) el('li', '', 'No requests yet. Book a visit as the customer and it lands here.', v);
  const sp = $('#splot'), keep = sp.value; sp.textContent = '';
  S.plots.filter(p => p.status !== 'empty' && p.status !== 'sold').forEach(p => { const o = el('option', '', p.id + ', ' + p.area, sp); o.value = p.id; }); sp.value = keep || sp.value;
  const st = L.stats(S); $('#sv').textContent = st.views; $('#sb').textContent = st.bookings; $('#sc').textContent = st.conversion + '%';
}
function setup() {
  const a = $('#areas');
  ['All'].concat(L.AREAS).forEach(n => { const b = el('button', 'chip', n, a); b.type = 'button'; b.setAttribute('aria-pressed', n === f.area); b.onclick = () => { f.area = n; $$chips(); render(); }; });
  const $$chips = () => P.$$('.chip').forEach(c => c.setAttribute('aria-pressed', c.textContent === f.area));
  const pr = $('#price'), out = $('#pout'); const upd = () => { f.max = +pr.value >= +pr.max ? null : +pr.value; out.textContent = 'Up to ' + L.money(+pr.value); };
  pr.oninput = () => { upd(); render(); }; upd();
  L.AREAS.forEach(n => { const o = el('option', '', n, $('#aarea')); o.value = n; }); L.FACINGS.forEach(n => { const o = el('option', '', n, $('#afacing')); o.value = n; });
  $('#addf').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); const r = L.addPlot(S, d); const m = $('#addmsg'); m.classList.toggle('err', !r.ok);
    if (r.ok) { fresh = r.plot.id; m.textContent = 'Plot ' + r.plot.id + ' is on the map and in the app.'; f.area = 'All'; $$chips(); } else m.textContent = r.error; render(); };
  $('#sellf').onsubmit = e => { e.preventDefault(); const id = $('#splot').value; const r = L.markSold(S, id); const m = $('#sellmsg'); m.classList.toggle('err', !r.ok);
    m.textContent = r.ok ? 'Plot ' + id + ' is sold' + (r.cancelled ? ' and ' + r.cancelled + ' visit' + (r.cancelled > 1 ? 's were' : ' was') + ' cancelled.' : '.') : r.error; render(); };
  render();
}
setup();
if (P.motion) {
  gsap.from('#plan .peg', { y: -26, opacity: 0, duration: 0.5, stagger: 0.03, ease: 'bounce.out', delay: 0.2 });
  gsap.from('#plan .string', { opacity: 0, duration: 1 });
}

/* scroll scene: the survey sheet fills in */
const scene = tl => {
  const ms = P.$$('#mile .ms li');
  tl.from('#survey .str', { strokeDashoffset: 1, duration: 3 }, 0)
    .from('#survey .north', { rotation: -120, transformOrigin: '0 0', opacity: 0, duration: 2 }, 0)
    .from('#survey .pegs circle', { y: -40, opacity: 0, duration: 1.2, stagger: 0.25, ease: 'power2.in' }, 1)
    .from('#survey .rd path', { strokeDashoffset: 1, duration: 1.5, stagger: 0.5 }, 3)
    .fromTo(ms[0], { borderLeftColor: '#5c7a68' }, { borderLeftColor: '#d9573f', duration: 0.4 }, 4.5)
    .from('#survey .pl rect', { fillOpacity: 0, strokeOpacity: 0, duration: 1.2, stagger: 0.2 }, 4.5)
    .from('#survey .dc path', { opacity: 0, duration: 0.6, stagger: 0.15 }, 6.2)
    .fromTo(ms[1], { borderLeftColor: '#5c7a68' }, { borderLeftColor: '#d9573f', duration: 0.4 }, 6.5)
    .from('#survey .phn', { x: 40, opacity: 0, duration: 1.4 }, 7.5)
    .fromTo(ms[2], { borderLeftColor: '#5c7a68' }, { borderLeftColor: '#d9573f', duration: 0.4 }, 8.6);
};
// on a phone the sheet sits above the list, so it scrubs by its own position
if (P.small) { if (P.motion) scene(gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#survey', start: 'top 80%', end: 'bottom 45%', scrub: 0.5 } })); } else P.pin('#mile', 1.2, scene);
P.title('.get h2,.worry h2,.close h2,.mile h2', { y: 24, opacity: 0 });
