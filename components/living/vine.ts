import * as THREE from 'three';
import { Inst, Stage, aim, instanced, seeded, stem } from '../quiz/scene';
import * as G from '../quiz/shaders';

/**
 * Grow a vine through page points (x from the centre, y downward as negative).
 * Growth is measured by height on the page, so it can follow the reader's scroll:
 * `grow` reaches a leaf when grow * unit passes that leaf's distance from the top.
 */
export function plant(stage: Stage, into: THREE.Group, pts: THREE.Vector3[], em: number, unit: number, grow: THREE.IUniform) {
  const V = THREE.Vector3, rnd = seeded(2027), at = (y: number) => -y / unit, junk: { dispose(): void }[] = [];
  const span = Math.abs(pts[pts.length - 1].y - pts[0].y);
  const main = stem(pts, Math.ceil(span / 9) + 12, () => em * 0.024, 0, 1, 5), t = main.g.attributes.aT as THREE.BufferAttribute;
  for (let i = 0; i < t.count; i++) t.setX(i, at(main.g.attributes.aCenter.getY(i)));
  const leaves: Inst[] = [], flowers: Inst[] = [], K = Math.floor(main.curve.getLength() / 21);
  main.curve.arcLengthDivisions = K * 2; main.curve.updateArcLengths();
  for (let k = 1; k < K; k++) {
    const p = main.curve.getPointAt(k / K), tan = main.curve.getTangentAt(k / K), side = k % 2 ? 1 : -1;
    const dir = tan.clone().multiplyScalar(0.7).add(new V(-tan.y, tan.x, 0).multiplyScalar(side * 0.85));
    leaves.push({ p, q: aim(dir, new V((rnd() - 0.5) * 0.9, 0.3 + (rnd() - 0.5) * 0.6, 1)), size: em * (0.2 + 0.15 * rnd()), t: at(p.y) });
    if (k % 23 === 11) flowers.push({ p: p.clone().add(new V(p.x > 0 ? -7 : 7, 0, 9)), q: aim(new V(1, rnd() - 0.5, 0), new V(p.x > 0 ? -0.35 : 0.35, 0.25, 1)), size: em * (0.13 + 0.05 * rnd()), t: at(p.y) + 0.02 });
  }
  const uniforms = { ...stage.shared, uGrow: grow, uFade: { value: 1 }, uEm: { value: em * 0.7 } };
  const parts: [THREE.BufferGeometry, string, string][] = [[main.g, G.STEM_VERT, G.STEM_FRAG], [instanced(stage.leaf, leaves, rnd), G.LEAF_VERT, G.LEAF_FRAG]];
  if (flowers.length) parts.push([instanced(stage.flower, flowers, rnd), G.FLOWER_VERT, G.FLOWER_FRAG]);
  for (const [g, v, f] of parts) {
    const m = new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.layers.enable(1); mesh.renderOrder = 1; into.add(mesh); junk.push(g, m);
  }
  return () => { junk.forEach(j => j.dispose()); into.clear(); };
}

/** Points that hug one edge, then cross to the other between bands. */
export function edgeRoute(W: number, start: THREE.Vector3[], bands: [number, number][]) {
  const edge = W < 760 ? W / 2 - 9 : Math.min(W / 2 - 46, 640), pts = [...start];
  bands.forEach(([top, end], i) => {
    const side = i % 2 ? -1 : 1, n = Math.max(2, Math.round((end - top) / 130));
    for (let k = 0; k <= n; k++) pts.push(new THREE.Vector3(side * (edge - 4 + Math.sin(k * 2.1 + i) * 7), -(top + (end - top) * k / n), Math.cos(k * 1.7 + i) * 16));
  });
  return pts;
}
