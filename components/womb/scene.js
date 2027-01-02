// The living scene: womb, moons, Kali's hair and face, drawn with WebGL.
export function startScene(canvas,frame,S,signal,from){
const o0={antialias:true,alpha:false,powerPreference:'high-performance'},g2=canvas.getContext('webgl2',o0),gl=g2; if(!gl) return null;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const NOISE=`float h1(float n){return fract(sin(n*12.9898)*43758.5453);}float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+17.7;a*=.5;}return s;}`;
const HEAD='precision highp float;uniform float T;uniform vec3 tint;uniform vec4 V;';
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,HEAD+vs],[gl.FRAGMENT_SHADER,HEAD+NOISE+fs]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o)+s.slice(0,80));gl.attachShader(p,o)}
 gl.linkProgram(p);const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}return{p,u}}
const buf=(d,dyn)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),dyn?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);return b};
function use(P,b,attrs){gl.useProgram(P.p);gl.bindBuffer(gl.ARRAY_BUFFER,b);const st=attrs.reduce((s,a)=>s+a[1],0)*4;let o=0;for(let i=0;i<8;i++)gl.disableVertexAttribArray(i);
 for(const[n,c]of attrs){const l=gl.getAttribLocation(P.p,n);if(l>=0){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,c,gl.FLOAT,false,st,o)}o+=c*4}
 if(P.u.T)gl.uniform1f(P.u.T,time);if(P.u.tint)gl.uniform3fv(P.u.tint,cur.tint);if(P.u.V)gl.uniform4fv(P.u.V,view)}
let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},rr=(a,b)=>a+(b-a)*rnd(),mix=(a,b,t)=>a+(b-a)*t;

// ---- film finish
const post=(fs)=>prog(`attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0,1);}`,`varying vec2 u;uniform sampler2D I,B,C;uniform vec2 d;uniform vec4 k;`+fs);
const bright=post(`void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*d;c+=texture2D(I,u+o).rgb;}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.66,1.,l),1.);}`);
const blurP=post(`void main(){vec3 c=texture2D(I,u).rgb*.227;c+=(texture2D(I,u+d*1.385).rgb+texture2D(I,u-d*1.385).rgb)*.316;c+=(texture2D(I,u+d*3.231).rgb+texture2D(I,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`);
const rays=post(`void main(){vec2 v=(u-k.xy)*.055;vec2 q=u;vec3 c=vec3(0.);float w=1.;for(int i=0;i<16;i++){q-=v;c+=texture2D(I,q).rgb*w;w*=.90;}gl_FragColor=vec4(c*.085,1.);}`);
const grade=post(`uniform sampler2D G;void main(){vec2 q=u-.5;vec2 ca=q*dot(q,q)*.0022;vec3 c=vec3(texture2D(I,u+ca).r,texture2D(I,u).g,texture2D(I,u-ca).b);
vec3 gl=texture2D(B,u).rgb*.26+texture2D(C,u).rgb*.34+texture2D(G,u).rgb*.30*k.x;c=min(c,1.);c=1.-(1.-c)*(1.-min(gl,vec3(.9)));c=mix(c,c*c*(3.-2.*c),.72);c*=.97;
float l=dot(c,vec3(.25,.6,.15));c=mix(c,c*vec3(.90,.90,1.16),(1.-smoothstep(0.,.35,l))*.6);c=mix(c,c*vec3(1.07,1.,.90),smoothstep(.45,1.,l)*.7);
vec2 w=(u-k.zw)*vec2(d.x/d.y,1.);c*=mix(1.,.42,smoothstep(.34,1.05,length(w)*min(1.,d.y/d.x)*1.05)*.8);
vec3 p3=fract(vec3(gl_FragCoord.xyx)*.1031+fract(T*.37)*7.);p3+=dot(p3,p3.yzx+33.33);float g=fract((p3.x+p3.y)*p3.z)-.5;c+=g*.042*(1.-l*.6);c*=k.y;float e=smoothstep(0.,.14,u.y);gl_FragColor=vec4(mix(vec3(.0353,.0196,.0745),c,e),1.);}`);
let RT=null;const mk=(w,h)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}};
function stage(){if(RT&&RT.w===W&&RT.h===Hh)return;if(RT){for(const o of RT.all){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f)}gl.deleteFramebuffer(RT.ms);gl.deleteRenderbuffer(RT.rb)}
 const a=mk(W,Hh),q=n=>mk(Math.max(2,W/n|0),Math.max(2,Hh/n|0)),all=[a,q(4),q(4),q(12),q(12),q(6)];const rb=gl.createRenderbuffer(),ms=gl.createFramebuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,Math.min(4,gl.getParameter(gl.MAX_SAMPLES)),gl.RGBA8,W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,rb);RT={w:W,h:Hh,a,all,ms,rb}}
