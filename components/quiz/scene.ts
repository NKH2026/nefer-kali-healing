import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL, glyph, measure } from './glyphs';
import * as G from './shaders';

/* The living part of the quiz: glass letters, vines, sun and sky. One world unit is one CSS pixel. */
const D = 1400;
const LINE = 0.9;
// Two-stop backgrounds taken from the homepage sections: night, then olive, oxblood, forest and indigo.
const TINTS: [number[], number[]][] = [[[0, 0, 0], [0.012, 0.01, 0.004]], [[0.2, 0.15, 0.03], [0.02, 0.13, 0.09]], [[0.2, 0.1, 0.02], [0.2, 0.03, 0.04]], [[0.02, 0.15, 0.1], [0.03, 0.07, 0.18]], [[0.03, 0.12, 0.05], [0.08, 0.07, 0.06]], [[0.06, 0.05, 0.2], [0.12, 0.03, 0.17]], [[0.17, 0.13, 0.03], [0.05, 0.09, 0.04]]];
export type U = Record<string, THREE.IUniform>;
/** What grows around the letters. A page can bring its own; garden vines are the usual. */
export type Flora = { leaf: THREE.BufferGeometry; flower: THREE.BufferGeometry; face?: string; stemVert: string; stemFrag: string; leafVert: string; leafFrag: string; flowerVert: string; flowerFrag: string };
export const garden = (s: Stage): Flora => s.flora ?? { leaf: s.leaf, flower: s.flower, stemVert: G.STEM_VERT, stemFrag: G.STEM_FRAG, leafVert: G.LEAF_VERT, leafFrag: G.LEAF_FRAG, flowerVert: G.FLOWER_VERT, flowerFrag: G.FLOWER_FRAG };
/** What a block of living letters needs from the scene that hosts it. */
export interface Stage { quad: THREE.BufferGeometry; leaf: THREE.BufferGeometry; flower: THREE.BufferGeometry; shared: U; flora?: Flora | null; kick(m: THREE.Object3D, now: number): number }
type Rect = { left: number; top: number; width: number; height: number };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const out3 = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
export const smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
const settle = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-5 * x) * Math.cos(4 * x));
export const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** Choose the line breaks and sizes that make the words as big as the space allows. */
export function lockup(text: string, w: number, h: number, cap = 150) {
  const words = text.split(' ');
  let best: { score: number; lines: { text: string; size: number; width: number }[]; height: number } | null = null;
  for (let mask = 0; mask < 1 << (words.length - 1); mask++) {
    const rows = [words[0]];
    words.slice(1).forEach((x, i) => { if (mask >> i & 1) rows.push(x); else rows[rows.length - 1] += ' ' + x; });
    if (rows.length > 4) continue;
    const ws = rows.map(r => measure(r).width);
    const base = Math.min(...ws.map(x => w / x), cap);
    let sizes = ws.map(x => Math.min(w / x, base * 1.4, cap));
    const tall = sizes.reduce((a, s) => a + s * LINE, 0) + base * 0.14;
    const k = Math.min(1, h / tall);
    sizes = sizes.map(s => s * k);
    const score = sizes.reduce((a, s, i) => a + ws[i] * s * s, 0) * Math.pow(Math.min(...sizes), 0.8);
    if (!best || score > best.score) best = { score, height: tall * k, lines: rows.map((t, i) => ({ text: t, size: sizes[i], width: ws[i] * sizes[i] })) };
  }
  return best!;
}

export function sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = (j / nv) * 2 - 1; pos.push(...f(u, v)); uv.push(u, v); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function leafGeometry() {
  return sheet(9, 4, (u, v) => { const w = 0.33 * Math.sin(Math.PI * Math.pow(u, 0.68)) + 0.012 * (1 - u); return [u, v * w, 0.42 * Math.abs(v) * w - 0.3 * u * u + 0.12 * u]; });
}
export function flowerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, a: number, kind: number) => {
    const n = g.attributes.position.count, p = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { p[i * 2] = a; p[i * 2 + 1] = kind; }
    g.setAttribute('aPetal', new THREE.BufferAttribute(p, 2)); parts.push(g);
  };
  for (let i = 0; i < 6; i++) add(sheet(7, 4, (u, v) => { const w = 0.08 + 0.36 * Math.sin(Math.PI * Math.pow(u, 1.25) * 0.9); return [u - 0.1 * v * v * u, v * w, 0.3 * v * v * w - 0.32 * u * u + 0.1 * u]; }), i * Math.PI / 3, 0);
  for (let i = 0; i < 5; i++) add(sheet(6, 4, (u, v) => { const w = 0.05 + 0.23 * Math.sin(Math.PI * Math.pow(u, 1.2) * 0.92); return [u * 0.62, v * w, 0.35 * v * v * w - 0.1 * u * u + 0.05]; }), i * Math.PI * 0.4 + 0.3, 1);
  const c = new THREE.SphereGeometry(0.17, 12, 8); c.scale(1, 1, 0.8); c.translate(0, 0, 0.14); add(c, 0, 2);
  return mergeGeometries(parts)!;
}

