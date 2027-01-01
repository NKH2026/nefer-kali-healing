import * as THREE from 'three';
import { Block, Flora, Stage, U, flowerGeometry, leafGeometry, lockup, noiseTexture, smooth } from '../quiz/scene';
import * as G from '../quiz/shaders';
import { Emblem, EmblemKind, makeEmblem } from './emblems';
import { SEA_SKY, seaFlora } from './sea';
import { edgeRoute, plant } from './vine';

export type Tint = [number[], number[]];
const D = 1400;

/*
 * The backdrop shared by every page except the homepage: sky, gold page title and an edge vine.
 * One scene lives across page changes. Once its moving parts scroll out of view it stops drawing
 * and leaves the still sky in place, so long reads and shopping cost nothing.
 */
export default class PageScene implements Stage {
  quad = new THREE.PlaneGeometry(1, 1); leaf = leafGeometry(); flower = flowerGeometry(); shared: U; flora: Flora | null = null;
  private r: THREE.WebGLRenderer; private cam = new THREE.PerspectiveCamera(40, 1, 200, 3000); private scene = new THREE.Scene();
  private mask = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); private sky: THREE.ShaderMaterial; private sea: { flora: Flora; sky: THREE.ShaderMaterial } | null = null; private skyMesh: THREE.Mesh;
  private heads: { el: HTMLElement; text: string; block: Block; width: number; left: boolean }[] = [];
  private emblem: { el: HTMLElement; it: Emblem; born: number } | null = null;
  private vine = new THREE.Group(); private uproot = () => {}; private grow = { value: 0 }; private unit = 1; private vineEnd = 0; private long = false;
  private main: HTMLElement | null = null; private tint: Tint = [[0, 0, 0], [0, 0, 0]]; private tintAge = 0; private born = 0;
  private W = 1; private H = 1; private dpr: number; private raf = 0; private last = 0; private slow = 0; private start = performance.now() / 1000;
  private paused = false; private rested = false; private timer = 0; private aimAt = new THREE.Vector2(); private tilt = new THREE.Vector2();
  private grown = new ResizeObserver(() => { clearTimeout(this.timer); this.timer = window.setTimeout(this.route, 260); });
  private onMove = (e: PointerEvent) => { this.aimAt.set(e.clientX / this.W - 0.5, e.clientY / this.H - 0.5); };
  private onQuiz = (e: Event) => { this.paused = (e as CustomEvent).detail; };

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.autoClear = false; this.r.setClearColor(0, 0); this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const V3 = () => ({ value: new THREE.Vector3() });
    this.shared = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2() }, uNoise: { value: noiseTexture() }, uShadow: { value: this.mask.texture }, uMask: { value: 0 }, uRing: { value: new THREE.Vector3(0, 0, 1) }, uRingT: { value: 0 }, uFlood: { value: 0 }, uSun: { value: new THREE.Vector2() }, uTintA: V3(), uTintB: V3() };
    this.sky = new THREE.ShaderMaterial({ vertexShader: G.SKY_VERT, fragmentShader: G.SKY_FRAG, uniforms: this.shared, depthTest: false, depthWrite: false });
    this.skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sky); this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = -10;
    this.scene.add(this.skyMesh, this.vine);
    window.addEventListener('resize', this.resize); window.addEventListener('pointermove', this.onMove, { passive: true }); window.addEventListener('path-quiz-state', this.onQuiz);
    this.resize(); this.tick();
  }
  kick() { return 0; }
  private now() { return performance.now() / 1000 - this.start; }

  /** Move to a page: clear the last one and let this one's title and vine arrive. */
  enter(main: HTMLElement, tint: Tint, long: boolean, ocean = false) {
    if (ocean) this.sea ??= { flora: seaFlora(), sky: new THREE.ShaderMaterial({ vertexShader: G.SKY_VERT, fragmentShader: SEA_SKY, uniforms: this.shared, depthTest: false, depthWrite: false }) };
    this.flora = ocean ? this.sea!.flora : null; this.skyMesh.material = ocean ? this.sea!.sky : this.sky;
    this.grown.disconnect(); this.main = main; this.tint = tint; this.long = long; this.tintAge = this.born = this.now(); this.rested = false;
    this.clear(); this.uproot(); this.uproot = () => {}; this.vineEnd = 0; this.grow.value = 0; this.sync(); this.grown.observe(main); this.route();
  }
  sleep() { this.grown.disconnect(); this.clear(); this.uproot(); this.uproot = () => {}; this.main = null; }
  private clear() { this.emblem?.it.dispose(); this.emblem = null; this.heads.forEach(h => { h.block.dispose(); h.el.style.height = ''; }); this.heads = []; }

  /** Pages load their content at different moments, so this runs whenever the page changes. */
  sync() {
    if (!this.main) return;
    const spot = this.main.querySelector('[data-emblem]') as HTMLElement | null;
    if (spot !== (this.emblem?.el ?? null)) {
      this.emblem?.it.dispose(); this.emblem = null; this.rested = false;
      if (spot) { this.emblem = { el: spot, it: makeEmblem(spot.dataset.emblem as EmblemKind, this), born: this.now() + 0.1 }; this.scene.add(this.emblem.it.group); }
    }
    const els = Array.from(this.main.querySelectorAll('[data-living]')) as HTMLElement[];
    const same = els.length === this.heads.length && els.every((e, i) => e === this.heads[i].el && e.textContent!.trim() === this.heads[i].text && Math.abs(e.clientWidth - this.heads[i].width) < 2);
    if (same) return;
    this.heads.forEach(h => { h.block.dispose(); h.el.style.height = ''; });
    this.heads = els.filter(e => e.clientWidth > 40).map(el => {
      const width = el.clientWidth, left = window.innerWidth >= 760 && !/center/.test(getComputedStyle(el).textAlign), text = el.textContent!.trim().replace(/\s+/g, ' ');
      const b = new Block(this, text, Math.min(width, 820) - 16, Math.min(this.H * 0.32, 300), false, 104); b.born = this.now() + 0.15; this.scene.add(b.group); el.style.height = `${b.height}px`;
      return { el, text, block: b, width, left };
    });
    this.rested = false;
  }

  private route = () => {
    if (!this.main) return;
    this.uproot(); const V = THREE.Vector3, y0 = window.scrollY, total = this.main.getBoundingClientRect().bottom + y0, W = this.W;
    const end = this.long ? Math.min(total - 90, 12000) : Math.min(this.H * 1.25, total - 90), first = 190;
    const cuts = this.long ? (Array.from(this.main.querySelectorAll('section')) as HTMLElement[]).map(s => s.getBoundingClientRect().top + y0).filter(y => y > 700 && y < end - 500) : [];
    const marks = [first - 90, ...cuts, end + 80], bands: [number, number][] = [];
    for (let i = 0; i < marks.length - 1; i++) if (marks[i + 1] - marks[i] > 260) bands.push([marks[i] + 90, marks[i + 1] - 80]);
    const pts = edgeRoute(W, [new V(W * 0.12, 24, 0), new V(W * 0.3, -66, 24)], bands);
    this.unit = this.H * 3; this.vineEnd = end; this.uproot = plant(this, this.vine, pts, Math.min(86, W * 0.19), this.unit, this.grow); this.rested = false;
  };

  private resize = () => {
    const w = this.W; this.W = document.documentElement.clientWidth; this.H = this.canvas.clientHeight || window.innerHeight; // the canvas is taller than the window while a phone's address bar shows
    this.r.setPixelRatio(this.dpr); this.r.setSize(this.W, this.H, false);
    this.cam.aspect = this.W / this.H; this.cam.fov = 2 * Math.atan(this.H / 2 / D) * 180 / Math.PI; this.cam.position.z = D; this.cam.updateProjectionMatrix();
    this.shared.uRes.value.set(this.W * this.dpr, this.H * this.dpr); this.shared.uRing.value.z = this.dpr; this.shared.uSun.value.set(this.W * 0.06, this.H - 38);
    this.mask.setSize(Math.ceil(this.W * this.dpr / 2), Math.ceil(this.H * this.dpr / 2)); this.rested = false;
    if (w !== this.W) this.sync();
  };

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick);
    const now = this.now(), raw = now - this.last, dt = Math.min(raw, 0.05); this.last = now;
    if (!this.main || this.paused || this.main.getBoundingClientRect().bottom < 0) return;
    const y = window.scrollY, { W, H } = this, ease = (r: number) => (this.still ? 1 : 1 - Math.exp(-dt * r));
    let moving = y < this.vineEnd + 80 || now - this.tintAge < 4;
    const spots = this.heads.map(h => { const b = h.el.getBoundingClientRect(), seen = b.bottom > -140 && b.top < H + 140; moving ||= seen; return { h, b, seen }; });
    const spot = this.emblem?.el.getBoundingClientRect(), near = !!spot && spot.bottom > -60 && spot.top < H + 60; moving ||= near;
    if (!moving && this.rested) return; // nothing in view moves: keep the last picture
    if (raw > 0.026 && raw < 0.4) this.slow++; else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 45 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.35); this.slow = 0; this.resize(); }
    this.shared.uTime.value = this.still ? 4 : now; this.tilt.lerp(this.aimAt, ease(3));
    const live = this.still ? 0 : 1, rx = live * (this.tilt.y * 0.2 + Math.sin(now * 0.6) * 0.04), ry = live * (this.tilt.x * 0.26 + Math.sin(now * 0.45) * 0.08);
    for (const { h, b, seen } of spots) {
      h.block.group.visible = seen; if (!seen) continue;
      h.block.group.position.set(h.left ? b.left + h.block.width / 2 + 6 - W / 2 : b.left + b.width / 2 - W / 2, H / 2 - b.top - b.height / 2, 0);
      h.block.group.rotation.set(rx, ry, 0); h.block.update(now, this.still);
    }
    if (this.emblem && spot) {
      const { it, born } = this.emblem, z = -150, k = 1 + 150 / D, r = spot.width / 2; it.group.visible = near;
      it.group.position.set((spot.left + r - W / 2) * k, (H / 2 - spot.top - spot.height / 2) * k, z); it.group.scale.setScalar(r * k); it.group.rotation.set(rx * 1.2, ry * 1.5, 0);
      if (near) it.update(this.still ? 99 : now - born, this.still ? 4 : now, 1 / (r * this.dpr));
    }
    this.vine.position.y = H / 2 + y; this.vine.visible = y < this.vineEnd + 80;
    const want = (y + H * 0.84 * smooth((now - this.born - 0.3) / 2.4)) / this.unit; this.grow.value += (want - this.grow.value) * ease(3.2);
    this.shared.uTintA.value.lerp(new THREE.Vector3(...this.tint[0]), ease(1.8)); this.shared.uTintB.value.lerp(new THREE.Vector3(...this.tint[1]), ease(1.8));
    this.shared.uMask.value = 1; this.cam.layers.set(1); this.r.setRenderTarget(this.mask); this.r.clear(); this.r.render(this.scene, this.cam);
    this.shared.uMask.value = 0; this.cam.layers.set(0); this.r.setRenderTarget(null); this.r.clear(); this.r.render(this.scene, this.cam);
    this.rested = !moving;
  };

  dispose() {
    cancelAnimationFrame(this.raf); clearTimeout(this.timer); this.sleep();
    window.removeEventListener('resize', this.resize); window.removeEventListener('pointermove', this.onMove); window.removeEventListener('path-quiz-state', this.onQuiz);
    [...(this.sea ? [this.sea.sky, this.sea.flora.leaf, this.sea.flora.flower] : []), this.sky, this.skyMesh.geometry, this.quad, this.leaf, this.flower, this.mask, this.shared.uNoise.value].forEach(j => j.dispose()); this.r.dispose();
  }
}
