// Content is always in the page. Motion only moves, draws or lights things, so a failed CDN or reduced motion costs nothing.
window.P = (function () {
  var root = document.documentElement, motion = !matchMedia('(prefers-reduced-motion: reduce)').matches && !!window.gsap && !!window.ScrollTrigger;
  var small = innerWidth < 760;
  if (motion) {
    root.classList.add('motion');
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    if (window.Lenis) {
      var lenis = new Lenis({ lerp: 0.11 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    }
    document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
    // Opening an answer changes the page height, so later triggers need new positions.
    document.querySelectorAll('details').forEach(function (d) { d.addEventListener('toggle', function () { ScrollTrigger.refresh(); }); });
  }
  var P = {
    motion: motion, small: small,
    $: function (s, r) { return (r || document).querySelector(s); },
    $$: function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); },
    // text only, so nothing a visitor types can become markup
    el: function (tag, cls, text, parent) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      if (parent) parent.appendChild(e);
      return e;
    },
    num: function (n) { return Math.round(n).toLocaleString('en-IN'); },
    // a pinned, scrubbed scene. Phones, and screens too short to hold the section, scrub it as it passes instead. Reading text never takes part
    pin: function (sel, len, build) {
      if (!motion) return null;
      var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: small || P.$(sel).offsetHeight > innerHeight + 2
        ? { trigger: sel, start: 'top 75%', end: 'bottom 45%', scrub: 0.5 }
        : { trigger: sel, start: 'top top', end: '+=' + len * 100 + '%', pin: true, scrub: 0.5, anticipatePin: 1 } });
      build(tl);
      tl.to({}, { duration: tl.duration() * 0.14 }); // rest on the finished state
      return tl;
    },
    // a sticky scene beside a list that scrolls normally
    follow: function (sel, build) {
      if (!motion) return null;
      var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: small
        ? { trigger: sel + ' .hole', start: 'top 85%', end: 'bottom 5%', scrub: 0.5 }
        : { trigger: sel, start: 'top 40%', end: 'bottom 90%', scrub: 0.5 } });
      build(tl); return tl;
    },
    // large headings settle in place within 400 ms of arriving, whatever the scroll does
    title: function (sel, vars) {
      if (!motion) return;
      P.$$(sel).forEach(function (e) { gsap.from(e, Object.assign({ duration: 0.38, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 99%' } }, vars)); });
    },
    // drawn decoration tied to the scroll
    deco: function (sel, from, to) {
      if (!motion) return;
      P.$$(sel).forEach(function (e) { gsap.fromTo(e, from, Object.assign({ ease: 'none', scrollTrigger: { trigger: e.closest('section'), start: 'top bottom', end: 'bottom top', scrub: 0.4 } }, to)); });
    },
    // Each window (.win) holds a .hole, the place on the page where its object should sit.
    // Returns the visible windows with a weight, and the weighted hole: centre in -1..1 and size in screens.
    hole: function () {
      var w = innerWidth, h = innerHeight, sum = 0, o = { x: 0, y: 0, fw: 0, fh: 0, k: {} };
      (P._wins = P._wins || P.$$('.win')).forEach(function (win) {
        var r = win.getBoundingClientRect(), q = P.$('.hole', win);
        if (r.bottom < 0 || r.top > h || !q) return;
        // weight by how much of the hole itself shows, so the object never drifts under the words
        var b = q.getBoundingClientRect(), v = Math.max(0.5, Math.min(b.bottom, h) - Math.max(b.top, 0)); sum += v; o.k[win.dataset.w] = v;
        o.x += v * ((b.left + b.width / 2) / w * 2 - 1);
        o.y += v * Math.max(-1.6, Math.min(1.6, 1 - (b.top + b.height / 2) / h * 2));
        o.fw += v * b.width / w; o.fh += v * b.height / h;
      });
      if (sum) { o.x /= sum; o.y /= sum; o.fw /= sum; o.fh /= sum; for (var n in o.k) o.k[n] /= sum; }
      else { o.fw = 0.6; o.fh = 0.6; }
      return o;
    },
    // the page closes its scene gaps whenever no scene is running
    live: function (on) {
      if (root.classList.contains('live') === on) return;
      root.classList.toggle('live', on);
      if (motion) ScrollTrigger.refresh();
    },
    // draw while a window is on screen. lower() is called when a machine cannot keep up
    run: function (draw, lower) {
      draw(3);
      if (!motion) { addEventListener('scroll', function () { draw(3); }, { passive: true }); addEventListener('resize', function () { draw(3); }); return; }
      var slow = 0, last = 0, wins = P.$$('.win');
      gsap.ticker.add(function (t) {
        var dt = t - last; last = t;
        if (document.hidden || !wins.some(function (w) { var r = w.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; })) return;
        draw(t);
        slow = dt > 0.032 && dt < 0.4 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 45) { slow = 0; lower(); }
      });
    },
    // blend per-window camera and scene values by how much of each window is on screen
    blend: function (states, k) {
      var out = {}, first = true;
      for (var n in k) if (states[n]) for (var p in states[n]) out[p] = (out[p] || 0) + states[n][p] * k[n];
      for (var z in out) { first = false; break; }
      return first ? Object.assign({}, states[Object.keys(states)[0]]) : out;
    }
  };
  return P;
})();