function pass(P,dst,texs,set){gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null);gl.viewport(0,0,dst?dst.w:W,dst?dst.h:Hh);use(P,quad,[['p',2]]);texs.forEach(([n,t],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.t);gl.uniform1i(P.u[n],i)});set&&set(P.u);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function finish(){const[a,b1,b2,c1,c2,g]=RT.all;gl.bindFramebuffer(gl.READ_FRAMEBUFFER,RT.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,a.f);gl.blitFramebuffer(0,0,W,Hh,0,0,W,Hh,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.disable(gl.BLEND);
 const D=(x,y)=>u=>gl.uniform2f(u.d,x,y),cx=base[2]*.5+.5,cy=(base[3]+.1*base[1])*.5+.5;
 pass(bright,b1,[['I',a]],D(1.2/W,1.2/Hh));pass(blurP,b2,[['I',b1]],D(1/b1.w,0));pass(blurP,b1,[['I',b2]],D(0,1/b1.h));
 pass(blurP,c1,[['I',b1]],D(1/b1.w,0));for(let i=0;i<2;i++){pass(blurP,c2,[['I',c1]],D((1+i)/c1.w,0));pass(blurP,c1,[['I',c2]],D(0,(1+i)/c1.h))}
 pass(rays,g,[['I',b1]],u=>gl.uniform4f(u.k,cx,cy,0,0));
 pass(grade,null,[['I',a],['B',b1],['C',c1],['G',g]],u=>{gl.uniform2f(u.d,W,Hh);gl.uniform4f(u.k,(.55+.45*cur.halo)*(1.+1.3*hold+1.2*flash+.6*(S.fill||0)),1,cx,cy)});gl.activeTexture(gl.TEXTURE0)}
// slow camera: nearer things move more
let base=[1,1,0,0],px=0,py=0,ax=0,ay=0,push=0;addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){px=e.clientX/innerWidth*2-1;py=1-e.clientY/innerHeight*2}},{passive:true,signal});
function layer(z,s=1){view=[base[0]*s,base[1]*s,base[2]+(ax+.35*Math.sin(time*.21))*z*base[0],base[3]+(ay+.35*Math.sin(time*.17+1.))*z*base[1]]}
// ---- night sky
const sky=prog(`attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}`,`uniform vec2 R;uniform float lit;
void main(){vec2 q=(gl_FragCoord.xy/R*2.-1.-V.zw)/V.xy;float r=length(q);float f=fbm(q*1.5+vec2(T*.008,0.)+fbm(q*2.1-T*.01));
vec3 c=vec3(.028,.014,.062);c+=vec3(.085,.04,.2)*smoothstep(.35,.85,f)*1.1;c+=tint*.20*exp(-r*r*.55)*(.55+.9*f);c+=vec3(.30,.20,.62)*.16*exp(-r*r*1.6);
for(int k=0;k<2;k++){float s=k==0?15.:31.;vec2 g=q*s,i=floor(g),d=fract(g)-.5;float a=h(i+float(k)*9.);if(a>.86){vec2 o=(vec2(h(i+3.),h(i+7.))-.5)*.7;float m=length(d-o);c+=mix(vec3(.8,.75,1.),vec3(1.,.9,.65),h(i+1.))*smoothstep(.085,.0,m)*(.5+.45*sin(T*(.5+a)+a*90.))*(k==0?.9:.5);}}
float e=smoothstep(0.,.16,gl_FragCoord.y/R.y);gl_FragColor=vec4(mix(vec3(.0353,.0196,.0745),c,e),1.);}`);
const quad=buf([-1,-1,1,-1,-1,1,1,1]);

// ---- womb, drawn as threads of light
const HW=[[.93,0],[.915,.2],[.87,.41],[.79,.57],[.66,.69],[.48,.735],[.25,.67],[0,.555],[-.25,.43],[-.5,.305],[-.7,.215],[-.85,.18],[-.98,.185],[-1.1,.15],[-1.17,.09]];
const hw=y=>{for(let i=1;i<HW.length;i++)if(y>=HW[i][0]){const[a,b]=HW[i-1],[c,d]=HW[i];const t=(a-y)/(a-c),p=HW[Math.max(0,i-2)],q=HW[Math.min(HW.length-1,i+1)],m0=i<2?(d-b)*1.3:(d-p[1])*(a-c)/(p[0]-c),m1=(q[1]-b)*(a-c)/((a-q[0])||1),t2=t*t,t3=t2*t;return Math.max(0,(2*t3-3*t2+1)*b+(t3-2*t2+t)*m0+(3*t2-2*t3)*d+(t3-t2)*m1)}return .09};
const L=[];function thread(f,n,kind,br,seed){let a=f(0);for(let i=1;i<=n;i++){const b=f(i/n);for(const[p,t]of[[a,(i-1)/n],[b,i/n]])L.push(p[0],p[1],p[2]||0,t,seed,kind,br);a=b}}
for(let i=0;i<190;i++){const th=Math.PI*(i+.5)/190,s=Math.cos(th),sd1=rnd(),w1=rr(-.02,.02);thread(t=>{const y=.93-2.1*Math.pow(t,1.15);return[s*hw(y)*(1+w1*Math.sin(t*9+sd1*6)),y]},64,0,.10+.9*Math.pow(Math.abs(s),7),sd1)}
// lining: sits just inside the wall, and grows or sheds with the phase (third value = how far in)
for(let k=0;k<2;k++)for(let i=0;i<120;i++){const s=k?-1:1,dp=Math.pow(rnd(),1.3),sd1=rnd(),fr=rr(14,30);thread(t=>{const y=.86-1.55*t,w=hw(y)*.96;return[s*w,y,s*(dp*w*.52+.012*Math.sin(t*fr+sd1*9))]},60,1,.3+.55*(1-dp),sd1)}
const bez=(p,t)=>{const u=1-t;return[0,1].map(k=>u*u*u*p[0][k]+3*u*u*t*p[1][k]+3*u*t*t*p[2][k]+t*t*t*p[3][k])};
const TUBE=[[.55,.72],[.80,1.10],[1.34,.98],[1.155,.40]];
const tube=(s,t,o,sg)=>{const c=bez(TUBE,t),d=bez(TUBE,Math.min(1,t+.01)),e=bez(TUBE,Math.max(0,t-.01)),q=Math.hypot(d[0]-e[0],d[1]-e[1]);return[sg*(c[0]-(d[1]-e[1])/q*o),c[1]+(d[0]-e[0])/q*o]};
for(const sg of[-1,1]){for(let i=0;i<46;i++){const s=Math.cos(Math.PI*(i+.5)/46),sd1=rnd();thread(t=>tube(0,t,s*(.05-.018*Math.sin(t*3.1)+.05*Math.pow(t,6))*(1+.12*Math.sin(t*20+sd1*6)),sg),48,2,.18+.8*Math.pow(Math.abs(s),4),sd1)}
 // the fingers that hold the moon
 for(let i=0;i<64;i++){const u=rnd(),f=Math.floor(u*9)/8,sd1=rnd(),j=rr(-.014,.014),len=rr(.75,1);thread(t=>{t*=len;const a0=mix(1.02,2.25,f),a=a0+(f-.5)*2.6*t*t*.9,r=mix(.43-.05*Math.abs(f-.5),.205+.03*Math.sin(f*9),t),x=1+Math.cos(mix(1.18+(f-.5)*.35,a,Math.sqrt(t)))*r,y=Math.sin(mix(1.18+(f-.5)*.35,a,Math.sqrt(t)))*r;return[sg*(x+j*(1+t)),y+j]},26,2,.55,sd1)}
 for(let i=0;i<26;i++){const r=.205+rnd()*.03,e=rr(.94,1.05),ph=rnd()*6;thread(t=>[sg+Math.cos(ph+t*5.4)*r*e,Math.sin(ph+t*5.4)*r],50,2,.3,rnd())}}
