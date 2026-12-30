import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Inst, Stage, aim, instanced, seeded, smooth, stem } from '../quiz/scene';
import * as G from '../quiz/shaders';

/*
 * One living emblem per page, built from the same gold, glass and vines as the titles.
 * Each is drawn about two units wide and scaled to its place on the page.
 *   tree    Our Journey: a golden seed opens and a small tree grows from it
 *   heart   Support: a heart woven from vines that beats softly
 *   circle  Unity Circle: scattered lights gather into one ring
 *   book    Wisdom: an open book with stars and leaves rising from its pages
 *   vessel  Healing Library: a glass bottle with a plant and liquid gold inside
 */
export type EmblemKind = 'tree' | 'heart' | 'circle' | 'book' | 'vessel';
const V = THREE.Vector3, clamp = (x: number) => Math.min(1, Math.max(0, x)), out = (x: number) => 1 - Math.pow(1 - clamp(x), 3);

const MESH_VERT = /* glsl */ `
#ifdef INST
attribute vec4 iAt;
#endif
varying vec3 vN,vV,vP; varying vec2 vS;
void main(){ vec3 p=position; vP=p; vS=uv;
#ifdef INST
  p=p*iAt.w+iAt.xyz;
#endif
  vN=normalMatrix*normal; vec4 v=modelViewMatrix*vec4(p,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`;
const GOLD_FRAG = G.COMMON + /* glsl */ `
varying vec3 vN,vV,vP;
void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 R=reflect(vec3(0.,0.,-1.),N); float m=R.y*.55+R.x*.2+.12*fbm(vP.xy*5.+uTime*.05);
  vec3 c=mix(UMBER,BRONZE,smoothstep(-.7,-.15,m)); c=mix(c,GOLD,smoothstep(-.25,.2,m)); c=mix(c,PALE,smoothstep(.3,.5,m)*.85); c=mix(c,BRONZE*1.3,smoothstep(.52,.6,m)*.5);
  c+=IVORY*pow(clamp(dot(R,normalize(vec3(-.45,.7,.55))),0.,1.),40.)*.8; c+=GOLD*pow(1.-abs(N.z),3.)*.3; gl_FragColor=vec4(c,1.); }`;
/* thin instrument rings that draw themselves around every emblem */
const RING_FRAG = G.COMMON + /* glsl */ `
varying vec2 vS; uniform float uBirth,uPx;
float ln(float d,float w){ return smoothstep(w*1.6,w*.4,abs(d)); }
void main(){ vec2 p=(vS-.5)*2.; float r=length(p),an=atan(p.y,p.x),w=max(uPx*.8,.0016); float a1=an+uTime*.05; float t12=abs(fract(a1/6.2832*12.)-.5),t108=abs(fract(a1/6.2832*108.)-.5);
  float k=ln(r-.97,w)+ln(r-.9,w)*.55; k+=smoothstep(w*1.5,w*.4,(.5-t12)*6.2832/12.*r)*step(.9,r)*step(r,.97)+smoothstep(w*1.5,w*.4,(.5-t108)*6.2832/108.*r)*step(.9,r)*step(r,.922)*.6;
  k=min(k,1.)*step(fract(an/6.2832+.25),uBirth*1.001)*(.55+.45*sin(an-uTime*.6)); if(k<.01) discard; gl_FragColor=vec4(mix(GOLD,PALE,.3),k*.7); }`;
const GLOW_VERT = /* glsl */ `attribute vec4 iAt; attribute vec2 iKind; varying vec2 vS; varying vec2 vK; void main(){ vS=position.xy*2.; vK=iKind; vec4 v=modelViewMatrix*vec4(iAt.xyz,1.); v.xy+=position.xy*iAt.w*length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*v; }`;
/* kind.x: 0 bead of light, 1 four-point star, 2 soft haze; kind.y: brightness */
const GLOW_FRAG = G.COMMON + /* glsl */ `varying vec2 vS,vK; void main(){ float r=length(vS); float soft=pow(clamp(1.-r,0.,1.),2.2)+.9*smoothstep(.16,.03,r)*step(vK.x,.5); vec2 a=abs(vS); float star=smoothstep(.12,0.,a.x*a.y*14.+r*.09)*smoothstep(1.,.1,r)+.5*pow(clamp(1.-r,0.,1.),5.); float k=(abs(vK.x-1.)<.5?star:soft)*vK.y; gl_FragColor=vec4(mix(GOLD,IVORY,smoothstep(.45,1.1,k))*k,k); }`;

