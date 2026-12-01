// The hotel as one 3D world. Six places, one camera. Page code feeds it a position u (0 at the gate, 6 at the finale) and the booking state.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const sm = t => t * t * (3 - 2 * t);
const span = (v, a, b) => clamp((v - a) / (b - a));
const rng = n => () => (n = (n * 16807) % 2147483647) / 2147483647;
const PAL = { ink: '#0f1522', indigo: '#1d2a52', marigold: '#f4a62a', vermilion: '#d4472a', neem: '#4f8f5a', sand: '#e8c9a0', terracotta: '#b85c3c', brass: '#c99a3e', cream: '#f6e9d2' };

function tex(w, h, fn, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) t.repeat.set(rep[0], rep[1]); return t;
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0 }, o));
const brassM = () => std(PAL.brass, { metalness: 1, roughness: 0.32 });
const glowTex = tex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
function add(parent, m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); parent.add(m); return m; }
const rbox = (w, h, d, r, mat) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), mat);
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const cyl = (rt, rb, h, mat, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
const lathe = (pts, mat, seg = 40) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), mat);
function archShape(w, h) { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); return s; }
function archFrame(w, h, t, depth, mat) { // stone frame around an opening
  const s = archShape(w + t * 2, h + t), hole = archShape(w, h); s.holes.push(new THREE.Path(hole.getPoints(24)));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), mat); m.position.z = -depth / 2; const g = new THREE.Group(); g.add(m); return g;
}
function points(n, size, color, fill, opts = {}) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); fill(a);
  const m = new THREE.Points(g, new THREE.PointsMaterial(Object.assign({ map: glowTex, size, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color }, opts)));
  m.frustumCulled = false; return m;
}

// ---- time of day
const SKY = [
  [0.0, '#6a6fa6', '#f3a37a', '#ffb27a', 0.9],
  [0.2, '#6fa8d8', '#ffe2b0', '#ffe9c4', 1.9],
  [0.5, '#3f8fd6', '#cfe6f0', '#fff6e8', 2.4],
  [0.75, '#2b2a62', '#f08a4b', '#ff9a5a', 0.7],
  [1.0, '#060a1a', '#1b2246', '#8fa8ff', 0.5],
];
function sky(t) {
  let i = 0; while (i < SKY.length - 2 && t > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]));
  const c = j => new THREE.Color(a[j]).lerp(new THREE.Color(b[j]), k);
  return { top: c(1), hor: c(2), sun: c(3), sunI: mix(a[4], b[4], k) };
}
export const clock = t => { const h = 6 + t * 16.5, hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 5) * 5; return ((hh + 11) % 12 + 1) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' am' : ' pm'); };