for(let i=0;i<5;i++){const e=rr(-.006,.006),s1=rnd();thread(t=>[Math.cos(t*6.2832)*(1+e),Math.sin(t*6.2832)*(1+e)],140,3,.5,s1)}
const womb=prog(`attribute vec3 p;attribute vec4 a;uniform float lining,breath;varying vec3 v;varying float y,py;void main(){vec2 q=p.xy;py=p.y;q.x-=p.z*lining;q=(q-vec2(0.,.2))*(1.+.045*breath)+vec2(0.,.2);q+=vec2(sin(T*.5+p.y*3.+a.y*6.),cos(T*.43+p.x*3.+a.y*5.))*.006;v=vec3(a.x,a.y,a.w);y=a.z;gl_Position=vec4(q*V.xy+V.zw,0,1);}`,
`varying vec3 v;varying float y,py;uniform float lining,shed,grow,fill,breath;void main(){if(v.x>grow*1.02)discard;float w=fract(v.x*1.3-T*(.05+.05*v.y)*(1.+shed*1.5)+v.y*7.);float pulse=smoothstep(.80,1.,w)*smoothstep(1.,.985,w);
vec3 c=y>2.5?vec3(.85,.66,.32):y>.5&&y<1.5?tint:mix(tint,vec3(.66,.52,1.),.35);float a=v.z*mix(1.,.72,smoothstep(.25,.6,tint.g))*(y>2.5?.5:y>.5&&y<1.5?.30+.26*lining:.27);float lv=mix(-1.25,1.12,fill)+.02*sin(T*1.7+v.y*9.);float fl=step(.001,fill)*smoothstep(lv,lv-.05,py)*step(y,2.5);c=mix(c,vec3(1.,.66,.26),.88*fl);a*=mix(1.,.55,step(.001,fill)*(1.-fl))*(1.+1.9*fl+.9*breath);a+=.06*fl*step(y,1.5);a+=step(.001,fill)*step(y,2.5)*exp(-pow((py-lv)/.022,2.))*.5;a*=smoothstep(0.,.05,v.x)*(y<.5?1.:smoothstep(1.,.9,v.x)*.9+.1);gl_FragColor=vec4(c*a+mix(c,vec3(1.,.93,.85),.5)*pulse*(y>2.5?.1:.42)*(.3+v.z)+mix(c,vec3(1.),.5)*smoothstep(.10,0.,grow*1.02-v.x)*step(grow,.995)*v.z,1.);}`);
const wombB=buf(L),wombN=L.length/7;

