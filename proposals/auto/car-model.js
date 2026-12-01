/* Geometry for the studio car. Everything is lofted from a few hand-set curves. Units are metres, x points to the nose, y up, z to the right side. */

export const WHEELS = [[1.38, 0.345], [-1.36, 0.345]];
export const NOSE = 2.28, TAIL = -2.24;

// monotone cubic through sorted [x, y] keys
function keyed(keys) {
  const n = keys.length, m = [];
  const s = keys.slice(1).map((k, i) => (k[1] - keys[i][1]) / (k[0] - keys[i][0]));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(s[0]);
    else if (i === n - 1) m.push(s[n - 2]);
    else m.push(s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]));
  }
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * keys[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * keys[i + 1][1] + (t3 - t2) * h * m[i + 1];
  };
}

// the same curve blurred along x: curvature stays continuous, so highlights do not kink
function curve(keys, soft = .09) {
  const raw = keyed(keys), a = keys[0][0], b = keys[keys.length - 1][0], n = 480, t = new Float64Array(n + 3);
  for (let i = -1; i <= n + 1; i++) {
    const x = a + (b - a) * i / n, r = Math.min(soft, Math.max(.004, Math.min(x - a, b - x) * .6));
    let s = 0, w = 0;
    for (let k = -6; k <= 6; k++) { const g = Math.exp(-k * k / 7); s += g * raw(x + r * k / 3); w += g; }
    t[i + 1] = s / w;
  }
  return (x) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a))) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i;
    const p0 = t[i], p1 = t[i + 1], p2 = t[i + 2], p3 = t[Math.min(i + 3, n + 2)];
    return p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  };
}

const deckY = curve([[-2.24, .87], [-2.16, .945], [-2.0, .985], [-1.6, .99], [-1, .97], [0, .98], [.75, .955], [1.2, .9], [1.7, .815], [2.02, .72], [2.18, .63], [2.28, .52]], 0.3);
const shoulderY = curve([[-2.24, .78], [-2.05, .83], [-1.36, .815], [-.5, .755], [.5, .725], [1.38, .70], [1.95, .62], [2.28, .47]], 0.24);
const edgeY = curve([[-2.24, .85], [-2.14, .92], [-1.85, .965], [-1.36, .965], [-.8, .915], [0, .885], [.75, .87], [1.38, .845], [1.75, .785], [2.08, .665], [2.28, .505]], 0.26);
const bottomY = curve([[-2.24, .46], [-2.12, .3], [-1.9, .21], [-1.2, .17], [1.3, .165], [2.0, .15], [2.2, .17], [2.28, .27]]);
const roofY = curve([[-1.98, .88], [-1.84, .965], [-1.3, 1.145], [-.75, 1.275], [-.3, 1.33], [0, 1.332], [.3, 1.29], [.6, 1.16], [1.0, .945], [1.14, .86]]);
const roofW = curve([[-1.98, .55], [-1.4, .7], [-.6, .795], [.2, .81], [.8, .79], [1.14, .74]]);

export function halfWidth(x) {
  const f = x > 0 ? Math.pow(Math.max(0, 1 - Math.pow(x / NOSE, 7)), .46) : Math.pow(Math.max(0, 1 - Math.pow(x / TAIL, 12)), .4);
  const bump = .026 * Math.exp(-Math.pow((x - 1.34) / .62, 2)) + .040 * Math.exp(-Math.pow((x + 1.36) / .66, 2));
  return (.912 + bump) * f;
}

// uniform cubic B-spline, curvature continuous. Runs from the first point to the mirrored centre line.
function bspline(p, t) {
  const n = p.length - 1, i = Math.min(Math.floor(t * n), n - 1), u = t * n - i;
  const a = i ? p[i - 1] : [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]], b = p[i], c = p[i + 1], d = i + 2 <= n ? p[i + 2] : [p[n - 1][0], -p[n - 1][1]];
  const w0 = (1 - u) ** 3 / 6, w1 = (3 * u ** 3 - 6 * u * u + 4) / 6, w2 = (-3 * u ** 3 + 3 * u * u + 3 * u + 1) / 6, w3 = u ** 3 / 6;
  return [a[0] * w0 + b[0] * w1 + c[0] * w2 + d[0] * w3, a[1] * w0 + b[1] * w1 + c[1] * w2 + d[1] * w3];
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* Lower body surface. v runs from the underside (0) over the shoulder (.5) and the fender crest (.7) to the centre line (1). */
export function bodyPoint(x, v, side) {
  const W = halfWidth(x), yb = bottomY(x), ys = shoulderY(x), ye = edgeY(x), yd = deckY(x);
  const mid = yb + (ys - yb) * .45;
  const p = bspline([
    [yb, W * .5], [yb + .004, W * .95], [yb + (mid - yb) * .5, W * 1.0], [mid, W * 1.004], [ys - (ys - mid) * .34, W * .985],
    [ys + .012, W * 1.022], [ys + (ye - ys) * .66, W * .955], [ye + .012, W * .87], [ye + (yd - ye) * .6 + .006, W * .66], [ye + (yd - ye) * .92, W * .36], [yd, 0]
  ], v);
  const y = p[0], z = p[1];
  // nose leans back away from bumper height, tail tucks in below the ducktail
  let xx = x;
  xx -= .55 * Math.pow(y - .42, 2) * smooth(1.6, 2.28, x) + .25 * Math.max(0, .34 - y) * smooth(1.9, 2.28, x);
  xx += .19 * Math.max(0, .9 - y) * smooth(-1.7, -2.24, x);
  return [xx, y, z * side];
}
// z of the body side at a given height
export function sideZ(x, y) {
  let a = .1, b = .7;
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (bodyPoint(x, m, 1)[1] < y) a = m; else b = m; }
  return bodyPoint(x, a, 1)[2];
}
export const ARCH = .385;
const WHEEL_OUT = WHEELS.map(([x, y]) => sideZ(x, y + .2) - .028); // tyre face sits just inside the arch
export const wheelZ = (k) => WHEEL_OUT[k] - .132;

