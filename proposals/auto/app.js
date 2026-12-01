// The preview works first. The car (copied from the detailing sample, not linked to it) joins when it has loaded.
const $ = P.$, $$ = P.$$, log = $('#log'), chips = $('#chips'), panels = $$('#panels button');
const CARS = { Hatchback: 0.9, Sedan: 1, Coupe: 1.15 };
let st, run = 0, showPanels = () => {};
const on = p => p.getAttribute('aria-pressed') === 'true';
const rate = p => Math.round(p.dataset.price * (CARS[st.car] || 1) / 100) * 100;
const total = () => panels.reduce((t, p) => t + (on(p) ? rate(p) : 0), 0);

function say(cls, text) { P.el('p', cls, text, log); log.scrollTop = log.scrollHeight; if (P.motion) gsap.from(log.lastChild, { y: 14, scale: 0.94, duration: 0.3, ease: 'back.out(2)' }); }
function ask(list) {
  chips.textContent = '';
  list.forEach(([label, fn]) => {
    const b = P.el('button', '', label, chips); b.type = 'button';
    b.onclick = () => { say('u', label); chips.textContent = ''; const r = run; setTimeout(() => { if (r === run) fn(); }, P.motion ? 450 : 0); };
  });
  log.scrollTop = log.scrollHeight; // the chips just changed the height of the log
}
function services() {
  say('b', st.car + ', noted. What would you like done?');
  ask([['PPF', ppf], ['Ceramic', () => fixed('Ceramic coating', 24000)], ['Modifications', () => fixed('Alloy wheel upgrade, fitted', 15000)], ['Detailing and paint', () => fixed('A full detail', 8500)], ['4x4 accessories', () => fixed('Roof rack, fitted', 6000)]]);
}
function ppf() { say('b', 'Tap the panels on the car, then send them to me.'); sendChip(); }
function sendChip() {
  ask([['Send these panels', () => {
    const t = total();
    if (!t) { say('b', 'Pick at least one panel on the car first.'); return sendChip(); }
    priced('PPF on ' + panels.filter(on).map(p => p.textContent.toLowerCase()).join(', '), t);
  }], ['I need help choosing', person]]);
}
const fixed = (n, base) => priced(n, Math.round(base * CARS[st.car] / 100) * 100);
function priced(n, p, more) {
  say('b', n + ' on a ' + st.car.toLowerCase() + ': INR ' + P.num(p) + ' on the sample price list. Want a slot?');
  ask([['Saturday 10 am', book], ['Monday 3 pm', book], ...(more || [['Can you match another shop?', person]])]);
}
function book() {
  say('b', 'Held for you. Please add photos of the car and the team will confirm.');
  say('s', 'Preview: the studio gets car, service, price and slot in one message.');
  ask([['Start again', start], ['Talk to a person', person]]);
}
function person() {
  say('b', 'I do not have that on the price list, so I am passing you to a person.');
  $('#who').textContent = 'A person has this chat';
  say('s', 'Preview: the owner sees the whole chat and replies from here.');
  ask([['Start again', start]]);
}
function tally() {
  const list = panels.filter(on);
  $('#picked').textContent = list.length ? list.map(p => p.textContent).join(', ') : 'Tap the panels you want covered.';
  $('#total').textContent = list.length ? 'INR ' + P.num(total()) : 'Pick a panel';
  showPanels();
}
function flip(p) { p.setAttribute('aria-pressed', !on(p)); tally(); }
function another() { say('b', 'Which car is it?'); ask(Object.keys(CARS).map(c => [c, () => { st.car = c; tally(); services(); }])); }
// opens with a question already answered, so the first screen shows a real sample price
function start() {
  run++; st = { car: 'Coupe' }; log.textContent = ''; $('#who').textContent = 'Assistant answering';
  panels.forEach(p => p.setAttribute('aria-pressed', p.dataset.id === 'bonnet')); tally();
  say('u', 'Hi, what does PPF cost? It is 9 pm, sorry.');
  say('b', 'No problem. Which car is it?');
  say('u', 'A coupe');
  say('b', 'Noted. Which panels?');
  say('u', 'Only the bonnet for now');
  priced('PPF on bonnet', total(), [['Other panels', () => { say('b', 'Tap the panels on the car, then send them to me.'); sendChip(); }], ['Another car', another]]);
}
panels.forEach(p => { p.onclick = () => flip(p); });
$('#restart').onclick = start; start();
// a quote button in the services section starts the chat with that service chosen
const OPEN = {
  ppf: ['PPF and ceramic coating', () => { say('b', 'PPF or ceramic?'); ask([['PPF', ppf], ['Ceramic', () => fixed('Ceramic coating', 24000)]]); }],
  mods: ['Vehicle modifications and accessories', () => fixed('Alloy wheel upgrade, fitted', 15000)],
  detail: ['Car detailing and paint services', () => fixed('A full detail', 8500)],
  x4: ['4x4 accessories', () => fixed('Roof rack, fitted', 6000)]
};
$$('.quote-btn').forEach(b => { b.onclick = () => {
  const [name, go] = OPEN[b.dataset.svc];
  run++; st = { car: 'Coupe' }; log.textContent = ''; $('#who').textContent = 'Assistant answering';
  panels.forEach(p => p.setAttribute('aria-pressed', 'false')); tally();
  say('u', 'Hi, a quote for ' + name.toLowerCase() + ' please. It is a coupe.');
  go();
  $('.phone').scrollIntoView({ behavior: P.motion ? 'smooth' : 'auto', block: 'center' });
}; });