const shade=prog(`attribute vec2 p;uniform vec4 at;varying vec2 q;void main(){q=p;gl_Position=vec4((at.xy+p*at.zw)*V.xy+V.zw,0,1);}`,`varying vec2 q;void main(){float a=smoothstep(1.,.15,length(q))*.94;gl_FragColor=vec4(vec3(.040,.020,.10)*a,a);}`);
// ---- soft lights, moons, egg
const spr=`attribute vec2 p;uniform vec4 at;varying vec2 q;void main(){q=p;gl_Position=vec4((at.xy+p*at.zw)*V.xy+V.zw,0,1);}`;
const glow=prog(spr,`varying vec2 q;uniform vec4 col;void main(){float r=length(q);float g=exp(-r*r*5.5)-.0041;gl_FragColor=vec4(col.rgb*max(g,0.)*col.a,1.);}`);
const halo=prog(spr,`varying vec2 q;uniform float lit;void main(){float r=length(q);float f=fbm(q*3.2+4.);vec3 c=mix(vec3(.97,.94,1.),vec3(.60,.45,.95),smoothstep(0.,.72,r));c=mix(c,tint*1.1,.22);c*=.86+.3*f;
float d=smoothstep(.72,.60,r),o=exp(-max(r-.64,0.)*9.)*.5;gl_FragColor=vec4(c*(d*.92+o*(1.-d))*lit*smoothstep(1.,.85,r),d*lit);}`);
const moon=prog(spr,`varying vec2 q;uniform vec3 L;uniform float on;
float cr(vec2 p){float s=0.;for(int k=0;k<3;k++){float z=1.5*pow(2.1,float(k));vec2 g=p*z+float(k)*5.,i=floor(g);for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 o=vec2(float(a),float(b));vec2 c=i+o+vec2(h(i+o),h(i+o+9.))*.8;float R=.18+.24*h(i+o+4.);float d=length(g-c)/R;s+=(smoothstep(1.25,1.,d)*smoothstep(.72,1.,d)*.9-smoothstep(1.,.2,d)*.45)/(1.+float(k)*.7);}}return s;}
void main(){float r=length(q);if(r>1.)discard;float z=sqrt(1.-r*r);vec3 n=vec3(q,z);vec2 m=q/(1.+z)*2.;float e=.02;float c0=cr(m),cx=cr(m+vec2(e,0)),cy=cr(m+vec2(0,e));
vec3 b=normalize(n-vec3(cx-c0,cy-c0,0.)*.42);float d=dot(b,normalize(L));float sea=smoothstep(.42,.66,fbm(m*1.5+8.));vec3 al=mix(vec3(1.,.96,.87),vec3(.66,.60,.66),sea*.75)*(1.+c0*.09);
float li=smoothstep(-.04,.38,d)*(.35+.65*clamp(d,0.,1.));vec3 c=al*li*1.18;c+=vec3(.16,.11,.33)*(.20+.12*c0)*(1.-li);c+=mix(vec3(.5,.38,.95),tint,.5)*pow(1.-z,3.2)*(.55+.9*on);gl_FragColor=vec4(c,smoothstep(1.,.965,r));}`);

// ---- hair: locs that hold the night sky
const H=[];function loc(pts,w0,w1,seed,shade){const n=pts.length-1,N=[];let s=0;for(let i=0;i<=n;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(n,i+1)],q=Math.hypot(b[0]-a[0],b[1]-a[1])||1;N.push([-(b[1]-a[1])/q,(b[0]-a[0])/q])}
 const P=(i,sd1)=>{const t=i/n;let w=mix(w0,w1,Math.pow(t,1.25));if(t>.93)w*=Math.sqrt(Math.max(0,1-Math.pow((t-.93)/.07,2)))+.02;return[pts[i][0],pts[i][1],N[i][0],N[i][1],sd1,w,t,seed,shade]};
 for(let i=0;i<n;i++){const a=P(i,-1),b=P(i,1),c=P(i+1,-1),d=P(i+1,1);H.push(...a,...b,...c,...b,...d,...c)}}
function strand(ang,r0,r1,w0,w1,amp,wv,shade){const c=[0,.07],dx=Math.cos(ang),dy=Math.sin(ang),ph=rnd()*6.3,cv=rr(-.10,.10)+(dy<-.1?-.05*Math.sign(dx):0),pts=[];
 const a=[c[0]+dx*.15,c[1]+dy*.24];for(let i=0;i<=44;i++){const t=i/44,r=(r1-.1)*t,o=amp*Math.sin(ph+wv*6.283*t)*Math.min(1,t*1.8)*(1+.25*t)+cv*t*t;pts.push([a[0]+dx*r-dy*o,a[1]+dy*r+dx*o])}loc(pts,w0,w1,rnd(),shade)}
