const assert = require('assert'), S = require('./logic.js'), T = '2026-12-01';
assert.equal(S.dow(T), 2); assert.equal(S.addDays('2026-12-30', 3), '2027-01-02'); assert.equal(S.dayLabel('2026-12-02'), 'Wed 2 Dec');
const L = S.learn(S.POSTS);
// tone
assert.equal(L.count, 18);
const tl = L.tone.labels.map(x => x.label);
['short sentences', 'asks a question', 'talks to the reader', 'almost no emoji'].forEach(l => assert(tl.includes(l), l));
assert(L.tone.words.map(x => x[0]).includes('sourdough') && L.tone.words.map(x => x[0]).includes('fresh'));
assert(!L.tone.words.map(x => x[0]).includes('#sourdough') && !L.tone.words.map(x => x[0]).includes('with'));
// topics
assert.equal(L.topics[0].key, 'bread'); assert(L.topics.every((t, i, a) => !i || a[i - 1].n >= t.n));
assert(L.topics.find(t => t.key === 'events').n >= 1);
// hashtags and caption length
assert.deepEqual(L.pages.ig.tags.top[0], ['#bakerylife', 7]); assert.equal(L.pages.ig.tags.perPost, 4); assert.equal(L.pages.fb.tags.perPost, 0);
const w = L.pages.fb.len.words; assert(w.min <= w.median && w.median <= w.avg + 5 && w.avg <= w.max && w.min > 5);
assert.deepEqual(S.learn([{ page: 'fb', date: T, time: '09:00', likes: 1, comments: 0, text: 'One two three.' }]).pages.fb.len.words, { min: 3, avg: 3, median: 3, max: 3 });
// best times: Sunday 9 and Tuesday 6.30 pm for Facebook, Saturday 11 and Thursday 7 pm for Instagram
assert.deepEqual(L.pages.fb.best.map(b => [b.dow, b.time]), [[0, '09:00'], [2, '18:30']]);
assert.deepEqual(L.pages.ig.best.map(b => [b.dow, b.time]), [[6, '11:00'], [4, '19:00']]);
assert.equal(S.clock('18:30'), '6:30 pm'); assert.equal(S.clock('09:00'), '9 am'); assert.equal(S.clock('12:00'), '12 pm');
// drafts in the style
const D = S.draftsFor(L, 10, 0);
assert.equal(D.length, 10); assert.equal(D.filter(d => d.page === 'fb').length, 5);
D.forEach(d => { const own = S.words(d.caption).length; assert(own <= L.pages[d.page].len.words.max, d.id); assert.equal(d.tags.length, L.pages[d.page].tags.perPost); assert(d.brief.length > 20 && d.status === 'draft'); assert(!/[;!—–]/.test(d.caption)); });
assert(new Set(D.map(d => d.topic)).size >= 4); assert.equal(new Set(D.map(d => d.caption)).size, 10);
// calendar slotting and approval states
const st = S.createStore({ today: T, profile: L, drafts: D });
const fbs = D.filter(d => d.page === 'fb'), igs = D.filter(d => d.page === 'ig');
assert.deepEqual(st.approve(fbs[0].id), { date: '2026-12-06', time: '09:00', best: true });   // next Sunday
assert.deepEqual(st.approve(fbs[1].id), { date: '2026-12-08', time: '18:30', best: true });   // next Tuesday
assert.deepEqual(st.approve(igs[0].id), { date: '2026-12-03', time: '19:00', best: true });   // Thursday comes first
assert.deepEqual(st.approve(igs[1].id), { date: '2026-12-05', time: '11:00', best: true });
assert.equal(st.approve(fbs[0].id), null);                                                       // already approved
assert.equal(st.approve(fbs[2].id).date, '2026-12-13'); assert.equal(st.approve(fbs[3].id).date, '2026-12-15');
const full = st.approve(fbs[4].id); assert.equal(full.best, false); assert.equal(full.date, '2026-12-02');   // best days used up, any free day
assert.equal(st.counts().approved, 7);
const cal = st.calendar(); assert.equal(cal.length, 14); assert.equal(cal[0].date, '2026-12-02'); assert.equal(cal[0].fb.id, fbs[4].id);
assert(cal.every(r => ['fb', 'ig'].every(p => !r[p] || r[p].page === p)));
// reject, undo, edit
assert(st.reject(igs[2].id)); assert.equal(st.reject(igs[2].id), false); assert.equal(st.approve(igs[2].id), null); assert(st.undo(igs[2].id)); assert.equal(st.find(igs[2].id).status, 'draft');
assert(st.undo(fbs[4].id)); assert.equal(st.find(fbs[4].id).slot, null); assert.equal(st.calendar()[0].fb, null);
assert.equal(st.edit(igs[2].id, '   '), false); assert.equal(st.edit(fbs[0].id, 'x'), false);   // approved text is locked
assert(st.edit(igs[2].id, 'Our own words. #bakerylife')); assert(st.find(igs[2].id).edited);
assert.equal(st.edit('nope', 'x'), false);
// trust ramp: nothing is auto until the switch is on, and only after the first week
const s2 = S.createStore({ today: T, profile: L, drafts: D });
D.forEach(d => s2.approve(d.id));
assert(s2.drafts.every(d => s2.mode(d) === 'you')); s2.setAuto(true);
const late = s2.drafts.filter(d => d.slot && d.slot.date > '2026-12-08'), early = s2.drafts.filter(d => d.slot && d.slot.date <= '2026-12-08');
assert(early.length && early.every(d => s2.mode(d) === 'you'));
assert(late.some(d => s2.mode(d) === 'auto')); assert(late.every(d => s2.mode(d) === (s2.trusted(d.topic) ? 'auto' : 'you')));
assert.equal(s2.mode({ slot: null, status: 'draft' }), null);
const s3 = S.createStore({ today: T, profile: L, drafts: D }); s3.setAuto(true); assert.equal(s3.mode(D[0]), null);
console.log('all tests pass');
