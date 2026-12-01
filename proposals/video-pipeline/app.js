(function () {
  var P = window.P, V = window.VP, $ = P.$, $$ = P.$$, el = P.el, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, animated = P.motion && !calm;
  var S = { res: null, tl: null, ph: 0, scale: 'new', blocks: [], gaps: [], razors: [], ccs: [] };
  var ns = 'http://www.w3.org/2000/svg';
  function pc(t) { return t / S.res.clip.dur * 100; }
  function nn(t) { return V.toNew(t, S.res.cuts); }

  /* ---------- the sample: drawing ---------- */
  function wave(res) {
    var d = res.clip.dur, steps = Math.round(d * 10), words = res.clip.words, path = '', k, w, h, j;
    for (k = 0; k < steps; k++) {
      var m = k / 10 + 0.05; w = null;
      for (j = 0; j < words.length; j++) if (m >= words[j].s && m < words[j].e) { w = words[j]; break; }
      h = w ? 6 + (w.db + 30) * 2.4 + ((k * 7) % 5) : 2 + ((k * 3) % 3);
      path += 'M' + (k + 0.5) + ' ' + (20 - h / 2) + 'v' + h;
    }
    return { path: path, w: steps };
  }
  function svgSlice(wv, s, e) {
    var g = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    g.setAttribute('viewBox', s * 10 + ' 0 ' + (e - s) * 10 + ' 40'); g.setAttribute('preserveAspectRatio', 'none'); g.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', wv.path); p.setAttribute('stroke', '#2fbf9b'); p.setAttribute('stroke-width', '0.7'); p.setAttribute('vector-effect', 'non-scaling-stroke'); p.style.strokeWidth = '2px';
    g.appendChild(p); return g;
  }
  var KIND = { silence: 'Pause', filler: 'Filler word', both: 'Pause and filler' };
  function nm(big, small, parent) { var d = el('div', 'nm', null, parent); el('b', null, big, d); el('span', null, small, d); }
  function render(res) {
    S.res = res; S.blocks = []; S.gaps = []; S.razors = []; S.ccs = [];
    var d = res.clip.dur, wv = wave(res), lv = $('#lv'), la = $('#la'), lc = $('#lc'), rz = $('#rzs'), ru = $('#ruler');
    [lv, la, lc, rz, ru].forEach(function (n) { n.textContent = ''; });
    for (var t = 0; t < d; t += (innerWidth < 560 ? 10 : 5)) { var tk = el('span', null, V.clock(t).replace('.0', ''), ru); tk.style.left = t / d * 100 + '%'; }
    res.keeps.forEach(function (k) {
      [lv, la].forEach(function (lane, li) {
        var b = el('div', 'blk', null, lane), o = k.s / d * 100, n = nn(k.s) / d * 100;
        b.style.width = (k.e - k.s) / d * 100 + '%'; b.style.left = n + '%'; if (li) b.appendChild(svgSlice(wv, k.s, k.e));
        S.blocks.push({ el: b, o: o, n: n });
      });
    });
    res.cuts.forEach(function (c) {
      [lv, la].forEach(function (lane, li) {
        var g = el('div', 'cutr', null, lane); g.style.left = c.s / d * 100 + '%'; g.style.width = '0%';
        S.gaps.push({ el: g, w: (c.e - c.s) / d * 100, o: c.s / d * 100, lane: li });
      });
      var a = el('i', 'rz1', null, rz), b = el('i', 'rz1', null, rz); a.style.left = nn(c.s) / d * 100 + '%'; b.style.left = nn(c.e) / d * 100 + '%'; b.style.opacity = 0;
      a.style.borderColor = '#ff4438'; b.style.borderColor = '#ff4438';
      S.razors.push({ a: a, b: b, os: c.s / d * 100, oe: c.e / d * 100, n: nn(c.s) / d * 100 });
    });
    res.caps.forEach(function (c, ci) {
      var b = el('div', 'cc', String(ci + 1), lc); b.style.left = c.start / d * 100 + '%'; b.style.width = (c.end - c.start) / d * 100 + '%'; b.title = c.lines.join(' / ');
      S.ccs.push({ el: b, c: c });
    });
    // numbers
    var nums = $('#nums'); nums.textContent = '';
    nm(d.toFixed(1) + ' s', 'original length', nums); nm(res.newDur.toFixed(1) + ' s', 'new length', nums);
    nm(res.saved.toFixed(1) + ' s', 'time saved, ' + res.pct + ' percent', nums);
    nm(String(res.cuts.length), res.kinds.silence + ' pauses, ' + res.kinds.filler + ' filler words, ' + res.kinds.both + ' merged', nums);
    nm(String(res.caps.length), 'captions, two lines at most', nums);
    nm(String(res.joins), 'joins, each with a ' + V.JOIN_FADE * 1000 + ' ms audio crossfade', nums);
    var cl = $('#cl'); cl.textContent = '';
    if (!res.cuts.length) el('li', null, 'No cuts at these settings.', cl);
    res.cuts.forEach(function (c, i) { var li = el('li', null, null, cl); el('b', null, String(i + 1), li); el('span', 'k-' + c.kind, KIND[c.kind] + ' ' + V.clock(c.s) + ' to ' + V.clock(c.e), li); el('em', null, (c.e - c.s).toFixed(1) + ' s', li); });
    var L = res.levels, ul = $('#lvl'); ul.textContent = '';
    [['Average speech level', L.before + ' dB to ', L.after + ' dB'], ['Loudest peak', L.peakBefore + ' dB to ', L.peakAfter + ' dB'], ['Noise floor', L.noiseBefore + ' dB to ', L.noiseAfter + ' dB']].forEach(function (r) {
      var li = el('li', null, null, ul); el('span', null, r[0], li); var s = el('span', null, r[1], li); el('b', null, r[2], s);
    });
    var li2 = el('li', null, 'Target ' + L.target + ' dB, peak ceiling ' + L.ceiling + ' dB, gain ' + (L.gain > 0 ? '+' : '') + L.gain + ' dB' + (L.limited ? ', limited by the ceiling' : '') + '. Noise removal is assumed at 12 dB. Sample numbers.', ul); li2.style.display = 'block'; li2.style.color = '#b9bbc4';
    $('#srt').textContent = res.srt.split('\n\n').slice(0, 3).join('\n\n') + '\n...';
    var fl = $('#files'); fl.textContent = '';
    res.files.forEach(function (f) { var li = el('li', f.kind, null, fl); el('i', 'ico', null, li); var dv = el('div', null, null, li); el('b', null, f.name, dv); el('span', null, f.note, dv); });
    $('#scr').max = res.newDur; $('#scr').value = 0; S.scale = 'new'; seek(0);
    $('#thv').textContent = res.opt.threshold.toFixed(1) + ' s';
  }
  /* ---------- playhead, monitor ---------- */
  function setPh(t, scaleOrig) {
    var d = S.res.clip.dur, tr = $('#tracks').getBoundingClientRect(), lr = $('#lv').getBoundingClientRect();
    S.ph = t; S.scale = scaleOrig ? 'orig' : 'new';
    $('#ph').style.transform = 'translateX(' + (lr.left - tr.left + lr.width * t / d) + 'px)';
  }
  function capAt(t) {
    var c = S.res.caps.filter(function (x) { return t >= x.start && t < x.end; })[0], box = $('#cap'); box.textContent = '';
    if (c) c.lines.forEach(function (l) { el('span', null, l, box); });
    S.ccs.forEach(function (x) { x.el.style.outline = x.c === c ? '3px solid #fff' : ''; });
  }
  function seek(t) { setPh(t, false); capAt(t); $('#tc').textContent = V.clock(t); $('#scr').value = t; $('#scv').textContent = V.clock(t); }
  /* ---------- run ---------- */
  function opts() { return { threshold: parseFloat($('#thr').value), fillers: $('#fil').checked }; }
  function status(t) { $('#status').textContent = t; }
  function doneText() { var r = S.res; return 'Done. ' + r.clip.dur.toFixed(1) + ' s became ' + r.newDur.toFixed(1) + ' s with ' + r.cuts.length + ' cuts. ' + r.caps.length + ' captions and ' + r.files.length + ' files are in the output folder.'; }
  function play() {
    if (S.tl) S.tl.kill();
    render(V.run(opts()));
    if (!animated) { status(doneText()); return; }
    var r = S.res, d = r.clip.dur, D1 = 3.4, D2 = Math.max(3.2, Math.min(5.5, r.newDur * 0.15)), X = { t: 0 }, Y = { t: 0 }, lvl = { v: r.levels.before };
    $('#go').disabled = true;
    S.blocks.forEach(function (b) { gsap.set(b.el, { left: b.o + '%' }); });
    S.gaps.forEach(function (g) { gsap.set(g.el, { width: g.w + '%', backgroundColor: g.lane ? '#12513f' : '#3a6df0', backgroundImage: 'none', opacity: 1 }); });
    S.razors.forEach(function (z) { gsap.set(z.a, { left: z.os + '%', scaleY: 0, opacity: 1 }); gsap.set(z.b, { left: z.oe + '%', scaleY: 0, opacity: 1 }); });
    S.ccs.forEach(function (c) { gsap.set(c.el, { scaleY: 0, transformOrigin: '50% 100%' }); });
    $$('#files li').forEach(function (l) { gsap.set(l, { opacity: 0 }); });
    $('#folder').classList.remove('hot');
    var tl = S.tl = gsap.timeline({ onComplete: function () { $('#go').disabled = false; status(doneText()); seek(0); } });
    tl.call(function () { status('Scanning the clip for pauses and filler words.'); }, null, 0);
    tl.to(X, { t: d, duration: D1, ease: 'none', onUpdate: function () { setPh(X.t, true); capAt(-1); $('#tc').textContent = V.clock(X.t); } }, 0.2);
    r.cuts.forEach(function (c, i) {
      var T = 0.2 + c.s / d * D1, E = 0.2 + c.e / d * D1, z = S.razors[i];
      tl.to(z.a, { scaleY: 1, duration: 0.14, ease: 'back.out(4)' }, T).to(z.b, { scaleY: 1, duration: 0.14, ease: 'back.out(4)' }, E);
      tl.to(S.gaps.filter(function (g) { return g.o === c.s / d * 100; }).map(function (g) { return g.el; }), { backgroundColor: '#ff4438', duration: 0.2 }, T);
      tl.fromTo('#tracks', { y: 0 }, { y: -3, duration: 0.05, yoyo: true, repeat: 1 }, T);
    });
    var R = 0.2 + D1 + 0.3;
    tl.call(function () { status('Closing the gaps.'); }, null, R);
    S.blocks.forEach(function (b) { tl.to(b.el, { left: b.n + '%', duration: 1.1, ease: 'power3.inOut' }, R); });
    S.gaps.forEach(function (g) { tl.to(g.el, { width: '0%', left: nnPct(g.o), duration: 1.1, ease: 'power3.inOut' }, R); });
    S.razors.forEach(function (z) { tl.to(z.a, { left: z.n + '%', duration: 1.1, ease: 'power3.inOut' }, R).to(z.b, { left: z.n + '%', opacity: 0, duration: 1.1, ease: 'power3.inOut' }, R); });
    tl.to(X, { t: 0, duration: 1.1, ease: 'power3.inOut', onUpdate: function () { setPh(X.t, true); } }, R);
    var C = R + 1.4;
    tl.call(function () { status('Playing it back with captions.'); }, null, C);
    tl.to(Y, { t: r.newDur, duration: D2, ease: 'none', onUpdate: function () { seek(Y.t); } }, C);
    r.caps.forEach(function (c, i) { tl.to(S.ccs[i].el, { scaleY: 1, duration: 0.25, ease: 'back.out(2.4)' }, C + c.start / r.newDur * D2); });
    tl.to(lvl, { v: r.levels.after, duration: D2, ease: 'none', onUpdate: function () { var b = $('#lvl li:first-child b'); if (b) b.textContent = lvl.v.toFixed(1) + ' dB'; } }, C);
    var F = C + D2 + 0.1;
    tl.call(function () { status('Writing the files to the output folder.'); }, null, F);
    $$('#files li').forEach(function (l, i) { tl.fromTo(l, { opacity: 0, y: -170, rotation: i % 2 ? 8 : -8 }, { opacity: 1, y: 0, rotation: 0, duration: 0.8, ease: 'bounce.out' }, F + i * 0.25); });
    tl.fromTo('.outf svg', { scaleY: 0.85, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.5, ease: 'elastic.out(1,.4)' }, F + 0.7);
  }
  function nnPct(o) { return nn(o / 100 * S.res.clip.dur) / S.res.clip.dur * 100 + '%'; }
  function again() { if (S.tl) { S.tl.kill(); S.tl = null; $('#go').disabled = false; } render(V.run(opts())); status('Settings changed. Press the button to run it again.'); }

  function bindPreview() {
    $('#go').addEventListener('click', play);
    $('#thr').addEventListener('input', again); $('#fil').addEventListener('change', again);
    $('#scr').addEventListener('input', function () { if (S.tl) { S.tl.progress(1); } seek(parseFloat(this.value)); });
    var t = $('#clipt'), fo = $('#folder'), dr = null, handled = false;
    function over(e) { var r = fo.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
    t.addEventListener('pointerdown', function (e) { dr = { x: e.clientX, y: e.clientY, m: false }; t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointermove', function (e) {
      if (!dr) return; var dx = e.clientX - dr.x, dy = e.clientY - dr.y;
      if (Math.hypot(dx, dy) > 6) { dr.m = true; t.classList.add('drag'); }
      if (dr.m) { t.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + Math.max(-8, Math.min(8, dx / 20)) + 'deg)'; fo.classList.toggle('hot', over(e)); }
    });
    function end(e) {
      if (!dr) return; var m = dr.m, hit = over(e); dr = null; handled = true; t.classList.remove('drag'); fo.classList.remove('hot');
      if (P.motion) gsap.to(t, { x: 0, y: 0, duration: 0.01, onComplete: function () { t.style.transform = ''; } }); else t.style.transform = '';
      if (!m || hit) play();
    }
    t.addEventListener('pointerup', end); t.addEventListener('pointercancel', function () { dr = null; t.style.transform = ''; t.classList.remove('drag'); });
    t.addEventListener('click', function () { if (handled) { handled = false; return; } play(); });
    addEventListener('resize', function () { if (S.res && !(S.tl && S.tl.isActive())) seek(S.ph); });
  }

  render(V.run({ threshold: 0.5, fillers: true }));
  bindPreview();
  if (!P.motion) return;

  /* ---------- scroll story ---------- */
  // hero
  var h1 = $('h1'); h1.innerHTML = ''; h1.style.overflow = 'clip'; h1.style.paddingBottom = '.12em';
  'Drop the footage in a folder. Get back a cut, captioned video ready to post.'.split(' ').forEach(function (w) { var s = el('span', 'hw', w, h1); h1.appendChild(document.createTextNode(' ')); });
  if (animated) {
    gsap.from('.hw', { yPercent: 110, rotation: 5, duration: 0.7, stagger: 0.04, ease: 'power3.out' });
    gsap.set('.stk', { svgOrigin: '58 148' });
    var intro = gsap.timeline({ delay: 0.5 });
    intro.from('.stk', { rotation: -36, duration: 0.55, ease: 'power4.in' }).to('.stk', { rotation: 2, duration: 0.07 }).to('.stk', { rotation: 0, duration: 0.2, ease: 'bounce.out' });
    intro.from('.body', { scale: 1.04, transformOrigin: '50% 100%', duration: 0.12, yoyo: true, repeat: 1 }, 0.5 + 0.55 - 0.5);
    intro.from('.hc', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.6, stagger: 0.07, ease: 'power3.out' }, 0.9);
    intro.from('.tg', { scale: 0, rotation: function (i) { return i % 2 ? 14 : -14; }, duration: 0.5, stagger: 0.14, ease: 'back.out(2.4)' }, 1.0);
    $$('.tg').forEach(function (t, i) { gsap.to(t, { y: i % 2 ? -8 : 8, duration: 2.2 + i * 0.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 2 }); });
    // pointer: three depths, and the razor follows the pointer along the strip
    var qs = [['.far', 7], ['.mid', 16], ['.near', 28]].map(function (k) { return [gsap.quickTo(k[0], 'x', { duration: 0.8, ease: 'power3' }), gsap.quickTo(k[0], 'y', { duration: 0.8, ease: 'power3' }), k[1]]; });
    var rzx = gsap.quickTo('.rz', 'x', { duration: 0.25, ease: 'power3' }), side = {}, svg = $('#art svg');
    gsap.set('.rz', { x: 240 });
    $('#open').addEventListener('pointermove', function (e) {
      var r = svg.getBoundingClientRect(), nx = (e.clientX / innerWidth - 0.5) * 2, ny = (e.clientY / innerHeight - 0.5) * 2;
      qs.forEach(function (q) { q[0](-nx * q[2]); q[1](-ny * q[2] * 0.6); });
      var px = Math.max(20, Math.min(460, (e.clientX - r.left) / r.width * 480)); rzx(px - 0);
      $$('.hc').forEach(function (c, i) {
        var cx = +c.getAttribute('x') + +c.getAttribute('width') / 2, s = cx > px ? 1 : -1; if (side[i] !== s) { side[i] = s; gsap.to(c, { x: s * 9, duration: 0.35, ease: 'back.out(2)' }); }
      });
    });
    gsap.to('#art', { y: -70, rotation: 2, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
    gsap.to('.stkw', { rotation: -24, svgOrigin: '58 148', ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom 20%', scrub: 0.4 } });
  }
  // studio
  P.title('.studio h2,.desk h2,.plan h2,.worth h2,.worry h2', { y: 24 });
  gsap.from('.tracks .ln', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.7, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: '#tracks', start: 'top 92%' } });
  gsap.from('.nm', { rotationX: -80, transformPerspective: 600, transformOrigin: '50% 0%', duration: 0.5, stagger: 0.07, ease: 'back.out(1.6)', scrollTrigger: { trigger: '#nums', start: 'top 95%' } });
  gsap.from('.drop', { x: -60, skewX: 6, duration: 0.5, ease: 'power3.out', scrollTrigger: { trigger: '.drop', start: 'top 95%' } });
  gsap.from('.mon', { clipPath: 'inset(0 0 100% 0)', duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '.mon', start: 'top 92%' } });
  gsap.fromTo('.cred p b', { '--w': '0%' }, { '--w': '100%', ease: 'none', scrollTrigger: { trigger: '.cred', start: 'top 85%', end: 'top 35%', scrub: 0.4 } });

  // pinned story: a razor wipes from one scene to the next
  var sc = $$('.sc'), cap = $$('#caps li'), wvg = $('#wv'), nzg = $('#nz'), i, b;
  for (i = 0; i < 84; i++) {
    var sp = (i > 4 && i < 78) && ((i * 7) % 11 > 2), h = sp ? 20 + (i * 13) % 9 * 9 : 3;
    b = document.createElementNS(ns, 'rect'); b.setAttribute('x', 44 + i * 9.6); b.setAttribute('width', 6); b.setAttribute('y', 180 - h); b.setAttribute('height', h * 2); b.setAttribute('rx', 2); b.setAttribute('fill', '#2fbf9b'); if (sp) b.setAttribute('class', 'wb'); wvg.appendChild(b);
    var nh = 5 + (i * 17) % 13; b = document.createElementNS(ns, 'rect'); b.setAttribute('x', 44 + i * 9.6); b.setAttribute('width', 6); b.setAttribute('y', 180 - nh); b.setAttribute('height', nh * 2); b.setAttribute('fill', '#ff9ab0'); b.setAttribute('opacity', '.9'); nzg.appendChild(b);
  }
  cap.forEach(function (l, k) { if (k === 0) l.classList.add('on'); });
  gsap.set(sc.slice(0, 4).map(function (s, k) { return sc[k + 1]; }).filter(Boolean), { clipPath: 'inset(0 100% 0 0)' });
  P.pin('#belt', 2.4, function (tl) {
    tl.eventCallback('onUpdate', function () { var k = Math.min(4, Math.floor(tl.time() / 1 + 0.001)); cap.forEach(function (l, j) { l.classList.toggle('on', j === k); }); });
    tl.to('.fl1', { x: 480, y: 10, duration: 0.6, ease: 'power2.inOut' }, 0.05).to('.fl2', { x: 480, y: 0, duration: 0.6, ease: 'power2.inOut' }, 0.2).to('.fl3', { x: 480, y: -20, rotation: 6, duration: 0.6, ease: 'power2.inOut' }, 0.35);
    for (var k = 1; k < 5; k++) {
      tl.set('#wipe', { opacity: 1 }, k - 0.001).fromTo('#wipe', { left: '0%' }, { left: '100%', duration: 0.3, ease: 'power2.in', immediateRender: false }, k)
        .fromTo(sc[k], { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.3, ease: 'power2.in', immediateRender: false }, k).set('#wipe', { opacity: 0 }, k + 0.3);
    }
    tl.fromTo('.raz', { x: 40 }, { x: 860, duration: 0.35, ease: 'none', immediateRender: false }, 1.3);
    tl.from('.s2 .g1', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.08 }, 1.37).from('.s2 .g2', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.08 }, 1.48).from('.s2 .g3', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.08 }, 1.58);
    tl.to('.s2 .g1,.s2 .g2,.s2 .g3', { scaleX: 0, transformOrigin: '100% 50%', duration: 0.28 }, 1.62)
      .to('.vB', { x: -70, duration: 0.28 }, 1.62).to('.vC', { x: -180, duration: 0.28 }, 1.62).to('.vD', { x: -220, duration: 0.28 }, 1.62).to('.raz', { opacity: 0, duration: 0.1 }, 1.62);
    tl.to('#nz rect', { scaleY: 0, duration: 0.25, stagger: { amount: 0.25 } }, 2.35).to('.wb', { scaleY: 1.35, duration: 0.2, stagger: { amount: 0.2 } }, 2.6);
    tl.from('.s4 .cb', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.2 }, 3.35).to('.wd', { y: 190, opacity: 0, duration: 0.25, stagger: 0.04 }, 3.5);
    tl.from('.pb', { scaleX: 0, transformOrigin: '0% 50%', duration: 0.3 }, 4.35).from('.ff1,.ff2,.ff3', { y: -260, rotation: function (n) { return n % 2 ? 10 : -10; }, duration: 0.3, stagger: 0.1, ease: 'bounce.out' }, 4.6);
  });

  // mixing desk
  var deskTl = gsap.timeline({ scrollTrigger: { trigger: '#mix', start: 'top 85%', end: 'center 55%', scrub: 0.5 } });
  $$('.ch').forEach(function (c, k) {
    var lvv = parseFloat(c.style.getPropertyValue('--lv'));
    deskTl.fromTo($('.fd b', c), { top: function () { return $('.fd', c).offsetHeight - 34; } }, { top: function () { return (1 - lvv) * ($('.fd', c).offsetHeight - 34); }, ease: 'none', duration: 1, immediateRender: true }, k * 0.08);
    $$('.vu i', c).forEach(function (u, j) { gsap.to(u, { scaleY: function () { return 0.15 + Math.random() * lvv * 0.95; }, duration: 0.18 + Math.random() * 0.3, yoyo: true, repeat: -1, repeatRefresh: true, ease: 'sine.inOut' }); });
  });

  // plan: the rail draws itself, flags pop where it reaches them
  var dr = $('#draw'), len = dr.getTotalLength(); gsap.set(dr, { strokeDasharray: len, strokeDashoffset: len });
  var pt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#rl', start: 'top 85%', end: 'bottom 45%', scrub: 0.4 } });
  pt.to(dr, { strokeDashoffset: 0, duration: 1 }, 0).from('.f1', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.12, ease: 'back.out(3)' }, 0.64).from('.f2', { scaleY: 0, transformOrigin: '50% 100%', duration: 0.12, ease: 'back.out(3)' }, 0.95);
  $$('#sheets .sheet').forEach(function (s, k) { gsap.from(s, { x: (P.small ? 40 : 150) * (k % 2 ? 1 : -1), skewX: k % 2 ? -8 : 8, ease: 'none', scrollTrigger: { trigger: s, start: 'top 98%', end: 'top 62%', scrub: 0.4 } }); });
  $$('.pay b').forEach(function (n) { var v = parseInt(n.textContent.replace(/\D/g, ''), 10), o = { v: 0 }; gsap.to(o, { v: v, duration: 0.9, ease: 'power2.out', onUpdate: function () { n.textContent = 'INR ' + P.num(o.v); }, scrollTrigger: { trigger: n, start: 'top 92%' } }); });

  // value: the red line cuts the range at 700, then the pin drops on it
  gsap.from('.fillr', { scaleX: 0, ease: 'none', scrollTrigger: { trigger: '#range', start: 'top 85%', end: 'top 45%', scrub: 0.4 } });
  gsap.from('.cutl', { scaleY: 0, duration: 0.3, ease: 'back.out(3)', scrollTrigger: { trigger: '#range', start: 'top 60%' } });
  gsap.from('#pin', { y: -90, duration: 1.1, ease: 'bounce.out', scrollTrigger: { trigger: '#range', start: 'top 70%' } });

  $$('.qa details').forEach(function (dt, k) { gsap.from(dt, { x: k % 2 ? 70 : -70, skewX: k % 2 ? -10 : 10, duration: 0.5, ease: 'power3.out', scrollTrigger: { trigger: dt, start: 'top 98%' } }); });

  // closing
  var ch = $('.closing h2'), txt = ch.textContent; ch.textContent = ''; txt.split(' ').forEach(function (w) { el('span', null, w, ch); ch.appendChild(document.createTextNode(' ')); });
  gsap.from('.closing h2 span', { y: -70, rotation: function (k) { return k % 2 ? 10 : -10; }, scale: 1.8, opacity: 0, duration: 0.4, stagger: 0.07, ease: 'power4.in', scrollTrigger: { trigger: '.closing', start: 'top 70%' } });
  gsap.fromTo('.rd', { rotation: -40 }, { rotation: 320, ease: 'none', scrollTrigger: { trigger: '.closing', start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  var rb = $('.reply'), rx = gsap.quickTo(rb, 'x', { duration: 0.4, ease: 'power3' }), ry = gsap.quickTo(rb, 'y', { duration: 0.4, ease: 'power3' });
  rb.addEventListener('pointermove', function (e) { var r = rb.getBoundingClientRect(); rx((e.clientX - r.left - r.width / 2) * 0.25); ry((e.clientY - r.top - r.height / 2) * 0.3); });
  rb.addEventListener('pointerleave', function () { rx(0); ry(0); });
})();