const span=(i,n)=>mix(-.92,Math.PI+.92,(i+.5)/n);
for(let i=0;i<22;i++)strand(mix(-2.75,-.39,(i+.5)/22),0,(i>5&&i<16?.30:i%2?.60:.52)+rr(-.03,.04),.075,.010,.022,.9,.35);
for(let i=0;i<31;i++)strand(span(i,31)+rr(-.02,.02),0,.74+rr(-.07,.06),.080,.009,.036,rr(.9,1.25),.5);
for(let i=0;i<27;i++)strand(span(i,27)+rr(-.02,.02),0,(i%2?.94:.84)+rr(-.04,.03),.082,.010,.050,rr(1.05,1.35),.75);
for(let i=0;i<25;i++)strand(span(i,25)+rr(-.02,.02),0,.70+rr(-.06,.06),.084,.008,.036,rr(.85,1.15),1);
const hair=prog(`attribute vec4 p;attribute vec3 a;attribute vec2 b;varying vec3 v;varying vec2 k;varying vec2 nn;varying vec2 w;void main(){float t=a.z;float s=(sin(T*.55+b.x*20.+t*4.)+.5*sin(T*.9+b.x*50.-t*6.))*.016*t*t;vec2 q=p.xy+p.zw*(a.x*a.y+s);v=vec3(a.x,t,a.y);k=b;nn=p.zw;w=q;gl_Position=vec4(q*V.xy+V.zw,0,1);}`,
`varying vec3 v;varying vec2 k;varying vec2 nn;varying vec2 w;uniform vec3 Lp;uniform vec4 Lc;void main(){float x=v.x,z=sqrt(max(0.,1.-x*x)),t=v.y;float R=length(w-vec2(0,.05));
float tw=t*44.+x*2.1+k.x*30.;float rope=.5+.5*sin(tw);float fine=.5+.5*sin(t*420.+x*9.+k.x*80.);
vec3 n=normalize(vec3(nn*x,z*.8+.2));vec3 c=vec3(.026,.014,.080)*(.6+.7*k.y);c*=.72+.34*rope*z+.10*fine;
vec3 Ld=normalize(vec3(Lp.xy-w*.5,Lp.z));float d=max(dot(n,Ld),0.);c+=Lc.rgb*Lc.a*vec3(.075,.05,.17)*pow(d,2.5)*(.6+.4*rope)*k.y*smoothstep(.1,.6,t);
float back=smoothstep(1.05,.45,R)*smoothstep(.34,.72,t);c+=vec3(.50,.36,1.)*pow(abs(x),4.5)*(.07+1.15*back)*(.8+.2*rope)*(.5+.6*k.y);c+=tint*.22*pow(abs(x),4.)*t;
c*=smoothstep(-.02,.28,t)*.85+.15;
vec2 g=vec2(t*19.+k.x*40.,x*1.2+2.);vec2 i=floor(g),f=fract(g)-.5;float q=h(i+k.x*77.);if(q>.40){vec2 o=(vec2(h(i+k.x+2.),h(i+k.x+5.))-.5)*.55;vec2 e=(f-o)*vec2(.045,v.z/1.2)*1.;e.x=(f.x-o.x)*.040;float m=length(e);float s=mix(.0024,.0072,pow(h(i+k.x+8.),2.5));
 float tk=.55+.45*sin(T*(1.+q*2.)+q*60.);vec3 sc=mix(vec3(.85,.78,1.),vec3(1.,.88,.58),step(.62,h(i+k.x+3.)));c+=sc*(smoothstep(s,s*.25,m)*1.1+.20*exp(-m*m/(s*s*5.))*smoothstep(.5,.25,max(abs(f.x),abs(f.y))))*tk;}
if(h1(k.x*91.)<.30&&k.y>.8){float s0=.62+.2*h1(k.x*13.),d0=abs(t-s0)/.026;if(d0<1.){float ri=.6+.4*cos(d0*9.4);vec3 gd=mix(vec3(.30,.14,.03),vec3(.95,.68,.22),z*ri);gd+=vec3(1.,.9,.6)*pow(max(dot(n,normalize(Ld+vec3(0,0,1))),0.),18.)*.9;c=gd*(.5+.6*Lc.a);}}
float al=smoothstep(1.,.86,abs(x));gl_FragColor=vec4(c,al);}`);
const hairB=buf(H),hairN=H.length/9;

// ---- face
const tex=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);for(const[a,b]of[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,g2?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,a,b);if(g2)gl.generateMipmap(gl.TEXTURE_2D);ok(t)};i.onerror=no;i.src=src});
const face=prog(`attribute vec2 p;varying vec2 f;void main(){vec2 u=p*.5+.5;f=vec2(113.+u.x*1150.,1805.-u.y*1725.);vec2 w=vec2(f.x-688.,860.-f.y)/1350.;w.y+=.004*sin(T*.9)*(1.);gl_Position=vec4(w*V.xy+V.zw,0,1);}`,
`varying vec2 f;uniform sampler2D A,N,M;uniform vec3 Lp;uniform vec4 Lc;uniform float blink,talk,eye3;uniform vec2 gaze;
float up(float u){return 884.-62.*pow(max(0.,1.-u*u),.62);}float lo(float u){return 884.+60.*pow(max(0.,1.-u*u),.7)+6.*u;}
void main(){vec2 s=f;float ax=abs(f.x-688.);
 float g=exp(-pow(ax/112.,4.))*smoothstep(1540.,1450.,f.y);float open=talk*27.*g;float inside=0.;
 if(f.y>1351.&&ax<215.){s.y=f.y-open;if(s.y<1352.){inside=1.;s.y=1352.;}}
 vec2 uv=(s-vec2(113.,80.))/vec2(1150.,1725.);vec3 al=texture2D(A,uv).rgb;vec3 sh=texture2D(N,uv).rgb;float cov=texture2D(M,uv).r;vec3 n;n.xy=sh.xy*2.-1.;n.z=sqrt(max(.02,1.-dot(n.xy,n.xy)));float mt=sh.z;
 float ex=ax-194.,eu=ex/102.;float isEye=0.;vec2 ec=vec2(f.x<688.?494.:882.,882.);
 if(abs(eu)<1.02&&f.y>800.&&f.y<960.&&mt>.45&&mt<.78){isEye=1.;vec2 ic=ec+gaze*vec2(17.,9.);float r=length(f-ic)/56.;vec3 ir=mix(vec3(1.,.80,.30),vec3(.55,.27,.05),smoothstep(.45,.95,r));ir*=.72+.5*n2(vec2(atan(f.y-ic.y,f.x-ic.x)*9.,r*2.));ir=mix(vec3(.02,.01,.04),ir,smoothstep(.40,.47,r));ir*=1.-.8*smoothstep(.84,1.,r);al=mix(al,ir,smoothstep(1.03,.97,r));al*=mix(.45,1.,smoothstep(820.,884.,f.y));}
 float tx=abs(f.x-688.),ty=f.y-600.;if(tx<60.&&abs(ty)<118.&&mt>.45&&mt<.78){isEye=2.;float r=length(vec2(tx,ty))/43.;vec3 ir=mix(vec3(.95,.35,1.),vec3(.34,.05,.55),smoothstep(.4,1.,r));ir=mix(vec3(.08,.0,.14),ir,smoothstep(.34,.42,r));al=mix(al,ir,smoothstep(1.04,.96,r));}
 float lid=0.;if(abs(eu)<1.&&blink>.01){float a=up(eu),b=lo(eu)+3.,y=mix(a,b,blink);if(f.y>a-4.&&f.y<y){lid=1.;al=mix(vec3(.17,.10,.36),vec3(.02,.01,.04),smoothstep(y-10.,y-2.,f.y));n=normalize(vec3(0.,.35-(f.y-a)/130.,.9));mt=0.;isEye=0.;}}
 vec2 w=vec2(f.x-688.,860.-f.y)/1350.;vec3 L=normalize(vec3(Lp.xy-w*.35,Lp.z));vec3 Hh=normalize(L+vec3(0,0,1));float d=clamp((dot(n,L)+.16)/1.16,0.,1.);d*=d*(1.6-.6*d);float sp=max(dot(n,Hh),0.);
 vec3 lc=Lc.rgb*Lc.a;float gold=smoothstep(.78,.92,mt);
 vec3 c=al*(vec3(.16,.13,.22)+1.18*d*lc);c+=lc*vec3(.62,.55,1.)*(pow(sp,16.)*.15+pow(sp,70.)*.20)*(1.-gold)*(1.-isEye*.5)*(.5+.5*d);
 float fr=pow(1.-n.z,2.1);c+=mix(vec3(.42,.28,1.),tint,.25)*fr*(.34+.25*Lc.a)*(1.-gold)*step(mt,.44+lid);
 if(isEye>.5){c=al*(.32+.75*lc*(.45+.55*d));vec2 gl=isEye<1.5?ec+vec2(-17.,-20.)+vec2(Lp.x*9.,0.):vec2(678.,586.);c+=vec3(1.)*smoothstep(13.,7.,length(f-gl))*(.55+.4*Lc.a);if(isEye>1.5)c+=al*vec3(.9,.4,1.)*eye3*1.5;}
 vec3 rf=reflect(vec3(0,0,-1),n);float env=smoothstep(-.5,.9,rf.y*.7+rf.x*Lp.x*.5)*.8+.25*smoothstep(.55,.95,abs(rf.x));vec3 gc=mix(vec3(.16,.06,.02),vec3(.92,.62,.18),env);gc=mix(gc,vec3(1.,.93,.66),pow(sp,22.)*.9);gc*=.62+.75*d*lc+.3*env;c=mix(c,gc,gold);
 float e=exp(-dot((f-vec2(688.,600.))/vec2(150.,170.),(f-vec2(688.,600.))/vec2(150.,170.)));c+=vec3(.55,.16,.85)*e*eye3*(.30+.35*max(0.,n.z-.5))*(isEye>1.5?.3:1.);
 if(inside>.5)c=vec3(.045,.008,.05)+vec3(.25,.05,.16)*smoothstep(1362.,1385.,f.y)*.5;
 c=c/(1.+.18*c);gl_FragColor=vec4(c*cov,cov);}`);

