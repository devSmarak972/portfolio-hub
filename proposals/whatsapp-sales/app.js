// The preview works first. The scroll scene is extra, and every word it shows is already in the page.
(function () {
  var $ = P.$, $$ = P.$$, el = P.el, M = WA.money;
  var chat = $('#chat'), bot, busy = Promise.resolve(), delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520;
  var d = new Date(), pad = function (n) { return ('0' + n).slice(-2); };
  var TODAY = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), TODAY_SHOWN = pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  var REF = 'TX48201937';

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function scroll() { chat.scrollTop = chat.scrollHeight; }
  function bubble(who, text, art) {
    var b = el('div', 'b ' + who, null, chat);
    if (art) b.appendChild(art);
    if (text) el('p', '', text, b);
    if (who === 'me') el('span', 'tk', '\u2713', b);   // one grey tick when sent
    scroll(); return b;
  }
  // drawn pictures sent by the customer: a post card and a bank receipt, built from plain parts
  function post(sku) {
    var a = el('div', 'art post'), s = el('div', 'pic', null, a);
    s.innerHTML = sku === 'SC-04' ? '<svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#e9dcc3"/><path d="M10 14c30 14 70 14 100 0v52c-30 14-70 14-100 0z" fill="#2c3f8f"/><path d="M10 28c30 14 70 14 100 0M10 42c30 14 70 14 100 0M10 56c30 14 70 14 100 0" stroke="#f2ead6" stroke-width="3" fill="none"/></svg>'
      : '<svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#e9dcc3"/><path d="M30 60l16-34 14 18 10-10 20 26z" fill="#6c7a5a"/><circle cx="84" cy="22" r="9" fill="#c4682a"/></svg>';
    el('b', '', 'Live now: ' + (sku === 'SC-04' ? 'indigo scarf' : 'unlabelled item'), a); el('small', '', 'Sample post, Facebook style', a); return a;
  }
  function slip(r) {
    var a = el('div', 'art paper scan'); el('b', '', 'Bank transfer (sample)', a);
    [['Amount', r.amount], ['Date', r.date], ['Ref', r.ref]].forEach(function (x) { var row = el('div', 'ln', null, a); el('span', '', x[0], row); el('span', '', x[1], row); });
    el('small', '', 'Sample receipt', a); return a;
  }
  function receiptFor(kind) {
    var o = bot.state.orders[bot.state.orders.length - 1], total = o ? o.total : 4800;
    var amount = kind === 'short' ? total - 800 : total, ref = kind === 'short' ? 'TX55510022' : REF;
    var r = { amount: M(amount), date: TODAY_SHOWN, ref: ref };
    return { show: r, text: 'Bank transfer\nAmount: ' + r.amount + '\nDate: ' + r.date + '\nRef: ' + r.ref };
  }

  // panels
  function drawCat(hit) {
    var t = $('#cat'); t.textContent = '';
    bot.catalog.forEach(function (c) {
      var tr = el('tr', c.sku === hit ? 'hit flash' : '', null, t); el('td', '', c.name, tr); el('td', '', M(c.price), tr); el('td', c.stock ? '' : 'out', c.stock ? String(c.stock) : 'Out', tr);
    });
  }
  function drawOrders() {
    var t = $('#ord'); t.textContent = ''; var os = bot.state.orders; $('#ord0').hidden = os.length > 0;
    os.forEach(function (o) {
      var tr = el('tr', o === os[os.length - 1] ? 'flash' : '', null, t); el('td', '', o.id, tr); el('td', '', o.lines.map(function (l) { return l.qty + ' x ' + l.item.name; }).join(', '), tr); el('td', '', M(o.total), tr);
      el('td', /flagged/.test(o.status) ? 'warn' : '', o.status, tr);
    });
  }
  function drawReceipt(r) {
    var dl = $('#rc'); dl.textContent = ''; var box = dl.parentNode; box.classList.remove('scan'); void box.offsetWidth; box.classList.add('scan'); dl.hidden = false; $('#rc0').hidden = true;
    var p = r.parsed, f = r.flags || [];
    function row(k, v, bad) { var g = el('div', bad ? 'bad' : '', null, dl); el('dt', '', k, g); el('dd', '', v, g); }
    row('Amount found', p.amount == null ? 'Not found' : M(p.amount), f.indexOf('missing_amount') >= 0 || f.indexOf('amount_mismatch') >= 0);
    row('Date found', p.date || 'Not found', f.indexOf('missing_date') >= 0 || f.indexOf('wrong_date') >= 0);
    row('Reference found', p.ref || 'Not found', f.indexOf('missing_ref') >= 0 || f.indexOf('duplicate_ref') >= 0);
    row('Matched to order', r.order ? r.order.id + ', ' + M(r.order.total) : 'No open order');
    row('Flags', f.length ? f.map(function (k) { return WA.FLAG_TEXT[k]; }).join(', ') : 'None', f.length > 0);
    row('Status', r.order ? (f.length ? 'Pending, flagged for team review' : 'Pending team review') : 'Nothing to review', f.length > 0);
  }
  function drawQueue() {
    var q = bot.state.queue, ul = $('#q'); ul.textContent = ''; $('#q0').hidden = q.length > 0;
    q.forEach(function (h) { var li = el('li', h.type, null, ul); el('b', '', h.reason, li); el('span', '', h.summary, li); });
  }
  function tab(which) {
    ['cat', 'ord'].forEach(function (n) { var on = n === which; $('#t-' + n).setAttribute('aria-selected', on); $('#t-' + n).tabIndex = on ? 0 : -1; $('#p-' + n).hidden = !on; });
  }
  function apply(res) {
    drawCat(res.sku); drawOrders();
    if (res.parsed) drawReceipt(res);
    drawQueue();
    if (res.order || res.parsed) tab('ord'); else if (res.sku) tab('cat');
  }

  // one customer action: show the customer's bubble, update the panels, then the assistant answers
  function act(who, text, art, run) {
    busy = busy.then(function () {
      bubble('me', text, art);
      var mine = chat.lastElementChild, tk = $('.tk', mine), res = run(); apply(res);
      return wait(delay / 3).then(function () { tk.textContent = '\u2713\u2713'; })
        .then(function () { return res.replies.reduce(function (p, t) { return p.then(function () {
          var ty = delay ? el('div', 'typing', null, chat) : null;
          if (ty) { el('i', '', null, ty); el('i', '', null, ty); el('i', '', null, ty); tk.classList.add('read'); scroll(); }
          return wait(delay).then(function () { if (ty) ty.remove(); bubble('bot', t); });
        }); }, Promise.resolve()); })
        .then(function () { tk.classList.add('read'); });
    });
  }
  var send = function (text) { act('me', text, null, function () { return bot.text(text); }); };
  var keys = {
    price: function () { send('How much is the speckled mug?'); },
    shot: function () { act('me', null, post('SC-04'), function () { return bot.image('SC-04'); }); },
    odd: function () { act('me', null, post(null), function () { return bot.image(null); }); },
    order: function () { send(bot.state.last ? 'I want 2 of those' : 'I want 2 cotton scarf indigo'); },
    rcpt: function () { var r = receiptFor('ok'); act('me', null, slip(r.show), function () { return bot.receipt(r.text); }); },
    dup: function () { var r = receiptFor('ok'); act('me', null, slip(r.show), function () { return bot.receipt(r.text); }); },
    short: function () { var r = receiptFor('short'); act('me', null, slip(r.show), function () { return bot.receipt(r.text); }); },
    faq: function () { send('When do you open and how long does shipping take?'); },
    hand: function () { send('Can I pay half now and half next month?'); },
    reset: start
  };
  function start() {
    bot = WA.createBot({ today: TODAY }); busy = Promise.resolve(); chat.textContent = '';
    el('p', 'note', 'Today, sample chat', chat);
    var b = bubble('bot', 'Hi, I am the shop assistant. I answer from the product sheet and I never guess. Ask a price, send a photo or place an order.');
    drawCat(); drawOrders(); drawQueue(); $('#rc').hidden = true; $('#rc0').hidden = false; tab('cat');
  }
  $$('.keys button').forEach(function (b) { b.addEventListener('click', function () { keys[b.dataset.k](); }); });
  $('#send').addEventListener('submit', function (e) { e.preventDefault(); var i = $('#msg'), v = i.value.trim(); if (v) { send(v); i.value = ''; } });
  ['cat', 'ord'].forEach(function (n, i, all) {
    var t = $('#t-' + n); t.addEventListener('click', function () { tab(n); });
    t.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { var o = all[1 - i]; tab(o); $('#t-' + o).focus(); } });
  });
  start();


  if (P.motion) {
    var root = document.documentElement;
    // hero: pieces arrive, then drift. The pointer and the scroll shift the three layers by different amounts
    var fly = $('#fly');
    if (fly) {
      var layers = $$('.ly', fly), depth = [10, 22, 38];
      gsap.from($$('.it', fly), { y: 60, rotation: function (i) { return i % 2 ? 14 : -14; }, scale: 0.6, transformOrigin: '50% 50%', duration: 1.1, stagger: 0.09, ease: 'back.out(1.6)' });
      $$('.it', fly).forEach(function (it, i) { gsap.to(it, { y: i % 2 ? -9 : 9, rotation: '+=' + (i % 2 ? 3 : -3), duration: 2.6 + i * 0.35, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.2 }); });
      var qx = layers.map(function (l, i) { return gsap.quickTo(l, 'x', { duration: 0.8, ease: 'power3' }); }), qy = layers.map(function (l) { return gsap.quickTo(l, 'y', { duration: 0.8, ease: 'power3' }); });
      $('.open').addEventListener('pointermove', function (e) {
        var nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        layers.forEach(function (l, i) { qx[i](-nx * depth[i]); qy[i](-ny * depth[i]); });
      });
      gsap.to(fly, { y: -70, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });
    }

    // cred: a marker bar is drawn under the line
    gsap.fromTo('.cred p', { backgroundSize: '0% 38%' }, { backgroundSize: '100% 38%', ease: 'none', scrollTrigger: { trigger: '.cred', start: 'top 85%', end: 'top 35%', scrub: 0.4 } });

    // story: five scenes on one timeline, scrubbed both ways
    var stage = $('#stage');
    root.classList.add('trip-on');
    var pos = function (e) { var x = 0, y = 0; while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y, w: 0, h: 0 }; };
    var cx = function (e) { var p = pos(e); return p.x + e.offsetWidth / 2; }, cy = function (e) { var p = pos(e); return p.y + e.offsetHeight / 2; };
    var g = function (id) { return $('#' + id); }, rowv = function (r) { return $('span:last-child', r); };
    var chips = $$('.chip', stage), cells = $$('.cv', stage), line = ['r1', 'r2', 'r3'].map(g);
    var typed = { n: 0 }, TXT = 'Here is my payment receipt', status = g('sst'), caps = $$('#caps li');
    var tl = P.pin('#trip', 2.3, function (tl) {
      var fb = g('fb'), dupe = g('dupe');
      var at = function (e, f) { return function () { return f(e) - e.offsetWidth / 2; }; };
      // 0 to 1.2: the customer types
      tl.fromTo(g('m1'), { scale: 0.85, transformOrigin: '100% 100%' }, { scale: 1, duration: 0.3 }, 0);
      tl.fromTo(typed, { n: 0 }, { n: TXT.length, duration: 1.2, onUpdate: function () { g('m1t').textContent = TXT.slice(0, Math.round(typed.n)); } }, 0);
      tl.fromTo(g('tick'), { color: '#8a877c' }, { color: '#2a8fd8', duration: 0.4 }, 3);
      // 1.2 to 2.4: the bubble flies out of the phone to the middle
      tl.fromTo(fb, { x: function () { return cx(g('m1')) - fb.offsetWidth / 2; }, y: function () { return cy(g('m1')) - fb.offsetHeight / 2; }, scale: 0 }, { scale: 1, duration: 0.2 }, 1.2);
      tl.to(fb, { x: function () { return cx(g('rcp')) - fb.offsetWidth / 2; }, y: function () { return cy(g('rcp')) - fb.offsetHeight / 2; }, duration: 1.1 }, 1.3);
      tl.to(fb, { scale: 0, duration: 0.2 }, 2.4);
      // 2.4 to 4: the photo unfolds. The strips hinge open one after another
      $$('.strip', g('rcp')).forEach(function (s, i) { tl.fromTo(s, { rotationX: -90, transformPerspective: 600, transformOrigin: '50% 0%' }, { rotationX: 0, duration: 0.5 }, 2.4 + i * 0.3); });
      // 3.6 to 4.8: a scan line reads down, each line lights as it passes
      tl.fromTo(g('scanl'), { y: 0 }, { y: function () { return g('rcp').offsetHeight - 6; }, duration: 1.2 }, 3.6);
      line.forEach(function (r, i) { tl.fromTo(r, { backgroundColor: 'rgba(240,194,90,0)' }, { backgroundColor: 'rgba(240,194,90,1)', duration: 0.2, yoyo: true, repeat: 1 }, 3.9 + i * 0.3); });
      // 4.8 to 6.2: each value flies to its own cell and the cell flashes
      chips.forEach(function (c, i) {
        var from = line[i], to = cells[i];
        tl.fromTo(c, { x: function () { return cx(from) - c.offsetWidth / 2 + 70; }, y: function () { return cy(from) - c.offsetHeight / 2; }, scale: 0 }, { scale: 1, duration: 0.15 }, 4.8 + i * 0.4);
        tl.to(c, { x: function () { return cx(to) - c.offsetWidth / 2; }, y: function () { return cy(to) - c.offsetHeight / 2; }, duration: 0.5 }, 4.9 + i * 0.4);
        tl.to(c, { scale: 0, duration: 0.1 }, 5.4 + i * 0.4);
        tl.fromTo(to, { color: 'rgba(35,29,20,0)', backgroundColor: 'rgba(240,194,90,1)' }, { color: 'rgba(35,29,20,1)', backgroundColor: i === 2 ? 'rgba(243,192,181,0)' : 'rgba(240,194,90,0)', duration: 0.4, immediateRender: true }, 5.4 + i * 0.4);
      });
      // 5.9: the order card slides down into the pending lane
      tl.fromTo(g('ocard'), { y: function () { return pos(g('l1')).y - pos(g('l2')).y + 30; } }, { y: 0, duration: 0.7 }, 6);
      tl.fromTo(g('ocard'), { borderLeftColor: '#3a8a5b' }, { borderLeftColor: '#a8301e', duration: 0.3 }, 7.5);
      // 6.6 to 7.6: the same receipt comes again and the reference is stamped
      tl.fromTo(dupe, { x: function () { return cx(g('mph')) + 40; }, y: function () { return cy(g('rcp')) - 10; }, scale: 0 }, { scale: 1, duration: 0.2 }, 6.6);
      tl.to(dupe, { x: function () { return cx(g('cref')) - dupe.offsetWidth / 2; }, y: function () { return cy(g('cref')) + 30; }, duration: 0.5 }, 6.8);
      tl.fromTo(g('cref'), { backgroundColor: 'rgba(243,192,181,0)' }, { backgroundColor: 'rgba(243,192,181,1)', duration: 0.2, immediateRender: false }, 7.3);
      tl.set(g('stamp'), { scale: 0 }, 0);
      tl.fromTo(g('stamp'), { scale: 3, rotation: -25 }, { scale: 1, rotation: -6, duration: 0.35, ease: 'power4.in', immediateRender: false }, 7.3);
      tl.to(dupe, { scale: 0, duration: 0.15 }, 7.7);
      tl.fromTo(g('q1'), { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: 0.3 }, 7.7);
      // 8 to 8.8: the assistant types, then answers
      tl.fromTo(g('dots'), { scale: 0, transformOrigin: '0% 100%' }, { scale: 1, duration: 0.2 }, 8);
      tl.to(g('dots'), { scale: 0, duration: 0.15 }, 8.5);
      tl.fromTo(g('m2'), { scale: 0, transformOrigin: '0% 0%' }, { scale: 1, duration: 0.3 }, 8.5);
      // 8.9 to 10.4: a customer question the assistant cannot answer jumps to the team queue
      tl.fromTo(g('m3'), { scale: 0, transformOrigin: '100% 0%' }, { scale: 1, duration: 0.3 }, 8.9);
      var q2 = g('q2'), fx = function () { return cx(g('m3')) - cx(q2); }, fy = function () { return cy(g('m3')) - cy(q2); };
      tl.fromTo(q2, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.25 }, 9.3);
      tl.fromTo(q2, { x: fx }, { x: 0, duration: 1.1, ease: 'none' }, 9.3);
      tl.fromTo(q2, { y: fy }, { y: 0, duration: 1.1, ease: 'bounce.out' }, 9.3);
      // things that change as words, not as motion
      var marks = [[0, 'awaiting payment'], [6.3, 'pending team review'], [7.5, 'pending, flagged']], capAt = [0, 2.4, 4.8, 6.6, 8.9];
      tl.eventCallback('onUpdate', function () {
        var t = tl.time(), m = marks[0][1], c = 0;
        marks.forEach(function (k) { if (t >= k[0]) m = k[1]; }); capAt.forEach(function (k, i) { if (t >= k) c = i; });
        if (status.textContent !== m) status.textContent = m;
        caps.forEach(function (li, i) { li.classList.toggle('on', i === c); });
      });
      tl.to({}, { duration: 0.3 });
      ScrollTrigger.addEventListener('refreshInit', function () { tl.invalidate(); });
    });
    // the chat bubble placed as the flying piece needs the first scene state before the first scroll
    if (tl) tl.progress(0);

    // what you get: the days draw a line and the milestone blocks fill
    var days = $$('#tl .days li');
    var mt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#tl', start: 'top 85%', end: 'bottom 45%', scrub: 0.4 } });
    mt.fromTo('#tl .rail2', { scaleX: 0 }, { scaleX: 1, duration: 3 }, 0);
    days.forEach(function (d, i) { mt.fromTo(d, { '--on': 0 }, { '--on': 1, duration: 0.1 }, i * 0.35); });
    $$('#tl .fill').forEach(function (f, i) { mt.fromTo(f, { scaleX: 0 }, { scaleX: 1, duration: 0.9 }, [0.1, 1.1, 2.1][i]); });
    // the receipt tape is printed out of a slot
    gsap.fromTo('.tape', { yPercent: -30 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.printer', start: 'top 85%', end: 'top 10%', scrub: 0.5 } });
    // costs: the box is stamped down
    gsap.from('.costs .wrap', { scale: 1.12, rotation: -3, y: -50, boxShadow: '0px 0px 0 #231d14', duration: 0.5, ease: 'back.out(2)', scrollTrigger: { trigger: '.costs', start: 'top 80%' } });
    // after launch: rows slide in from alternating sides
    $$('.qa details').forEach(function (dt, i) { gsap.from(dt, { x: i % 2 ? 90 : -90, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: dt, start: 'top 95%' } }); });
    // closing: the question drops in word by word, the button leans toward the pointer
    var h2 = $('.closing h2'), words = h2.textContent.split(' ');
    h2.textContent = ''; words.forEach(function (w, i) { el('span', '', w, h2); h2.appendChild(document.createTextNode(i < words.length - 1 ? ' ' : '')); });
    gsap.from('.closing h2 span', { y: -80, rotation: function (i) { return i % 2 ? 8 : -8; }, duration: 0.7, stagger: 0.05, ease: 'bounce.out', scrollTrigger: { trigger: '.closing', start: 'top 70%' } });
    var rb = $('.reply'), rx = gsap.quickTo(rb, 'x', { duration: 0.4, ease: 'power3' }), ry = gsap.quickTo(rb, 'y', { duration: 0.4, ease: 'power3' });
    $('.closing').addEventListener('pointermove', function (e) { var r = rb.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); if (Math.hypot(dx, dy) < 220) { rx(dx * 0.25); ry(dy * 0.25); } else { rx(0); ry(0); } });
    P.title('.roll h2,.worry h2,.costs h2', { y: 24 });
  }
})();