export type Inst = { p: THREE.Vector3; q: THREE.Quaternion; size: number; t: number };
export function instanced(base: THREE.BufferGeometry, items: Inst[], rnd: () => number) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; Object.entries(base.attributes).forEach(([k, a]) => g.setAttribute(k, a as THREE.BufferAttribute));
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(i => i.p.toArray())), 3));
  g.setAttribute('iQuat', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(i => i.q.toArray())), 4));
  g.setAttribute('iInfo', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap(i => [i.size, i.t, rnd(), rnd()])), 4));
  g.instanceCount = items.length;
  return g;
}
/** Orientation whose x axis runs along `dir` and whose face looks toward `face`. */
export function aim(dir: THREE.Vector3, face: THREE.Vector3) {
  const x = dir.clone().normalize(), z = face.clone().addScaledVector(x, -face.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
}

export function stem(points: THREE.Vector3[], seg: number, r: (t: number) => number, t0: number, t1: number, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, seg, 1, sides), n = g.attributes.position.count;
  const c = new Float32Array(n * 3), t = new Float32Array(n), rr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) c[i * 3 + k] = g.attributes.position.array[i * 3 + k] - g.attributes.normal.array[i * 3 + k];
    const u = g.attributes.uv.getX(i); t[i] = t0 + (t1 - t0) * u; rr[i] = r(u);
  }
  g.setAttribute('aCenter', new THREE.BufferAttribute(c, 3)); g.setAttribute('aT', new THREE.BufferAttribute(t, 1)); g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
  return { g, curve };
}

type Letter = { mesh: THREE.Group; x: number; y: number; em: number; rot: number; delay: number; u: U; seed: number };

export class Block {
  group = new THREE.Group();
  letters: Letter[] = [];
  grow = { value: 0 }; fade = { value: 1 }; alpha = { value: 1 };
  born = 0; leaving = -1; width = 0; height = 0;
  private junk: { dispose(): void }[] = [];

  constructor(private s: Stage, text: string, w: number, h: number, gold: boolean, cap?: number) {
    const l = lockup(text, w, h, cap);
    this.width = Math.max(...l.lines.map(x => x.width)); this.height = l.height;
    let y = l.height / 2, n = 0;
    l.lines.forEach((line, li) => {
      const em = line.size, base = y - em * 0.7; y -= em * LINE;
      const m = measure(line.text), mid = base + em * 0.24;
      m.chars.forEach(({ c, x }) => {
        if (c === ' ') { n += 0.6; return; }
        const k = x / m.width - 0.5, px = (x - m.width / 2) * em;
        const wave = Math.sin(k * Math.PI * 2 + li * 1.9);
        const u: U = { uMap: { value: glyph(c) }, uCell: { value: CELL }, uAt: { value: new THREE.Vector2(x - m.width / 2 + li * 3.1, 0) }, uFill: { value: 0 }, uAlpha: this.alpha, uSeed: { value: li }, uGoldOnly: { value: gold ? 1 : 0 } };
        const mesh = new THREE.Group();
        const mk = (frag: string, order: number) => {
          const mat = new THREE.ShaderMaterial({ vertexShader: G.LETTER_VERT, fragmentShader: frag, transparent: true, uniforms: { ...s.shared, ...u } });
          const q = new THREE.Mesh(s.quad, mat); q.scale.setScalar(em * CELL); q.renderOrder = order; q.frustumCulled = false; mesh.add(q); this.junk.push(mat);
        };
        mk(G.BLOCK_FRAG, 10); mk(s.flora?.face ?? G.FACE_FRAG, 20);
        this.group.add(mesh);
        this.letters.push({ mesh, x: px, y: mid + wave * em * 0.02, em, rot: Math.cos(k * Math.PI * 2 + li * 1.9) * 0.02, delay: n * 0.05, u, seed: n });
        n++;
      });
      this.vine(line.width, mid, em, li, l.lines.length);
    });
  }

