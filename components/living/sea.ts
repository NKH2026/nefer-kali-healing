import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Flora, sheet } from '../quiz/scene';
import * as G from '../quiz/shaders';

/*
 * The ocean version of the living titles, used on the sea moss pages.
 * Vines become golden, purple and green sea moss, flowers become shells and starfish,
 * the gold letters hold moving seawater, and the night sky becomes sunlit water.
 */

/** Swap a piece of a shared shader, and say so loudly if that piece was ever renamed. */
function swap(s: string, ...pairs: [string, string][]) {
  for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(`Ocean look: "${a.slice(0, 40)}" is no longer in the shared shader.`); s = s.replace(a, () => b); }
  return s;
}

// Slower and wider than a breeze, and shared by stems and fronds so they never come apart.
const DRIFT = swap(G.SWAY,
  ['p.x+=uEm*.022*sin(t*.9+p.y/uEm*2.3+p.x/uEm)', 'p.x+=uEm*.05*sin(t*.7+p.y/uEm*1.9+p.x/uEm*.6)'],
  ['p.y+=uEm*.028*sin(t*1.15+p.x/uEm*1.7)', 'p.y+=uEm*.042*sin(t*.8+p.x/uEm*1.3)']);
const drift = (v: string) => swap(v, [G.SWAY, DRIFT]);

const FROND_FRAG = G.PLANT_FRAG + /* glsl */ `
varying vec2 vL; varying float vHue;
void main(){ float x=clamp(vL.x,0.,1.),y=abs(vL.y); vec3 lo=vec3(.26,.17,.03),hi=vec3(.93,.72,.26);
  if(vHue>.34){ lo=vec3(.2,.05,.2); hi=vec3(.72,.36,.66); } if(vHue>.64){ lo=vec3(.03,.2,.14); hi=vec3(.32,.66,.42); }
  vec3 a=mix(lo,hi,smoothstep(0.,1.,x*.8+y*.35)); a=mix(a,hi*1.25,smoothstep(.1,.02,y)*.45); a=mix(a,hi*1.2,smoothstep(.84,.98,y)*.55);
  if(vL.x>1.5) a=hi*1.15; outc(lit(a,.9)); }`;
const STALK_FRAG = swap(G.STEM_FRAG, ['mix(vec3(.3,.21,.07),vec3(.78,.62,.24),.5+.5*tw)', 'mix(vec3(.16,.2,.09),vec3(.6,.56,.26),.5+.5*tw)']);

/* aPetal.y picks the creature: 2 shell, 3 starfish. Each spot shows only one of them. */
const FIND_VERT = DRIFT + /* glsl */ `
attribute vec3 iPos; attribute vec4 iQuat; attribute vec4 iInfo; attribute vec2 aPetal; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vHue;
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ float g=clamp((uGrow*uFade-iInfo.y)/.2,0.,1.); float o=1.-pow(1.-g,3.); float star=step(.55,iInfo.z); float mine=step(abs(aPetal.y-2.-star),.1);
  float r=.35*sin(uTime*.5+iInfo.z*9.)*(.3+star)+(1.-o)*3.,c=cos(r),s=sin(r); vec3 p=position,n=normal; p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);
  vec3 w=sway(iPos)+qr(iQuat,p*iInfo.x*1.5*o*mine); vN=normalMatrix*qr(iQuat,n); vP=vec3(uv,aPetal.y); vHue=iInfo.w; vec4 v=modelViewMatrix*vec4(w,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`;
const FIND_FRAG = G.PLANT_FRAG + /* glsl */ `
varying vec3 vP; varying float vHue;
void main(){ vec3 a; if(vP.x>1.5) a=vec3(1.,.97,.92);
  else if(vP.z<2.5){ a=mix(vec3(.82,.5,.42),vec3(1.,.9,.8),smoothstep(0.,.9,vP.x)); a=mix(a,vec3(.9,.62,.52),.5*smoothstep(.1,.0,abs(fract(vP.x*4.)-.5))); a*=.84+.2*cos(vP.y*28.); }
  else { a=mix(vec3(.96,.55,.25),vec3(.82,.3,.2),smoothstep(.2,1.,vP.x)); a=mix(a,vec3(1.,.86,.6),smoothstep(.25,.05,length(fract(vec2(vP.x*7.,vP.y*20.))-.5))*.7); }
  outc(lit(a,.6)); }`;

