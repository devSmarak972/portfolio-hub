// No DOM in here. Loaded by the page as a plain script and by test.js in node.
// Everything is sample data and plain rules. No AI call is made. In the real build, an AI model (Gemini or OpenAI) does the reading and these rules check its answer.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.OF = make(); })(this, function () {
  var PRODUCTS = { // sample price table, INR per square foot
    banner: { name: 'Flex banner', rate: 18, re: /banner|flex/i },
    sticker: { name: 'Vinyl sticker', rate: 42, re: /sticker|vinyl|label/i },
    acrylic: { name: 'Acrylic nameplate', rate: 220, re: /acrylic|name\s?plate|sign\s?board/i },
    standee: { name: 'Standee', rate: 65, re: /standee|stand\b/i },
    poster: { name: 'Foam board poster', rate: 55, re: /foam|poster/i }
  };
  var RULES = { minPiece: 120, bigPiece: 20, bigOff: 10, bulkQty: 10, bulkOff: 5, gst: 18 };
  var MODES = ['UPI', 'Bank transfer', 'Credit', 'COD'];
  var FLOW = ['Production', 'Ready', 'Dispatched'];
  var COMPLEX = /logo|new design|redesign|different layout|another layout|artwork|illustration|vector|trace|custom design|design (?:it|this) from|gold border|photo (?:edit|retouch)|caricature/i;
  var UNIT = '(?:(inches|inch|feet|foot|ft|in|cm|mm|m|\'|")(?![a-z]))?';
  var SIZE = new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + UNIT + '\\s*(?:x|\\*|by|×)\\s*(\\d+(?:\\.\\d+)?)\\s*' + UNIT, 'i');
  var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, twenty: 20 };
  var TO_FT = { ft: 1, in: 1 / 12, cm: 1 / 30.48, mm: 1 / 304.8, m: 3.28084 };

  function money(n) { return 'INR ' + Math.round(n).toLocaleString('en-IN'); }
  function unitOf(u) { if (!u) return null; u = u.toLowerCase(); if (/^(ft|feet|foot|')$/.test(u)) return 'ft'; if (/^(in|inch|inches|")$/.test(u)) return 'in'; return u; }
  function trimNum(n) { return String(Math.round(n * 100) / 100); }
  function sizeText(s) { return trimNum(s.w) + ' x ' + trimNum(s.h) + ' ' + s.unit; }

  function parseSize(text) {
    var m = SIZE.exec(text); if (!m) return null;
    var w = parseFloat(m[1]), h = parseFloat(m[3]), u = unitOf(m[2]) || unitOf(m[4]), assumed = !u; u = u || 'ft';
    if (!(w > 0) || !(h > 0)) return null;
    return { w: w, h: h, unit: u, wFt: w * TO_FT[u], hFt: h * TO_FT[u], assumed: assumed, raw: m[0] };
  }
  function parseText(t) {
    var m = /(?:^|[\s(:])["“]([^"”]{1,60})["”]/.exec(t) || /(?:^|[\s(:])['‘]([^'’]{1,60})['’](?![a-z])/i.exec(t);
    if (m) return m[1].trim();
    m = /\btext\s+(?:to|as|says?|reads?)\s+(.+?)(?:\s+and\s+|,|\.|$)/i.exec(t);
    return m ? m[1].trim() : null;
  }
  function parseProduct(t) { for (var k in PRODUCTS) if (PRODUCTS[k].re.test(t)) return k; return null; }
  function parseCustomer(t) {
    var m = /\bfrom\s+([A-Za-z][A-Za-z0-9&.' -]*?)(?=\s*(?:[:,\n]|\s-\s|\s(?:needs?|wants?|please)\b|$))/i.exec(t) || /\bcustomer\s*[:\-]\s*([^,\n]+)/i.exec(t);
    return m ? m[1].trim() : null;
  }
  function parseQty(rest) {
    var m = /\b(?:qty|quantity)\s*[:\-]?\s*(\d+)/i.exec(rest) || /\b(\d+)\s*(?:pcs|pieces|nos|units)\b/i.exec(rest) || /\b(\d+)\s+(?:[a-z]+\s+){0,2}?(?:banner|flex|sticker|vinyl|label|name\s?plate|acrylic|standee|foam|poster|board)/i.exec(rest);
    if (m) { var n = parseInt(m[1], 10); return n > 0 && n <= 1000 ? n : null; }
    m = /\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)\s+(?:[a-z]+\s+){0,2}?(?:banner|flex|sticker|vinyl|label|name\s?plate|acrylic|standee|foam|poster|board)/i.exec(rest);
    return m ? NUMW[m[1].toLowerCase()] : null;
  }
  // Message in, fields out. A field it cannot find stays null, it is never guessed.
  function parseOrder(text) {
    text = String(text || '');
    var size = parseSize(text), cust = parseCustomer(text), quoted = parseText(text);
    var rest = text.replace(SIZE, ' ').replace(/(["“][^"”]*["”])/g, ' ');
    if (cust) rest = rest.replace(cust, ' ');
    return { customer: cust, product: parseProduct(rest), size: size, qty: parseQty(rest), text: quoted, complex: COMPLEX.test(text) };
  }
  var LABEL = { customer: 'the customer name', product: 'the product', size: 'the exact size, for example 6 x 3 ft', qty: 'the quantity' };
  function missing(o) { return ['customer', 'product', 'size', 'qty'].filter(function (k) { return !o[k]; }); }
  function askFor(list) { return 'I still need ' + list.map(function (k) { return LABEL[k]; }).join(', ').replace(/, ([^,]*)$/, ' and $1') + '. Please send it here.'; }

  // Price from size and specs. All numbers in the table above are samples.
  function quote(o) {
    var p = PRODUCTS[o.product], area = o.size.wFt * o.size.hFt, each = Math.max(RULES.minPiece, area * p.rate), lines = [], off = 0;
    lines.push({ label: p.name + ', ' + trimNum(area) + ' sq ft at INR ' + p.rate + ' each piece', amount: Math.round(each) });
    if (each === RULES.minPiece && area * p.rate < RULES.minPiece) lines[0].label += ', minimum per piece applied';
    var base = Math.round(each) * o.qty;
    if (o.qty > 1) lines.push({ label: o.qty + ' pieces', amount: base });
    if (area >= RULES.bigPiece) off += RULES.bigOff;
    if (o.qty >= RULES.bulkQty) off += RULES.bulkOff;
    var disc = Math.round(base * off / 100), sub = base - disc, gst = Math.round(sub * RULES.gst / 100);
    if (disc) lines.push({ label: 'Size and quantity discount ' + off + '%', amount: -disc });
    lines.push({ label: 'GST ' + RULES.gst + '%', amount: gst });
    return { lines: lines, area: area, base: base, discPct: off, discount: disc, subtotal: sub, gst: gst, total: sub + gst };
  }

  // A change request is minor when it only gives a new text or a new size. Anything else goes to the designer.
  function classifyChange(text) {
    if (COMPLEX.test(text)) return { kind: 'complex' };
    var size = parseSize(text), t = parseText(text);
    return size || t ? { kind: 'minor', size: size, text: t } : { kind: 'complex' };
  }

  function createDesk() {
    var orders = [], books = [], queue = [], seq = 1000, inv = 0;
    var d = { orders: orders, books: books, queue: queue };
    d.cur = function () { return orders[orders.length - 1] || null; };
    function fail(msg) { return { ok: false, error: msg, replies: [] }; }
    function ok(order, replies) { return { ok: true, order: order, replies: replies || [] }; }
    function route(o) {
      if (o.complex) {
        o.state = 'designer'; queue.push({ order: o.id, why: 'Complex design work', done: false });
        return ['Thanks, this one needs our designer. They will send a hand made preview and I will pick it up from there.'];
      }
      o.state = 'proof_sent'; o.revisions = (o.revisions || 0);
      return ['Here is the preview for ' + o.id + ': ' + o.qty + ' x ' + PRODUCTS[o.product].name.toLowerCase() + ', ' + sizeText(o.size) + (o.text ? ', text "' + o.text + '"' : '') + '. Reply with changes, or approve it.'];
    }
    d.receive = function (text) {
      var c = d.cur(), p = parseOrder(text);
      if (c && c.state === 'need_info') { // the customer is answering a question
        ['customer', 'product', 'size', 'qty', 'text'].forEach(function (k) { if (!c[k] && p[k]) c[k] = p[k]; });
        c.complex = c.complex || p.complex;
        var m = missing(c);
        return ok(c, m.length ? [askFor(m)] : route(c));
      }
      if (c && c.state === 'designer') return ok(c, ['Our designer is still working on ' + c.id + '. I will message you when the preview is up.']);
      if (c && (c.state === 'proof_sent' || c.state === 'quoted') && !/\border\s+from\b/i.test(text)) {
        var ch = classifyChange(text);
        if (ch.kind === 'minor') {
          if (ch.size) c.size = ch.size; if (ch.text) c.text = ch.text;
          c.revisions += 1; c.quote = null; c.state = 'proof_sent';
          return ok(c, ['Done. Preview updated and sent again for ' + c.id + ': ' + sizeText(c.size) + (c.text ? ', text "' + c.text + '"' : '') + '.']);
        }
        c.state = 'designer'; c.quote = null; queue.push({ order: c.id, why: 'Change needs design work', done: false });
        return ok(c, ['That change needs our designer. They will upload a new preview and I will carry on from there.']);
      }
      var o = { id: 'ORD-' + (++seq), customer: p.customer, product: p.product, size: p.size, qty: p.qty, text: p.text, complex: p.complex, state: 'need_info', revisions: 0, quote: null, mode: null, entry: null };
      orders.push(o);
      var m2 = missing(o);
      return ok(o, m2.length ? [askFor(m2)] : route(o));
    };
    d.designerUploaded = function () {
      var o = queue.filter(function (q) { return !q.done; })[0], c = o && orders.filter(function (x) { return x.id === o.order; })[0];
      if (!c || c.state !== 'designer') return fail('No design work is waiting.');
      o.done = true; c.state = 'proof_sent'; c.complex = false; c.manual = true;
      return ok(c, ['Designer preview uploaded for ' + c.id + '. Sent to the customer. Automation is back on.']);
    };
    d.approve = function () {
      var c = d.cur(); if (!c || c.state !== 'proof_sent') return fail('There is no preview to approve.');
      c.quote = quote(c); c.state = 'quoted';
      return ok(c, ['Approved. Your quote for ' + c.id + ' is ' + money(c.quote.total) + ' with GST. Reply to confirm, and tell me how you will pay.']);
    };
    d.confirm = function (mode) {
      var c = d.cur(); if (!c || c.state !== 'quoted') return fail('There is no quote to confirm.');
      if (MODES.indexOf(mode) < 0) return fail('Unknown payment mode.');
      c.mode = mode; c.state = 'confirmed';
      c.entry = { voucher: 'INV-' + (++inv + 200), party: c.customer, order: c.id, amount: c.quote.total, gst: c.quote.gst, mode: mode, payment: mode === 'UPI' || mode === 'Bank transfer' ? 'Paid' : mode === 'COD' ? 'Due on delivery' : 'On credit', stage: 'confirmed' };
      books.push(c.entry);
      return ok(c, ['Confirmed, thank you. ' + c.id + ' is booked, payment by ' + mode + '.']);
    };
    d.advance = function () {
      var c = d.cur(); if (!c) return fail('No order yet.');
      var i = c.state === 'confirmed' ? -1 : FLOW.indexOf(c.state);
      if (c.state !== 'confirmed' && i < 0) return fail('Confirm the order first.');
      if (i === FLOW.length - 1) return fail('Already dispatched.');
      c.state = FLOW[i + 1]; c.entry.stage = c.state;
      var msg = { Production: 'is in production.', Ready: 'is ready for pickup or dispatch.', Dispatched: 'has been dispatched.' }[c.state];
      return ok(c, [c.id + ' ' + msg]);
    };
    return d;
  }

  return { PRODUCTS: PRODUCTS, RULES: RULES, MODES: MODES, FLOW: FLOW, money: money, sizeText: sizeText, parseOrder: parseOrder, parseSize: parseSize, missing: missing, askFor: askFor, quote: quote, classifyChange: classifyChange, createDesk: createDesk };
});
