// Price, summary and order line work first. The watch joins when it has loaded.
const $ = P.$, $$ = P.$$, f = $('#cfg'), BASE = 48000;
let shown = BASE, w3 = null, cart = 0;
function flip(back) { $('#vf').setAttribute('aria-pressed', !back); $('#vb').setAttribute('aria-pressed', back); if (w3) w3.face(back); }
$('#vf').onclick = () => flip(false); $('#vb').onclick = () => flip(true);
function update() {
  const s = $('input[name=strap]:checked'), z = $('input[name=size]:checked'), e = $('#eng').value.trim();
  const p = BASE + +s.dataset.add + +z.dataset.add + (e ? 1500 : 0), o = { v: shown };
  if (w3) { w3.strap(s.value); w3.size(z.value); w3.engrave(e); }
  $('#sum').textContent = s.dataset.l + ', ' + z.dataset.l + (e ? ', engraved' : '');
  if (P.motion) gsap.to(o, { v: p, duration: 0.6, onUpdate() { shown = o.v; $('#price').textContent = 'INR ' + P.num(o.v); } });
  else $('#price').textContent = 'INR ' + P.num(p);
  shown = p;
  // the order summary keeps pace with every choice
  const L = $('#lines'); L.textContent = '';
  [['Base watch', BASE], [s.dataset.l, +s.dataset.add], [z.dataset.l, +z.dataset.add], [e ? 'Engraving: ' + e : 'No engraving', e ? 1500 : 0]].forEach(([n, a]) => { const li = P.el('li', '', null, L); P.el('span', '', n, li); P.el('b', '', a ? 'INR ' + P.num(a) : 'in base price', li); });
  $('#ototal').textContent = 'INR ' + P.num(p);
}
f.addEventListener('input', e => { if (e.target.name === 'strap' || e.target.name === 'size') flip(false); if (e.target.id === 'eng') flip(true); update(); });
f.addEventListener('submit', e => {
  e.preventDefault(); const t = $('#eng').value.trim();
  cart++; $('#cart').textContent = cart; $('#order').textContent = 'Added to the sample cart: ' + $('#sum').textContent + (t ? ', words: ' + t : '') + '. Nothing is bought here.';
});
update();

const W = {
  open: { rx: -0.3, ry: -0.42, rz: 0.06, ex: 0, zoom: 1, wide: 6.6, tall: 6.4 },
  get: { rx: 0.5, ry: 0.15, rz: 0.15, ex: 0, zoom: 1, wide: 6.2, tall: 6.6 },
  ask: { rx: -0.2, ry: 3.05, rz: 0.12, ex: 0, zoom: 1, wide: 7, tall: 9.6 }
};
if (P.motion) {
  gsap.from(W.open, { ry: -3.4, zoom: 0.6, duration: 2.4, ease: 'power3.out' });
  gsap.to(W.open, { rx: 0.1, rz: -0.3, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
  // turned over, the watch lifts apart from the case back down, then closes
  // tilted towards you, the watch lifts apart crystal first, dial and hands on top of the movement, then closes and turns over
  P.pin('.get', 2.6, tl => { tl.to(W.get, { rx: -1.05, rz: 0.1, ry: 0.2, duration: 2.4 }, 0).to(W.get, { ex: 1, tall: 12.5, wide: 8.6, duration: 3.6 }, 0.8).to(W.get, { ry: -0.25, duration: 4 }, 3).to(W.get, { ex: 0, rx: -0.15, ry: 3.05, tall: 6.8, wide: 6.6, duration: 2.6 }, 7.4); });
  // going train: three wheels in mesh, one per milestone
  P.title('.get h2,.train h2,.worry h2,.ask h2', { scale: 0.93, transformOrigin: '0 50%' });
  gsap.from(W.ask, { ry: -1.2, rz: -0.6, zoom: 0.7, ease: 'none', scrollTrigger: { trigger: '.ask', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
} else Object.assign(W.get, { ex: 0.9, rx: -1.05, ry: 0.2, rz: 0.1, tall: 12.5, wide: 8.6 });

try {
  const { watch } = await import('./watch.js');
  w3 = await watch(k => P.blend(W, k)); update();
  const open = $('.open');
  open.addEventListener('pointerdown', e => {
    if (e.target.closest('button,a,input,label,form')) return;
    let x = e.clientX, y = e.clientY;
    const move = m => { w3.turn(m.clientX - x, e.pointerType === 'mouse' ? m.clientY - y : 0); x = m.clientX; y = m.clientY; };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
} catch (e) { console.warn('The 3D watch is off, the drawing stays.', e.message); }