  private vine(w: number, yc: number, em: number, li: number, count: number) {
    const rnd = seeded(97 + li * 131 + Math.round(w)), V = THREE.Vector3;
    const flip = li % 2 ? -1 : 1, turns = Math.max(1.5, Math.round(w / em / 2.1 * 2) / 2), x0 = w / 2 + em * 0.16;
    const pts: THREE.Vector3[] = [], N = Math.ceil(turns * 14);
    for (let i = 0; i <= N; i++) {
      const t = i / N, th = t * turns * Math.PI * 2 + (li % 2 ? 0.4 : 2.7);
      // lean each loop so it crosses the letters quickly and lingers above and below them
      pts.push(new V(flip * (-x0 + 2 * x0 * t - Math.sin(2 * th) * em * 0.1), yc + Math.sin(th) * em * (0.44 + 0.04 * Math.sin(i * 1.7)) - em * 0.02, Math.cos(th) * em * 0.36 + em * 0.05));
    }
    const at = li / count * 0.35, span = 1 - at, stems: THREE.BufferGeometry[] = [];
    const main = stem(pts, N * 5, u => em * 0.019 * (1 - 0.45 * u), at, at + span * 0.85); stems.push(main.g);
    const leaves: Inst[] = [], flowers: Inst[] = [];
    const L = main.curve.getLength(), step = em * 0.13, K = Math.floor(L / step);
    let last = -9;
    for (let k = 1; k < K; k++) {
      const t = k / K, p = main.curve.getPointAt(t), tan = main.curve.getTangentAt(t);
      const ry = (p.y - yc) / em, front = p.z > em * 0.08, side = k % 2 ? 1 : -1;
      if (front && Math.abs(ry) < 0.33) continue; // keep the letter faces clear
      const outv = new V(0.15 * (rnd() - 0.5), Math.sign(ry) * (0.5 + Math.abs(ry)), 0.35 * (p.z / em));
      const perp = new V(-tan.y, tan.x, 0).multiplyScalar(side * 0.75);
      const dir = tan.clone().multiplyScalar(0.55).add(perp).add(outv.multiplyScalar(0.7));
      if (front && Math.sign(dir.y) !== Math.sign(ry)) dir.y *= -0.6;
      leaves.push({ p, q: aim(dir, new V((rnd() - 0.5) * 0.9, 0.35 + (rnd() - 0.5) * 0.7, 1)), size: em * (0.15 + 0.09 * rnd()), t: at + span * 0.85 * t });
      if ((ry > 0.4 || (ry < -0.4 && li === count - 1)) && k - last > 14 && rnd() > 0.5) {
        last = k;
        flowers.push({ p: p.clone().add(new V(0, Math.sign(ry) * em * 0.05, em * 0.1)), q: aim(new V(1, rnd() - 0.5, 0), new V((rnd() - 0.5) * 0.7, Math.sign(ry) * 0.35, 1)), size: em * (0.1 + 0.04 * rnd()), t: at + span * (0.2 + 0.6 * t) });
      } else if (Math.abs(ry) > 0.38 && k % 6 === 0) {
        const s = Math.sign(ry), h = rnd() > 0.5 ? 1 : -1, c: THREE.Vector3[] = [];
        for (let i = 0; i <= 22; i++) { const a = i / 22, r = em * 0.12 * (1 - a * 0.8), an = -Math.PI / 2 + a * 9; c.push(new V(p.x + h * (Math.cos(an) * r + em * 0.09 * a * 1.4), p.y + s * (em * 0.12 + Math.sin(an) * r + em * 0.05 * a), p.z + em * 0.06 * a)); }
        const tt = at + span * 0.85 * t; stems.push(stem(c, 34, u => em * 0.009 * (1 - 0.6 * u), tt, tt + 0.14, 5).g);
      }
    }
    this.plant(stems, leaves, flowers, em, rnd);
  }

