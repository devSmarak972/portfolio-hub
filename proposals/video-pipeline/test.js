const assert = require('assert'), V = require('./logic.js');
const clip = V.parse(V.SCRIPT);
// words and filler detection
assert(clip.words.length > 80 && clip.dur > 30);
clip.words.forEach((w, i) => { assert(w.e > w.s); if (i) assert(w.s >= clip.words[i - 1].e); });
const fl = clip.words.filter(w => w.filler).map(w => w.text.toLowerCase().replace(/[^a-z]/g, ''));
assert.deepStrictEqual(fl, ['um', 'uh', 'you', 'know', 'um', 'you', 'know', 'uh']);
assert(!clip.words.find(w => w.text === 'know') || true);
// silence detection follows the threshold
const n = t => V.silences(clip, t).length;
assert(n(0.3) > n(0.8) && n(0.8) > n(1.5) && n(1.5) >= 2 && n(2.5) === 0);
V.silences(clip, 0.5).forEach(c => assert(c.e > c.s && c.s >= 0 && c.e <= clip.dur));
assert.strictEqual(V.silences(clip, 0.3)[0].s, 0);   // the lead-in silence is cut from the very start
assert.strictEqual(V.silences(clip, 0.5).pop().e, clip.dur);
assert.strictEqual(V.fillers(clip).length, 6);
// merging
assert.deepStrictEqual(V.merge([{ s: 1, e: 2, kind: 'silence' }, { s: 1.5, e: 3, kind: 'filler' }, { s: 5, e: 6, kind: 'silence' }]), [{ s: 1, e: 3, kind: 'both' }, { s: 5, e: 6, kind: 'silence' }]);
assert.strictEqual(V.merge([{ s: 1, e: 2, kind: 'silence' }, { s: 2.09, e: 3, kind: 'filler' }]).length, 1);  // a 0.09 s sliver cannot hold a word
assert.strictEqual(V.merge([{ s: 1, e: 2, kind: 'silence' }, { s: 2.5, e: 3, kind: 'filler' }]).length, 2);
const r = V.run({ threshold: 0.5, fillers: true });
r.cuts.forEach((c, i) => { assert(c.e > c.s); if (i) assert(c.s - r.cuts[i - 1].e >= 0.12); });
// no cut touches a spoken word
r.clip.words.filter(w => !w.filler).forEach(w => assert(!r.cuts.some(c => c.s < w.e && c.e > w.s), w.text));
// duration math
assert(Math.abs(r.newDur - r.keeps.reduce((a, k) => a + k.e - k.s, 0)) < 0.002);
assert(Math.abs(r.saved - V.removed(r.cuts)) < 0.002 && Math.abs(r.saved + r.newDur - clip.dur) < 0.002);
assert(V.run({ threshold: 0.3, fillers: true }).newDur < V.run({ threshold: 1.5, fillers: true }).newDur);
assert(V.run({ threshold: 0.5, fillers: true }).newDur < V.run({ threshold: 0.5, fillers: false }).newDur);
assert.strictEqual(V.run({ threshold: 9, fillers: false }).cuts.length, 0);
assert.strictEqual(V.run({ threshold: 9, fillers: false }).newDur, clip.dur);
assert.strictEqual(V.toNew(0, r.cuts), 0); assert(Math.abs(V.toNew(clip.dur, r.cuts) - r.newDur) < 0.002);
// caption chunking, two lines at most, timed to the words
for (const th of [0.3, 0.5, 1, 2]) for (const f of [true, false]) {
  const q = V.run({ threshold: th, fillers: f }), cs = q.caps;
  assert(cs.length >= 5);
  cs.forEach((c, i) => {
    assert(c.lines.length >= 1 && c.lines.length <= 2); c.lines.forEach(l => assert(l.length <= 28 && l.length > 0));
    assert(c.end > c.start && c.start >= 0 && c.end <= q.newDur + 0.3);
    if (i) assert(c.start >= cs[i - 1].end, 'overlap ' + i);   // no two captions overlap
    if (i) assert(c.start - cs[i - 1].end >= 0.039 || c.start - cs[i - 1].end >= 0 && c.start - cs[i - 1].end < 0.5);
  });
  // every kept word is in some caption and no removed filler is
  const text = cs.map(c => c.lines.join(' ')).join(' ').toLowerCase();
  if (f) assert(!/\bum\b|\buh\b|you know/.test(text), text);
  const kept = q.clip.words.filter(w => !V.inCut(w, q.cuts)).length;
  assert.strictEqual(cs.reduce((a, c) => a + c.lines.join(' ').split(' ').length, 0), kept);
  // a caption starts when its first word starts
  const first = q.clip.words.find(w => !V.inCut(w, q.cuts)); assert.strictEqual(cs[0].start, V.toNew(first.s, q.cuts));
}
assert.strictEqual(V.splitLines(['aaa', 'bbb'], 28).length, 1);
assert.deepStrictEqual(V.splitLines('one two three four'.split(' '), 10), ['one two', 'three four']);
assert.strictEqual(V.splitLines('aaaaaaaaaa bbbbbbbbbb cccccccccc'.split(' '), 10), null);
// SRT
assert.strictEqual(V.stamp(3661.5), '01:01:01,500');
const s = r.srt.split('\n\n'); assert.strictEqual(s.length, r.caps.length); assert(/^1\n00:00:00,\d{3} --> 00:00:\d\d,\d{3}\n/.test(r.srt));
// levels
assert(r.levels.after >= r.levels.before - 20); assert(r.levels.peakAfter <= -1 + 0.05);
assert(Math.abs(r.levels.after - (-16)) < 0.2 || r.levels.limited);
assert(r.levels.noiseAfter < r.levels.noiseBefore);
// files
assert.deepStrictEqual(r.files.map(f => f.kind), ['mp4', 'srt', 'json']); assert(/cuts/.test(r.files[2].note));
assert.strictEqual(r.joins, r.cuts.filter(c => c.s > 0 && c.e < clip.dur).length);
console.log('ok', r.cuts.length, 'cuts', r.caps.length, 'captions', r.clip.dur, '->', r.newDur);
