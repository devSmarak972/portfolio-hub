// A timber house that goes up stick by stick. p from 0 to 1 puts every piece in building order.
import { stage, paint } from '../shared/stage.js';

export async function house(getView) {
  const st = await stage({ fov: 28, env: 0.45, tone: 1.1 });
  const { THREE, scene, camera } = st, small = P.small;
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
  const root = new THREE.Group(); scene.add(root);
  let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const add = (g, m, x, y, z, p = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  /* ---------- the lot ---------- */
  const dirt = paint(THREE, 512, 512, (g, w, h) => { g.fillStyle = '#75695a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#665b4e', '#867a69', '#5a5045', '#978b79'][i % 4]; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(R() * w, R() * h, 1 + R() * 4, 1 + R() * 2.5, R() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; });
  const soil = paint(THREE, 256, 128, (g, w, h) => { ['#5d5246', '#4c3f33', '#3d322a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 43, w, 43); }); for (let i = 0; i < 260; i++) { g.fillStyle = ['#7b6f61', '#2d251f', '#8d8272'][i % 3]; g.fillRect(R() * w, R() * h, 2 + R() * 5, 2 + R() * 3); } });
  const ms = std(0xffffff, { map: soil });
  add(box(13, 1, 10), [ms, ms, std(0xffffff, { map: dirt }), ms, ms, ms], 0, -0.5, 0);
  add(box(8.6, 0.3, 6.2), std(0xa9a8a3), 0, 0.1, 0);

  /* ---------- sticks ---------- */
  const grain = paint(THREE, 128, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.strokeStyle = 'rgba(120,70,20,' + (0.06 + R() * 0.16) + ')'; g.lineWidth = 0.6 + R() * 2; const x = R() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + R() * 10 - 5, h * 0.3, x + R() * 10 - 5, h * 0.6, x + R() * 6 - 3, h); g.stroke(); } });
  const parts = [], T = 0.1, D = 0.2, HX = 4, HZ = 2.8, Y0 = 0.25, WALL = 2.5;
  const q = (x, y, z, w, h, d, kind = 0, rz = 0, rx = 0) => parts.push({ x, y, z, w, h, d, kind, rz, rx });
  // floor: rim, joists, deck
  for (const s of [-1, 1]) q(0, Y0 + 0.12, s * HZ, HX * 2, 0.24, T); for (let i = 0; i <= 16; i++) q(-HX + i * 0.5, Y0 + 0.12, 0, T * 0.8, 0.24, HZ * 2 - 0.1);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) q(-3 + i * 2, Y0 + 0.26, -1.87 + j * 1.87, 1.98, 0.04, 1.85, 1);
  const F = Y0 + 0.28;
  // walls: front (z+), back, sides. Openings leave gaps with a header over them
  const wall = (axis, at, len, gaps) => {
    const put = (u, y, w, h) => axis === 'x' ? q(u, y, at, w, h, D) : q(at, y, u, D, h, w);
    put(0, F + T / 2, len, T); // sole
    for (let u = -len / 2 + T / 2; u <= len / 2 - T / 2 + 0.01; u += 0.4) { const gp = gaps.find(g => Math.abs(u - g[0]) < g[1] / 2 + 0.06); if (!gp) put(u, F + WALL / 2, T, WALL - T * 2); else { if (gp[2] > 0.2) put(u, F + T + gp[2] / 2, T, gp[2]); } }
    gaps.forEach(([c, w, sill, top]) => { for (const s of [-1, 1]) put(c + s * (w / 2 + T / 2), F + WALL / 2, T, WALL - T * 2); put(c, F + top + 0.11, w + T * 2, 0.22); if (sill > 0.2) put(c, F + sill + T / 2, w, T); });
    put(0, F + WALL - T / 2, len, T); put(0, F + WALL + T / 2, len, T);
  };
  wall('x', HZ - D / 2, HX * 2, [[-2.4, 1.5, 0.9, 2.05], [0.1, 1, 0, 2.1], [2.4, 1.5, 0.9, 2.05]]);
  wall('z', HX - D / 2, HZ * 2 - D * 2, [[0, 1.6, 0.9, 2.05]]);
  wall('x', -HZ + D / 2, HX * 2, [[-1.8, 1.4, 0.9, 2.05], [1.8, 1.4, 0.9, 2.05]]);
  wall('z', -HX + D / 2, HZ * 2 - D * 2, []);
  const wallsEnd = parts.length;
  // ceiling ties, ridge, rafters
  const top = F + WALL + T, RISE = 1.9, run = HZ + 0.45, ang = Math.atan2(RISE, HZ), rl = run / Math.cos(ang);
  for (let i = 0; i <= 13; i++) q(-HX + 0.1 + i * 0.6, top + 0.09, 0, T * 0.8, 0.18, HZ * 2);
  q(0, top + RISE + 0.04, 0, HX * 2 + 0.6, 0.26, T * 0.8);
  for (let i = 0; i <= 14; i++) for (const s of [1, -1]) q(-HX - 0.2 + i * 0.6, top + RISE - Math.sin(ang) * rl / 2 + 0.1, s * Math.cos(ang) * rl / 2, T * 0.8, 0.2, rl, 0, 0, s * ang);
  for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) { const h = RISE * (1 - Math.abs(k) / 4.2); q(s * (HX - 0.1), top + h / 2, k * 0.62, T, h, T); }
  const frameEnd = parts.length;
  // skin: roof deck, siding on the back and left, part of the front so the frame still reads
  for (const s of [-1, 1]) for (let j = 0; j < 5; j++) for (let i = 0; i < 4; i++) { const f = (j + 0.5) / 5; q(-3.45 + i * 2.3, top + RISE + 0.22 - Math.sin(ang) * rl * f, s * Math.cos(ang) * rl * f, 2.28, 0.04, rl / 5 - 0.02, 2, 0, s * ang); }
  const clad = parts.length;
  for (let j = 0; j < 10; j++) { q(0, F + 0.12 + j * 0.27, -HZ - 0.03, HX * 2, 0.25, 0.04, 3); q(-HX - 0.03, F + 0.12 + j * 0.27, 0, 0.04, 0.25, HZ * 2, 3); }
  for (let j = 0; j < 10; j++) { const y = F + 0.12 + j * 0.27, hole = y > F + 0.8 && y < F + 2.15; if (hole) { q(-3.59, y, HZ + 0.03, 0.82, 0.25, 0.04, 3); q(-1.02, y, HZ + 0.03, 1.22, 0.25, 0.04, 3); } else q(-2.2, y, HZ + 0.03, 3.6, 0.25, 0.04, 3); }
  const N = parts.length, unit = box(1, 1, 1), pieces = new THREE.InstancedMesh(unit, std(0xffffff, { map: grain }), N), O = new THREE.Object3D(), col = new THREE.Color();
  pieces.castShadow = pieces.receiveShadow = true; pieces.frustumCulled = false; root.add(pieces);
  const LUM = [0xdcb27a, 0xcfa066, 0xe6c18d, 0xc9995c], KIND = [LUM, [0xc79a5f, 0xbb8d53], [0x3b4247, 0x343a3f, 0x444c52], [0xc9431f, 0xb83b1a]];
  parts.forEach((b, i) => { const c = KIND[b.kind]; pieces.setColorAt(i, col.set(c[Math.floor(R() * c.length)]).offsetHSL(0, 0, (R() - 0.5) * 0.04)); b.r = R(); b.s = R() - 0.5; if (i >= clad) b.out = Math.abs(b.z) > HZ ? [0, Math.sign(b.z)] : [Math.sign(b.x), 0]; });
  const glass = [[-2.4, HZ - 0.04, 1.5]].map(([x, z, w]) => { const g = new THREE.Group(); add(box(w, 1.15, 0.03), new THREE.MeshStandardMaterial({ color: 0x1c2a33, roughness: 0.08, metalness: 0.6 }), 0, 0, 0, g); for (const s of [-1, 0, 1]) add(box(0.07, 1.2, 0.08), std(0xf3efe6), s * w / 2, 0, 0.02, g); for (const s of [-1, 1]) add(box(w + 0.1, 0.07, 0.08), std(0xf3efe6), 0, s * 0.58, 0.02, g); g.position.set(x, F + 1.48, z); root.add(g); return g; });

  /* ---------- site kit: lumber stack, ladder, sawhorse, cones, three people ---------- */
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) add(box(3.4, 0.11, 0.16), std(LUM[(i + j) % 4], { map: grain }), -3.6 + (j % 2) * 0.1, 0.08 + j * 0.13, 3.75 + i * 0.18);
  const ladder = new THREE.Group(); root.add(ladder); const lm = std(0xff7a1f, { roughness: 0.5 });
  for (const s of [-1, 1]) add(box(0.07, 4, 0.1), lm, s * 0.24, 2, 0, ladder); for (let i = 0; i < 11; i++) add(box(0.46, 0.05, 0.06), std(0xd5d8da, { metalness: 0.7, roughness: 0.4 }), 0, 0.3 + i * 0.35, 0, ladder);
  ladder.position.set(3.4, 0.05, 3.95); ladder.rotation.x = -0.3;
  const horse = x => { const g = new THREE.Group(); add(box(1.2, 0.1, 0.12), std(0xd9ad6f), 0, 0.8, 0, g); for (const a of [-1, 1]) for (const b of [-1, 1]) { const l = add(box(0.07, 0.86, 0.07), std(0xc99a5c), a * 0.5, 0.4, b * 0.2, g); l.rotation.x = b * -0.3; } g.position.set(x, 0, 3.9); g.rotation.y = Math.PI / 2; root.add(g); };
  horse(0.9); horse(2.1); add(box(2.6, 0.1, 0.2), std(0xe6c18d, { map: grain }), 1.5, 0.9, 3.9);
  for (const [x, z] of [[-5.8, 4.3], [5.7, 4.2], [5.8, -3.6]]) { add(new THREE.ConeGeometry(0.2, 0.62, 20), std(0xff6a13), x, 0.34, z); add(new THREE.CylinderGeometry(0.125, 0.16, 0.12, 20), std(0xffffff), x, 0.36, z); add(box(0.46, 0.05, 0.46), std(0xff6a13), x, 0.03, z); }
  const man = (x, z, ry, coat, skin, i) => { const g = new THREE.Group(); g.position.set(x, 0.02, z); g.rotation.y = ry; root.add(g);
    for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(0.1, 0.55, 4, 10), std(0x28313a), s * 0.13, 0.42, 0, g); add(box(0.17, 0.12, 0.32), std(0x4a3423), s * 0.13, 0.06, 0.05, g); }
    add(new THREE.CapsuleGeometry(0.25, 0.42, 6, 14), std(coat), 0, 1.12, 0, g); for (const y of [0.98, 1.2]) add(new THREE.CylinderGeometry(0.262, 0.262, 0.06, 18), std(0xf5f2d0, { emissive: 0x55553a }), 0, y, 0, g);
    const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.3, 1.36, 0); add(new THREE.CapsuleGeometry(0.075, 0.45, 4, 8), std(coat), 0, -0.26, 0, a); add(new THREE.SphereGeometry(0.08, 10, 8), std(skin), 0, -0.56, 0, a); g.add(a); return a; });
    add(new THREE.SphereGeometry(0.17, 18, 14), std(skin), 0, 1.72, 0, g); add(new THREE.SphereGeometry(0.2, 20, 10, 0, 7, 0, 1.6), std([0xffc61a, 0xffffff, 0xffc61a][i], { roughness: 0.35 }), 0, 1.76, 0, g); add(new THREE.CylinderGeometry(0.24, 0.24, 0.025, 24), std([0xffc61a, 0xffffff, 0xffc61a][i], { roughness: 0.35 }), 0, 1.77, 0.04, g);
    return { g, arms, x, z, i }; };
  const crew = [man(1.5, 4.5, Math.PI, 0xff7a1f, 0xc98e68, 0), man(-1.3, 4.1, 0.4, 0xe9f04a, 0x8a5a3c, 1), man(4.6, 3.4, -0.7, 0xff7a1f, 0xe0ac86, 2)];
  const board = add(box(0.34, 0.46, 0.03), std(0xe9ddc2), 0, 1.15, 0.34, crew[1].g); board.rotation.x = -0.5;

  /* ---------- light ---------- */
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.2); sun.position.set(7, 10, 8); sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, far: 40 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xff8a3d, 1.2); rim.position.set(-8, 4, -7);
  scene.add(sun, rim, new THREE.HemisphereLight(0xcfe0ee, 0x5b4d3e, 0.9));

  const ease = t => 1 - Math.pow(1 - t, 3), WIN = 26; let last = -1;
  function build(p) {
    const head = p * (N + WIN);
    for (let i = 0; i < N; i++) {
      const b = parts[i], t = Math.min(1, Math.max(0, (head - i) / WIN)), e = ease(t), a = 1 - e;
      if (t <= 0) O.scale.setScalar(0); else O.scale.set(b.w, b.h, b.d);
      // cladding slides in flat from outside its wall, so it never crosses the roof
      if (b.out) { O.position.set(b.x + b.out[0] * a * 0.5, b.y, b.z + b.out[1] * a * 0.5); O.rotation.set(0, 0, 0); O.updateMatrix(); pieces.setMatrixAt(i, O.matrix); continue; }
      // each piece is lowered into place from just above, so a paused build shows boards being set, not flying
      O.position.set(b.x, b.y + a * (0.9 + b.r * 0.6), b.z); O.rotation.set(b.rx, a * b.s * 0.4, b.rz); O.updateMatrix(); pieces.setMatrixAt(i, O.matrix);
    }
    pieces.instanceMatrix.needsUpdate = true;
    const g = Math.min(1, Math.max(0, (p - 0.95) / 0.05)); glass.forEach(w => { w.visible = g > 0; w.scale.setScalar(Math.max(0.01, g)); });
  }
  pieces.setMatrixAt(0, O.matrix); if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
  let px = 0, tx = 0; addEventListener('pointermove', e => { if (e.pointerType === 'mouse') tx = e.clientX / innerWidth - 0.5; });
  const tgt = new THREE.Vector3(), eye = new THREE.Vector3();
  st.start(t => {
    const o = P.hole(), v = getView(o.k);
    if (Math.abs(v.p - last) > 0.0004) { build(v.p); last = v.p; }
    crew[0].arms[1].rotation.x = -1.1 + Math.abs(Math.sin(t * 5)) * 0.8; crew[0].arms[0].rotation.x = -0.9;
    crew[1].arms.forEach((a, i) => { a.rotation.x = -0.95; a.rotation.z = i ? -0.35 : 0.35; }); crew[1].g.rotation.y = 0.4 + Math.sin(t * 0.6) * 0.25;
    crew[2].arms[0].rotation.z = -2.5 + Math.sin(t * 2.4) * 0.25; crew.forEach(c => { c.g.position.y = 0.02 + Math.abs(Math.sin(t * 1.6 + c.i)) * 0.015; });
    px += (tx - px) * 0.06;
    const a = st.w / st.h, f = 2 * Math.tan(14 * Math.PI / 180), d = Math.max(16 / (Math.max(0.25, o.fw) * a * f), 10.4 / (Math.max(0.2, o.fh) * f)) / v.zoom;
    const az = v.az + px * 0.25; tgt.set(0, v.ty, 0.3);
    eye.set(Math.sin(az) * Math.cos(v.el) * d, Math.sin(v.el) * d, Math.cos(az) * Math.cos(v.el) * d).add(tgt); camera.position.copy(eye); camera.lookAt(tgt); st.place(o.x / 2, o.y / 2);
  });
  return { frameAt: frameEnd / N, wallsAt: wallsEnd / N };
}