// Titles darken leaves that sit behind the letters; emblems stand on their own, so they stay bright.
const bright = (f: string) => f.replace('mix(.5,1.08,smoothstep(-1580.,-1385.,vV.z))', '1.22');

abstract class Emblem {
  group = new THREE.Group(); inner = new THREE.Group();
  protected junk: { dispose(): void }[] = []; protected grow = { value: 0 }; private birth = { value: 0 }; private px = { value: 0.004 };
  constructor(protected s: Stage) {
    this.group.add(this.inner);
    const m = new THREE.ShaderMaterial({ vertexShader: MESH_VERT, fragmentShader: RING_FRAG, uniforms: { ...s.shared, uBirth: this.birth, uPx: this.px }, transparent: true, depthWrite: false });
    const ring = new THREE.Mesh(s.quad, m); ring.scale.setScalar(2.06); ring.position.z = -0.25; ring.renderOrder = 2; ring.frustumCulled = false; this.group.add(ring); this.junk.push(m);
  }
  protected mesh(g: THREE.BufferGeometry, frag: string, u: Record<string, THREE.IUniform> = {}, opt: THREE.ShaderMaterialParameters = {}, order = 1) {
    const m = new THREE.ShaderMaterial({ vertexShader: MESH_VERT, fragmentShader: frag, side: THREE.DoubleSide, uniforms: { ...this.s.shared, ...u }, ...opt }), o = new THREE.Mesh(g, m);
    o.frustumCulled = false; o.renderOrder = order; this.junk.push(g, m); return o;
  }
  protected glow(n: number, kind: (i: number) => [number, number], order = 3) {
    const g = new THREE.InstancedBufferGeometry(); g.index = this.s.quad.index; g.setAttribute('position', this.s.quad.attributes.position);
    const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), k = new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => kind(i)).flat()), 2);
    g.setAttribute('iAt', at); g.setAttribute('iKind', k); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: this.s.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), o = new THREE.Mesh(g, m);
    o.frustumCulled = false; o.renderOrder = order; this.junk.push(g, m); return { mesh: o, at, k };
  }
  protected plants(into: THREE.Object3D, stems: THREE.BufferGeometry[], leaves: Inst[], flowers: Inst[], em: number, rnd: () => number) {
    const uniforms = { ...this.s.shared, uGrow: this.grow, uFade: { value: 1 }, uEm: { value: em } };
    const put = (g: THREE.BufferGeometry, v: string, f: string) => { const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: bright(f), uniforms, side: THREE.DoubleSide }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; into.add(o); this.junk.push(g, m); };
    if (stems.length) { const all = mergeGeometries(stems)!; stems.forEach(x => x.dispose()); put(all, G.STEM_VERT, G.STEM_FRAG); }
    if (leaves.length) put(instanced(this.s.leaf, leaves, rnd), G.LEAF_VERT, G.LEAF_FRAG);
    if (flowers.length) put(instanced(this.s.flower, flowers, rnd), G.FLOWER_VERT, G.FLOWER_FRAG);
  }
  update(age: number, t: number, px: number) { this.birth.value = smooth(age / 2.4); this.px.value = px; this.live(age, t); }
  protected abstract live(age: number, t: number): void;
  dispose() { this.group.removeFromParent(); this.junk.forEach(j => j.dispose()); }
}

