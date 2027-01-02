// The Moon as she is at one moment, lit by the Sun, inside a ring of the thirty tithis.
import * as THREE from 'three';
import * as G from './shaders.js';
import { farSky } from './scene.js';
import { moonAngle } from './ephemeris.js';

const RAD = Math.PI / 180, RING = 1.56, BEAD = .088, smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class MoonSky {
  /** S is the page's state: { ms }. */
  constructor(canvas, S, still) {
    this.S = S; this.still = still; this.canvas = canvas; this.p = { x: 0, y: 0 }; this.born = 0; this.seen = true; this.angle = moonAngle(S.ms);
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = false;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .05, 200); this.show = { value: still ? 1 : 0 }; this.time = { value: 0 };
    const mat = (v, f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: { show: this.show, time: this.time, ...u }, ...o }), add = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true };
    Object.assign(this, farSky(R, this.cam, this.scene, mat));
    const ball = new THREE.SphereGeometry(1, 96, 72), card = new THREE.PlaneGeometry(1, 1), glow = (c, rays) => { const m = new THREE.Mesh(card, mat(G.GLOW_V, G.GLOW_F, { tint: { value: new THREE.Color(c) }, amt: { value: 1 }, rays: { value: rays }, core: { value: .1 }, size: { value: 1 } }, add)); m.frustumCulled = false; this.scene.add(m); return m; };
    const planet = (kind, tint, near) => { const m = new THREE.Mesh(ball, mat(G.PLANET_V, G.PLANET_F, { kind: { value: kind }, light: { value: new THREE.Vector3(1, 0, 0) }, tint: { value: new THREE.Color(tint) }, near: { value: near } })); this.scene.add(m); return m; };
    this.sun = planet(0, '#ffb347', 1); this.sunGlow = glow('#ffa63c', 1); this.moon = planet(1, '#dfe6ff', 1); this.halo = glow('#a9bcff', 0); this.halo.renderOrder = -1;
    this.ring = new THREE.Group(); this.scene.add(this.ring); this.beads = [];
    for (let i = 0; i < 30; i++) { const e = (i * 12 + 6) * RAD, a = e - Math.PI / 2, b = new THREE.Mesh(card, mat(G.RING_V, G.BEAD_F, { phase: { value: e }, on: { value: 0 }, hot: { value: 0 } }, add)); b.position.set(Math.cos(a) * RING, Math.sin(a) * RING, 0); b.scale.setScalar(BEAD * 2 * 1.9); this.ring.add(b); this.beads.push(b); }
    this.ro = new ResizeObserver(() => { this.size(); this.refresh(); }); this.ro.observe(canvas.parentElement); this.size();
    this.io = new IntersectionObserver(e => { this.seen = e[0].isIntersecting; this.wake(); }); this.io.observe(canvas); this.vis = () => this.wake(); document.addEventListener('visibilitychange', this.vis); this.wake(); this.refresh();
  }
  size() { const el = this.canvas.parentElement, b = el.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), q = s => el.querySelector(s).getBoundingClientRect(); this.W = b.width; this.H = b.height; this.free = [q('header').bottom - b.top, q('.time').top - b.top]; this.R.setPixelRatio(d); this.dpr.value = d; this.R.setSize(b.width, b.height, false); }
  wake() { const go = this.seen && !document.hidden && !this.still && !this.gone; if (go && !this.run) { this.run = true; this.last = performance.now(); requestAnimationFrame(t => this.tick(t)); } else if (!go) this.run = false; }
  tick(t) { if (!this.run) return; this.draw(t); requestAnimationFrame(n => this.tick(n)); }
  refresh() { this.still && this.draw(performance.now()); }
  /** Which tithi is under this point of the page, if any. */
  hit(x, y) { const m = this.mid, r = Math.hypot(x - m.x, y - m.y) / this.unit; if (Math.abs(r - RING) > .24) return null; const a = Math.atan2(-(y - m.y), x - m.x) + Math.PI / 2; return Math.floor((((a / RAD) % 360) + 360) % 360 / 12) + 1; }
  draw(now) {
    const S = this.S, dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now; if (!this.still) this.time.value += dt; this.born += dt;
    const E = r => this.still ? 1 : 1 - Math.exp(-dt * r), T = this.time.value, wide = this.W > 860, sway = this.still ? 0 : 1; this.show.value = this.still ? 1 : smooth(this.born / 2);
    const to = moonAngle(S.ms), d = ((to - this.angle + 540) % 360) - 180; this.angle += d * E(8); const m = this.angle * RAD;
    // ---- camera: straight on, sized so the ring fits between the words
    const room = wide ? Math.min(this.W * .5, this.H * .82) : Math.min(this.W * .94, this.free[1] - this.free[0] - 12), all = RING + BEAD * 1.9, unit = this.unit = room / 2 / all, dist = this.H / 2 / unit / Math.tan(15 * RAD);
    this.mid = { x: this.W * (wide ? .31 : .5), y: wide ? this.H * .53 : (this.free[0] + this.free[1]) / 2 }; const open = this.still ? 0 : (1 - smooth(this.born / 3)) * 1.6;
    this.cam.aspect = this.W / this.H; this.cam.position.set((this.p.x * .22 + Math.sin(T * .12) * .1) * sway, (-this.p.y * .14 + Math.sin(T * .17) * .06) * sway, dist + open * 3); this.cam.lookAt(0, 0, 0); this.cam.setViewOffset(this.W, this.H, this.W / 2 - this.mid.x, this.H / 2 - this.mid.y, this.W, this.H); this.cam.updateMatrixWorld();
    // ---- light comes from where the Sun really is, seen from Earth
    this.moon.material.uniforms.light.value.set(Math.sin(m), .1, -Math.cos(m)).normalize(); this.moon.rotation.set(.1 + Math.sin(T * .09) * .03, -.5 + Math.sin(T * .07) * .05, .12);
    const full = (1 - Math.cos(m)) / 2, h = this.halo.material.uniforms; h.size.value = 4.6; h.core.value = .41; h.amt.value = .1 + .42 * full;
    const back = 3.2, k = (dist + back) / dist, left = this.mid.x / unit, right = (this.W - this.mid.x) / unit, side = Math.sin(m), edge = side < 0 ? left : right, vis = smooth((Math.cos(m) + .42) / .6), near = 1 - Math.min(1, Math.abs(side) / .5);
    this.sun.visible = vis > .01; this.sun.position.set(side * edge * 1.02 * k, (side > 0 && wide ? -1.3 : .95) * Math.min(1, Math.abs(side) * 1.4) * k, -back); this.sun.scale.setScalar((.62 - near * .05) * k * vis + .001); this.sun.rotation.y = T * .03;
    const g = this.sunGlow; g.position.copy(this.sun.position); g.material.uniforms.size.value = 6.4 * k; g.material.uniforms.core.value = .17; g.material.uniforms.amt.value = vis * .95; g.visible = vis > .01;
    // ---- the thirty tithis
    const t = Math.floor(((to % 360) + 360) % 360 / 12); this.beads.forEach((b, i) => { const u = b.material.uniforms; u.on.value += ((i <= t ? 1 : 0) - u.on.value) * E(6); u.hot.value += ((i === t ? 1 : S.hot === i + 1 ? .6 : 0) - u.hot.value) * E(7); b.scale.setScalar(BEAD * 3.8 * (1 + u.hot.value * .42) * (this.still ? 1 : .001 + smooth((this.born - .7 - i * .035) / .8))); });
    this.R.clear(); this.R.render(this.scene, this.cam);
  }
  dispose() { this.gone = true; this.run = false; this.ro.disconnect(); this.io.disconnect(); document.removeEventListener('visibilitychange', this.vis); this.scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.bake.dispose(); this.R.dispose(); this.R.forceContextLoss(); }
}
