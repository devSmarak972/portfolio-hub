// No DOM in here. Loaded by the page as a plain script and by test.js in node.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.SA = make(); })(this, function () {
  // All sample data. A sample bakery that does not exist. In a real build these rows come from the client's own Facebook Page and Instagram account.
  var P = function (page, date, time, likes, comments, text) { return { id: page + date.slice(5), page: page, date: date, time: time, likes: likes, comments: comments, text: text }; };
  var POSTS = [
    P('fb', '2026-10-18', '09:00', 88, 9, 'Sunday loaf is out of the oven. Crust still crackling. Who is coming by before noon? 🥐'),
    P('fb', '2026-10-20', '18:30', 61, 6, 'Tonight\'s bake is the walnut rye. Do you like it toasted or plain? Tell us below.'),
    P('fb', '2026-11-01', '09:00', 96, 11, 'New month, new croissant batch. Butter folded three times since 4 am. Come hungry.'),
    P('fb', '2026-11-05', '13:00', 24, 2, 'We close early on Saturday for the staff lunch. Order your loaf by noon.'),
    P('fb', '2026-11-10', '18:30', 66, 7, 'The filter coffee at the counter is fresh. Strong, sweet and made in a steel tumbler. Do you take sugar?'),
    P('fb', '2026-11-15', '09:00', 104, 12, 'Meet Rina, who shapes every sourdough loaf by hand before sunrise. Say hello when you visit.'),
    P('fb', '2026-11-20', '15:00', 19, 1, 'A baking workshop is on the calendar for next month. Seats are limited. Message us to join.'),
    P('fb', '2026-11-24', '18:30', 72, 8, 'Brownies are back on the counter. Dark, fudgy and cut thick. Who wants one with coffee?'),
    P('fb', '2026-11-29', '09:00', 99, 10, 'Fresh sourdough, warm from the oven. Crust first, then the soft middle. What do you spread on yours? #freshbread'),
    P('ig', '2026-10-17', '11:00', 214, 15, 'Fresh loaves lined up for Saturday. Crust, crumb and a little flour on the board. #sourdough #freshbread #bakerylife #weekendbake #handmade'),
    P('ig', '2026-10-22', '19:00', 152, 10, 'Last tray of croissants for tonight. Butter, layers, patience. Which one is yours? #croissant #pastry #bakerylife #evenings'),
    P('ig', '2026-10-31', '11:00', 236, 18, 'Saturday morning rush. Fresh bread, warm pastry and filter coffee. Come say hello. #freshbread #filtercoffee #bakerylife #weekendbake #pastry'),
    P('ig', '2026-11-02', '08:00', 58, 3, 'Back in the kitchen at 4 am. Dough waits for no one. #behindthescenes #sourdough'),
    P('ig', '2026-11-12', '19:00', 171, 13, 'Evening treat time. Brownie, croissant or both. Pick one and tell us. #pastry #brownie #bakerylife #evenings'),
    P('ig', '2026-11-14', '11:00', 249, 19, 'Look at that crumb. Fresh sourdough, sliced for you. #sourdough #crumbshot #freshbread #bakerylife #weekendbake'),
    P('ig', '2026-11-18', '14:00', 63, 4, 'A quiet afternoon and a long coffee. Filter coffee and a warm bun. #filtercoffee #coffeetime'),
    P('ig', '2026-11-26', '19:00', 188, 14, 'Tonight\'s walnut brownies are cut thick. Warm, dark and a little sticky. Who wants first pick? #brownie #pastry #bakerylife #evenings #dessert'),
    P('ig', '2026-11-28', '11:00', 226, 17, 'Saturday sourdough is ready. Crust you can hear, middle you can squish. Which loaf are you taking home? #sourdough #freshbread #bakerylife #weekendbake')
  ];
  var TOPICS = [
    { key: 'bread', label: 'bread and sourdough', kw: ['sourdough', 'loaf', 'loaves', 'bread', 'crust', 'crumb', 'rye'] },
    { key: 'pastry', label: 'pastry and sweets', kw: ['croissant', 'croissants', 'pastry', 'brownie', 'brownies', 'cake', 'bun', 'buns'] },
    { key: 'coffee', label: 'coffee', kw: ['coffee', 'filter', 'latte', 'chai'] },
    { key: 'people', label: 'people and the kitchen', kw: ['behind', 'meet', 'kitchen', 'staff', 'team', 'shapes'] },
    { key: 'events', label: 'workshops and notices', kw: ['workshop', 'class', 'seats', 'close', 'closed', 'calendar'] }
  ];
  var STOP = /^(that|this|with|from|your|have|will|they|them|then|when|what|who|which|where|about|into|just|come|back|made|every|before|since|tonight|tonights|there|here|were|been|says|said|like|more|some|than|also|only|each|over|next|first|last|still|little|long|dough|waits|wait|says|tell|pick|visit|join|message|below|noon|says)$/;
  var SENSE = ['fresh', 'warm', 'dark', 'thick', 'sticky', 'crisp', 'soft', 'strong', 'sweet', 'fudgy', 'butter', 'crackling'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function utc(iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function dow(iso) { return new Date(utc(iso)).getUTCDay(); }
  function addDays(iso, n) { var d = new Date(utc(iso) + n * 864e5); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
  function dayLabel(iso) { return DAYS[dow(iso)] + ' ' + (+iso.slice(8)) + ' ' + MONTHS[+iso.slice(5, 7) - 1]; }
  function words(t) { return t.replace(/#\w+/g, ' ').toLowerCase().replace(/[^a-z0-9' ]/g, ' ').split(/\s+/).filter(Boolean); }
  function sentences(t) { return t.replace(/#\w+/g, ' ').split(/[.?]+/).map(function (s) { return s.trim(); }).filter(Boolean); }
  function tagsOf(t) { return (t.match(/#\w+/g) || []).map(function (x) { return x.toLowerCase(); }); }
  function eng(p) { return p.likes + 3 * p.comments; }
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function round1(n) { return Math.round(n * 10) / 10; }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function tally(list) { var m = {}; list.forEach(function (k) { m[k] = (m[k] || 0) + 1; }); return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }); }
  function hasEmoji(t) { return /[☀-➿\uD83C-\uD83E]/.test(t); }
  function clock(t) { var h = +t.slice(0, 2), m = t.slice(3); return (h % 12 || 12) + (m === '00' ? '' : ':' + m) + (h < 12 ? ' am' : ' pm'); }

  function lengthStats(posts) {
    var w = posts.map(function (p) { return words(p.text).length; }), c = posts.map(function (p) { return p.text.replace(/#\w+/g, '').trim().length; });
    return { words: { min: Math.min.apply(0, w), avg: round1(avg(w)), median: median(w), max: Math.max.apply(0, w) }, chars: { min: Math.min.apply(0, c), avg: Math.round(avg(c)), median: median(c), max: Math.max.apply(0, c) } };
  }
  // the best slots: weekday plus hour, ranked by the average of likes and three times comments
  function bestTimes(posts, top) {
    var g = {};
    posts.forEach(function (p) { var k = dow(p.date) + '-' + p.time.slice(0, 2); (g[k] = g[k] || []).push(p); });
    return Object.keys(g).map(function (k) {
      var ps = g[k], b = ps.slice().sort(function (x, y) { return eng(y) - eng(x); })[0];
      return { dow: dow(ps[0].date), hour: +ps[0].time.slice(0, 2), time: b.time, score: Math.round(avg(ps.map(eng))), n: ps.length };
    }).sort(function (a, b) { return b.score - a.score || a.dow - b.dow; }).slice(0, top || 2);
  }
  function pageStats(posts) {
    var tags = [].concat.apply([], posts.map(function (p) { return tagsOf(p.text); }));
    return {
      n: posts.length, len: lengthStats(posts), best: bestTimes(posts, 2), avgEng: Math.round(avg(posts.map(eng))),
      tags: { top: tally(tags).slice(0, 5), perPost: Math.round(tags.length / posts.length) }
    };
  }
  function toneOf(posts) {
    var n = posts.length, sl = [].concat.apply([], posts.map(function (p) { return sentences(p.text).map(function (s) { return s.split(/\s+/).length; }); })), asl = avg(sl);
    var q = posts.filter(function (p) { return p.text.indexOf('?') >= 0; }).length / n, you = posts.filter(function (p) { return /\b(you|your|yours|us|we)\b/i.test(p.text); }).length / n;
    var em = posts.filter(function (p) { return hasEmoji(p.text); }).length / n, ws = [].concat.apply([], posts.map(function (p) { return Array.from(new Set(words(p.text))); }));
    var sense = ws.filter(function (w) { return SENSE.indexOf(w) >= 0; }).length / n, labels = [];
    if (asl <= 8) labels.push({ label: 'short sentences', why: 'average sentence is ' + round1(asl) + ' words' });
    if (q >= 0.4) labels.push({ label: 'asks a question', why: Math.round(q * 100) + ' in 100 posts end by asking' });
    if (you >= 0.3) labels.push({ label: 'talks to the reader', why: Math.round(you * 100) + ' in 100 posts say you, we or us' });
    labels.push(em < 0.15 ? { label: 'almost no emoji', why: Math.round(em * 100) + ' in 100 posts use one' } : { label: 'some emoji', why: Math.round(em * 100) + ' in 100 posts use one' });
    if (sense >= 1) labels.push({ label: 'describes taste and texture', why: round1(sense) + ' sensory words per post' });
    var top = tally(ws.filter(function (w) { return w.length >= 4 && !STOP.test(w); })).slice(0, 8);
    return { labels: labels, words: top, avgSentence: round1(asl), questionRate: q, emojiRate: em, senseWords: top.map(function (x) { return x[0]; }).filter(function (w) { return SENSE.indexOf(w) >= 0; }) };
  }
  function topicsOf(posts) {
    return TOPICS.map(function (t) {
      var ps = posts.filter(function (p) { var w = words(p.text); return t.kw.some(function (k) { return w.indexOf(k) >= 0; }); });
      return { key: t.key, label: t.label, n: ps.length, share: Math.round(ps.length / posts.length * 100), avgEng: Math.round(avg(ps.map(eng))) };
    }).filter(function (t) { return t.n > 0; }).sort(function (a, b) { return b.n - a.n || b.avgEng - a.avgEng; });
  }
  function learn(posts) {
    var fb = posts.filter(function (p) { return p.page === 'fb'; }), ig = posts.filter(function (p) { return p.page === 'ig'; });
    return { count: posts.length, tone: toneOf(posts), topics: topicsOf(posts), pages: { fb: pageStats(fb), ig: pageStats(ig) } };
  }

  // template drafts in the learned style. Labelled sample, no AI call.
  var LINE = {
    bread: ['Saturday sourdough is out of the oven.', 'The new loaf is on the board.', 'Crust first, then the middle.'],
    pastry: ['The croissant tray is full again.', 'Brownies are cut thick today.', 'A fresh batch of buns came out at noon.'],
    coffee: ['The filter coffee is on at the counter.', 'A strong cup is ready for you.', 'Coffee is fresh and the steel tumblers are out.'],
    people: ['Meet the hands that shape every loaf.', 'It is 4 am in the kitchen and the ovens are on.', 'Our team packs your orders before sunrise.'],
    events: ['A baking class is coming up.', 'Seats are limited for the next workshop.', 'A small workshop is on next month.']
  };
  var ASK = ['Which one are you taking home?', 'Who wants first pick?', 'What do you pair it with?', 'Tell us below.'], ASK_NEWS = ['Message us to save a seat.', 'Tell us if you are in.', 'Say hello when you visit.'];
  var BRIEF = { bread: 'A loaf on a floured board with the crumb showing', pastry: 'A tray of pastry in a row, one cut open', coffee: 'A steel tumbler of filter coffee beside a warm bun', people: 'A baker\'s hands shaping dough, face out of frame', events: 'A table laid for a class with flour, bowls and aprons' };
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function draftsFor(profile, count, seed) {
    var out = [], tops = profile.topics.slice(0, 5);
    for (var i = 0; i < count; i++) {
      var page = i % 2 ? 'ig' : 'fb', ps = profile.pages[page], t = tops[(i + (seed || 0)) % tops.length], v = Math.floor(i / tops.length + i / 2) % 3, sense = profile.tone.senseWords;
      var parts = [LINE[t.key][v]];
      if (sense.length > 1 && /^(bread|pastry|coffee)$/.test(t.key)) parts.push(cap(sense[i % sense.length]) + ' and ' + sense[(i + 1) % sense.length] + '.');
      parts.push(/^(events|people)$/.test(t.key) ? ASK_NEWS[(i + v) % 3] : profile.tone.questionRate >= 0.4 ? ASK[(i + v) % ASK.length] : 'Come by and see.');
      while (parts.length > 1 && words(parts.join(' ')).length > ps.len.words.max) parts.splice(parts.length - 2, 1);
      var all = ps.tags.top.map(function (x) { return x[0]; }), pick = all.filter(function (g) { return t.key === 'bread' ? /sour|bread/.test(g) : t.key === 'pastry' ? /pastry|brownie|croissant/.test(g) : t.key === 'coffee' ? /coffee/.test(g) : false; }).concat(all.filter(function (g) { return /bakerylife/.test(g); }));
      var tags = Array.from(new Set(pick.concat(all))).slice(0, ps.tags.perPost);
      out.push({ id: 'd' + (i + 1), page: page, topic: t.key, topicLabel: t.label, caption: parts.join(' ') + (tags.length ? ' ' + tags.join(' ') : ''), tags: tags,
        brief: BRIEF[t.key] + '. Natural light, no text on the image, ' + (page === 'ig' ? 'portrait crop' : 'landscape crop') + '.', status: 'draft', edited: false, slot: null });
    }
    return out;
  }

  // the calendar. One post per page per day. Approved drafts take the earliest free best slot, then any free day at the best hour.
  function createStore(o) {
    var today = o.today, profile = o.profile, drafts = o.drafts.map(function (d) { return Object.assign({}, d); }), auto = false, first = null, DAYSN = 14;
    function find(id) { return drafts.filter(function (d) { return d.id === id; })[0]; }
    function taken(page, date, skip) { return drafts.some(function (d) { return d !== skip && d.slot && d.page === page && d.slot.date === date; }); }
    function slotFor(d) {
      var best = profile.pages[d.page].best, i, j, date;
      for (i = 1; i <= DAYSN; i++) { date = addDays(today, i); for (j = 0; j < best.length; j++) if (best[j].dow === dow(date) && !taken(d.page, date, d)) return { date: date, time: best[j].time, best: true }; }
      for (i = 1; i <= DAYSN; i++) { date = addDays(today, i); if (!taken(d.page, date, d)) return { date: date, time: best[0].time, best: false }; }
      return null;
    }
    var S = {
      drafts: drafts, find: find,
      approve: function (id) { var d = find(id); if (!d || d.status !== 'draft') return null; var s = slotFor(d); if (!s) return null; d.slot = s; d.status = 'approved'; if (!first) first = today; return s; },
      reject: function (id) { var d = find(id); if (!d || d.status !== 'draft') return false; d.status = 'rejected'; return true; },
      undo: function (id) { var d = find(id); if (!d || d.status === 'draft') return false; d.status = 'draft'; d.slot = null; return true; },
      edit: function (id, text) { var d = find(id), t = String(text).trim(); if (!d || d.status !== 'draft' || !t || t.length > 2200) return false; if (t !== d.caption) { d.caption = t; d.edited = true; } return true; },
      setAuto: function (on) { auto = !!on; }, auto: function () { return auto; },
      counts: function () { var c = { draft: 0, approved: 0, rejected: 0 }; drafts.forEach(function (d) { c[d.status]++; }); return c; },
      // a topic earns trust after two approvals you did not edit and no rejection
      trusted: function (topic) { var a = drafts.filter(function (d) { return d.topic === topic; }); return a.filter(function (d) { return d.status === 'approved' && !d.edited; }).length >= 2 && !a.some(function (d) { return d.status === 'rejected'; }); },
      // who sends this post: you approve in week one, and later only when the switch is on and the topic is trusted
      mode: function (d) {
        if (!d.slot || d.status !== 'approved') return null;
        return auto && first && d.slot.date > addDays(first, 7) && S.trusted(d.topic) ? 'auto' : 'you';
      },
      calendar: function () {
        var rows = [], i;
        for (i = 1; i <= DAYSN; i++) {
          var date = addDays(today, i), r = { date: date, label: dayLabel(date), week: i > 7 ? 2 : 1 };
          ['fb', 'ig'].forEach(function (p) { r[p] = drafts.filter(function (d) { return d.page === p && d.slot && d.slot.date === date; })[0] || null; r[p + 'Best'] = profile.pages[p].best.some(function (b) { return b.dow === dow(date); }); });
          rows.push(r);
        }
        return rows;
      }
    };
    return S;
  }
  return { POSTS: POSTS, learn: learn, draftsFor: draftsFor, createStore: createStore, dow: dow, addDays: addDays, dayLabel: dayLabel, clock: clock, eng: eng, words: words, DAYS_LONG: DAYS_LONG };
});
