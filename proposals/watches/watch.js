// A mechanical watch in layers. explode from 0 to 1 pulls the layers apart along its axis.
import { stage, paint } from '../shared/stage.js';

export async function watch(getView) {
  const st = await stage({ fov: 24, env: 1.05, room: 2.1, tone: 0.98 });
  const { THREE, scene, camera } = st, small = P.small, TAU = Math.PI * 2;
  const metal = (color, r = 0.22, o) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: r, ...o });
  const M = { steel: metal(0xd9dee2, 0.16), brushed: metal(0xb9c1c6, 0.36), dark: metal(0x5a646b, 0.4), brass: metal(0xd8a955, 0.26), pale: metal(0xe8cf9c, 0.3), plate: metal(0xd9d3c4, 0.42), blue: metal(0x1f4fa8, 0.2), rose: metal(0xe0a48c, 0.2), ruby: new THREE.MeshPhysicalMaterial({ color: 0xc2123f, roughness: 0.05, clearcoat: 1, emissive: 0x3a000c }) };
  const root = new THREE.Group(), head = new THREE.Group(); root.add(head); scene.add(root);
  const layers = []; // each: a group and how far it travels when the watch comes apart
  const layer = (z, parent = head) => { const g = new THREE.Group(); parent.add(g); layers.push([g, z]); return g; };
  const add = (geo, m, x, y, z, p) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const lathe = (pts, m, p, seg = 96) => { const g = new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg); g.rotateX(Math.PI / 2); return add(g, m, 0, 0, 0, p); };
  const disc = (r, h, m, z, p, seg = 72) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.rotateX(Math.PI / 2); return add(g, m, 0, 0, z, p); };

  /* ---------- case ---------- */
  const body = layer(0);
  lathe([[1.62, -0.32], [1.92, -0.3], [2.0, -0.12], [2.0, 0.12], [1.94, 0.26], [1.72, 0.3], [1.62, 0.28], [1.62, -0.32]], M.brushed, body);
  // short curved lugs, a spring bar between each pair, the strap end sits on the bar
  const lug = new THREE.Shape(); lug.moveTo(0, 0); lug.lineTo(0.3, -0.1); lug.quadraticCurveTo(0.31, 0.36, 0.24, 0.6); lug.quadraticCurveTo(0.12, 0.72, 0.02, 0.6); lug.quadraticCurveTo(0, 0.3, 0, 0);
  const lugG = new THREE.ExtrudeGeometry(lug, { depth: 0.2, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 14 });
  for (const sy of [-1, 1]) {
    for (const sx of [-1, 1]) { const o = add(lugG, M.brushed, sx * 1.0, sy * 1.58, -0.2, body); o.scale.set(sx, sy, 1); o.rotation.x = sy * -0.2; }
    const barG = new THREE.CylinderGeometry(0.05, 0.05, 2.06, 14); barG.rotateZ(Math.PI / 2); add(barG, M.steel, 0, sy * 2.02, -0.22, body);
  }
  const crown = layer(0.0); crown.position.x = 0; const cg = new THREE.Group(); cg.position.set(2.12, 0, 0); crown.add(cg);
  const cr = new THREE.CylinderGeometry(0.26, 0.26, 0.26, 40); cr.rotateZ(Math.PI / 2); add(cr, M.steel, 0.06, 0, 0, cg);
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; add(new THREE.BoxGeometry(0.24, 0.035, 0.035), M.dark, 0.06, Math.cos(a) * 0.262, Math.sin(a) * 0.262, cg); }
  const bezel = layer(2.5); lathe([[1.6, 0.27], [1.9, 0.28], [1.84, 0.42], [1.68, 0.47], [1.58, 0.42], [1.6, 0.27]], M.steel, bezel);
  const crystal = layer(3.3);
  const cap = new THREE.SphereGeometry(5.2, 64, 12, 0, TAU, 0, 0.308); cap.rotateX(Math.PI / 2); cap.translate(0, 0, -4.69);
  add(cap, new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.02, metalness: 0, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false }), 0, 0, 0, crystal);

  /* ---------- dial and hands ---------- */
  const dial = layer(0.9);
  const dialTex = paint(THREE, 1024, 1024, (g, w) => { const c = w / 2; const gr = g.createConicGradient(0.4, c, c); for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, i % 2 ? '#0f2f52' : '#2c639a'); g.fillStyle = gr; g.fillRect(0, 0, w, w); const r = g.createRadialGradient(c, c, 60, c, c, c); r.addColorStop(0, 'rgba(40,100,160,.35)'); r.addColorStop(1, 'rgba(3,12,28,.85)'); g.fillStyle = r; g.fillRect(0, 0, w, w); g.save(); g.translate(c, c); for (let i = 0; i < 60; i++) { g.fillStyle = '#eef3f5'; g.fillRect(-1.5, -c + 14, 3, 16); g.rotate(TAU / 60); } g.restore(); g.fillStyle = '#f4f7f8'; g.textAlign = 'center'; g.font = '500 56px Jost,sans-serif'; g.fillText('Your brand', c, 356); g.font = '400 30px Jost,sans-serif'; g.fillText('Mechanical', c, 735); });
  const dm = disc(1.58, 0.04, M.dark, 0.1, dial); dm.material = [M.dark, new THREE.MeshPhysicalMaterial({ map: dialTex, metalness: 0.55, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.15 }), M.brass];
  dm.geometry.rotateZ(Math.PI / 2); // caps of the turned cylinder carry the texture with twelve at the top
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 3 ? 0.26 : 0.36, r = 1.4 - l / 2, o = add(new THREE.BoxGeometry(i ? 0.075 : 0.06, l, 0.06), M.steel, Math.sin(a) * r, Math.cos(a) * r, 0.15, dial); o.rotation.z = -a; if (!i) { o.position.x = 0.06; const o2 = o.clone(); o2.position.x = -0.06; dial.add(o2); } }
  const hands = layer(1.55);
  const hand = (len, w, tail, m, z) => { const s = new THREE.Shape(); s.moveTo(-w * 0.45, -tail); s.lineTo(-w, 0); s.lineTo(-w * 0.75, len * 0.86); s.lineTo(0, len); s.lineTo(w * 0.75, len * 0.86); s.lineTo(w, 0); s.lineTo(w * 0.45, -tail); s.closePath(); const g = new THREE.Group(); add(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }), m, 0, 0, z, g); hands.add(g); return g; };
  const hh = hand(0.86, 0.075, 0.2, M.steel, 0.17), mh = hand(1.3, 0.055, 0.24, M.steel, 0.215), sh = new THREE.Group(); hands.add(sh);
  add(new THREE.BoxGeometry(0.022, 1.75, 0.018), M.rose, 0, 0.55, 0.275, sh); disc(0.085, 0.05, M.rose, 0.275, sh, 30);

  /* ---------- movement, seen from the back ---------- */
  const perl = paint(THREE, 512, 512, (g, w) => { g.fillStyle = '#e6e0d2'; g.fillRect(0, 0, w, w); for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const gr = g.createRadialGradient(x * 48 + 14, y * 48 + 10, 4, x * 48 + 22, y * 48 + 22, 31); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.7, '#d2cbbb'); gr.addColorStop(1, '#eee8da'); g.fillStyle = gr; g.beginPath(); g.arc(x * 48 + 22, y * 48 + 22, 29, 0, 7); g.fill(); } });
  const stripes = paint(THREE, 512, 512, (g, w) => { for (let i = 0; i < 12; i++) { const gr = g.createLinearGradient(i * 43, 0, i * 43 + 43, 0); gr.addColorStop(0, '#f4efe2'); gr.addColorStop(0.5, '#bdb6a6'); gr.addColorStop(1, '#f7f2e6'); g.fillStyle = gr; g.fillRect(i * 43, 0, 43, w); } });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping; stripes.repeat.set(0.5, 0.5); stripes.rotation = 0.6;
  const plateL = layer(-1.5); const pm = disc(1.56, 0.1, M.plate, 0.0, plateL); pm.material = [M.plate, M.plate, metal(0xffffff, 0.36, { map: perl })];
  const gear = (r, teeth, spokes, m, h = 0.05) => {
    const s = new THREE.Shape(), d = Math.min(0.05, r * 0.14);
    for (let i = 0; i < teeth; i++) for (const [k, rr] of [[0, r - d], [0.22, r], [0.5, r], [0.72, r - d]]) { const a = (i + k) / teeth * TAU; s[i + k === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
    s.closePath();
    for (let i = 0; i < spokes; i++) { const a0 = i / spokes * TAU + 0.14, a1 = (i + 1) / spokes * TAU - 0.14, p = new THREE.Path(), ro = r * 0.78, ri = r * 0.3; p.moveTo(Math.cos(a0) * ri, Math.sin(a0) * ri); p.lineTo(Math.cos(a0) * ro, Math.sin(a0) * ro); p.absarc(0, 0, ro, a0, a1, false); p.lineTo(Math.cos(a1) * ri, Math.sin(a1) * ri); p.absarc(0, 0, ri, a1, a0, true); s.holes.push(p); }
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 10 }); return new THREE.Mesh(g, m);
  };
  const train = layer(-2.1), wheels = [];
  const put = (r, n, sp, m, x, y, z, k) => { const g = gear(r, n, sp, m); g.position.set(x, y, z); train.add(g); wheels.push([g, k]); const ax = new THREE.CylinderGeometry(0.04, 0.04, 0.34, 12); ax.rotateX(Math.PI / 2); add(ax, M.steel, x, y, z, train); };
  put(0.66, 72, 6, M.brass, 0.62, 0.62, -0.17, 1); put(0.46, 50, 5, M.pale, -0.42, 0.95, -0.2, -1.44); put(0.36, 40, 5, M.brass, -0.98, 0.35, -0.17, 1.8); put(0.28, 30, 4, M.pale, -0.62, -0.17, -0.2, -2.4); put(0.2, 15, 4, M.steel, -0.2, -0.42, -0.17, 4.8);
  const bridge = layer(-2.9);
  const bs = new THREE.Shape(); bs.absarc(0, 0, 1.5, 0.28, 2.75, false); bs.bezierCurveTo(-1.0, 0.2, -0.6, 0.5, -0.2, 0.42); bs.bezierCurveTo(0.5, 0.3, 0.9, 0.05, 1.44, 0.41);
  const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); bs.holes.push(p); }; hole(0.62, 0.72, 0.42); hole(-0.42, 1.0, 0.24);
  add(new THREE.ExtrudeGeometry(bs, { depth: 0.09, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 40 }), metal(0xffffff, 0.3, { map: stripes }), 0, 0, -0.36, bridge);
  const cock = new THREE.Shape(); cock.moveTo(1.42, -0.3); cock.quadraticCurveTo(0.9, -0.3, 0.52, -0.62); cock.absarc(0.42, -0.72, 0.17, 0.9, 4.6, false); cock.quadraticCurveTo(0.95, -0.85, 1.28, -0.72); cock.closePath();
  add(new THREE.ExtrudeGeometry(cock, { depth: 0.08, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), metal(0xffffff, 0.3, { map: stripes }), 0, 0, -0.5, bridge);
  const jewels = [[0.62, 0.62, -0.42], [-0.42, 0.95, -0.42], [-0.98, 0.35, -0.3], [-0.62, -0.17, -0.3], [-0.2, -0.42, -0.28], [0.42, -0.72, -0.55]];
  jewels.forEach(([x, y, z]) => { const t = add(new THREE.TorusGeometry(0.085, 0.028, 10, 28), M.brass, x, y, z, bridge), j = add(new THREE.SphereGeometry(0.075, 18, 12), M.ruby, x, y, z + 0.02, bridge); j.scale.z = 0.5; t.visible = true; });
  [[1.1, 0.75], [-0.9, 0.98], [0.1, 1.28], [1.15, -0.5], [0.15, 0.6]].forEach(([x, y], i) => { const g = new THREE.Group(); g.position.set(x, y, i === 3 ? -0.54 : -0.4); bridge.add(g); disc(0.075, 0.06, M.blue, 0, g, 24); const s = add(new THREE.BoxGeometry(0.13, 0.02, 0.02), M.dark, 0, 0, -0.03, g); s.rotation.z = i; });
  const bal = layer(-2.5), wheel = new THREE.Group(); wheel.position.set(0.42, -0.72, -0.3); bal.add(wheel);
  add(new THREE.TorusGeometry(0.52, 0.04, 12, 72), M.brass, 0, 0, 0, wheel); add(new THREE.BoxGeometry(1.04, 0.06, 0.04), M.brass, 0, 0, 0, wheel); add(new THREE.BoxGeometry(0.06, 1.04, 0.04), M.brass, 0, 0, 0, wheel);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.4; disc(0.04, 0.1, M.blue, 0, wheel, 14).position.set(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0); }
  const spiral = new THREE.CatmullRomCurve3(Array.from({ length: 140 }, (_, i) => { const a = i * 0.27, r = 0.07 + i * 0.00185; return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.07); }));
  const hair = add(new THREE.TubeGeometry(spiral, 420, 0.007, 5), M.blue, 0.42, -0.72, -0.3, bal);
  const fork = new THREE.Group(); fork.position.set(0.02, -0.58, -0.2); bal.add(fork); add(new THREE.BoxGeometry(0.44, 0.045, 0.04), M.steel, 0.08, -0.04, 0, fork); for (const s of [-1, 1]) { const b = add(new THREE.BoxGeometry(0.06, 0.18, 0.05), M.ruby, -0.14, s * 0.08, 0, fork); b.rotation.z = s * 0.4; }

  /* ---------- case back with the engraving round the rim ---------- */
  const back = layer(-3.9); let words = 'Your engraving here';
  const engr = paint(THREE, 1024, 1024, (g, w) => { const c = w / 2; g.fillStyle = '#e3e8ea'; g.fillRect(0, 0, w, w); g.save(); g.translate(c, c); g.fillStyle = '#0a141b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 70px Jost,sans-serif'; const ch = [...words], step = Math.min(0.13, TAU * 0.9 / ch.length); ch.forEach((k, i) => { g.save(); g.rotate((i - (ch.length - 1) / 2) * step); g.fillText(k, 0, -398); g.restore(); }); g.restore(); });
  const ringG = new THREE.RingGeometry(1.36, 1.9, 96, 1), uv = ringG.attributes.uv, ps = ringG.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + ps.getX(i) / 3.8, 0.5 + ps.getY(i) / 3.8);
  ringG.rotateY(Math.PI); add(ringG, metal(0xffffff, 0.5, { map: engr, metalness: 0.55 }), 0, 0, -0.42, back);
  lathe([[1.36, -0.42], [1.9, -0.42], [1.95, -0.3], [1.62, -0.28], [1.36, -0.34], [1.36, -0.42]], M.steel, back);
  const sap = new THREE.CircleGeometry(1.36, 64); sap.rotateY(Math.PI); add(sap, new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.08, roughness: 0.02, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }), 0, 0, -0.41, back);

  /* ---------- straps: leather and rubber bend, steel is links ---------- */
  const strapTex = (base, stitch) => paint(THREE, 256, 1024, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.09)'; g.beginPath(); g.ellipse((i * 97.3) % w, (i * 53.7 + Math.sin(i) * 20) % h, 1 + (i % 4), 1 + (i % 3), i, 0, 7); g.fill(); } if (stitch) { g.strokeStyle = stitch; g.lineWidth = 6; g.setLineDash([20, 12]); for (const x of [20, w - 20]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } } });
  const path = (u, s) => { const a = u * 1.55; return [s * (1.9 + Math.sin(a) * 2.6), -0.22 - (1 - Math.cos(a)) * 2.9, a]; };
  function strapGeo(s) { const g = new THREE.BoxGeometry(1, 1, 1, 8, 40, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + 0.5), [y, z, a] = path(u, s), w = 1.9 - u * 0.36, t = 0.24 - u * 0.08, x = p.getX(i), k = p.getZ(i), pad = t * (1 - Math.pow(Math.abs(x * 2), 4) * 0.35); p.setXYZ(i, x * w, y + Math.sin(a) * k * pad * s, z + Math.cos(a) * k * pad); } g.computeVertexNormals(); return g; }
  // satin links: a rough finish keeps the bright studio panels from turning them into a checker
  const LINK = metal(0xb4bdc2, 0.5, { metalness: 0.5 }), LINK2 = metal(0xc8d0d4, 0.4, { metalness: 0.5 });
  const soft = new THREE.Group(), links = new THREE.Group(); root.add(soft, links);
  const skins = { navy: new THREE.MeshStandardMaterial({ map: strapTex('#1d3150', '#d9c9a8'), roughness: 0.72, side: 2 }), tan: new THREE.MeshStandardMaterial({ map: strapTex('#9a5a2c', '#f0dfc0'), roughness: 0.66, side: 2 }), rubber: new THREE.MeshStandardMaterial({ color: 0x1b1e20, roughness: 0.55, side: 2 }) };
  const flaps = [-1, 1].map(s => add(strapGeo(s), skins.navy, 0, 0, 0, soft));
  const lk = [-1, 1].map(() => { const g = new THREE.Group(); links.add(g); return g; });
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const [y, z, a] = path((i + 0.5) / 15, s), w = 1.92 - (i / 15) * 0.36; [[-0.36, 0.26, LINK], [0, 0.44, LINK2], [0.36, 0.26, LINK]].forEach(([x, k, m]) => { const o = add(new THREE.BoxGeometry(w * k, 0.255, 0.2), m, x * w, y, z, lk[s > 0 ? 1 : 0]); o.rotation.x = -s * a * s * s; o.rotation.x = -a * s; }); }
  links.visible = false;

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 6); scene.add(key, new THREE.HemisphereLight(0xffffff, 0x8899a5, 0.5));
  let spin = 0, spinTo = 0, size = 0.92, sizeTo = 0.92, drag = 0, tilt = 0, tx = 0, ty = 0, px = 0, py = 0, beat = -1;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; } });
  await document.fonts.ready; dialTex.redraw(); engr.redraw();
  function frame(t) {
    const o = P.hole(), v = getView(o.k), k = P.motion ? 0.09 : 1;
    spin += (spinTo - spin) * k; size += (sizeTo - size) * k * 1.4; px += (tx - px) * 0.06; py += (ty - py) * 0.06;
    const open = o.k.open || 0;
    root.rotation.set(v.rx + (py * 0.2 + tilt) , v.ry + (spin + drag) * open + px * 0.3, v.rz);
    root.scale.setScalar(1 + (size - 1) * open);
    // the strap slides off its spring bars as the watch comes apart, and back on as it closes
    flaps.forEach((f, i) => { f.position.y = (i ? 1 : -1) * v.ex * 10; f.visible = v.ex < 0.5; }); lk.forEach((l, i) => { l.position.y = (i ? 1 : -1) * v.ex * 10; l.visible = v.ex < 0.5; });
    layers.forEach(([g, z]) => { g.position.z = z * v.ex; }); cg.position.x = 2.12 + v.ex * 0.12; scene.environmentIntensity = 1 - v.ex * 0.5; key.intensity = 1.6 - v.ex * 1.1;
    const now = P.motion ? new Date() : new Date(2026, 0, 1, 10, 9, 35), s = now.getSeconds() + Math.floor(now.getMilliseconds() / 1000 * 6) / 6, b = Math.floor(now.getTime() / 1000 * 6);
    // shown at ten past ten, as watches are sold, so the name stays clear
    hh.rotation.z = -(10 + 10 / 60) / 12 * TAU; mh.rotation.z = -10 / 60 * TAU; sh.rotation.z = -s / 60 * TAU;
    if (P.motion) wheel.rotation.z = Math.sin(now.getTime() / 1000 * Math.PI * 6) * 2.2;
    const br = 1 + Math.sin(wheel.rotation.z) * 0.04; hair.scale.set(br, br, 1); hair.position.set(0.42, -0.72, -0.3);
    if (b !== beat) { beat = b; wheels.forEach(([g, r]) => { g.rotation.z = (b % 7200) * 0.03 * r; }); fork.rotation.z = b % 2 ? 0.1 : -0.1; }
    const a = st.w / st.h, f = 2 * Math.tan(12 * Math.PI / 180), d = Math.max(v.wide / (Math.max(0.25, o.fw) * a * f), v.tall / (Math.max(0.2, o.fh) * f)) / v.zoom;
    camera.position.set(0, 0, d); camera.lookAt(0, 0, 0); st.place(o.x / 2, o.y / 2);
  }
  st.start(frame);
  return {
    strap(n) { links.visible = n === 'steel'; soft.visible = n !== 'steel'; if (skins[n]) flaps.forEach(f => { f.material = skins[n]; }); st.draw(); },
    size(mm) { sizeTo = { 36: 0.9, 39: 0.975, 42: 1.05 }[mm]; st.draw(); },
    _engr: engr,
    engrave(s) { words = s || 'Your engraving here'; engr.redraw(); st.draw(); },
    face(isBack) { spinTo = Math.round((-drag) / TAU) * 0 + (isBack ? Math.PI : 0); drag = 0; st.draw(); },
    turn(dx, dy) { drag += dx * 0.008; tilt = Math.max(-0.5, Math.min(0.5, tilt + dy * 0.004)); st.draw(); }
  };
}