class Tree extends Emblem {
  private halves: THREE.Mesh[] = []; private light;
  constructor(s: Stage) {
    super(s); const rnd = seeded(1311), stems: THREE.BufferGeometry[] = [], leaves: Inst[] = [], flowers: Inst[] = [];
    const base = new V(0, -0.56, 0);
    const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number, t0: number) => {
      const pts = [from.clone()], p = from.clone(), d = dir.clone(), bend = new V((rnd() - 0.5) * 0.5, 0.16, (rnd() - 0.5) * 0.5), n = 5;
      for (let i = 0; i < n; i++) { d.addScaledVector(bend, 1 / n).normalize(); p.addScaledVector(d, len / n); pts.push(p.clone()); }
      const dt = 0.17, made = stem(pts, 6 + n * 3, u => r * (1 - 0.42 * u), t0, t0 + dt, 7); stems.push(made.g);
      if (depth >= 2) for (let k = 1; k <= 4; k++) {
        const u = k / 4, q = made.curve.getPointAt(u), a = rnd() * 6.283;
        leaves.push({ p: q, q: aim(new V(Math.cos(a), Math.sin(a) * 0.8 + 0.35, (rnd() - 0.5) * 0.9), new V((rnd() - 0.5) * 0.9, 0.35, 1)), size: 0.115 + 0.06 * rnd(), t: Math.min(0.88, t0 + dt * u + 0.05) });
      }
      if (depth === 4) { if (rnd() > 0.72) flowers.push({ p: p.clone().add(new V(0, 0, 0.05)), q: aim(new V(1, rnd() - 0.5, 0), new V((rnd() - 0.5) * 0.6, 0.3, 1)), size: 0.055 + 0.02 * rnd(), t: 0.78 }); return; }
      const kids = depth === 0 ? 4 : depth < 3 ? 3 : 2, spin = rnd() * 6.283;
      for (let i = 0; i < kids; i++) {
        const a = spin + i / kids * 6.283, open = depth === 0 ? (i === 0 ? 0.12 : 0.95) : 0.78, side = new V(Math.cos(a), 0, Math.sin(a) * 0.75);
        branch(made.curve.getPointAt(i === 0 ? 1 : 0.72 + 0.28 * rnd()), d.clone().multiplyScalar(0.75).addScaledVector(side, open).add(new V(0, 0.2, 0)).normalize(), len * (0.72 + 0.1 * rnd()), r * 0.6, depth + 1, t0 + dt * 0.86);
      }
    };
    // the trunk is three strands twisted together
    for (let k = 0; k < 3; k++) stems.push(stem(Array.from({ length: 9 }, (_, i) => { const u = i / 8, a = k * 2.094 + u * 4.2, w = 0.042 * (1 - u * 0.65) + (u < 0.15 ? 0.03 * (0.15 - u) / 0.15 : 0); return new V(Math.cos(a) * w, base.y + u * 0.42, Math.sin(a) * w); }), 30, u => 0.042 * (1 - 0.35 * u), 0.06, 0.26, 8).g);
    branch(new V(0, base.y + 0.3, 0), new V(0.02, 1, 0), 0.31, 0.042, 0, 0.2);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + 0.3, L = 0.24 + 0.14 * rnd(); stems.push(stem([base.clone(), new V(Math.cos(a) * L * 0.4, base.y - 0.07, Math.sin(a) * L * 0.4), new V(Math.cos(a) * L * 0.8, base.y - 0.13 - 0.05 * rnd(), Math.sin(a) * L * 0.6), new V(Math.cos(a) * L * 1.25, base.y - 0.16 - 0.1 * rnd(), Math.sin(a) * L * 0.7)], 16, u => 0.017 * (1 - 0.8 * u), 0.05, 0.3, 6).g); }
    this.plants(this.inner, stems, leaves, flowers, 0.22, rnd);
    for (let k = 0; k < 5; k++) { const g = new THREE.PlaneGeometry(1, 1, 8, 14), q = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) { const u = q.getY(i) + 0.5, a = q.getX(i) * 1.3 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)), 0.75), r = 0.13 * Math.sin(Math.PI * Math.pow(u * 0.86 + 0.07, 0.72)); q.setXYZ(i, Math.sin(a) * r, u * 0.34, Math.cos(a) * r); } g.computeVertexNormals(); const h = this.mesh(g, GOLD_FRAG), arm = new THREE.Group(); arm.rotation.y = k / 5 * 6.283 + 0.5; arm.position.copy(base).add(new V(0, -0.13, 0)); arm.add(h); this.inner.add(arm); this.halves.push(h); }
    this.light = this.glow(16, i => (i ? [i % 2, 0.7] : [2, 0.5])); this.inner.add(this.light.mesh);
  }
  protected live(age: number, t: number) {
    this.grow.value = smooth((age - 0.5) / 4.2) * 1.05; const open = out((age - 0.35) / 1.5);
    this.halves.forEach(h => { h.rotation.x = open * 0.62; h.scale.setScalar(out(age / 0.7) * (1 - 0.12 * open)); });
    const a = this.light.at; a.setXYZW(0, 0, -0.36 + 0.5 * smooth(age / 4), -0.12, 1.1 + 1.1 * smooth(age / 4));
    for (let i = 1; i < 16; i++) { const u = (t * 0.07 + i * 0.618) % 1, x = Math.sin(i * 7.3 + t * 0.4) * 0.62; a.setXYZW(i, x, -0.3 + u * 1.15, Math.cos(i * 3.1) * 0.35, 0.07 * Math.sin(Math.PI * u) * smooth((age - 2) / 2)); }
    a.needsUpdate = true; this.inner.position.y = -0.09; this.inner.rotation.y = Math.sin(t * 0.32) * 0.42;
  }
}

