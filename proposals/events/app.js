// Booking works first. The model hall joins when it has loaded and mirrors every step.
const $ = P.$, $$ = P.$$, el = P.el, box = $('#stage');
let pick = {}, room = null, scene3 = () => {};
const today = new Date(); today.setHours(0, 0, 0, 0);
const plus = n => { const d = new Date(today); d.setDate(d.getDate() + n); return d; };
const fmt = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
// taken: seats already gone per slot, in the sample data
const events = [
  { name: 'Sunset kayak class', look: 'kayak', desc: 'Two hours on the river, boats and jackets provided.', first: plus(3), rep: 'week', slots: ['16:30', '18:00'], seats: 10, taken: [10, 4] },
  { name: 'Batik workshop', look: 'batik', desc: 'Wax and dye a cotton square to take home.', first: plus(5), rep: 'once', slots: ['10:00', '14:00'], seats: 12, taken: [5, 9] },
  { name: 'Open mic night', look: 'mic', desc: 'Ten slots of five minutes, sign up at the door.', first: plus(9), rep: 'once', slots: ['20:00'], seats: 16, taken: [3] }
];
const dates = e => e.rep === 'week' ? [0, 1, 2, 3].map(w => { const d = new Date(e.first); d.setDate(d.getDate() + 7 * w); return d; }) : [e.first];
// tell the hall what is on: sign, chairs, people. Remembered so it can catch up after loading
function tell(a, b, count, taken, mine) { scene3 = () => { if (room) { room.sign(a, b); room.setSeats(count, taken, mine); } }; scene3(); }
function step(n, title) {
  $$('#steps li').forEach((l, i) => { l.classList.toggle('on', i <= n); if (i === n) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); });
  box.textContent = ''; el('h2', '', title, box);
}
function show() { if (P.motion) gsap.from(box.children, { x: 36, duration: 0.4, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' }); }
function btn(cls, text, parent, fn) { const b = el('button', cls, text, parent); b.type = 'button'; b.onclick = fn; return b; }
const back = fn => btn('back', 'Back', box, fn);

function list() {
  pick = {}; step(0, 'What is on'); tell('What is on', '', 24, 9);
  events.sort((a, b) => a.first - b.first).forEach(e => {
    const b = btn('tk', null, box, () => { pick.e = e; when(); });
    el('span', 'dt', e.first.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), b);
    el('span', 'thumb th-' + (e.look || 'new'), null, b);
    const m = el('span', '', null, b); el('b', '', e.name, m); el('small', '', (e.desc ? e.desc + ' ' : '') + (e.rep === 'week' ? 'Every week.' : 'One-off.'), m);
    el('em', '', 'Book', b);
  });
  if (!events.length) el('p', '', 'Nothing on yet. Add an event with the form.', box);
  show();
}
function when() {
  step(1, pick.e.name); el('p', '', 'Choose a date.', box); tell(pick.e.name, '', pick.e.seats, 0);
  const g = el('div', 'grid', null, box);
  dates(pick.e).forEach(d => btn('pick', fmt(d), g, () => { pick.d = d; slot(); }));
  back(list); show();
}
function slot() {
  step(2, fmt(pick.d)); el('p', '', 'Choose a slot.', box); tell(pick.e.name, fmt(pick.d), pick.e.seats, 0);
  const g = el('div', 'grid', null, box);
  pick.e.slots.forEach((s, i) => {
    const left = pick.e.seats - (pick.e.taken[i] || 0);
    const b = btn('pick', s, g, () => { pick.s = s; pick.i = i; if (left) seats(); else waitlist(); });
    el('small', '', left ? left + ' seats left' : 'Full, join the waitlist', b);
  });
  back(when); show();
}
function seats() {
  step(3, 'Pick your seats');
  const taken = pick.e.taken[pick.i] || 0, g = el('div', 'seats', null, box);
  let chosen = [];
  const sync = () => { tell(pick.e.name, fmt(pick.d) + ', ' + pick.s, pick.e.seats, taken, chosen); go.disabled = !chosen.length; go.textContent = chosen.length ? 'Book ' + chosen.length + (chosen.length === 1 ? ' seat' : ' seats') : 'Choose a seat'; };
  for (let n = 1; n <= pick.e.seats; n++) {
    const b = btn('seat', String(n), g, () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); chosen = on ? chosen.concat(n) : chosen.filter(x => x !== n); sync(); });
    b.setAttribute('aria-label', 'Seat ' + n);
    if (n <= taken) b.disabled = true; else b.setAttribute('aria-pressed', 'false');
  }
  const go = btn('go', 'Choose a seat', box, () => done(chosen, taken));
  el('div', '', null, box); back(slot); sync(); show();
}
function done(chosen, taken) {
  chosen.sort((a, b) => a - b);
  step(4, 'You are booked');
  const s = el('div', 'stub', null, box);
  el('b', '', pick.e.name, s); el('div', '', fmt(pick.d) + ' at ' + pick.s, s); el('div', '', (chosen.length === 1 ? 'Seat ' : 'Seats ') + chosen.join(', '), s);
  el('p', '', 'On your site a confirmation email goes out now. Nothing is sent from this preview.', box);
  btn('go', 'Book another event', box, list); show(); box.focus({ preventScroll: true });
  tell('You are booked', pick.e.name, pick.e.seats, taken, chosen); W.open.open = 0; if (P.motion) gsap.to(W.open, { open: 0.85, duration: 1.6, ease: 'power2.inOut' }); else W.open.open = 0.85;
  if (room) room.party();
  if (P.motion) gsap.from(s, { rotation: -7, y: -50, duration: 0.8, ease: 'bounce.out' });
}
function waitlist() {
  step(4, 'This slot is full'); tell('This slot is full', 'Waitlist open', pick.e.seats, pick.e.seats);
  const s = el('div', 'stub', null, box);
  el('b', '', 'On the waitlist', s); el('div', '', pick.e.name + ', ' + fmt(pick.d) + ' at ' + pick.s, s);
  el('p', '', 'Nothing is sent from this preview.', box); btn('go', 'Choose another event', box, list); show();
}
/* what each window does to the hall */
const W = {
  open: { az: 0.3, el: 0.3, zoom: P.small ? 0.86 : 1.08, ty: 2.7, tz: 0, open: 0.12, dark: 0.1 },
  ba: { az: -0.5, el: 0.5, zoom: 0.95, ty: 2.4, tz: 0, open: 0, dark: 0.2 },
  ask: { az: 0.1, el: 0.2, zoom: 1.05, ty: 3, tz: -1, open: 0.9, dark: 0.75 }
};
const f = $('#owner'), iso = d => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
for (let n = 1; n <= 28; n++) { const o = el('option', '', fmt(plus(n)), f.elements.date); o.value = iso(plus(n)); o.selected = n === 6; }
for (let h = 8; h < 22; h++) ['00', '30'].forEach(m => { const o = el('option', '', (h < 10 ? '0' : '') + h + ':' + m, f.elements.time); o.selected = o.value === '18:30'; });
let editing = null;
function mine() {
  const ul = $('#mine'); ul.textContent = '';
  events.forEach(e => {
    const li = el('li', '', null, ul); el('span', '', e.name, li);
    const ed = btn('', 'Edit', li, () => { editing = e; f.elements.name.value = e.name; f.elements.seats.value = e.seats; f.elements.rep.value = e.rep; $('#addbtn').textContent = 'Save changes'; $('#said').textContent = 'Editing ' + e.name + '.'; f.elements.name.focus(); });
    ed.setAttribute('aria-label', 'Edit ' + e.name);
    const rm = btn('', 'Remove', li, () => { events.splice(events.indexOf(e), 1); if (editing === e) { editing = null; $('#addbtn').textContent = 'Add to the list'; } $('#said').textContent = e.name + ' removed.'; mine(); list(); });
    rm.setAttribute('aria-label', 'Remove ' + e.name);
  });
}
f.addEventListener('submit', ev => {
  ev.preventDefault();
  const name = f.elements.name.value.trim(); if (!name) { $('#said').textContent = 'Give the event a name.'; return; }
  const data = { name, first: new Date(f.elements.date.value + 'T00:00'), rep: f.elements.rep.value, slots: [f.elements.time.value], seats: +f.elements.seats.value };
  if (editing) { Object.assign(editing, data); $('#said').textContent = name + ' is saved.'; editing = null; $('#addbtn').textContent = 'Add to the list'; }
  else { events.push(Object.assign(data, { taken: [0] })); $('#said').textContent = name + ' is on the list.'; }
  f.elements.name.value = ''; mine(); list();
});
mine();
list();
// the filled booking sample uses the same date as the Batik listing, so they always agree
$$('.bdate').forEach(s => { s.textContent = fmt(events.find(e => e.look === 'batik').first); });