// ---- cycle beads and drifting light
const bead=prog(`attribute vec4 p;attribute vec4 c;varying vec4 k;varying float o;uniform float px;void main(){k=c;o=p.w;gl_Position=vec4(p.xy*V.xy+V.zw,0,1);gl_PointSize=p.z*px;}`,`varying vec4 k;varying float o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);float s=smoothstep(.36,.28,r),g=exp(-r*r*4.5)*.55;gl_FragColor=vec4(k.rgb*(s*(1.-.35*r)+g*o)*k.a*smoothstep(1.,.8,r),s*k.a*.6);}`);
const beadD=new Float32Array((50+90)*8),beadB=buf(beadD,1);const mot=[...Array(90)].map(()=>({s:rnd(),x:rr(-1.25,1.25),y:rr(-1.2,1.2),z:rr(3,8)}));
const day=Array(50).fill(0),ang=d=>{const{n,ov}=S.cycle,o=ov+.5;return Math.PI*(d<=o?1.5-(d-1)/(o-1):.5-(d-o)/(n+1-o))}; // day 1 at the bottom, then clockwise

const MOONS=[{p:[0,-1],L:[0,.1,-1]},{p:[-1,0],L:[1,.1,.12]},{p:[0,1],L:[.1,.25,1]},{p:[1,0],L:[-1,.1,.12]}];
const LOOK=[{tint:[.92,.12,.28],Lp:[0,-1.05,.75],Lc:[1,.55,.68,.8],lining:.28,shed:1,eye3:1.15,gaze:[0,.55],halo:.45},{tint:[1,.46,.50],Lp:[-1.15,.18,.72],Lc:[1,.90,.94,1.3],lining:.5,shed:0,eye3:.5,gaze:[-.95,0],halo:.95},{tint:[1,.60,.20],Lp:[0,1.15,.85],Lc:[1,.96,.90,1.5],lining:.8,shed:0,eye3:.6,gaze:[0,-.8],halo:1.05},{tint:[.78,.26,.80],Lp:[1.15,.18,.72],Lc:[.93,.86,1,1.3],lining:1.05,shed:0,eye3:.85,gaze:[.95,0],halo:.85}];
const clone=o=>JSON.parse(JSON.stringify(o));let cur=clone(LOOK[S.phase]),time=0,view=[1,1,0,0],W=0,Hh=0,scale=1,dpr=1,textures=null,last=0,on=[0,0,0,0],egg=-1,talk=0,breath=0,hold=0,youP=0,youT=-1,youOn=0,flash=0,gz=[...cur.gaze];
function size(){const c=canvas.getBoundingClientRect(),f=frame.getBoundingClientRect();dpr=Math.min(devicePixelRatio||1,2);W=Math.round(c.width*dpr);Hh=Math.round(c.height*dpr);if(canvas.width!==W||canvas.height!==Hh){canvas.width=W;canvas.height=Hh}scale=f.width/2/1.3;
 base=view=[scale*2/c.width,scale*2/c.height,((f.left+f.width/2-c.left)/c.width)*2-1,1-((f.top+f.height/2-c.top)/c.height)*2]}
