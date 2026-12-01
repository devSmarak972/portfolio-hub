// The sample works first. The scroll scenes are extra, and every word they show is already in the page.
(function () {
  var $ = P.$, $$ = P.$$, el = P.el, D = new Date(), pad = function (n) { return ('0' + n).slice(-2); };
  var TODAY = D.getFullYear() + '-' + pad(D.getMonth() + 1) + '-' + pad(D.getDate());
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, PAGE = { fb: 'Facebook', ig: 'Instagram' };
  var profile = null, store = null, cur = 0, reading = false, lastId = null, peekId = null;

  // ---- 1. past posts
  var wall = $('#wall'), tiles = SA.POSTS.map(function (p) {
    var b = el('button', 'tile ' + p.page, null, wall); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', PAGE[p.page] + ', ' + SA.dayLabel(p.date));
    el('div', 'pic', null, b); el('b', '', PAGE[p.page], b); el('span', '', SA.dayLabel(p.date), b);
    b.addEventListener('click', function () {
      tiles.forEach(function (t) { t.setAttribute('aria-pressed', t === b ? 'true' : 'false'); });
      $('#peek').textContent = PAGE[p.page] + ', ' + SA.dayLabel(p.date) + ' at ' + SA.clock(p.time) + ': ' + p.text + ' (' + p.likes + ' likes, ' + p.comments + ' comments, sample)';
    });
    return b;
  });
  function readAll(done) {
    if (reading) return; reading = true; var btn = $('#read'); btn.disabled = true;
    tiles.forEach(function (t) { t.classList.remove('read'); });
    var n = tiles.length, step = function (i) {
      if (i < n) { tiles[i].classList.add('read'); $('#ctr').textContent = 'Reading post ' + (i + 1) + ' of ' + n; setTimeout(function () { step(i + 1); }, calm ? 0 : 110); return; }
      profile = SA.learn(SA.POSTS); $('#ctr').textContent = 'Read all ' + n + ' posts. See what it learned below.'; showLearned();
      reading = false; btn.disabled = false; btn.textContent = 'Read them again'; $('#draft0').textContent = 'Press the button to write ten drafts.'; fix(); if (done) done();
    };
    step(0);
  }

  // ---- 2. what it learned
  function showLearned() {
    var L = profile, box = $('#learned'); box.hidden = false; $('#learn0').hidden = true;
    var tone = $('#tone'); tone.textContent = ''; L.tone.labels.forEach(function (t) { var li = el('li', '', null, tone); el('b', '', t.label, li); el('span', '', t.why, li); });
    var w = $('#topwords'); w.textContent = ''; L.tone.words.forEach(function (x) { el('span', '', x[0] + ' ' + x[1], w); });
    var tp = $('#topics'); tp.textContent = ''; L.topics.forEach(function (t) { var li = el('li', '', t.label + ': ' + t.n + ' of ' + L.count + ' posts, score ' + t.avgEng, tp), tr = el('span', 'tr', null, li); var i = el('i', '', null, tr); i.style.width = t.share + '%'; });
    var tm = $('#times'); tm.textContent = '';
    ['fb', 'ig'].forEach(function (p) { var d = el('div', 'tm', null, tm); el('b', '', PAGE[p], d); L.pages[p].best.forEach(function (b) { el('div', '', SA.DAYS_LONG[b.dow] + ' at ' + SA.clock(b.time) + ', score ' + b.score + ' from ' + b.n + ' posts', d); }); });
    var tg = $('#tags'); tg.textContent = ''; var ig = L.pages.ig.tags, fb = L.pages.fb.tags;
    var g = el('div', 'tg', null, tg); el('p', 'small', 'Instagram: about ' + ig.perPost + ' hashtags a post. Most used:', tg); ig.top.forEach(function (x) { el('span', '', x[0] + ' ' + x[1], g); g.appendChild(document.createTextNode(' ')); });
    el('p', 'small', 'Facebook: about ' + fb.perPost + ' hashtags a post, so the agent adds none there.', tg);
    var ln = $('#lens'); ln.textContent = '', SC = 24;
    ['fb', 'ig'].forEach(function (p) { var s = L.pages[p].len, d = el('div', 'lens', null, ln); el('div', '', PAGE[p] + ': ' + s.words.min + ' to ' + s.words.max + ' words, middle ' + s.words.median + ', about ' + s.chars.median + ' characters', d);
      var rg = el('div', 'rg', null, d), i = el('i', '', null, rg), u = el('u', '', null, rg); i.style.left = s.words.min / SC * 100 + '%'; i.style.width = (s.words.max - s.words.min) / SC * 100 + '%'; u.style.left = s.words.median / SC * 100 + '%'; });
    if (P.motion && !calm) { gsap.from($$('#learned .lc'), { y: 40, rotation: function (i) { return i % 2 ? 2 : -2; }, opacity: 0, duration: 0.5, stagger: 0.12, ease: 'back.out(1.6)' }); gsap.from($$('#learned .tr i, #learned .rg i'), { scaleX: 0, duration: 0.9, delay: 0.4, stagger: 0.08, ease: 'power3.out' }); gsap.from($$('#learned .words span, #learned .tg span'), { scale: 0, duration: 0.3, stagger: 0.04, delay: 0.5, ease: 'back.out(2)' }); }
  }
  var SC;

  // the sample changes the page height, so the scroll scenes below need new positions
  var fix = function () { if (P.motion) requestAnimationFrame(function () { ScrollTrigger.refresh(); }); };
  // ---- 3. drafts
  function writeDrafts() {
    store = SA.createStore({ today: TODAY, profile: profile, drafts: SA.draftsFor(profile, 10, 0) }); cur = 0; lastId = null;
    $('#auto').checked = false; $('#draft0').hidden = true; $('#deck').hidden = false; $('#cal0').hidden = true; editing(false); drawDeck(); drawCal(); fix();
    if (P.motion && !calm) gsap.from('#dcard', { y: 30, rotation: -2, duration: 0.5, ease: 'back.out(1.7)' });
  }
  function editing(on) { $('#dedit').hidden = !on; $('#dcap').hidden = on; $('#dbtn').hidden = on; }
  function cut(t, n) { return t.replace(/#\w+/g, '').trim().split(/\s+/).slice(0, n).join(' '); }
  function drawDeck() {
    var ds = store.drafts, d = ds[cur], dots = $('#dots'); dots.textContent = '';
    ds.forEach(function (x, i) { var b = el('button', x.status === 'approved' ? 'ok' : x.status === 'rejected' ? 'no' : '', String(i + 1), dots); b.type = 'button'; if (i === cur) b.setAttribute('aria-current', 'true');
      b.setAttribute('aria-label', 'Draft ' + (i + 1) + ', ' + PAGE[x.page] + ', ' + x.status); b.addEventListener('click', function () { cur = i; editing(false); drawDeck(); }); });
    var pg = $('#dpage'); pg.textContent = PAGE[d.page]; pg.className = d.page; $('#dtopic').textContent = 'Draft ' + (cur + 1) + ' of ' + ds.length + ', about ' + d.topicLabel;
    $('#dcap').textContent = d.caption; $('#dbrief').textContent = 'Image brief: ' + d.brief;
    var s = '';
    if (d.status === 'approved') s = 'Approved for ' + SA.dayLabel(d.slot.date) + ' at ' + SA.clock(d.slot.time) + (d.slot.best ? ', a best time for this page.' : ', the best days were full.') + (d.edited ? ' You edited it.' : '');
    else if (d.status === 'rejected') s = 'Rejected. It will not be posted.'; else if (d.edited) s = 'You edited this draft.';
    $('#dstate').textContent = s;
    var open = d.status === 'draft'; $$('#dbtn [data-a]').forEach(function (b) { b.hidden = b.dataset.a === 'undo' ? open : !open; });
  }
  function drawCal() {
    var c = $('#cal'); c.textContent = ''; if (!store) return;
    var h = el('div', 'colh', null, c); h.setAttribute('role', 'row'); ['Day', 'Facebook', 'Instagram'].forEach(function (t) { var s = el('span', '', t, h); s.setAttribute('role', 'columnheader'); });
    store.calendar().forEach(function (r, i) {
      if (i === 0 || i === 7) { var w = el('div', 'cr wk', i ? 'Week 2. With the switch on, trusted topics post by themselves.' : 'Week 1. You approve every post.', c); w.setAttribute('role', 'row'); }
      var row = el('div', 'cr', null, c); row.setAttribute('role', 'row'); el('div', 'd', r.label, row).setAttribute('role', 'rowheader');
      ['fb', 'ig'].forEach(function (p) {
        var d = r[p], cell = el('div', 'c' + (!d && r[p + 'Best'] ? ' hint' : ''), null, row); cell.setAttribute('role', 'cell');
        if (d) { var m = store.mode(d), ch = el('div', 'chip2 ' + p + (m === 'auto' ? ' au' : ''), null, cell); el('b', '', SA.clock(d.slot.time) + ' ' + cut(d.caption, 3), ch); el('span', '', m === 'auto' ? 'posts itself' : 'you approved', ch); ch.dataset.id = d.id; }
        else if (r[p + 'Best']) el('small', '', 'best day, ' + SA.clock(profile.pages[p].best.filter(function (b) { return b.dow === SA.dow(r.date); })[0].time), cell);
      });
    });
    var on = store.auto(), trusted = profile.topics.filter(function (t) { return store.trusted(t.key); }).map(function (t) { return t.label; });
    $('#autonote').textContent = on ? 'On. From week 2, a topic you approved twice without edits and never rejected posts by itself' + (trusted.length ? '. Trusted now: ' + trusted.join(', ') + '.' : '. No topic is trusted yet.') + ' Everything else still waits for you. Turn it off any time.' : 'Off. Every post waits for your approval.';
    if (lastId && P.motion && !calm) { var n = $('.chip2[data-id="' + lastId + '"]', c); if (n) gsap.from(n, { scale: 0.2, rotation: -12, duration: 0.6, ease: 'back.out(2.4)' }); }
    lastId = null; fix();
  }
  function act(a) {
    var d = store.drafts[cur];
    if (a === 'approve') { var s = store.approve(d.id); if (!s) { $('#dstate').textContent = 'No free time in the next two weeks.'; return; } lastId = d.id; }
    else if (a === 'reject') store.reject(d.id); else if (a === 'undo') store.undo(d.id);
    else if (a === 'edit') { $('#dta').value = d.caption; editing(true); $('#dta').focus(); return; }
    drawDeck(); drawCal(); if (a === 'approve' || a === 'reject') { $('#dstate').focus && 0; }
  }
  $('#read').addEventListener('click', function () { readAll(); });
  $('#write').addEventListener('click', function () { if (profile) writeDrafts(); else readAll(writeDrafts); });
  $('#dbtn').addEventListener('click', function (e) { var b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); });
  $('#dedit').addEventListener('submit', function (e) { e.preventDefault(); if (store.edit(store.drafts[cur].id, $('#dta').value)) { editing(false); drawDeck(); $('#dbtn [data-a=edit]').focus(); } else $('#dstate').textContent = 'Type a caption first.'; });
  $('#dcancel').addEventListener('click', function () { editing(false); $('#dbtn [data-a=edit]').focus(); });
  $('#prev').addEventListener('click', function () { cur = (cur + 9) % 10; editing(false); drawDeck(); });
  $('#next').addEventListener('click', function () { cur = (cur + 1) % 10; editing(false); drawDeck(); });
  $('#auto').addEventListener('change', function () { if (store) { store.setAuto(this.checked); drawCal(); } else $('#autonote').textContent = this.checked ? 'On. Write the drafts first, then approve some to see the ramp.' : 'Off. Every post waits for your approval.'; });
  $('#reset').addEventListener('click', function () { if (profile) writeDrafts(); $('#auto').checked = false; $('#autonote').textContent = 'Off. Every post waits for your approval.'; });

  // ---- motion
  if (!P.motion) return;
  var root = document.documentElement, ST = { scrollTrigger: 0 };
  gsap.set('.tag', { transformOrigin: '50% 50%' });

  // hero: the three inks start misregistered and snap into place, the pointer then pulls them apart by different amounts
  var intro = gsap.timeline({ onComplete: function () { ready = true; } }), ready = false;
  intro.from('.fan', { y: 90, rotation: function (i) { return i ? 30 : -30; }, transformOrigin: '50% 100%', opacity: 0, duration: 1, stagger: 0.12, ease: 'back.out(1.5)' }, 0)
    .from('.main', { y: 70, scale: 0.8, transformOrigin: '50% 50%', duration: 0.9, ease: 'back.out(1.4)' }, 0.1)
    .from('.rp', { x: -26, y: -16, duration: 1.4, ease: 'elastic.out(1,.45)' }, 0.5).from('.rb', { x: 22, y: 12, duration: 1.4, ease: 'elastic.out(1,.45)' }, 0.55).from('.ry', { x: -8, y: 24, duration: 1.4, ease: 'elastic.out(1,.45)' }, 0.6)
    .from('.tag', { scale: 0, rotation: function (i) { return i % 2 ? 20 : -20; }, duration: 0.5, stagger: 0.12, ease: 'back.out(2.4)' }, 0.9);
  $$('.tag').forEach(function (t, i) { gsap.to(t, { y: i % 2 ? -10 : 10, duration: 2.4 + i * 0.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.5 }); });
  var inks = [['.rp', 20], ['.rb', -16], ['.ry', 28]].map(function (k) { return [gsap.quickTo(k[0], 'x', { duration: 0.7, ease: 'power3' }), gsap.quickTo(k[0], 'y', { duration: 0.7, ease: 'power3' }), k[1]]; });
  var fans = $$('.fan').map(function (f, i) { return gsap.quickTo(f, 'x', { duration: 0.9, ease: 'power3' }); }), tagx = $$('.tag').map(function (t) { return gsap.quickTo(t, 'x', { duration: 0.8, ease: 'power3' }); });
  $('.open').addEventListener('pointermove', function (e) {
    if (!ready) return; var nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
    inks.forEach(function (k) { k[0](nx * k[2]); k[1](ny * k[2] * 0.7); }); fans.forEach(function (f, i) { f(-nx * (i ? -30 : 30)); }); tagx.forEach(function (t, i) { t(nx * (i % 2 ? 40 : -40)); });
  });
  $('.open').addEventListener('pointerleave', function () { inks.forEach(function (k) { k[0](0); k[1](0); }); fans.forEach(function (f) { f(0); }); tagx.forEach(function (t) { t(0); }); });
  gsap.to('#art', { y: -70, rotation: 3, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
  var h1 = $('.open h1'), hw = h1.textContent.split(' '); h1.textContent = ''; hw.forEach(function (w, i) { var s = el('span', 'hw', w, h1); s.style.display = 'inline-block'; h1.appendChild(document.createTextNode(i < hw.length - 1 ? ' ' : '')); });
  gsap.from('.hw', { yPercent: 110, rotation: 6, duration: 0.7, stagger: 0.035, ease: 'power3.out' }); h1.style.overflow = 'clip'; h1.style.paddingBottom = '.12em';

  // sample cards land like sheets off a press
  $$('.studio .card').forEach(function (c, i) { gsap.from(c, { y: 70, rotation: i % 2 ? 1.6 : -1.6, boxShadow: '0px 0px 0 #1a1730', duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: c, start: 'top 95%' } }); });
  gsap.fromTo('.cred p', { backgroundSize: '0% 38%' }, { backgroundSize: '100% 38%', ease: 'none', scrollTrigger: { trigger: '.cred', start: 'top 85%', end: 'top 35%', scrub: 0.4 } });

  // the belt: one draft, five stations, scrubbed both ways
  var line = $('#line'), g = function (id) { return $('#' + id); }, caps = $$('#caps li'), TXT = g('tcap').textContent, typed = { n: 0 };
  root.classList.add('trip-on');
  var pos = function (e) { var x = 0, y = 0; while (e && e !== line) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y }; };
  var cx = function (e) { return pos(e).x + e.offsetWidth / 2; }, cy = function (e) { return pos(e).y + e.offsetHeight / 2; };
  var at = function (e, t) { return function () { return cx(t || e) - e.offsetWidth / 2; }; }, ay = function (e, t) { return function () { return cy(t || e) - e.offsetHeight / 2; }; };
  var btl = P.pin('#belt', 1.9, function (tl) {
    var trav = g('trav'), cpf = g('cpf'), cpi = g('cpi'), dk2 = g('dk2'), slot = g('slot3'), thu = g('landed').parentNode, gate = g('gate'), tl1 = $$('#mini i');
    tl.fromTo(line, { '--b': '0px' }, { '--b': '-420px', duration: 11 }, 0);
    tl.fromTo(g('sweep'), { x: 0 }, { x: function () { return g('mini').offsetWidth - 8; }, duration: 1.6 }, 0);
    tl1.forEach(function (t, i) { tl.fromTo(t, { backgroundColor: '#fffaf0' }, { backgroundColor: '#ffd23a', duration: 0.2 }, 0.1 + i * 0.25); });
    $$('#chips li').forEach(function (c, i) { tl.fromTo(c, { scale: 0, rotation: -25, transformOrigin: '0% 50%' }, { scale: 1, rotation: 0, duration: 0.3 }, 1.5 + i * 0.3); });
    [['.lp', -26, -18], ['.lb', 24, 14], ['.ly2', -10, 22]].forEach(function (k, i) { tl.fromTo(k[0], { x: k[1], y: k[2], opacity: 0 }, { x: 0, y: 0, opacity: 0.9, duration: 1, ease: 'back.out(2)' }, 2 + i * 0.15); });
    tl.fromTo('#s2 .paper', { scale: 0.7, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.5 }, 2);
    tl.fromTo(typed, { n: 0 }, { n: TXT.length, duration: 1.6, onUpdate: function () { g('tcap').textContent = TXT.slice(0, Math.round(typed.n)); } }, 2.3);
    tl.fromTo(trav, { x: at(trav, dk2), y: ay(trav, dk2), scale: 0 }, { scale: 1, duration: 0.25 }, 3.9);
    tl.to(trav, { x: at(trav, slot), y: ay(trav, slot), duration: 1.1 }, 4.2);
    tl.fromTo(g('stampA'), { scale: 3.2, rotation: -34, opacity: 0 }, { scale: 1, rotation: -8, opacity: 1, duration: 0.4, ease: 'power4.in', immediateRender: false }, 5.3);
    tl.set(g('stampA'), { opacity: 0 }, 0);
    tl.fromTo(g('rej'), { rotation: 0, y: 0, opacity: 1 }, { rotation: 5, y: 12, opacity: 0.55, duration: 0.5 }, 5.6);
    tl.fromTo('#week li', { rotationX: -90, transformPerspective: 500, transformOrigin: '50% 0%' }, { rotationX: 0, duration: 0.4, stagger: 0.08 }, 5.4);
    tl.to(trav, { x: at(trav, thu), duration: 1.3, ease: 'none' }, 6.1); tl.to(trav, { y: ay(trav, thu), duration: 1.3, ease: 'power2.out' }, 6.1);
    tl.fromTo(g('landed'), { scale: 0, transformOrigin: '0% 50%' }, { scale: 1, duration: 0.35, ease: 'back.out(3)' }, 7.4);
    tl.to(trav, { x: at(trav, gate), y: ay(trav, gate), duration: 1.1 }, 7.9);
    tl.fromTo(g('gate').querySelector('.boom'), { rotation: 0 }, { rotation: -90, duration: 0.5 }, 8.9);
    tl.to(trav, { scale: 0, duration: 0.15 }, 9.1);
    [[cpf, g('pubf')], [cpi, g('pubi')]].forEach(function (k, i) {
      tl.fromTo(k[0], { x: at(k[0], gate), y: ay(k[0], gate), scale: 0 }, { scale: 1, duration: 0.15 }, 9.1);
      tl.to(k[0], { x: at(k[0], k[1]), y: ay(k[0], k[1]), duration: 0.9 }, 9.25 + i * 0.1); tl.to(k[0], { scale: 0, duration: 0.15 }, 10.2 + i * 0.1);
      tl.fromTo(k[1], { scale: 0, transformOrigin: '0% 50%' }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, 10.2 + i * 0.1);
    });
    var capAt = [0, 2, 5.2, 6.1, 8.9];
    tl.eventCallback('onUpdate', function () { var t = tl.time(), c = 0; capAt.forEach(function (k, i) { if (t >= k) c = i; }); caps.forEach(function (li, i) { li.classList.toggle('on', i === c); }); });
    tl.to({}, { duration: 0.4 });
    ScrollTrigger.addEventListener('refreshInit', function () { tl.invalidate(); });
  });
  if (btl) btl.progress(0);

  // the five days: frames flip in on a pink rail, the milestones fill and their amounts count up
  var mt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#tl', start: 'top 85%', end: 'bottom 55%', scrub: 0.4 } });
  mt.fromTo('#tl .rail2', { scaleX: 0 }, { scaleX: 1, duration: 3 }, 0);
  $$('#tl .days li').forEach(function (d, i) { mt.fromTo(d, { rotationX: -90, transformPerspective: 500 }, { rotationX: 0, duration: 0.5 }, i * 0.5); });
  $$('#tl .bar').forEach(function (b, i) { var n = +$('b', b).dataset.n, o = { v: 0 }, t = 0.3 + [0, 1.1, 2.2][i]; mt.fromTo($('.fill', b), { scaleX: 0 }, { scaleX: 1, duration: 1 }, t);
    mt.fromTo(o, { v: 0 }, { v: n, duration: 1, onUpdate: function () { $('b', b).textContent = 'INR ' + P.num(o.v); } }, t); });
  // plan sheets are fed out of the press from alternating sides, their ink offsets settling
  $$('#sheets .sheet').forEach(function (s, i) { gsap.from(s, { x: (P.small ? 40 : 140) * (i % 2 ? 1 : -1), rotation: i % 2 ? 3 : -3, boxShadow: '0px 0px 0 #1a1730', ease: 'none', scrollTrigger: { trigger: s, start: 'top 98%', end: 'top 62%', scrub: 0.4 } }); });
  // value: the bar fills to the ask and the pin drops
  gsap.from('.fillr', { scaleX: 0, ease: 'none', scrollTrigger: { trigger: '#range', start: 'top 85%', end: 'top 45%', scrub: 0.4 } });
  gsap.from('#pin', { y: -60, duration: 1.1, ease: 'bounce.out', scrollTrigger: { trigger: '#range', start: 'top 70%' } });
  // permissions: switches flip on one by one
  var pm = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#perm', start: 'top 85%', end: 'bottom 60%', scrub: 0.4 } });
  $$('#perm .swt').forEach(function (s, i) { pm.fromTo($('b', s), { x: -24 }, { x: 0, duration: 0.6 }, i * 0.5); pm.fromTo(s, { backgroundColor: '#fffaf0' }, { backgroundColor: '#bff0d8', duration: 0.6 }, i * 0.5); });
  gsap.from('#perm', { rotation: 4, x: 60, ease: 'none', scrollTrigger: { trigger: '#perm', start: 'top 98%', end: 'top 60%', scrub: 0.4 } });
  // questions flip down from their top edge
  $$('.qa details').forEach(function (dt, i) { gsap.from(dt, { rotationX: -90, transformPerspective: 700, duration: 0.55, delay: i * 0.04, ease: 'power3.out', scrollTrigger: { trigger: dt, start: 'top 98%' } }); });
  // closing: each word is stamped down, and the button leans toward the pointer
  var h2 = $('.closing h2'), cw = h2.textContent.split(' '); h2.textContent = '';
  cw.forEach(function (w, i) { el('span', '', w, h2); h2.appendChild(document.createTextNode(i < cw.length - 1 ? ' ' : '')); });
  gsap.from('.closing h2 span', { scale: 2.6, rotation: function (i) { return i % 2 ? 14 : -14; }, y: -40, opacity: 0, duration: 0.4, stagger: 0.14, ease: 'power4.in', scrollTrigger: { trigger: '.closing', start: 'top 70%' } });
  var rb = $('.reply'), rx = gsap.quickTo(rb, 'x', { duration: 0.4, ease: 'power3' }), ry = gsap.quickTo(rb, 'y', { duration: 0.4, ease: 'power3' });
  $('.closing').addEventListener('pointermove', function (e) { var r = rb.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); if (Math.hypot(dx, dy) < 220) { rx(dx * 0.25); ry(dy * 0.25); } else { rx(0); ry(0); } });
  gsap.utils.toArray('.dc').forEach(function (d, i) { gsap.fromTo(d, { y: 80 * (i + 1), rotation: -40 }, { y: -80 * (i + 1), rotation: 40, ease: 'none', scrollTrigger: { trigger: '.closing', start: 'top bottom', end: 'bottom top', scrub: 0.4 } }); });
  P.title('.studio h2,.roll h2,.worth h2,.runs h2,.worry h2', { y: 24 });
})();