/* ---------- what each window of the page does to the car ---------- */
const W = {
  open: { az: 0.5, el: 0.13, dim: 0.15, lamp: 0, lx: 0, zoom: 1, film: 2.6, wall: 0.4 },
  ba: { az: 0.2, el: 0.08, dim: 0.2, lamp: 0, lx: -1.5, zoom: 1, film: 2.6, wall: 0.26 },
  get: { az: 0.75, el: 0.2, dim: 0.7, lamp: 0, lx: 0, zoom: 1.2, film: 2.45, wall: 0.5 },
  ask: { az: -0.85, el: 0.1, dim: 0.12, lamp: 0, lx: -0.6, zoom: 1, film: 2.6, wall: 0.28 }
};
if (P.motion) {
  gsap.from(W.open, { dim: 0, az: 1.5, duration: 2.2, ease: 'power3.out' });
  gsap.to(W.open, { az: -0.35, zoom: 1.25, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.5 } });
  // 9 pm: the car turns in the dark bay, then the tubes come on
  P.pin('.ba', 1.4, tl => { tl.to(W.ba, { az: 0.62, duration: 10 }, 0).to(W.ba, { dim: 0.95, wall: 0.72, duration: 1.6, ease: 'steps(5)' }, 4.5); });
  // the film goes over the bonnet as the list is read
  P.follow('.get', tl => { tl.to(W.get, { film: 0.86, duration: 8.5 }, 0).to(W.get, { az: 1.25, el: 0.42, zoom: 1.75, duration: 5 }, 0).to(W.get, { az: 0.25, el: 0.16, zoom: 1.15, duration: 4 }, 6); });
  // triplicate job card: the carbon copies slide out, the tape rolls along its ten days
  P.pin('.card', 1.1, tl => { tl.fromTo('.tape i', { scaleX: 0 }, { scaleX: 1, duration: 3 }, 0); });
  P.title('.ba h2,.get h2,.card h2,.worry h2,.ask h2', { skewX: -10, y: 12 });
  gsap.from('.hand tr', { '--t': 0, stagger: 0.3, ease: 'none', scrollTrigger: { trigger: '.hand', start: 'top 90%', end: 'bottom 70%', scrub: 0.4 } });
  gsap.to(W.ask, { az: -2.6, lx: 1.2, dim: 0.3, ease: 'none', scrollTrigger: { trigger: '.ask', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });
} else Object.assign(W.ba, { dim: 0.5, lx: 0.2 }) && Object.assign(W.get, { film: 1.3, az: 1.1, el: 0.36, zoom: 1.4 });