/* Greenhouse. f runs 0 (belt) to 1 (roof centre). */
export function cabinPoint(x, f, side) {
  const top = roofY(x), base = .80, w = roofW(x), a = f * Math.PI / 2, e = .56;
  const s = Math.pow(Math.sin(a), e), c = Math.pow(Math.cos(a), e);
  const h = top - base;
  const y = base + h * s;
  const z = w * c * (1 - .23 * s * Math.min(1, h / .5));
  const zn = z / .8;
  const bow = -.17 * zn * zn * smooth(-.1, 1, x) + .22 * zn * zn * smooth(-.5, -1.8, x);
  return [x + bow, y, z * side];
}

function grid(nu, nv, fn) {
  const pos = [], idx = [], aux = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const r = fn(i / nu, j / nv);
    pos.push(r.p); aux.push(r.a);
  }
  const at = (i, j) => pos[Math.min(Math.max(i, 0), nu) * (nv + 1) + Math.min(Math.max(j, 0), nv)];
  const nor = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1);
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
    let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(...n) || 1;
    nor.push(n.map((k) => k / l));
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + nv + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  return { pos, nor, aux, idx };
}

export function mesh() { return { v: [], i: [], n: 0 }; }
function add(m, g, mat, flip) {
  const off = m.n;
  g.pos.forEach((p, k) => {
    const n = g.nor[k], s = flip ? -1 : 1, a = g.aux[k];
    m.v.push(p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, mat, a[0], a[1]);
  });
  g.idx.forEach((k) => m.i.push(k + off));
  m.n += g.pos.length;
}
const easeEnds = (t) => .5 - .5 * Math.cos(Math.PI * t);

export const BODY_COLS = 280, BODY_ROWS = 110;
export function bodyX(u) { let t = easeEnds(u); t = t * .75 + easeEnds(t) * .25; return TAIL + .0005 + (NOSE - TAIL - .001) * t; }
export function buildBody() {
  const m = mesh();
  for (const side of [1, -1]) {
    const g = grid(BODY_COLS, BODY_ROWS, (u, v) => {
      const x = bodyX(u);
      const p = bodyPoint(x, v, side); if (u === 0 || u === 1) p[2] = 0; // close the ends
      return { p, a: [v, x] };
    });
    add(m, g, 0, side < 0);
  }
  return m;
}
export function buildCabin() {
  const m = mesh();
  for (const side of [1, -1]) {
    const g = grid(150, 60, (u, f) => {
      const x = -1.97 + 3.1 * u, ff = .004 + .996 * f;
      return { p: cabinPoint(x, ff, side), a: [ff, x] };
    });
    add(m, g, 1, side < 0);
  }
  return m;
}

