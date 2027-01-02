// The sky itself. Seen from above, with Earth in the middle, the way Jyotish measures it.
import * as THREE from 'three';
import * as G from './shaders.js';
import { KEYS, SIGNS, MANSIONS, longitude, moonAngle, signOf, mansionOf } from './ephemeris.js';
import { GRAHAS } from './grahas.js';

const KIND = { sun: 0, moon: 1, mars: 2, mercury: 3, jupiter: 4, venus: 5, saturn: 6, rahu: 7, ketu: 8 };
const RAD = Math.PI / 180, IN = 6.62, MID = 7.02, OUT = 7.95, lerp = (a, b, k) => a + (b - a) * k, smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

function atlas(words, size, px, w, h, cols) { // white words on black, one cell each
  const c = document.createElement('canvas'), rows = Math.ceil(words.length / cols); c.width = w * cols; c.height = h * rows;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${px}px "Cormorant Garamond", Georgia, serif`;
  words.forEach((t, i) => { let s = px; while (x.measureText(t).width > w * size && s > 12) { s -= 2; x.font = `600 ${s}px "Cormorant Garamond", Georgia, serif`; } x.fillText(t, (i % cols + .5) * w, (Math.floor(i / cols) + .5) * h); x.font = `600 ${px}px "Cormorant Garamond", Georgia, serif`; });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return { t, cell: i => new THREE.Vector4((i % cols) / cols, 1 - (Math.floor(i / cols) + 1) / rows, 1 / cols, 1 / rows) };
}
/** A slice of ring between two longitudes, lying flat; u runs left to right when read from the middle. */
function slice(a0, a1, r0, r1, n) {
  const g = new THREE.BufferGeometry(), p = [], u = [], ix = [];
  for (let i = 0; i <= n; i++) { const k = i / n, a = (a1 + (a0 - a1) * k) * RAD; for (const [r, v] of [[r0, 0], [r1, 1]]) { p.push(Math.cos(a) * r, 0, -Math.sin(a) * r); u.push(k, v); } if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}

const ADD = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };
/** The stars and the Milky Way, behind everything. */
export function farSky(R, cam, scene, mat) {
    const bake = new THREE.WebGLRenderTarget(2048, 1024, { generateMipmaps: false, wrapS: THREE.RepeatWrapping }), one = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: G.BAKE_F }));
    one.frustumCulled = false; const tmp = new THREE.Scene(); tmp.add(one); R.setRenderTarget(bake); R.render(tmp, cam); R.setRenderTarget(null); 
    const far = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat(G.SKY_V, G.SKY_F, { pic: { value: bake.texture } }, { side: THREE.BackSide, depthTest: false, depthWrite: false })); far.frustumCulled = false; far.renderOrder = -10; scene.add(far);
    const n = 2600, sp = new Float32Array(n * 3), ss = new Float32Array(n); for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, a = i * 2.39996 + Math.sin(i * 91.7) * 2, q = Math.sqrt(1 - y * y); sp.set([q * Math.cos(a) * 9, y * 9, q * Math.sin(a) * 9], i * 3); ss[i] = Math.abs(Math.sin(i * 127.1) * 43758.5) % 1; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('s', new THREE.BufferAttribute(ss, 1)); const dpr = { value: 1 };
    const stars = new THREE.Points(sg, mat(G.STAR_V, G.STAR_F, { dpr }, { ...ADD, depthTest: false })); stars.frustumCulled = false; stars.renderOrder = -9; scene.add(stars);
    return { bake, dpr };
}

export class Sky {
  /** S is the page's state: { ms, focus, held }. onPlace gets the screen place of each graha every frame. */
  constructor(canvas, S, onPlace, still) {
    this.S = S; this.onPlace = onPlace; this.still = still; this.canvas = canvas; this.top = parseFloat(getComputedStyle(canvas).getPropertyValue('--top')) || 0;
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .02, 200); this.wheel = new THREE.Group(); this.scene.add(this.wheel);
    this.show = { value: still ? 1 : 0 }; this.time = { value: 0 }; this.light = new THREE.Vector3(0, 1, 0); this.spin = 0; this.born = 0; this.k = 0; this.look = { x: 0, y: 0 }; this.p = { x: 0, y: 0 }; this.lon = {}; this.shown = null;
    const mat = (v, f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { show: this.show, time: this.time, ...u }, ...o });
    const add = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };
    Object.assign(this, farSky(R, this.cam, this.scene, mat)); // stars and the Milky Way
    // ---- the wheel: twelve signs outside, twenty-seven mansions inside
    const A = atlas(SIGNS, .9, 74, 416, 100, 3), B = atlas(MANSIONS.map(m => m[0]), .92, 42, 256, 64, 6), gold = new THREE.Color('#d4a945'), blue = new THREE.Color('#7f8fd8');
    this.textures = [A.t, B.t]; this.wordsB = { value: 1 };
    const part = (a0, a1, r0, r1, t, cell, tint, words, seg) => { const m = new THREE.Mesh(slice(a0, a1, r0, r1, seg), mat(G.RING_V, G.SLICE_F, { atlas: { value: t }, cell: { value: cell }, flip: { value: 0 }, on: { value: 0 }, tint: { value: tint }, words }, { ...add, side: THREE.DoubleSide })); m.userData.a = (a0 + a1) / 2; this.wheel.add(m); return m; };
    this.signs = SIGNS.map((_, i) => part(i * 30, i * 30 + 30, MID, OUT, A.t, A.cell(i), gold, { value: 1 }, 18));
    this.mans = MANSIONS.map((_, i) => part(i * 40 / 3, (i + 1) * 40 / 3, IN, MID, B.t, B.cell(i), blue, this.wordsB, 8));
    // ---- paths, the nine, and Earth
    const ball = new THREE.SphereGeometry(1, 64, 48), card = new THREE.PlaneGeometry(1, 1), strip = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(.5, 0, 0);
    this.beamGeo = strip; this.bodies = {};
    const planet = (kind, tint) => new THREE.Mesh(ball, mat(G.PLANET_V, G.PLANET_F, { kind: { value: kind }, light: { value: new THREE.Vector3(0, 1, 0) }, tint: { value: tint }, near: { value: 0 } }));
    for (const k of KEYS) {
      const g = GRAHAS[k], tint = new THREE.Color(g.color), b = { k, g, tint, hold: new THREE.Group(), mesh: planet(KIND[k], tint) }; b.mesh.scale.setScalar(g.size); b.mesh.rotation.z = k === 'saturn' ? .42 : .18;
      b.glow = new THREE.Mesh(card, mat(G.GLOW_V, G.GLOW_F, { tint: { value: tint }, amt: { value: 1 }, rays: { value: k === 'sun' ? 1 : k === 'rahu' ? .8 : 0 }, core: { value: .1 }, size: { value: 1 } }, add)); b.glow.frustumCulled = false; b.glow.renderOrder = 2; b.hold.add(b.mesh, b.glow);
      if (k === 'saturn') { const r = new THREE.Mesh(new THREE.RingGeometry(1.28, 2.25, 128, 1), mat(G.RING_V, G.BAND_F, { tint: { value: new THREE.Color('#fff') } }, { side: THREE.DoubleSide, transparent: true })); r.rotation.x = -Math.PI / 2; r.scale.setScalar(1); b.mesh.add(r); r.renderOrder = 3; }
      b.path = new THREE.Mesh(new THREE.RingGeometry(g.r - .006, g.r + .006, 180).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: tint, opacity: .17, ...add, side: THREE.DoubleSide })); if (k !== 'ketu') this.wheel.add(b.path);
      b.beam = new THREE.Mesh(strip, mat(G.RING_V, G.BEAM_F, { tint: { value: tint }, on: { value: 0 }, from: { value: -1 } }, { ...add, side: THREE.DoubleSide })); this.wheel.add(b.beam, b.hold); this.bodies[k] = b;
    }
    this.earth = planet(9, new THREE.Color('#6fa8ff')); this.earth.scale.setScalar(.34); this.wheel.add(this.earth);
    this.ro = new ResizeObserver(() => { this.size(); this.still && this.draw(performance.now()); }); this.ro.observe(canvas.parentElement); this.size();
    this.io = new IntersectionObserver(e => { this.seen = e[0].isIntersecting; this.wake(); }); this.seen = true; this.io.observe(canvas); this.vis = () => this.wake(); document.addEventListener('visibilitychange', this.vis);
    for (const k of KEYS) this.lon[k] = longitude(k, S.ms);
    this.spin = this.aim = -90 - this.lon.sun + 200; this.wake(); if (still) this.draw(performance.now());
  }
  size() { const b = this.canvas.parentElement.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); this.W = b.width; this.H = b.height; const q = s => this.canvas.parentElement.querySelector(s).getBoundingClientRect(); this.free = [q('header').bottom - b.top, q('.time').top - b.top]; // what the words leave open on a phone
    this.R.setPixelRatio(d); this.dpr.value = d; this.R.setSize(b.width, b.height, false); }
  wake() { const go = this.seen && !document.hidden && !this.still && !this.gone; if (go && !this.run) { this.run = true; this.last = performance.now(); requestAnimationFrame(t => this.tick(t)); } else if (!go) this.run = false; }
  tick(t) { if (!this.run) return; this.draw(t); requestAnimationFrame(n => this.tick(n)); }
  refresh() { this.still && this.draw(performance.now()); }
  /** Where a graha stands in the scene, spin included. */
  at(k, out) { const a = (this.lon[k] + this.spin) * RAD, r = GRAHAS[k].r; return out.set(Math.cos(a) * r, 0, -Math.sin(a) * r); }

  draw(now) {
    const S = this.S, dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now; if (!this.still) this.time.value += dt; this.born += dt;
    const E = r => this.still ? 1 : 1 - Math.exp(-dt * r), T = this.time.value, wide = this.W > 860, V = (this.v ||= [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()));
    this.show.value = this.still ? 1 : smooth(this.born / 2.2);
    for (const k of KEYS) { const to = longitude(k, S.ms), d = ((to - this.lon[k] + 540) % 360) - 180; this.lon[k] += Math.abs(d) < 40 ? d * E(9) : d * E(5); }
    // ---- turning: her finger, or a slow drift toward the graha she chose
    if (S.focus) { this.shown = S.focus; }
    this.k += ((S.focus ? 1 : 0) - this.k) * E(S.focus ? 1.9 : 2.3); if (Math.abs((S.focus ? 1 : 0) - this.k) < .0004) this.k = S.focus ? 1 : 0;
    this.aim += (S.push || 0); S.push = (S.push || 0) * (S.held ? 0 : Math.exp(-dt * 3)); this.spin += (this.aim - this.spin) * E(10);
    this.wheel.rotation.y = this.spin * RAD;
    const e = smooth(this.k), f = this.shown ? this.bodies[this.shown] : null;
    // ---- camera: above the whole wheel, or beside one graha with its sign behind it
    const fov = 36 * RAD, tilt = wide ? .98 : 1.3, tall = Math.max(200, this.free[1] - this.free[0] + 6), room = wide ? Math.min(this.W * .55, this.H * 1.06) : Math.min(this.W * .985, tall / .95), far = (OUT * 2) / (2 * Math.tan(fov / 2) * (room / this.H)) * (wide ? 1.02 : 1.0);
    const sway = this.still ? 0 : 1, yaw = this.p.x * .06 * sway + Math.sin(T * .11) * .025 * sway, el = tilt + this.p.y * .04 * sway + Math.sin(T * .17) * .012 * sway, rise = this.still ? 0 : (1 - smooth(this.born / 3.4)) * .38;
    const home = V[0].set(Math.sin(yaw) * Math.cos(el - rise), Math.sin(el - rise), Math.cos(yaw) * Math.cos(el - rise)).multiplyScalar(far * (1 - rise * .5)), target = V[1].set(0, 0, 0);
    let cx = this.W * (wide ? .31 : .5), cy = wide ? this.H * .5 : (this.free[0] + this.free[1]) / 2; this.mid = { x: cx, y: cy };
    if (f) {
      const p = this.at(f.k, this.fp ||= new THREE.Vector3()), goal = V[2].copy(p); if (!this.fs || this.k < .02) this.fs = goal.clone(); this.fs.lerp(goal, E(3.2)); this.fz = this.fz == null || this.k < .02 ? f.g.size : lerp(this.fz, f.g.size, E(3));
      const s = this.fz * (f.k === 'saturn' ? 1.5 : 1), px = wide ? Math.min(this.W * .17, this.H * .25) : Math.min(this.W * .25, this.H * .135), dist = s / Math.tan(fov / 2) * (this.H / 2) / px;
      const out = V[3].copy(this.fs).setY(0).normalize(), side = V[4].set(-out.z, 0, out.x), drift = Math.sin(T * .13) * .1 * sway;
      const near = V[5].copy(this.fs).addScaledVector(out, -dist * .87).addScaledVector(side, dist * (.16 + drift + this.p.x * .08)); near.y += dist * (.42 + this.p.y * .05 * sway);
      home.lerp(near, e); target.lerp(this.fs, e); cx = lerp(cx, this.W * (wide ? .33 : .5), e); cy = lerp(cy, wide ? this.H * .5 : this.H * .2 + 26 + this.top * .42, e);
    }
    this.cam.aspect = this.W / this.H; this.cam.position.copy(home); this.cam.lookAt(target); this.cam.setViewOffset(this.W, this.H, this.W / 2 - cx, this.H / 2 - cy, this.W, this.H); this.cam.updateMatrixWorld();
    // ---- the nine
    const sun = this.at('sun', V[2]).clone(), camR = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 0), camU = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 1), camB = new THREE.Vector3().setFromMatrixColumn(this.cam.matrixWorld, 2), small = wide ? 1.12 : 1.42, places = {};
    for (const k of KEYS) {
      const b = this.bodies[k], a = this.lon[k] * RAD, me = f === b ? e : 0, grow = lerp(small, f && f !== b ? .42 : 1, e), dim = f && f !== b ? 1 - e * .35 : 1, front = f && f !== b && this.cam.position.distanceTo(this.at(k, V[3])) < this.cam.position.distanceTo(this.fs) ? 1 - smooth(e * 1.6) : 1, pop = front * (this.still ? 1 : smooth((this.born - 1 - KEYS.indexOf(k) * .16) / 1.1));
      b.hold.position.set(Math.cos(a) * b.g.r, 0, -Math.sin(a) * b.g.r); b.hold.scale.setScalar(Math.max(.001, grow * pop)); b.mesh.rotation.y = T * ({ jupiter: .11, saturn: .09, sun: .03 }[k] || .05);
      const u = b.mesh.material.uniforms, wp = this.at(k, V[3]), L = u.light.value.copy(sun).sub(wp); L.normalize().addScaledVector(camB, .85).normalize(); u.near.value = me;
      if (me > 0) { const key = new THREE.Vector3(); if (k === 'moon') { const m = moonAngle(S.ms) * RAD; key.addScaledVector(camR, Math.sin(m)).addScaledVector(camB, -Math.cos(m)); } else key.addScaledVector(camR, -.62).addScaledVector(camU, .42).addScaledVector(camB, .66).normalize(); L.lerp(key, me).normalize(); }
      const gu = b.glow.material.uniforms, gs = b.g.size * b.hold.scale.x * ({ sun: 8.5, rahu: 6, ketu: 5 }[k] || 4.6); gu.size.value = gs; gu.core.value = b.g.size * b.hold.scale.x * 2 / gs * .86; gu.amt.value = ({ sun: 1.05, rahu: .9, ketu: .55, moon: .42 }[k] || .5) * dim * pop;
      b.beam.rotation.y = a; b.beam.scale.set(IN, 1, lerp(.05, .022, e)); b.beam.material.uniforms.on.value += ((S.focus === k ? .34 : S.hot === k ? 1 : 0) - b.beam.material.uniforms.on.value) * E(5); b.beam.material.uniforms.from.value = f === b ? lerp(-.1, b.g.r / IN, e) : -1;
      const q = wp.clone().project(this.cam); places[k] = { x: (q.x * .5 + .5) * this.W, y: (.5 - q.y * .5) * this.H, r: b.g.size * b.hold.scale.x / (2 * Math.tan(fov / 2) * this.cam.position.distanceTo(wp)) * 2 * this.H / 2 * (k === 'saturn' ? 1.9 : 1), front: q.z < 1, pop };
    }
    this.earth.scale.setScalar(.34 * (1 - e * .6)); this.earth.rotation.y = T * .12; this.earth.material.uniforms.light.value.copy(sun).setY(1.2).normalize();
    // ---- words on the wheel stay the right way up, and the chosen sign and mansion light up
    const up = (m, r) => { const a = (m.userData.a + this.spin) * RAD; const o = V[3].set(Math.cos(a), 0, -Math.sin(a)); return o.dot(camU) < 0 ? 1 : 0; }, who = S.focus || S.hot;
    this.signs.forEach((m, i) => { const u = m.material.uniforms; u.flip.value = up(m); u.on.value += ((who && signOf(longitude(who, S.ms)) === i ? 1 : 0) - u.on.value) * E(5); });
    this.mans.forEach((m, i) => { const u = m.material.uniforms; u.flip.value = up(m); u.on.value += ((who && mansionOf(longitude(who, S.ms)) === i ? 1 : 0) - u.on.value) * E(5); });
    this.wordsB.value = lerp(wide ? .85 : 0, 1, e);
    this.R.clear(); this.R.render(this.scene, this.cam);
    const c = V[3].set(0, 0, 0).project(this.cam); this.onPlace(places, e, { x: (c.x * .5 + .5) * this.W, y: (.5 - c.y * .5) * this.H }, this.show.value);
  }
  dispose() { this.gone = true; this.run = false; this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.vis); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.textures.forEach(t => t.dispose()); this.bake.dispose(); this.R.dispose(); this.R.forceContextLoss(); }
}
