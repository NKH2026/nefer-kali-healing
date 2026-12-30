import * as THREE from 'three';
import { Block, Inst, Stage, U, aim, flowerGeometry, instanced, leafGeometry, lockup, noiseTexture, seeded, smooth, stem } from '../quiz/scene';
import * as G from '../quiz/shaders';

/*
 * The living layer behind the homepage. It is one fixed canvas: a sun that sets into the
 * navigation bar, one vine that grows down the whole page with the scroll, and section titles
 * in gold. All text and links stay in the page itself; this only paints behind them.
 */
export type Head = { el: HTMLElement; text: string; ivory?: boolean; cap?: number };
export type Slots = { root: HTMLElement; hero: HTMLElement; sun: HTMLElement; moon: HTMLElement; heads: Head[]; sections: { el: HTMLElement; tint: [number[], number[]] }[] };
const D = 1400;

export default class HomeScene implements Stage {
  quad = new THREE.PlaneGeometry(1, 1); leaf = leafGeometry(); flower = flowerGeometry(); shared: U;
  private r: THREE.WebGLRenderer; private cam = new THREE.PerspectiveCamera(40, 1, 200, 3000); private scene = new THREE.Scene();
  private mask = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  private heads: { h: Head; block: Block | null; width: number; room: number }[] = [];
  private sunG = new THREE.Group(); private wreath: Block; private sunU: U; private moon: THREE.Mesh;
  private vine = new THREE.Group(); private vineJunk: { dispose(): void }[] = []; private grow = { value: 0 }; private unit = 1;
  private junk: { dispose(): void }[] = []; private W = 1; private H = 1; private dpr: number;
  private raf = 0; private last = 0; private slow = 0; private start = performance.now() / 1000; private paused = false; private docked: boolean | null = null;
  private aimAt = new THREE.Vector2(); private tilt = new THREE.Vector2(); private watch: ResizeObserver; private rebuild = 0; private budget = 0;
  private onMove = (e: PointerEvent) => { this.aimAt.set(e.clientX / this.W - 0.5, e.clientY / this.H - 0.5); };
  private onQuiz = (e: Event) => { this.paused = (e as CustomEvent).detail; };