function lathe(profile, seg, axisZ) {
  return grid(seg, profile.length - 1, (u, t) => {
    const k = Math.min(profile.length - 1, Math.round(t * (profile.length - 1))), a = u * Math.PI * 2;
    const [r, z] = profile[k];
    return { p: axisZ ? [r * Math.cos(a), r * Math.sin(a), z] : [r * Math.cos(a), z, r * Math.sin(a)], a: [t, u] };
  });
}
function box(cx, cy, cz, sx, sy, sz, rot = 0, taper = 1) {
  const g = { pos: [], nor: [], aux: [], idx: [] };
  const c = Math.cos(rot), s = Math.sin(rot);
  const face = (n, u, w) => {
    const o = g.pos.length;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      let p = [0, 1, 2].map((k) => n[k] + u[k] * a + w[k] * b);
      if (p[1] > 0 && taper !== 1) { p[0] *= taper; p[2] *= taper; }
      p = [p[0] * sx, p[1] * sy, p[2] * sz];
      p = [cx + p[0] * c - p[1] * s, cy + p[0] * s + p[1] * c, cz + p[2]];
      g.pos.push(p); g.nor.push([n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]]); g.aux.push([a, b]);
    }
    g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  face([0, 0, 1], [1, 0, 0], [0, 1, 0]); face([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
  face([1, 0, 0], [0, 0, -1], [0, 1, 0]); face([-1, 0, 0], [0, 0, 1], [0, 1, 0]);
  face([0, 1, 0], [1, 0, 0], [0, 0, -1]); face([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  return g;
}
function ellipsoid(cx, cy, cz, rx, ry, rz, pw = 1) {
  const q = (a) => Math.sign(a) * Math.pow(Math.abs(a), pw);
  return grid(28, 18, (u, v) => {
    const a = u * Math.PI * 2, b = (v - .5) * Math.PI;
    return { p: [cx + rx * q(Math.cos(b)) * q(Math.cos(a)), cy + ry * q(Math.sin(b)), cz + rz * q(Math.cos(b)) * q(Math.sin(a))], a: [u, v] };
  });
}
function orient(g, sign) { g.nor = g.nor.map((n) => n.map((k) => k * sign)); return g; }

/* One wheel centred on the origin, outer face at +z. Ten split spokes, machined faces over dark pockets. */
export function buildWheel() {
  const m = mesh();
  const tyre = [[.268, -.12], [.3, -.131], [.326, -.126], [.339, -.112], [.345, -.092], [.345, -.052], [.3385, -.05], [.3385, -.042], [.345, -.04], [.345, .04], [.3385, .042], [.3385, .05], [.345, .052], [.345, .092], [.340, .111], [.328, .124], [.31, .130], [.292, .130], [.276, .127], [.268, .122]];
  add(m, lathe(tyre, 80, true), 2, false);
  add(m, lathe([[.268, .121], [.272, .128], [.266, .131], [.259, .128], [.254, .118], [.247, .08], [.243, 0], [.243, -.12]], 80, true), 3, false);
  add(m, lathe([[.243, -.1], [0, -.1]], 40, true), 4, false);
  add(m, lathe([[.0, .016], [.185, .016], [.19, .01], [.19, -.004]], 64, true), 5, false);
  add(m, lathe([[.0, .03], [.07, .03], [.085, .012]], 40, true), 4, false);
  add(m, lathe([[.0, .098], [.028, .098], [.033, .094], [.034, .086], [.06, .084], [.072, .074], [.078, .05], [.075, .02]], 48, true), 3, false);
  for (let k = 0; k < 5; k++) { // wheel bolts
    const a = k * Math.PI * 2 / 5 + .31, g = lathe([[0, .096], [.0075, .096], [.0085, .082]], 12, true);
    g.pos = g.pos.map((p) => [p[0] + .05 * Math.cos(a), p[1] + .05 * Math.sin(a), p[2]]); add(m, g, 4, false);
  }
  for (let k = 0; k < 10; k++) {
    const base = Math.floor(k / 2) * Math.PI * 2 / 5 + (k % 2 ? 1 : -1) * .12, n = 14;
    const strip = (face) => grid(n, 10, (u, j) => {
      const r = .052 + .2 * u, spread = (k % 2 ? 1 : -1) * .15 * u * u, a = base + spread;
      const w = .0135 + .004 * (1 - u) * (1 - u) + .005 * u ** 4, zf = .082 + .040 * Math.sin(u * 1.5) , d = .05;
      const q = [[-w * .98, -d], [-w, -.006], [-w * .8, 0], [-w * .4, .001], [0, .001], [w * .4, .001], [w * .8, 0], [w, -.006], [w * .98, -d]];
      const t = j * (q.length - 1), i = Math.min(q.length - 2, Math.floor(t)), f = t - i;
      const lw = q[i][0] + (q[i + 1][0] - q[i][0]) * f, lz = q[i][1] + (q[i + 1][1] - q[i][1]) * f;
      const c = Math.cos(a), s = Math.sin(a);
      return { p: [c * r - s * lw, s * r + c * lw, zf + lz], a: [u, Math.abs(lw / w)] };
    });
    add(m, strip(), 3, false);
  }
  return m;
}
/* Parts that do not spin: arches, calipers, mirrors, handles, interior, exhausts. */
export function buildParts() {
  const m = mesh();
  for (const s of [1, -1]) {
    WHEELS.forEach(([wx, wy], k) => {
      // caliper: an arc that grips the disc
      const c0 = wx > 0 ? 2.5 : -.5;
      add(m, grid(16, 10, (u, v) => {
        const a = c0 + u * 1.15, q = [[.118, .045], [.122, .062], [.14, .07], [.175, .07], [.196, .062], [.205, .045], [.205, -.02]];
        const t = v * (q.length - 1), i = Math.min(q.length - 2, Math.floor(t)), f = t - i, e = Math.pow(Math.abs(u * 2 - 1), 6) * .012;
        const r = q[i][0] + (q[i + 1][0] - q[i][0]) * f, z = q[i][1] + (q[i + 1][1] - q[i][1]) * f - e;
        return { p: [wx + r * Math.cos(a), wy + r * Math.sin(a), s * (wheelZ(k) + z)], a: [u, v] };
      }), 6, false);
      // well liner: upper half only, and never wider than the body beside it
      const well = (a, t) => {
        const x = wx + ARCH * 1.004 * Math.cos(a), y = wy + ARCH * 1.004 * Math.sin(a), out = sideZ(Math.max(-2.1, Math.min(2.1, x)), Math.max(.22, y)) - .012;
        return [x, y, s * (.42 + (out - .42) * t)];
      };
      add(m, grid(48, 6, (u, t) => ({ p: well(-.36 + u * (Math.PI + .72), t), a: [0, 0] })), 17, false);
      add(m, grid(48, 1, (u, t) => { const a = -.36 + u * (Math.PI + .72); return { p: [wx + ARCH * t * Math.cos(a), wy + ARCH * t * Math.sin(a), s * .42], a: [0, 0] }; }), 17, false);
      // rolled lip around the opening
      add(m, grid(72, 5, (u, t) => {
        const a = -.06 + u * (Math.PI + .12), q = [[0, .004], [.006, .003], [.008, -.004], [.008, -.018], [.004, -.03], [-.004, -.04]], [dr, dz] = q[Math.round(t * 5)];
        const x = wx + (ARCH - dr) * Math.cos(a), y = wy + (ARCH - dr) * Math.sin(a);
        return { p: [x, y, s * (sideZ(wx + ARCH * Math.cos(a), Math.max(.2, wy + ARCH * Math.sin(a))) + dz)], a: [0, 0] };
      }), 16, false);
    });
    // mirror: housing on a stalk that starts inside the door
    add(m, grid(26, 20, (u, v) => {
      const a = u * Math.PI * 2, b = (v - .5) * Math.PI, q = (k, e) => Math.sign(k) * Math.pow(Math.abs(k), e);
      const cx = q(Math.cos(b), .75) * q(Math.cos(a), .8), cy = q(Math.sin(b), .8), cz = q(Math.cos(b), .75) * q(Math.sin(a), .8);
      return { p: [.70 + (cx > 0 ? .12 : .05) * cx, .985 + .055 * cy * (1 - .25 * Math.max(0, cx)), s * (.945 + .1 * cz - .02 * cx)], a: [u, v] };
    }), 12, false);
    add(m, grid(8, 14, (u, v) => {
      const a = v * Math.PI * 2, x = .66 + .03 * u, y = .90 + .06 * u, z = .70 + .2 * u, r = 1 - .25 * u;
      return { p: [x + .042 * r * Math.cos(a), y + .016 * r * Math.sin(a), s * z], a: [0, 0] };
    }), 4, false);
    add(m, grid(10, 10, (u, v) => { const a = u * Math.PI * 2, r = v; const x = -.28 + .085 * r * Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), .5), y = .742 + .011 * r * Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), .7); return { p: [x, y, s * (sideZ(x, y) + .010 * (1 - r ** 4))], a: [u, v] }; }), 13, false);
    add(m, lathe2([-1.84, .28, s * .5], .05), 3, false);
    // seats
    add(m, ellipsoid(-.18, .62, s * .36, .28, .1, .24, .6), 10, false);
    add(m, rotZ(ellipsoid(0, 0, 0, .08, .36, .23, .6), .28, -.42, .82, s * .36), 10, false);
    add(m, rotZ(ellipsoid(0, 0, 0, .05, .075, .12, .6), .2, -.52, 1.13, s * .36), 10, false);
    add(m, rotZ(ellipsoid(0, 0, 0, .07, .24, .24, .6), .35, -1.1, .82, s * .34), 10, false);
  }
  add(m, ellipsoid(.62, .80, 0, .30, .13, .70, .55), 4, false);
  add(m, ellipsoid(.46, .90, -.36, .10, .05, .17, .5), 4, false);
  for (const s of [1, -1]) { add(m, box(-.42, .62, s * .73, .9, .24, .02), 4, false); add(m, ellipsoid(-.1, .74, s * .755, .42, .03, .035, .6), 10, false); }
  add(m, box(-1.42, .76, 0, .12, .16, .72), 4, false); add(m, box(-1.62, .90, 0, .24, .015, .62), 4, false);
  add(m, ellipsoid(.44, 1.13, 0, .02, .035, .10, .5), 4, false); // rear view mirror
  add(m, ellipsoid(-.1, .60, 0, .5, .12, .09, .5), 4, false);
  // steering wheel, left hand drive
  add(m, grid(36, 12, (u, v) => {
    const a = u * 6.2832, b = v * 6.2832, R = .17 + .014 * Math.cos(b);
    return { p: [.42 + .014 * Math.sin(b) + R * Math.sin(a) * .35, .93 + R * Math.sin(a) * .93, -.36 + R * Math.cos(a)], a: [u, v] };
  }), 4, false);
  add(m, box(.0, .30, 0, 1.9, .06, .74), 4, false);
  add(m, box(-.3, .5, 0, .5, .1, .07), 4, false);
  return m;
}
/* The bay around the car: film rolls on a rack, pad wall, polish cart, masking paper roll, light stands. */
function bayKit(m) {
  const W = 20, Y = 21, K = 22, F = 23, G = 24;
  const cyl = (x, y, z, r, len, axis, mat, seg = 32) => {
    const e = Math.min(.006, r * .12, len * .2), g = lathe([[0, -len / 2], [r - e, -len / 2], [r - e, -len / 2], [r, -len / 2 + e], [r, -len / 2 + e], [r, len / 2 - e], [r, len / 2 - e], [r - e, len / 2], [r - e, len / 2], [0, len / 2]], seg, true);
    const f = axis === 'x' ? (p) => [p[2], p[1], p[0]] : axis === 'y' ? (p) => [p[0], p[2], p[1]] : (p) => p;
    g.pos = g.pos.map((p) => { const q = f(p); return [q[0] + x, q[1] + y, q[2] + z]; }); g.nor = g.nor.map(f);
    add(m, g, mat, false);
  };
  // round foam pad with a soft shoulder and a centre hole, face towards +z
  const pad = (x, y, z, r, mat) => { const g = lathe([[0, .012], [r * .16, .012], [r * .16, .012], [r * .19, .034], [r * .24, .042], [r * .8, .042], [r * .93, .036], [r, .02], [r * .97, .004], [r * .8, 0]], 36, true); g.pos = g.pos.map((p) => [p[0] + x, p[1] + y, p[2] + z]); add(m, g, mat, false); cyl(x, y, z + .006, r * .15, .012, 'z', 4, 16); };
  // spray bottle standing on y
  const bottle = (x, y, z, mat, spray) => {
    const g = lathe([[0, 0], [.045, 0], [.045, 0], [.05, .012], [.05, .15], [.047, .17], [.03, .195], [.017, .21], [.017, .235], [0, .235]], 26, false); g.pos = g.pos.map((p) => [p[0] + x, p[1] + y, p[2] + z]); add(m, g, mat, false);
    const l = lathe([[.0508, .035], [.0508, .125]], 26, false); l.pos = l.pos.map((p) => [p[0] + x, p[1] + y, p[2] + z]); add(m, l, mat === W ? 4 : W, false);
    if (spray) { add(m, box(x, y + .255, z, .016, .02, .016), 4, false); add(m, box(x + .02, y + .275, z, .05, .014, .016), 4, false); add(m, box(x + .04, y + .245, z, .008, .022, .01, .4), 4, false); } else cyl(x, y + .25, z, .02, .03, 'y', 4, 16);
  };
  // a stack of folded towels
  const towels = (x, y, z, n, mats) => { for (let k = 0; k < n; k++) add(m, ellipsoid(x + (k % 2 ? .008 : -.006), y + .024 + k * .045, z, .17, .026, .13, .32), mats[k % mats.length], false); };
  return { cyl, pad, bottle, towels, W, Y, K, F, G };
}
export function buildBay() {
  const m = mesh(), { cyl, pad, bottle, towels, W, Y, K, F, G } = bayKit(m), z = -3.95;
  // film rack, left of the door
  for (const x of [-4.9, -2.9]) add(m, box(x, .95, z, .03, .95, .05), G, false);
  [[1.7, F, .11], [1.32, W, .13], [.94, F, .1], [.56, K, .12]].forEach(([y, mat, r]) => { cyl(-3.9, y, z + .12, r, 1.75, 'x', mat); cyl(-3.9, y, z + .12, .035, 2.0, 'x', G, 16); });
  // pad wall, right
  add(m, box(4.2, 1.5, z - .12, 1.15, .62, .02), G, false);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { pad(3.28 + c * .37, 1.14 + r * .36, z - .09, (c + r) % 4 === 1 ? .10 : .135, (r + c) % 3 ? Y : W); }
  // cart with bottles and folded towels
  for (const y of [.12, .5, .88]) add(m, box(2.45, y, -3.2, .42, .02, .26), G, false);
  for (const dx of [-.4, .4]) for (const dz of [-.24, .24]) { cyl(2.45 + dx, .5, -3.2 + dz, .016, .9, 'y', G, 10); cyl(2.45 + dx, .05, -3.2 + dz, .05, .03, 'z', 4, 14); }
  [[2.12, W], [2.25, F], [2.39, W], [2.52, Y], [2.68, F]].forEach(([x, mat], i) => bottle(x, .90, -3.16 - (i % 2) * .09, mat, i % 3 !== 2));
  towels(2.3, .52, -3.2, 4, [Y, W]); towels(2.66, .52, -3.2, 3, [F, W]); towels(2.5, .14, -3.2, 2, [W, Y]);
  // paper roll on its stand
  cyl(-1.75, .52, -3.4, .12, .95, 'y', K); cyl(-1.75, .52, -3.4, .02, 1.15, 'y', G, 12); add(m, box(-1.75, .03, -3.4, .2, .02, .2), G, false);
  add(m, box(-1.6, .52, -3.28, .004, .44, .1, 0), K, false);
  return m;
}
function shift(g, x, y, z, s) { g.pos = g.pos.map((p) => [p[0] + x, p[1] + y, p[2] * s + z]); g.nor = g.nor.map((n) => [-n[0], -n[1], n[2]]); return g; }
function rotZ(g, a, x, y, z) {
  const c = Math.cos(a), s = Math.sin(a);
  g.pos = g.pos.map((p) => [p[0] * c - p[1] * s + x, p[0] * s + p[1] * c + y, p[2] + z]);
  g.nor = g.nor.map((n) => [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]]);
  return g;
}
function lathe2([x, y, z], r) { // exhaust pipe along x
  const g = lathe([[r * .78, .12], [r * .8, 0], [r, -.005], [r, .14]], 28, true);
  g.pos = g.pos.map((p) => [x + p[2] - .09, y + p[1], z + p[0] * 1.35]);
  g.nor = g.nor.map((n) => [n[2], n[1], n[0]]);
  return g;
}