class Heart extends Emblem {
  private light; private core;
  constructor(s: Stage) {
    super(s); const rnd = seeded(808), stems: THREE.BufferGeometry[] = [], leaves: Inst[] = [], flowers: Inst[] = [], H = (a: number) => new V(16 * Math.pow(Math.sin(a), 3), 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.4, 0).multiplyScalar(0.0435);
    for (const side of [1, -1]) for (let k = 0; k < 4; k++) {
      const n = 46, pts: THREE.Vector3[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n, a = Math.PI * (1 - u * 0.985), p = H(a), q = H(a - 0.02), tan = q.sub(p).normalize(), w = (0.052 + 0.012 * Math.sin(u * 9 + k)) * (0.35 + 0.65 * Math.min(1, u * 6, (1 - u) * 9)), ph = u * 15 + k * 1.571; p.addScaledVector(new V(-tan.y, tan.x, 0), Math.cos(ph) * w); p.z = Math.sin(ph) * w; p.x *= side; pts.push(p); }
      const made = stem(pts, 150, u => (k < 2 ? 0.023 : 0.014) * (1 - 0.3 * u), 0, 0.78, 7); stems.push(made.g);
      if (k > 1) continue;
      for (let i = 1; i < 25; i++) { const u = (i + k * 0.5) / 25.5, p = made.curve.getPointAt(u), tan = made.curve.getTangentAt(u), nrm = new V(-tan.y, tan.x, 0).multiplyScalar(side), dirn = (i + k) % 4 === 0 ? -0.8 : 1; leaves.push({ p, q: aim(tan.clone().multiplyScalar(0.6).addScaledVector(nrm, dirn * 0.9), new V((rnd() - 0.5) * 0.8, 0.3, 1)), size: 0.12 + 0.06 * rnd(), t: u * 0.78 + 0.03 }); }
      for (const u of k ? [0.3, 0.82] : [0.56]) { const p = made.curve.getPointAt(u); flowers.push({ p: p.clone().add(new V(0, 0, 0.09)), q: aim(new V(1, 0.2, 0), new V(p.x * 0.5, 0.2, 1)), size: 0.085 + 0.025 * rnd(), t: 0.74 }); }
    }
    flowers.push({ p: H(0.03).add(new V(0, 0.02, 0.1)), q: aim(new V(1, 0, 0), new V(0, 0.25, 1)), size: 0.13, t: 0.8 });
    this.plants(this.inner, stems, leaves, flowers, 0.2, rnd);
    this.core = { value: 0 };
    const fill = this.mesh(new THREE.PlaneGeometry(1.9, 1.9), G.COMMON + /* glsl */ `varying vec2 vS; uniform float uBeat;
      float heart(vec2 p){ p.x=abs(p.x); if(p.y+p.x>1.) return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.3536; return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
      void main(){ vec2 p=(vS-.5)*1.9; float d=heart(p/1.16+vec2(0.,.52)); if(d>.05) discard; float f=fbm(p*2.4+vec2(fbm(p*3.+uTime*.12),-uTime*.1)*1.6); vec3 c=mix(vec3(.3,.03,.04),vec3(.72,.16,.07),smoothstep(.35,.58,f)); c=mix(c,GOLD,smoothstep(.55,.75,f)*.8); float wave=exp(-pow((length(p)-uBeat*1.1)*6.,2.))*(1.-uBeat); c+=PALE*wave*.5; float rim=smoothstep(-.34,0.,d); c=mix(c*1.05,c*.35,rim); gl_FragColor=vec4(c,smoothstep(.02,-.05,d)*.86*uGrowth); }`.replace('uniform float uBeat;', 'uniform float uBeat,uGrowth;'), { uBeat: this.core, uGrowth: this.grow }, { transparent: true, depthWrite: false }, 0.5);
    fill.position.z = -0.12; this.inner.add(fill); this.light = this.glow(12, i => (i ? [1, 0.8] : [2, 0.3])); this.inner.add(this.light.mesh);
  }
  protected live(age: number, t: number) {
    this.grow.value = smooth((age - 0.2) / 3.4) * 1.03;
    const c = (t % 2.1) / 2.1, beat = Math.exp(-Math.pow((c - 0.08) * 15, 2)) + 0.6 * Math.exp(-Math.pow((c - 0.24) * 14, 2)); this.core.value = clamp((c - 0.05) / 0.6);
    this.inner.scale.setScalar(0.98 * (1 + 0.045 * beat * smooth((age - 2.4) / 1.2))); this.inner.rotation.y = Math.sin(t * 0.5) * 0.3; this.inner.position.y = -0.02;
    const a = this.light.at; a.setXYZW(0, 0, 0, -0.2, 2 + 0.35 * beat); for (let i = 1; i < 12; i++) { const u = (t * 0.09 + i * 0.382) % 1; a.setXYZW(i, Math.sin(i * 5.7) * 0.6, -0.4 + u * 1.2, 0.25, 0.09 * Math.sin(Math.PI * u) * smooth((age - 2.5) / 2)); } a.needsUpdate = true;
  }
}

