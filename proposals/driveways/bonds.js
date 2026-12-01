/* Paving bonds as plain geometry. No DOM. Every function returns unit centres: { x, y, a } with size L by W and angle a. */
const mod = (n, m) => ((n % m) + m) % m;

function herringbone(x0, y0, x1, y1, W) {
  const out = [];
  for (let cy = Math.floor(y0 / W) - 2; cy <= Math.ceil(y1 / W) + 1; cy++) {
    for (let cx = Math.floor(x0 / W) - 2; cx <= Math.ceil(x1 / W) + 1; cx++) {
      const k = mod(cx - cy, 4);
      if (k === 0) out.push({ x: (cx + 1) * W, y: (cy + 0.5) * W, a: 0 });
      else if (k === 3) out.push({ x: (cx + 0.5) * W, y: (cy + 1) * W, a: Math.PI / 2 });
    }
  }
  return out;
}

function rows(x0, y0, x1, y1, L, W, shift) {
  const out = [];
  for (let r = Math.floor(y0 / W); r <= Math.ceil(y1 / W); r++) {
    const off = mod(r, 2) * shift * L;
    for (let c = Math.floor(x0 / L) - 1; c <= Math.ceil(x1 / L); c++) out.push({ x: c * L + L / 2 + off, y: r * W + W / 2, a: 0 });
  }
  return out;
}

export function bondUnits(bond, x0, y0, x1, y1, L = 0.2, W = 0.1) {
  if (bond === 'herringbone90') return herringbone(x0, y0, x1, y1, W);
  if (bond === 'herringbone45') {
    // lay it square around the centre, then turn the whole field 45 degrees
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2 + L, c = Math.SQRT1_2;
    return herringbone(-R, -R, R, R, W).map(b => ({ x: mx + (b.x - b.y) * c, y: my + (b.x + b.y) * c, a: b.a + Math.PI / 4 }));
  }
  if (bond === 'stretcher') return rows(x0, y0, x1, y1, L, W, 0.5);
  if (bond === 'stack') return rows(x0, y0, x1, y1, L, W, 0);
  if (bond === 'basket') {
    const out = [];
    for (let r = Math.floor(y0 / L); r <= Math.ceil(y1 / L); r++) {
      for (let c = Math.floor(x0 / L); c <= Math.ceil(x1 / L); c++) {
        for (const s of [-W / 2, W / 2]) {
          out.push(mod(r + c, 2)
            ? { x: c * L + L / 2 + s, y: r * L + L / 2, a: Math.PI / 2 }
            : { x: c * L + L / 2, y: r * L + L / 2 + s, a: 0 });
        }
      }
    }
    return out;
  }
  throw new Error('unknown bond ' + bond);
}

export function rng(seed) {
  return () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