/* Props for the drive, one station every six metres. */
export function buildLaneProps() {
  const m = mesh(), { cyl, pad, bottle, towels, W, Y, K, F, G } = bayKit(m);
  // wash: four spray towers, hoses, two buckets
  for (const x of [5.4, 10.6]) for (const z of [-1.7, 1.9]) { cyl(x, 1.05, z, .035, 2.1, 'y', G, 14); for (const y of [.5, .9, 1.3, 1.7]) cyl(x, y, z + (z < 0 ? .06 : -.06), .03, .1, 'z', 4, 12); }
  for (const x of [5.4, 10.6]) { cyl(x, 2.1, .1, .035, 3.6, 'z', G, 14); for (const z of [-1, -.4, .2, .8, 1.4]) cyl(x, 2.04, z, .03, .1, 'y', 4, 12); }
  for (const [x, mat] of [[8.2, Y], [8.65, W]]) { cyl(x, .2, -2.6, .17, .4, 'y', mat, 28); cyl(x, .41, -2.6, .18, .02, 'y', G, 28); }
  // inspection: a light arch the car goes through
  for (const x of [13.4, 18.6]) {
    const N = 40; add(m, grid(N, 10, (u, v) => { const t = Math.PI * u, q = v * Math.PI * 2, rr = 1.72 + .05 * Math.cos(q); return { p: [x + .05 * Math.sin(q), 1.25 * rr * Math.sin(t) + .02, rr * Math.cos(t)], a: [0, 0] }; }), 25, false);
    for (const z of [-1.72, 1.72]) { add(m, box(x, .025, z, .16, .025, .16), G, false); cyl(x, .10, z, .075, .16, 'y', G, 20); }
  }
  // polish: pad wall and cart
  add(m, box(23.8, 1.5, -4.07, 1.9, .62, .02), G, false);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) pad(22.15 + c * .37, 1.14 + r * .36, -4.045, (c * 2 + r) % 5 === 1 ? .10 : .14, (r + c) % 3 ? Y : W);
  for (const y of [.12, .5, .88]) add(m, box(26.5, y, -2.9, .5, .02, .28), G, false);
  for (const dx of [-.47, .47]) for (const dz of [-.25, .25]) cyl(26.5 + dx, .5, -2.9 + dz, .016, .9, 'y', G, 10);
  for (let k = 0; k < 6; k++) bottle(26.12 + k * .145, .90, -2.86 - (k % 2) * .1, [W, F, W, Y, F, W][k], k % 3 !== 1); towels(26.3, .52, -2.9, 4, [Y, W]); towels(26.7, .52, -2.9, 3, [W, F]);
  // film: two racks and the paper roll
  for (const x0 of [30.6, 33.0]) { for (const x of [x0 - 1, x0 + 1]) add(m, box(x, .95, -3.95, .03, .95, .05), G, false); [[1.7, F, .11], [1.32, W, .13], [.94, F, .1], [.56, K, .12]].forEach(([y, mat, r]) => { cyl(x0, y, -3.83, r, 1.75, 'x', mat); cyl(x0, y, -3.83, .035, 2.0, 'x', G, 14); }); }
  cyl(34.8, .52, -3.3, .12, .95, 'y', K); add(m, box(34.8, .03, -3.3, .2, .02, .2), G, false);
  return m;
}
/* Cutting plotter. The film web runs from the roll behind, over the bed, down the front. */
export function buildPlotter() {
  const m = mesh(), { cyl, W, F, G } = bayKit(m);
  for (const s of [-1, 1]) { add(m, box(s * 1.22, .42, 0, .035, .42, .06), G, false); add(m, box(s * 1.22, .03, 0, .05, .03, .42), G, false); cyl(s * 1.22, .03, .38, .05, .05, 'x', 4, 18); cyl(s * 1.22, .03, -.38, .05, .05, 'x', 4, 18); }
  add(m, box(0, .24, -.02, 1.2, .025, .03), G, false);
  add(m, box(0, .85, 0, 1.36, .05, .15), 4, false);
  add(m, ellipsoid(1.34, 1.0, 0, .20, .17, .22, .4), W, false); add(m, ellipsoid(-1.34, 1.0, 0, .20, .17, .22, .4), W, false);
  add(m, box(1.34, 1.11, .205, .11, .045, .012), 25, false);
  add(m, box(0, 1.16, -.05, 1.25, .035, .045), W, false); cyl(0, 1.07, -.02, .018, 2.4, 'x', G, 14);
  cyl(0, .62, -.34, .12, 2.1, 'x', F); cyl(0, .62, -.34, .035, 2.5, 'x', G, 16);
  for (let k = -4; k <= 4; k++) cyl(k * .26, .945, -.04, .03, .05, 'x', 4, 16);
  return m;
}
export function buildCarriage() {
  const m = mesh();
  add(m, box(0, 1.09, .04, .085, .085, .06), 21, false); add(m, box(0, 1.10, .105, .05, .03, .006), 4, false);
  add(m, box(0, .985, .05, .012, .035, .012), 4, false); add(m, box(0, .955, .05, .004, .012, .004), 3, false);
  return m;
}
export function buildFilmWeb() {
  const m = mesh();
  // z, y along the web
  const path = [[-.34, .74], [-.22, .90], [-.1, .918], [.05, .918], [.15, .912], [.24, .87], [.32, .78], [.39, .66], [.46, .52], [.55, .38], [.68, .26], [.84, .18], [1.02, .14], [1.2, .125]];
  let len = [0]; for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const bed = len[3], total = len[len.length - 1];
  add(m, grid(70, 24, (u, w) => {
    const d = u * total; let i = 0; while (i < len.length - 2 && d > len[i + 1]) i++;
    const f = (d - len[i]) / (len[i + 1] - len[i]), P = (k) => path[Math.max(0, Math.min(path.length - 1, k))], c = (j) => { const a = P(i - 1)[j], b = P(i)[j], e = P(i + 1)[j], g = P(i + 2)[j]; return .5 * (2 * b + (e - a) * f + (2 * a - 5 * b + 4 * e - g) * f * f + (3 * b - a - 3 * e + g) * f ** 3); };
    return { p: [(w - .5) * 2.06, c(1), c(0)], a: [w, (d - bed) / (total - bed)] };
  }), 0, false);
  return m;
}
/* Bench and paint block. The block top is level at y = 1. */
export function buildBench() {
  const m = mesh(), { cyl, bottle, towels, W, Y, K, F, G } = bayKit(m);
  add(m, box(0, .50, .02, .98, .03, .52), K, false); add(m, box(0, .455, .02, .94, .015, .48), G, false);
  for (const x of [-.88, .88]) for (const z of [-.42, .46]) cyl(x, .22, z, .028, .44, 'y', G, 14);
  add(m, box(0, .14, .02, .86, .012, .42), G, false);
  towels(-.45, .15, .1, 4, [Y, W]); bottle(.35, .15, .05, W, 1); bottle(.52, .15, .15, F, 0);
  return m;
}
export function buildBlockMesh() {
  const m = mesh(), x = .72, z = .38, y0 = .532, y1 = 1.0;
  const face = (p, n, mat) => add(m, { pos: p, nor: p.map(() => n), aux: [[0, 0], [1, 0], [1, 1], [0, 1]], idx: [0, 1, 2, 0, 2, 3] }, mat, false);
  face([[-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]], [0, 0, 1], 0);
  face([[x, y0, z], [x, y0, -z], [x, y1, -z], [x, y1, z]], [1, 0, 0], 0);
  face([[-x, y0, -z], [-x, y0, z], [-x, y1, z], [-x, y1, -z]], [-1, 0, 0], 0);
  face([[-x, y1, z], [x, y1, z], [x, y1, -z], [-x, y1, -z]], [0, 1, 0], 0);
  return m;
}
/* Dual action polisher, pad face at the origin looking down -y: waffle foam pad, backing plate, gearbox, motor barrel, D handle, bail and cable. */
export function buildPolisher() {
  const m = mesh();
  // pad with a waffle face and rounded shoulder
  add(m, grid(14, 60, (r, a) => { const R = .078 * r, t = a * Math.PI * 2, x = R * Math.cos(t), z = R * Math.sin(t); const w = r > .94 ? 0 : .0025 * Math.cos(x * 330) * Math.cos(z * 330); return { p: [x, w, z], a: [r, a] }; }), 7, false);
  add(m, lathe([[.078, 0], [.083, .006], [.0845, .014], [.082, .022], [.076, .028], [.070, .030]], 60, false), 7, false);
  add(m, lathe([[.070, .030], [.071, .036], [.062, .040], [.03, .046], [.028, .052]], 48, false), 4, false);
  // gearbox
  add(m, lathe([[.028, .05], [.044, .052], [.047, .062], [.047, .085], [.043, .112], [.034, .128], [.018, .136], [0, .138]], 48, false), 18, false);
  // motor barrel, tilted slightly up from the head
  const tube = (pts, mat, seg = 28) => add(m, grid(pts.length - 1, seg, (u, v) => {
    const i = Math.round(u * (pts.length - 1)), [x, y, ry, rz] = pts[i], a = v * Math.PI * 2, q = (k) => Math.sign(k) * Math.pow(Math.abs(k), .82);
    return { p: [x, y + ry * q(Math.sin(a)), rz * q(Math.cos(a))], a: [u, v] };
  }), mat, false);
  tube([[.02, .095, .02, .024], [.04, .096, .032, .034], [.07, .098, .036, .038], [.12, .100, .038, .040], [.16, .101, .039, .041], [.2, .102, .037, .039], [.215, .102, .036, .038]], 18);
  tube([[.215, .102, .0365, .0385], [.222, .102, .0385, .0405], [.236, .102, .0385, .0405], [.243, .102, .036, .038]], 4);
  // D handle
  tube([[.24, .102, .034, .036], [.27, .104, .030, .032], [.29, .106, .022, .026], [.305, .106, 0, 0]], 4);
  const D = []; for (let i = 0; i <= 26; i++) { const a = -2.5 + 5 * i / 26; D.push([.345 + .062 * Math.cos(a), .104 + .046 * Math.sin(a)]); }
  add(m, grid(26, 12, (u, v) => { const i = Math.round(u * 26), p = D[i], q = D[Math.min(26, i + 1)], o = D[Math.max(0, i - 1)], tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty) || 1, a = v * 6.2832, r = .0135; return { p: [p[0] - ty / l * r * Math.cos(a), p[1] + tx / l * r * Math.cos(a), r * 1.15 * Math.sin(a)], a: [u, v] }; }), 4, false);
  // bail handle over the head
  add(m, grid(26, 10, (u, v) => { const a = u * Math.PI, b = v * 6.2832, R = .078 + .0085 * Math.cos(b); return { p: [-.012 + .0085 * Math.sin(b) - .03 * Math.sin(a), .085 + R * Math.sin(a) * .95, R * Math.cos(a)], a: [u, v] }; }), 4, false);
  // cable
  add(m, grid(30, 8, (u, v) => { const b = v * 6.2832, x = .40 + .42 * u, y = .104 - .02 * u - .05 * Math.sin(u * 3.4), z = .12 * u * u; return { p: [x, y + .0045 * Math.cos(b), z + .0045 * Math.sin(b)], a: [u, v] }; }), 4, false);
  return m;
}
/* Inspection wand along y, emitter faces -z. */
export function buildLamp() {
  const m = mesh();
  const tube = (r, y0, y1) => lathe([[0, y0], [r, y0], [r, y1], [0, y1]], 20, false);
  add(m, tube(.017, -.34, .34), 9, false);
  add(m, tube(.023, .34, .37), 4, false);
  add(m, tube(.024, -.56, -.34), 4, false);
  return m;
}
/* Film squeegee: soft angled blade in a rigid holder with a grip, blade along z. */
export function buildSqueegee() {
  const m = mesh();
  add(m, rotZ(box(0, .014, 0, .0025, .016, .075, 0), -.5, 0, 0, 0), 15, false);
  add(m, rotZ(box(0, .05, 0, .007, .024, .08, 0), -.5, 0, 0, 0), 4, false);
  add(m, rotZ(ellipsoid(0, .12, 0, .014, .06, .022, .7), -.5, 0, 0, 0), 21, false);
  return m;
}
