import assert from 'node:assert/strict';
import * as L from './logic.js';
const s = () => L.seed();
const v = { plotId: 'L1', day: 5, time: '10:00', name: 'Asha', phone: '9000000001' };
// filters
assert.equal(L.filterPlots(s(), {}).length, 12);
assert.equal(L.filterPlots(s(), { area: L.AREAS[2] }).length, 4);
assert.equal(L.filterPlots(s(), { area: 'All', maxPrice: 1950000 }).map(p => p.id).join(), 'L2,M1');
assert.equal(L.filterPlots(s(), { maxPrice: 1000 }).length, 0);          // nothing matches
assert.equal(L.filterPlots(s(), { maxPrice: 2400000, area: L.AREAS[0] }).length, 3); // boundary: price equal is included
// booking and slot clashes
let a = s(); let r = L.book(a, v); assert.ok(r.ok); assert.equal(r.booking.ref, 'LB-1041');
assert.equal(L.book(a, { ...v, plotId: 'L2' }).error, 'That slot is taken.');
assert.equal(L.book(a, { ...v, plotId: 'L2', day: 1, time: '10:00' }).error, 'That slot is taken.'); // blocked seed
assert.ok(L.book(a, { ...v, plotId: 'L2', time: '12:00' }).ok);
assert.ok(!L.freeSlots(a, 5).includes('10:00'));
assert.equal(L.book(a, { ...v, day: 9 }).ok, false);
assert.equal(L.book(a, { ...v, time: '11:00' }).ok, false);
assert.equal(L.book(a, { ...v, time: '17:00', name: '  ' }).error, 'Add your name.');
assert.equal(L.book(a, { ...v, time: '17:00', phone: '123' }).ok, false);
// sold and held cannot be booked
assert.equal(L.book(a, { ...v, plotId: 'L4', time: '15:00' }).error, 'This plot is sold.');
assert.equal(L.book(a, { ...v, plotId: 'L3', time: '15:00' }).error, 'This plot is held for someone else.');
assert.equal(L.book(a, { ...v, plotId: 'L5', time: '15:00' }).ok, false); // empty parcel
// reserve holds the plot
a = s(); assert.ok(L.book(a, { ...v, kind: 'reserve' }).ok); assert.equal(L.get(a, 'L1').status, 'held');
assert.equal(L.book(a, { ...v, time: '12:00' }).error, 'This plot is held for someone else.');
// confirm and reschedule
a = s(); const ref = L.book(a, v).booking.ref;
assert.equal(L.confirm(a, ref).booking.status, 'confirmed');
assert.equal(L.reschedule(a, ref, 5, '10:00').ok, false);                 // same slot
assert.equal(L.reschedule(a, ref, 1, '10:00').ok, false);                 // blocked
assert.ok(L.reschedule(a, ref, 5, '12:00').ok);
assert.ok(!L.slotTaken(a, 5, '10:00'));                                    // old slot freed
assert.equal(L.slotTaken(a, 5, '12:00'), true);
assert.deepEqual(L.nextFree(a, 5, '12:00'), [5, '15:00']);
assert.equal(L.nextFree(a, 6, '17:00'), null);                             // end of the calendar
assert.equal(L.reschedule(a, 'nope', 5, '15:00').ok, false);
// mark sold cancels live bookings and frees the slot
const m = L.markSold(a, 'L1'); assert.equal(m.cancelled, 1);
assert.ok(!L.slotTaken(a, 5, '12:00')); assert.equal(L.reschedule(a, ref, 5, '15:00').ok, false);
assert.equal(L.markSold(a, 'L1').ok, false);
// add plot
a = s(); const p = L.addPlot(a, { area: L.AREAS[0], sqft: '1400', price: '2100000', facing: 'West' });
assert.ok(p.ok); assert.equal(p.plot.id, 'L5'); assert.equal(L.filterPlots(a, {}).length, 13);
assert.equal(L.addPlot(a, { area: L.AREAS[0], sqft: 1400, price: 1, facing: 'West' }).error, 'No free parcel left in Lakeview Nagar.');
assert.equal(L.addPlot(a, { area: L.AREAS[2], sqft: 1400, price: 1, facing: 'West' }).ok, false);
assert.equal(L.addPlot(a, { area: L.AREAS[1], sqft: 12.5, price: 1, facing: 'West' }).ok, false);
assert.equal(L.addPlot(a, { area: L.AREAS[1], sqft: 1400, price: 0, facing: 'West' }).ok, false);
assert.equal(L.addPlot(a, { area: 'x', sqft: 1400, price: 5, facing: 'West' }).ok, false);
// stats
a = s(); assert.deepEqual(L.stats(a), { views: 0, bookings: 0, conversion: 0 });
L.viewPlot(a, 'L1'); L.viewPlot(a, 'L2'); L.viewPlot(a, 'O1'); assert.equal(L.viewPlot(a, 'L5'), false);
L.book(a, v); assert.deepEqual(L.stats(a), { views: 3, bookings: 1, conversion: 33.3 });
L.markSold(a, 'L1'); assert.equal(L.stats(a).bookings, 0);
// reminders
const t = L.reminders(L.get(s(), 'L1'), { ref: 'LB-1041', name: 'Asha', time: '10:00', kind: 'visit' }, 'Fri 5 Dec');
assert.ok(t.sms.includes('LB-1041') && t.email.includes('Asha') && t.push.includes('10:00'));
console.log('land logic tests passed');