/* ---------- the car ---------- */
try {
  const { createCar, PANEL_IDS } = await import('./car-gl.js');
  const car = createCar();
  if (car) {
    const IDS = { bonnet: ['hood'], wing: ['fenderL', 'fenderR'], bumper: ['frontBumper'], fdoor: ['doorL', 'doorR'], boot: ['trunk'], quarter: ['quarterL', 'quarterR'], roof: ['roof'] };
    const S = car.newState(), small = P.small;
    Object.assign(S, { paint: [0.2, 0.008, 0.014], defect: 0.25, time: 3 });
    // the module swaps in a fresh canvas by itself after a lost context, so follow whichever one it holds
    let shown = null;
    function mount() { shown = car.canvas; shown.className = 'world'; document.body.prepend(shown); }
    car.use(S); if (small) car.quality = 0.75;
    // told on every loss and recovery: the stills stand in until a fresh renderer is up
    car.onchange = ok => { P.live(ok); if (ok) draw(3); };
    const sel = new Float32Array(20); // what is picked. Only the opening shows it, later scenes show the car as it is
    showPanels = () => {
      panels.forEach(p => IDS[p.dataset.id].forEach(n => {
        const id = PANEL_IDS[n]; S.markCol.set([0.95, 0.62, 0.05], id * 3);
        if (P.motion) { const o = { v: sel[id] }; gsap.to(o, { v: on(p) ? 1 : 0, duration: 0.5, onUpdate() { sel[id] = o.v; } }); } else sel[id] = on(p) ? 1 : 0;
      }));
      if (!P.motion) draw(3);
    };
    let drag = 0, px = 0, ptr = 0, lx = 0;
    const open = $('.open'), own = e => !e.target.closest('button,a,input,.phone,.bay');
    open.addEventListener('pointerdown', e => { if (!own(e)) return; px = e.clientX; const x0 = e.clientX, y0 = e.clientY, a0 = drag;
      const move = m => { drag = a0 - (m.clientX - x0) * 0.006; if (!P.motion) draw(3); };
      const up = u => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (Math.hypot(u.clientX - x0, u.clientY - y0) < 7 && u.type === 'pointerup') { const n = car.pick(u.clientX, u.clientY), p = panels.find(b => IDS[b.dataset.id].includes(n)); if (p) flip(p); } };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
    open.addEventListener('pointermove', e => {
      ptr = e.clientX / innerWidth * 2 - 1;
      if (e.pointerType !== 'mouse' || e.buttons || !own(e)) { S.hover = 0; return; }
      const n = car.pick(e.clientX, e.clientY), hit = Object.values(IDS).some(v => v.includes(n));
      S.hover = hit ? PANEL_IDS[n] : 0; open.style.cursor = hit ? 'pointer' : 'grab';
    });
    const wide = () => Math.min(2.1, Math.max(1, 1.35 / (innerWidth / innerHeight)));
    function frame(t) {
      const o = P.hole(), b = P.blend(W, o.k), a = innerWidth / innerHeight, show = Math.max(0, (o.k.open || 0) * 2 - 1), vh = 2 * Math.tan(15 * Math.PI / 180) * wide();
      Object.assign(S, { az: b.az + drag * (o.k.open || 0), el: b.el, dim: b.dim, lampOn: b.lamp, sx: o.x, sy: o.y, time: t, wall: [b.wall, b.wall * 1.03, b.wall * 1.04] });
      S.dist = Math.max(5.3 / (Math.max(0.3, o.fw) * a * vh), 2.1 / (Math.max(0.2, o.fh) * vh), 4.2) / b.zoom;
      for (let i = 0; i < 20; i++) S.mark[i] = sel[i] * show;
      lx += ((b.lx + (o.k.open || 0) * (P.motion ? ptr * 1.3 + Math.sin(t * 0.7) * 0.3 : 0)) - lx) * (P.motion ? 0.12 : 1);
      S.lampX = lx; S.lampY = 0.95; S.lampZ = 1.5; S.lampTilt = 0.26; S.showLamp = 0;
      S.filmOn = (o.k.get || 0) > 0.3 && b.film < 2.44 ? 1 : 0; S.filmLay = b.film; S.filmSq = Math.min(2.3, b.film + 0.16); S.filmLift = Math.max(0, Math.min(1, (b.film - 2.2) / 0.22));
    }
    function draw(t) { if (!car.alive) { P.live(false); return; } if (car.canvas !== shown) mount(); P.live(true); frame(t); car.render(); }
    showPanels();
    P.run(draw, () => { if (car.quality > 0.4) car.quality *= 0.78; });
  }
} catch (e) { console.warn('The 3D car is off, the drawing stays.', e.message); }