  private plant(stems: THREE.BufferGeometry[], leaves: Inst[], flowers: Inst[], em: number, rnd: () => number) {
    const { s } = this, uniforms = { ...s.shared, uGrow: this.grow, uFade: this.fade, uEm: { value: em } };
    const put = (g: THREE.BufferGeometry, v: string, f: string) => {
      const mat = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms, side: THREE.DoubleSide });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.layers.enable(1); m.renderOrder = 1; this.group.add(m); this.junk.push(g, mat);
    };
    const merged = mergeGeometries(stems)!; stems.forEach(g => g.dispose());
    const f = garden(s);
    put(merged, f.stemVert, f.stemFrag);
    put(instanced(f.leaf, leaves, rnd), f.leafVert, f.leafFrag);
    if (flowers.length) put(instanced(f.flower, flowers, rnd), f.flowerVert, f.flowerFrag);
  }

  /** A garland that orbits the sun, passing in front of it and behind it. */
  static wreath(s: Stage, r: number) {
    const b = Object.create(Block.prototype) as Block;
    Object.assign(b, { s, group: new THREE.Group(), letters: [], grow: { value: 0 }, fade: { value: 1 }, alpha: { value: 1 }, junk: [], leaving: -1 });
    const V = THREE.Vector3, rnd = seeded(4242), pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2 * 0.985 + 1.9, w = r * (1 + 0.05 * Math.sin(a * 7)); pts.push(new V(Math.cos(a) * w, Math.sin(a) * w * 0.34 + r * 0.05 * Math.sin(a * 5), Math.sin(a) * -w * 0.94)); }
    const main = stem(pts, 240, () => r * 0.013, 0, 0.9), leaves: Inst[] = [], flowers: Inst[] = [];
    for (let k = 1; k < 64; k++) {
      const t = k / 64, p = main.curve.getPointAt(t), tan = main.curve.getTangentAt(t), side = k % 2 ? 1 : -1;
      leaves.push({ p, q: aim(tan.clone().multiplyScalar(0.7).add(new V(0, side * 0.9, 0)), new V((rnd() - 0.5) * 0.6, 0.4, 1)), size: r * (0.13 + 0.07 * rnd()), t: t * 0.9 });
      if (k % 9 === 4) flowers.push({ p: p.clone().add(new V(0, 0, r * 0.06)), q: aim(new V(1, 0, 0), new V(p.x / r * 0.6, 0.15, 1)), size: r * 0.1, t: 0.1 + t * 0.65 });
    }
    b.plant([main.g], leaves, flowers, r * 0.4, rnd);
    return b;
  }

  update(now: number, still: boolean) {
    const age = still ? 99 : now - this.born, t = still ? 0 : now, gone = this.leaving < 0 ? 0 : now - this.leaving;
    this.grow.value = smooth((age - 0.45) / 2.6) * 1.02;
    for (const l of this.letters) {
      const a = age - l.delay, e = out3(a / 1.1), g = gone > 0 ? clamp((gone - l.seed * 0.012) / 0.5) : 0, m = l.mesh;
      m.visible = a > 0;
      const kick = this.s.kick(m, now);
      m.position.set(l.x * (1 + g * g * 1.3), l.y + (1 - e) * -l.em * 0.45 + Math.sin(t * 0.9 + l.seed * 0.45) * l.em * 0.01, (1 - e) * 240 + g * g * 900 + kick * l.em * 0.7);
      m.scale.setScalar(Math.max(0.001, (0.82 + 0.18 * settle(a / 1.1)) * (1 + kick * 0.06)));
      m.rotation.set((1 - e) * -0.9 + Math.sin(t * 0.7 + l.seed * 0.4) * 0.07, (1 - e) * 0.8 + Math.sin(t * 0.55 + l.seed * 0.3) * 0.14, l.rot + g * (l.seed % 2 ? 1 : -1));
      l.u.uFill.value = smooth((a - 0.25) / 1.9);
    }
  }
  dispose() { this.group.removeFromParent(); this.junk.forEach(j => j.dispose()); }
}