class Circle extends Emblem {
  private beads: THREE.InstancedBufferAttribute; private light; private n = 12; private seedPos: THREE.Vector3[]; private wreath = new THREE.Group();
  constructor(s: Stage) {
    super(s); const rnd = seeded(612), stems: THREE.BufferGeometry[] = [], leaves: Inst[] = [], flowers: Inst[] = [], R = 0.66;
    for (let k = 0; k < 3; k++) {
      const pts = Array.from({ length: 73 }, (_, i) => { const u = i / 72, a = Math.PI / 2 - u * 6.283 * 0.998, ph = u * 6.283 * 9 + k * 2.094, r = R + Math.cos(ph) * 0.038; return new V(Math.cos(a) * r, Math.sin(a) * r, Math.sin(ph) * 0.038); });
      const made = stem(pts, 260, () => (k ? 0.012 : 0.019), 0, 0.86, 7); stems.push(made.g); if (k) continue;
      for (let i = 1; i < 60; i++) { const u = i / 60, p = made.curve.getPointAt(u), tan = made.curve.getTangentAt(u), o = p.clone().setZ(0).normalize(); leaves.push({ p, q: aim(tan.clone().multiplyScalar(0.8).addScaledVector(o, i % 2 ? 0.85 : -0.75), new V((rnd() - 0.5) * 0.8, 0.3, 1)), size: 0.1 + 0.055 * rnd(), t: u * 0.86 + 0.02 }); }
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.26; flowers.push({ p: new V(Math.cos(a) * R, Math.sin(a) * R, 0.09), q: aim(new V(1, 0, 0), new V(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 1)), size: 0.07, t: 0.8 }); }
    this.plants(this.wreath, stems, leaves, flowers, 0.16, rnd); this.inner.add(this.wreath);
    const g = new THREE.InstancedBufferGeometry(), sp = new THREE.SphereGeometry(1, 20, 14); g.index = sp.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, sp.attributes[k]);
    this.beads = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4); g.setAttribute('iAt', this.beads); g.instanceCount = this.n;
    this.inner.add(this.mesh(g, GOLD_FRAG, {}, { defines: { INST: 1 } })); this.junk.push(sp);
    this.light = this.glow(this.n + 15, i => (i < this.n ? [0, 0.75] : i === this.n ? [2, 0.4] : [1, 0.8])); this.inner.add(this.light.mesh);
    this.seedPos = Array.from({ length: this.n }, () => new V((rnd() - 0.5) * 2.6, (rnd() - 0.5) * 2.2, (rnd() - 0.5) * 1.6));
  }
  protected live(age: number, t: number) {
    this.grow.value = smooth((age - 1.7) / 3) * 1.03; const spin = t * 0.1; this.wreath.rotation.z = -spin * 0.35;
    for (let i = 0; i < this.n; i++) {
      const g = smooth((age - 0.2 - i * 0.07) / 2.4), a = i / this.n * 6.283 + spin + (1 - g) * 2.2, breathe = 0.44 + 0.03 * Math.sin(t * 0.9), from = this.seedPos[i];
      const x = from.x * (1 - g) + Math.cos(a) * breathe * g, y = from.y * (1 - g) + Math.sin(a) * breathe * g, z = from.z * (1 - g) + 0.05 * Math.sin(a * 3 + t) * g, pop = out(age / 0.8);
      this.beads.setXYZW(i, x, y, z, (0.044 + 0.006 * Math.sin(t * 1.6 + i)) * pop); this.light.at.setXYZW(i, x, y, z + 0.03, (0.3 + 0.07 * Math.sin(t * 1.6 + i * 2)) * pop);
    }
    this.light.at.setXYZW(this.n, 0, 0, -0.2, 1.7 * smooth((age - 1.6) / 2)); for (let i = this.n + 1; i < this.n + 15; i++) { const a = i * 2.4 + t * 0.12, r = 0.1 + 0.27 * ((i * 0.618) % 1); this.light.at.setXYZW(i, Math.cos(a) * r, Math.sin(a) * r, 0, 0.1 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 4)) * smooth((age - 2.4) / 2)); }
    this.beads.needsUpdate = this.light.at.needsUpdate = true; this.inner.rotation.set(Math.sin(t * 0.4) * 0.12, Math.sin(t * 0.5) * 0.34, 0); this.inner.scale.setScalar(1.08);
  }
}