/** A long ruffled frond with a small air bubble where it joins the stalk. */
function frondGeometry() {
  const blade = sheet(20, 6, (u, v) => {
    const w = 0.03 + 0.17 * Math.sin(Math.PI * Math.pow(u, 0.8) * 0.94), ruffle = Math.sin(u * 17 + v * 1.4);
    return [u * 1.45, v * w * (1 + 0.16 * ruffle), 0.09 * ruffle * Math.abs(v) + 0.16 * Math.sin(u * 4) - 0.1 * u];
  });
  const ball = new THREE.SphereGeometry(0.07, 8, 6); ball.translate(0.09, 0.06, 0.05);
  const uv = ball.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 2, 0);
  return mergeGeometries([blade, ball])!;
}
function findGeometry() {
  const tag = (g: THREE.BufferGeometry, kind: number, plain = false) => {
    const n = g.attributes.position.count, p = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 2 + 1] = kind; if (plain) g.attributes.uv.setXY(i, 2, 0); }
    g.setAttribute('aPetal', new THREE.BufferAttribute(p, 2)); return g;
  };
  const shell = sheet(10, 36, (u, v) => {
    const a = v * 1.2, rib = Math.cos(v * 28), r = u * (0.98 - 0.16 * v * v + 0.035 * rib * u);
    return [Math.sin(a) * r, Math.cos(a) * r - 0.45, 0.34 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.06)) * (1 - 0.35 * v * v) + 0.03 * rib * u];
  });
  const hinge = new THREE.SphereGeometry(0.2, 10, 6); hinge.scale(1.25, 0.5, 0.55); hinge.translate(0, -0.47, 0.04);
  const pearl = new THREE.SphereGeometry(0.13, 12, 8); pearl.translate(0.1, -0.3, 0.3);
  const star = sheet(8, 60, (u, v) => {
    const a = v * Math.PI, arm = Math.pow(Math.abs(Math.cos(a * 2.5)), 1.5), r = u * (0.3 + 0.62 * arm);
    return [Math.sin(a) * r, Math.cos(a) * r, 0.2 * (1 - u * u) + 0.05 * arm * (1 - u)];
  });
  return mergeGeometries([tag(shell, 2), tag(hinge, 2), tag(pearl, 2, true), tag(star, 3)])!;
}

/* Gold above the waterline, clear turquoise sea below it, with light and small bubbles moving through. */
const SEA_FACE = swap(G.FACE_FRAG,
  ['float lvl=mix(-.62,.95,uFill), wob=(1.1-uFill*.75)*.06;', 'float lvl=mix(-.62,.1,uFill), wob=.03;'],
  ['vec3 liq=mix(mix(gold,GOLD*1.08,.35),mix(vec3(.84,.77,.62),IVORY,smoothstep(.3,.55,iv)),uGoldOnly);', /* glsl */ `
  vec3 liq=mix(vec3(.01,.2,.3),vec3(.12,.7,.7),smoothstep(-.42,.16,rp.y+.3*(iv-.5)));
  float cz=fbm(rp*2.2+vec2(uTime*.16,-uTime*.1)+.6*fbm(rp*3.-uTime*.12)); liq+=vec3(.35,.62,.55)*smoothstep(.13,.0,abs(fract(cz*3.5)-.5))*.55;
  for(float k=0.;k<2.;k++){ vec2 g=vec2(p.x/(.13+k*.06)+.25*sin(p.y*9.+uTime+k*3.),(p.y-uTime*(.09+k*.05))/(.2+k*.07)); vec2 id=floor(g); float r=h21(id+k*17.); float d=length((fract(g)-.5)*vec2(.13+k*.06,.2+k*.07)); float R=.012+.014*r; liq+=step(.55,r)*(smoothstep(.006,.0,abs(d-R))*.55+smoothstep(R,0.,d)*.12)*vec3(.85,1.,1.); }`],
  ['if(uGoldOnly<.5){', 'if(false){'],
  ['*step(uFill,.98);', ';'],
  ['vec3 air=mix(vec3(.2,.16,.09),vec3(.83,.69,.32),pow(edge,1.2));', 'vec3 air=mix(gold,GOLD*1.08,.35)*mix(.62,1.12,dif)*mix(1.,.62,smoothstep(.55,1.,edge));'],
  ['float a=mix(.62+.38*edge,1.,wet);', 'float a=1.;']);

