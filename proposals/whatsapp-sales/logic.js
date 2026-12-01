// No DOM in here. Loaded by the page as a plain script and by test.js in node.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.WA = make(); })(this, function () {
  var CATALOG = [ // all sample data. In the real build these rows come from your Google Sheet
    { sku: 'TB-01', name: 'Linen tote bag, natural', price: 1800, stock: 14 },
    { sku: 'MG-02', name: 'Clay mug, speckled', price: 1200, stock: 3 },
    { sku: 'CD-03', name: 'Soy candle, cedar', price: 1500, stock: 0 },
    { sku: 'SC-04', name: 'Cotton scarf, indigo', price: 2400, stock: 8 },
    { sku: 'CH-05', name: 'Leather card holder', price: 2000, stock: 5 },
    { sku: 'SP-06', name: 'Wooden spoon set', price: 1400, stock: 11 }
  ];
  var POLICY = {
    hours: 'We reply on WhatsApp all day. The team is at the counter Monday to Saturday, 9:00 to 18:00.',
    shipping: 'We ship within El Salvador in 2 to 3 working days after the team confirms your payment.',
    exchange: 'You can exchange an unused item within 7 days. Message us the order number.',
    pay: 'Transfer the total to Account 0001-5550 (sample) and use your order number as the reference. Then send the receipt here.'
  };
  var STOP = /^(the|and|for|you|how|much|price|cost|does|have|got|any|what|can|want|take|please|buy|order|with|that|this|those|these|about|much|is|of|a|an|i|me|my|to|in|it|ill|would|like|get|need|add|ive|please|some|one|two|three|four|five)$/;
  var WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

  function money(c) { return '$' + (c / 100).toFixed(2); }
  function words(s) { return String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean); }
  function stem(w) { return w.length > 3 && w.slice(-1) === 's' ? w.slice(0, -1) : w; }

  // Match only against the sheet. No match means no answer, never a guess.
  function findProduct(text, catalog) {
    var q = words(text).map(stem).filter(function (w) { return w.length > 2 && !/^\d+$/.test(w) && !STOP.test(w); });
    var best = 0, hits = [];
    catalog.forEach(function (it) {
      var set = words(it.name + ' ' + it.sku).map(stem), n = q.filter(function (w) { return set.indexOf(w) >= 0; }).length;
      if (n > best) { best = n; hits = [it]; } else if (n === best && n > 0) hits.push(it);
    });
    if (!best || best < q.length) return { status: 'none', items: [] };
    return { status: hits.length === 1 ? 'found' : 'many', items: hits };
  }
  function parseQty(text) {
    var m = String(text).match(/\b(\d{1,3})\b/); if (m) return +m[1];
    var w = words(text).filter(function (x) { return WORDS[x]; }); return w.length ? WORDS[w[0]] : 1;
  }
  function checkStock(item, qty) {
    if (!item) return { ok: false, why: 'unknown' };
    if (qty < 1) return { ok: false, why: 'qty' };
    if (item.stock <= 0) return { ok: false, why: 'out', available: 0 };
    if (qty > item.stock) return { ok: false, why: 'short', available: item.stock };
    return { ok: true, available: item.stock };
  }
  function orderTotal(lines) { return lines.reduce(function (s, l) { return s + l.item.price * l.qty; }, 0); }

  function iso(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
  // The real build reads the picture with a vision model. This turns its text output into three fields.
  function parseReceipt(text) {
    var t = String(text), out = { amount: null, date: null, ref: null };
    var a = t.match(/(?:amount|total|paid|monto)\D{0,12}([\d,]+\.\d{2})/i) || t.match(/\$\s?([\d,]+\.\d{2})/);
    if (a) out.amount = Math.round(parseFloat(a[1].replace(/,/g, '')) * 100);
    var d = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (d) out.date = d[0]; else { d = t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/); if (d) out.date = iso(d[3], d[2], d[1]); } // day first
    var r = t.match(/(?:ref(?:erence)?|txn|transaction|operation)\b[^A-Za-z0-9]{0,6}([A-Za-z0-9]{6,})/i);
    if (r && /\d/.test(r[1])) out.ref = r[1].toUpperCase();
    return out;
  }
  // Returns flags only. Nothing here ever confirms a payment. Staff do that.
  function checkReceipt(p, order, seenRefs, today) {
    var f = [];
    if (p.amount == null) f.push('missing_amount'); else if (order && p.amount !== order.total) f.push('amount_mismatch');
    if (!p.date) f.push('missing_date'); else if (p.date > today || (order && p.date < order.date)) f.push('wrong_date');
    if (!p.ref) f.push('missing_ref'); else if (seenRefs.indexOf(p.ref) >= 0) f.push('duplicate_ref');
    return f;
  }
  var FLAG_TEXT = { missing_amount: 'amount not found', amount_mismatch: 'amount differs from the order', missing_date: 'date not found', wrong_date: 'date is before the order or in the future', missing_ref: 'reference not found', duplicate_ref: 'reference already used' };

  var HANDOVER = /(speak|talk|chat)\b.*\b(person|human|someone|agent|team|staff)|\b(human|real person|agent|manager|supervisor)\b|refund|complain|angry|damaged|broken|wrong item|never arrived|cancel (my|the) order|chargeback|lawyer/i;
  function needsHandover(text) { return HANDOVER.test(text); }
  function faq(text, policy) {
    var out = [];
    if (/hour|open|close|schedule|what time/i.test(text)) out.push(policy.hours);
    if (/ship|deliver|postage|arrive|courier/i.test(text)) out.push(policy.shipping);
    if (/exchange|return|swap/i.test(text)) out.push(policy.exchange);
    return out;
  }

  function createBot(opts) {
    opts = opts || {};
    var catalog = opts.catalog || CATALOG.map(function (c) { return Object.assign({}, c); });
    var policy = opts.policy || POLICY, today = opts.today;
    var s = { orders: [], seenRefs: [], queue: [], last: null, hits: 0 };
    function handover(reason, text) {
      var o = s.orders[s.orders.length - 1], bits = ['Customer wrote: "' + text + '"'];
      if (o) bits.push('Open order ' + o.id + ', ' + o.lines.map(function (l) { return l.qty + ' x ' + l.item.name; }).join(', ') + ', ' + money(o.total) + ', ' + o.status + '.');
      if (s.last) bits.push('Last item discussed: ' + s.last.name + '.');
      var h = { type: 'chat', who: 'Ana (sample)', reason: reason, summary: bits.join(' ') }; s.queue.push(h); return h;
    }
    function itemLine(it) { return it.name + ' is ' + money(it.price) + ', ' + (it.stock > 0 ? it.stock + ' in stock.' : 'out of stock right now.'); }
    function describe(text) {
      var f = findProduct(text, catalog);
      if (f.status === 'found') { s.last = f.items[0]; return { sku: f.items[0].sku, replies: ['From our sheet: ' + itemLine(f.items[0])] }; }
      if (f.status === 'many') return { replies: ['I found a few in the sheet: ' + f.items.map(function (i) { return i.name; }).join(', ') + '. Which one do you mean?'] };
      return { replies: ['I could not find that in our product sheet, so I will not guess a name or a price.'] };
    }
    return {
      catalog: catalog, state: s,
      text: function (text) {
        text = String(text).trim().slice(0, 300);
        if (!text) return { replies: [] };
        if (needsHandover(text)) { var h = handover('Customer needs a person', text); return { replies: ['I am passing this chat to a team member with a summary, so you do not repeat yourself. They will reply during business hours.'], handover: h }; }
        var wantsOrder = /\b(order|buy|i'?ll take|i want|i would like|add)\b/i.test(text), pron = /\b(those|that one|it|them|this one)\b/i.test(text);
        var f = findProduct(text, catalog), item = f.status === 'found' ? f.items[0] : (pron || (wantsOrder && f.status === 'none') ? s.last : null);
        if (wantsOrder) {
          if (f.status === 'many') return describe(text);
          if (!item) return { replies: ['Which item would you like? Tell me the name or send a photo.'] };
          var qty = parseQty(text), c = checkStock(item, qty);
          if (!c.ok) return { sku: item.sku, replies: [c.why === 'out' ? item.name + ' is out of stock in our sheet, so I cannot take that order.' : c.why === 'short' ? 'Our sheet shows only ' + c.available + ' of ' + item.name + '. Would you like ' + c.available + ' instead?' : 'How many would you like?'] };
          var lines = [{ item: item, qty: qty }], o = { id: 'SO-' + (1001 + s.orders.length), lines: lines, total: orderTotal(lines), date: today, status: 'awaiting payment' };
          s.orders.push(o); s.last = item;
          return { sku: item.sku, order: o, replies: ['Order ' + o.id + ': ' + qty + ' x ' + item.name + ', total ' + money(o.total) + '. I saved it in the orders tab.', policy.pay + ' Your reference: ' + o.id + '.'] };
        }
        var fq = faq(text, policy); if (fq.length) return { replies: fq };
        if (f.status !== 'none' || /price|cost|how much|available|in stock|do you have|have you got/i.test(text)) return describe(text);
        var u = handover('Question not covered by the sheet or policy', text);
        return { replies: ['I do not have an answer to that in our sheet or policy, and I will not make one up. I passed it to a team member with a summary.'], handover: u };
      },
      image: function (sku) {
        var it = catalog.filter(function (c) { return c.sku === sku; })[0];
        if (!it) return { replies: ['I cannot match this photo to anything in our sheet. I will not guess a name or price. Tell me what it is or pick from the catalog.'] };
        s.last = it; return { sku: it.sku, replies: ['That looks like ' + it.name + '. From our sheet: ' + itemLine(it)] };
      },
      receipt: function (text) {
        var p = parseReceipt(text), o = s.orders.filter(function (x) { return x.status === 'awaiting payment'; }).pop() || s.orders[s.orders.length - 1];
        if (!o) return { replies: ['I see a receipt, but there is no open order to link it to. Place an order first.'], parsed: p };
        var flags = checkReceipt(p, o, s.seenRefs, today);
        if (p.ref && flags.indexOf('duplicate_ref') < 0) s.seenRefs.push(p.ref);
        o.status = flags.length ? 'pending, flagged' : 'pending team review';
        var q = { type: 'payment', who: 'Ana (sample)', reason: flags.length ? 'Payment flagged: ' + flags.map(function (k) { return FLAG_TEXT[k]; }).join(', ') : 'Payment to review', summary: o.id + ', ' + money(o.total) + ', receipt ' + (p.ref || 'no reference') + '.' };
        s.queue.push(q);
        var r = { parsed: p, flags: flags, order: o, status: o.status };
        r.replies = flags.length
          ? ['Thanks. I could not accept this receipt as it is (' + flags.map(function (k) { return FLAG_TEXT[k]; }).join(', ') + '). ' + o.id + ' stays pending and I told the team to check it.']
          : ['Thanks. I read ' + money(p.amount) + ', ' + p.date + ', reference ' + p.ref + ', and linked it to ' + o.id + '. The order stays pending until our team confirms the payment. Nothing ships before that.'];
        r.handover = q; return r;
      }
    };
  }
  return { CATALOG: CATALOG, POLICY: POLICY, money: money, findProduct: findProduct, parseQty: parseQty, checkStock: checkStock, orderTotal: orderTotal, parseReceipt: parseReceipt, checkReceipt: checkReceipt, FLAG_TEXT: FLAG_TEXT, needsHandover: needsHandover, faq: faq, createBot: createBot };
});
