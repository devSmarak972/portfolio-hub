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
    var a = el('div', 'art paper'); el('b', '', 'Bank transfer (sample)', a);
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
      var tr = el('tr', c.sku === hit ? 'hit' : '', null, t); el('td', '', c.name, tr); el('td', '', M(c.price), tr); el('td', c.stock ? '' : 'out', c.stock ? String(c.stock) : 'Out', tr);
    });
  }
  function drawOrders() {
    var t = $('#ord'); t.textContent = ''; var os = bot.state.orders; $('#ord0').hidden = os.length > 0;
    os.forEach(function (o) {
      var tr = el('tr', '', null, t); el('td', '', o.id, tr); el('td', '', o.lines.map(function (l) { return l.qty + ' x ' + l.item.name; }).join(', '), tr); el('td', '', M(o.total), tr);
      el('td', /flagged/.test(o.status) ? 'warn' : '', o.status, tr);
    });
  }
  function drawReceipt(r) {
    var dl = $('#rc'); dl.textContent = ''; dl.hidden = false; $('#rc0').hidden = true;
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
      var res = run(); apply(res);
      return res.replies.reduce(function (p, t) { return p.then(function () { return wait(delay).then(function () { bubble('bot', t); }); }); }, Promise.resolve());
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

  // the scene that follows a receipt photo from phone to team, scrubbed by scroll
  if (P.motion) {
    var lane = $('#lane'), pkt = $('#pkt'), stops = $$('.stop', lane), vertical = function () { return innerWidth < 900; };
    document.documentElement.classList.add('trip-on');
    P.pin('#trip', 2.2, function (tl) {
      var dist = function () { return vertical() ? lane.offsetHeight - pkt.offsetHeight - 8 : lane.offsetWidth - pkt.offsetWidth; };
      tl.fromTo(pkt, { x: 0, y: 0 }, { x: function () { return vertical() ? 0 : dist(); }, y: function () { return vertical() ? dist() : 0; }, duration: 3, immediateRender: true }, 0);
      stops.forEach(function (s, i) {
        tl.fromTo(s, { '--on': 0 }, { '--on': 1, duration: 0.5 }, i);
        tl.fromTo(s.querySelector('.node'), { scale: 0.7 }, { scale: 1.25, duration: 0.5 }, i);
      });
    });
    P.title('.roll h2,.worry h2,.costs h2', { y: 24 });
    P.$$('.tape li').forEach(function (li) { gsap.from(li, { y: 30, duration: 0.5, ease: 'power3.out', scrollTrigger: { trigger: li, start: 'top 92%' } }); });
  }
})();
