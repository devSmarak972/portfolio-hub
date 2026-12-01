// The sample desk works first. The scroll scenes are extra, and every word they show is already in the page.
(function () {
  var $ = P.$, $$ = P.$$, el = P.el, M = OF.money, NS = 'http://www.w3.org/2000/svg';
  var D, chat = $('#chat'), busy = Promise.resolve(), delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 560;
  var STATUS = { need_info: 'Waiting for details', proof_sent: 'Preview sent', designer: 'With designer', quoted: 'Quote sent', confirmed: 'Confirmed', Production: 'Production', Ready: 'Ready', Dispatched: 'Dispatched' };
  var NEXT = { Production: 'Move to Production', Ready: 'Move to Ready', Dispatched: 'Move to Dispatched' };
  var MSG = {
    clean: 'Order from Sharma Traders: 2 flex banners 6x3 ft, text "Grand Opening Sale"',
    nosize: 'Order from Patil Hardware: 5 vinyl stickers, text "Fragile"',
    complex: 'Order from Deshmukh Jewellers: 1 acrylic nameplate 2x1 ft, new logo design with gold border',
    change: 'Please change the text to "Diwali Sale" and make it 8x4 ft',
    layout: 'Please add my logo and use a different layout'
  };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function scroll() { chat.scrollTop = chat.scrollHeight; }
  function bubble(kind, who, text) {
    var b = el('div', 'b ' + kind, null, chat); el('small', '', who, b); el('p', '', text, b);
    if (P.motion) gsap.from(b, { scale: 0.7, y: 14, transformOrigin: kind === 'bot' ? '100% 100%' : '0% 100%', duration: 0.35, ease: 'back.out(2)' });
    scroll(); return b;
  }

  // panels
  function row(dl, k, v, cls) { var g = el('div', cls || '', null, dl); el('dt', '', k, g); el('dd', '', v, g); }
  function drawRead() {
    var o = D.cur(), dl = $('#read'); dl.textContent = '';
    var f = [['Customer', o && o.customer], ['Product', o && o.product && OF.PRODUCTS[o.product].name], ['Width and height', o && o.size && OF.sizeText(o.size) + (o.size.assumed ? ' (unit assumed)' : '')], ['Quantity', o && o.qty], ['Text on design', o && o.text]];
    f.forEach(function (x, i) { row(dl, x[0], x[1] ? String(x[1]) : (o ? (i === 4 ? 'None given' : 'Missing, asked the group') : 'Waiting'), o && !x[1] && i < 4 ? 'miss' : ''); });
  }
  var pst = { w: 270, h: 135 }, pdone = false;
  function drawProof() {
    var w = pst.w, h = pst.h, o = D.cur(), cx = 180, cy = 100, rx = cx - w / 2, ry = cy - h / 2, set = function (id, a) { var e = $('#' + id); for (var k in a) e.setAttribute(k, a[k]); };
    var prod = o && o.product, narrow = w < h * 0.6, txt = (o && o.text) || 'Your text here', fs = Math.min(34, h * 0.26);
    set('pr', { x: rx, y: ry, width: w, height: h, rx: prod === 'sticker' ? 26 : 6, fill: prod === 'acrylic' ? '#10131c' : '#f4f1e8', stroke: prod === 'acrylic' ? '#ffd400' : '#f4f1e8' });
    var avail = narrow ? h * 0.9 : w * 0.9; while (fs > 18 && txt.length * fs * 0.62 > avail) fs -= 1;
    set('pimg', { x: rx, y: ry, width: w, height: narrow ? 0 : h * 0.6 });
    var t = $('#pt'); set('pt', { 'font-size': fs, fill: prod === 'acrylic' ? '#ffd400' : '#10131c', x: cx, y: narrow ? cy : ry + h * 0.6 + (h * 0.4) / 2 + fs * 0.35 });
    t.setAttribute('transform', narrow ? 'rotate(-90 ' + cx + ' ' + cy + ')' : '');
    set('pw', { opacity: 1 }); $('#pw path').setAttribute('d', 'M' + rx + ' ' + (ry + h + 18) + 'H' + (rx + w) + 'M' + rx + ' ' + (ry + h + 11) + 'v14M' + (rx + w) + ' ' + (ry + h + 11) + 'v14');
    set('pwt', { x: cx, y: ry + h + 40 });
    $('#ph path').setAttribute('d', 'M' + (rx + w + 16) + ' ' + ry + 'V' + (ry + h) + 'M' + (rx + w + 9) + ' ' + ry + 'h14M' + (rx + w + 9) + ' ' + (ry + h) + 'h14');
    set('pht', { x: rx + w + 36, y: cy, transform: 'rotate(90 ' + (rx + w + 36) + ' ' + cy + ')' });
    $$('.eye').forEach(function (e, i) { e.setAttribute('cx', rx + 10 + (i % 2) * (w - 20)); e.setAttribute('cy', ry + 10 + (i > 1 ? h - 20 : 0)); e.style.display = prod === 'banner' ? '' : 'none'; });
  }
  function drawPreview() {
    var o = D.cur(), ok = o && o.size && o.product, g = $('#pg');
    g.style.opacity = ok ? 1 : 0.18;
    if (!ok) { $('#pcap').textContent = 'No preview yet. It is drawn from the size and text it reads.'; return; }
    $('#pwt').textContent = OF.sizeText({ w: o.size.w, h: 0, unit: o.size.unit }).split(' x ')[0] + ' ' + o.size.unit;
    $('#pht').textContent = OF.sizeText({ w: o.size.h, h: 0, unit: o.size.unit }).split(' x ')[0] + ' ' + o.size.unit;
    var r = Math.max(0.15, Math.min(6, o.size.wFt / o.size.hFt)), w = Math.min(270, 135 * r), h = w / r;
    $('#pcap').textContent = (o.manual ? 'Designer preview, uploaded by hand. ' : 'Automatic preview. ') + 'Revision ' + o.revisions + '. Sample drawing, not a real design.' + (o.state === 'designer' ? ' Waiting for the designer.' : '');
    if (P.motion) gsap.to(pst, { w: w, h: h, duration: 0.6, ease: 'power3.out', onUpdate: drawProof, overwrite: true }); else { pst.w = w; pst.h = h; drawProof(); }
    $('#pt').textContent = o.text || 'Your text here';
    if (P.motion) gsap.fromTo('#pt', { scale: 0.9, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
  }
  function drawSheet() {
    var t = $('#sheet'); t.textContent = ''; $('#sheet0').hidden = D.orders.length > 0;
    D.orders.forEach(function (o, i) {
      var tr = el('tr', i === D.orders.length - 1 ? 'flash' : '', null, t), c = function (l, v) { var td = el('td', '', v, tr); td.dataset.l = l; return td; };
      c('Order', o.id); c('Customer', o.customer || 'Missing'); c('Product', o.product ? OF.PRODUCTS[o.product].name : 'Missing'); c('Size', o.size ? OF.sizeText(o.size) : 'Missing'); c('Qty', o.qty || 'Missing');
      c('Total', o.quote ? M(o.quote.total) : 'Not yet'); c('Pay', o.mode || 'Not yet');
      var s = c('Status', ''); el('span', 'chip s-' + o.state, STATUS[o.state], s);
    });
  }
  function drawQueue() {
    var ul = $('#q'); ul.textContent = ''; $('#q0').hidden = D.queue.length > 0;
    D.queue.forEach(function (q) { var li = el('li', q.done ? 'done' : '', null, ul); el('b', '', q.order + (q.done ? ', preview uploaded' : ', waiting for designer'), li); el('span', '', q.why, li); });
  }
  function drawBooks() {
    var e = D.books[D.books.length - 1], dl = $('#b'); dl.textContent = ''; $('#b0').hidden = !!e; if (!e) return;
    [['Voucher', e.voucher], ['Party', e.party], ['Order', e.order], ['Amount', M(e.amount)], ['of which GST', M(e.gst)], ['Paid by', e.mode], ['Payment', e.payment], ['Order stage', STATUS[e.stage]]].forEach(function (x) { row(dl, x[0], x[1]); });
  }
  function drawNext() {
    var o = D.cur(), box = $('#nx'), t = $('#nx-t'); box.textContent = '';
    var b = function (label, fn, go) { var x = el('button', go ? 'go' : '', label, box); x.type = 'button'; x.addEventListener('click', fn); };
    if (!o || o.state === 'Dispatched') { t.textContent = o ? 'Dispatched. The sheet row and the accounting entry are final. Start another order from the left.' : 'Send an order from the left to begin.'; return; }
    var m = OF.missing(o);
    if (o.state === 'need_info') { t.textContent = 'The group was asked for ' + m.join(' and ') + '. Answer as the customer, or type your own reply.'; var rep = { size: '4x2 inches', qty: '5 pieces', product: 'vinyl stickers', customer: 'from Patil Hardware' }[m[0]]; b('Reply with the ' + m[0] + ': ' + rep, function () { send(rep); }, true); }
    else if (o.state === 'designer') { t.textContent = 'Sent to the designer queue. The automation waits until the designer uploads a manual preview.'; b('Designer uploaded the preview', function () { run('staff', 'Designer', 'Manual preview uploaded.', D.designerUploaded()); }, true); }
    else if (o.state === 'proof_sent') { t.textContent = 'The preview is with the customer. They can approve it, or ask for a change from the left.'; b('Customer approves the preview', function () { run('me', 'Customer', 'Looks good, approved.', D.approve()); }, true); }
    else if (o.state === 'quoted') { t.textContent = 'The quote is ' + M(o.quote.total) + ' with GST. Confirming logs how the customer pays.'; OF.MODES.forEach(function (md, i) { b('Confirm, pay by ' + md, function () { run('me', 'Customer', 'Confirmed. I will pay by ' + md + '.', D.confirm(md)); }, i === 0); }); }
    else { var nx = o.state === 'confirmed' ? 'Production' : OF.FLOW[OF.FLOW.indexOf(o.state) + 1]; t.textContent = 'Confirmed and booked. Your team moves the status. Each move updates the sheet and the accounting entry, and messages the customer.'; b(NEXT[nx], function () { run('staff', 'Team', NEXT[nx] + '.', D.advance()); }, true); }
  }
  function flash(sel) { var e = $(sel); if (!P.motion) return; gsap.fromTo(e, { boxShadow: '0 0 0 0 #ffd400' }, { boxShadow: '0 0 0 6px #ffd400', duration: 0.25, yoyo: true, repeat: 1, clearProps: 'boxShadow' }); }
  function all(touch) { drawRead(); drawSheet(); drawQueue(); drawBooks(); drawNext(); if (touch !== false) drawPreview(); }
  // one action: show the message, update every panel at once, then the bot answers
  function run(kind, who, text, res) {
    busy = busy.then(function () {
      if (text) bubble(kind, who, text);
      if (!res.ok) { return wait(delay / 2).then(function () { bubble('bot', 'Order bot', res.error); }); }
      all(); flash('.sheet'); if (res.order && res.order.entry) flash('.books');
      return res.replies.reduce(function (p, t) { return p.then(function () {
        var ty = delay ? el('div', 'typing', null, chat) : null; if (ty) { el('i', '', null, ty); el('i', '', null, ty); el('i', '', null, ty); scroll(); }
        return wait(delay).then(function () { if (ty) ty.remove(); bubble('bot', 'Order bot', t); });
      }); }, Promise.resolve());
    });
  }
  function send(text) {
    var c = D.cur(), open = c && (c.state === 'proof_sent' || c.state === 'quoted'), isChange = !/order\s+from/i.test(text);
    if (!c && isChange && /change|logo|layout/i.test(text)) { busy = busy.then(function () { bubble('me', 'Customer, sample', text); return wait(delay / 2).then(function () { bubble('bot', 'Order bot', 'There is no open preview to change. Send an order first.'); }); }); return; }
    run('me', 'Customer, sample', text, D.receive(text));
  }
  function start() {
    D = OF.createDesk(); busy = Promise.resolve(); chat.textContent = '';
    el('p', 'note', 'Today, sample group', chat);
    bubble('bot', 'Order bot', 'I read order messages in this group. I pull out the customer, product, size and quantity, and I ask for anything missing.');
    pst.w = 270; pst.h = 135; all(); drawProof(); $('#pt').textContent = 'Your text here';
  }
  $$('.keys button').forEach(function (b) { b.addEventListener('click', function () { send(MSG[b.dataset.k]); }); });
  $('#send').addEventListener('submit', function (e) { e.preventDefault(); var i = $('#msg'), v = i.value.trim(); if (v) { send(v); i.value = ''; } });
  var rs = el('button', '', 'Start over', $('.keys')); rs.type = 'button'; rs.addEventListener('click', start);
  ['1', '2', '3', '4'].forEach(function (n, i) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'eye'); c.setAttribute('r', 5); c.setAttribute('fill', '#10131c'); c.style.display = 'none'; $('#pg').insertBefore(c, $('#pt')); });
  start();

  if (!P.motion) return;
  var root = document.documentElement;

  // hero: headline lines rise out of a slot, tags ride the belt, three layers shift by different amounts with the pointer
  gsap.from('.open .ln>span', { yPercent: 115, rotation: 5, transformOrigin: '0% 100%', duration: 0.9, stagger: 0.14, ease: 'power4.out' });
  gsap.from('.open .who,.open .cta', { x: -60, opacity: 0, duration: 0.8, delay: 0.5, stagger: 0.12, ease: 'power3.out' });
  var art = $('#art');
  gsap.from('.l2', { scaleX: 0, transformOrigin: '0% 50%', duration: 1, ease: 'power3.out' });
  gsap.to('.reg', { rotation: 360, svgOrigin: '330 150', duration: 40, repeat: -1, ease: 'none' });
  gsap.to('.dash', { strokeDashoffset: -300, duration: 3.7, repeat: -1, ease: 'none' });
  gsap.to('.roll circle', { scale: 1.12, svgOrigin: '30 299', duration: 0.5, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  $$('.rider').forEach(function (r, i) {
    gsap.set(r, { x: 0, y: 212 });
    gsap.fromTo(r, { x: -130 }, { x: 600, duration: 9, repeat: -1, ease: 'none' }).progress(i / 4);
    gsap.fromTo($('.tg', r), { rotation: -3, scaleY: 1, transformOrigin: '50% 100%' }, { rotation: 4, scaleY: 0.96, duration: 0.5 + i * 0.07, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  });
  var layers = $$('.ly', art), depth = [12, 26, 46], qx = layers.map(function (l) { return gsap.quickTo(l, 'x', { duration: 0.8, ease: 'power3' }); }), qy = layers.map(function (l) { return gsap.quickTo(l, 'y', { duration: 0.8, ease: 'power3' }); });
  $('.open').addEventListener('pointermove', function (e) { var nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5; layers.forEach(function (l, i) { qx[i](-nx * depth[i]); qy[i](-ny * depth[i]); }); });
  gsap.to(art, { y: -80, ease: 'none', scrollTrigger: { trigger: '.open', start: 'top top', end: 'bottom top', scrub: 0.4 } });

  // cred: four ink bars are drawn under the line, one after another
  var ct = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.cred', start: 'top 85%', end: 'top 35%', scrub: 0.4 } });
  ct.fromTo('.cred p', { '--w1': '0%', '--w2': '0%', '--w3': '0%', '--w4': '0%' }, { '--w1': '100%', duration: 1 }, 0);
  ['--w2', '--w3', '--w4'].forEach(function (v, i) { var o = {}; o[v] = '100%'; ct.to('.cred p', Object.assign({ duration: 1 }, o), 0.3 * (i + 1)); });

  // desk: slips print out of the board, left to right
  gsap.from('.right .slip', { clipPath: 'inset(0 100% 0 0)', duration: 0.3, stagger: 0.04, ease: 'power3.inOut', scrollTrigger: { trigger: '.desk', start: 'top 95%' } });
  gsap.from('.desk-s h2', { letterSpacing: '0.3em', opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '.desk-s h2', start: 'top 95%' } });

  // story: seven stations on one timeline, scrubbed both ways. A job tag rides the belt
  var stage = $('#stage'), sts = $$('.st'), dots = $$('.st .dot'), jt = $('#jt'), jtt = $('#jtt'), LAB = ['Received', 'Preview', 'Revision', 'Quote', 'Paid', 'Status', 'Booked'], STEP = 1.4;
  root.classList.add('trip-on');
  var pos = function (e) { var x = 0, y = 0; while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y }; };
  var cx = function (i) { return function () { return pos(dots[i]).x + dots[i].offsetWidth / 2; }; }, cy = function (i) { return function () { return pos(dots[i]).y + dots[i].offsetHeight / 2; }; };
  var cnt = { n: 0 }, tl = P.pin('#trip', 2.6, function (tl) {
    var s = function (i, sel) { return $$(sel, sts[i]); }, at = function (i, d) { return i * STEP + (d || 0.5); };
    tl.set(jt, { x: cx(0), y: cy(0), xPercent: -50, yPercent: -50 }, 0);
    for (var i = 1; i < 7; i++) tl.to(jt, { x: cx(i), y: cy(i), duration: 0.7, ease: 'power2.inOut' }, i * STEP - 0.55);
    tl.fromTo('#beltf', { '--p': 0.02 }, { '--p': 1, duration: 6 * STEP }, 0);
    tl.fromTo(jt, { scale: 0.4, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.4, ease: 'back.out(2)' }, 0);
    // 1 message: lines are typed, three fields pop out
    tl.fromTo(s(0, '.bars rect'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.2, stagger: 0.18 }, at(0, 0));
    tl.fromTo(s(0, '.chips rect'), { scale: 0, transformOrigin: '0% 50%' }, { scale: 1, duration: 0.2, stagger: 0.15, ease: 'back.out(3)' }, at(0, 0.7));
    // 2 preview: the frame is drawn, the picture drops in, the size line stretches
    tl.fromTo(s(1, '.pf'), { strokeDasharray: 1, strokeDashoffset: 1, fill: 'rgba(191,227,242,0)' }, { strokeDashoffset: 0, fill: 'rgba(191,227,242,1)', duration: 0.5 }, at(1, 0));
    tl.fromTo(s(1, '.hill'), { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35 }, at(1, 0.4));
    tl.fromTo(s(1, '.sun'), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, at(1, 0.6));
    tl.fromTo(s(1, '.dm'), { scaleX: 0, transformOrigin: '50% 50%' }, { scaleX: 1, duration: 0.3 }, at(1, 0.8));
    // 3 revisions: the small change spins the gear, the design change lights the designer box, then work resumes
    tl.fromTo(s(2, '.fk'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.4 }, at(2, 0));
    tl.fromTo(s(2, '.gear'), { rotation: 0, transformOrigin: '0 0', opacity: 0.2 }, { rotation: 360, opacity: 1, duration: 0.6 }, at(2, 0.3));
    tl.fromTo(s(2, '.des'), { fill: '#f4f1e8' }, { fill: '#ffd400', duration: 0.15, yoyo: true, repeat: 1 }, at(2, 0.7));
    tl.fromTo(s(2, '.dd'), { scale: 0.2, transformOrigin: '50% 50%' }, { scale: 1.3, duration: 0.2, yoyo: true, repeat: 1 }, at(2, 0.7));
    // 4 quote: price rows stretch and the total counts up
    tl.fromTo(s(3, '.qb rect'), { scaleX: 0, transformOrigin: '0% 50%' }, { scaleX: 1, duration: 0.2, stagger: 0.15 }, at(3, 0));
    tl.fromTo(cnt, { n: 0 }, { n: 765, duration: 0.6, onUpdate: function () { $('#cnt').textContent = 'INR ' + P.num(cnt.n); } }, at(3, 0.3));
    // 5 payment: four modes, one is stamped
    var md = s(4, '.modes span');
    tl.fromTo(md, { scale: 0.6, opacity: 0.3 }, { scale: 1, opacity: 0.7, duration: 0.25, stagger: 0.08 }, at(4, 0));
    tl.fromTo(md[0], { scale: 2.4, rotation: -14, backgroundColor: '#ffd400', opacity: 1 }, { scale: 1, rotation: -3, opacity: 1, duration: 0.3, ease: 'power4.in', immediateRender: false }, at(4, 0.45));
    // 6 status: three lamps light in turn
    tl.fromTo(s(5, '.lm'), { opacity: 0.12, scale: 0.7, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.25, stagger: 0.28, ease: 'back.out(3)' }, at(5, 0));
    // 7 books: ledger lines slide in, the check is drawn
    tl.fromTo(s(6, '.lg rect'), { x: 90, opacity: 0 }, { x: 0, opacity: 1, duration: 0.3, stagger: 0.18 }, at(6, 0));
    tl.fromTo(s(6, '.ck'), { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.35 }, at(6, 0.7));
    sts.forEach(function (st, i) { tl.fromTo(st, { y: 0, boxShadow: '0px 0px 0 #e0287a' }, { y: -14, boxShadow: '7px 7px 0 #e0287a', duration: 0.35, ease: 'power2.out', immediateRender: i > 0 ? true : true }, i * STEP - 0.1); if (i < 6) tl.to(st, { y: 0, boxShadow: '0px 0px 0 #e0287a', duration: 0.35 }, i * STEP + 1.0); });
    tl.eventCallback('onUpdate', function () {
      var t = tl.time(), c = Math.max(0, Math.min(6, Math.round((t - 0.1) / STEP + 0.0)));
      if (jtt.textContent !== LAB[c]) jtt.textContent = LAB[c];
      sts.forEach(function (st, i) { st.classList.toggle('on', i <= c && t > i * STEP - 0.3); });
    });
    ScrollTrigger.addEventListener('refreshInit', function () { tl.invalidate(); });
  });
  if (tl) tl.progress(0);
  gsap.from('.trip h2', { clipPath: 'inset(0 100% 0 0)', duration: 0.8, ease: 'power3.inOut', scrollTrigger: { trigger: '.trip h2', start: 'top 95%' } });

  // honest: four crop marks fly in to the corners, the box opens from its middle, the tape slides
  var ht = gsap.timeline({ defaults: { ease: 'power3.out' }, scrollTrigger: { trigger: '.honest', start: 'top 85%', toggleActions: 'play none none reverse' } });
  ht.fromTo('.hb', { clipPath: 'inset(0 50% 0 50%)' }, { clipPath: 'inset(0 0% 0 0%)', duration: 0.35 }, 0);
  [['.cm.a', -140, -90], ['.cm.b', 140, -90], ['.cm.c', -140, 90], ['.cm.d', 140, 90]].forEach(function (c) { ht.fromTo(c[0], { x: c[1], y: c[2], rotation: c[1] < 0 ? -90 : 90, opacity: 0 }, { x: 0, y: 0, rotation: 0, opacity: 1, duration: 0.6, ease: 'back.out(1.6)' }, 0); });
  gsap.fromTo('.hb .tape', { backgroundPositionX: 0 }, { backgroundPositionX: -400, ease: 'none', scrollTrigger: { trigger: '.honest', start: 'top bottom', end: 'bottom top', scrub: 0.3 } });

  // plan: the rail draws, day dots pop, three tags swing down on strings and fill with ink
  var mt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#tl', start: 'top 80%', end: 'bottom 55%', scrub: 0.5 } });
  mt.fromTo('.rail .rf', { scaleX: 0 }, { scaleX: 1, duration: 3 }, 0);
  $$('.rail li').forEach(function (d, i) { mt.fromTo(d, { scale: 0 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, i * 0.55); });
  $$('.mt').forEach(function (m, i) {
    var t0 = [0.1, 1.2, 2.3][i], amt = $('.amt', m), n = +amt.dataset.n, o = { v: 0 };
    mt.fromTo($('.str', m), { scaleY: 0, transformOrigin: '50% 0%' }, { scaleY: 1, duration: 0.4 }, t0);
    mt.fromTo($('.tg', m), { rotation: i % 2 ? 9 : -9, y: -40, transformOrigin: '50% 0%' }, { rotation: 0, y: 0, duration: 1, ease: 'elastic.out(1,0.35)' }, t0 + 0.2);
    mt.fromTo($('.fill', m), { scaleX: 0 }, { scaleX: 1, duration: 0.8 }, t0 + 0.4);
    mt.fromTo(o, { v: 0 }, { v: n, duration: 0.8, onUpdate: function () { amt.textContent = 'INR ' + P.num(o.v); } }, t0 + 0.4);
  });
  gsap.fromTo('.tot b', { scale: 1.9, rotation: -5, opacity: 0, transformOrigin: '0% 50%' }, { scale: 1, rotation: 0, opacity: 1, ease: 'power4.in', scrollTrigger: { trigger: '.tot', start: 'top 95%', end: 'top 60%', scrub: 0.4 } });
  gsap.from('.inc li', { y: 50, rotation: function (i) { return i % 2 ? 4 : -4; }, opacity: 0, duration: 0.5, stagger: 0.12, ease: 'back.out(2)', scrollTrigger: { trigger: '.inc', start: 'top 92%' } });
  gsap.from('.plan h2', { skewX: -22, x: -80, opacity: 0, duration: 0.7, ease: 'power4.out', scrollTrigger: { trigger: '.plan h2', start: 'top 95%' } });

  // value: the price is slammed down, the range band is drawn, a marker drops to its low end
  var vt = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.value', start: 'top 70%', end: 'top 10%', scrub: 0.5 } });
  vt.fromTo('#big', { scale: 2.6, rotation: -9, y: -160, boxShadow: '0px 0px 0 #10131c' }, { scale: 1, rotation: 0, y: 0, boxShadow: '12px 12px 0 #10131c', duration: 1, ease: 'power4.in' }, 0);
  vt.fromTo('#range .rg', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0.6);
  vt.fromTo('#range .mk', { y: -140, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, ease: 'bounce.out' }, 1);
  gsap.from('.value h2', { yPercent: -60, rotationX: -80, transformOrigin: '50% 100%', transformPerspective: 600, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: '.value h2', start: 'top 95%' } });

  // costs: three tags drop on their strings and swing
  gsap.from('.hooks .hk', { scaleY: 0, transformOrigin: '50% 0%', duration: 0.4, stagger: 0.15, scrollTrigger: { trigger: '.hooks', start: 'top 80%' } });
  gsap.from('.hooks .tg', { y: -260, rotation: function (i) { return [14, -12, 10][i]; }, duration: 1.6, stagger: 0.15, ease: 'elastic.out(1,0.3)', scrollTrigger: { trigger: '.hooks', start: 'top 80%' } });
  gsap.from('.costs h2', { x: 120, opacity: 0, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: '.costs h2', start: 'top 95%' } });

  // questions: each row flips down from its top edge
  $$('.qa details').forEach(function (dt, i) { gsap.from(dt, { rotationX: -85, transformOrigin: '50% 0%', opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: dt, start: 'top 95%' } }); });
  gsap.from('.worry h2', { scale: 0.6, opacity: 0, transformOrigin: '0% 50%', duration: 0.6, ease: 'back.out(2)', scrollTrigger: { trigger: '.worry h2', start: 'top 95%' } });

  // closing: the question tumbles in word by word, a registration mark turns with the scroll, the button leans to the pointer
  var h2 = $('.closing h2'), words = h2.textContent.split(' ');
  h2.textContent = ''; words.forEach(function (w, i) { el('span', '', w, h2); h2.appendChild(document.createTextNode(i < words.length - 1 ? ' ' : '')); });
  gsap.from('.closing h2 span', { rotationX: -100, y: -50, opacity: 0, transformOrigin: '50% 0%', duration: 0.7, stagger: 0.05, ease: 'back.out(1.7)', scrollTrigger: { trigger: '.closing', start: 'top 70%' } });
  gsap.fromTo('.bigreg', { rotation: -120, scale: 0.5 }, { rotation: 120, scale: 1.05, ease: 'none', scrollTrigger: { trigger: '.closing', start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  var rb = $('.reply'), rx = gsap.quickTo(rb, 'x', { duration: 0.4, ease: 'power3' }), ry = gsap.quickTo(rb, 'y', { duration: 0.4, ease: 'power3' });
  $('.closing').addEventListener('pointermove', function (e) { var r = rb.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); if (Math.hypot(dx, dy) < 220) { rx(dx * 0.25); ry(dy * 0.25); } else { rx(0); ry(0); } });
})();
