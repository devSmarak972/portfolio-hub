// The phone, the price and the inbox work first. The house (copied from the landscaping sample) joins when it has loaded.
const $ = P.$, $$ = P.$$, el = P.el;
const RATE = { block: [70, 95], resin: [60, 90], slab: [85, 125] }, NAME = { block: 'block paving', resin: 'resin', slab: 'slabs' };
const area = $('#area');
let n = 1, timer, model = null;
const kind = () => $('input[name=pv]:checked').value;
const range = () => { const r = RATE[kind()], a = +area.value; return 'GBP ' + (r[0] * a).toLocaleString('en-GB') + ' to ' + (r[1] * a).toLocaleString('en-GB'); };
const laid = () => 0.485 + (area.value - 10) / 140 * 0.155; // how far the blocks have got, for this many square metres
const W = { open: { p: 0.485, zoom: P.small ? 0.8 : 0.94 }, get: { p: 0, zoom: P.small ? 0.66 : 0.6 }, ask: { p: 0.86, zoom: 1 } };
function tally(fromMarkup) {
  $('#areaT').textContent = area.value + ' square metres'; $('#range').textContent = range();
  area.setAttribute('aria-valuetext', area.value + ' square metres');
  if (P.motion && fromMarkup !== true) gsap.to(W.open, { p: laid(), duration: 0.7, ease: 'power2.out', overwrite: true }); else W.open.p = laid();
  if (model && !P.motion) model(3);
}
area.oninput = tally;
$$('input[name=pv]').forEach(i => { i.onchange = () => { tally(); paving(); }; });
let paving = () => {};
tally(true);
function toast(t) { $('#toast').textContent = t; clearTimeout(timer); timer = setTimeout(() => { $('#toast').textContent = ''; }, 5000); }
$$('.stick button').forEach(b => { b.onclick = () => toast(b.dataset.say); });
$('#lead').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.n.value.trim(), town = f.t.value.trim(), phone = f.p.value.trim(), msg = f.m.value.trim();
  const bad = [!name && 'your first name', phone.replace(/\D/g, '').length < 10 && 'a phone number with at least 10 digits', !town && 'your town'].filter(Boolean);
  ['n', 'p', 't'].forEach((k, i) => f[k].setAttribute('aria-invalid', [!name, phone.replace(/\D/g, '').length < 10, !town][i]));
  $('#ferr').textContent = bad.length ? 'Still needed: ' + bad.join(', ') + '.' : '';
  if (bad.length) return;
  $$('#inbox .new').forEach(x => x.classList.remove('new'));
  const li = el('li', 'new');
  el('b', '', name + ', ' + town, li); el('span', '', 'Phone ' + phone, li); el('span', '', area.value + ' square metres, ' + NAME[kind()] + ', ' + range(), li); if (msg) el('span', '', '"' + msg + '"', li); el('em', '', 'Received just now', li);
  $('#inbox').prepend(li); $('#count').textContent = ++n; f.reset(); toast('Sent to the sample inbox. Nothing leaves this page.');
  if (P.motion) gsap.from(li, { x: 260, rotation: 8, duration: 0.8, ease: 'power3.out' });
  if (P.small) $('.inbox').scrollIntoView({ behavior: P.motion ? 'smooth' : 'auto', block: 'center' });
});
// dragging across the drive lays or lifts paving
const open = $('.open');
open.addEventListener('pointerdown', e => {
  if (e.target.closest('button,a,input,label,.phone,.inbox')) return;
  const x0 = e.clientX, a0 = +area.value;
  const move = m => { area.value = a0 + (m.clientX - x0) * 0.3; tally(); };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});

if (P.motion) {
  // the whole job, dug out to planted, as the list is read
  P.pin('.get', 3, tl => { tl.to(W.get, { p: 0.84, duration: 10 }, 0); });
  // seven courses of blocks slide in under the two pallets
  P.pin('.rows', 0.8, tl => { $$('.course').slice(2).forEach((c, i) => tl.fromTo(c.children, { xPercent: (i % 2 ? -1 : 1) * 1400 }, { xPercent: 0, duration: 1.4, stagger: { each: 0.03, from: i % 2 ? 'end' : 'start' } }, i * 0.35)); });
  P.title('.get h2,.rows h2,.worry h2,.ask h2', { y: 34, rotation: -2 });
  // each answer is a course laid against its question
  // answers are laid in course after course, all on one grid
  gsap.from('.rowx', { clipPath: 'inset(0 0 0 100%)', duration: 0.35, stagger: 0.08, ease: 'power2.out', scrollTrigger: { trigger: '.worry', start: 'top 70%' } });
  gsap.to(W.ask, { p: 1, ease: 'none', scrollTrigger: { trigger: '.ask', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
} else { W.get.p = 0.84; W.ask.p = 0.84; }

try {
  const [THREE, { createScene }] = await Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js'), import('./scene.js')]);
  const canvas = el('canvas', 'world'); canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
  const m = createScene(THREE, canvas);
  let ratio = Math.min(P.small ? 1.3 : 1.6, devicePixelRatio || 1);
  const size = () => m.resize(canvas.clientWidth, canvas.clientHeight, ratio);
  size(); addEventListener('resize', size);
  paving = () => { m.paving(kind()); if (!P.motion) draw(3); };
  let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; P.live(false); });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; size(); paving(); P.live(true); });
  function draw(t) {
    if (lost) return;
    const o = P.hole(), b = P.blend(W, o.k);
    m.st.p = b.p; m.st.shiftX = o.x / 2; m.st.shiftY = o.y / 2;
    m.st.zoom = Math.max(0.55, Math.min(1.15, o.fw * (innerWidth / innerHeight) / 1.02)) * b.zoom;
    if (P.small) m.st.zoom = 1.05 * b.zoom;
    m.frame(t);
  }
  if (P.motion) {
    m.st.intro = 0; gsap.to(m.st, { intro: 1, duration: 2.4, ease: 'power3.out' });
    m.house.children.forEach((c, i) => { const y = c.position.y; gsap.from(c.position, { y: y + 5 + (i % 5) * 0.8, duration: 0.8, delay: 0.1 + i * 0.012, ease: 'bounce.out' }); });
  }
  model = draw; paving();
  P.run(draw, () => { if (ratio > 0.6) { ratio *= 0.78; size(); } });
  P.live(true);
} catch (e) { console.warn('The 3D house is off, the drawing stays.', e.message); }
