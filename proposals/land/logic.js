// Pure logic for the land booking concept. No DOM. Every plot, name and price is invented.
export const TIMES = ['10:00', '12:00', '15:00', '17:00'];
export const DAYS = [1, 2, 3, 4, 5, 6]; // days from today
export const AREAS = ['Lakeview Nagar', 'Orchard Colony', 'Mill Road Extension'];
export const FACINGS = ['East', 'West', 'North', 'South'];

const P = (id, area, x, y, w, h, status, sqft, facing, price, near, use, docs) => ({ id, area, x, y, w, h, status, sqft, facing, price, near, use, docs });
const D = ['Sale deed copy', 'Mutation record', 'Layout approval', 'Tax receipts', 'Survey map'];
export function seed() {
  return {
    plots: [
      P('L1', AREAS[0], 20, 52, 120, 78, 'available', 1500, 'East', 2400000, ['Primary school', 'Bus stop', 'Lake walk'], 'Residential use only', D),
      P('L2', AREAS[0], 148, 52, 120, 78, 'available', 1200, 'North', 1950000, ['Bus stop', 'Clinic'], 'Residential use only', D.slice(0, 4)),
      P('L3', AREAS[0], 276, 52, 120, 78, 'held', 1800, 'East', 3100000, ['Lake walk', 'Market'], 'Residential and home office', D),
      P('L4', AREAS[0], 20, 138, 184, 78, 'sold', 1500, 'South', 2250000, ['Primary school', 'Park'], 'Residential use only', D),
      P('L5', AREAS[0], 212, 138, 184, 78, 'empty', 0, 'East', 0, [], '', []),
      P('O1', AREAS[1], 444, 52, 120, 78, 'available', 2000, 'West', 3400000, ['Park', 'Petrol pump', 'Market'], 'Residential use only', D),
      P('O2', AREAS[1], 572, 52, 120, 78, 'available', 1350, 'North', 2050000, ['Bus stop', 'Temple'], 'Residential use only', D.slice(0, 4)),
      P('O3', AREAS[1], 700, 52, 120, 78, 'sold', 2400, 'East', 4300000, ['Park', 'Clinic'], 'Mixed use, shops below', D),
      P('O4', AREAS[1], 444, 138, 184, 78, 'available', 1600, 'South', 2600000, ['Primary school', 'Market'], 'Residential use only', D),
      P('O5', AREAS[1], 636, 138, 184, 78, 'empty', 0, 'East', 0, [], '', []),
      P('M1', AREAS[2], 20, 312, 186, 150, 'available', 1200, 'East', 1850000, ['Bus stop', 'Market'], 'Residential and small shop', D.slice(0, 4)),
      P('M2', AREAS[2], 226, 312, 186, 150, 'available', 1800, 'North', 2900000, ['Clinic', 'Petrol pump'], 'Residential and small shop', D),
      P('M3', AREAS[2], 432, 312, 186, 150, 'available', 2100, 'East', 3700000, ['Primary school', 'Park'], 'Mixed use, shops below', D),
      P('M4', AREAS[2], 638, 312, 186, 150, 'sold', 1500, 'West', 2300000, ['Bus stop', 'Temple'], 'Residential use only', D)
    ],
    bookings: [],
    blocked: ['1|10:00', '1|15:00', '2|12:00', '3|10:00', '3|17:00', '4|15:00'],
    views: 0, seq: 0
  };
}

export const listed = s => s.plots.filter(p => p.status !== 'empty');
export const get = (s, id) => s.plots.find(p => p.id === id);
// area '' or 'All' means every area, maxPrice null means any price
export function filterPlots(s, { area = '', maxPrice = null } = {}) {
  return listed(s).filter(p => (!area || area === 'All' || p.area === area) && (maxPrice == null || p.price <= maxPrice));
}
const active = b => b.status !== 'cancelled';
export const slotTaken = (s, day, time) => s.blocked.includes(day + '|' + time) || s.bookings.some(b => active(b) && b.day === day && b.time === time);
export const freeSlots = (s, day) => TIMES.filter(t => !slotTaken(s, day, t));
export function nextFree(s, day, time) {
  const all = [];
  DAYS.forEach(d => TIMES.forEach(t => all.push([d, t])));
  const from = all.findIndex(a => a[0] === day && a[1] === time);
  return all.slice(from + 1).find(a => !slotTaken(s, a[0], a[1])) || null;
}
export function viewPlot(s, id) { const p = get(s, id); if (!p || p.status === 'empty') return false; s.views++; return true; }
const fail = error => ({ ok: false, error });
const okSlot = (day, time) => DAYS.includes(day) && TIMES.includes(time);

