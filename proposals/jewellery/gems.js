// Jewellery with stones that really refract: each stone is a set of cutting planes, and the shader traces light inside them.
import { stage } from '../shared/stage.js';

export async function jewels(getView) {
  const st = await stage({ fov: 26, env: 1, tone: 1.08, shadows: false });
  const { THREE, scene, camera } = st, small = P.small, TAU = Math.PI * 2;

  /* ---------- the cut: table, crown, girdle, pavilion, as planes n.x < d ---------- */
  const planes = [], plane = (el, az, d) => planes.push(new THREE.Vector4(Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el), d)), rad = x => x * Math.PI / 180;
  plane(rad(90), 0, 0.34);
  for (let i = 0; i < 8; i++) { plane(rad(56), i / 8 * TAU, 0.635); plane(rad(-49), (i + 0.5) / 8 * TAU, 0.655); }
  for (let i = 0; i < 16; i++) plane(rad(40), (i + 0.5) / 16 * TAU, 0.772);
  for (let i = 0; i < 12; i++) plane(0, i / 12 * TAU, 0.97);
  const N = planes.length, light = new THREE.Vector3(0.3, 0.6, 0.8);
  const shader = (tint, bounces) => new THREE.ShaderMaterial({
    uniforms: { pl: { value: planes }, tint: { value: new THREE.Color(tint) }, L: { value: light }, inv: { value: new THREE.Matrix4() }, rot: { value: new THREE.Matrix3() } },
    vertexShader: 'varying vec3 vo;varying vec3 ro;uniform mat4 inv;void main(){vo=position;ro=(inv*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      uniform vec4 pl[${N}];uniform vec3 tint,L;uniform mat3 rot;uniform mat4 projectionMatrix,modelViewMatrix;varying vec3 vo,ro;
      // the room the stone sees: strip lights, a bright spot that follows the pointer, the dark shape of the viewer
      vec3 env(vec3 d){
        d=normalize(d);
        float s=smoothstep(.1,.02,abs(d.y-.55))*step(abs(d.x),.75)+smoothstep(.12,.02,abs(d.x+.8))*step(-.4,d.y)+smoothstep(.09,.02,abs(d.x-.72))*step(-.2,d.y);
        float k=max(dot(d,normalize(L)),0.);
        vec3 c=mix(vec3(.16,.08,.11),vec3(.85,.74,.78),smoothstep(-.7,.95,d.y));
        c+=vec3(1.,.97,.92)*s*2.4+vec3(1.,.95,.88)*(pow(k,26.)*3.2+pow(k,240.)*14.);
        return c*mix(.35,1.,smoothstep(.99,.8,d.z));
      }
      float leave(vec3 o,vec3 d,out vec3 n){float t=1e4;n=vec3(0.);for(int i=0;i<${N};i++){float b=dot(pl[i].xyz,d);if(b>1e-5){float q=(pl[i].w-dot(pl[i].xyz,o))/b;if(q<t){t=q;n=pl[i].xyz;}}}return t;}
      void main(){
        vec3 d=normalize(vo-ro),n=vec3(0.),m;float t0=-1e4,t1=1e4;
        for(int i=0;i<${N};i++){float b=dot(pl[i].xyz,d),q=(pl[i].w-dot(pl[i].xyz,ro))/b;if(b<0.){if(q>t0){t0=q;n=pl[i].xyz;}}else if(q<t1)t1=q;}
        if(t0>t1||t0<0.)discard;
        vec3 p=ro+d*t0;float ior=2.05;
        float F=.12+.88*pow(1.-max(dot(-d,n),0.),5.);
        vec3 col=env(rot*reflect(d,n))*F,w=vec3(1.-F),r=refract(d,n,1./ior);p-=n*1e-4;
        for(int k=0;k<${bounces};k++){
          float t=leave(p,r,m);p+=r*t;w*=exp(-(vec3(1.)-tint)*t*2.3);
          vec3 a=refract(r,-m,ior-.06),b=refract(r,-m,ior),c=refract(r,-m,ior+.07);
          if(dot(b,b)>0.){float f=.1+.9*pow(1.-max(dot(b,m),0.),5.);vec3 e=vec3(env(rot*(dot(a,a)>0.?a:b)).r,env(rot*b).g,env(rot*(dot(c,c)>0.?c:b)).b);col+=w*(1.-f)*e;w*=f;}
          r=reflect(r,m);p-=m*1e-4;
        }
        col+=w*tint*.25;
        vec4 q=projectionMatrix*modelViewMatrix*vec4(ro+d*t0,1.);gl_FragDepth=(q.z/q.w)*.5+.5;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const RUBY = 0xd8061f, EMER = 0x1fd07a, BLUE = 0x2f7de8, hull = new THREE.BoxGeometry(2.1, 2.1, 2.1), stones = [];
  function stone(x, y, z, r, tint, parent) {
    const o = new THREE.Mesh(hull, shader(tint, r > 0.3 && !small ? 5 : 3)); o.position.set(x, y, z); o.scale.setScalar(r); o.frustumCulled = false; parent.add(o); stones.push(o);
    return o;
  }
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0bd55, metalness: 1, roughness: 0.2 }), goldIn = new THREE.MeshStandardMaterial({ color: 0xd99c35, metalness: 1, roughness: 0.34 });
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xfff3ea, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 1, sheenColor: 0xffc9d8, iridescence: 0.5 });
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
  const ball = new THREE.SphereGeometry(1, small ? 14 : 22, small ? 10 : 16);
  // a set stone: rim, collet, claws and beaded edge
  function set(x, y, z, r, tint, parent, beads = true) {
    const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    stone(0, 0, 0, r, tint, g);
    add(new THREE.TorusGeometry(r * 1.04, r * 0.075, 12, 56), gold, 0, 0, -0.02 * r, g);
    const cup = new THREE.CylinderGeometry(r * 1.02, r * 0.45, r * 0.72, 40, 1, true); cup.rotateX(Math.PI / 2); add(cup, goldIn, 0, 0, -r * 0.42, g).material.side = THREE.DoubleSide;
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, c = add(ball, gold, Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.12, g); c.scale.set(r * 0.1, r * 0.1, r * 0.2); }
    if (beads) { const n = Math.max(16, Math.round(r * 60)), im = new THREE.InstancedMesh(ball, gold, n), O = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = i / n * TAU; O.position.set(Math.cos(a) * r * 1.19, Math.sin(a) * r * 1.19, -0.03); O.scale.setScalar(r * 1.19 * Math.PI / n * 0.95); O.updateMatrix(); im.setMatrixAt(i, O.matrix); } g.add(im); }
    return g;
  }
  const string = (pts, r, m, parent) => { const im = new THREE.InstancedMesh(ball, m, pts.length), O = new THREE.Object3D(); pts.forEach((p, i) => { O.position.copy(p); O.scale.setScalar(r); O.updateMatrix(); im.setMatrixAt(i, O.matrix); }); parent.add(im); };
  const bar = (x, y0, y1, parent) => { const g = new THREE.CylinderGeometry(0.035, 0.035, Math.abs(y0 - y1), 10); add(g, gold, x, (y0 + y1) / 2, 0, parent); };
  const root = new THREE.Group(); scene.add(root);
  const sets = {}; for (const n of ['necklace', 'earrings', 'ring', 'pendant', 'studs', 'clip', 'drop', 'ruby', 'emerald', 'sapphire']) { sets[n] = new THREE.Group(); root.add(sets[n]); }
  const torus = (R, r, m, x, y, z, p, sz = 1) => { const o = add(new THREE.TorusGeometry(R, r, 12, 48), m, x, y, z, p); o.scale.z = sz; return o; };
  // a gold back plate, so every stone in a ring of stones is joined to the next
  const gallery = (R, w, z, p) => torus(R, w, goldIn, 0, 0, z, p, 0.45);
  {
    // both strands start and end in a gold cap, one chain carries on from each cap round the neck to the clasp
    const g = sets.necklace, V = (x, y, z) => new THREE.Vector3(x, y, z), cap = s => V(s * 2.5, 1.35, -0.15);
    const drape = (dx, dy) => new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const t = i / 59 * 2 - 1; return V(t * (2.5 + dx * (1 - t * t)), 1.35 - dy * Math.pow(1 - t * t, 0.82), -0.15 * Math.abs(t)); }));
    const a = drape(0.02, 2.5), b = drape(-0.02, 1.75), c = drape(0.05, 2.66);
    string(a.getSpacedPoints(Math.round(a.getLength() / 0.135)), 0.068, gold, g); string(c.getSpacedPoints(Math.round(c.getLength() / 0.1)), 0.045, goldIn, g); string(b.getSpacedPoints(Math.round(b.getLength() / 0.175)), 0.088, pearl, g);
    for (const s of [-1, 1]) {
      const k = cap(s); set(k.x, k.y, k.z + 0.08, 0.2, EMER, g); add(ball, gold, k.x, k.y, k.z - 0.1, g).scale.set(0.26, 0.26, 0.14);
      const up = new THREE.CatmullRomCurve3([V(k.x, k.y + 0.2, k.z), V(s * 2.45, 2.0, -0.5), V(s * 1.7, 2.75, -1.1), V(s * 0.75, 3.05, -1.45), V(0, 3.1, -1.5)]);
      string(up.getSpacedPoints(Math.round(up.getLength() / 0.14)), 0.07, gold, g);
    }
    add(ball, gold, 0, 3.1, -1.5, g).scale.set(0.2, 0.12, 0.12); torus(0.1, 0.03, gold, 0.24, 3.1, -1.5, g);
    [[0.2, 0.2], [0.265, 0.25], [0.335, 0.31], [0.412, 0.37], [0.5, 0.56], [0.588, 0.37], [0.665, 0.31], [0.735, 0.25], [0.8, 0.2]].forEach(([u, r], i) => {
      const p = c.getPointAt(u), y = p.y - r * 1.2 - 0.1; bar(p.x, p.y, y + r, g); torus(0.07, 0.024, gold, p.x, p.y - 0.03, p.z + 0.06, g);
      set(p.x, y, p.z + 0.12, r, i % 2 ? EMER : RUBY, g); bar(p.x, y - r * 1.1, y - r * 1.15 - 0.18, g); add(ball, pearl, p.x, y - r * 1.15 - 0.24, p.z + 0.1, g).scale.setScalar(0.07 + r * 0.14);
    });
    g.position.y = -0.25; g.scale.setScalar(0.92);
  }
  function drop(g, x) {
    const s = new THREE.Shape(); s.moveTo(-1.15, 0.1); s.absarc(0, 0.1, 1.15, Math.PI, TAU, false); s.bezierCurveTo(0.75, -0.42, -0.75, -0.42, -1.15, 0.1);
    const e = new THREE.Group(); e.position.set(x, 0, 0); g.add(e);
    torus(0.34, 0.035, gold, 0, 2.42, -0.2, e); bar(0, 2.15, 2.1, e); set(0, 1.75, 0, 0.42, EMER, e); bar(0, 1.28, 0.98, e); set(0, 0.62, 0, 0.3, BLUE, e); bar(0, 0.3, -0.25, e);
    add(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 40 }), gold, 0, -0.05, -0.14, e);
    for (const a of [-58, -30, 0, 30, 58]) { const q = rad(a); set(Math.sin(q) * 0.86, 0.02 - Math.cos(q) * 0.78, 0.12, 0.19, RUBY, e, false); const bx = Math.sin(q) * 1.2, by = 0.05 - Math.cos(q) * 1.2; bar(bx, by, by - 0.2, e); add(ball, pearl, bx, by - 0.3, 0, e).scale.setScalar(0.12); }
  }
  drop(sets.earrings, -1.6); drop(sets.earrings, 1.6); sets.earrings.position.y = -0.4; sets.earrings.scale.setScalar(0.94);
  function halo(p, r, tint, n, hr, htint) {
    set(0, 0, 0.06, r, tint, p, false); const R = r * 1.04 + hr * 1.12;
    gallery(R, hr * 1.02, -0.12, p); torus(R, hr * 0.14, gold, 0, 0, -0.02, p);
    for (let i = 0; i < n; i++) { const a = i / n * TAU; set(Math.cos(a) * R, Math.sin(a) * R, 0, hr, htint, p, false); const b = a + Math.PI / n; add(ball, gold, Math.cos(b) * R, Math.sin(b) * R, 0.04, p).scale.setScalar(hr * 0.3); }
  }
  {
    const g = sets.ring, band = add(new THREE.TorusGeometry(1.5, 0.17, 24, 120), gold, 0, -0.75, 0, g); band.scale.z = 1.6;
    // stones set down each shoulder, sunk into a raised gold rail
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + s * rad(30 + i * 7.5), q = new THREE.Group(); q.position.set(Math.cos(a) * 1.66, -0.75 + Math.sin(a) * 1.66, 0); q.rotation.set(-Math.PI / 2, 0, 0); const w = new THREE.Group(); w.rotation.z = a - Math.PI / 2; w.position.copy(q.position); g.add(w); q.position.set(0, 0, 0); w.add(q); set(0, 0, 0, 0.1, BLUE, q, false); }
    const neck = add(new THREE.CylinderGeometry(0.4, 0.26, 0.5, 40), gold, 0, 0.85, 0, g); neck.scale.z = 0.8;
    const top = new THREE.Group(); top.position.set(0, 1.42, 0.1); top.rotation.x = -0.5; g.add(top); halo(top, 0.98, RUBY, 18, 0.215, BLUE);
    g.position.y = -0.25; g.rotation.x = 0.35;
  }
  { const p = new THREE.Group(); p.position.y = -0.5; sets.pendant.add(p); halo(p, 0.85, RUBY, 16, 0.2, EMER); torus(0.2, 0.06, gold, 0, 0.98, 0, sets.pendant); const V2 = s => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(s * 0.9, 1.75, -0.2), new THREE.Vector3(s * 1.7, 2.6, -0.5)]); for (const s of [-1, 1]) string(V2(s).getSpacedPoints(26), 0.06, gold, sets.pendant); }
  for (const x of [-1.05, 1.05]) { const p = new THREE.Group(); p.position.x = x; p.rotation.y = x * 0.12; sets.studs.add(p); halo(p, 0.5, EMER, 12, 0.16, BLUE); }
  { const g = sets.clip, b = add(new THREE.CapsuleGeometry(0.17, 3.2, 8, 24), gold, 0, 0, -0.16, g); b.rotation.z = Math.PI / 2; b.scale.z = 0.7; set(0, 0, 0.1, 0.62, BLUE, g); for (const x of [-1.15, 1.15]) set(x, 0, 0.06, 0.34, RUBY, g); for (const x of [-1.72, 1.72]) add(ball, pearl, x, 0, 0, g).scale.setScalar(0.17); }
  { const g = sets.drop; torus(0.2, 0.06, gold, 0, 1.85, 0, g); set(0, 1.12, 0, 0.5, EMER, g); bar(0, 0.6, 0.2, g); set(0, -0.5, 0, 0.66, RUBY, g); bar(0, -1.2, -1.4, g); add(ball, pearl, 0, -1.62, 0, g).scale.setScalar(0.22); }
  set(0, 0, 0, 1.5, RUBY, sets.ruby); set(0, 0, 0, 1.5, EMER, sets.emerald); set(0, 0, 0, 1.5, BLUE, sets.sapphire);
  let now = 'necklace', spin = 0, force = '';
  const show = n => { now = n; for (const k in sets) sets[k].visible = k === n; st.draw(); };
  show('necklace');
  scene.add(new THREE.HemisphereLight(0xfff0f4, 0x7a3050, 0.6)); const key = new THREE.PointLight(0xfff2e0, 60, 30); scene.add(key);

  let lx = 0.3, ly = 0.5, tx = 0.3, ty = 0.5, rx = 0, ry = 0;
  const move = e => { tx = e.clientX / innerWidth * 2 - 1; ty = 1 - e.clientY / innerHeight * 2; if (!P.motion) { lx = tx; ly = ty; st.draw(); } };
  addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', move, { passive: true });
  const m4 = new THREE.Matrix4(), vis = o => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };
  st.start(t => {
    const o = P.hole(), v = getView(o.k), name = force || ((o.k.get || 0) > 0.5 || (o.k.ask || 0) > 0.5 ? 'ring' : now);
    for (const k in sets) sets[k].visible = k === name;
    lx += (tx - lx) * 0.08; ly += (ty - ly) * 0.08;
    light.set(lx * 1.5 + Math.sin(v.light) * 0.9, ly * 1.1 + 0.35 + Math.cos(v.light) * 0.35, 0.85); key.position.set(light.x * 4, light.y * 4, 4.5);
    rx += (-ly * 0.14 - rx) * 0.06; ry += (lx * 0.3 - ry) * 0.06;
    root.rotation.set(v.rx + rx, v.ry + ry + spin + (P.motion ? Math.sin(t * 0.5) * 0.05 : 0), 0); root.position.y = v.y;
    const a = st.w / st.h, f = 2 * Math.tan(13 * Math.PI / 180), w = name === 'ring' ? 4.6 : 6.4, h = name === 'ring' ? 5.6 : 5.6, d = Math.max(w / (Math.max(0.25, o.fw) * a * f), h / (Math.max(0.2, o.fh) * f)) / v.zoom;
    camera.position.set(0, 0, d); camera.lookAt(0, 0, 0); st.place(o.x / 2, o.y / 2);
    root.updateMatrixWorld(true);
    stones.forEach(s => { if (!vis(s)) return; s.material.uniforms.inv.value.copy(m4.copy(s.matrixWorld).invert()); s.material.uniforms.rot.value.setFromMatrix4(m4.extractRotation(s.matrixWorld)); });
  });
  return { only(n) { force = n; st.draw(); }, show(n) { show(n); if (P.motion) { const o = { v: -2.6 }; gsap.to(o, { v: 0, duration: 1.3, ease: 'power3.out', onUpdate() { spin = o.v; } }); } } };
}
