/* All colours are display values: the renderer writes them unchanged. */
export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime; uniform vec2 uRes; uniform sampler2D uNoise;
const vec3 INK=vec3(.02), GOLD=vec3(.85,.675,.235), BRONZE=vec3(.38,.25,.075), UMBER=vec3(.13,.085,.03), PALE=vec3(.98,.88,.6), IVORY=vec3(1.,.975,.92);
float n2(vec2 p){return texture(uNoise,p/64.).r;}
float fbm(vec2 p){return n2(p)*.55+n2(p*2.1+7.3)*.28+n2(p*4.3+3.1)*.17;}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
/* molten gold: slow, with fine bright seams */
vec3 liquid(vec2 p,float t){
  vec2 q=vec2(fbm(p*1.1+vec2(0.,-t*.3)),fbm(p*1.1+vec2(5.2,t*.2))); float f=fbm(p+3.*q+vec2(0.,-t*.1));
  vec3 c=mix(BRONZE,GOLD,smoothstep(.34,.52,f)); c=mix(c,PALE,smoothstep(.56,.74,f));
  c+=.22*smoothstep(.05,0.,abs(fract(f*5.)-.5))*PALE; return c;
}`;

export const LETTER_VERT = /* glsl */ `
uniform float uCell; varying vec2 vUv; varying vec3 vView; varying float vEm; varying vec2 vLocal; uniform vec2 uAt;
void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); vView=v.xyz; vEm=length(modelViewMatrix[0].xyz)/uCell;
  vLocal=uAt+(uv-.5)*uCell; gl_Position=projectionMatrix*v; }`;

export const LETTER_HEAD = COMMON + /* glsl */ `
uniform sampler2D uMap; uniform float uCell,uAlpha,uSeed; varying vec2 vUv; varying vec3 vView; varying float vEm; varying vec2 vLocal;
uniform mat4 projectionMatrix;
void depthAt(float z){ vec4 c=projectionMatrix*vec4(vView.xy,vView.z+z,1.); gl_FragDepth=c.z/c.w*.5+.5; }
`;

/* The 70s block side of each letter: four stacked colour bands, plus a soft shadow. */
export const BLOCK_FRAG = LETTER_HEAD + /* glsl */ `
void main(){
  vec2 dir=vec2(.022,-.062)/uCell; float aa=1.2/vEm; float a=0.,at=1.;
  for(int i=1;i<=16;i++){ float k=float(i)/16.; float s=smoothstep(-aa,aa,texture(uMap,vUv-dir*k).r+.006); if(s>.01&&a<.99){ if(a<=0.) at=k; a=max(a,s);} }
  float sh=smoothstep(-.16,.05,texture(uMap,vUv-dir*2.2).r)*.7;
  if(max(a,sh)*uAlpha<.01) discard;
  vec3 c=mix(vec3(.42,.29,.09),vec3(.1,.065,.02),at);
  float al=a+(1.-a)*sh; gl_FragColor=vec4(mix(INK*.3,c,a/max(al,.001)),al*uAlpha);
  depthAt(-(.02+.16*at)*vEm);
}`;

/* The front of each letter: an inflated glass balloon with liquid and plants inside. */
export const FACE_FRAG = LETTER_HEAD + /* glsl */ `
uniform float uFill,uGoldOnly; uniform sampler2D uShadow; uniform vec3 uRing;
float leaf(vec2 p,float l,float w){ float x=p.x/l; if(x<0.||x>1.) return 0.; float e=w*sin(3.1416*pow(x,.72)); return smoothstep(.006,-.003,abs(p.y)-e); }
/* one plant per column: a swaying stem with paired leaves that unfurl as the liquid climbs */
vec2 plants(vec2 p,float grow){
  float cw=.27,id=floor(p.x/cw),hit=0.,vein=0.;
  for(float o=-1.;o<=1.;o++){ float k=id+o,r=h21(vec2(k,uSeed>0.?3.:3.)); float cx=(k+.5+.25*(r-.5))*cw;
    float sw=.03*sin(p.y*5.+uTime*1.1+r*20.)*(p.y+.6); float x=p.x-cx-sw; float top=grow*1.7-.75;
    float st=smoothstep(.009,.003,abs(x))*step(p.y,top); hit=max(hit,st);
    float ly=(p.y+r*.115)/.115; for(float j=-1.;j<=0.;j++){ float n=floor(ly)+j; float y0=n*.115-r*.115; float g=smoothstep(0.,.3,top-y0); if(g<=0.) continue;
      float sd=mod(n,2.)<.5?1.:-1.; vec2 q=vec2(x*sd,p.y-y0); q=rot(.72+.12*sin(uTime*1.4+n+r*9.))*q; q=vec2(q.x,q.y);
      float L=.15*g; float m=leaf(q,L,.036*g); hit=max(hit,m); vein=max(vein,m*smoothstep(.006,.001,abs(q.y))); } }
  return vec2(hit,vein);
}
void main(){
  vec4 m=texture(uMap,vUv); float aa=.75/vEm; float cov=smoothstep(-aa,aa,m.r); if(cov*uAlpha<.01) discard;
  float h=sqrt(max(m.g,0.)); vec3 N=normalize(vec3(-m.ba,h+.035)); float edge=1.-N.z;
  vec2 p=vLocal, rp=p-N.xy*.1;
  /* liquid surface, tilting and rippling as it climbs */
  float lvl=mix(-.62,.95,uFill), wob=(1.1-uFill*.75)*.06;
  float surf=lvl+wob*sin(p.x*6.+uTime*3.2)+wob*.6*sin(p.x*11.-uTime*4.1);
  float wet=smoothstep(aa*1.5,-aa*1.5,vLocal.y-surf);
  vec3 L=normalize(vec3(-.45,.75,.62)); float dif=clamp(dot(N,L)*.5+.5,0.,1.);
  vec3 gold=liquid(rp*1.5,uTime*.5); float iv=fbm(rp*2.4+uTime*.1);
  vec3 liq=mix(mix(gold,GOLD*1.08,.35),mix(vec3(.84,.77,.62),IVORY,smoothstep(.3,.55,iv)),uGoldOnly);
  if(uGoldOnly<.5){ vec2 pl=plants(p-N.xy*.012,uFill); vec3 lf=mix(vec3(.1,.2,.09),vec3(.24,.33,.12),smoothstep(-.3,.4,rp.y)); lf=mix(lf,PALE,pl.y*.6); liq=mix(liq,lf,pl.x*.72); }
  liq*=mix(.62,1.12,dif); liq*=mix(1.,.62,smoothstep(.55,1.,edge));
  liq+=GOLD*.2*pow(clamp(dot(N,normalize(vec3(.35,-.75,.45))),0.,1.),3.);
  liq+=IVORY*.8*smoothstep(.03,0.,abs(vLocal.y-surf))*step(uFill,.98);
  vec3 air=mix(vec3(.2,.16,.09),vec3(.83,.69,.32),pow(edge,1.2));
  vec3 c=mix(air,liq,wet); float a=mix(.62+.38*edge,1.,wet);
  /* glass highlights: a soft window, a hot spot and a lilac rim */
  vec3 R=reflect(vec3(0.,0.,-1.),N);
  float win=smoothstep(.3,.42,R.y)*smoothstep(.93,.8,R.y)*smoothstep(-.62,-.42,R.x)*smoothstep(.5,.3,R.x);
  float hot=pow(clamp(dot(R,normalize(vec3(-.5,.72,.5))),0.,1.),60.);
  float hi=win*.42+hot*.9; hi*=mix(.8,.45,uGoldOnly); c+=hi*IVORY; a=max(a,min(1.,hi));
  /* shadow cast by vines that pass in front */
  vec2 suv=gl_FragCoord.xy/uRes; vec2 px=vec2(1.)/uRes; float s=0.,myz=(vView.z+h*vEm);
  for(int i=0;i<6;i++){ float an=float(i)*1.047; vec2 o=vec2(-.045,.085)*vEm*uRing.z*px+vec2(cos(an),sin(an))*.026*vEm*uRing.z*px; float z=(texture(uShadow,suv+o).r-.5)*600.-1400.; s+=smoothstep(1.,14.,z-myz); }
  c*=1.-.62*s/6.;
  c=mix(c,mix(PALE,IVORY,uGoldOnly),smoothstep(aa*2.2,aa*.8,m.r)*.6);
  gl_FragColor=vec4(c,cov*a*uAlpha); depthAt(h*vEm);
}`;

export const SWAY = /* glsl */ `
uniform float uTime,uGrow,uEm,uFade; uniform vec2 uKick;
vec3 sway(vec3 p){ float t=uTime; p.x+=uEm*.022*sin(t*.9+p.y/uEm*2.3+p.x/uEm); p.y+=uEm*.028*sin(t*1.15+p.x/uEm*1.7); p.z+=uEm*.03*sin(t*.8+p.x/uEm*2.1); return p; }`;
export const PLANT_FRAG = COMMON + /* glsl */ `
uniform float uMask; varying vec3 vN; varying vec3 vV; 
vec3 lit(vec3 alb,float gloss){ vec3 N=normalize(vN); if(N.z<0.) N=-N; vec3 L=normalize(vec3(-.45,.75,.62)); float d=clamp(dot(N,L),0.,1.); vec3 H=normalize(L+vec3(0.,0.,1.));
  vec3 c=alb*(.34+.86*d); c+=alb*vec3(.6,.7,.3)*.25*clamp(dot(-N,L),0.,1.); c+=PALE*pow(clamp(dot(N,H),0.,1.),30.)*gloss*.7; c+=GOLD*pow(1.-abs(N.z),2.5)*.25; return c; }