  constructor(canvas: HTMLCanvasElement, private s: Slots, phase: number, private still: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.autoClear = false; this.r.setClearColor(0, 0); this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const V3 = () => ({ value: new THREE.Vector3() });
    this.shared = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2() }, uNoise: { value: noiseTexture() }, uShadow: { value: this.mask.texture }, uMask: { value: 0 }, uRing: { value: new THREE.Vector3(0, 0, 1) }, uRingT: { value: 0 }, uFlood: { value: 0 }, uSun: { value: new THREE.Vector2() }, uTintA: V3(), uTintB: V3() };
    const sky = new THREE.ShaderMaterial({ vertexShader: G.SKY_VERT, fragmentShader: G.SKY_FRAG, uniforms: this.shared, depthTest: false, depthWrite: false });
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sky); bg.frustumCulled = false; bg.renderOrder = -10;
    const disc = (f: string, u: U, order: number) => {
      const m = new THREE.ShaderMaterial({ vertexShader: G.LETTER_VERT, fragmentShader: f, transparent: true, uniforms: { ...this.shared, uCell: { value: 1 }, uAlpha: { value: 1 }, uAt: { value: new THREE.Vector2() }, uSeed: { value: 0 }, ...u } });
      const q = new THREE.Mesh(this.quad, m); q.frustumCulled = false; q.renderOrder = order; this.junk.push(m); return q;
    };
    this.sunU = { uBirth: { value: 0 } };
    this.wreath = Block.wreath(this, 0.27); this.wreath.born = 0;
    this.sunG.add(disc(G.SUN_FRAG, this.sunU, 5), this.wreath.group);
    this.moon = disc(G.MOON_FRAG, { uPhase: { value: phase } }, 6);
    this.scene.add(bg, this.sunG, this.moon, this.vine); this.junk.push(sky, bg.geometry);
    this.heads = s.heads.map(h => ({ h, block: null, width: 0, room: 0 }));
    window.addEventListener('resize', this.resize); window.addEventListener('pointermove', this.onMove, { passive: true }); window.addEventListener('path-quiz-state', this.onQuiz);
    // Products and articles arrive after load and change the page height, so the vine re-plans its route.
    this.watch = new ResizeObserver(() => { clearTimeout(this.rebuild); this.rebuild = window.setTimeout(this.plantVine, 250); });
    this.resize(); this.watch.observe(s.root); this.plantVine(); this.tick();
  }

  kick() { return 0; }

  private resize = () => {
    const w = this.W; this.W = document.documentElement.clientWidth; const h = window.innerHeight;
    // Phone browsers change height as their toolbar hides; keep the titles from re-laying out for that.
    this.H = h; this.r.setPixelRatio(this.dpr); this.r.setSize(this.W, h, false);
    this.cam.aspect = this.W / h; this.cam.fov = 2 * Math.atan(h / 2 / D) * 180 / Math.PI; this.cam.position.z = D; this.cam.updateProjectionMatrix();
    this.shared.uRes.value.set(this.W * this.dpr, h * this.dpr); this.shared.uRing.value.z = this.dpr;
    this.mask.setSize(Math.ceil(this.W * this.dpr / 2), Math.ceil(h * this.dpr / 2));
    if (w === this.W) return;
    for (const x of this.heads) {
      x.block?.dispose(); x.block = null; x.width = Math.min(x.h.el.clientWidth, 900) - (x.h.ivory ? 4 : 24); x.room = x.h.ivory ? Math.min(h * 0.25, 330) : Math.min(h * 0.36, 380);
      x.h.el.style.height = `${lockup(x.h.text, x.width, x.room, x.h.cap ?? 120).height}px`;
    }
  };

  /** Lay one vine from the opening to the last section, hugging the edges and crossing between sections. */
  private plantVine = () => {
    this.vineJunk.forEach(j => j.dispose()); this.vineJunk = []; this.vine.clear();
    const y0 = window.scrollY, V = THREE.Vector3, rnd = seeded(2027), em = Math.min(90, this.W * 0.2);
    const edge = this.W < 760 ? this.W / 2 - 9 : Math.min(this.W / 2 - 46, 640), pts: THREE.Vector3[] = [];
    const boxes = this.s.sections.slice(1).map(x => x.el.getBoundingClientRect()), hero = this.s.hero.getBoundingClientRect();
    pts.push(new V(-this.W * 0.62, -(hero.bottom + y0 - 150), 0), new V(-this.W * 0.2, -(hero.bottom + y0 - 46), 26));
    boxes.forEach((b, i) => {
      const side = i % 2 ? -1 : 1, top = b.top + y0 + 104, end = b.bottom + y0 - 88, n = Math.max(2, Math.round((end - top) / 130));
      for (let k = 0; k <= n; k++) { const w = Math.sin(k * 2.1 + i) * 7; pts.push(new V(side * (edge - 4 + w), -(top + (end - top) * k / n), Math.cos(k * 1.7 + i) * 16)); }
    });
    const lastP = pts[pts.length - 1]; pts.push(new V(0, lastP.y - 120, 10));
    this.unit = this.H * 3;
    const at = (y: number) => -y / this.unit, len = -lastP.y;
    const main = stem(pts, Math.ceil(len / 9), () => em * 0.024, 0, 1, 5), n = main.g.attributes.aT.count;
    for (let i = 0; i < n; i++) (main.g.attributes.aT as THREE.BufferAttribute).setX(i, at(main.g.attributes.aCenter.getY(i)));
    const leaves: Inst[] = [], flowers: Inst[] = [], L = main.curve.getLength(), K = Math.floor(L / 21);
    main.curve.arcLengthDivisions = K * 2; main.curve.updateArcLengths();
    for (let k = 1; k < K; k++) {
      const p = main.curve.getPointAt(k / K), tan = main.curve.getTangentAt(k / K), side = k % 2 ? 1 : -1;
      const dir = tan.clone().multiplyScalar(0.7).add(new V(-tan.y, tan.x, 0).multiplyScalar(side * 0.85));
      leaves.push({ p, q: aim(dir, new V((rnd() - 0.5) * 0.9, 0.3 + (rnd() - 0.5) * 0.6, 1)), size: em * (0.2 + 0.15 * rnd()), t: at(p.y) });
      if (k % 23 === 11) flowers.push({ p: p.clone().add(new V(p.x > 0 ? -7 : 7, 0, 9)), q: aim(new V(1, rnd() - 0.5, 0), new V(p.x > 0 ? -0.35 : 0.35, 0.25, 1)), size: em * (0.13 + 0.05 * rnd()), t: at(p.y) + 0.02 });
    }
    const uniforms = { ...this.shared, uGrow: this.grow, uFade: { value: 1 }, uEm: { value: em * 0.7 } };
    for (const [g, v, f] of [[main.g, G.STEM_VERT, G.STEM_FRAG], [instanced(this.leaf, leaves, rnd), G.LEAF_VERT, G.LEAF_FRAG], [instanced(this.flower, flowers, rnd), G.FLOWER_VERT, G.FLOWER_FRAG]] as const) {
      const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m);
      mesh.frustumCulled = false; mesh.layers.enable(1); mesh.renderOrder = 1; this.vine.add(mesh); this.vineJunk.push(g, m);
    }
  };

  private now() { return performance.now() / 1000 - this.start; }

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick);
    const now = this.now(), raw = now - this.last, dt = Math.min(raw, 0.05); this.last = now;
    if (this.paused || this.s.root.getBoundingClientRect().bottom < 0) return; // resting under the quiz or below the page
    if (raw > 0.026 && raw < 0.4) this.slow++; else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 45 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.35); this.slow = 0; this.resize(); }
    const ease = (r: number) => (this.still ? 1 : 1 - Math.exp(-dt * r)), y = window.scrollY, { W, H } = this;
    this.shared.uTime.value = this.still ? 4 : now;
    this.tilt.lerp(this.aimAt, ease(3));
    const live = this.still ? 0 : 1, rx = live * (this.tilt.y * 0.2 + Math.sin(now * 0.6) * 0.04), ry = live * (this.tilt.x * 0.26 + Math.sin(now * 0.45) * 0.08);

    // The sun rises in the opening, then shrinks and settles into the bar beside the name.
    const h = this.s.hero.getBoundingClientRect(), a = this.s.sun.getBoundingClientRect(), dock = document.getElementById('nav-sun-dock'), d = dock?.getBoundingClientRect();
    const p = smooth((-h.top / h.height - 0.06) / 0.66), inBar = p >= 1;
    if (dock && d && this.docked !== inBar) { this.docked = inBar; dock.style.transition = 'opacity .4s'; dock.style.opacity = inBar ? '1' : '0'; }
    this.sunG.visible = !inBar;
    const from = [a.left + a.width / 2, a.top + a.height / 2 + -h.top * 0.55, a.width * 1.06], to = d ? [d.left + d.width / 2, d.top + d.height / 2, d.width * 2.5] : from, mix = (i: number) => from[i] + (to[i] - from[i]) * p;
    this.sunG.position.set(mix(0) - W / 2, H / 2 - mix(1), -80); this.sunG.scale.setScalar(Math.max(1, mix(2) * (1 + 80 / D))); this.sunG.rotation.set(rx, ry, 0);
    this.wreath.group.rotation.set(0.1, this.still ? 0 : now * 0.14, 0.32); this.wreath.update(now, this.still); this.sunU.uBirth.value = this.still ? 1 : smooth(now / 2.6);
    this.shared.uSun.value.set(mix(0), H - mix(1));

    const m = this.s.moon.getBoundingClientRect(); this.moon.visible = m.bottom > -80 && m.top < H + 80;
    this.moon.position.set(m.left + m.width / 2 - W / 2, H / 2 - m.top - m.height / 2, -40); this.moon.scale.setScalar(m.width * 1.05); this.moon.rotation.set(rx * 0.5, ry * 0.5, 0);

    this.budget = 1; // build at most one title per frame so scrolling stays smooth
    for (const x of this.heads) {
      const b = x.h.el.getBoundingClientRect(), near = b.bottom > -H && b.top < H * 2;
      if (!x.block && near && this.budget-- > 0) { x.block = new Block(this, x.h.text, x.width, x.room, !!x.h.ivory, x.h.cap ?? 120); x.block.born = 1e9; this.scene.add(x.block.group); }
      if (!x.block) continue;
      const seen = b.bottom > -140 && b.top < H + 140; x.block.group.visible = seen; if (!seen) continue;
      if (x.block.born > 1e8 && b.top < H * 0.88) x.block.born = now + (x.h.ivory ? 0.5 : 0);
      x.block.group.position.set(b.left + b.width / 2 - W / 2, H / 2 - b.top - b.height / 2, 0); x.block.group.rotation.set(rx, ry, 0); x.block.update(now, this.still);
    }

    this.vine.position.y = H / 2 + y;
    const want = (y + H * (0.62 + 0.2 * smooth(y / H))) / this.unit; this.grow.value += (want - this.grow.value) * ease(3.2);

    let tint = this.s.sections[0].tint; for (const s of this.s.sections) if (s.el.getBoundingClientRect().top < H * 0.55) tint = s.tint;
    this.shared.uTintA.value.lerp(new THREE.Vector3(...tint[0]), ease(1.8)); this.shared.uTintB.value.lerp(new THREE.Vector3(...tint[1]), ease(1.8));

    this.shared.uMask.value = 1; this.cam.layers.set(1); this.r.setRenderTarget(this.mask); this.r.clear(); this.r.render(this.scene, this.cam);
    this.shared.uMask.value = 0; this.cam.layers.set(0); this.r.setRenderTarget(null); this.r.clear(); this.r.render(this.scene, this.cam);
  };

  dispose() {
    cancelAnimationFrame(this.raf); clearTimeout(this.rebuild); this.watch.disconnect();
    window.removeEventListener('resize', this.resize); window.removeEventListener('pointermove', this.onMove); window.removeEventListener('path-quiz-state', this.onQuiz);
    this.heads.forEach(x => { x.block?.dispose(); x.h.el.style.height = ''; }); this.wreath.dispose();
    [...this.vineJunk, ...this.junk, this.quad, this.leaf, this.flower, this.mask, this.shared.uNoise.value].forEach(j => j.dispose());
    const dock = document.getElementById('nav-sun-dock'); if (dock) dock.style.opacity = '1';
    this.r.dispose();
  }
}
