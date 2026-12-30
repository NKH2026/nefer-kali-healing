import * as THREE from 'three';

/*
 * Turns a character into a small "relief map" the letter shader can light:
 *   R  signed distance to the outline (em, positive inside)
 *   G  squared balloon height (em²)
 *   BA slope of the balloon surface
 * The balloon is the solution of ∇²u = -1 inside the outline, which is the
 * shape a soap film takes: smooth everywhere, with no creases along strokes.
 */
export const FONT = 'Cormorant Garamond';
const FACE = (px: number) => `700 ${px}px "${FONT}"`;
const FULLER = 0.032; // em added around the site's display face so it has room for liquid
export const CELL = 1.7; // cell width in em
const S = 288;
const PX = S / CELL;
const INF = 1e20;

const cache = new Map<string, THREE.DataTexture>();
const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true })!; };
let ctx: CanvasRenderingContext2D | null = null;

export const loadFont = () => document.fonts.load(FACE(100)).catch(() => undefined);

/** Position of each character's advance box, in em, kerning included. */
export function measure(text: string) {
  ctx ??= canvas();
  ctx.font = FACE(100);
  const w = (t: string) => ctx!.measureText(t).width / 100 + FULLER * 0.75 * t.length;
  return { width: w(text), chars: Array.from(text).map((c, i, a) => {
    const adv = w(c), end = w(a.slice(0, i + 1).join(''));
    return { c, x: end - adv / 2 };
  }) };
}

function edt(grid: Float64Array) {
  const f = new Float64Array(S), v = new Int16Array(S), z = new Float64Array(S + 1);
  const pass = (o: number, st: number) => {
    for (let q = 0; q < S; q++) f[q] = grid[o + q * st];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < S; q++) {
      let s = 0;
      do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < S; q++) { while (z[k + 1] < q) k++; const r = v[k]; grid[o + q * st] = f[r] + (q - r) * (q - r); }
  };
  for (let x = 0; x < S; x++) pass(x, S);
  for (let y = 0; y < S; y++) pass(y * S, 1);
}

export function glyph(c: string): THREE.DataTexture {
  const hit = cache.get(c);
  if (hit) return hit;
  ctx ??= canvas();
  ctx.clearRect(0, 0, S, S);
  ctx.font = FACE(PX);
  ctx.fillStyle = '#000';
  const adv = ctx.measureText(c).width;
  ctx.fillText(c, S / 2 - adv / 2, S / 2 + PX * 0.24);
  ctx.lineWidth = FULLER * PX; ctx.lineJoin = 'round';
  ctx.strokeText(c, S / 2 - adv / 2, S / 2 + PX * 0.24);
  const a = ctx.getImageData(0, 0, S, S).data;
  const out = new Float64Array(S * S), inn = new Float64Array(S * S), u = new Float32Array(S * S);
  const inside: number[] = [];
  for (let i = 0; i < S * S; i++) {
    const v = a[i * 4 + 3] / 255;
    if (v >= 1) { out[i] = 0; inn[i] = INF; } else if (v <= 0) { out[i] = INF; inn[i] = 0; } else {
      const d = 0.5 - v; out[i] = d > 0 ? d * d : 0; inn[i] = d < 0 ? d * d : 0;
    }
    if (v > 0.5) inside.push(i);
  }
  edt(out); edt(inn);
  for (let it = 0; it < 130; it++) for (const i of inside) u[i] += 1.86 * ((u[i - 1] + u[i + 1] + u[i - S] + u[i + S] + 1) / 4 - u[i]);

  const H = THREE.DataUtils.toHalfFloat, data = new Uint16Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, o = ((S - 1 - y) * S + x) * 4; // flip so v runs upward
    const e = x < 1 || y < 1 || x > S - 2 || y > S - 2;
    data[o] = H((Math.sqrt(inn[i]) - Math.sqrt(out[i])) / PX);
    data[o + 1] = H((2 * u[i]) / (PX * PX));
    data[o + 2] = H(e ? 0 : (u[i + 1] - u[i - 1]) / 2 / PX);
    data[o + 3] = H(e ? 0 : (u[i - S] - u[i + S]) / 2 / PX);
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  cache.set(c, t);
  return t;
}

export function disposeGlyphs() { cache.forEach(t => t.dispose()); cache.clear(); }