void outc(vec3 c){ if(uMask>.5) gl_FragColor=vec4(vec3((vV.z+1400.)/600.+.5),1.); else gl_FragColor=vec4(c*mix(.5,1.08,smoothstep(-1580.,-1385.,vV.z)),1.); }`;

export const STEM_VERT = SWAY + /* glsl */ `
attribute vec3 aCenter; attribute float aT; attribute float aR; varying vec3 vN; varying vec3 vV; varying float vT; varying vec2 vS;
void main(){ float g=uGrow*uFade; float r=aR*smoothstep(g,g-.1,aT); vec3 p=sway(aCenter)+normal*r; vT=aT; vS=uv; vN=normalMatrix*normal; vec4 v=modelViewMatrix*vec4(p,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`;
export const STEM_FRAG = PLANT_FRAG + /* glsl */ `
uniform float uGrow,uFade; varying float vT; varying vec2 vS;
void main(){ if(vT>uGrow*uFade) discard; float tw=sin(vS.y*6.283*2.+vS.x*150.); vec3 a=mix(vec3(.3,.21,.07),vec3(.78,.62,.24),.5+.5*tw); outc(lit(a,.6)); }`;

export const LEAF_VERT = SWAY + /* glsl */ `
attribute vec3 iPos; attribute vec4 iQuat; attribute vec4 iInfo; varying vec3 vN; varying vec3 vV; varying vec2 vL; varying float vHue;
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
float back(float x){ float c=1.9; x=clamp(x,0.,1.)-1.; return 1.+x*x*((c+1.)*x+c); }
void main(){ float g=back((uGrow*uFade-iInfo.y)/.13)*step(iInfo.y,uGrow*uFade); float fl=sin(uTime*1.7+iInfo.z*20.)*.13+(1.-clamp(g,0.,1.))*1.7;
  vec3 p=position; float c=cos(fl*p.x),s=sin(fl*p.x); p=vec3(p.x,p.y,p.z*c-p.x*s*.55); vec3 n=normal;
  vec3 w=sway(iPos)+qr(iQuat,p*iInfo.x*g); vN=normalMatrix*qr(iQuat,n); vL=uv; vHue=iInfo.w; vec4 v=modelViewMatrix*vec4(w,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`;
export const LEAF_FRAG = PLANT_FRAG + /* glsl */ `
varying vec2 vL; varying float vHue;
void main(){ float x=vL.x,y=abs(vL.y); vec3 a=mix(vec3(.07,.16,.08),vec3(.27,.4,.17),smoothstep(0.,1.,x)); a=mix(a,mix(vec3(.05,.17,.14),vec3(.2,.38,.28),x),step(.6,vHue)); a=mix(a,mix(vec3(.3,.22,.07),vec3(.7,.56,.22),x),step(.84,vHue));
  float sv=abs(fract((x-y*.32)*7.)-.5); a=mix(a,a*1.45,smoothstep(.12,.02,sv)*.5*(1.-y)); a=mix(a,vec3(.85,.72,.35),smoothstep(.08,.02,y)*.8); a=mix(a,vec3(.8,.65,.28),smoothstep(.86,.97,y)*.75); outc(lit(a,.55)); }`;

export const FLOWER_VERT = SWAY + /* glsl */ `
attribute vec3 iPos; attribute vec4 iQuat; attribute vec4 iInfo; attribute vec2 aPetal; varying vec3 vN; varying vec3 vV; varying vec3 vP;
vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ float g=clamp((uGrow*uFade-iInfo.y)/.2,0.,1.); float o=1.-pow(1.-g,3.); vec3 p=position,n=normal; float inner=aPetal.y;
  if(inner<1.5){ float a=mix(1.45,mix(.28,.85,inner),o)+.06*sin(uTime*1.3+aPetal.x*3.+iInfo.z*9.); float c=cos(a),s=sin(a); p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c); n=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c); c=cos(aPetal.x); s=sin(aPetal.x); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); }
  vec3 w=sway(iPos)+qr(iQuat,p*iInfo.x*smoothstep(0.,.35,g)); vN=normalMatrix*qr(iQuat,n); vP=vec3(uv,inner); vec4 v=modelViewMatrix*vec4(w,1.); vV=v.xyz; gl_Position=projectionMatrix*v; }`;
export const FLOWER_FRAG = PLANT_FRAG + /* glsl */ `
varying vec3 vP;
void main(){ vec3 a; if(vP.z>1.5) a=mix(vec3(.95,.5,.05),vec3(1.,.9,.35),.5+.5*sin(vP.x*60.)*sin(vP.y*50.)); else { a=mix(vec3(.66,.52,.26),vec3(.97,.93,.83),smoothstep(.05,.55,vP.x)); a*=1.-.16*smoothstep(.2,.0,abs(fract(vP.y*3.)-.5)); } outc(lit(a,.35)); }`;

export const SUN_FRAG = LETTER_HEAD.replace('uniform sampler2D uMap;', '') + /* glsl */ `
uniform float uBirth;
float ln(float d,float w){ return smoothstep(w*1.6,w*.4,abs(d)); }
void main(){ vec2 p=(vUv-.5)*2.; float r=length(p),an=atan(p.y,p.x); float R=.4,b=clamp(uBirth,0.,1.); float px=1./(vEm*uCell*.5); vec4 o=vec4(0.); float z=-.2;
  float w=max(px*.8,.0016);
  /* rings draw themselves around: 12 signs outside, 27 lunar mansions inside */
  float sweep=step(fract(an/6.2832+.25),b*1.001);
  float a1=an+uTime*.05,a2=an-uTime*.035; float t12=abs(fract(a1/6.2832*12.)-.5),t27=abs(fract(a2/6.2832*27.)-.5),t108=abs(fract(a1/6.2832*108.)-.5);
  float k=ln(r-.93,w)+ln(r-.86,w)*.6+ln(r-.7,w)*.75+ln(r-.55,w)*.35;
  k+=smoothstep(w*1.5,w*.4,(.5-t12)*6.2832/12.*r)*step(.86,r)*step(r,.93); k+=smoothstep(w*1.5,w*.4,(.5-t108)*6.2832/108.*r)*step(.86,r)*step(r,.88)*.6;
  k+=smoothstep(w*1.5,w*.4,(.5-t27)*6.2832/27.*r)*step(.66,r)*step(r,.7)*.8;
  float dots=smoothstep(.014,.014-px*2.,length(vec2((.5-t27)*6.2832/27.*r,r-.74))); k+=dots*.9;
  k=min(k,1.)*sweep*(.62+.38*sin(an*1.-uTime*.6)); o=vec4(mix(GOLD,PALE,k*.4),k*.85);
  float glow=exp(-max(r-R,0.)*6.)*.5*b*smoothstep(1.,.7,r);
  if(r<R){ float s=r/R,hz=sqrt(1.-s*s); vec3 N=vec3(p/R,hz); vec2 q=rot(uTime*.03)*(N.xy/(1.+hz*.8)); float f=fbm(q*2.6+vec2(fbm(q*3.+uTime*.06),fbm(q*3.+5.-uTime*.05))*2.2);
    vec3 c=mix(vec3(.55,.43,.13),GOLD,smoothstep(.3,.55,f)); c=mix(c,PALE,smoothstep(.55,.78,f)*.55); c*=.5+.72*clamp(dot(N,normalize(vec3(-.4,.6,.7))),0.,1.); c+=PALE*pow(1.-hz,4.)*.35;
    float e=smoothstep(R,R-px*2.,r)*b; o=mix(o,vec4(c,1.),e); z=hz*R*.5*uCell; }
  float al=o.a+(1.-o.a)*glow; if(al*uAlpha<.01) discard; gl_FragColor=vec4(mix(GOLD*.8,o.rgb,o.a/max(al,.001)),al*uAlpha); depthAt(z*vEm); }`;

/* The moon as it stands tonight: uPhase runs 0 new, .5 full, 1 new again. */
export const MOON_FRAG = LETTER_HEAD.replace('uniform sampler2D uMap;', '') + /* glsl */ `
uniform float uPhase;
void main(){ vec2 p=(vUv-.5)*2.; float r=length(p),R=.66,px=2./(vEm*uCell); vec4 o=vec4(0.);
  float an=atan(p.y,p.x)-uTime*.02; float w=max(px*.8,.0018); float tk=abs(fract(an/6.2832*28.)-.5);
  float k=smoothstep(w*1.6,w*.4,abs(r-.9))+smoothstep(w*1.5,w*.4,(.5-tk)*6.2832/28.*r)*step(.9,r)*step(r,.95); o=vec4(mix(GOLD,PALE,.3),min(k,1.)*.6);
  float ph=uPhase*6.2832; vec3 L=normalize(vec3(sin(ph),.12,-cos(ph)));
  float glow=exp(-max(r-R,0.)*7.)*.28*(.5-.5*cos(ph))*smoothstep(1.,.75,r);
  if(r<R){ vec2 s=p/R; float z=sqrt(1.-dot(s,s)); vec3 N=vec3(s,z); vec2 q=s/(1.+z*.7);
    float seas=smoothstep(.42,.62,fbm(q*2.1+3.7)); float fine=fbm(q*9.+1.3); float cr=0.;
    for(float i=1.;i<4.;i++){ vec2 g=q*(3.+i*3.2)+i*5.1,id=floor(g),f=fract(g)-.5; float h=h21(id+i); vec2 c=(vec2(h21(id+2.),h21(id+7.))-.5)*.4; float d=length(f-c),rr=.1+.2*h; vec2 dirc=(f-c)/max(d,.001); cr+=step(.45,h)*dot(dirc,L.xy)*smoothstep(rr,rr*.7,d)*smoothstep(rr*.2,rr*.8,d)*.5; }
    float lit=smoothstep(-.06,.3,dot(N,L)-cr*.25+(fine-.5)*.12);
    vec3 c=mix(vec3(.93,.88,.76),vec3(.6,.55,.45),seas*.75)*(.8+.4*fine)*(1.+cr*.5); c=c*lit+vec3(.05,.045,.05)*(.6+fine*.6);
    o=mix(o,vec4(c,1.),smoothstep(R,R-px*2.,r)); }
  float al=o.a+(1.-o.a)*glow; if(al<.01) discard; gl_FragColor=vec4(mix(IVORY*.8,o.rgb,o.a/max(al,.001)),al); depthAt(-.1*vEm); }`;

export const SKY_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,.9999,1.); }`;
export const SKY_FRAG = COMMON + /* glsl */ `
varying vec2 vUv; uniform vec2 uSun; uniform vec3 uRing,uTintA,uTintB; uniform float uRingT;
void main(){ vec2 px=gl_FragCoord.xy/uRing.z; vec2 res=uRes/uRing.z; vec2 p=(px-res*.5)/min(res.x,700.); float t=uTime*.03;
  float rd=length(px-uRing.xy),wv=rd-uRingT*900.; float bump=exp(-wv*wv/3500.)*step(.001,uRingT)*exp(-uRingT*1.8);
  float f=fbm(p*1.6+vec2(fbm(p*1.8+t),fbm(p*1.8-t))*2.); vec3 c=vec3(.035); c+=mix(uTintB,uTintA,smoothstep(.05,.95,vUv.y+(f-.5)*.5))*(.55+.75*f);
  float d=length(px-uSun)/min(res.x,700.); c+=GOLD*exp(-d*3.6)*.16;
  /* one vast, faint ring turning behind everything */
  vec2 h=px-res*vec2(.5,.46); float hr=length(h)/min(res.x,700.),ha=atan(h.y,h.x)+uTime*.02,lw=.9/min(res.x,700.); float tk=abs(fract(ha/6.2832*12.)-.5);
  float g=smoothstep(lw*1.5,0.,abs(hr-.62))+smoothstep(lw*1.5,0.,abs(hr-.57))*.6+smoothstep(lw*1.5,0.,(.5-tk)*6.2832/12.*hr)*step(hr,.62)*step(.2,hr)*.45; c+=GOLD*g*.1;
  for(float k=0.;k<3.;k++){ vec2 sp=px/(20.+k*17.)+vec2(uTime*.006*(k+1.),k*7.); vec2 id=floor(sp),fr=fract(sp)-.5; float r=h21(id+k*31.); vec2 v=(fr-(vec2(h21(id+3.),h21(id+8.))-.5)*.8)*(20.+k*17.); float tw=.45+.55*sin(uTime*(.6+r*1.6)+r*40.); c+=step(.72,r)*tw*smoothstep(1.1+k*.25,.2,length(v))*.8; }
  c+=bump*GOLD*.45; c*=1.-.5*dot(vUv-.5,vUv-.5); c+=(h21(gl_FragCoord.xy)-.5)*.012; gl_FragColor=vec4(c,1.); }`;

