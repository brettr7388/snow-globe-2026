import * as THREE from "../vendor/three.module.min.js";

const R = 2, FLAKES = 700, WALL = 1.86;
const floorY = (r) => -1.18 - 0.12 * (r / 1.5) ** 2;
const lathe = (pts, mat) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), mat);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

const flakeSprite = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,.85)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
};

const glassMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){
    float f = pow(1.-abs(dot(normalize(vN),normalize(vV))),3.);
    float hi = pow(max(dot(normalize(vN),normalize(vec3(-.5,.7,.6))),0.),40.);
    gl_FragColor = vec4(vec3(.55,.75,1.)*f*.75 + vec3(1.)*hi*.9 + vec3(.04,.06,.1), f*.8+hi+.05); }`,
});

export function createGlobe(canvas, { onMemory }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);
  const pivot = new THREE.Group();
  pivot.rotation.order = "YXZ";
  scene.add(pivot);

  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x3a2a5a, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const glow = new THREE.PointLight(0xffc27a, 6, 6);
  glow.position.set(0, -0.6, 0);
  pivot.add(glow);

  // base, snow, glass
  const wood = std(0xb8324a, { roughness: 0.5 }), gold = std(0xffd36e, { metalness: 0.6, roughness: 0.3 });
  pivot.add(lathe([[0, -2.75], [2.1, -2.75], [2.15, -2.5], [2.0, -2.0], [1.8, -1.55], [1.72, -1.3], [0, -1.3]], wood));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.07, 12, 64), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.3;
  pivot.add(ring);
  const mound = [];
  for (let i = 0; i <= 12; i++) { const r = (i / 12) * 1.46; mound.push([r, floorY(r)]); }
  mound.push([1.46, -1.4], [0, -1.4]);
  pivot.add(lathe(mound.reverse(), std(0xffffff, { roughness: 0.95, side: THREE.DoubleSide })));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), glassMaterial());
  dome.renderOrder = 5;
  pivot.add(dome);

  // scenery: pines + gift
  const pineMat = std(0x2f8f6a), snowCap = std(0xffffff);
  const pine = (x, z, s) => {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3 - k * 0.07, 0.42, 14), pineMat);
      cone.position.y = 0.3 + k * 0.28;
      g.add(cone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17 - k * 0.04, 0.17, 14), snowCap);
      cap.position.y = 0.4 + k * 0.28;
      g.add(cap);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2), std(0x7a4a2a));
    trunk.position.y = 0.08;
    g.add(trunk);
    g.position.set(x, floorY(Math.hypot(x, z)) - 0.02, z);
    g.scale.setScalar(s);
    return g;
  };
  const gift = new THREE.Group();
  gift.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.34), std(0xff7a93)));
  const rib = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.08), gold);
  rib.position.y = 0.0;
  gift.add(rib);
  const ribB = rib.clone();
  ribB.rotation.y = Math.PI / 2;
  gift.add(ribB);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshStandardMaterial({ color: 0xffd36e, emissive: 0xffb830, emissiveIntensity: 1.4 }));
  star.position.y = 0.3;
  gift.add(star);
  gift.position.set(0, floorY(0) + 0.1, 0);
  pivot.add(gift);

  // photo scenes
  const cards = [];
  const loader = new THREE.TextureLoader();
  const cardMat = std(0xfff6e6, { roughness: 0.8, emissive: 0x6b6350 }), postMat = std(0x8a5a36);
  const clearScene = () => { for (const c of cards) pivot.remove(c); cards.length = 0; pivot.children.filter((o) => o.userData.pine).forEach((o) => pivot.remove(o)); };
  function setPhotos(urls) {
    clearScene();
    const n = urls.length;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.PI / n * 0, rad = 0.8 + n * 0.06;
      const g = new THREE.Group(), tex = loader.load(urls[k]);
      tex.colorSpace = THREE.SRGBColorSpace;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.92, 0.03), cardMat);
      const mk = (dir) => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.64), new THREE.MeshBasicMaterial({ map: tex }));
        p.position.set(0, 0.07, 0.0165 * dir);
        if (dir < 0) p.rotation.y = Math.PI;
        return p;
      };
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.4), postMat);
      post.position.y = -0.64;
      const card = new THREE.Group();
      card.add(frame, mk(1), mk(-1));
      card.position.y = 0;
      g.add(card, post);
      g.position.set(Math.sin(a) * rad, floorY(rad) + 0.62 + 0.05, Math.cos(a) * rad);
      g.rotation.y = a;
      g.userData = { index: k, card, rock: ((k * 37) % 7) / 100 - 0.03, bounce: 0 };
      g.scale.setScalar(n >= 5 ? 0.95 : 1.12);
      cards.push(g);
      pivot.add(g);
    }
    for (let k = 0; k < n; k++) {
      const a = ((k + 0.5) / n) * Math.PI * 2, t = pine(Math.sin(a) * 1.32, Math.cos(a) * 1.32, 0.62 + (k % 2) * 0.12);
      t.userData.pine = true;
      pivot.add(t);
    }
  }

  // snow, simulated in the globe's own space so tilting really pours it
  const pos = new Float32Array(FLAKES * 3), vel = new Float32Array(FLAKES * 3), rest = new Uint8Array(FLAKES), phase = new Float32Array(FLAKES);
  for (let i = 0; i < FLAKES; i++) {
    const r = Math.sqrt(Math.random()) * 1.4, a = Math.random() * 6.283;
    pos.set([Math.cos(a) * r, floorY(r) + 0.02, Math.sin(a) * r], i * 3);
    rest[i] = 1;
    phase[i] = Math.random() * 6.283;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(geo, new THREE.PointsMaterial({ map: flakeSprite(), size: 0.1, transparent: true, depthWrite: false, color: 0xffffff }));
  flakes.frustumCulled = false;
  flakes.renderOrder = 3;
  pivot.add(flakes);

  function shake(strength = 1) {
    const s = Math.min(Math.max(strength, 0.2), 1.5);
    for (let i = 0; i < FLAKES; i++) {
      const j = i * 3, x = pos[j], z = pos[j + 2], tang = 1.5 * s;
      rest[i] = 0;
      vel[j] += (Math.random() - 0.5) * 2.2 * s - z * 0.4 * tang;
      vel[j + 1] += (1.2 + Math.random() * 2.6) * s;
      vel[j + 2] += (Math.random() - 0.5) * 2.2 * s + x * 0.4 * tang;
    }
    wobble = Math.max(wobble, s);
  }

  // motion state
  let yaw = 0, yawVel = 0.12, pitch = 0, roll = 0, tiltP = 0, tiltR = 0, wobble = 0, dragging = false, device = false, last = performance.now(), t = 0;
  const g = new THREE.Vector3(), qInv = new THREE.Quaternion();

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    if (!dragging) {
      yaw += yawVel * dt;
      yawVel += (0.12 - yawVel) * Math.min(dt * 0.8, 1);
      pitch += ((device ? tiltP : 0) - pitch) * Math.min(dt * 4, 1);
      roll += ((device ? tiltR : 0) - roll) * Math.min(dt * 4, 1);
    }
    wobble = Math.max(0, wobble - dt * 0.9);
    pivot.rotation.set(pitch, yaw, roll + Math.sin(t * 26) * 0.07 * wobble * wobble);
    pivot.position.y = Math.sin(t * 31) * 0.04 * wobble;
    star.rotation.y = t * 1.5;
    star.position.y = 0.3 + Math.sin(t * 2) * 0.03;

    qInv.copy(pivot.quaternion).invert();
    g.set(0, -1, 0).applyQuaternion(qInv).multiplyScalar(0.6);
    const drag = Math.exp(-1.7 * dt);
    for (let i = 0; i < FLAKES; i++) {
      const j = i * 3;
      if (rest[i]) { if (g.y > -0.3) rest[i] = 0; else continue; }
      vel[j] = (vel[j] + g.x * dt + Math.sin(t * 1.7 + phase[i]) * 0.1 * dt) * drag;
      vel[j + 1] = (vel[j + 1] + g.y * dt) * drag;
      vel[j + 2] = (vel[j + 2] + g.z * dt + Math.cos(t * 1.3 + phase[i]) * 0.1 * dt) * drag;
      pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
      const d = Math.hypot(pos[j], pos[j + 1], pos[j + 2]);
      if (d > WALL) { const k = WALL / d; pos[j] *= k; pos[j + 1] *= k; pos[j + 2] *= k; vel[j] *= -0.3; vel[j + 1] *= -0.3; vel[j + 2] *= -0.3; }
      const r = Math.hypot(pos[j], pos[j + 2]), fy = floorY(Math.min(r, 1.46)) + 0.02;
      if (pos[j + 1] < fy && r < 1.5) { pos[j + 1] = fy; vel[j] = vel[j + 1] = vel[j + 2] = 0; if (g.y < -0.3) rest[i] = 1; }
    }
    geo.attributes.position.needsUpdate = true;

    for (const c of cards) {
      c.userData.bounce = Math.max(0, c.userData.bounce - dt * 1.6);
      const b = c.userData.bounce;
      c.userData.card.position.y = Math.sin(b * Math.PI) * 0.22;
      c.userData.card.rotation.set(0, Math.sin(b * 14) * 0.25 * b, c.userData.rock + Math.sin(t * 1.2 + c.userData.index) * 0.02);
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.max(5.6, 2.45 / (half * Math.min(camera.aspect, 1.4)));
    camera.position.set(0, 0.5, dist);
    camera.lookAt(0, -0.45, 0);
    camera.updateProjectionMatrix();
  }

  // pointer: drag to spin/tilt, flick to shake, tap a photo for its chime
  let px = 0, py = 0, pt = 0, sx = 0, sy = 0, st = 0, lastShake = 0;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); dragging = true; px = sx = e.clientX; py = sy = e.clientY; pt = st = performance.now(); });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now(), dx = e.clientX - px, dy = e.clientY - py, dtm = Math.max(now - pt, 1);
    yaw += dx * 0.008; yawVel = (dx / dtm) * 6;
    pitch = Math.max(-0.7, Math.min(0.7, pitch + dy * 0.005));
    const speed = Math.hypot(dx, dy) / dtm;
    if (speed > 1.8 && now - lastShake > 400) { lastShake = now; shake(Math.min(speed / 4, 1.2)); api.onShake?.(); }
    px = e.clientX; py = e.clientY; pt = now;
  });
  const up = (e) => {
    dragging = false;
    if (e.type === "pointercancel") return;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) < 8 && performance.now() - st < 450) {
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(cards, true)[0];
      let o = hit?.object;
      while (o && o.userData.index === undefined) o = o.parent;
      if (o) { o.userData.bounce = 1; onMemory(o.userData.index); }
    }
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);

  const api = {
    setPhotos, shake: (s) => { shake(s); },
    /** Phone orientation: beta/gamma in degrees, relative to the pose when tilting began. */
    tilt(beta, gamma) { device = true; tiltP = Math.max(-0.7, Math.min(0.7, beta * 0.012)); tiltR = Math.max(-0.7, Math.min(0.7, -gamma * 0.012)); },
    resize,
    onShake: null,
    /** Numbers the proof script reads to confirm the globe is alive. */
    stats: () => ({ flakes: FLAKES, flying: rest.reduce((a, v) => a + (v ? 0 : 1), 0), photos: cards.length }),
  };
  return api;
}
