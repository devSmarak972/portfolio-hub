const assert = require('assert'), L = require('./logic.js');
// parsing
let p = L.parseOrder('Order from Sharma Traders: 2 flex banners 6x3 ft, text "Grand Opening Sale"');
assert.equal(p.customer, 'Sharma Traders'); assert.equal(p.product, 'banner'); assert.equal(p.qty, 2); assert.equal(p.text, 'Grand Opening Sale');
assert.deepEqual([p.size.w, p.size.h, p.size.unit], [6, 3, 'ft']); assert(!p.complex);
p = L.parseOrder('order from Mehta & Sons: 3 vinyl stickers 60 x 90 cm'); assert.equal(p.size.unit, 'cm'); assert(Math.abs(p.size.wFt - 1.9685) < 0.001); assert.equal(p.qty, 3);
p = L.parseOrder('Order from Joshi Clinic: one standee 2.5 by 6 feet'); assert.equal(p.qty, 1); assert.equal(p.size.h, 6); assert.equal(p.product, 'standee');
assert.equal(L.parseOrder('Order from A: 2 banners 24x36 inches').size.unit, 'in');
assert.equal(L.parseSize('4x2').assumed, true);
// missing fields
p = L.parseOrder('Order from Patil Hardware: 5 vinyl stickers, text "Fragile"');
assert.deepEqual(L.missing(p), ['size']); assert(/exact size/.test(L.askFor(['size'])));
assert.deepEqual(L.missing(L.parseOrder('hello')), ['customer', 'product', 'size', 'qty']);
assert(/the product, the exact size, for example 6 x 3 ft and the quantity/.test(L.askFor(['product', 'size', 'qty'])));
// quote math: 2 banners 6x3 ft = 18 sq ft at 18 = 324 each, 648, gst 117
let q = L.quote({ product: 'banner', qty: 2, size: L.parseSize('6x3 ft') });
assert.equal(q.base, 648); assert.equal(q.discount, 0); assert.equal(q.gst, 117); assert.equal(q.total, 765);
// big piece 10x6 ft = 60 sq ft at 18 = 1080, 1 piece, 10% off = 108, sub 972, gst 175
q = L.quote({ product: 'banner', qty: 1, size: L.parseSize('10x6 ft') }); assert.equal(q.discPct, 10); assert.equal(q.subtotal, 972); assert.equal(q.total, 972 + 175);
// bulk 10 small stickers 4x2 in: minimum 120 each
q = L.quote({ product: 'sticker', qty: 10, size: L.parseSize('4x2 in') }); assert.equal(q.base, 1200); assert.equal(q.discPct, 5); assert.equal(q.subtotal, 1140);
assert(q.lines.every(l => Number.isInteger(l.amount))); assert.equal(q.total, q.subtotal + q.gst);
// change requests
assert.equal(L.classifyChange('change the text to "Diwali Sale" and make it 8x4 ft').kind, 'minor');
assert.equal(L.classifyChange('please add my logo and use a different layout').kind, 'complex');
assert.equal(L.classifyChange('can you make it nicer').kind, 'complex');
// whole desk: clean order to dispatch
let d = L.createDesk(), r = d.receive('Order from Sharma Traders: 2 flex banners 6x3 ft, text "Grand Opening Sale"');
assert.equal(d.cur().state, 'proof_sent'); assert(/preview/.test(r.replies[0]));
assert.equal(d.advance().ok, false); assert.equal(d.confirm('UPI').ok, false);
r = d.receive('change the text to "Diwali Sale" and make it 8x4 ft'); assert.equal(d.cur().revisions, 1); assert.equal(d.cur().text, 'Diwali Sale'); assert.equal(d.cur().size.w, 8); assert.equal(d.queue.length, 0);
assert.equal(d.approve().ok, true); assert.equal(d.cur().quote.total, L.quote(d.cur()).total);
assert.equal(d.confirm('Cash').ok, false); assert.equal(d.confirm('UPI').ok, true);
assert.deepEqual(d.books[0], { voucher: 'INV-201', party: 'Sharma Traders', order: 'ORD-1001', amount: d.cur().quote.total, gst: d.cur().quote.gst, mode: 'UPI', payment: 'Paid', stage: 'confirmed' });
['Production', 'Ready', 'Dispatched'].forEach(s => { assert.equal(d.advance().ok, true); assert.equal(d.cur().state, s); assert.equal(d.books[0].stage, s); });
assert.equal(d.advance().ok, false);
// missing size then answer
d = L.createDesk(); r = d.receive('Order from Patil Hardware: 5 vinyl stickers, text "Fragile"'); assert.equal(d.cur().state, 'need_info'); assert(/exact size/.test(r.replies[0]));
r = d.receive('4x2 inches'); assert.equal(d.cur().state, 'proof_sent'); assert.equal(d.cur().size.unit, 'in'); assert.equal(d.cur().customer, 'Patil Hardware');
// complex routes to designer, resumes only after upload
d = L.createDesk(); d.receive('Order from Deshmukh Jewellers: 1 acrylic nameplate 2x1 ft, new logo design with gold border');
assert.equal(d.cur().state, 'designer'); assert.equal(d.queue.length, 1); assert.equal(d.approve().ok, false);
assert(/still working/.test(d.receive('any update?').replies[0]));
r = d.designerUploaded(); assert.equal(r.ok, true); assert.equal(d.cur().state, 'proof_sent'); assert.equal(d.queue[0].done, true); assert.equal(d.designerUploaded().ok, false);
// complex change after a clean proof
d = L.createDesk(); d.receive('Order from Sharma Traders: 2 flex banners 6x3 ft'); d.receive('add my logo and redo the layout'); assert.equal(d.cur().state, 'designer');
// credit and cod accounting
d = L.createDesk(); d.receive('Order from X Co: 1 flex banner 3x2 ft'); d.approve(); d.confirm('COD'); assert.equal(d.books[0].payment, 'Due on delivery');
console.log('order-flow logic: all tests passed');
