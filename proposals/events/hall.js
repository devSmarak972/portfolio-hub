// A model hall that shows the booking: one chair per seat, one person per taken or chosen seat.
import { stage, paint } from '../shared/stage.js';

export async function hall(getView) {
  const st = await stage({ fov: 30, env: 0.35, tone: 1.05 });
  const { THREE, scene, camera, small } = { ...st, small: P.small };
  const std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const root = new THREE.Group(); scene.add(root);
  const add = (g, m, x, y, z, p = root) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const C = { floor: std(0x19268f), wood: std(0xb9713a), dark: std(0x0f1556), mango: std(0xffb31f), pink: std(0xff6f8a), white: std(0xfff6e6), steel: std(0x9aa4c8, { metalness: 0.8, roughness: 0.35 }) };

  /* ---------- floor plate, stage, arch ---------- */
  const plate = new THREE.Shape(); const R = 0.6, X = 6, Z = 5.6;
  plate.moveTo(-X + R, -Z); plate.lineTo(X - R, -Z); plate.quadraticCurveTo(X, -Z, X, -Z + R); plate.lineTo(X, Z - R); plate.quadraticCurveTo(X, Z, X - R, Z); plate.lineTo(-X + R, Z); plate.quadraticCurveTo(-X, Z, -X, Z - R); plate.lineTo(-X, -Z + R); plate.quadraticCurveTo(-X, -Z, -X + R, -Z);
  const pg = new THREE.ExtrudeGeometry(plate, { depth: 0.5, bevelSize: 0.05, bevelThickness: 0.05 }); pg.rotateX(Math.PI / 2);
  add(pg, C.floor, 0, 0, 0);
  const planks = paint(THREE, 512, 256, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = ['#b06a36', '#a66130', '#bd7740', '#9c592b'][i * 7 % 4]; g.fillRect(i * w / 16, 0, w / 16 - 2, h); } });
  add(box(9.6, 0.9, 3.4), [C.dark, C.dark, std(0xffffff, { map: planks }), C.dark, C.dark, C.dark], 0, 0.45, -3.5);
  for (let i = 0; i < 12; i++) add(box(0.7, 0.62, 0.05), i % 2 ? C.pink : C.mango, -4.4 + i * 0.8, 0.45, -1.78);
  add(box(9.8, 5.2, 0.25), C.dark, 0, 2.6, -5.25);
  for (const s of [-1, 1]) { add(box(0.95, 5.4, 0.7), C.mango, s * 5, 2.7, -2.2); for (let k = 0; k < 5; k++) add(new THREE.CylinderGeometry(0.07, 0.07, 5.1, 10), C.pink, s * 5 - 0.32 + k * 0.16, 2.65, -1.83); add(box(1.2, 0.35, 0.95), C.pink, s * 5, 5.45, -2.2); add(box(1.2, 0.35, 0.95), C.pink, s * 5, 0.16, -2.2); }
  /* sign over the arch, painted with the event being booked */
  let sign = { a: 'What is on', b: '' };
  const signTex = paint(THREE, 1024, 220, (g, w, h) => { g.fillStyle = '#fff6e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#141a4d'; g.textAlign = 'center'; let s = sign.b ? 92 : 124; do { g.font = '800 ' + s + 'px "Bricolage Grotesque",sans-serif'; s -= 4; } while (g.measureText(sign.a).width > w - 70 && s > 30); g.fillText(sign.a, w / 2, sign.b ? 108 : 152); if (sign.b) { g.font = '600 58px "Bricolage Grotesque",sans-serif'; g.fillText(sign.b, w / 2, 182); } });
  add(box(9.2, 1.98, 0.5), [C.pink, C.pink, C.pink, C.pink, std(0xffffff, { map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.35 }), C.pink], 0, 6.3, -2.2);
  const nb = 44, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), nb), O = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < nb; i++) { const k = i / nb * 22.6, y0 = 5.36, y1 = 7.24, w = 9.4; let x, y; if (k < w) { x = -4.7 + k; y = y1; } else if (k < w + 1.9) { x = 4.7; y = y1 - (k - w); } else if (k < 2 * w + 1.9) { x = 4.7 - (k - w - 1.9); y = y0; } else { x = -4.7; y = y0 + (k - 2 * w - 1.9); } O.position.set(x, y, -1.9); O.updateMatrix(); bulbs.setMatrixAt(i, O.matrix); }
  root.add(bulbs);
  /* curtain: two pleated halves that gather to the sides */
  const CW = 4.6, CS = small ? 50 : 90, velvet = std(0xd4264f, { roughness: 0.95, side: THREE.DoubleSide });
  const halves = [-1, 1].map(s => { const g = new THREE.PlaneGeometry(CW, 4.5, CS, 6), m = add(g, velvet, 0, 3.12, -2.35); const u = Float32Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getX(i) / CW + 0.5); return { s, m, g, u }; });
  let lastOpen = -1;
  function curtain(open, t) {
    halves.forEach(({ s, g, u }) => { const p = g.attributes.position, w = CW * (1 - open * 0.8); for (let i = 0; i < u.length; i++) { const k = u[i], f = Math.sin(k * 62) * (0.07 + open * 0.13) + Math.sin(k * 11 + t * 1.1) * 0.05; p.setX(i, s * (4.55 - k * w)); p.setZ(i, f); } p.needsUpdate = true; });
    if (Math.abs(open - lastOpen) > 0.04) { halves.forEach(h => h.g.computeVertexNormals()); lastOpen = open; }
  }
  /* on the boards: a microphone, so the stage is never empty */
  const mic = new THREE.Group(); mic.position.set(0, 0.9, -3.2); root.add(mic);
  add(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8), C.steel, 0, 0.8, 0, mic); add(new THREE.CylinderGeometry(0.32, 0.38, 0.08, 24), C.steel, 0, 0.04, 0, mic); add(new THREE.SphereGeometry(0.15, 18, 14), C.steel, 0, 1.72, 0.05, mic);
  /* lamps on a bar, each with a soft cone */
  add(new THREE.CylinderGeometry(0.06, 0.06, 9.4, 10), C.steel, 0, 5.25, 0.2).rotation.z = Math.PI / 2;
  const coneMat = c => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c) }, a: { value: 0 } }, vertexShader: 'varying float y;varying vec3 n,v;void main(){y=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 c;uniform float a;varying float y;varying vec3 n,v;void main(){float e=pow(abs(dot(n,v)),1.6);gl_FragColor=vec4(c,a*e*y*y);}' });
  const lamps = [0xffc233, 0xff6f8a, 0x7fb3ff, 0xff6f8a, 0xffc233].map((c, i) => { const g = new THREE.Group(); g.position.set(-3.8 + i * 1.9, 5.05, 0.2); root.add(g); const can = add(new THREE.CylinderGeometry(0.16, 0.24, 0.5, 18), C.dark, 0, 0, 0, g); can.castShadow = false; const cg = new THREE.ConeGeometry(1.1, 6, 32, 1, true); cg.translate(0, -3, 0); const cone = new THREE.Mesh(cg, coneMat(c)); g.add(cone); return { g, cone, i }; });
  const hemi = new THREE.HemisphereLight(0xcfd8ff, 0x2a2f7a, 1.2), key = new THREE.DirectionalLight(0xfff0d8, 2.2), show = new THREE.SpotLight(0xffd27a, 0, 20, 0.5, 0.6, 1.2);
  key.position.set(5, 11, 9); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03;
  show.position.set(0, 6.5, 4); show.target.position.set(0, 1.4, -3.2); scene.add(hemi, key, show, show.target);

  /* ---------- chairs and people ---------- */
  const MAX = 60, chairMat = std(0xffffff), legMat = std(0xdfe4ff, { metalness: 0.5, roughness: 0.4 });
  const seatG = box(0.5, 0.09, 0.48), backG = box(0.5, 0.55, 0.08); seatG.translate(0, 0.44, 0); backG.translate(0, 0.78, 0.23);
  const legG = new THREE.CylinderGeometry(0.03, 0.03, 0.42, 6); legG.translate(0, 0.21, 0);
  const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); return o; };
  const seatI = inst(seatG, chairMat, MAX), backI = inst(backG, chairMat, MAX), legI = inst(legG, legMat, MAX * 4);
  const bodyG = new THREE.CapsuleGeometry(0.21, 0.34, 6, 14); bodyG.translate(0, 0.83, 0.02);
  const headG = new THREE.SphereGeometry(0.17, 18, 14); headG.translate(0, 1.36, 0);
  const bodyI = inst(bodyG, std(0xffffff), MAX), headI = inst(headG, std(0xffffff, { roughness: 0.6 }), MAX);
  const SHIRT = [0xffc233, 0xff8fa3, 0xffffff, 0x8fd0ff, 0xff7a45, 0xb8f0c8], HAIR = [0x2b1a12, 0x3d2a1c, 0x17110f, 0x5b3a22, 0x8a5a34];
  let chairs = [], n = 0;
  const people = Array.from({ length: MAX }, () => ({ v: 0, to: 0, mine: false }));
  function setSeats(count, taken, mine = []) {
    n = Math.min(MAX, count);
    const cols = Math.min(10, Math.max(4, Math.ceil(Math.sqrt(n * 2)))), rows = Math.ceil(n / cols), gap = Math.min(1.02, 9.6 / cols), dz = Math.min(1.25, 5.6 / rows);
    chairs = Array.from({ length: n }, (_, i) => { const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), x = (i % cols - (inRow - 1) / 2) * gap; return { x, z: 0.1 + (3 - Math.min(3, rows)) * 0.5 + r * dz - x * x * 0.018 + 0.25, a: -x * 0.05 }; });
    people.forEach((p, i) => { const was = p.to; p.mine = mine.includes(i + 1); p.to = i < n && (i < taken || p.mine) ? 1 : 0; if (!P.motion) p.v = p.to; else if (p.to && !was) p.delay = p.mine ? 0 : i * 0.05; });
    grid = 1; st.draw();
  }
  let grid = 1;
  function place(dt) {
    O.scale.set(1, 1, 1);
    for (let i = 0; i < MAX; i++) {
      const c = chairs[i], on = c && i < n;
      O.position.set(on ? c.x : 0, on ? 0 : -50, on ? c.z : 0); O.rotation.set(0, on ? c.a : 0, 0); O.updateMatrix();
      seatI.setMatrixAt(i, O.matrix); backI.setMatrixAt(i, O.matrix);
      if (grid) { col.set(people[i].mine ? 0xffc233 : 0xff6f8a); seatI.setColorAt(i, col); backI.setColorAt(i, col); }
      const base = O.matrix.clone();
      for (let k = 0; k < 4; k++) { O.position.set(k % 2 ? 0.2 : -0.2, 0, k < 2 ? 0.19 : -0.19); O.rotation.set(0, 0, 0); O.updateMatrix(); legI.setMatrixAt(i * 4 + k, base.clone().multiply(O.matrix)); }
      const p = people[i]; if (p.delay > 0) p.delay -= dt; else p.v += (p.to - p.v) * (P.motion ? Math.min(1, dt * 7) : 1);
      const v = p.v, hop = on ? (1 - v) * 2.4 + Math.sin(Math.min(1, v) * Math.PI) * 0.12 : 0;
      O.position.set(on ? c.x : 0, on && v > 0.02 ? hop : -50, on ? c.z : 0); O.rotation.set(0, (on ? c.a : 0) + Math.sin(i * 7) * 0.25, 0); O.scale.setScalar(Math.max(0.001, Math.min(1, v * 1.4))); O.updateMatrix(); O.scale.set(1, 1, 1);
      bodyI.setMatrixAt(i, O.matrix); headI.setMatrixAt(i, O.matrix);
      if (grid) { bodyI.setColorAt(i, col.set(p.mine ? 0xffc233 : SHIRT[i * 5 % 6])); headI.setColorAt(i, col.set(HAIR[i * 3 % 5])); }
    }
    [seatI, backI, legI, bodyI, headI].forEach(o => { o.instanceMatrix.needsUpdate = true; if (grid && o.instanceColor) o.instanceColor.needsUpdate = true; });
    grid = 0;
  }
  /* confetti for a finished booking */
  const NC = small ? 60 : 140, conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NC), bits = Array.from({ length: NC }, (_, i) => ({ x: Math.sin(i * 12.9) * 5, z: Math.cos(i * 7.7) * 4, o: (i * 0.618) % 1, r: i }));
  bits.forEach((b, i) => conf.setColorAt(i, col.set([0xffc233, 0xff8fa3, 0xffffff, 0x7fb3ff][i % 4]))); conf.frustumCulled = false; root.add(conf);
  let party = 0;

  let last = 0, px = 0, py = 0, tx = 0, ty = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; } });
  const eye = new THREE.Vector3(), tgt = new THREE.Vector3();
  function frame(t) {
    const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
    const o = P.hole(), v = getView(o.k);
    place(P.motion ? dt : 1);
    curtain(v.open, t);
    for (let i = 0; i < nb; i++) bulbs.setColorAt(i, col.setHSL(0.11, 1, (i + Math.floor(t * 6)) % 3 ? 0.55 : 0.85)); bulbs.instanceColor.needsUpdate = true;
    lamps.forEach(({ g, cone, i }) => { g.rotation.set(0.62 + Math.sin(t * 0.7 + i) * 0.12, 0, Math.sin(t * 0.5 + i * 1.7) * 0.3 * (0.4 + v.open)); cone.material.uniforms.a.value = 0.1 + v.open * 0.4; });
    show.intensity = v.open * 160; hemi.intensity = 1.5 - v.dark * 0.9; key.intensity = 2.4 - v.dark * 1.7;
    party = Math.max(0, party - dt * 0.28); conf.visible = party > 0.01;
    if (conf.visible) { bits.forEach((b, i) => { const f = (b.o + t * 0.22) % 1; O.position.set(b.x + Math.sin(t * 2 + b.r) * 0.3, 7 - f * 7, b.z); O.rotation.set(t * 3 + b.r, t * 2, b.r); O.scale.setScalar(Math.min(1, party * 3)); O.updateMatrix(); conf.setMatrixAt(i, O.matrix); }); O.scale.set(1, 1, 1); conf.instanceMatrix.needsUpdate = true; }
    px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    // sized so the whole platform stays inside its window, never under the panels beside it
    const a = st.w / st.h, f = 2 * Math.tan(15 * Math.PI / 180), d = Math.max(16 / (Math.max(0.25, o.fw) * a * f), 13.6 / (Math.max(0.2, o.fh) * f)) / v.zoom;
    tgt.set(0, v.ty, v.tz);
    const az = v.az + px * 0.22, el = v.el + py * 0.08;
    eye.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d).add(tgt);
    camera.position.copy(eye); camera.lookAt(tgt); st.place(o.x / 2, o.y / 2);
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  curtain(0, 0);
  await document.fonts.ready; signTex.redraw();
  st.start(frame);
  return {
    setSeats,
    sign(a, b = '') { sign = { a, b }; signTex.redraw(); st.draw(); },
    party() { party = P.motion ? 1 : 0; },
    // seat number under a point on screen, or 0
    pick(x, y) { ndc.set(x / st.w * 2 - 1, 1 - y / st.h * 2); ray.setFromCamera(ndc, camera); const h = [seatI, backI, bodyI].map(m => { m.boundingSphere = null; return ray.intersectObject(m)[0]; }).filter(Boolean).sort((p, q) => p.distance - q.distance)[0]; return h ? h.instanceId + 1 : 0; }
  };
}