if (P.motion) {
  gsap.to(W.open, { az: -0.25, el: 0.5, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
  // a strip of tickets: each stub folds flat along its perforation as it arrives
  $$('.t .stub2').forEach(s => gsap.fromTo(s, { rotationY: -28, transformPerspective: 900, transformOrigin: '0 50%' }, { rotationY: 0, ease: 'none', scrollTrigger: { trigger: s, start: 'top 98%', end: 'top 52%', scrub: 0.4 } }));
  // the curtain goes up
  P.pin('.ba', 1.8, tl => { tl.to(W.ba, { az: 0.35, el: 0.2, zoom: 1.12, ty: 3, tz: -1, duration: 10 }, 0).to(W.ba, { open: 1, dark: 0.85, duration: 6 }, 1.5); });
  P.title('.roll h2,.ba h2,.worry h2,.ask h2', { rotation: -3, y: 30, transformOrigin: '0 100%' });
  gsap.from(W.ask, { az: -0.8, el: 0.5, zoom: 0.9, open: 0, dark: 0, ease: 'none', scrollTrigger: { trigger: '.ask', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
} else { W.ba.open = 0.8; }

try {
  const { hall } = await import('./hall.js');
  room = await hall(k => P.blend(W, k));
  scene3();
  if (P.motion) gsap.from(W.open, { az: 1.6, el: 0.9, zoom: 0.6, duration: 2.2, ease: 'power3.out' });
  // chairs in the hall are the seat buttons too
  $('.open').addEventListener('click', e => {
    if (e.target.closest('button,a,input,select,label,.booth,.owner')) return;
    const n = room.pick(e.clientX, e.clientY), b = n && $$('.seat')[n - 1];
    if (b && !b.disabled) b.click();
  });
} catch (e) { console.warn('The 3D hall is off.', e.message); }
