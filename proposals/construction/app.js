// The quote form, the photo shrinking and the lead list work first. The house joins when it has loaded.
const $ = P.$, $$ = P.$$, el = P.el, form = $('#quote');
let shots = 0;
const leads = [
  { n: 'Sample lead A', j: 'Addition', w: 'Second storey over a garage', s: 'Quoted' },
  { n: 'Sample lead B', j: 'Repair', w: 'Rotten deck stairs', s: 'Called' }
];
const size = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
function draw() {
  const ul = $('#leads'), want = $('#sort').value; ul.textContent = '';
  leads.filter(l => want === 'all' || l.s === want).forEach(l => {
    const li = el('li', l.fresh ? 'fresh' : '', null, ul);
    el('b', '', l.n, li); el('span', '', l.j, li); el('span', '', l.w + (l.p ? ' (' + l.p + (l.p === 1 ? ' photo)' : ' photos)') : ''), li);
    const s = el('select', '', null, li); s.setAttribute('aria-label', 'Status of ' + l.n);
    ['New', 'Called', 'Quoted'].forEach(o => { const x = el('option', '', o, s); x.selected = o === l.s; });
    s.onchange = () => { l.s = s.value; draw(); };
  });
  if (!ul.children.length) el('li', '', 'No leads with this status.', ul);
}
$('#sort').onchange = draw; draw();

// Redraw the photo at 1600 px on the long side, on this device only.
async function shrink(file) {
  const li = el('li', '', null, $('#shots')), img = el('img', '', null, li), box = el('div', '', 'Shrinking ' + file.name, li);
  img.alt = '';
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    let out = await new Promise(r => { c.toBlob(r, 'image/jpeg', 0.78); });
    if (!out) throw new Error('no blob');
    const kept = out.size >= file.size; if (kept) out = file;
    img.src = URL.createObjectURL(out); img.onload = () => { URL.revokeObjectURL(img.src); };
    box.textContent = kept ? 'Already small: ' + size(file.size) : 'Before ' + size(file.size) + ', after ' + size(out.size);
    const m = el('div', 'm', null, box), i = el('i', '', null, m); i.style.width = Math.max(2, out.size / file.size * 100) + '%';
    if (P.motion) gsap.from(i, { width: '100%', duration: 1.1, ease: 'power3.inOut' });
    shots++;
  } catch (e) { img.remove(); box.textContent = file.name + ' could not be read as a photo. Try a JPG or PNG.'; }
}
$('#photo').onchange = async function () {
  const files = Array.from(this.files).slice(0, 6); $('#shots').textContent = ''; shots = 0;
  for (const f of files) await shrink(f);
};
form.addEventListener('submit', e => {
  e.preventDefault();
  if (form.web.value) return;
  const v = form.elements, c = v.contact.value.trim();
  const ok = { name: !!v.name.value.trim(), contact: /^\S+@\S+\.\S+$/.test(c) || c.replace(/\D/g, '').length >= 7, job: !!v.job.value, what: !!v.what.value.trim() };
  const words = { name: 'your name', contact: 'a phone number or email', job: 'the job type', what: 'what needs doing' }, bad = Object.keys(ok).filter(k => !ok[k]);
  Object.keys(ok).forEach(k => v[k].setAttribute('aria-invalid', !ok[k]));
  if (bad.length) { $('#err').className = 'err'; $('#err').textContent = 'Still needed: ' + bad.map(k => words[k]).join(', ') + '.'; v[bad[0]].focus(); return; }
  leads.unshift({ n: v.name.value.trim(), j: v.job.value, w: v.what.value.trim(), s: 'New', p: shots, fresh: true });
  $('#sort').value = 'all'; draw(); $('#err').className = 'err ok'; $('#err').textContent = 'Test quote is in the list below. Nothing left your device.';
  form.reset(); $('#shots').textContent = ''; shots = 0;
  if (P.motion) gsap.from('#leads li.fresh', { y: -60, duration: 0.8, ease: 'bounce.out' });
});

const W = { open: { p: 0.3, az: 0.62, el: 0.2, zoom: 1, ty: 1.9 }, get: { p: 0.3, az: 0.5, el: 0.24, zoom: 1, ty: 2.1 }, ask: { p: 1, az: 0.35, el: 0.1, zoom: 1, ty: 2.4 } };
if (P.motion) {
  gsap.from(W.open, { p: 0, duration: 3, ease: 'power1.inOut' });
  gsap.to(W.open, { az: 0.2, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
  // the house goes up stick by stick as the list is read
  P.follow('.get', tl => { tl.to(W.get, { p: 1, duration: 10 }, 0).to(W.get, { az: -0.55, duration: 10 }, 0).to(W.get, { el: 0.42, duration: 6 }, 0).to(W.get, { el: 0.2, duration: 4 }, 6); });
  // one length of lumber on a table saw: two blades rise behind the board at the day marks, the cuts open
  P.pin('.saw', 1.2, tl => {
    tl.fromTo('.disc', { yPercent: 46 }, { yPercent: 0, duration: 1.6, stagger: 0.9 }, 0).fromTo('.disc svg', { rotation: 0 }, { rotation: 1800, duration: 4 }, 0);
    if (!P.small) tl.fromTo('.lumber', { columnGap: 0 }, { columnGap: 16, duration: 1.4 }, 1.4);
  });
  P.title('.leadhead h2,.ba h2,.get h2,.saw h2,.worry h2,.ask h2,.spray', { y: 16, skewX: 6 });
  // planks are nailed down one by one as they pass
  $$('.plank').forEach(p => gsap.fromTo(p, { '--n': 0 }, { '--n': 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 92%', end: 'top 60%', scrub: 0.3 } }));
  gsap.from(W.ask, { az: -0.9, el: 0.4, ease: 'none', scrollTrigger: { trigger: '.ask', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
} else W.get.p = 1;

try {
  const { house } = await import('./frame.js');
  await house(k => P.blend(W, k));
} catch (e) { console.warn('The 3D house is off, the drawing stays.', e.message); }
