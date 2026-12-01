// Cutting logic on invented sample data. No DOM. This is a simulation of the steps, not a real AI model.
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.VP = factory(); })(this, function () {
  var PAD = 0.12, MERGE = 0.12, FILLER_PAD = 0.03, GAP = 0.07, NOISE = -48, TARGET = -16, CEIL = -1, DENOISE = 12, JOIN_FADE = 0.02;
  // "~1.3" is 1.3 seconds of silence. Everything else is a spoken word.
  var SCRIPT = '~0.4 Hey everyone, welcome back. ~0.7 Um, today I want to show you how I plan my week. ~1.3 So, uh, the first thing I do is open my calendar. ~0.6 You know, the boring one with all the colours. ~0.9 I block out two hours every morning for deep work. ~0.5 Then, um, I add the meetings I can\'t move. ~1.6 After that, you know, I look at what is left. ~0.55 Anything under ten minutes goes on a small list. ~0.8 Uh, I do that list on Friday afternoon. ~2.1 That is the whole system. ~0.6 Try it for one week and tell me how it goes. ~0.9';

  function r3(x) { return Math.round(x * 1000) / 1000; }
  function bare(t) { return t.toLowerCase().replace(/[^a-z']/g, ''); }

  // words with start and end in seconds, and a made-up loudness in dB. Silence lengths are kept in gaps.
  function parse(script) {
    var t = 0, words = [], n = 0, tok = script.trim().split(/\s+/);
    tok.forEach(function (k) {
      if (k[0] === '~') { t += parseFloat(k.slice(1)); return; }
      var len = Math.min(0.62, 0.16 + 0.04 * bare(k).length), w = { i: n, text: k, s: r3(t), e: r3(t + len), db: -27 + ((n * 5) % 11), filler: false };
      words.push(w); t += len + GAP; n++;
    });
    var dur = r3(t - GAP + 0.9);
    markFillers(words);
    return { words: words, dur: dur };
  }
  function markFillers(words) {
    words.forEach(function (w, i) {
      var b = bare(w.text), nx = words[i + 1], pv = words[i - 1];
      if (b === 'um' || b === 'uh') w.filler = true;
      if (b === 'you' && nx && bare(nx.text) === 'know') { w.filler = nx.filler = true; w.pair = i; nx.pair = i; }
    });
  }
  // gaps between words (and before the first, after the last) longer than the threshold
  function silences(clip, threshold) {
    var out = [], w = clip.words, prev = 0;
    for (var i = 0; i <= w.length; i++) {
      var end = i < w.length ? w[i].s : clip.dur, g = r3(end - prev);
      if (g > threshold && g > 2 * PAD + 0.05) out.push({ s: r3(i === 0 ? 0 : prev + PAD), e: r3(i === w.length ? clip.dur : end - PAD), kind: 'silence' });
      if (i < w.length) prev = w[i].e;
    }
    return out;
  }
  function fillers(clip) {
    var out = [], w = clip.words;
    for (var i = 0; i < w.length; i++) {
      if (!w[i].filler) continue;
      var j = i; if (w[i].pair === i && w[i + 1] && w[i + 1].pair === i) j = i + 1;
      out.push({ s: r3(w[i].s - FILLER_PAD), e: r3(w[j].e + FILLER_PAD), kind: 'filler' }); i = j;
    }
    return out;
  }
  // overlapping cuts, or cuts that leave a sliver too short to hold a word, become one cut
  function merge(cuts) {
    var a = cuts.slice().sort(function (x, y) { return x.s - y.s; }), out = [];
    a.forEach(function (c) {
      var l = out[out.length - 1];
      if (l && c.s - l.e < MERGE) { l.e = r3(Math.max(l.e, c.e)); if (l.kind !== c.kind) l.kind = 'both'; }
      else out.push({ s: c.s, e: c.e, kind: c.kind });
    });
    return out;
  }
  function cutList(clip, opt) {
    var list = silences(clip, opt.threshold);
    if (opt.fillers) list = list.concat(fillers(clip));
    return merge(list);
  }
  function keeps(cuts, dur) {
    var out = [], p = 0;
    cuts.forEach(function (c) { if (c.s > p) out.push({ s: p, e: c.s }); p = c.e; });
    if (p < dur) out.push({ s: p, e: dur });
    return out;
  }
  function removed(cuts) { return r3(cuts.reduce(function (a, c) { return a + c.e - c.s; }, 0)); }
  // time on the original clip to time on the cut clip
  function toNew(t, cuts) {
    var cut = 0;
    for (var i = 0; i < cuts.length; i++) { var c = cuts[i]; if (t >= c.e) cut += c.e - c.s; else if (t > c.s) cut += t - c.s; }
    return r3(t - cut);
  }
  function inCut(w, cuts) { var m = (w.s + w.e) / 2; return cuts.some(function (c) { return m >= c.s && m <= c.e; }); }

  // two lines of at most max characters, balanced. Null when the words do not fit.
  function splitLines(ws, max) {
    var txt = ws.join(' ');
    if (txt.length <= max) return [txt];
    var best = null;
    for (var k = 1; k < ws.length; k++) {
      var a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' ');
      if (a.length <= max && b.length <= max && (!best || Math.max(a.length, b.length) < best.m)) best = { l: [a, b], m: Math.max(a.length, b.length) };
    }
    return best && best.l;
  }
  function captions(clip, cuts, opt) {
    opt = opt || {}; var max = opt.maxChars || 28, maxLen = opt.maxSecs || 4, gapBreak = opt.gapBreak || 0.5, hold = 0.2, minLen = 0.7, space = 0.04;
    var ws = clip.words.filter(function (w) { return !inCut(w, cuts); }).map(function (w) { return { text: w.text, s: toNew(w.s, cuts), e: toNew(w.e, cuts) }; });
    var chunks = [], cur = null;
    ws.forEach(function (w) {
      if (cur) {
        var tryW = cur.w.concat(w.text), last = cur.src[cur.src.length - 1];
        var brk = /[.?!]$/.test(last.text) || w.s - last.e > gapBreak || w.e - cur.src[0].s > maxLen || !splitLines(tryW, max);
        if (!brk) { cur.w = tryW; cur.src.push(w); return; }
        chunks.push(cur);
      }
      cur = { w: [w.text], src: [w] };
    });
    if (cur) chunks.push(cur);
    var out = chunks.map(function (c) { return { start: c.src[0].s, end: r3(c.src[c.src.length - 1].e + hold), lines: splitLines(c.w, max) || [c.w.join(' ')] }; });
    out.forEach(function (c, i) {
      var nx = out[i + 1], limit = nx ? nx.start - space : Infinity;
      c.end = r3(Math.min(c.end, limit));
      if (c.end - c.start < minLen) c.end = r3(Math.min(c.start + minLen, limit));
      if (c.end <= c.start) c.end = r3(c.start + 0.1);
    });
    return out;
  }
  function stamp(t) {
    var ms = Math.round(t * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, x = ms % 1000, p = function (n, l) { return ('000' + n).slice(-l); };
    return p(h, 2) + ':' + p(m, 2) + ':' + p(s, 2) + ',' + p(x, 3);
  }
  function srt(caps) { return caps.map(function (c, i) { return (i + 1) + '\n' + stamp(c.start) + ' --> ' + stamp(c.end) + '\n' + c.lines.join('\n'); }).join('\n\n') + '\n'; }
  function clock(t) { var s = Math.round(t * 10) / 10, m = Math.floor(s / 60); return m + ':' + ('0' + (s - m * 60).toFixed(1)).slice(-4); }

  function power(list) { return 10 * Math.log10(list.reduce(function (a, d) { return a + Math.pow(10, d / 10); }, 0) / list.length); }
  // average speech level of the kept words, brought to the target without letting peaks pass the ceiling
  function levels(clip, cuts) {
    var kept = clip.words.filter(function (w) { return !inCut(w, cuts); }), avg = power(kept.map(function (w) { return w.db; })), peak = Math.max.apply(null, kept.map(function (w) { return w.db + 8; }));
    var gain = TARGET - avg, limited = false;
    if (peak + gain > CEIL) { gain = CEIL - peak; limited = true; }
    var r1 = function (x) { return Math.round(x * 10) / 10; };
    return { before: r1(avg), after: r1(avg + gain), gain: r1(gain), peakBefore: r1(peak), peakAfter: r1(peak + gain), limited: limited, target: TARGET, ceiling: CEIL,
      noiseBefore: NOISE, noiseAfter: r1(NOISE + gain - DENOISE) };
  }
  function files(base, newDur, caps, cuts) {
    var mb = Math.round(newDur * 8 / 8 * 10) / 10;   // 8 Mbps video, rough
    return [
      { name: base + '_final.mp4', kind: 'mp4', note: 'H.264, original resolution, ' + clock(newDur) + ', about ' + mb + ' MB' },
      { name: base + '_final.srt', kind: 'srt', note: caps.length + ' captions, two lines at most' },
      { name: base + '_project.json', kind: 'json', note: cuts.length + ' cuts, caption style and audio settings for later tweaks' }
    ];
  }
  function run(opt) {
    opt = { threshold: opt.threshold == null ? 0.5 : opt.threshold, fillers: opt.fillers !== false };
    var clip = parse(SCRIPT), cuts = cutList(clip, opt), caps = captions(clip, cuts), newDur = r3(clip.dur - removed(cuts)), n = { silence: 0, filler: 0, both: 0 };
    cuts.forEach(function (c) { n[c.kind]++; });
    var spoken = clip.words.filter(function (w) { return w.filler; }).length;
    return { clip: clip, cuts: cuts, keeps: keeps(cuts, clip.dur), caps: caps, srt: srt(caps), newDur: newDur, saved: r3(clip.dur - newDur), pct: Math.round((clip.dur - newDur) / clip.dur * 100),
      kinds: n, fillerWords: opt.fillers ? spoken : 0, joins: cuts.filter(function (c) { return c.s > 0 && c.e < clip.dur; }).length, levels: levels(clip, cuts), files: files('sample_clip', newDur, caps, cuts), opt: opt };
  }
  return { SCRIPT: SCRIPT, PAD: PAD, JOIN_FADE: JOIN_FADE, parse: parse, silences: silences, fillers: fillers, merge: merge, cutList: cutList, keeps: keeps, removed: removed, toNew: toNew, inCut: inCut,
    splitLines: splitLines, captions: captions, stamp: stamp, srt: srt, clock: clock, levels: levels, files: files, run: run };
});