/* Tap transition: a wave of liquid floods out from the finger, then opens onto the next question. */
export const FLOOD_FRAG = COMMON + /* glsl */ `
varying vec2 vUv; uniform vec3 uRing; uniform float uFlood;
void main(){ vec2 px=gl_FragCoord.xy/uRing.z; vec2 res=uRes/uRing.z; float M=length(res)*1.05; vec2 v=px-uRing.xy; float a=atan(v.y,v.x);
  float wob=.05*sin(a*3.+uTime*1.6)+.03*sin(a*5.-uTime*2.)+.012*sin(a*11.+uTime); float d=length(v)/M; float inr=uFlood*1.25-.08; float e=d-wob*smoothstep(0.,.25,uFlood)*(.4+d)-inr; vec2 c0=px-res*.5; float a2=atan(c0.y,c0.x); float d2=length(c0)/M; float op=(uFlood-1.)*1.1; float e2=d2-(.05*sin(a2*6.+uTime*3.)+.03*sin(a2*10.-uTime*2.))*smoothstep(1.,1.3,uFlood)-op;
  float al=smoothstep(.004,-.004,e)*(uFlood>1.?smoothstep(-.004,.004,e2):1.); if(al<.01||uFlood<=0.||uFlood>=2.) discard;
  vec2 v2=rot(.6)*(px/min(res.x,700.))*3.2; for(float i=1.;i<5.;i++) v2+=vec2(sin(v2.y*1.25*i*.8+uTime*.9+i),cos(v2.x*1.15*i*.8-uTime*.7+i*2.))/(i*.95);
  float fold=.5+.5*sin(v2.x*1.9+v2.y*1.3); float fine=.5+.5*sin((v2.x-v2.y)*7.); vec3 c=mix(vec3(.045,.03,.01),BRONZE,smoothstep(.1,.85,fold)); c=mix(c,GOLD,smoothstep(.55,1.,fold)*.8); c+=PALE*pow(fold,14.)*.5; c*=.9+.14*fine; float rim=max(smoothstep(-.09,0.,e),uFlood>1.?smoothstep(.09,0.,e2):0.); c=mix(c,PALE,rim*rim*.9); gl_FragColor=vec4(c,al); }`;
