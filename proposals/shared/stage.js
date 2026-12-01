// A small Three.js stage: one fixed canvas, drawn only while one of its windows is on screen.
// Reduced motion draws single frames on request. Slow machines get fewer pixels, not fewer frames.
export async function stage({ fov = 35, env = 1, room = 0.55, tone = 1, shadows = true } = {}) {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
  const canvas = document.createElement('canvas');
  canvas.className = 'world';
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = tone;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 200);
  if (env) scene.environment = softboxes(THREE, renderer, env, room);
  let ratio = Math.min(devicePixelRatio || 1, P.small ? 1.4 : 1.6), frame = () => {}, ready = false, sx = 0, sy = 0;
  const st = { THREE, canvas, renderer, scene, camera, w: 1, h: 1 };
  // slide the picture so the object sits beside the words. x and y are in screens, right and up are positive
  st.place = (x, y) => { sx = x; sy = y; camera.setViewOffset(st.w, st.h, -x * st.w, y * st.h, st.w, st.h); };
  function size() {
    st.w = canvas.clientWidth || innerWidth; st.h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(ratio); renderer.setSize(st.w, st.h, false);
    camera.aspect = st.w / st.h; st.place(sx, sy); camera.updateProjectionMatrix();
    draw(3);
  }
  function draw(t) { if (ready) { frame(t); renderer.render(scene, camera); } }
  st.draw = () => { if (!P.motion) draw(3); };
  st.start = fn => {
    frame = fn; document.body.prepend(canvas); ready = true; size();
    addEventListener('resize', size);
    // three.js rebuilds its own buffers when the browser gives the context back
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; P.live(false); });
    canvas.addEventListener('webglcontextrestored', () => { if (env) scene.environment = softboxes(THREE, renderer, env, room); ready = true; size(); P.live(true); });
    P.live(true);
    P.run(draw, () => { if (ratio > 0.6) { ratio *= 0.78; size(); } });
  };
  return st;
}

// studio light for reflections, painted from plain glowing panels
export function softboxes(THREE, renderer, k = 1, room = 0.55) {
  const s = new THREE.Scene();
  const box = (x, y, z, w, h, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i * k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(0, 0, 0, 30, 20, 30, 0x565c62, room);
  box(0, 9.5, 0, 14, 0.2, 7, 0xffffff, 9);
  box(-13, 3, 2, 0.2, 10, 5, 0xffffff, 6);
  box(13, 4, -3, 0.2, 8, 7, 0xfff1dd, 5);
  box(2, 3, 14, 10, 4, 0.2, 0xe8f2ff, 3);
  box(0, -9.5, 0, 30, 0.2, 30, 0x2a2622, 1);
  box(5, 6, -14, 3, 9, 0.2, 0xffffff, 8);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.02).texture;
  g.dispose();
  return t;
}

// canvas texture that can be painted again
export function paint(THREE, w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  fn(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.redraw = () => { g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; };
  return t;
}
