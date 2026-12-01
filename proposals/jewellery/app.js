// Pieces, tags and the store finder work first. The refracting stones join when they have loaded.
const $ = P.$, $$ = P.$$, el = P.el;
let now = 'necklace', show3 = () => {};
const NAMES = { necklace: 'the ruby and emerald necklace', earrings: 'the crescent earrings', ring: 'the ruby ring' };
$$('.picks button').forEach(b => {
  b.onclick = () => {
    now = b.dataset.p; $$('.picks button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('#msg').textContent = 'The button opens a chat with the piece already named.'; show3(now);
  };
});
$('#wa').onclick = () => { $('#msg').textContent = 'The chat would open with: "Hello, I would like to know about ' + NAMES[now] + '." No chat opens in this preview.'; };

$$('.post').forEach(b => {
  b.onclick = () => {
    const on = b.getAttribute('aria-pressed') !== 'true', li = $('#gal li[data-k=' + b.dataset.k + ']');
    b.setAttribute('aria-pressed', on); $('i', b).textContent = on ? '#yourtag' : 'no tag'; li.hidden = !on;
    if (on && P.motion) gsap.from($('img', li), { x: -160, rotation: -140, duration: 0.8, ease: 'power3.out' });
  };
});

// Sample places: name, latitude, longitude, first three digits of the pin
const PLACES = { mumbai: [19.07, 72.88, '400'], pune: [18.52, 73.86, '411'], surat: [21.17, 72.83, '395'], nagpur: [21.15, 79.09, '440'], nashik: [20.0, 73.79, '422'], ahmedabad: [23.02, 72.57, '380'], delhi: [28.61, 77.21, '110'], bengaluru: [12.97, 77.59, '560'], bangalore: [12.97, 77.59, '560'], hyderabad: [17.39, 78.49, '500'] };
const STORES = [['Sample store, Bandra, Mumbai', 19.06, 72.83], ['Sample store, Kalbadevi, Mumbai', 18.95, 72.83], ['Sample store, Pune', 18.52, 73.85], ['Sample store, Surat', 21.19, 72.82], ['Sample store, Nagpur', 21.14, 79.08]];
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
$$('#stores button').forEach(b => { b.onclick = () => { $('#fmsg').textContent = 'On the real site this opens directions to ' + b.getAttribute('aria-label').slice(14) + '.'; }; });
$('#find').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('#q').value.trim().toLowerCase(), ol = $('#stores'), key = Object.keys(PLACES).find(k => /^\d{6}$/.test(q) ? PLACES[k][2] === q.slice(0, 3) : k === q);
  ol.textContent = '';
  if (!key) { $('#fmsg').textContent = 'That place is not in the sample list. Try Mumbai, Pune, Surat, Nagpur or Nashik.'; return; }
  const p = PLACES[key]; $('#fmsg').textContent = 'Nearest first, straight line distance from ' + key.charAt(0).toUpperCase() + key.slice(1) + ' centre.';
  STORES.map(s => ({ n: s[0], d: km(p[0], p[1], s[1], s[2]) })).sort((a, b) => a.d - b.d).slice(0, 3).forEach(s => {
    const li = el('li', '', null, ol), m = el('div', '', null, li); el('b', '', s.n, m); el('span', '', 'About ' + Math.max(1, Math.round(s.d)) + ' km', m);
    const b = el('button', '', 'Directions', li); b.type = 'button'; b.setAttribute('aria-label', 'Directions to ' + s.n);
    b.onclick = () => { $('#fmsg').textContent = 'On the real site this opens directions to ' + s.n + '.'; };
  });
});

const W = { open: { rx: 0, ry: 0, y: 0, zoom: 1, light: 0 }, get: { rx: 0.1, ry: -0.7, y: 0, zoom: P.small ? 0.72 : 0.95, light: -1 }, ask: { rx: 0.2, ry: 0.4, y: 0, zoom: 1, light: 0 } };
if (P.motion) {
  gsap.from(W.open, { ry: -2.2, zoom: 0.6, duration: 2, ease: 'power3.out' });
  gsap.to(W.open, { rx: -0.5, light: 3, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
  // the ring turns in its case and the view goes down into the stone
  P.pin('.get', 2, tl => { tl.to(W.get, { ry: 0.35, rx: 0.5, zoom: 1.12, y: -0.3, light: 2, duration: 5 }, 0).to(W.get, { ry: 1, rx: 0.1, zoom: 1, y: 0, light: 5, duration: 5 }, 5); });
  // nine stones run out along the chain, then light crosses the tray
  P.pin('.tray', 1.3, tl => { tl.fromTo('.strand img', { rotation: -120 }, { rotation: 0, duration: 7 }, 0).fromTo('.sheen', { xPercent: -120 }, { xPercent: 260, duration: 8 }, 0); });
  P.title('.feed h2,.get h2,.tray h2,.worry h2,.ask h2', { fontVariationSettings: '"wdth" 75', y: 20 });
  // tags swing on their strings as they pass, then hang still
  gsap.fromTo('.tags li', { rotation: i => (i % 2 ? 5 : -5), transformOrigin: '50% 0%' }, { rotation: 0, ease: 'none', scrollTrigger: { trigger: '.tags', start: 'top 100%', end: 'top 58%', scrub: 0.4 } });
  gsap.from(W.ask, { ry: -1.6, zoom: 0.7, light: -3, ease: 'none', scrollTrigger: { trigger: '.ask', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
} else Object.assign(W.get, { ry: 0.3, rx: 0.3 });

try {
  const { jewels } = await import('./gems.js');
  const j = await jewels(k => P.blend(W, k));
  show3 = n => j.show(n); j.show(now);
} catch (e) { console.warn('The 3D stones are off, the drawing stays.', e.message); }