class Book extends Emblem {
  private flip = { value: 0 }; private light; private leaves; private tilt = new THREE.Group();
  constructor(s: Stage) {
    super(s); const w = 0.7, h = 0.47, curve = (u: number, lift: number) => lift + 0.17 * Math.sin(Math.PI * Math.pow(u, 0.5)) * (1 - 0.72 * u);
    const page = (side: number, lift: number, grow: number) => { const g = new THREE.PlaneGeometry(1, 1, 26, 2), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) * 2; p.setXYZ(i, side * u * w * grow, v * h * grow, curve(u, lift)); } g.computeVertexNormals(); return g; };
    const PAGE = G.COMMON + /* glsl */ `varying vec3 vN,vV; varying vec2 vS; uniform float uSide,uInk; void main(){ vec3 N=normalize(vN); if(N.z<0.) N=-N; float u=vS.x,v=vS.y; float d=clamp(dot(N,normalize(vec3(-.35,.6,.75))),0.,1.); vec3 c=mix(vec3(.55,.42,.25),vec3(1.,.95,.82),.25+.8*d); c*=.86+.18*fbm(vS*vec2(7.,9.)); c*=mix(.5,1.,smoothstep(0.,.2,u));
      float row=v*15.,id=floor(row); float len=.62+.24*h21(vec2(id,uSide)); float ink=smoothstep(.2,.3,fract(row))*smoothstep(.72,.62,fract(row))*step(.16,u)*step(u,.16+len)*step(.1,v)*step(v,uSide>0.?.9:.52)*smoothstep(.25,.5,fbm(vec2(u*46.,id*3.))); c=mix(c,vec3(.45,.27,.07),ink*.75*uInk);
      if(uSide<0.){ vec2 q=(vS-vec2(.56,.74))*vec2(1.,.68)*2.1; float r=length(q),a=atan(q.y,q.x); float sun=smoothstep(.02,.0,abs(r-.2))+smoothstep(.13,.12,r)+smoothstep(.16,.02,abs(fract(a/6.2832*12.)-.5))*step(.22,r)*step(r,.31); c=mix(c,vec3(.72,.5,.1),clamp(sun,0.,1.)*uInk); }
      float edge=max(smoothstep(.965,.985,u),max(smoothstep(.96,.98,v),smoothstep(.04,.02,v))); c=mix(c,GOLD*1.05,edge); c+=PALE*.35*exp(-u*7.); gl_FragColor=vec4(c,1.); }`;
    for (const side of [1, -1]) {
      for (let k = 0; k < 6; k++) this.tilt.add(this.mesh(page(side, k * 0.011, 1 - k * 0.006), k < 5 ? GOLD_FRAG : PAGE, k < 5 ? {} : { uSide: { value: side }, uInk: { value: 1 } }));
      const cover = this.mesh(page(side, -0.03, 1.07), GOLD_FRAG); this.tilt.add(cover);
    }
    const leafPage = new THREE.PlaneGeometry(1, 1, 26, 2);
    const turning = this.mesh(leafPage, PAGE, { uSide: { value: 1 }, uInk: { value: 1 }, uFlip: this.flip }, { vertexShader: /* glsl */ `uniform float uFlip; varying vec3 vN,vV; varying vec2 vS; void main(){ float u=position.x+.5,v=position.y*2.; vS=vec2(u,uv.y); float a=uFlip*3.1416; float b=a+sin(a)*(.55-u)*1.15; float r=u*${w.toFixed(3)}; vec3 p=vec3(cos(b)*r,v*${h.toFixed(3)},.075+abs(sin(b))*r+.12*sin(3.1416*sqrt(u))*(1.-.72*u)*(1.-sin(a))); vec3 n=vec3(-sin(b),0.,cos(b)); vN=normalMatrix*n; vec4 m=modelViewMatrix*vec4(p,1.); vV=m.xyz; gl_Position=projectionMatrix*m; }` });
    this.tilt.add(turning); this.inner.add(this.tilt);
    const rnd = seeded(77); this.leaves = instanced(s.leaf, Array.from({ length: 14 }, () => ({ p: new V(), q: new THREE.Quaternion(), size: 0.11 + 0.06 * rnd(), t: 0 })), rnd);
    const lm = new THREE.ShaderMaterial({ vertexShader: G.LEAF_VERT, fragmentShader: bright(G.LEAF_FRAG), side: THREE.DoubleSide, uniforms: { ...s.shared, uGrow: { value: 1.05 }, uFade: { value: 1 }, uEm: { value: 0.05 } } }), lo = new THREE.Mesh(this.leaves, lm); lo.frustumCulled = false; lo.renderOrder = 1; this.inner.add(lo); this.junk.push(this.leaves, lm);
    this.light = this.glow(34, i => (i < 2 ? [2, i ? 0.6 : 0.42] : [1, 1])); this.inner.add(this.light.mesh);
  }
  protected live(age: number, t: number) {
    const open = out(age / 1.6); this.tilt.rotation.set(-0.92, 0, 0); this.tilt.position.set(0, -0.36, 0); this.tilt.scale.set(open, 0.5 + 0.5 * open, open);
    const c = (t % 7) / 7; this.flip.value = smooth((c - 0.55) / 0.34); this.inner.rotation.y = Math.sin(t * 0.4) * 0.26;
    const a = this.light.at, on = smooth((age - 1) / 1.6); a.setXYZW(0, 0, 0.12, -0.3, 2 * on); a.setXYZW(1, 0, -0.2, 0.05, 0.95 * on * (0.92 + 0.08 * Math.sin(t * 1.7)));
    for (let i = 2; i < 34; i++) { const u = (t * (0.055 + 0.03 * ((i * 0.37) % 1)) + i * 0.618) % 1, w = 0.1 + 0.62 * u, an = i * 2.4 + t * 0.25; a.setXYZW(i, Math.cos(an) * w, -0.22 + u * 1.02, Math.sin(an) * w * 0.4, (0.09 + 0.1 * ((i * 0.77) % 1)) * Math.pow(Math.sin(Math.PI * u), 0.7) * on); } a.needsUpdate = true;
    const P = this.leaves.attributes.iPos as THREE.BufferAttribute, Q = this.leaves.attributes.iQuat as THREE.BufferAttribute, I = this.leaves.attributes.iInfo as THREE.BufferAttribute, q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 14; i++) { const u = (t * 0.06 + i * 0.382) % 1, w = 0.06 + 0.56 * u, an = i * 2.1 + t * 0.5 + u * 2; P.setXYZ(i, Math.cos(an) * w, -0.24 + u * 0.98, Math.sin(an) * w * 0.4 + 0.05); e.set(Math.sin(t + i) * 0.7, t * 0.5 + i, an); q.setFromEuler(e); Q.setXYZW(i, q.x, q.y, q.z, q.w); I.setX(i, (0.12 + 0.05 * ((i * 0.31) % 1)) * smooth(Math.sin(Math.PI * u) * 2.2) * on); } P.needsUpdate = Q.needsUpdate = I.needsUpdate = true;
  }
}