export function book(s, { plotId, day, time, name, phone, kind = 'visit' }) {
  const p = get(s, plotId);
  if (!p || p.status === 'empty') return fail('no such plot');
  if (p.status === 'sold') return fail('This plot is sold.');
  if (p.status === 'held') return fail('This plot is held for someone else.');
  if (!okSlot(day, time)) return fail('Pick a day and a time.');
  if (!String(name || '').trim()) return fail('Add your name.');
  if (String(phone || '').replace(/\D/g, '').length < 10) return fail('Add a phone number with 10 digits.');
  if (slotTaken(s, day, time)) return fail('That slot is taken.');
  const b = { ref: 'LB-' + (1040 + ++s.seq), plotId, day, time, name: String(name).trim(), phone: String(phone).replace(/\D/g, ''), kind, status: 'pending' };
  s.bookings.push(b);
  if (kind === 'reserve') p.status = 'held';
  return { ok: true, booking: b };
}
const find = (s, ref) => s.bookings.find(b => b.ref === ref);
export function confirm(s, ref) {
  const b = find(s, ref); if (!b || !active(b)) return fail('No active booking.');
  b.status = 'confirmed'; return { ok: true, booking: b };
}
export function reschedule(s, ref, day, time) {
  const b = find(s, ref); if (!b || !active(b)) return fail('No active booking.');
  if (!okSlot(day, time)) return fail('Pick a day and a time.');
  if (b.day === day && b.time === time) return fail('That is the current slot.');
  if (slotTaken(s, day, time)) return fail('That slot is taken.');
  b.day = day; b.time = time; b.status = 'rescheduled'; return { ok: true, booking: b };
}
export function markSold(s, id) {
  const p = get(s, id); if (!p || p.status === 'empty') return fail('no such plot');
  if (p.status === 'sold') return fail('Already sold.');
  p.status = 'sold';
  const hit = s.bookings.filter(b => b.plotId === id && active(b));
  hit.forEach(b => { b.status = 'cancelled'; });
  return { ok: true, cancelled: hit.length };
}
export function addPlot(s, { area, sqft, price, facing }) {
  sqft = Number(sqft); price = Number(price);
  if (!AREAS.includes(area)) return fail('Pick an area.');
  if (!Number.isInteger(sqft) || sqft < 100 || sqft > 20000) return fail('Size must be a whole number of sq ft.');
  if (!Number.isInteger(price) || price <= 0) return fail('Price must be a whole number of rupees.');
  if (!FACINGS.includes(facing)) return fail('Pick a facing.');
  const spot = s.plots.find(p => p.area === area && p.status === 'empty');
  if (!spot) return fail('No free parcel left in ' + area + '.');
  const n = s.plots.filter(p => p.area === area).length;
  Object.assign(spot, { status: 'available', sqft, price, facing, near: ['Bus stop', 'Market'], use: 'Residential use only', docs: ['Sale deed copy', 'Survey map'] });
  return { ok: true, plot: spot, n };
}
export function stats(s) {
  const bookings = s.bookings.filter(active).length;
  return { views: s.views, bookings, conversion: s.views ? Math.min(100, Math.round(1000 * bookings / s.views) / 10) : 0 };
}
export function reminders(plot, b, dayLabel) {
  const when = dayLabel + ' at ' + b.time;
  return {
    email: 'Subject: Your plot visit ' + b.ref + '. Hello ' + b.name + ', ' + plot.id + ' in ' + plot.area + ' is booked for ' + when + '.',
    sms: 'Plot ' + plot.id + ', ' + when + '. Ref ' + b.ref + '. Reply C to cancel.',
    push: 'Visit reminder: ' + plot.id + ' at ' + b.time + ' (' + b.kind + ').'
  };
}
export const money = n => 'INR ' + Math.round(n).toLocaleString('en-IN');