/* Looking up through the water: sunbeams, rising bubbles and a few small fish passing by. */
export const SEA_SKY = G.COMMON + /* glsl */ `
varying vec2 vUv; uniform vec2 uSun; uniform vec3 uRing,uTintA,uTintB;
void main(){ vec2 px=gl_FragCoord.xy/uRing.z,res=uRes/uRing.z; float m=min(res.x,700.); vec2 p=(px-res*.5)/m; float t=uTime;
  float f=fbm(p*1.5+vec2(fbm(p*1.7+t*.03),fbm(p*1.7-t*.03))*1.6); vec3 c=mix(vec3(.006,.035,.06),vec3(.015,.17,.22),smoothstep(-.1,1.1,vUv.y+(f-.5)*.4)); c+=uTintA*.25*f;
  /* sunbeams fan out from above */
  vec2 q=vec2(p.x-.12,(px.y-res.y)/m-.55); float an=q.x/-q.y; float ray=n2(vec2(an*9.+t*.07,t*.05))*.6+n2(vec2(an*21.-t*.09,3.+t*.04))*.4;
  c+=vec3(.2,.5,.5)*smoothstep(.48,.85,ray)*smoothstep(.1,1.,vUv.y)*.42;
  /* rippling net of light near the surface */
  float w=fbm(p*3.4+vec2(t*.07,t*.05)+.7*fbm(p*4.-t*.06)); c+=vec3(.2,.45,.43)*smoothstep(.1,.0,abs(fract(w*4.)-.5))*smoothstep(.45,1.05,vUv.y)*.2;
  for(float k=0.;k<5.;k++){ float r=h21(vec2(k,4.)),dir=r>.5?1.:-1.,s=9.+10.*h21(vec2(k,9.)); float x=fract(r*7.+t*(.006+.007*r)); x=dir>0.?x:1.-x;
    vec2 at=vec2((x*1.2-.1)*res.x,res.y*(.16+.66*h21(vec2(k,2.)))+10.*sin(t*.5+k*2.)); vec2 b=(px-at)/s; b.x*=dir; b.y+=.14*sin(b.x*2.2+t*5.+k)*clamp(.9-b.x,0.,2.);
    float body=smoothstep(1.,.86,length(b*vec2(.8,2.3))),tail=smoothstep(.1,-.02,abs(b.y)-(-b.x-.95)*.75)*step(-1.9,b.x)*step(b.x,-.95); float eye=smoothstep(.16,.06,length(b-vec2(.72,.08)));
    c=mix(c,mix(vec3(.12,.36,.4),vec3(.62,.58,.32),smoothstep(-.1,.3,b.y)),max(body,tail)*.55); c=mix(c,vec3(.01,.05,.07),eye*.8); }
  for(float k=0.;k<3.;k++){ float cell=70.+k*48.; vec2 g=vec2(px.x/cell+k*7.3,px.y/cell-t*(.16-.03*k)); vec2 id=floor(g); float r=h21(id+k*31.); float R=(2.+6.*h21(id+5.))*(.7+k*.35);
    vec2 v=(fract(g)-.5-(vec2(h21(id+3.),h21(id+8.))-.5)*.5)*cell; v.x+=5.*sin(t*1.3+r*30.); float d=length(v),on=step(.66,r);
    c+=on*vec3(.55,.85,.85)*(smoothstep(1.5,0.,abs(d-R))*.38+smoothstep(R,0.,d)*.05+smoothstep(R*.35,0.,length(v-vec2(-R*.35,R*.4)))*.5); }
  c+=GOLD*exp(-length(px-uSun)/m*3.6)*.16; c*=1.-.45*dot(vUv-.5,vUv-.5); c+=(h21(gl_FragCoord.xy)-.5)*.012; gl_FragColor=vec4(c,1.); }`;

export const seaFlora = (): Flora => ({
  leaf: frondGeometry(), flower: findGeometry(), face: SEA_FACE,
  stemVert: drift(G.STEM_VERT), stemFrag: STALK_FRAG, leafVert: drift(G.LEAF_VERT), leafFrag: FROND_FRAG, flowerVert: FIND_VERT, flowerFrag: FIND_FRAG,
});
