// Motion, the 3D world and the HUD. Words and prices are always in the page. This file only moves, draws and lights things.
const root = document.documentElement, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const motion = root.classList.contains('motion') && window.gsap && window.ScrollTrigger && window.SplitText && window.Lenis;
const small = innerWidth < 900;
const NAMES = ['The gate', 'The room', 'The table', 'The car', 'The hall', 'The desk', 'The plan'];
const secs = $$('.scn'), railA = $$('.rail a'), veil = $('#veil'), whereA = $('#where-a'), whereB = $('#where-b'), slots = $$('.slot');
let world = null, tries = 0, u = 0, lastClock = '', clockFn = null, dirty = true, lenis = null;

// ---- where the visitor is, as one number: 0 at the gate, 7 after the plan
function readU() {
  const vh = innerHeight, mid = vh * 0.5; let v = 0;
  for (let i = 0; i < secs.length; i++) {
    const r = secs[i].getBoundingClientRect();
    if (r.top <= mid && r.bottom > mid) { v = i + (mid - r.top) / r.height; return v; }
    if (r.top > mid) { return i === 0 ? 0 : i; }
  }
  return secs.length;
}
// panels that fit the screen stay pinned beside the scene, taller ones scroll
function pins() {
  $$('.scn:not(.hero):not(.finale)').forEach(s => { const fits = innerWidth > 900 && $$('.panel', s).every(p => p.offsetHeight <= innerHeight - 140) && $$('.stick', s).length === 1; s.classList.toggle('pin', fits); });
  if (motion) ScrollTrigger.refresh();
}

// ---- 3D, with the stills behind it. Missing, failed or lost WebGL leaves the stills. A lost scene is rebuilt on a new canvas, 3 times at most.
async function build() {
  let canvas;
  try {
    const mod = await import('./world.js'); clockFn = mod.clock;
    await Promise.race([document.fonts.load('120px "Yatra One"'), new Promise(r => setTimeout(r, 2500))]);
    canvas = document.createElement('canvas'); canvas.className = 'world'; canvas.setAttribute('aria-hidden', 'true'); document.body.prepend(canvas);
    const w = mod.createWorld(canvas, { small, onLost: () => lost(canvas) });
    world = w; fit(); syncState(); root.classList.add('gl'); dirty = true;
  } catch (e) { lost(canvas); }
}
function lost(canvas) {
  root.classList.remove('gl'); world = null; if (canvas) canvas.remove();
  if (tries++ < 3) setTimeout(build, 1500 * 2 ** (tries - 1));
}
function fit() { if (!world) return; const c = $('canvas.world'); world.setSize(c.clientWidth || innerWidth, c.clientHeight || innerHeight); dirty = true; }
function syncState() { if (!window.NC || !world) return; const s = NC.sel; world.setState({ room: s.room, guests: s.guests, meal: s.meal, pickup: s.pickup, eventHours: s.eventHours, paid: NC.done() }); }
addEventListener('resize', () => { fit(); clearTimeout(pins.t); pins.t = setTimeout(pins, 200); });
if (window.NC) NC.listeners.push(what => { syncState(); dirty = true; if (what === 'paid') { world && world.kick('paid'); if (motion) gsap.from('.stub', { scale: 1.5, rotation: -6, duration: .6, ease: 'back.out(2)', clearProps: 'transform' }); } clearTimeout(pins.t); pins.t = setTimeout(pins, 300); });

// ---- per frame
let prev = performance.now(), slow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000); prev = now; if (document.hidden) return;
  if (lenis) lenis.raf(now);
  const nu = readU(); const moved = Math.abs(nu - u) > 1e-5; u = nu;
  hud();
  if (world && (moved || dirty || (!reduced))) {
    const idx = clamp(Math.floor(u), 0, 6), side = secs[idx] && secs[idx].classList.contains('right') ? -1 : secs[idx] && secs[idx].classList.contains('left') ? 1 : 0;
    const sx = small ? 0 : side * 0.2, sy = small ? (idx === 0 ? 0.1 : idx === 6 ? 0 : 0.2) : 0;
    try { world.draw(u, sx, sy, reduced ? 0 : dt); } catch (e) { console.warn(e); }
    dirty = false;
    slow = dt > 0.034 && dt < 0.4 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45) { slow = 0; world.lower(); }
  }
}
const whereEl = $('#where'), barEl = $('#bar'), covers = $$('.panel,.sheet');
function barAway() {
  const b = barEl.getBoundingClientRect(); let hit = false;
  for (const p of covers) { const r = p.getBoundingClientRect(); if (r.bottom > b.top - 6 && r.top < b.bottom + 6 && r.right > b.left && r.left < b.right) { hit = true; break; } }
  barEl.classList.toggle('away', hit && !barEl.classList.contains('open'));
  const w = whereEl.getBoundingClientRect(); let hw = false; for (const p of covers) { const r = p.getBoundingClientRect(); if (r.bottom > w.top - 8 && r.top < w.bottom + 8 && r.right > w.left && r.left < w.right) { hw = true; break; } } whereEl.style.opacity = hw ? '0' : '1';
}
function hud() {
  barAway();
  const idx = clamp(Math.floor(u), 0, 6), f = u - idx;
  railA.forEach((a, i) => a.classList.toggle('on', i === idx));
  whereA.textContent = NAMES[idx];
  let b = 'Dusk'; if (idx === 1 && world && clockFn) b = clockFn(world.timeOfRoom()); else if (idx === 2) b = NC.sel.meal === 'breakfast' ? 'Morning' : 'Evening'; else if (idx === 3) b = 'Night'; else if (idx === 4) b = NC.sel.eventHours + (NC.sel.eventHours === 1 ? ' hour booked' : ' hours booked'); else if (idx === 5) b = 'Night'; else if (idx === 6) b = 'Midnight';
  if (b !== lastClock) { whereB.textContent = b; lastClock = b; }
  let d = 9; for (const k of [2, 3, 4, 5, 6]) d = Math.min(d, Math.abs(u - k));
  veil.style.opacity = world ? String(Math.pow(1 - clamp(d / 0.08), 1.4)) : '0';
  if (idx === 0) { const k = f < .2 ? 0 : f < .5 ? 1 : 2; slots.forEach((e, i) => e.classList.toggle('at', i === k)); }
}