const ease=(a,b,k)=>{for(const i in a)if(typeof a[i]==='object')ease(a[i],b[i],k);else a[i]+=(b[i]-a[i])*k};
const sprite=(P,x,y,w,h,set)=>{use(P,quad,[['p',2]]);gl.uniform4f(P.u.at,x,y,w,h);set&&set(P.u);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
const light=(x,y,r,c,a)=>sprite(glow,x,y,r,r,u=>gl.uniform4f(u.col,c[0],c[1],c[2],a));
function draw(now){size();const dt=Math.min(.05,(now-last)/1000||0);last=now;if(!still)time+=dt;const k=still?1:1-Math.exp(-dt*3.2);ease(cur,LOOK[S.phase],k);for(let i=0;i<4;i++)on[i]+=((S.phase===i)-on[i])*(still?1:1-Math.exp(-dt*6));
 talk+=((S.mouth!=null?S.mouth:S.talking?Math.max(0,.45+.55*Math.sin(time*11)*Math.sin(time*6.3+1)+.25*Math.sin(time*17)):0)-talk)*(1-Math.exp(-dt*22));
 if(!still){ax+=(px-ax)*(1-Math.exp(-dt*2.2));ay+=(py-ay)*(1-Math.exp(-dt*2.2))}push+=((S.talking||S.near||hold>.3?1:0)-push)*(1-Math.exp(-dt*1.1));
 breath+=((S.breath||0)-breath)*(still?1:1-Math.exp(-dt*5));hold+=((S.hold||0)-hold)*(1-Math.exp(-dt*12));if(S.flash){flash=1;S.flash=0}flash*=Math.exp(-dt*1.5);
 if(S.you){if(youT!==S.youKey){youT=S.youKey;youP=still?S.you:1;S.t0=time}if(!still){const t=Math.min(1,(time-S.t0)/2.4),e=t*t*(3-2*t);youP=1+(S.you-1)*e}youOn+=(1-youOn)*(1-Math.exp(-dt*4))}else youOn*=Math.exp(-dt*5);
 const open=still?9:time,lit=(a,b)=>{const t=Math.min(1,Math.max(0,(open-a)/(b-a)));return t*t*(3-2*t)},dawn=lit(1.1,4.2),grow=lit(.5,4.4),Lc=[cur.Lc[0],cur.Lc[1],cur.Lc[2],cur.Lc[3]*dawn];
 stage();gl.bindFramebuffer(gl.FRAMEBUFFER,RT.ms);layer(-.025);gl.viewport(0,0,W,Hh);gl.disable(gl.BLEND);use(sky,quad,[['p',2]]);gl.uniform2f(sky.u.R,W,Hh);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 layer(-.008);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 light(0,.35,1.25,cur.tint,.30*dawn);light(0,-.75,.5,cur.tint,.22*dawn);
 use(womb,wombB,[['p',3],['a',4]]);gl.uniform1f(womb.u.lining,cur.lining);gl.uniform1f(womb.u.shed,cur.shed);gl.uniform1f(womb.u.grow,grow);gl.uniform1f(womb.u.fill,S.fill||0);gl.uniform1f(womb.u.breath,breath);gl.drawArrays(gl.LINES,0,wombN);
 if(S.fill>.001){const f=S.fill;for(let i=0;i<9;i++){const y=-1.05+i*.235,q=Math.max(0,Math.min(1,(f*2.3-.15-i*.235)*3));if(q>0)light(0,y,Math.max(.30,hw(y)*1.25),[1,.58,.20],.34*q)}}
 if(S.phase===2||egg>0){if(!still)egg=S.phase===2?(egg<0?0:egg+dt*.085)%1.25:-1;const t=still?.5:1-Math.min(1,Math.max(0,egg)),q=tube(0,t,0,1);if(egg>=0||still){light(q[0],q[1],.17,[1,.72,.3],.9);light(q[0],q[1],.055,[1,.97,.85],1.3)}}
 gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);sprite(halo,0,.08,1.14,1.14,u=>gl.uniform1f(u.lit,cur.halo*(1.1+.35*breath+.3*hold+.4*(S.fill||0))*dawn));
 sprite(shade,0,-.52,.42,.36);
 layer(0);
 // beads
 const C=S.herb,col=C?C.color:cur.tint;let o=0;for(let d=1;d<=S.cycle.n;d++){const inP=S.days[S.phase](d),inH=C&&C.days(d);day[d-1]+=(((C?inH:inP)?1:0)-day[d-1])*(still?1:1-Math.exp(-dt*7));const v=day[d-1],a=ang(d),tw=still?0:.1*Math.sin(time*2+d);
  beadD.set([Math.cos(a),Math.sin(a),mix(11,C?27:21,v)*(1+tw*v),v,mix(.62,mix(col[0],1,.25),v),mix(.55,mix(col[1],1,.25),v),mix(.82,mix(col[2],1,.25),v),mix(.85,1,v)],o);o+=8}
 for(const m of mot){const dir=S.phase===0?-1:S.phase===3?.25:1;if(!still){m.y+=dir*dt*.035*(.5+m.s);m.x+=Math.sin(time*.3+m.s*20)*.0004}if(m.y>1.3)m.y=-1.3;if(m.y<-1.3)m.y=1.3;const e=.35+.35*Math.sin(time*(.6+m.s)+m.s*40);beadD.set([m.x,m.y,m.z,1,mix(cur.tint[0],1,.4),mix(cur.tint[1],1,.4),mix(cur.tint[2],1,.4),e*.55],o);o+=8}
 gl.bindBuffer(gl.ARRAY_BUFFER,beadB);gl.bufferSubData(gl.ARRAY_BUFFER,0,beadD);use(bead,beadB,[['p',4],['c',4]]);gl.uniform1f(bead.u.px,dpr*Math.max(.8,Math.min(1.5,scale/190)));gl.drawArrays(gl.POINTS,0,S.cycle.n+90);
 if(youOn>.02){gl.blendFunc(gl.ONE,gl.ONE);const a=ang(youP);for(let i=0;i<7;i++){const b=ang(Math.max(1,youP-i*.45*(1-Math.min(1,(time-S.t0)/2.7))));light(Math.cos(b),Math.sin(b),.13-.012*i,[1,.74,.32],youOn*(.5-.06*i)*(i?.6:1))}light(Math.cos(a),Math.sin(a),.05,[1,.97,.86],1.5*youOn)}
 // hair
 gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);layer(.014,1+.045*push);use(hair,hairB,[['p',4],['a',3],['b',2]]);gl.uniform3fv(hair.u.Lp,cur.Lp);gl.uniform4fv(hair.u.Lc,Lc);gl.drawArrays(gl.TRIANGLES,0,hairN);
 layer(0);
 // moons
 MOONS.forEach((m,i)=>{const r=.155+.022*on[i];gl.blendFunc(gl.ONE,gl.ONE);light(m.p[0],m.p[1],.30+.16*on[i],i===0?[.9,.25,.45]:[.95,.86,1],(.12+.42*on[i])*(i===0?.9:1));gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);sprite(moon,m.p[0],m.p[1],r,r,u=>{gl.uniform3fv(u.L,m.L);gl.uniform1f(u.on,on[i])})});
 if(S.sky!=null){const e=S.sky*Math.PI/180,R=.105;gl.blendFunc(gl.ONE,gl.ONE);light(-1.06,1.305,.26,[.8,.78,1],.16*dawn);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);sprite(moon,-1.06,1.305,R,R,u=>{gl.uniform3f(u.L,Math.sin(e),.0,-Math.cos(e));gl.uniform1f(u.on,0)})}
 if(hold>.005||flash>.01){const m=MOONS[S.holdI||0].p,h=hold*hold;gl.blendFunc(gl.ONE,gl.ONE);const hc=S.holdI===0?[1,.35,.5]:[1,.9,.82];light(m[0],m[1],.3+.75*h+.5*flash,hc,h*.9+flash*.6);light(m[0]*.5,m[1]*.5,.9+.6*h,hc,h*.22+flash*.35);light(0,.1,1.5,hc,flash*.35)}
 // Kali
 if(textures){layer(.024,1+.06*push+.012*breath);const cyc=time%5.3;const bl=still?0:Math.max(1-lit(2.2,3.5),Math.max(0,1-Math.abs(cyc-5.0)/.11));ease(gz,cur.gaze,1);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);use(face,quad,[['p',2]]);['A','N','M'].forEach((n,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,textures[i]);gl.uniform1i(face.u[n],i)});
  gl.uniform3fv(face.u.Lp,cur.Lp);gl.uniform4fv(face.u.Lc,Lc);gl.uniform1f(face.u.blink,bl);gl.uniform1f(face.u.talk,talk);gl.uniform1f(face.u.eye3,lit(.1,1.)*cur.eye3*(1.+1.2*(1.-dawn))*(S.talking?1.25+.25*Math.sin(time*5):.85+.12*Math.sin(time*1.3)));gl.uniform2fv(face.u.gaze,S.talking?[gz[0]*.15,0]:gz);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  gl.blendFunc(gl.ONE,gl.ONE);light(0,.1925,.26,[.62,.2,.95],.34*cur.eye3*(S.talking?1.5:1))}
 finish()}
let run=false,seen=true;const tick=n=>{if(!run)return;draw(n);requestAnimationFrame(tick)};const wake=()=>{const r=seen&&!document.hidden&&!still&&!signal.aborted;if(r&&!run){run=true;last=performance.now();requestAnimationFrame(tick)}else if(!r)run=false};
const ro=new ResizeObserver(()=>{size();draw(performance.now())});
return Promise.all(['color','shape','alpha'].map(n=>tex(`${from}${n}.webp`))).then(t=>{if(signal.aborted)return null;textures=t;size();draw(performance.now());ro.observe(canvas);ro.observe(frame);const io=new IntersectionObserver(e=>{seen=e[0].isIntersecting;wake()});io.observe(canvas);signal.addEventListener('abort',()=>{run=false;ro.disconnect();io.disconnect();gl.getExtension('WEBGL_lose_context')?.loseContext()});document.addEventListener('visibilitychange',wake,{signal});wake();return{refresh:()=>still&&draw(performance.now()),jump:t=>{time=t}}})}