// ---- textures
function facadeTex(wm, hm, door, lit) {
  const ppm = 80, W = wm * ppm, H = hm * ppm, R = rng(door ? 7 : 11);
  return tex(W, H, (g) => {
    if (!lit) {
      const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#c9694a'); gr.addColorStop(1, '#a8503a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${R() > 0.5 ? '255,220,170' : '70,30,20'},${R() * 0.06})`; g.fillRect(R() * W, R() * H, 2 + R() * 30, 1 + R() * 6); }
      g.fillStyle = '#e2b27c'; g.fillRect(0, H * 0.46, W, 10); g.fillRect(0, H - 22, W, 22); g.fillRect(0, 0, W, 18);
    } else { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
    const n = Math.round(wm / 3.2), step = W / n;
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) {
      const cx = step * (i + 0.5), ww = 96, hh = 150, by = row ? H * 0.43 : H - 30; if (door && Math.abs(cx - W / 2) < 150 && !row) continue;
      const on = R() < 0.62;
      g.save(); g.beginPath(); g.moveTo(cx - ww / 2, by); g.lineTo(cx - ww / 2, by - hh + ww / 2); g.arc(cx, by - hh + ww / 2, ww / 2, Math.PI, 0); g.lineTo(cx + ww / 2, by); g.closePath();
      if (lit) { if (on) { g.fillStyle = R() > 0.5 ? '#ffb94a' : '#ff9d3a'; g.fill(); } } else { g.fillStyle = on ? '#4a2a1a' : '#1b1426'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#e8c9a0'; g.stroke(); }
      g.clip(); g.strokeStyle = lit ? '#000' : '#e8c9a0'; g.lineWidth = 4;
      for (let k = -hh; k < ww + hh; k += 22) { g.beginPath(); g.moveTo(cx - ww / 2 + k, by - hh); g.lineTo(cx - ww / 2 + k - hh, by); g.stroke(); g.beginPath(); g.moveTo(cx - ww / 2 + k - hh, by - hh); g.lineTo(cx - ww / 2 + k, by); g.stroke(); }
      g.restore();
    }
    if (door) { // cut the doorway out. alpha 0 inside the arch
      const cw = 3.2 * ppm, ch = 4.8 * ppm; g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(W / 2 - cw / 2, H); g.lineTo(W / 2 - cw / 2, H - ch + cw / 2); g.arc(W / 2, H - ch + cw / 2, cw / 2, Math.PI, 0); g.lineTo(W / 2 + cw / 2, H); g.fill(); g.restore();
    }
  });
}
function signTex() { return tex(1024, 256, g => { g.fillStyle = '#0d1b33'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#f4a62a'; g.lineWidth = 8; g.strokeRect(14, 14, 996, 228); g.fillStyle = '#f4a62a'; g.font = '120px "Yatra One", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Neem Court', 512, 138); }); }
function tileTex() {
  return tex(1536, 1536, (g, W) => {
    g.fillStyle = '#7c4a36'; g.fillRect(0, 0, W, W); const n = 24, s = W / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 2 ? '#8c5740' : '#6f402e'; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); g.fillStyle = 'rgba(232,201,160,.22)'; g.beginPath(); g.moveTo(i * s + s / 2, j * s + 8); g.lineTo(i * s + s - 8, j * s + s / 2); g.lineTo(i * s + s / 2, j * s + s - 8); g.lineTo(i * s + 8, j * s + s / 2); g.closePath(); g.fill(); }
    const c = W / 2; // rangoli rings around the fountain
    const ring = (r, col, w, dash) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); g.setLineDash([]); };
    g.fillStyle = '#e8c9a0'; g.beginPath(); g.arc(c, c, 330, 0, 7); g.fill(); ring(318, '#d4472a', 18); ring(268, '#f4a62a', 26, [6, 22]); ring(210, '#2f6b4c', 30);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; g.save(); g.translate(c, c); g.rotate(a); g.fillStyle = k % 2 ? '#d4472a' : '#f4a62a'; g.beginPath(); g.moveTo(0, -300); g.quadraticCurveTo(34, -240, 0, -180); g.quadraticCurveTo(-34, -240, 0, -300); g.fill(); g.restore(); }
  });
}
function wallTex() {
  return tex(512, 512, g => { g.fillStyle = '#1f2b55'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(244,166,42,.30)'; g.fillStyle = 'rgba(244,166,42,.22)'; g.lineWidth = 3;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + 64 + (j % 2) * 0, y = j * 128 + 64; g.save(); g.translate(x, y); for (let k = 0; k < 6; k++) { g.rotate(1.047); g.beginPath(); g.ellipse(0, -24, 9, 22, 0, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); g.restore(); } });
}
function plankTex() { return tex(512, 512, (g) => { const R = rng(3); for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(24,${40 + R() * 10}%,${22 + R() * 8}%)`; g.fillRect(0, i * 64, 512, 62); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * 64 + 62, 512, 2); for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(255,200,140,.08)'; g.fillRect(R() * 512, i * 64 + R() * 60, 40 + R() * 150, 1.5); } } }, [3, 3]); }
function dhurrie() { return tex(512, 512, (g) => { g.fillStyle = '#d4472a'; g.fillRect(0, 0, 512, 512); const cols = ['#f4a62a', '#e8c9a0', '#1d2a52', '#4f8f5a']; for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.fillRect(i * 28 + 20, 20, 16, 472); g.fillRect(20, i * 28 + 20, 472, 16); } g.fillStyle = '#1d2a52'; g.beginPath(); g.moveTo(256, 120); g.lineTo(392, 256); g.lineTo(256, 392); g.lineTo(120, 256); g.fill(); g.fillStyle = '#f4a62a'; g.beginPath(); g.moveTo(256, 170); g.lineTo(342, 256); g.lineTo(256, 342); g.lineTo(170, 256); g.fill(); g.fillStyle = '#d4472a'; g.beginPath(); g.arc(256, 256, 34, 0, 7); g.fill(); }); }
function marble() { return tex(512, 512, (g) => { const R = rng(9); g.fillStyle = '#d9c9ae'; g.fillRect(0, 0, 512, 512); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { g.fillStyle = (i + j) % 2 ? '#d8c6a0' : '#8a7458'; g.fillRect(i * 256 + 3, j * 256 + 3, 250, 250); } g.strokeStyle = 'rgba(255,255,255,.14)'; for (let k = 0; k < 18; k++) { g.beginPath(); g.moveTo(R() * 512, R() * 512); g.bezierCurveTo(R() * 512, R() * 512, R() * 512, R() * 512, R() * 512, R() * 512); g.stroke(); } }, [6, 6]); }

// ---- the world
export function createWorld(canvas, { small = false, onLost = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (renderer.getContext().isContextLost()) throw new Error('context lost');
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.5), ready = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(small ? 62 : 46, 1, 0.1, 400);
  // reflections for brass and glass: a few warm and cool panels
  { const e = new THREE.Scene(), b = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); e.add(m); };
    b(0, 0, 0, 30, 20, 30, 0x30283a, 0.7); b(0, 9.5, 0, 12, 0.2, 6, 0xffd9a0, 6); b(-13, 3, 2, 0.2, 8, 6, 0xffb060, 5); b(13, 4, -3, 0.2, 8, 7, 0x8fa8ff, 2.5); b(2, 3, 14, 10, 4, 0.2, 0xfff0d8, 3);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(e, 0.02).texture; pm.dispose(); scene.environmentIntensity = 0.5; }
  const hemi = new THREE.HemisphereLight(0x8899cc, 0x40281a, 0.5); scene.add(hemi);
  const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;uniform vec3 top;uniform vec3 hor;void main(){float h=clamp(normalize(p).y*1.6+.08,0.,1.);gl_FragColor=vec4(mix(hor,top,pow(h,.7)),1.);}' }));
  dome.renderOrder = -10; scene.add(dome);
  const stars = points(420, 1.6, 0xfff2d8, a => { const R = rng(5); for (let i = 0; i < 420; i++) { const th = R() * 6.283, ph = Math.acos(R() * 0.9 + 0.1); a[i * 3] = 250 * Math.sin(ph) * Math.cos(th); a[i * 3 + 1] = 250 * Math.cos(ph); a[i * 3 + 2] = 250 * Math.sin(ph) * Math.sin(th); } }, { fog: false }); scene.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xdfe8ff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); moon.scale.set(40, 40, 1); moon.position.set(-60, 90, -190); scene.add(moon);
  scene.fog = new THREE.Fog(0x101828, 40, 160);

  const places = [];  // one group per place, with its own lights
  const mkPlace = (x = 0) => { const g = new THREE.Group(); g.position.x = x; scene.add(g); g.visible = false; places.push(g); return g; };
  const lights = (g, list) => list.map(([c, i, x, y, z, d]) => { const l = new THREE.PointLight(c, i, d || 0, 2); l.position.set(x, y, z); g.add(l); return l; });
  const tickers = [];

  // =============== place 0: courtyard and room, one world ===============
  const A = mkPlace(0), ground = new THREE.Group(); A.add(ground);
  add(A, new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), std('#fff', { map: tileTex(), roughness: 0.55, metalness: 0.05 })), 0, 0, -2);
  add(A, new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), std('#1a1618', { roughness: 0.95 })), 0, -0.02, 20);
  // facade with the doorway cut out, lit windows on an emissive twin
  const faceMat = std('#fff', { map: facadeTex(26, 10, true, false), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 });
  faceMat.emissiveMap = facadeTex(26, 10, true, true); faceMat.emissive = new THREE.Color('#ffffff'); faceMat.emissiveIntensity = 1.2;
  add(A, new THREE.Mesh(new THREE.PlaneGeometry(26, 10), faceMat), 0, 5, -14);
  const stone = std('#d8aa74', { roughness: 0.85 });
  const frame = archFrame(3.2, 4.8, 0.42, 0.9, stone); add(A, frame, 0, 0, -14);
  add(A, rbox(5.6, 0.4, 1, 0.12, stone), 0, 5.55, -14.1);
  add(A, new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), std('#fff', { map: signTex(), emissive: '#ffffff', emissiveMap: signTex(), emissiveIntensity: 0.55 })), 0, 6.4, -13.6);
  for (const s of [-1, 1]) { // roof edge, domes and finials
    add(A, box(26, 0.7, 1.1, stone), 0, 10.2, -14);
    for (const x of [6.5, 10.5]) { const k = add(A, new THREE.Group(), s * x, 10.5, -14); add(k, cyl(0.15, 0.15, 1.2, stone, 12), 0, 0.6, 0); k.children[0].position.y = 0.6; const base = box(2.2, 1.9, 2.2, stone); base.position.y = 0.95; k.add(base); const d = new THREE.Mesh(new THREE.SphereGeometry(1.25, 24, 12, 0, 6.283, 0, 1.57), std('#cfa66a', { roughness: 0.6 })); d.position.y = 1.9; k.add(d); const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.9, 8), brassM()); f.position.y = 3.5; k.add(f); }
  }
  // marigold garland over the door
  { const n = 70, ig = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), std('#f4a62a', { emissive: '#d07a10', emissiveIntensity: 0.5 }), n), d = new THREE.Object3D(), R = rng(2);
    for (let i = 0; i < n; i++) { const a = Math.PI * (i / (n - 1)), x = Math.cos(a) * 1.95, y = 4.8 - 1.6 + Math.sin(a) * 1.95; d.position.set(x, y + (R() - 0.5) * 0.1, -13.5); const sc = 0.8 + R() * 0.7; d.scale.setScalar(sc); d.updateMatrix(); ig.setMatrixAt(i, d.matrix); ig.setColorAt(i, new THREE.Color(R() > 0.3 ? '#f4a62a' : '#d4472a')); }
    A.add(ig); }
  // wings
  for (const s of [-1, 1]) {
    const wm = std('#fff', { map: facadeTex(24, 10, false, false), roughness: 0.9 }); wm.emissiveMap = facadeTex(24, 10, false, true); wm.emissive = new THREE.Color('#fff'); wm.emissiveIntensity = 1.1;
    const w = add(A, new THREE.Mesh(new THREE.PlaneGeometry(24, 10), wm), s * 13, 5, -2); w.rotation.y = -s * Math.PI / 2;
    add(A, box(1.1, 0.7, 24, stone), s * 13, 10.2, -2);
    for (let i = 0; i < 6; i++) add(A, rbox(0.7, 4, 0.7, 0.2, stone), s * 12.4, 2, -12 + i * 4.4);
  }
  // gate pillars with lamps, behind the camera start
  for (const s of [-1, 1]) { add(A, rbox(1.1, 4, 1.1, 0.2, stone), s * 3.2, 2, 12); const l = add(A, new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), std('#ffb94a', { emissive: '#ffa030', emissiveIntensity: 2.2 })), s * 3.2, 4.5, 12); l.userData.flick = 1; }
  // fountain
  const fount = new THREE.Group(); A.add(fount); fount.position.set(0, 0, -2);
  add(fount, lathe([[0, 0], [2.4, 0], [2.5, 0.2], [2.5, 0.65], [2.3, 0.7], [2.3, 0.5], [0, 0.5]], std('#e2c79a', { roughness: 0.7 })));
  add(fount, lathe([[0, 0.5], [2.3, 0.5], [2.3, 0.58], [0, 0.58]], std('#2c6d8a', { roughness: 0.15, metalness: 0.2, emissive: '#0b2a3a', emissiveIntensity: 0.6 })));
  add(fount, lathe([[0.001, 0.5], [0.4, 0.5], [0.3, 1.2], [0.2, 1.6], [0.5, 1.7], [1.0, 1.9], [0.7, 2.0], [0.001, 2.0]], std('#e2c79a', { roughness: 0.65 })));
  const NW = 260, wData = []; { const R = rng(4); for (let i = 0; i < NW; i++) wData.push([R() * 6.283, 1.2 + R() * 1.3, R()]); }
  const water = points(NW, 0.16, 0xbfe6ff, () => {}, { opacity: 0.8 }); water.position.y = 2.0; fount.add(water);
  const rings = []; for (let i = 0; i < 3; i++) { const r = add(fount, new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.4, depthWrite: false })), 0, 0.6, 0); rings.push(r); }
  // neem tree
  const tree = new THREE.Group(); tree.position.set(-7, 0, 0); A.add(tree);
  { const tm = std('#4a3326', { roughness: 1 }); const tr = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.3, 1.4, 0.1), new THREE.Vector3(-0.1, 2.8, -0.1), new THREE.Vector3(0.2, 3.8, 0)]), 20, 0.42, 10), tm); tree.add(tr);
    for (const [bx, by, bz] of [[-1.6, 5.1, 0.6], [1.7, 5.0, -0.5], [0.2, 5.2, 1.5]]) { tree.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 3.4, 0), new THREE.Vector3(bx * 0.5, 4.2, bz * 0.5), new THREE.Vector3(bx, by - 0.3, bz)]), 10, 0.14, 6), tm)); }
    const R = rng(12); const g = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 46; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 3.0, m = std(new THREE.Color().setHSL(0.30 + R() * 0.05, 0.42 + R() * 0.15, 0.20 + R() * 0.14), { roughness: 0.9, flatShading: true }), c = new THREE.Mesh(g, m); const s = 0.9 + R() * 1.1; c.scale.set(s * 1.2, s * 0.8, s * 1.2); c.position.set(Math.cos(a) * r, 5.2 + R() * 2.6 - r * 0.15, Math.sin(a) * r); tree.add(c); }
    add(tree, new THREE.Mesh(new THREE.CircleGeometry(3.4, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })), 0, 0.03, 0); }
  // lantern strings
  const LN = 54, lant = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 10), std('#ffb347', { emissive: '#ff9a2a', emissiveIntensity: 2.4, roughness: 0.6 }), LN), ld = new THREE.Object3D(), lpos = [];
  { const lines = [[[-12.4, 7.6, -9], [12.4, 7.6, -9], 1.4], [[-12.4, 8.0, -3], [12.4, 8.0, -3], 1.7], [[-12.4, 7.4, 4], [12.4, 7.4, 4], 1.5]]; const R = rng(8); let i = 0;
    for (const [a, b, sag] of lines) for (let k = 0; k < LN / 3; k++) { const t = (k + 0.5) / (LN / 3), x = mix(a[0], b[0], t), z = mix(a[2], b[2], t), y = mix(a[1], b[1], t) - Math.sin(t * Math.PI) * sag; lpos.push([x, y - 0.35, z, R() * 6.28]); i++; }
    for (const [a, b, sag] of lines) { const pts = []; for (let k = 0; k <= 24; k++) { const t = k / 24; pts.push(new THREE.Vector3(mix(a[0], b[0], t), mix(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, mix(a[2], b[2], t))); } A.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2a1a10 }))); } }
  A.add(lant);
  const halo = points(LN, 2.6, 0xffa63c, a => { lpos.forEach((p, i) => { a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }); }, { opacity: 0.55 }); A.add(halo);
  const lampLights = lights(A, [[0xffa84a, 90, -7, 5, 2, 30], [0xffa84a, 90, 7, 5, 2, 30], [0xffb46a, 70, 0, 4.5, -10, 28], [0xff9a3a, 30, 0, 1.2, 13, 18]]);
  const fire = points(70, 0.22, 0xffd36a, () => {}, { opacity: 0.9 }); A.add(fire); const fd = []; { const R = rng(21); for (let i = 0; i < 70; i++) fd.push([R() * 6.28, R() * 6.28, 0.3 + R() * 0.6, R() * 20 - 10, R() * 3 + 0.5, R() * 14 - 4]); }
  const leaves = points(40, 0.2, 0x7fae5a, () => {}, { opacity: 0.8, blending: THREE.NormalBlending }); tree.add(leaves); const lf = []; { const R = rng(33); for (let i = 0; i < 40; i++) lf.push([R(), R() * 6.28, R() * 3]); }

  // the room, behind the door
  const room = new THREE.Group(); room.position.z = -20; A.add(room);   // room spans z -14 to -26, x -6..6, height 4.6
  { const wt = wallTex(); wt.repeat.set(3, 1.5); const wm = std('#fff', { map: wt, roughness: 0.9 }), floorM = std('#fff', { map: plankTex(), roughness: 0.5, metalness: 0.05 });
    add(room, new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), floorM), 0, 0.01, 0);
    add(room, new THREE.Mesh(new THREE.PlaneGeometry(12, 4.6), wm), 0, 2.3, -6);
    const lw = add(room, new THREE.Mesh(new THREE.PlaneGeometry(12, 4.6), wm), -6, 2.3, 0); lw.rotation.y = Math.PI / 2;
    const rw = add(room, new THREE.Mesh(new THREE.PlaneGeometry(12, 4.6), wm), 6, 2.3, 0); rw.rotation.y = -Math.PI / 2;
    const rf = add(room, new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(Math.PI / 2), std('#2a1c16', { roughness: 0.9 })), 0, 4.6, 0);
    for (let i = 0; i < 5; i++) add(room, box(12, 0.26, 0.3, std('#3a2418')), 0, 4.45, -5 + i * 2.5);
    add(room, box(12, 0.12, 0.2, brassM()), 0, 0.12, -5.95);
    // arched window on the left wall: a dark frame in front, glass shows the sky
    const wf = archFrame(2.0, 2.8, 0.18, 0.3, std('#3a2418')); wf.rotation.y = Math.PI / 2; add(room, wf, -5.88, 1.1, -1.5);
    const gl = add(room, new THREE.Mesh(new THREE.ShapeGeometry(archShape(2.0, 2.8)), new THREE.MeshBasicMaterial({ color: 0xffffff })), -5.97, 1.1, -1.5); gl.rotation.y = Math.PI / 2; room.userData.glass = gl;
    for (const k of [-0.5, 0.5]) { const b = add(room, box(0.05, 2.5, 0.05, std('#3a2418')), -5.94, 1.9, -1.5 + k * 0.0); b.visible = false; }
    // bed
    const bed = add(room, new THREE.Group(), 0, 0, -3.8);
    const wood = std('#5a3622', { roughness: 0.55 });
    add(bed, rbox(2.5, 0.5, 3.2, 0.1, wood), 0, 0.3, 0.1);
    add(bed, rbox(2.35, 0.34, 3.0, 0.14, std('#f2e8d4', { roughness: 0.95 })), 0, 0.68, 0.1);
    add(bed, rbox(2.4, 0.08, 1.7, 0.03, std('#fff', { map: dhurrie(), roughness: 0.95 })), 0, 0.88, 0.75);
    const hb = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(2.7, 2.4), { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }), wood); hb.position.set(0, 0.2, -1.55); bed.add(hb);
    add(bed, new THREE.Mesh(new THREE.ShapeGeometry(archShape(2.1, 1.9)), std('#d4472a', { roughness: 0.9, side: THREE.DoubleSide })), 0, 0.5, -1.36);
    for (const x of [-0.6, 0.6]) add(bed, rbox(0.9, 0.2, 0.5, 0.09, std('#f6efe0', { roughness: 0.95 })), x, 1.0, -1.1);
    add(bed, cyl(0.22, 0.22, 1.9, std('#f4a62a', { roughness: 0.9 })), 0, 0.97, 0.3).rotation.z = Math.PI / 2;
    // side tables and lamps
    for (const s of [-1, 1]) { const t = add(room, new THREE.Group(), s * 1.9, 0, -4.9); add(t, rbox(0.7, 0.62, 0.55, 0.06, wood), 0, 0.31, 0); add(t, lathe([[0.001, 0], [0.16, 0], [0.2, 0.2], [0.14, 0.42], [0.04, 0.5], [0.001, 0.5]], brassM()), 0, 0.62, 0); const sh = add(t, new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.34, 20, 1, true), std('#ffd9a0', { emissive: '#ffb050', emissiveIntensity: 0.1, side: THREE.DoubleSide })), 0, 1.3, 0); room.userData['lamp' + s] = sh; }
    // rug, armchair, mirror
    add(room, new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), std('#fff', { map: dhurrie(), roughness: 1 })), 1.6, 0.02, -0.2);
    const ch = add(room, new THREE.Group(), 3.7, 0, -0.5); ch.rotation.y = -0.7; add(ch, rbox(1.1, 0.4, 1.0, 0.12, std('#1d2a52', { roughness: 0.9 })), 0, 0.45, 0); add(ch, rbox(1.1, 0.95, 0.28, 0.12, std('#1d2a52', { roughness: 0.9 })), 0, 0.95, -0.42); for (const [x, z] of [[-0.45, -0.4], [0.45, -0.4], [-0.45, 0.4], [0.45, 0.4]]) add(ch, cyl(0.05, 0.04, 0.3, brassM(), 10), x, 0.15, z);
    const mir = add(room, new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.5, 2.6)), std('#9fb0c8', { metalness: 1, roughness: 0.08 })), 4.2, 0.9, -5.94);
    add(room, archFrame(1.5, 2.6, 0.12, 0.12, brassM()), 4.2, 0.9, -5.9);
    // curtain: a soft mesh that sways
    const cg = new THREE.PlaneGeometry(1.1, 3.4, 12, 10); const cur = add(room, new THREE.Mesh(cg, std('#f6e9d2', { side: THREE.DoubleSide, roughness: 1, transparent: true, opacity: 0.8 })), -5.7, 2.0, -0.3); cur.rotation.y = Math.PI / 2; cur.userData.base = cg.attributes.position.array.slice(); room.userData.curtain = cur;
    // shaft of light and dust
    const shaft = add(room, new THREE.Mesh(new THREE.PlaneGeometry(2.4, 9), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffe2a8, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), -3.2, 1.7, -1.5); shaft.rotation.set(0, 0, -1.1); shaft.rotation.order = 'YXZ'; shaft.rotation.y = Math.PI / 2; room.userData.shaft = shaft;
    const dust = points(160, 0.07, 0xffe8c0, () => {}, { opacity: 0.0 }); room.add(dust); room.userData.dust = dust; room.userData.dd = Array.from({ length: 160 }, (_, i) => { const R = rng(i + 5); return [R(), R(), R(), R() * 6.28]; });
  }
  const roomLamps = lights(room, [[0xffc27a, 12, -1.9, 1.5, -4.9, 14], [0xffc27a, 12, 1.9, 1.5, -4.9, 14], [0xffb070, 8, 0, 3.8, 0, 16]]);
  const sunSpot = new THREE.SpotLight(0xffe9c4, 0, 22, 0.7, 0.6, 1.2); sunSpot.position.set(-9, 4.6, -1.5); sunSpot.target.position.set(1, 0, -2); room.add(sunSpot, sunSpot.target);

  // =============== place 1: the table ===============
  const B = mkPlace(100); const dining = new THREE.Group(); B.add(dining);
  add(B, new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), std('#8a8a98', { map: tileTex(), roughness: 0.5 })), 0, 0, 0);
  { const stoneM = std('#d8aa74'); for (let i = -3; i <= 3; i++) { add(B, rbox(0.8, 5, 0.8, 0.2, stoneM), i * 4, 2.5, -9); } add(B, box(30, 0.5, 1.2, stoneM), 0, 5.2, -9);
    for (let i = -3; i < 3; i++) { const af = archFrame(3.0, 3.6, 0.3, 0.8, stoneM); add(B, af, i * 4 + 2, 0, -9); }
    add(B, new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ color: 0x0b1020 })), 0, 6, -16);
    const R = rng(14); for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(1.4 + R(), 1), m = new THREE.Mesh(g, std('#1f4a2c', { flatShading: true })); m.position.set(-16 + i * 4 + R() * 2, 1.2 + R() * 2, -12 - R() * 3); B.add(m); } }
  const table = add(B, new THREE.Group(), 0, 0, 0);
  add(table, cyl(1.7, 1.7, 0.12, std('#5a3622', { roughness: 0.4 }), 48), 0, 1.0, 0); add(table, cyl(1.6, 1.6, 0.04, std('#c9bda5', { roughness: 0.95 }), 48), 0, 1.07, 0);
  add(table, cyl(0.16, 0.26, 1.0, std('#4a2c1a')), 0, 0.5, 0); add(table, cyl(0.9, 0.9, 0.08, std('#4a2c1a'), 24), 0, 0.04, 0);
  const seats = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, s = new THREE.Group(); s.position.set(Math.sin(a) * 2.5, 0, Math.cos(a) * 2.5); s.rotation.y = a + Math.PI; add(s, rbox(0.7, 0.1, 0.7, 0.04, std('#3a2418')), 0, 0.55, 0); add(s, rbox(0.7, 0.9, 0.08, 0.04, std('#3a2418')), 0, 1.0, -0.33); for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) add(s, cyl(0.03, 0.03, 0.55, std('#3a2418'), 8), x, 0.27, z); table.add(s); seats.push(s); }
  const sets = [], steamPts = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, g = new THREE.Group(); g.position.set(Math.sin(a) * 1.05, 1.1, Math.cos(a) * 1.05); g.rotation.y = a;
    add(g, lathe([[0.001, 0], [0.34, 0], [0.4, 0.03], [0.43, 0.06], [0.001, 0.06]], brassM(), 36), 0, 0, 0); add(g, new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 6, 40).rotateX(Math.PI / 2), std('#ffe3a0', { metalness: 1, roughness: 0.2 })), 0, 0.06, 0);
    const bits = new THREE.Group(); g.add(bits);
    const kat = []; for (let k = 0; k < 4; k++) { const b = new THREE.Group(), th = k / 4 * 6.283 + 0.4; b.position.set(Math.cos(th) * 0.2, 0.06, Math.sin(th) * 0.2); add(b, lathe([[0.001, 0], [0.08, 0], [0.11, 0.07], [0.105, 0.075], [0.07, 0.01], [0.001, 0.01]], brassM(), 20), 0, 0, 0); add(b, new THREE.Mesh(new THREE.CircleGeometry(0.095, 16).rotateX(-Math.PI / 2), std(['#d4472a', '#e9a21e', '#4f8f5a', '#f0e0b0'][k], { roughness: 0.5 })), 0, 0.055, 0); kat.push(b); bits.add(b); }
    const roti = add(g, cyl(0.2, 0.2, 0.025, std('#e7b66a', { roughness: 0.8 }), 28), 0, 0.09, 0); const cup = add(g, lathe([[0.001, 0], [0.09, 0], [0.12, 0.12], [0.11, 0.12], [0.08, 0.02], [0.001, 0.02]], std('#f4efe4', { roughness: 0.3 }), 20), 0.38, 0.06, -0.12);
    const gl = add(g, lathe([[0.001, 0], [0.05, 0], [0.065, 0.2], [0.001, 0.2]], std('#cfe8ff', { roughness: 0.05, transparent: true, opacity: 0.5 }), 14), -0.45, 0.04, 0.3);
    table.add(g); sets.push({ g, kat, roti, cup, gl, s: 0 });
  }
  const steam = points(60, 0.2, 0xffffff, () => {}, { opacity: 0.25, blending: THREE.NormalBlending }); table.add(steam); const sd = Array.from({ length: 60 }, (_, i) => { const R = rng(i + 90); return [R(), R(), R() * 4 | 0]; });
  const diyas = []; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, g = new THREE.Group(); g.position.set(Math.cos(a) * 0.38, 1.1, Math.sin(a) * 0.38); add(g, lathe([[0.001, 0], [0.08, 0], [0.1, 0.04], [0.07, 0.05], [0.001, 0.03]], std('#a8512e', { roughness: 0.8 }), 14)); const f = add(g, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), 0, 0.12, 0); f.scale.set(0.5, 0.5, 1); table.add(g); diyas.push(f); }
  add(table, new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.06, 8, 18).rotateX(Math.PI / 2), std('#f4a62a', { emissive: '#a05a08', emissiveIntensity: 0.4 })), 0, 1.16, 0);
  const dLights = lights(B, [[0xffb060, 16, 0, 2.6, 0, 14], [0xffa050, 40, -5, 4, -7, 18], [0xffa050, 40, 5, 4, -7, 18]]);
  { const sk = [], R = rng(31); for (let i = 0; i < 24; i++) { const l = add(B, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa030, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), (R() - 0.5) * 24, 3 + R() * 3, -6 - R() * 2); l.scale.set(1.2, 1.2, 1); } }
  const moths = points(40, 0.1, 0xffe2a0, () => {}, { opacity: 0.8 }); B.add(moths); const md = Array.from({ length: 40 }, (_, i) => { const R = rng(i + 400); return [R() * 6.28, R() * 6.28, R() * 6 + 3]; });

  // =============== place 2: the car ===============
  const Cc = mkPlace(200);
  add(Cc, new THREE.Mesh(new THREE.PlaneGeometry(80, 400).rotateX(-Math.PI / 2), std('#18191f', { roughness: 0.35, metalness: 0.2 })), 0, 0, 0);
  add(Cc, new THREE.Mesh(new THREE.PlaneGeometry(80, 400).rotateX(-Math.PI / 2), std('#232a26', { roughness: 1 })), 0, -0.03, 0);
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe8d8a8 }), 40); Cc.add(dashes);
  for (const x of [-4.8, 4.8]) add(Cc, box(0.15, 0.02, 400, new THREE.MeshBasicMaterial({ color: 0xe8e0c8 })), x, 0.012, 0);
  const lamps = []; for (let i = 0; i < 12; i++) { const z = -i * 22, s = i % 2 ? 1 : -1; const l = new THREE.Group(); l.position.set(s * 6.4, 0, z); add(l, cyl(0.08, 0.12, 6.4, std('#2a2a30'), 8), 0, 3.2, 0); add(l, box(1.6, 0.1, 0.1, std('#2a2a30')), -s * 0.7, 6.4, 0); const b = add(l, new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 })), -s * 1.4, 6.3, 0); const g = add(l, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb860, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), -s * 1.4, 6.3, 0); g.scale.set(6, 6, 1); Cc.add(l); lamps.push(l); }
  const car = new THREE.Group(); Cc.add(car);
  { const body = std('#15432f', { roughness: 0.28, metalness: 0.55 }), glass = std('#0a1018', { roughness: 0.05, metalness: 0.9 });
    add(car, rbox(1.85, 0.62, 4.6, 0.22, body), 0, 0.72, 0);
    add(car, rbox(1.6, 0.58, 2.2, 0.2, body), 0, 1.2, -0.25);
    add(car, rbox(1.52, 0.46, 2.0, 0.15, glass), 0, 1.24, -0.25);
    add(car, box(1.88, 0.07, 4.62, std('#f4a62a', { roughness: 0.4 })), 0, 0.82, 0);
    for (const [x, z] of [[-0.9, 1.45], [0.9, 1.45], [-0.9, -1.45], [0.9, -1.45]]) { const w = add(car, cyl(0.38, 0.38, 0.24, std('#0d0d0f', { roughness: 0.9 }), 24), x, 0.38, z); w.rotation.z = Math.PI / 2; const h = add(car, cyl(0.2, 0.2, 0.26, brassM(), 16), x, 0.38, z); h.rotation.z = Math.PI / 2; }
    const sign = add(car, rbox(0.7, 0.2, 0.22, 0.05, std('#fff', { emissive: '#ffcf70', emissiveIntensity: 1.2 })), 0, 1.62, -0.25);
    for (const x of [-0.62, 0.62]) { add(car, new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })), x, 0.78, 2.31); add(car, new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), new THREE.MeshBasicMaterial({ color: 0xff2a20 })), x, 0.78, -2.31).rotation.y = Math.PI; }
    add(car, rbox(1.2, 0.3, 0.7, 0.06, std('#7a4a2a', { roughness: 0.6 })), 0, 1.45, -1.0);  // a suitcase on the rack
  }
  const beams = new THREE.Group(); car.add(beams);
  for (const x of [-0.62, 0.62]) { const c = add(beams, new THREE.Mesh(new THREE.ConeGeometry(2.2, 12, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 6), new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), x, 0.78, 2.3); }
  const headL = new THREE.SpotLight(0xffe3b0, 0, 40, 0.5, 0.7, 1.4); headL.position.set(0, 0.9, 2.2); headL.target.position.set(0, 0, 14); car.add(headL, headL.target);
  { // terminal in the distance
    const tm = std('#2a3350', { roughness: 0.6 }); add(Cc, box(70, 9, 14, tm), 0, 4.5, -170);
    add(Cc, box(70, 3, 0.4, new THREE.MeshBasicMaterial({ color: 0xffd9a0 })), 0, 5.2, -162.9);
    const arr = tex(1024, 192, g => { g.fillStyle = '#0d1b33'; g.fillRect(0, 0, 1024, 192); g.fillStyle = '#f4a62a'; g.font = '110px "Yatra One", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Arrivals', 512, 100); });
    add(Cc, new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: arr })), 0, 11.2, -162.8);
    add(Cc, cyl(1.4, 2, 24, tm, 12), 34, 12, -170); add(Cc, cyl(3, 1.6, 3, std('#ffd9a0', { emissive: '#ffcf70', emissiveIntensity: 1.2 }), 12), 34, 25, -170);
  }
  const plane = new THREE.Group(); Cc.add(plane); add(plane, rbox(7, 0.7, 0.7, 0.3, std('#e8e8f0', { roughness: 0.4 })), 0, 0, 0); add(plane, rbox(0.8, 0.08, 6, 0.03, std('#cfcfd8')), -0.5, 0, 0); add(plane, box(1.2, 1.4, 0.08, std('#cfcfd8')), -3, 0.8, 0);
  for (const [c, z] of [[0xff3030, -3], [0x30ff60, 3]]) add(plane, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, transparent: true })), 0, 0, z).scale.set(2, 2, 1); plane.position.set(-60, 60, -140); plane.rotation.y = -0.5;
  const rain = points(300, 0.11, 0xb8d0ff, a => { const R = rng(77); for (let i = 0; i < 300; i++) { a[i * 3] = (R() - 0.5) * 30; a[i * 3 + 1] = R() * 12; a[i * 3 + 2] = (R() - 0.5) * 40; } }, { opacity: 0.45 }); Cc.add(rain);
  const carLights = lights(Cc, [[0xffb860, 140, -6, 7, -4, 40], [0xffb860, 140, 6, 7, -26, 40], [0x7f8fff, 60, 0, 12, -40, 90]]);

  // =============== place 3: the hall ===============
  const D = mkPlace(300);
  add(D, new THREE.Mesh(new THREE.PlaneGeometry(26, 44).rotateX(-Math.PI / 2), std('#fff', { map: marble(), roughness: 0.18, metalness: 0.15 })), 0, 0, 0);
  add(D, new THREE.Mesh(new THREE.PlaneGeometry(26, 44).rotateX(Math.PI / 2), std('#2a1c16')), 0, 9, 0);
  { const wt = wallTex(); wt.repeat.set(8, 2); for (const s of [-1, 1]) { const w = add(D, new THREE.Mesh(new THREE.PlaneGeometry(44, 9), std('#fff', { map: wt, roughness: 0.9 })), s * 13, 4.5, 0); w.rotation.y = -s * Math.PI / 2; }
    add(D, new THREE.Mesh(new THREE.PlaneGeometry(26, 9), std('#fff', { map: wt, roughness: 0.9 })), 0, 4.5, -22); add(D, new THREE.Mesh(new THREE.PlaneGeometry(26, 9), std('#fff', { map: wt, roughness: 0.9 })), 0, 4.5, 22).rotation.y = Math.PI;
    const stoneM = std('#d8aa74'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { add(D, rbox(0.9, 8.4, 0.9, 0.25, stoneM), s * 9.5, 4.2, -17 + i * 6.8); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = archFrame(5.4, 3, 0.35, 0.9, stoneM); a.position.set(s * 9.5, 5.6, -13.6 + i * 6.8); a.rotation.y = Math.PI / 2; D.add(a); }
  }
  const hall = new THREE.Group(); D.add(hall);
  { // mandap stage
    const st = add(hall, rbox(9, 0.5, 5, 0.1, std('#7a4a2a', { roughness: 0.5 })), 0, 0.25, -17.5); add(hall, new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.4).rotateX(-Math.PI / 2), std('#fff', { map: dhurrie(), roughness: 1 })), 0, 0.52, -17.5);
    for (const [x, z] of [[-3.8, -15.4], [3.8, -15.4], [-3.8, -19.6], [3.8, -19.6]]) add(hall, cyl(0.16, 0.2, 5, brassM(), 16), x, 3, z);
    add(hall, rbox(8.4, 0.3, 5, 0.1, brassM()), 0, 5.6, -17.5); const dome = add(hall, new THREE.Mesh(new THREE.SphereGeometry(2.6, 28, 12, 0, 6.283, 0, 1.4), std('#d4472a', { roughness: 0.5 })), 0, 5.7, -17.5); add(hall, new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.1, 8), brassM()), 0, 8.4, -17.5);
    const R = rng(51); const gar = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), std('#f4a62a', { emissive: '#b86a0a', emissiveIntensity: 0.6 }), 400), o = new THREE.Object3D(); let n = 0;
    for (let c = 0; c < 8; c++) { const x = -3.8 + c * 1.09; for (let k = 0; k < 50 && n < 400; k++) { const y = 5.5 - k * 0.095 + Math.sin(k * 0.6) * 0.04; o.position.set(x + (R() - 0.5) * 0.1, y, -15.3); o.scale.setScalar(0.8 + R() * 0.6); o.updateMatrix(); gar.setMatrixAt(n, o.matrix); gar.setColorAt(n, new THREE.Color(R() > 0.35 ? '#f4a62a' : '#d4472a')); n++; if (k > 22 + (c % 3) * 6) break; } }
    gar.count = n; hall.add(gar);
    // round tables and chairs
    const R2 = rng(61), tm = std('#f6efe0', { roughness: 0.95 }), cm = std('#7a1f1f', { roughness: 0.8 }), spots = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) spots.push([-6 + c * 6 + (r % 2) * 1.2, -8 + r * 5.6]);
    const tg = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.2, 1.35, 1.1, 28), tm, spots.length), cg = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.26, 0.22, 0.9, 16), cm, spots.length * 6), o2 = new THREE.Object3D(); let ci = 0;
    spots.forEach((p, i) => { o2.position.set(p[0], 0.55, p[1]); o2.rotation.set(0, 0, 0); o2.scale.setScalar(1); o2.updateMatrix(); tg.setMatrixAt(i, o2.matrix); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; o2.position.set(p[0] + Math.sin(a) * 1.9, 0.45, p[1] + Math.cos(a) * 1.9); o2.rotation.y = a; o2.updateMatrix(); cg.setMatrixAt(ci++, o2.matrix); } });
    hall.add(tg, cg); o2.rotation.set(0, 0, 0);
    const cp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 12, 8), std('#f4a62a', { emissive: '#ff9a2a', emissiveIntensity: 1.2 }), spots.length); spots.forEach((p, i) => { o2.position.set(p[0], 1.35, p[1]); o2.updateMatrix(); cp.setMatrixAt(i, o2.matrix); }); hall.add(cp);
  }
  const chand = []; for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.position.set(i % 2 ? 4.5 : -4.5, 8.2, -12 + Math.floor(i / 2) * 11); add(g, cyl(0.02, 0.02, 1.6, brassM(), 6), 0, 0.8 + 0.2, 0).position.y = 0.8; add(g, lathe([[0.001, -0.9], [0.5, -0.8], [0.9, -0.3], [0.4, 0], [0.001, 0]], brassM(), 24)); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, f = add(g, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc070, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), Math.cos(a) * 0.8, -0.3, Math.sin(a) * 0.8); f.scale.set(0.8, 0.8, 1); } const core = add(g, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd090, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), 0, -0.4, 0); core.scale.set(5, 5, 1); D.add(g); chand.push(g); }
  const clockG = new THREE.Group(); clockG.position.set(0, 7.6, -21.8); D.add(clockG);
  const clockFace = add(clockG, new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({ map: tex(256, 256, (g) => { g.fillStyle = '#f6e9d2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#1d2a52'; g.lineWidth = 6; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.moveTo(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.stroke(); } }) })));
  add(clockG, new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 48), brassM()));
  const hand = add(clockG, box(0.07, 1.1, 0.05, std('#d4472a')), 0, 0, 0.05); hand.geometry.translate(0, 0.5, 0);
  const hand2 = add(clockG, box(0.1, 0.7, 0.05, std('#1d2a52')), 0, 0, 0.06); hand2.geometry.translate(0, 0.35, 0);
  const gold = points(220, 0.12, 0xffd27a, a => { const R = rng(90); for (let i = 0; i < 220; i++) { a[i * 3] = (R() - 0.5) * 22; a[i * 3 + 1] = R() * 9; a[i * 3 + 2] = (R() - 0.5) * 38; } }, { opacity: 0.0 }); D.add(gold);
  const hallLights = lights(D, [[0xffb878, 120, 0, 6, -14, 40], [0xffb878, 100, 0, 6, 0, 40], [0xff9a50, 80, 0, 3, -18, 30]]);

  // =============== place 4: the desk ===============
  const E = mkPlace(400);
  add(E, new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), std('#fff', { map: marble(), roughness: 0.2, metalness: 0.15 })), 0, 0, 0);
  { const wt = wallTex(); wt.repeat.set(4, 1.6); add(E, new THREE.Mesh(new THREE.PlaneGeometry(26, 8), std('#fff', { map: wt, roughness: 0.9 })), 0, 4, -9); for (const s of [-1, 1]) { const w = add(E, new THREE.Mesh(new THREE.PlaneGeometry(26, 8), std('#fff', { map: wt, roughness: 0.9 })), s * 13, 4, 4); w.rotation.y = -s * Math.PI / 2; } add(E, new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(Math.PI / 2), std('#2a1c16')), 0, 8, 0);
    const wood = std('#5a3622', { roughness: 0.45 });
    add(E, rbox(7.5, 1.15, 1.7, 0.08, wood), 0, 0.58, -3.2); add(E, rbox(7.8, 0.12, 2.0, 0.04, std('#e7dcc6', { roughness: 0.15, metalness: 0.1 })), 0, 1.2, -3.2);
    for (let i = 0; i < 5; i++) add(E, rbox(1.2, 0.8, 0.05, 0.02, brassM()), -3 + i * 1.5, 0.6, -2.33);
    add(E, rbox(1.4, 0.05, 0.9, 0.02, std('#f6e9d2')), -2.0, 1.28, -3.0); add(E, rbox(1.0, 0.03, 0.7, 0.02, std('#d4472a')), -2.0, 1.31, -3.0);
    const bell = add(E, new THREE.Group(), 1.6, 1.26, -3.0); add(bell, lathe([[0.001, 0.16], [0.1, 0.14], [0.17, 0.04], [0.19, 0], [0.001, 0]], brassM(), 24)); add(bell, cyl(0.2, 0.2, 0.03, brassM(), 24), 0, -0.01, 0); const knob = add(bell, new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), brassM()), 0, 0.17, 0); E.userData.bell = bell;
    add(E, new THREE.Mesh(new THREE.ShapeGeometry(archShape(6, 5.6)), std('#16102a', { roughness: 0.9 })), 0, 1.4, -8.9);
    add(E, archFrame(6, 5.6, 0.2, 0.15, brassM()), 0, 1.4, -8.85);
    // key board: 15 hooks with fobs
    const keys = new THREE.Group(); E.add(keys); E.userData.keys = [];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { const f = new THREE.Group(); f.position.set(-2 + i * 1, 5.2 - j * 1.2, -8.7); const a = add(f, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), brassM()), 0, -0.2, 0); const tag = add(f, rbox(0.38, 0.58, 0.07, 0.03, std(i === 2 && j === 1 ? '#d4472a' : '#1d2a52', { roughness: 0.4 })), 0, -0.64, 0); f.userData.glow = add(f, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb040, blending: THREE.AdditiveBlending, transparent: true, opacity: 0 })), 0, -0.64, 0.1); f.userData.glow.scale.set(1.6, 1.6, 1); keys.add(f); E.userData.keys.push(f); }
    for (const s of [-1, 1]) { const p = add(E, new THREE.Group(), s * 5.6, 0, -6); add(p, lathe([[0.001, 0], [0.5, 0], [0.7, 0.6], [0.5, 1.0], [0.001, 1.0]], std('#a8512e')), 0, 0, 0); for (let k = 0; k < 7; k++) { const l = add(p, new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.2, 5), std('#2f6b3c', { roughness: 0.8, side: THREE.DoubleSide })), 0, 1.8, 0); l.rotation.set(0.5 * Math.cos(k), k, 0.5 * Math.sin(k)); l.rotation.order = 'YXZ'; l.rotation.set(0.6, k * 0.9, 0); l.position.y = 1.9; } }
    add(E, new THREE.Mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), std('#fff', { map: dhurrie(), roughness: 1 })), 0, 0.02, 0.5);
    for (const x of [-4, 0, 4]) { const p = add(E, new THREE.Group(), x, 6.6, -2); add(p, cyl(0.02, 0.02, 1.4, brassM(), 6), 0, 0.7, 0); add(p, new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), std('#ffb347', { emissive: '#ff9a2a', emissiveIntensity: 2.2 })), 0, 0, 0); const g = add(p, new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa63c, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), 0, 0, 0); g.scale.set(4, 4, 1); }
  }
  const deskLights = lights(E, [[0xffb070, 70, 0, 5.5, 0, 26], [0xffa860, 30, 0, 2, 2, 12], [0xff9a50, 50, 0, 6, -6, 20]]);
  const petals = points(120, 0.2, 0xf4a62a, () => {}, { opacity: 0.0, blending: THREE.NormalBlending }); E.add(petals); const pd = Array.from({ length: 120 }, (_, i) => { const R = rng(i + 700); return [(R() - 0.5) * 3, R() * 4 + 1, (R() - 0.5) * 2, (R() - 0.5) * 0.04, R() * 0.05 + 0.02, R() * 6.28]; });

  // =============== camera: one pose pair per section ===============
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const POSE = [
    [[V(0, 2.2, 17), V(0, 3.2, -14)], [V(0, 1.55, -9), V(0, 1.9, -17)]],
    [[V(0, 1.7, -12.3), V(0, 1.7, -21)], [V(0.4, 1.6, -18.2), V(-3.4, 1.4, -21.5)]],
    [[V(100, 3.6, 5.4), V(100, 1.0, 0)], [V(103.2, 2.0, 2.8), V(100, 1.15, 0)]],
    [[V(204.6, 1.5, 6), V(200, 1.1, -10)], [V(203.2, 1.6, 1.5), V(199.6, 1.1, -12)]],
    [[V(300, 7.5, 18), V(300, 3.8, -8)], [V(300, 2.4, -3), V(300, 3.4, -17)]],
    [[V(404.6, 2.0, 5.5), V(400, 1.7, -3)], [V(400.4, 1.65, -0.2), V(400, 1.7, -3.2)]],
    [[V(-3, 1.8, 8), V(0, 4.5, -14)], [V(7, 2.6, 18), V(0, 5, -14)]],
  ];
  const look = new THREE.Vector3(), pos = new THREE.Vector3(), tmp = new THREE.Vector3();
  const atmo = [0.76, null, 0.9, 0.97, 0.8, 0.92, 1];     // time of day per place, the room runs its own day
  const fogC = new THREE.Color(), skyTop = new THREE.Color(), skyHor = new THREE.Color();
  let T = 0, lastU = -1, placeIdx = 0, shiftX = 0, shiftY = 0, st = { room: 'court', guests: 2, meal: 'none', pickup: false, eventHours: 0, paid: false }, bellKick = -9, burst = -9, mouse = { x: 0, y: 0 }, mx = 0, my = 0, tRoom = 0.2;

  function setSize(w, h) { renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = h > w ? 70 : 46; camera.updateProjectionMatrix(); }
  const result = {
    setSize, setState(s) { Object.assign(st, s); }, kick(what) { if (what === 'bell') bellKick = T; if (what === 'paid') { bellKick = T; burst = T; } },
    timeOfRoom: () => tRoom,
    pointer(x, y) { mouse.x = x; mouse.y = y; },
    lower() { if (ratio > 0.6) { ratio *= 0.8; setSize(canvas.clientWidth, canvas.clientHeight); } },
    // u: 0 at the gate to 7 at the end. shift: how far to slide the picture (screens) so the subject stays beside the panel
    draw(u, shX, shY, dtt) {
      if (!ready) return; T += dtt; const idx = clamp(Math.floor(u), 0, 6), f = u - idx, F = Math.min(1, f);
      shiftX += (shX - shiftX) * 0.08; shiftY += (shY - shiftY) * 0.08; mx += (mouse.x - mx) * 0.05; my += (mouse.y - my) * 0.05;
      places.forEach((p, i) => p.visible = (idx === 0 || idx === 1 || idx === 6) ? i === 0 : i === (idx === 2 ? 1 : idx === 3 ? 2 : idx === 4 ? 3 : 4));
      // time of day
      let t = atmo[idx]; if (idx === 1) t = tRoom = 0.12 + 0.86 * sm(span(f, 0.05, 0.95)); if (idx === 0) t = 0.76; if (idx === 2) t = st.meal === 'breakfast' ? 0.26 : 0.86;
      const s = sky(t); skyU.top.value.copy(s.top); skyU.hor.value.copy(s.hor); fogC.copy(s.hor).multiplyScalar(0.35).lerp(new THREE.Color(0x0a0e1c), 0.4); scene.fog.color.copy(fogC); scene.fog.near = idx === 3 ? 20 : 40; scene.fog.far = idx === 3 ? 140 : 170;
      const night = sm(span(t, 0.62, 0.92)); stars.material.opacity = night; stars.visible = night > 0.01; moon.material.opacity = night; hemi.color.copy(s.top).lerp(new THREE.Color(0x8899cc), 0.3); hemi.groundColor.set(0x3a2418); hemi.intensity = [0.38, 0.55, 0.2, 0.6, 0.3, 0.3, 0.28][idx]; hemi.color.lerp(new THREE.Color(0x7080b8), idx === 3 ? 0.7 : 0); renderer.toneMappingExposure = [0.95, 1.05, 1.0, 1.15, 1.0, 1.0, 0.85][idx]; faceMat.emissiveIntensity = idx === 6 ? 0.7 : 1.0;
      const inRoom = idx === 1, cam = camera;
      // places
      if (idx === 0 || idx === 6 || idx === 1) {
        const dim = idx === 0 ? 0.0 : 1; // lanterns shine at dusk and night
        lampLights.forEach((l, i) => l.intensity = (i < 3 ? 55 : 22) * (0.8 + 0.2 * Math.sin(T * 5 + i)) * (idx === 1 ? 0.5 : idx === 6 ? 0.7 : 1));
        for (let i = 0; i < LN; i++) { const p = lpos[i], sw = Math.sin(T * 1.3 + p[3]) * 0.08; ld.position.set(p[0] + sw, p[1], p[2]); ld.rotation.set(0, 0, sw); ld.scale.set(1, 1.2, 1); ld.updateMatrix(); lant.setMatrixAt(i, ld.matrix); } lant.instanceMatrix.needsUpdate = true;
        halo.material.opacity = 0.35 + 0.15 * Math.sin(T * 3); moon.position.set(-60, 90, -190);
        const wp = water.geometry.attributes.position.array; wData.forEach((d, i) => { const k = (T * 0.5 + d[2]) % 1, r = d[1] * k * 1.2, y = 3.4 * k * (1 - k) * 2.2 * (d[1] / 1.5); wp[i * 3] = Math.cos(d[0]) * r; wp[i * 3 + 1] = y - 0.4 * k; wp[i * 3 + 2] = Math.sin(d[0]) * r; }); water.geometry.attributes.position.needsUpdate = true;
        rings.forEach((r, i) => { const k = (T * 0.35 + i / 3) % 1; r.scale.setScalar(0.5 + k * 2.4); r.material.opacity = 0.35 * (1 - k); });
        const fp = fire.geometry.attributes.position.array; fd.forEach((d, i) => { fp[i * 3] = d[3] + Math.sin(T * d[2] + d[0]) * 2.2; fp[i * 3 + 1] = d[4] + Math.sin(T * d[2] * 1.3 + d[1]) * 0.7; fp[i * 3 + 2] = d[5] + Math.cos(T * d[2] + d[1]) * 2.0 - 2; }); fire.geometry.attributes.position.needsUpdate = true; fire.material.opacity = 0.35 + 0.65 * night;
        const lp = leaves.geometry.attributes.position.array; lf.forEach((d, i) => { const k = (T * 0.07 + d[0]) % 1; lp[i * 3] = Math.sin(d[1] + T * 0.6) * 2.4 + Math.cos(d[2] + k * 6) * 1.1; lp[i * 3 + 1] = 6.6 * (1 - k); lp[i * 3 + 2] = Math.cos(d[1] * 1.7 + T * 0.4) * 2.4; }); leaves.geometry.attributes.position.needsUpdate = true;
        A.children.forEach(c => { if (c.userData.flick) c.material.emissiveIntensity = 2 + Math.sin(T * 9 + c.position.x) * 0.3; });
      }
      if (idx === 1) {
        const lamp = sm(span(t, 0.62, 0.86)), day = (1 - sm(span(t, 0.74, 0.95))) * (0.35 + 0.65 * sm(span(t, 0.02, 0.16)));
        roomLamps.forEach((l, i) => l.intensity = (i < 2 ? 16 : 10) * (0.12 + lamp)); room.userData['lamp-1'].material.emissiveIntensity = room.userData['lamp1'].material.emissiveIntensity = 0.05 + lamp * 1.6;
        sunSpot.intensity = 220 * day * s.sunI / 2; sunSpot.color.copy(s.sun); room.userData.shaft.material.opacity = 0.18 * day; room.userData.shaft.material.color.copy(s.sun);
        room.userData.glass.material.color.copy(s.hor).lerp(s.top, 0.35);
        const cp = room.userData.curtain.geometry.attributes.position, b = room.userData.curtain.userData.base; for (let i = 0; i < cp.count; i++) { const y = b[i * 3 + 1]; cp.setZ(i, Math.sin(T * 0.9 + y * 1.2 + b[i * 3] * 3) * 0.06 * (1.7 - y / 1.7) + Math.sin(b[i * 3] * 14) * 0.03); } cp.needsUpdate = true;
        const dp = room.userData.dust.geometry.attributes.position.array; room.userData.dd.forEach((d, i) => { dp[i * 3] = -5 + d[0] * 5 + Math.sin(T * 0.2 + d[3]) * 0.4; dp[i * 3 + 1] = 0.4 + d[1] * 3.4 + Math.sin(T * 0.3 + d[3] * 2) * 0.2; dp[i * 3 + 2] = -3 + d[2] * 3; }); room.userData.dust.geometry.attributes.position.needsUpdate = true; room.userData.dust.material.opacity = 0.7 * day;
      }
      if (idx === 2) {
        const guests = st.guests, meal = st.meal;
        sets.forEach((q, i) => { const on = i < guests ? 1 : 0; q.s += (on - q.s) * 0.1; q.g.visible = q.s > 0.02; q.g.scale.setScalar(Math.max(0.01, q.s)); q.g.position.y = 1.1 + (1 - q.s) * 0.7; q.kat.forEach(k => k.visible = meal === 'dinner'); q.roti.visible = meal !== 'none'; q.roti.position.x = meal === 'dinner' ? 0 : 0; q.cup.visible = meal === 'breakfast'; q.gl.visible = meal !== 'none'; if (meal === 'dinner') { q.roti.position.set(0, 0.095, 0); q.roti.scale.set(0.5, 1, 0.5); } else { q.roti.scale.set(1, 1, 1); } seats[i].visible = true; });
        const sp = steam.geometry.attributes.position.array; sd.forEach((d, i) => { const q = sets[d[2]], k = (T * 0.25 + d[0]) % 1, on = q.s > 0.5 && meal !== 'none'; sp[i * 3] = q.g.position.x + Math.sin(T + d[1] * 9) * 0.04 * k; sp[i * 3 + 1] = on ? 1.3 + k * 0.7 : -5; sp[i * 3 + 2] = q.g.position.z; }); steam.geometry.attributes.position.needsUpdate = true;
        diyas.forEach((d, i) => { const k = 0.7 + 0.3 * Math.sin(T * 8 + i * 2) * Math.sin(T * 5.3 + i); d.scale.set(0.5 * k, 0.5 * k, 1); }); dLights[0].intensity = 18 + (meal === 'dinner' ? 22 : 0) + (meal === 'breakfast' ? 14 : 0) + Math.sin(T * 9) * 2;
        const mp = moths.geometry.attributes.position.array; md.forEach((d, i) => { mp[i * 3] = Math.cos(T * 0.4 + d[0]) * (d[2] * 0.6 + 2); mp[i * 3 + 1] = 2.5 + Math.sin(T * 0.9 + d[1]) * 1.2; mp[i * 3 + 2] = Math.sin(T * 0.3 + d[0]) * (d[2] * 0.4 + 1) - 4; }); moths.geometry.attributes.position.needsUpdate = true; moths.material.opacity = 0.75 * night;
        table.rotation.y = f * 0.5;
      }
      if (idx === 3) {
        const on = st.pickup; headL.intensity = on ? 220 : 0; beams.visible = on; car.children.forEach(c => { if (c.material && c.material.emissive && c.geometry.type === 'RoundedBoxGeometry') c.material.emissiveIntensity = on ? 1.4 : 0.15; });
        const drive = on ? sm(span(f, 0.0, 0.85)) : 0.05; car.position.set(-0.8, 0, mix(-80, -9, drive)); if (!on) car.position.set(-1.6, 0, -9); car.rotation.y = on ? Math.sin(f * 4) * 0.02 : 0.28;
        dashes.count = 40; for (let i = 0; i < 40; i++) { ld.position.set(0, 0.015, -((i * 10 + (on ? f * 160 : 0)) % 400) + 40); ld.rotation.set(0, 0, 0); ld.scale.set(1, 1, 1); ld.updateMatrix(); dashes.setMatrixAt(i, ld.matrix); } dashes.instanceMatrix.needsUpdate = true;
        const pp = rain.geometry.attributes.position.array; for (let i = 0; i < 300; i++) { pp[i * 3 + 1] -= 0.04; if (pp[i * 3 + 1] < 0) pp[i * 3 + 1] = 12; } rain.geometry.attributes.position.needsUpdate = true; rain.material.opacity = 0.3;
        plane.position.set(-70 + f * 90, 60 - f * 8, -150); plane.rotation.y = -1.2;
      }
      if (idx === 4) {
        const h = st.eventHours, k = h / 8; chand.forEach((c, i) => { c.rotation.z = Math.sin(T * 0.8 + i) * 0.03; c.children.forEach(s => { if (s.isSprite) s.material.opacity = 0.35 + 0.65 * Math.min(1, 0.3 + k + (i < 2 ? 0.4 : 0)); }); });
        hallLights.forEach((l, i) => l.intensity = (60 + 80 * k) * (i === 2 ? 0.8 : 1) * (0.92 + 0.08 * Math.sin(T * 3 + i)));
        hand.rotation.z = -(T * 0.2 + h * 0.8); hand2.rotation.z = -(T * 0.2 + h * 0.8) / 12 - 0.5; gold.material.opacity = h > 0 ? 0.3 + k * 0.6 : 0.05; const gp = gold.geometry.attributes.position.array; for (let i = 0; i < 220; i++) { gp[i * 3 + 1] -= 0.012 + (i % 5) * 0.003; if (gp[i * 3 + 1] < 0) gp[i * 3 + 1] = 9; } gold.geometry.attributes.position.needsUpdate = true;
      }
      if (idx === 4 || idx === 5) { } 
      if (idx === 5) {
        const bk = T - bellKick, bell = E.userData.bell; bell.position.y = 1.26 + (bk < 0.5 ? Math.abs(Math.sin(bk * 22)) * 0.05 * (1 - bk * 2) : 0); bell.rotation.z = bk < 0.8 ? Math.sin(bk * 30) * 0.18 * (1 - bk / 0.8) : 0;
        E.userData.keys.forEach((k, i) => { k.rotation.z = Math.sin(T * 1.1 + i * 0.7) * 0.03 + (i === 7 && st.paid ? Math.sin(T * 3) * 0.12 : 0); k.userData.glow.material.opacity = i === 7 && st.paid ? 0.9 : 0; });
        const bt = T - burst, pa = petals.geometry.attributes.position.array; petals.material.opacity = bt < 6 ? 0.9 * (1 - bt / 6) : 0; pd.forEach((d, i) => { const k = Math.max(0, bt); pa[i * 3] = d[0] + d[3] * k * 60 + Math.sin(k * 2 + d[5]) * 0.4; pa[i * 3 + 1] = d[1] + (k < 0.6 ? k * 2 : 1.2) - Math.max(0, k - 0.6) * 0.9 * d[4] * 20; pa[i * 3 + 2] = d[2] + 1; }); petals.geometry.attributes.position.needsUpdate = true;
      }
      // camera
      const pr = POSE[idx], e = sm(span(F, 0.0, 1)), e2 = idx === 0 ? sm(span(F, 0, 0.92)) : e;
      pos.lerpVectors(pr[0][0], pr[1][0], idx === 0 ? e2 : e); look.lerpVectors(pr[0][1], pr[1][1], idx === 0 ? e2 : e);
      if (idx === 0 && f > 0.6) { const k = sm(span(f, 0.6, 1)); pos.y += 0; look.y = mix(look.y, 1.8, k); }
      if (idx === 6) { pos.x += Math.sin(T * 0.15) * 1.5; }
      cam.position.copy(pos); cam.position.x += mx * 0.35; cam.position.y += my * -0.18; cam.lookAt(look);
      tmp.set(0, 0, 0); camera.setViewOffset(canvas.clientWidth || 1, canvas.clientHeight || 1, -shiftX * (canvas.clientWidth || 1), shiftY * (canvas.clientHeight || 1), canvas.clientWidth || 1, canvas.clientHeight || 1);
      // fade through light between places
      renderer.render(scene, camera);
    },
    dispose() { ready = false; renderer.dispose(); },
    lose() { ready = false; onLost(); },
  };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; onLost(); });
  return result;
}
