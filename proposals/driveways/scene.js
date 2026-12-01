/* Copied from the landscaping sample so this page owns its scene. Added here: st.zoom and paving(). */
/* The hero model: an isometric house and front garden. set(p) with p from 0 to 1 builds the drive in true order.
   Units are metres. The drive runs out to the cut face of the model (x = X1) so its layers show in section. */
import { bondUnits, rng } from './bonds.js';

export const STAGES = [0.04, 0.17, 0.29, 0.385, 0.46, 0.66, 0.75, 0.85]; // where dig, sub-base, sand, lines, blocks, kerbs, planting, rain begin
const X0 = 0.4, X1 = 4.4, Z0 = -1.5, Z1 = 4.2, BASE_Y = -1.5;
const DIG = -0.62, STONE = -0.22, SAND = -0.12;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (p, a, b) => clamp((p - a) / (b - a));
const smooth = t => t * t * (3 - 2 * t);
const back = t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

export function createScene(THREE, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false; // redrawn only when the build or the intro moves
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  const hemi = new THREE.HemisphereLight(0xdcecf6, 0x8a6f5d, 1.55);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.9);
  sun.position.set(9, 14, 8.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun);
  const R = rng(11);

  /* ---------- textures painted on small canvases ---------- */
  function tex(w, h, paint, rx = 1, ry = 1) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  const speck = (g, w, h, n, cols, min, max) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[R() * cols.length | 0];
      g.globalAlpha = 0.35 + R() * 0.65;
      g.beginPath(); g.ellipse(R() * w, R() * h, min + R() * (max - min), min + R() * (max - min) * 0.7, R() * 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  };
  const ground = (base, cols, n, min, max, rx, ry) => tex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); speck(g, w, h, n, cols, min, max); }, rx, ry);
  const tSoil = ground('#6d4733', ['#553524', '#7d5540', '#8a6148', '#4a2d1f', '#9a7a62'], 900, 0.6, 4, 0.5, 0.5);
  const tClay = ground('#87523a', ['#774630', '#96604a', '#6d3e2b', '#a4715a', '#b1937f'], 500, 1, 6, 0.4, 0.4);
  const tStone = ground('#848b90', ['#a4aaae', '#6c7378', '#b9bec1', '#5b6166', '#92999d'], 1500, 2, 7, 0.9, 0.9);
  const tSand = ground('#b98a4c', ['#a87a3e', '#c99c5f', '#966a33'], 1600, 0.4, 1.2, 0.6, 0.6);
  const tLawn = ground('#93a077', ['#7f8f64', '#a5b088', '#6f8259', '#b3bb98', '#97a67e'], 2600, 0.5, 2.2, 1, 1);
  const tTar = ground('#4d5257', ['#5c6166', '#42474b', '#696f73'], 2400, 0.4, 1.3, 1.6, 1.2);
  const tConc = ground('#b4b3ab', ['#a6a59d', '#c2c1b9', '#98978f'], 900, 0.5, 2, 0.5, 0.5);
  const brick = (mort, cols) => tex(256, 256, (g, w, h) => {
    g.fillStyle = mort; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 4; c++) {
      g.fillStyle = cols[R() * cols.length | 0];
      g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 16 + 2, 60, 12.5);
    }
    speck(g, w, h, 300, ['rgba(40,15,10,.25)', 'rgba(255,220,200,.2)'], 0.5, 1.6);
  }, 1, 1);
  const tBrick = brick('#cdbfb0', ['#a9583f', '#9b4c36', '#b5654a', '#8f4632', '#b86f55']);
  tBrick.repeat.set(1.1, 1.1);
  const tRoof = tex(256, 256, (g, w, h) => {
    g.fillStyle = '#463a41'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 12; r++) for (let c = -1; c < 10; c++) {
      const x = c * 25.6 + (r % 2) * 12.8, y = r * 21.34;
      g.fillStyle = ['#6b5861', '#62505a', '#75626a', '#5b4a53'][R() * 4 | 0];
      g.fillRect(x + 1, y, 24, 20);
      g.fillStyle = 'rgba(25,14,22,.55)'; g.fillRect(x, y + 18, 26, 3);
    }
  }, 1, 1);
  const render_ = base => tex(128, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    speck(g, w, h, 500, ['rgba(255,255,255,.12)', 'rgba(0,0,0,.06)'], 0.5, 2);
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(70,40,40,.045)'; g.fillRect(R() * w, 0, 2 + R() * 6, 30 + R() * 120); }
  });
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o });
  const M = {
    soil: std({ map: tSoil }), clay: std({ map: tClay }), stone: std({ map: tStone, roughness: 1 }), sand: std({ map: tSand }),
    lawn: std({ map: tLawn }), tar: std({ map: tTar }), conc: std({ map: tConc }), brick: std({ map: tBrick }), roof: std({ map: tRoof, roughness: 0.8 }),
    wallA: std({ map: render_('#e3c79a') }), wallB: std({ map: render_('#7d8c95') }),
    white: std({ color: 0xf4f3ee, roughness: 0.6 }), stoneTrim: std({ color: 0xd9d3c4 }), glass: std({ color: 0x27414f, roughness: 0.12, metalness: 0.4 }),
    curtain: std({ color: 0xd8dcd6 }), door: std({ color: 0x8f3f2b, roughness: 0.45 }), black: std({ color: 0x2b2830, roughness: 0.6 }),
    brass: std({ color: 0xd1a03d, roughness: 0.35, metalness: 0.7 }), wood: std({ color: 0xc99a5b }), yellow: std({ color: 0xf0b323, roughness: 0.55 }),
    orange: std({ color: 0xd9542f, roughness: 0.6 }), steel: std({ color: 0x6f757b, roughness: 0.5, metalness: 0.4 }), pink: new THREE.MeshBasicMaterial({ color: 0xe6f51f }),
    granite: std({ color: 0xc3c7c9 }), lead: std({ color: 0x7a8187, roughness: 0.6 }), terracotta: std({ color: 0xb9603f }), bark: std({ color: 0x7c6657 }), green: std({ color: 0x4d7a48 })
  };
  const box = (w, h, d, m, x, y, z, parent = scene) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    parent.add(o); return o;
  };
  /* boxes whose texture is scaled in metres rather than stretched */
  function tbox(x0, x1, y0, y1, z0, z1, m, parent = scene, s = 1) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), uv = g.attributes.uv, n = g.attributes.normal, ps = g.attributes.position;
    for (let i = 0; i < uv.count; i++) {
      const px = ps.getX(i) + (x0 + x1) / 2, py = ps.getY(i) + (y0 + y1) / 2, pz = ps.getZ(i) + (z0 + z1) / 2;
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, pz * s, py * s);
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, px * s, pz * s);
      else uv.setXY(i, px * s, py * s);
    }
    const o = new THREE.Mesh(g, m);
    o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    o.castShadow = o.receiveShadow = true;
    parent.add(o); return o;
  }

  /* ---------- the plot ---------- */
  const WX = -5.6, EZ = 8, BZ = -6.2;
  const plot = new THREE.Group(); scene.add(plot);
  const strata = (x0, x1, z0, z1, topY) => {
    tbox(x0, x1, BASE_Y, -0.62, z0, z1, M.clay, plot, 1.6);
    tbox(x0, x1, -0.62, topY, z0, z1, M.soil, plot, 1.6);
  };
  tbox(X0, X1, BASE_Y, DIG - 0.02, Z0, Z1, M.clay, plot, 1.6);
  strata(WX, X0, Z0, Z1, -0.02);
  strata(WX, X1, BZ, Z0, -0.02);
  strata(WX, X1, Z1, EZ, -0.36);
  tbox(WX, X0, -0.02, 0.03, Z0, Z1, M.lawn, plot, 1.2);
  tbox(WX, X1, -0.02, 0.02, BZ, Z0, M.conc, plot, 1);
  // pavement: base and flags
  tbox(WX, X1, -0.36, -0.06, Z1, 5.9, M.stone, plot, 1.4);
  for (let i = 0; i < 17; i++) for (let j = 0; j < 3; j++) {
    const a = WX + i * 0.6, b = Math.min(a + 0.585, X1);
    if (a < X1) tbox(a, b, -0.06, 0.005 - R() * 0.008, Z1 + 0.02 + j * 0.56, Z1 + 0.57 + j * 0.56, M.conc, plot, 0.8);
  }
  for (let i = 0; i < 11; i++) {
    const a = WX + i * 0.92, drop = a > X0 - 0.4;
    if (a < X1) tbox(a, Math.min(a + 0.9, X1), -0.5, drop ? -0.08 : 0.02, 5.9, 6.06, M.granite, plot);
  }
  tbox(WX, X1, -0.36, -0.13, 6.06, EZ, M.tar, plot, 1);
  tbox(WX, X1, -0.6, -0.36, 6.06, EZ, M.stone, plot, 1.4);
  for (const z of [6.2, 6.3]) tbox(WX, X1, -0.13, -0.122, z, z + 0.045, M.yellow, plot);
  // gully grate
  box(0.42, 0.02, 0.34, M.black, -2.2, -0.115, 6.28, plot);
  for (let i = 0; i < 5; i++) box(0.36, 0.02, 0.03, M.steel, -2.2, -0.1, 6.16 + i * 0.06, plot);
  // front wall, gate pier and a hedge
  tbox(WX, -0.35, 0, 0.62, 3.95, 4.17, M.brick, plot, 1);
  tbox(WX, -0.3, 0.62, 0.7, 3.9, 4.2, M.stoneTrim, plot);
  tbox(-0.35, 0.02, 0, 0.95, 3.86, 4.2, M.brick, plot, 1);
  box(0.46, 0.09, 0.44, M.stoneTrim, -0.165, 1.0, 4.03, plot);
  // wheelie bins by the gable
  [[3.25, 0x3f4a50], [3.85, 0x7a4436]].forEach(([x, c]) => {
    const g = new THREE.Group(), m = std({ color: c, roughness: 0.6 });
    box(0.46, 0.85, 0.5, m, 0, 0.5, 0, g); box(0.5, 0.07, 0.58, m, 0, 0.96, 0.02, g);
    for (const s of [-0.2, 0.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), M.black); w.rotation.z = Math.PI / 2; w.position.set(s, 0.1, -0.22); g.add(w); }
    g.position.set(x, 0, -2.2); plot.add(g);
  });

  /* ---------- the house ---------- */
  const house = new THREE.Group(); scene.add(house);
  const HX0 = -3.2, HX1 = 2.6, HF = -1.5, EAVES = 5.1, RIDGE = 7.1, HB = -6.2;
  tbox(HX0, HX1 - 0.02, 0, EAVES, HB, HF, M.wallA, house, 0.35);
  tbox(WX, HX0, 0, EAVES, HB, HF, M.wallB, house, 0.35);
  tbox(HX1 - 0.03, HX1, 0, EAVES, HB, HF - 0.001, M.brick, house, 1);
  tbox(WX, HX1 + 0.02, 0, 0.34, HF, HF + 0.05, M.stoneTrim, house);
  tbox(WX, HX1 + 0.02, 2.62, 2.74, HF, HF + 0.05, M.white, house);
  // quoins at the corner
  for (let i = 0; i < 12; i++) tbox(HX1 - (i % 2 ? 0.28 : 0.42), HX1 + 0.025, 0.36 + i * 0.395, 0.72 + i * 0.395, HF - (i % 2 ? 0.42 : 0.28), HF + 0.035, M.stoneTrim, house);
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(HB, EAVES), new THREE.Vector2(HF, EAVES), new THREE.Vector2((HB + HF) / 2, RIDGE)]), { depth: 0.03, bevelEnabled: false }), M.brick);
  gable.rotation.y = -Math.PI / 2; gable.position.x = HX1; gable.castShadow = gable.receiveShadow = true; house.add(gable);
  const half = (HF - HB) / 2, pitch = Math.atan2(RIDGE - EAVES, half), slope = Math.hypot(half, RIDGE - EAVES) + 0.32;
  for (const s of [1, -1]) {
    const g = new THREE.BoxGeometry(HX1 - WX + 0.3, 0.12, slope), uv = g.attributes.uv, ps = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 2, -ps.getZ(i) * s / 2);
    const r = new THREE.Mesh(g, M.roof);
    r.castShadow = r.receiveShadow = true;
    r.rotation.x = s * pitch;
    const mid = slope / 2;
    r.position.set((HX1 + WX) / 2 + 0.15, RIDGE + 0.07 - Math.sin(pitch) * mid, (HB + HF) / 2 + s * Math.cos(pitch) * mid);
    house.add(r);
    const barge = box(0.05, 0.22, slope, M.white, HX1 + 0.3, RIDGE - 0.02 - Math.sin(pitch) * mid, (HB + HF) / 2 + s * Math.cos(pitch) * mid, house);
    barge.rotation.x = s * pitch;
  }
  for (let i = 0; i < 20; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.4, 8, 1, false, 0, Math.PI), M.terracotta); t.rotation.z = Math.PI / 2; t.rotation.y = 0; t.position.set(WX + 0.2 + i * 0.425, RIDGE + 0.12, (HB + HF) / 2); t.castShadow = true; house.add(t); }
  const gut = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, HX1 - WX + 0.3, 10), M.black);
  gut.rotation.z = Math.PI / 2; gut.position.set((HX1 + WX) / 2 + 0.15, EAVES - 0.1, HF + 0.28); house.add(gut);
  box(HX1 - WX + 0.2, 0.2, 0.06, M.white, (HX1 + WX) / 2 + 0.1, EAVES - 0.1, HF + 0.16, house);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, EAVES - 0.2, 10), M.black);
  pipe.position.set(HX0, (EAVES - 0.2) / 2, HF + 0.1); pipe.castShadow = true; house.add(pipe);
  // chimney
  tbox(HX0 - 0.5, HX0 + 0.5, 6.3, 8.1, -4.2, -3.5, M.brick, house, 1);
  box(1.14, 0.14, 0.84, M.stoneTrim, HX0, 8.12, -3.85, house);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 12), M.terracotta); t.position.set(HX0 - 0.36 + i * 0.24, 8.42, -3.85); t.castShadow = true; house.add(t); }
  function sash(x, y, w, h, z = HF) {
    const g = new THREE.Group();
    box(w + 0.22, h + 0.2, 0.06, M.white, 0, 0, 0.02, g);
    box(w, h, 0.04, M.glass, 0, 0, 0.045, g);
    for (const s of [-1, 1]) box(w * 0.2, h * 0.94, 0.012, M.curtain, s * w * 0.38, 0, 0.066, g);
    box(w, 0.07, 0.05, M.white, 0, 0, 0.07, g);
    box(0.035, h, 0.04, M.white, 0, 0, 0.07, g);
    box(w + 0.36, 0.1, 0.2, M.stoneTrim, 0, -h / 2 - 0.12, 0.1, g);
    box(w + 0.34, 0.2, 0.09, M.stoneTrim, 0, h / 2 + 0.18, 0.04, g);
    g.position.set(x, y, z); house.add(g); return g;
  }
  sash(-1.7, 3.85, 1.05, 1.35); sash(0.2, 3.85, 0.8, 1.35); sash(1.6, 3.85, 0.8, 1.35); sash(-4.4, 3.85, 1.05, 1.35);
  // gable window turned to face east
  { const g = sash(0, 0, 0.55, 0.9); g.rotation.y = Math.PI / 2; g.position.set(HX1, 3.9, -4.4); }
  // bays
  function bay(x) {
    const g = new THREE.Group();
    const s = new THREE.Shape([[-1.05, 0], [-0.7, 0.72], [0.7, 0.72], [1.05, 0]].map(a => new THREE.Vector2(a[0], -a[1])));
    const solid = (h, y, m, k = 1) => { const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }), m); o.rotation.x = -Math.PI / 2; o.scale.set(k, k, 1); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); };
    solid(0.85, 0, M.stoneTrim); solid(0.09, 0.85, M.white, 1.06); solid(1.45, 0.94, M.glass, 0.985); solid(0.12, 2.36, M.white, 1.07); solid(0.1, 2.48, M.lead, 1.1); solid(0.1, 2.58, M.lead, 0.85);
    for (const [px, pz] of [[-1.03, 0.04], [-0.7, 0.71], [0.7, 0.71], [1.03, 0.04]]) box(0.11, 1.5, 0.11, M.white, px, 1.65, pz, g);
    for (const px of [-0.23, 0.23]) box(0.06, 1.45, 0.06, M.white, px, 1.65, 0.71, g);
    box(1.4, 0.06, 0.05, M.white, 0, 1.8, 0.72, g);
    for (const s2 of [-1, 1]) { const b = box(0.78, 0.06, 0.05, M.white, s2 * 0.87, 1.8, 0.37, g); b.rotation.y = s2 * 1.12; }
    g.position.set(x, 0, HF); house.add(g);
  }
  bay(-1.7); bay(-4.4);
  // door, steps, canopy
  box(1.3, 2.5, 0.06, M.white, 1.35, 1.3, HF + 0.02, house);
  box(0.94, 2.0, 0.07, M.door, 1.35, 1.1, HF + 0.04, house);
  for (const [px, py] of [[-0.22, 0.6], [0.22, 0.6], [-0.22, 1.05], [0.22, 1.05]]) box(0.3, 0.32, 0.03, std({ color: 0x7a3423, roughness: 0.45 }), 1.35 + px, py, HF + 0.08, house);
  for (const px of [-0.22, 0.22]) box(0.3, 0.55, 0.03, M.glass, 1.35 + px, 1.62, HF + 0.08, house);
  box(0.94, 0.28, 0.05, M.glass, 1.35, 2.3, HF + 0.04, house);
  box(0.24, 0.05, 0.03, M.brass, 1.35, 1.24, HF + 0.1, house);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), M.brass); knob.position.set(1.7, 1.15, HF + 0.11); house.add(knob);
  box(1.55, 0.1, 0.7, M.lead, 1.35, 2.72, HF + 0.35, house);
  box(1.5, 0.12, 0.64, M.white, 1.35, 2.62, HF + 0.32, house);
  for (const px of [0.68, 2.02]) { const b = box(0.07, 0.07, 0.75, M.white, px, 2.33, HF + 0.27, house); b.rotation.x = 0.75; }
  tbox(0.75, 1.95, 0, 0.14, HF, HF + 0.34, M.stoneTrim, house);
  box(0.12, 0.26, 0.12, M.black, 2.2, 1.9, HF + 0.12, house);
  box(0.06, 0.16, 0.06, new THREE.MeshBasicMaterial({ color: 0xffe2a0 }), 2.2, 1.9, HF + 0.17, house);

  /* ---------- drive layers as height fields, with a skirt down the cut face ---------- */
  const NX = 24, NZ = 60;
  function layer(mat, rough) {
    const top = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX, NZ);
    top.rotateX(-Math.PI / 2); top.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const mesh = new THREE.Mesh(top, mat); mesh.receiveShadow = true; mesh.castShadow = true;
    const sp = new Float32Array((NZ + 1) * 2 * 3), suv = new Float32Array((NZ + 1) * 2 * 2), idx = [];
    for (let j = 0; j < NZ; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.BufferAttribute(suv, 2)); sg.setIndex(idx);
    sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((NZ + 1) * 6).map((_, i) => (i % 3 === 0 ? 1 : 0)), 3));
    const skirt = new THREE.Mesh(sg, mat.clone()); skirt.material.side = THREE.DoubleSide;
    scene.add(mesh, skirt);
    const noise = new Float32Array((NX + 1) * (NZ + 1)).map(() => (R() - 0.5) * 2);
    const uv = top.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, top.attributes.position.getX(i) * 1.6, top.attributes.position.getZ(i) * 1.6);
    return {
      mesh, skirt,
      update(h, floor) { // h(z, x) gives the surface, or floor when there is nothing there
        const ps = top.attributes.position;
        let any = false;
        for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
          const k = j * (NX + 1) + i, z = ps.getZ(k), v = h(z, ps.getX(k), noise[k] * rough);
          if (v > floor + 0.004) any = true;
          ps.setY(k, Math.max(v, floor - 0.03));
          if (i === NX) {
            sp.set([X1 + 0.003, Math.max(v, floor), z, X1 + 0.003, floor, z], j * 6);
            suv.set([z * 1.6, Math.max(v, floor) * 1.6, z * 1.6, floor * 1.6], j * 4);
          }
        }
        ps.needsUpdate = sg.attributes.position.needsUpdate = sg.attributes.uv.needsUpdate = true;
        top.computeVertexNormals();
        mesh.visible = skirt.visible = any;
      }
    };
  }
  const lSoil = layer(M.soil, 0.05), lStone = layer(M.stone, 0.045), lSand = layer(M.sand, 0.004);

  /* ---------- old concrete slabs ---------- */
  const slabs = [];
  for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
    const w = (X1 - X0) / 5, d = (Z1 - Z0) / 7, x = X0 + (i + 0.5) * w, z = Z0 + (j + 0.5) * d;
    const g = new THREE.Group();
    const broken = R() > 0.55;
    const part = (bx, bz, bw, bd) => { const m = M.conc.clone(); m.color.setHSL(0.11, 0.05, 0.62 + R() * 0.2); const o = box(bw, 0.07, bd, m, bx, 0, bz, g); o.rotation.y = (R() - 0.5) * 0.06; o.rotation.x = (R() - 0.5) * 0.05; o.position.y = R() * 0.03; };
    if (broken) { const cut = 0.3 + R() * 0.4; part(-w / 2 + w * cut / 2, 0, w * cut - 0.05, d - 0.05); part(w / 2 - w * (1 - cut) / 2, 0, w * (1 - cut) - 0.05, d - 0.05); }
    else part(0, 0, w - 0.05, d - 0.05);
    if (R() > 0.4) for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2 + R() * 0.16, 4), M.green); t.position.set(w / 2 - 0.02 + (R() - 0.5) * 0.08, 0.12, (R() - 0.5) * d); t.rotation.z = (R() - 0.5) * 0.8; g.add(t); }
    g.userData = { x, z, t: j / 7 * 0.8 + R() * 0.12, rot: (R() - 0.5) * 5 };
    scene.add(g); slabs.push(g);
  }

  /* ---------- digger, skip, plate, screed, level ---------- */
  const digger = new THREE.Group(); scene.add(digger);
  for (const s of [-0.42, 0.42]) {
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.05, 4, 10), M.black); t.rotation.x = Math.PI / 2; t.position.set(s, 0.18, 0); t.castShadow = true; digger.add(t);
    for (let k = -2; k < 3; k++) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.25, 10), M.steel); w.rotation.z = Math.PI / 2; w.position.set(s * 1.05, 0.17, k * 0.24); digger.add(w); }
  }
  box(1.0, 0.1, 0.12, M.steel, 0, 0.2, 0.95, digger); box(1.05, 0.34, 0.06, M.yellow, 0, 0.2, 1.02, digger);
  const cab = new THREE.Group(); cab.position.y = 0.4; digger.add(cab);
  box(0.95, 0.34, 1.1, M.yellow, 0, 0.17, 0.12, cab); box(0.9, 0.3, 0.4, M.yellow, 0, 0.48, 0.45, cab); box(0.94, 0.07, 0.42, M.black, 0, 0.35, 0.48, cab);
  box(0.3, 0.1, 0.32, M.black, 0, 0.42, -0.02, cab); box(0.3, 0.36, 0.08, M.black, 0, 0.62, 0.14, cab);
  for (const [px, pz] of [[-0.4, -0.36], [0.4, -0.36], [-0.4, 0.26], [0.4, 0.26]]) box(0.06, 1.05, 0.06, M.black, px, 0.85, pz, cab);
  box(0.94, 0.07, 0.78, M.yellow, 0, 1.4, -0.05, cab);
  const boom = new THREE.Group(); boom.position.set(0, 0.25, -0.45); cab.add(boom);
  box(0.16, 0.2, 1.5, M.yellow, 0, 0, -0.7, boom); box(0.06, 0.06, 0.9, M.steel, 0, 0.16, -0.55, boom);
  const stick = new THREE.Group(); stick.position.set(0, 0, -1.42); boom.add(stick);
  box(0.13, 0.15, 1.15, M.yellow, 0, 0, -0.5, stick);
  const bucket = new THREE.Group(); bucket.position.set(0, 0, -1.05); stick.add(bucket);
  box(0.5, 0.36, 0.06, M.steel, 0, -0.16, 0.14, bucket); box(0.5, 0.06, 0.36, M.steel, 0, -0.32, -0.03, bucket);
  for (const s of [-0.24, 0.24]) box(0.04, 0.34, 0.34, M.steel, s, -0.16, -0.02, bucket);
  for (let k = -2; k < 3; k++) box(0.05, 0.05, 0.12, M.black, k * 0.11, -0.33, -0.24, bucket);
  const load = box(0.42, 0.24, 0.28, M.soil, 0, -0.16, -0.02, bucket);

  const skip = new THREE.Group(); scene.add(skip);
  {
    const s = new THREE.Shape([[-1.5, 1.05], [-1.02, 0], [1.02, 0], [1.5, 1.05], [1.38, 1.05], [0.94, 0.1], [-0.94, 0.1], [-1.38, 1.05]].map(a => new THREE.Vector2(...a)));
    const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: false }), M.yellow); shell.position.z = -0.65; shell.castShadow = shell.receiveShadow = true; skip.add(shell);
    const side = new THREE.Shape([[-1.5, 1.05], [-1.02, 0], [1.02, 0], [1.5, 1.05]].map(a => new THREE.Vector2(...a)));
    for (const z of [-0.68, 0.64]) { const p = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: false }), M.yellow); p.position.z = z; p.castShadow = true; skip.add(p); }
    for (const px of [-0.75, 0, 0.75]) box(0.08, 0.95, 0.07, M.yellow, px, 0.5, 0.71, skip);
    for (const z of [-0.69, 0.69]) box(3.06, 0.09, 0.1, M.black, 0, 1.06, z, skip);
  }
  const heap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, 7, 0, Math.PI / 2), M.soil); heap.scale.set(1.25, 0.5, 0.6); skip.add(heap);
  const rubble = [];
  for (let i = 0; i < 26; i++) { const o = box(0.2 + R() * 0.3, 0.07, 0.16 + R() * 0.3, M.conc, (R() - 0.5) * 2.1, 0.95 + R() * 0.3, (R() - 0.5) * 0.9, skip); o.rotation.set(R() - 0.5, R() * 3, R() - 0.5); rubble.push(o); }
  skip.position.set(-3.1, -0.13, 7.1);

  const plate = new THREE.Group(); scene.add(plate);
  box(0.62, 0.07, 0.8, M.steel, 0, 0.04, 0, plate); box(0.46, 0.34, 0.5, M.orange, 0, 0.26, 0, plate); box(0.28, 0.16, 0.28, M.black, 0, 0.5, 0, plate);
  for (const s of [-0.2, 0.2]) { const h = box(0.045, 0.045, 1.1, M.black, s, 0.64, 0.66, plate); h.rotation.x = -0.53; }
  box(0.45, 0.05, 0.05, M.black, 0, 0.92, 1.1, plate);

  const screed = new THREE.Group(); scene.add(screed);
  tbox(X0 + 0.06, X1 - 0.06, 0, 0.16, -0.04, 0.04, M.wood, screed, 0.5);
  const rails = [0.95, 3.8].map(x => box(0.05, 0.06, Z1 - Z0 - 0.1, M.steel, x, SAND, (Z0 + Z1) / 2));

  const pegs = [], lines = [];
  [[X0 + 0.02, Z0 + 0.1], [X1 - 0.06, Z0 + 0.1], [X0 + 0.02, Z1 - 0.12], [X1 - 0.06, Z1 - 0.12], [X0 + 0.02, 1.35], [X1 - 0.06, 1.35]].forEach(([x, z]) => {
    const g = new THREE.Group(); box(0.07, 0.75, 0.07, M.wood, 0, 0, 0, g); const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), M.wood); t.rotation.x = Math.PI; t.position.y = -0.44; g.add(t);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 8), M.pink); wrap.position.y = 0.14; g.add(wrap);
    g.position.set(x, 0, z); scene.add(g); pegs.push(g);
  });
  const cord = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.CylinderGeometry(0.032, 0.032, L, 6); g.translate(0, L / 2, 0); const o = new THREE.Mesh(g, M.pink); o.position.set(x0, 0.2, z0); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x1 - x0, 0, z1 - z0).normalize()); scene.add(o); lines.push(o); };
  cord(X0, Z0 + 0.1, X1 - 0.04, Z0 + 0.1); cord(X1 - 0.04, Z0 + 0.1, X1 - 0.04, Z1 - 0.12); cord(X1 - 0.04, Z1 - 0.12, X0, Z1 - 0.12); cord(X0, Z1 - 0.12, X0, Z0 + 0.1); cord(X0, 1.35, X1 - 0.04, 1.35);
  const level = new THREE.Group(); scene.add(level);
  box(1.3, 0.16, 0.06, M.yellow, 0, 0, 0, level); box(0.22, 0.09, 0.065, std({ color: 0xc9f25b, emissive: 0x6b8a1c }), 0, 0.02, 0, level); box(0.07, 0.05, 0.07, M.white, 0, 0.03, 0, level);
  for (const s of [-0.63, 0.63]) box(0.05, 0.17, 0.065, M.black, s, 0, 0, level);

  /* ---------- herringbone field, every edge block cut to size ---------- */
  const L = 0.2, W = 0.1, J = 0.007, KX = X0 + 0.14, KZ = Z0 + 0.14, EZ1 = Z1 - 0.14;
  const units = [];
  for (const b of bondUnits('herringbone90', KX, KZ, X1, EZ1, L, W)) {
    const w = b.a ? W : L, d = b.a ? L : W;
    const x0 = Math.max(KX, b.x - w / 2), x1 = Math.min(X1, b.x + w / 2), z0 = Math.max(KZ, b.y - d / 2), z1 = Math.min(EZ1, b.y + d / 2);
    if (x1 - x0 > 0.02 && z1 - z0 > 0.02) units.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 - J, d: z1 - z0 - J, cut: (x1 - x0) * (z1 - z0) < L * W * 0.97 });
  }
  const order = u => (u.cut ? 100 : 0) + u.z + u.x * 0.28;
  units.sort((a, b) => order(a) - order(b));
  const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const mBlock = std({ roughness: 0.9 });
  const blockTex = tex(64, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); speck(g, 64, 64, 160, ['rgba(0,0,0,.22)', 'rgba(255,255,255,.5)'], 0.4, 1.4); g.strokeStyle = 'rgba(30,10,15,.55)'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); });
  mBlock.map = blockTex;
  const blocks = new THREE.InstancedMesh(unitBox, mBlock, units.length);
  blocks.castShadow = blocks.receiveShadow = true; blocks.frustumCulled = false;
  const pal = [0xb06750, 0x93534a, 0xc17c63, 0x7d5053, 0xb9705a, 0xa05f51, 0x755259].map(c => new THREE.Color(c));
  units.forEach((u, i) => blocks.setColorAt(i, pal[R() * pal.length | 0].clone().offsetHSL(0, 0, (R() - 0.5) * 0.04)));
  scene.add(blocks);
  const own = units.map((u, i) => { const c = new THREE.Color(); blocks.getColorAt(i, c); return c; });
  // the same units recoloured: clay blocks, buff resin, or big grey slabs
  function paving(kind) {
    units.forEach((u, i) => {
      const n = Math.sin(Math.floor(u.x / 0.62) * 12.9 + Math.floor(u.z / 0.62) * 78.2) * 43758.5, r = n - Math.floor(n);
      const c = kind === 'block' ? own[i] : kind === 'resin' ? new THREE.Color(0xb59a6c).offsetHSL(0, 0, (i % 7 - 3) * 0.004) : new THREE.Color(0x8d949a).offsetHSL(0, 0, (r - 0.5) * 0.16);
      blocks.setColorAt(i, c);
    });
    blocks.instanceColor.needsUpdate = true; mBlock.map = kind === 'block' ? blockTex : null; mBlock.needsUpdate = true;
  }
  units.forEach(u => { u.spin = (R() - 0.5) * 3; u.h = 0.18 + R() * 0.14; });

  /* kerbs: left side, house end, road end */
  const kerbs = [];
  const kerb = (x, z, w, d, up, m) => { const o = box(w - 0.008, 0.2 + up, d - 0.008, m, x, 0, z); o.userData.y = SAND + (0.2 + up) / 2 - 0.02; kerbs.push(o); };
  const mKerb = std({ color: 0x57494f }), mKerb2 = std({ color: 0x665860 });
  for (let z = Z1 - 0.1; z > Z0 + 0.1; z -= 0.2) kerb(X0 + 0.07, z, 0.14, 0.2, 0.1, kerbs.length % 2 ? mKerb : mKerb2);
  for (let x = X0 + 0.2; x < X1; x += 0.2) kerb(x, Z0 + 0.07, 0.2, 0.14, -0.05, kerbs.length % 2 ? mKerb : mKerb2);
  for (let x = X0 + 0.24; x < X1; x += 0.2) kerb(x, Z1 - 0.07, 0.2, 0.14, -0.05, M.granite);
  const bedding = tbox(X0, X1, DIG, SAND + 0.01, Z1 - 0.15, Z1 - 0.001, std({ color: 0xa8a7a2 }));

  /* ---------- planting ---------- */
  const bedTop = tbox(-1.0, X0, 0.02, 0.07, -1.3, 3.8, M.soil, scene, 2);
  const clumps = [];
  function clump(x, z, kind) {
    const g = new THREE.Group();
    const n = kind === 'box' ? 0 : 46;
    const blade = kind === 'lav' ? new THREE.CylinderGeometry(0.008, 0.012, 1, 4) : new THREE.ConeGeometry(0.014, 1, 4);
    blade.translate(0, 0.5, 0);
    if (n) {
      const im = new THREE.InstancedMesh(blade, std({ color: kind === 'lav' ? 0x8fa58a : 0xcbb377 }), n), o = new THREE.Object3D();
      const tips = kind === 'lav' ? new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.026, 0.1, 2, 6), std({ color: 0xffffff }), n) : null;
      for (let i = 0; i < n; i++) {
        const a = R() * 6.28, t = Math.pow(R(), 0.6) * 0.72, h = (kind === 'lav' ? 0.34 : 0.5) * (0.75 + R() * 0.4);
        o.position.set(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06); o.rotation.set(Math.sin(a) * t, 0, -Math.cos(a) * t); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
        if (tips) { const v = new THREE.Vector3(0, h, 0).applyEuler(o.rotation).add(o.position); o.position.copy(v); o.scale.set(1, 1, 1); o.updateMatrix(); tips.setMatrixAt(i, o.matrix); tips.setColorAt(i, new THREE.Color([0x8a6cc0, 0x9d80cf, 0x7758ad][i % 3])); }
      }
      im.castShadow = true; g.add(im); if (tips) { tips.castShadow = true; g.add(tips); }
    } else {
      const b = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), std({ color: 0xffffff, flatShading: true }), 170), o = new THREE.Object3D();
      for (let i = 0; i < 170; i++) { const v = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(0.26); o.position.set(v.x, v.y + 0.27, v.z); o.rotation.set(R() * 3, R() * 3, 0); o.updateMatrix(); b.setMatrixAt(i, o.matrix); b.setColorAt(i, new THREE.Color().setHSL(0.29, 0.3, 0.28 + R() * 0.14)); }
      b.castShadow = true; g.add(b);
    }
    g.position.set(x, 0.06, z); scene.add(g); clumps.push(g);
  }
  for (let i = 0; i < 11; i++) clump(0.08 + (R() - 0.5) * 0.1, -1.0 + i * 0.46, i % 4 === 3 ? 'grass' : 'lav');
  for (let i = 0; i < 8; i++) clump(-0.55 + (R() - 0.5) * 0.15, -0.8 + i * 0.6, ['grass', 'box', 'lav'][i % 3]);
  const tree = new THREE.Group(); scene.add(tree); tree.position.set(-2.8, 0.02, 2.5);
  const tips = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 1.26 + 0.3, dir = new THREE.Vector3(Math.cos(a) * 0.34, 1, Math.sin(a) * 0.34).normalize();
    const g = new THREE.CylinderGeometry(0.025, 0.06, 2.2, 7); g.translate(0, 1.1, 0);
    const o = new THREE.Mesh(g, M.bark); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); o.castShadow = true; tree.add(o);
    for (let q = 1; q <= 3; q++) tips.push(dir.clone().multiplyScalar(1 + q * 0.42));
  }
  {
    const s = new THREE.Shape(); s.moveTo(0, -0.1); s.quadraticCurveTo(0.075, 0, 0, 0.11); s.quadraticCurveTo(-0.075, 0, 0, -0.1);
    const n = 760, im = new THREE.InstancedMesh(new THREE.ShapeGeometry(s, 3), std({ color: 0xffffff, side: THREE.DoubleSide }), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const t = tips[i % tips.length], v = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(0.12 + Math.pow(R(), 0.5) * 0.5); o.position.copy(t).add(v); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.setScalar(0.8 + R() * 0.7); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(0.02 + R() * 0.07, 0.55, 0.42 + R() * 0.17)); }
    im.castShadow = true; tree.add(im);
  }

  /* ---------- stones pouring in ---------- */
  const NS = 320, pour = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), std({ flatShading: true }), NS);
  const ps = Array.from({ length: NS }, (_, i) => ({ x: X0 + 0.1 + R() * (X1 - X0 - 0.2), z: Z0 + 0.1 + R() * (Z1 - Z0 - 0.2), s: 0.6 + R() * 0.9, r: R() * 6, j: R() * 0.1 }));
  ps.forEach((s, i) => pour.setColorAt(i, new THREE.Color().setHSL(0.57, 0.04, 0.5 + R() * 0.28)));
  pour.castShadow = true; pour.frustumCulled = false; scene.add(pour);

  /* ---------- rain ---------- */
  const NR = 800, rp = new Float32Array(NR * 6), rainDrops = Array.from({ length: NR }, () => ({ x: WX + R() * (X1 - WX), z: BZ + 0.3 + R() * (EZ - BZ - 0.3), o: R(), v: 0.8 + R() * 0.5 }));
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0 })); rain.frustumCulled = false; scene.add(rain);
  const NW = 150, seep = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x35b4ee }), NW);
  seep.frustumCulled = false; scene.add(seep);
  const seeps = Array.from({ length: NW }, () => ({ z: Z0 + 0.1 + R() * (Z1 - Z0 - 0.2), o: R(), v: 0.55 + R() * 0.5, w: R() * 6 }));
  const NSp = 90, splash = new THREE.InstancedMesh(new THREE.RingGeometry(0.7, 1, 14), new THREE.MeshBasicMaterial({ color: 0xe9f7ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), NSp);
  splash.frustumCulled = false; scene.add(splash);
  const spl = Array.from({ length: NSp }, () => ({ x: X0 + 0.2 + R() * 3.7, z: Z0 + 0.3 + R() * 5.2, o: R() }));

  /* ---------- build state from progress ---------- */
  const o3 = new THREE.Object3D(), dryC = new THREE.Color(0xffffff), wetC = new THREE.Color(0xb3a9b4);
  const lawnOld = new THREE.Color(0xd9c79a), lawnNew = new THREE.Color(0xd8ecc8);
  let last = -1;
  const st = { p: 0, intro: 1, wet: 0, aspect: 1, lift: 0 };
  const [sDig, sStone, sSand, sLines, sBlocks, sKerb, sPlant, sRain] = STAGES;
  const digFront = p => Z0 - 0.6 + span(p, sDig + 0.015, sStone - 0.02) * (Z1 - Z0 + 1.4);
  const away = t => 14 * t * t * t; // machines are lifted out of the model

  function build(p) {
    const dig = digFront(p);
    slabs.forEach(g => {
      const u = g.userData, t = span(p, sDig - 0.03 + u.t * 0.095, sDig + 0.015 + u.t * 0.095);
      g.visible = t < 1 && p < sStone;
      const e = t * t;
      g.position.set(u.x + (-3 - u.x) * e, 0.03 + Math.sin(t * Math.PI) * 3.2, u.z + (7 - u.z) * e);
      g.rotation.set(u.rot * e, u.rot * e * 0.6, u.rot * 0.5 * e);
      g.scale.setScalar(1 - e * 0.55);
    });
    lSoil.update((z, x, n) => { const t = smooth(clamp((dig - z + n * 2) / 0.9)); return -0.035 + (DIG + 0.035) * t + n * t * (1 - span(p, sStone, sStone + 0.06)); }, DIG - 0.02);
    const stoneIn = span(p, sStone + 0.01, sSand - 0.045), sf = Z0 - 0.8 + stoneIn * (Z1 - Z0 + 1.8), flat = span(p, sStone + 0.05, sSand);
    const ff = Z0 - 0.5 + flat * (Z1 - Z0 + 1);
    lStone.update((z, x, n) => { const t = smooth(clamp((sf - z) / 1)), rough = z < ff ? 0.15 : 1; return DIG + (STONE - DIG + (z < ff ? 0 : 0.07)) * t + n * 1.7 * t * rough; }, DIG);
    const sandF = Z0 - 0.2 + span(p, sSand + 0.01, sLines) * (Z1 - Z0 + 0.4);
    lSand.update((z, x, n) => { if (p < sSand + 0.004) return STONE - 0.05; const ahead = z > sandF; const mound = ahead ? clamp(1 - (z - sandF) / 0.5) * 0.12 : 0; return z < sandF ? SAND + n : (z - sandF < 0.5 ? STONE + mound + n * 4 : STONE - 0.05); }, STONE - 0.01);

    ps.forEach((s, i) => {
      const t = span(p, sStone + (s.z - Z0) / (Z1 - Z0) * 0.065 + s.j * 0.1, sStone + 0.03 + (s.z - Z0) / (Z1 - Z0) * 0.065 + s.j * 0.1);
      o3.position.set(s.x, STONE + 0.04 + (1 - t * t) * 4, s.z); o3.rotation.set(s.r + t * 5, s.r, t * 3);
      o3.scale.setScalar(t <= 0 || p > sSand ? 0 : s.s * (s.z < ff ? 0.001 : 1)); o3.updateMatrix(); pour.setMatrixAt(i, o3.matrix);
    });
    pour.instanceMatrix.needsUpdate = true; pour.visible = p > sStone && p < sSand;

    // digger works backwards from the house to the road, then is lifted away
    const dt = span(p, sDig - 0.01, sStone - 0.015), leave = span(p, sStone - 0.015, sStone + 0.03);
    digger.visible = leave < 1; digger.position.set(2.3, 0.02 + away(leave), Math.min(5.6, Math.max(1.6, dig + 2.5)));
    const cyc = dt * 5, c = cyc - Math.floor(cyc), swing = dt >= 1 ? 0 : smooth(span(c, 0.45, 0.65)) - smooth(span(c, 0.8, 1));
    const scoop = smooth(span(c, 0, 0.35)) - smooth(span(c, 0.7, 1));
    cab.rotation.y = swing * 1.5; boom.rotation.x = 0.62 + (dt > 0 ? swing * 0.2 - Math.sin(c * 6.28) * 0.12 : 0); stick.rotation.x = -1.5 - scoop * 0.55 + (dt > 0 ? 0 : 0.2); bucket.rotation.x = -0.2 + scoop * 1.1 - swing * 0.2;
    load.visible = c > 0.3 && c < 0.72 && dt > 0 && dt < 1;
    const fill = span(p, sDig + 0.02, sStone - 0.02);
    heap.visible = fill > 0.02; heap.position.y = 0.1 + fill * 0.75; rubble.forEach((r, i) => { r.visible = fill > i / 40; });
    const skipOut = span(p, sPlant - 0.02, sPlant + 0.03); skip.visible = skipOut < 1; skip.position.y = -0.13 + away(skipOut);

    const pa = span(p, sStone + 0.045, sSand - 0.005), pb = span(p, sKerb + 0.045, sPlant - 0.008), onB = p > sKerb + 0.02, pt = onB ? pb : pa;
    const pin = onB ? span(p, sKerb + 0.025, sKerb + 0.045) : span(p, sStone + 0.025, sStone + 0.045), pout = onB ? span(p, sPlant - 0.008, sPlant + 0.02) : span(p, sSand - 0.005, sSand + 0.02);
    plate.visible = pin > 0 && pout < 1;
    plate.position.set(2.5 + Math.sin(pt * 20) * 1.45, (onB ? 0.005 : STONE) + away(1 - pin) + away(pout), Z0 + 0.5 + pt * (Z1 - Z0 - 1));
    plate.rotation.y = Math.cos(pt * 20) * 0.7 + Math.PI;
    st.shake = pt > 0 && pt < 1;

    screed.visible = p > sSand - 0.015 && p < sLines + 0.025;
    const so = span(p, sLines, sLines + 0.025);
    screed.position.set(Math.sin(sandF * 7) * 0.1, SAND + away(span(p, sSand + 0.008, sSand - 0.015)) + away(so), sandF);
    rails.forEach(r => { r.visible = p > sSand && p < sLines + 0.01; });

    pegs.forEach((g, i) => { const t = back(span(p, sLines + i * 0.004, sLines + 0.022 + i * 0.004)), out = span(p, sKerb - 0.02, sKerb + 0.01); g.visible = p > sLines + i * 0.004 && out < 1; g.position.y = 0.06 + (1 - t) * 1.2 + away(out); });
    lines.forEach((l, i) => { const t = smooth(span(p, sLines + 0.022 + i * 0.008, sLines + 0.034 + i * 0.008)), out = span(p, sKerb - 0.03, sKerb - 0.01); l.visible = t > 0 && out < 1; l.scale.set(1, Math.max(0.001, t * (1 - out)), 1); });
    const li = span(p, sLines + 0.045, sLines + 0.062), lo = span(p, sBlocks + 0.02, sBlocks + 0.04);
    level.visible = li > 0 && lo < 1; level.position.set(2.3, 0.3 + away(1 - li) * 0.4 + away(lo), 1.35); level.rotation.z = (1 - li) * 0.5;

    const bt = span(p, sBlocks, sKerb - 0.015), n = units.length, win = 24, head = bt * (n + win);
    for (let i = 0; i < n; i++) {
      const u = units[i], t = clamp((head - i) / win);
      if (t <= 0) { o3.scale.setScalar(0); }
      else { const e = t * t; o3.position.set(u.x, SAND + (1 - e) * u.h, u.z); o3.rotation.set((1 - e) * u.spin * 0.4, (1 - e) * u.spin, (1 - e) * u.spin * 0.3); o3.scale.set(u.w, 0.12, u.d); }
      o3.updateMatrix(); blocks.setMatrixAt(i, o3.matrix);
    }
    blocks.instanceMatrix.needsUpdate = true; blocks.visible = bt > 0;

    const kn = kerbs.length;
    kerbs.forEach((k, i) => { const t = span(p, sKerb - 0.012 + i / kn * 0.05, sKerb + 0.006 + i / kn * 0.05); k.visible = t > 0; k.position.y = k.userData.y + (1 - t * t) * 1.6; k.rotation.z = (1 - t) * 0.6; });
    bedding.visible = p > sKerb - 0.012;

    const gr = span(p, sPlant, sRain - 0.01);
    bedTop.visible = p > sPlant - 0.02; bedTop.scale.x = Math.max(0.001, smooth(span(p, sPlant - 0.02, sPlant + 0.01)));
    clumps.forEach((g, i) => { const t = back(span(gr, 0.1 + i * 0.03, 0.4 + i * 0.03)); g.visible = gr > 0.1 + i * 0.03; g.scale.setScalar(Math.max(0.001, t)); });
    const tt = span(gr, 0.15, 0.8); tree.visible = tt > 0; tree.scale.setScalar(Math.max(0.001, back(tt))); 
    M.lawn.color.lerpColors(lawnOld, lawnNew, gr);

    const wet = smooth(span(p, sRain + 0.005, sRain + 0.06)) * (1 - 0.65 * smooth(span(p, 0.975, 1)));
    st.wet = wet;
    mBlock.roughness = 0.9 - wet * 0.55; mBlock.color.lerpColors(dryC, wetC, wet);
    [M.tar, M.conc, M.roof].forEach(m => m.color.lerpColors(dryC, wetC, wet * 0.8)); M.tar.roughness = 0.92 - wet * 0.5;
    sun.intensity = 2.9 - wet * 1.5; hemi.intensity = 1.55 - wet * 0.1;

    // camera: a slow swing round, close for the herringbone, low for the section
    const az = 0.62 + smooth(span(p, 0, 0.45)) * 0.16 + smooth(span(p, 0.6, 0.8)) * -0.08 + smooth(span(p, sRain, 1)) * 0.17;
    const el = 0.56 - smooth(span(p, sRain, 1)) * 0.11 + smooth(span(p, sLines, sBlocks + 0.05)) * 0.12 * (1 - smooth(span(p, sKerb, sPlant)));
    const close = smooth(span(p, sDig - 0.02, sDig + 0.06)) * 0.45 + smooth(span(p, sLines, sBlocks + 0.04)) * 0.45 - smooth(span(p, sKerb, sPlant + 0.02)) * 0.6 + smooth(span(p, sRain, sRain + 0.05)) * 0.62 - smooth(span(p, 0.965, 1)) * 0.5;
    st.close = close; st.az = az; st.el = el;
  }

  const tgt = new THREE.Vector3(), wide = new THREE.Vector3(-0.6, 2.75, 0.5), near = new THREE.Vector3(2.1, 0.5, 1.6);
  function frame(time) {
    if (st.p !== last || st.intro < 1) renderer.shadowMap.needsUpdate = true;
    if (st.p !== last) { build(st.p); last = st.p; }
    const t = time || 0;
    if (st.shake && plate.visible) plate.position.y += Math.sin(t * 90) * 0.012;
    if (digger.visible && st.p > 0) { cab.position.y = 0.4 + Math.sin(t * 40) * 0.004; }
    tree.rotation.z = Math.sin(t * 1.3) * 0.012;
    clumps.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.8 + i) * 0.035 * (1 + st.wet); });
    rain.material.opacity = st.wet * 0.95; rain.visible = st.wet > 0.02;
    seep.visible = splash.visible = st.wet > 0.02;
    if (rain.visible) {
      rainDrops.forEach((d, i) => { const y = 8.5 - ((t * d.v * 9 + d.o * 9.2) % 8.8), q = i * 6; rp[q] = d.x - y * 0.06; rp[q + 1] = y; rp[q + 2] = d.z; rp[q + 3] = d.x - (y + 0.5) * 0.06; rp[q + 4] = y + 0.5; rp[q + 5] = d.z; });
      rg.attributes.position.needsUpdate = true;
      seeps.forEach((s, i) => {
        const f = (t * s.v * 0.35 + s.o) % 1, y = -0.02 - f * 1.38, inStone = y < STONE && y > DIG;
        o3.position.set(X1 + 0.02, y, s.z + (inStone ? Math.sin(y * 24 + s.w) * 0.06 : Math.sin(s.w + y * 3) * 0.02)); o3.rotation.set(0, 0, 0);
        const k = Math.sin(f * Math.PI) * st.wet; o3.scale.set(0.3 * k, k * 1.25, 0.8 * k); o3.updateMatrix(); seep.setMatrixAt(i, o3.matrix);
      });
      seep.instanceMatrix.needsUpdate = true;
      spl.forEach((s, i) => { const f = (t * 1.6 + s.o) % 1; o3.position.set(s.x, 0.02, s.z); o3.rotation.set(-Math.PI / 2, 0, 0); o3.scale.setScalar(f * 0.12 * (1 - f) * 3.4 * st.wet); o3.updateMatrix(); splash.setMatrixAt(i, o3.matrix); });
      splash.instanceMatrix.needsUpdate = true;
    }
    // portrait screens need a smaller view, so the model keeps its width
    const wideH = st.aspect < 1.2 ? Math.max(24, 16 / Math.max(st.aspect, 0.55)) : 16.4;
    const nearH = st.aspect < 1.2 ? Math.max(14.5, 8.3 / Math.max(st.aspect, 0.55)) : 8.4;
    const h = (wideH + (nearH - wideH) * st.close) * (1 + (1 - st.intro) * 0.25) / (st.zoom || 1);
    tgt.lerpVectors(wide, near, st.close);
    const az = st.az + (1 - st.intro) * -0.5, d = 30;
    cam.position.set(tgt.x + Math.sin(az) * Math.cos(st.el) * d, tgt.y + Math.sin(st.el) * d, tgt.z + Math.cos(az) * Math.cos(st.el) * d);
    cam.lookAt(tgt);
    cam.top = h / 2; cam.bottom = -h / 2; cam.left = -h / 2 * st.aspect; cam.right = h / 2 * st.aspect;
    // slide the picture so the model sits beside the words
    const sx = (st.shiftX || 0) * (1 + 0.15 * st.close), sy = (st.shiftY || 0) - (st.aspect < 1.2 ? 0.1 : 0.04) * st.close;
    cam.left -= sx * h * st.aspect; cam.right -= sx * h * st.aspect; cam.top -= sy * h; cam.bottom -= sy * h;
    cam.updateProjectionMatrix();
    renderer.render(scene, cam);
  }
  return {
    st, frame, house, plot, paving,
    resize(w, h, dpr) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); st.aspect = w / h; },
    /* the opening: the model rises out of the table, house first */
    introParts: [plot, house, skip, digger]
  };
}
