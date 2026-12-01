// run: node hotel.test.js
const assert = require('assert'), H = require('./hotel.js');
const T = '2026-12-01', st = () => H.newState();
assert.strictEqual(H.nights('2026-12-01', '2026-12-04'), 3);
assert.strictEqual(H.nights('2026-12-04', '2026-12-04'), 0);
assert.strictEqual(H.nights('2026-12-05', '2026-12-04'), 0);
assert.strictEqual(H.nights('2026-02-30', '2026-03-02'), 0);          // invalid date
assert.strictEqual(H.nights('2026-12-30', '2027-01-02'), 3);          // year boundary
assert.strictEqual(H.nights('2028-02-28', '2028-03-01'), 2);          // leap year
assert.strictEqual(H.addDays('2026-12-31', 1), '2027-01-01');
// stays
let s = st();
assert.ok(H.canStay(s, 'court', '2026-12-01', '2026-12-02', T).ok);   // today is allowed, one night
assert.ok(!H.canStay(s, 'court', '2026-11-30', '2026-12-02', T).ok);  // past
assert.ok(!H.canStay(s, 'court', '2026-12-03', '2026-12-03', T).ok);  // zero nights
assert.ok(H.canStay(s, 'court', '2026-12-03', '2026-12-17', T).ok);   // 14 nights
assert.ok(!H.canStay(s, 'court', '2026-12-03', '2026-12-18', T).ok);  // 15 nights
H.block(s, 'court', '2026-12-05', true);
assert.ok(!H.canStay(s, 'court', '2026-12-04', '2026-12-06', T).ok);  // crosses a full night
assert.ok(H.canStay(s, 'court', '2026-12-04', '2026-12-05', T).ok);   // check-out on a full date is fine
assert.ok(H.canStay(s, 'court', '2026-12-05', '2026-12-06', T).ok === false);
assert.ok(H.canStay(s, 'garden', '2026-12-05', '2026-12-06', T).ok);  // other room unaffected
H.block(s, 'court', '2026-12-05', false);
assert.ok(H.canStay(s, 'court', '2026-12-05', '2026-12-06', T).ok);
assert.ok(!H.block(s, 'nope', '2026-12-05', true));
// guests
assert.ok(H.guestsOk(s, 'garden', 2) && !H.guestsOk(s, 'garden', 3) && !H.guestsOk(s, 'garden', 0));
assert.ok(H.guestsOk(s, 'suite', 4) && !H.guestsOk(s, 'suite', 5) && !H.guestsOk(s, 'suite', 1.5));
// rates
assert.ok(H.setRate(s, 'garden', 2600) && s.rooms.garden.rate === 2600);
assert.ok(!H.setRate(s, 'garden', 100) && !H.setRate(s, 'garden', 'abc') && !H.setRate(s, 'garden', 2600.5));
assert.strictEqual(H.ROOMS.garden.rate, 2400);                         // the shared defaults are not mutated
// totals: the sample shown in the scroll scene
s = st();
const q = H.quote(s, { room: 'court', ci: '2026-12-10', co: '2026-12-13', guests: 2, meal: 'breakfast', pickup: true, eventHours: 2 });
assert.deepStrictEqual([q.nights, q.subtotal, q.tax, q.total], [3, 17100, 2052, 19152]);
assert.strictEqual(q.lines.map(l => l.amount).join(), '10800,2100,1200,3000');
const q2 = H.quote(s, { room: 'garden', ci: '2026-12-10', co: '2026-12-11', guests: 1, meal: 'none', pickup: false, eventHours: 0 });
assert.deepStrictEqual([q2.subtotal, q2.tax, q2.total], [2400, 288, 2688]);
assert.strictEqual(H.quote(s, { room: 'garden', ci: '2026-12-10', co: '2026-12-10', guests: 1 }).total, 0);
assert.strictEqual(H.quote(s, { room: 'suite', ci: '2026-12-10', co: '2026-12-11', guests: 1, eventHours: 99 }).lines[1].amount, 8 * 1500);
// payment
assert.ok(H.luhn('4242 4242 4242 4242') && !H.luhn('4242 4242 4242 4243') && !H.luhn('abc'));
const good = { mode: 'card', number: '4242424242424242', expiry: '12/26', cvv: '123', name: 'A Guest' };
assert.deepStrictEqual(H.checkPay(good, T), {});
assert.ok(H.checkPay({ ...good, expiry: '11/26' }, T).expiry);         // expired last month
assert.ok(!H.checkPay({ ...good, expiry: '12/26' }, '2026-12-31').expiry); // valid to end of month
assert.ok(H.checkPay({ ...good, expiry: '13/30' }, T).expiry);
assert.ok(H.checkPay({ ...good, cvv: '12' }, T).cvv && H.checkPay({ ...good, name: ' ' }, T).name);
assert.deepStrictEqual(H.checkPay({ mode: 'upi', upi: 'asha@okbank' }, T), {});
assert.ok(H.checkPay({ mode: 'upi', upi: 'asha' }, T).upi);
// reference
const sel = { room: 'court', ci: '2026-12-10', co: '2026-12-13', guests: 2 };
assert.strictEqual(H.reference(sel), H.reference({ ...sel }));
assert.notStrictEqual(H.reference(sel), H.reference({ ...sel, guests: 3 }));
assert.ok(/^NC-261210-[A-Z0-9]{4}$/.test(H.reference(sel)));
console.log('hotel tests passed');