/** Smooth random texture that drives liquid, clouds and gold. */
export function noiseTexture() {
  const n = 256, L = 64, rnd = seeded(777), lat = Float32Array.from({ length: L * L }, rnd), d = new Uint16Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x * L / n, fy = y * L / n, ix = fx | 0, iy = fy | 0, sx = smooth(fx - ix), sy = smooth(fy - iy), g = (a: number, b: number) => lat[(b % L) * L + a % L];
    const v = (g(ix, iy) * (1 - sx) + g(ix + 1, iy) * sx) * (1 - sy) + (g(ix, iy + 1) * (1 - sx) + g(ix + 1, iy + 1) * sx) * sy;
    d.fill(THREE.DataUtils.toHalfFloat(v), (y * n + x) * 4, (y * n + x) * 4 + 4);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export default class QuizScene implements Stage {
  quad = new THREE.PlaneGeometry(1, 1);
  leaf = leafGeometry();
  flower = flowerGeometry();
  shared: U;
  private r: THREE.WebGLRenderer;
  private cam = new THREE.PerspectiveCamera(40, 1, 200, 3000);
  private scene = new THREE.Scene();
  private world = new THREE.Group();
  private mask: THREE.WebGLRenderTarget;
  private raf = 0; private last = 0; private slow = 0; private dpr: number;
  private W = 1; private H = 1;
  private headline: Block | null = null; private headEl: HTMLElement | null = null; private headText = ''; private headW = 0;
  private old: Block[] = [];
  private name: Block; private wreath: Block; private sun: THREE.Mesh; private sunU: U; private sunGroup = new THREE.Group();
  private slots: { sun: HTMLElement; name: HTMLElement } | null = null; private placed = false; private compact = false; private tint = 0;
  private tapAt = -9; private tapPos = new THREE.Vector2(); private flooding = false;
  private petals: { m: THREE.Mesh; v: THREE.Vector3[]; p: THREE.Vector3[]; spin: THREE.Vector3[]; }[] = [];
  private aimAt = new THREE.Vector2(); private tilt = new THREE.Vector2();
  private junk: { dispose(): void }[] = [];
  private start: number;
  private onMove = (e: PointerEvent) => { this.aimAt.set(e.clientX / this.W - 0.5, e.clientY / this.H - 0.5); };

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.r.autoClear = false; this.r.setClearColor(0, 0);
    this.mask = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.shared = { uTime: { value: 0 }, uRes: { value: new THREE.Vector2() }, uNoise: { value: noiseTexture() }, uShadow: { value: this.mask.texture }, uMask: { value: 0 }, uRing: { value: new THREE.Vector3(0, 0, 1) }, uRingT: { value: 0 }, uFlood: { value: 0 }, uSun: { value: new THREE.Vector2() }, uTintA: { value: new THREE.Vector3() }, uTintB: { value: new THREE.Vector3() } };
    this.start = performance.now() / 1000;
    const full = (f: string, order: number, transparent: boolean) => {
      const mat = new THREE.ShaderMaterial({ vertexShader: G.SKY_VERT, fragmentShader: f, uniforms: this.shared, transparent, depthTest: false, depthWrite: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); this.junk.push(mat, m.geometry);
    };
    full(G.SKY_FRAG, -10, false); full(G.FLOOD_FRAG, 50, true);
    this.scene.add(this.world, this.sunGroup);

    this.sunU = { uCell: { value: 1 }, uAlpha: { value: 1 }, uAt: { value: new THREE.Vector2() }, uSeed: { value: 0 }, uBirth: { value: 0 } };
    const sm = new THREE.ShaderMaterial({ vertexShader: G.LETTER_VERT, fragmentShader: G.SUN_FRAG, transparent: true, uniforms: { ...this.shared, ...this.sunU } });
    this.sun = new THREE.Mesh(this.quad, sm); this.sun.renderOrder = 5; this.sun.frustumCulled = false; this.junk.push(sm);
    this.wreath = Block.wreath(this, 0.27);
    this.sunGroup.add(this.sun, this.wreath.group);
    this.name = new Block(this, 'Nefer Kali Healing', 600, 330, true, 230);
    this.world.add(this.name.group);
    this.wreath.born = this.name.born = this.now();
    this.makePetals();
    window.addEventListener('pointermove', this.onMove, { passive: true });
    this.resize(); this.tick();
  }

  private now() { return performance.now() / 1000 - this.start; }

  private makePetals() {
    const rnd = seeded(31), V = THREE.Vector3;
    for (const [geo, v, f, n, size] of [[this.leaf, G.LEAF_VERT, G.LEAF_FRAG, 26, 24], [this.flower, G.FLOWER_VERT, G.FLOWER_FRAG, 7, 11]] as const) {
      const g = instanced(geo, Array.from({ length: n }, () => ({ p: new V(), q: new THREE.Quaternion(), size: size * (0.6 + 0.9 * rnd()), t: 0 })), rnd);
      const mat = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, side: THREE.DoubleSide, transparent: true, uniforms: { ...this.shared, uGrow: { value: 1.02 }, uFade: { value: 1 }, uEm: { value: 1 } } });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 60; m.visible = false; this.scene.add(m); this.junk.push(g, mat);
      this.petals.push({ m, p: Array.from({ length: n }, () => new V()), v: Array.from({ length: n }, () => new V()), spin: Array.from({ length: n }, () => new V(rnd() * 6 - 3, rnd() * 6 - 3, rnd() * 9 - 4.5)) });
    }
  }

  /** How strongly the tap's shock wave is passing through a letter right now. */
  kick(m: THREE.Object3D, now: number) {
    const a = now - this.tapAt; if (a < 0 || a > 1.2 || this.still) return 0;
    const x = this.world.position.x + m.parent!.position.x + m.position.x + this.W / 2, y = m.parent!.position.y + m.position.y + this.H / 2;
    const w = Math.hypot(x - this.tapPos.x, y - this.tapPos.y) - a * 1300; return Math.exp(-w * w / 9000) * (1 - a / 1.2);
  }

  logo(sun: HTMLElement, name: HTMLElement, step: number) { this.slots = { sun, name }; this.compact = step >= 0; this.tint = step + 1; }

  /** Returns the height the headline needs so the page can reserve it. */
  setHeadline(text: string | null, el: HTMLElement | null, maxH: number) {
    if (this.headline) { this.headline.leaving = this.now(); this.old.push(this.headline); this.headline = null; }
    this.headEl = el; this.headText = text ?? '';
    if (!text || !el) return 0;
    const w = Math.min(el.clientWidth, 760); this.headW = w;
    const b = new Block(this, text, w - 34, maxH, false);
    b.born = this.now() + (this.flooding ? 0.25 : 0.1);
    this.world.add(b.group); this.headline = b;
    return b.height;
  }
  refit(maxH: number) {
    if (!this.headEl || !this.headline || Math.abs(Math.min(this.headEl.clientWidth, 760) - this.headW) < 2) return 0;
    const born = this.headline.born; this.headline.dispose(); this.headline = null;
    const h = this.setHeadline(this.headText, this.headEl, maxH); this.headline!.born = born; return h;
  }
  prewarm(text: string) { [...new Set(text.replace(/ /g, ''))].forEach((c, i) => setTimeout(() => glyph(c), 60 * i + 900)); }

  tap(x: number, y: number, flood = true) {
    this.tapAt = this.now(); this.flooding = flood && !this.still; this.tapPos.set(x, this.H - y);
    const rnd = Math.random;
    for (const s of this.petals) {
      s.m.visible = !this.still;
      s.p.forEach((p, i) => { p.set(x - this.W / 2, this.H / 2 - y, 60); const a = rnd() * 6.283, v = 120 + rnd() * 380; s.v[i].set(Math.cos(a) * v, Math.sin(a) * v + 150, 60 + rnd() * 380); });
    }
  }

  resize = () => {
    this.W = window.innerWidth; this.H = this.canvas.clientHeight || window.innerHeight;
    this.r.setPixelRatio(this.dpr); this.r.setSize(this.W, this.H, false);
    this.cam.aspect = this.W / this.H; this.cam.fov = 2 * Math.atan(this.H / 2 / D) * 180 / Math.PI; this.cam.position.z = D; this.cam.updateProjectionMatrix();
    this.shared.uRes.value.set(this.W * this.dpr, this.H * this.dpr); this.shared.uRing.value.z = this.dpr;
    this.mask.setSize(Math.ceil(this.W * this.dpr / 2), Math.ceil(this.H * this.dpr / 2));
  };

  private at(r: Rect): [number, number] { return [r.left + r.width / 2 - this.W / 2, this.H / 2 - r.top - r.height / 2]; }

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick);
    const now = this.now(), dt = Math.min(now - this.last, 0.05), raw = now - this.last; this.last = now;
    if (raw > 0.026 && raw < 0.4) this.slow++; else this.slow = Math.max(0, this.slow - 0.5);
    if (this.slow > 45 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr - 0.35); this.slow = 0; this.resize(); }
    this.shared.uTime.value = this.still ? 4 : now;

    const [ta, tb] = TINTS[this.tint % TINTS.length], tk = this.still ? 1 : 1 - Math.exp(-dt * 1.6);
    this.shared.uTintA.value.lerp(new THREE.Vector3(...ta), tk); this.shared.uTintB.value.lerp(new THREE.Vector3(...tb), tk);
    this.tilt.lerp(this.aimAt, 1 - Math.exp(-dt * 3));
    const sway = this.still ? 0 : 1, rx = sway * (this.tilt.y * 0.22 + Math.sin(now * 0.6) * 0.045), ry = sway * (this.tilt.x * 0.3 + Math.sin(now * 0.45) * 0.09);

    if (this.slots) {
      const k = this.placed && !this.still ? 1 - Math.exp(-dt * 5.5) : 1, s = this.slots.sun.getBoundingClientRect(), n = this.slots.name.getBoundingClientRect();
      const go = (o: THREE.Object3D, [x, y]: [number, number], z: number, sc: number) => { o.position.x += (x - o.position.x) * k; o.position.y += (y - o.position.y) * k; o.position.z = z; o.scale.setScalar(o.scale.x + (sc - o.scale.x) * k); };
      go(this.sunGroup, this.at(s), -90, s.width * 1.12); go(this.name.group, this.at(n), 0, Math.min(n.width / this.name.width, n.height / this.name.height));
      this.placed = true;
      this.name.fade.value += ((this.compact ? 0 : 1) - this.name.fade.value) * (this.still ? 1 : 1 - Math.exp(-dt * 4));
    }
    this.sunGroup.rotation.set(rx, ry, 0); this.name.group.rotation.set(rx, ry, 0);
    this.wreath.group.rotation.set(0.1, this.still ? 0 : now * 0.14, 0.32);
    this.sunU.uBirth.value = this.still ? 1 : smooth(now / 2.6);
    this.shared.uSun.value.set(this.sunGroup.position.x + this.W / 2, this.sunGroup.position.y + this.H / 2);
    this.name.update(now, this.still); this.wreath.update(now, this.still);

    if (this.headline && this.headEl) { const [x, y] = this.at(this.headEl.getBoundingClientRect()); this.headline.group.position.set(x, y, 0); this.headline.group.rotation.set(rx, ry, 0); this.headline.update(now, this.still); }
    this.old = this.old.filter(b => { if (now - b.leaving > 0.1 || this.still) { b.dispose(); return false; } b.update(now, false); return true; });

    const a = now - this.tapAt;
    this.shared.uRing.value.x = this.tapPos.x; this.shared.uRing.value.y = this.tapPos.y; this.shared.uRingT.value = a > 0 && a < 3 ? a : 0;
    this.shared.uFlood.value = !this.flooding ? 0 : a < 0.1 ? 0 : a < 0.85 ? smooth((a - 0.1) / 0.72) : 1 + smooth((a - 0.95) / 0.95);
    if (this.flooding && a > 1.95) this.flooding = false;
    for (const s of this.petals) if (s.m.visible) {
      const g = s.m.geometry as THREE.InstancedBufferGeometry, P = g.attributes.iPos as THREE.BufferAttribute, Qa = g.attributes.iQuat as THREE.BufferAttribute, q = new THREE.Quaternion(), e = new THREE.Euler();
      s.p.forEach((p, i) => { p.addScaledVector(s.v[i], dt); s.v[i].multiplyScalar(Math.exp(-dt * 1.5)); s.v[i].y -= 300 * dt; P.setXYZ(i, p.x, p.y, p.z); e.set(s.spin[i].x * a * 1.6, s.spin[i].y * a * 1.6, s.spin[i].z * a + i); q.setFromEuler(e); Qa.setXYZW(i, q.x, q.y, q.z, q.w); });
      P.needsUpdate = Qa.needsUpdate = true; if (a > 3.2) s.m.visible = false;
    }

    // First pass: how close each vine is to the viewer, so letters can receive its shadow.
    this.shared.uMask.value = 1; this.cam.layers.set(1); this.r.setRenderTarget(this.mask); this.r.clear(); this.r.render(this.scene, this.cam);
    this.shared.uMask.value = 0; this.cam.layers.set(0); this.r.setRenderTarget(null); this.r.clear(); this.r.render(this.scene, this.cam);
  };

  dispose() {
    cancelAnimationFrame(this.raf); window.removeEventListener('pointermove', this.onMove);
    [this.name, this.wreath, this.headline, ...this.old].forEach(b => b?.dispose());
    this.junk.forEach(j => j.dispose()); [this.quad, this.leaf, this.flower, this.mask, this.shared.uNoise.value].forEach(x => x.dispose());
    this.r.dispose();
  }
}