class Vessel extends Emblem {
  private light; private level = { value: 0 };
  constructor(s: Stage) {
    super(s); const rnd = seeded(219), stems: THREE.BufferGeometry[] = [], leaves: Inst[] = [], flowers: Inst[] = [];
    const prof = [[0, -0.74], [0.3, -0.74], [0.4, -0.7], [0.455, -0.58], [0.47, -0.4], [0.455, -0.2], [0.4, -0.02], [0.28, 0.13], [0.185, 0.21], [0.16, 0.28], [0.16, 0.44], [0.2, 0.47], [0.2, 0.52]].map(p => new V(p[0], p[1], 0)), c = new THREE.CatmullRomCurve3(prof, false, 'catmullrom', 0.35), shape = c.getPoints(70).map(p => new THREE.Vector2(Math.max(0.0005, p.x), p.y)), inside = shape.filter(p => p.y < 0.1).map(p => new THREE.Vector2(Math.max(0.0005, p.x * 0.94), p.y * 0.985 + 0.01));
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * 6.283 + 0.4, up = k < 4, top = up ? 0.72 + 0.16 * rnd() : -0.02 + 0.1 * rnd(), pts = [new V(Math.cos(a) * 0.05, -0.68, Math.sin(a) * 0.05), new V(Math.cos(a) * 0.2, -0.42, Math.sin(a) * 0.18), new V(Math.cos(a + 0.7) * (up ? 0.2 : 0.3), -0.1, Math.sin(a + 0.7) * 0.2)];
      if (up) pts.push(new V(Math.cos(a) * 0.08, 0.26, Math.sin(a) * 0.07), new V(Math.cos(a) * 0.1, 0.48, Math.sin(a) * 0.08), new V(Math.cos(a) * 0.36, top, Math.sin(a) * 0.2), new V(Math.cos(a) * 0.56, top - 0.12, Math.sin(a) * 0.24)); else pts.push(new V(Math.cos(a + 1.2) * 0.24, top, Math.sin(a + 1.2) * 0.2));
      const made = stem(pts, 90, u => 0.015 * (1 - 0.5 * u), 0, up ? 0.86 : 0.5, 6), n = up ? 21 : 11; stems.push(made.g);
      for (let i = 2; i < n; i++) { const u = i / n, p = made.curve.getPointAt(u); if (up && p.y > 0.14 && p.y < 0.5) continue; const tan = made.curve.getTangentAt(u), sd = i % 2 ? 1 : -1; leaves.push({ p, q: aim(tan.clone().multiplyScalar(0.55).add(new V(sd * 0.75, 0.25, (rnd() - 0.5) * 0.5)), new V((rnd() - 0.5) * 0.7, 0.3, 1)), size: 0.1 + 0.06 * rnd(), t: (up ? 0.86 : 0.5) * u + 0.03 }); }
      if (up) { const p = made.curve.getPointAt(0.86); flowers.push({ p: p.clone().add(new V(0, 0.02, 0.06)), q: aim(new V(1, 0, 0), new V(p.x * 0.6, 0.4, 1)), size: 0.085, t: 0.78 }); }
    }
    this.plants(this.inner, stems, leaves, flowers, 0.12, rnd);
    this.inner.add(this.mesh(new THREE.LatheGeometry(inside, 48), G.COMMON + /* glsl */ `varying vec3 vN,vV,vP; uniform float uLevel; void main(){ float s=uLevel+.018*sin(vP.x*9.+uTime*1.7)+.012*sin(vP.z*11.-uTime*2.1); if(vP.y>s) discard; vec3 N=normalize(vN); vec3 c=liquid(vP.xy*1.6+N.xy*.2,uTime*.6); c=mix(c,vec3(.93,.62,.12),.45); if(!gl_FrontFacing) c*=.8; c*=.8+.3*clamp(N.y+.6,0.,1.); c+=PALE*.7*smoothstep(.02,0.,s-vP.y); gl_FragColor=vec4(c,.74); }`, { uLevel: this.level }, { transparent: true, depthWrite: false }, 2));
    this.inner.add(this.mesh(new THREE.LatheGeometry(shape, 56), G.COMMON + /* glsl */ `varying vec3 vN,vV,vP; void main(){ vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float e=1.-abs(N.z); vec3 R=reflect(vec3(0.,0.,-1.),N); float win=smoothstep(.12,.2,R.x+.62)*smoothstep(-.18,-.26,R.x)*smoothstep(-.5,-.3,R.y)*smoothstep(.75,.6,R.y); float w2=smoothstep(.5,.56,R.x)*smoothstep(.68,.62,R.x)*.5; float a=.07+.75*pow(e,2.6)+win*.34+w2*.22; vec3 c=mix(vec3(.75,.85,.78),PALE,pow(e,1.5)); c+=win*.3; gl_FragColor=vec4(c,a*(gl_FrontFacing?1.:.45)); }`, {}, { transparent: true, depthWrite: false }, 3));
    for (const [y, r, tube] of [[0.5, 0.198, 0.02], [0.25, 0.172, 0.017]]) { const g = new THREE.TorusGeometry(r, tube, 12, 48); g.rotateX(Math.PI / 2); g.translate(0, y, 0); this.inner.add(this.mesh(g, GOLD_FRAG)); }
    this.light = this.glow(12, i => (i ? [1, 0.8] : [2, 0.42])); this.inner.add(this.light.mesh);
  }
  protected live(age: number, t: number) {
    this.grow.value = smooth((age - 0.7) / 3.8) * 1.04; this.level.value = -0.74 + 0.36 * smooth((age - 0.1) / 1.8); this.inner.rotation.y = t * 0.16; this.inner.position.y = -0.05;
    const a = this.light.at; a.setXYZW(0, 0, -0.2, -0.3, 2); for (let i = 1; i < 12; i++) { const u = (t * 0.08 + i * 0.618) % 1; a.setXYZW(i, Math.sin(i * 4.1 + t * 0.3) * 0.26 * (u > 0.6 ? 1.7 : 1), -0.6 + u * 1.5, 0.1, 0.09 * Math.sin(Math.PI * u) * smooth((age - 2) / 2)); } a.needsUpdate = true;
  }
}

export const makeEmblem = (kind: EmblemKind, s: Stage): Emblem => new { tree: Tree, heart: Heart, circle: Circle, book: Book, vessel: Vessel }[kind](s);
export type { Emblem };