if (!motion) { root.classList.remove('motion'); window.siteReady = true; }
if (motion) {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  ScrollTrigger.config({ ignoreMobileResize: true });
  lenis = new Lenis({ lerp: 0.1 }); lenis.on('scroll', ScrollTrigger.update);
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const to = $(a.getAttribute('href')); if (!to) return; e.preventDefault(); lenis.scrollTo(to, { offset: 0, duration: 1.6 }); to.setAttribute('tabindex', '-1'); to.focus({ preventScroll: true }); }));
}
pins();
requestAnimationFrame(frame);
build();

if (motion) {
  // headings: time based, whole within 400 ms
  document.fonts.ready.then(() => {
    $$('h1,.panel h2,.get h2,.ms h2,.after h2,.hanger h2').forEach(h => ScrollTrigger.create({ trigger: h, start: 'top 92%', once: true, onEnter() { const s = new SplitText(h, { type: 'words', aria: 'auto' }); gsap.from(s.words, { yPercent: 70, rotation: 5, duration: .34, stagger: .03, ease: 'back.out(1.6)' }); setTimeout(() => s.revert(), 420); } }));
    ScrollTrigger.refresh();
  });
  // hero: the cta key swings, slots follow the walk
  gsap.from('.hero-copy', { x: -60, duration: .7, ease: 'power3.out', clearProps: 'transform' });
  // panel lattice slides with the scroll, step line grows
  $$('.panel').forEach(p => gsap.fromTo(p, { '--jx': '0px' }, { '--jx': '-260px', ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: .5 } }));
  $$('.panel .step').forEach(s => gsap.from(s, { x: -24, duration: .5, ease: 'power3.out', scrollTrigger: { trigger: s, start: 'top 92%' }, clearProps: 'transform' }));
  // the price trail between the milestone slips
  const trail = $('#trail'); if (trail) gsap.fromTo(trail, { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.ms', start: 'top 75%', end: 'center 45%', scrub: .4 } });
  $$('.slips li').forEach((li, i) => gsap.from(li, { y: 70 + i * 20, rotation: i % 2 ? 4 : -4, duration: .7, ease: 'back.out(1.4)', clearProps: 'transform,rotation', scrollTrigger: { trigger: li, start: 'top 94%' } }));
  // key fobs swing in on a thread and sway with scroll speed
  $$('.fob').forEach((f, i) => gsap.from(f, { rotation: i % 2 ? 24 : -24, duration: 1.2, ease: 'elastic.out(1,.35)', scrollTrigger: { trigger: f, start: 'top 94%' } }));
  ScrollTrigger.create({ trigger: '.get', start: 'top bottom', end: 'bottom top', onUpdate: s => { const v = clamp(s.getVelocity() / -300, -9, 9); $$('.fob').forEach((f, i) => gsap.to(f, { rotation: v * (i % 2 ? 1 : -1), duration: .5, overwrite: 'auto', ease: 'power2.out' })); } });
  $$('.fob').forEach(f => f.parentElement.addEventListener('pointerenter', () => gsap.fromTo(f, { rotation: 14 }, { rotation: 0, duration: 1.1, ease: 'elastic.out(1,.3)' })));
  gsap.from('.hanger', { rotation: -7, duration: 1.6, ease: 'elastic.out(1,.25)', scrollTrigger: { trigger: '.hanger', start: 'top 85%' } });
  gsap.from('.cred', { y: 50, scale: .94, duration: .7, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: '.cred', start: 'top 92%' } });
  // idle life: the cta key glints
  gsap.to('.hero .key', { boxShadow: '0 6px 0 #8a4f0b,0 12px 44px rgba(244,166,42,.7)', repeat: -1, yoyo: true, duration: 1.4, ease: 'sine.inOut' });
  // magnetic keys and buttons
  if (matchMedia('(pointer:fine)').matches) $$('.key,.go').forEach(k => {
    k.addEventListener('pointermove', e => { const r = k.getBoundingClientRect(); gsap.to(k, { x: (e.clientX - r.left - r.width / 2) * .18, y: (e.clientY - r.top - r.height / 2) * .25, duration: .3, overwrite: 'auto' }); });
    k.addEventListener('pointerleave', () => gsap.to(k, { x: 0, y: 0, duration: .6, ease: 'elastic.out(1,.4)' }));
  });
}
// the lantern that follows the pointer, and a gentle parallax in the world
if (matchMedia('(pointer:fine)').matches) {
  const halo = $('#halo'); let tx = 0, ty = 0;
  addEventListener('pointermove', e => { halo.style.opacity = '1'; halo.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; if (world) world.pointer(tx, ty); }, { passive: true });
  document.addEventListener('pointerleave', () => { halo.style.opacity = '0'; });
}
window.siteReady = true;
