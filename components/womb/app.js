// The womb ritual page. mount(root, go) builds it inside one element and returns a function that takes it down.
// Cycle dates live only in `me` below. They are never stored, sent, logged or put in the address bar.
import { startScene } from './scene.js';
import { growPlant } from './plants.js';
import { STORIES } from './herbs.js';

const SHELL = `<div class="stage"><canvas id="sky" aria-hidden="true"></canvas>
<div class="intro"><h1>Your womb ritual</h1><p>Touch a moon. Hold it to build its light.</p></div>
<div id="wheel"></div>
<div id="side"><div id="tools"><button class="line" id="t-day" aria-expanded="false" aria-controls="day">Find my day</button><button class="line" id="t-rite">Tea ritual</button></div>
<section id="day" aria-live="polite"></section><section id="panel"></section><section id="rite" hidden aria-live="polite"></section></div>
</div>
<dialog id="sheet" aria-labelledby="hname"><div id="grow"><canvas id="plant" aria-hidden="true"></canvas></div><button id="shut">Close</button><div id="about"></div></dialog>`;

export function mount(root, go) {
const ctl=new AbortController(),{signal}=ctl,$=s=>root.querySelector(s),all=s=>root.querySelectorAll(s),DAY=864e5,top=()=>scrollTo({top:0});
root.innerHTML=SHELL;
const PHASES=[
{name:'Menstrual',moon:'Dark moon',when:'About days 1 to 5',say:['Come into the dark, daughter.','Nothing is asked of you here.','Let go, and let the letting go be holy.'],what:'Your womb releases its lining and you bleed. The first day of your period is day 1 of your cycle.',feel:'Energy is often at its lowest. You may want quiet, warmth and time alone.',aim:'Release and rest.',herbs:['sjb','plus','bal'],hz:98},
{name:'Follicular',moon:'Waxing moon',when:'About days 6 to 13',say:['Do you feel that stirring?','That is you, returning.','Plant one true thing, and tend it.'],what:'Estrogen rises, an egg ripens in an ovary, and your womb builds a fresh lining.',feel:'Energy and focus often climb. New ideas may come more easily.',aim:'Begin something and give it care.',herbs:['roh'],hz:130.8},
{name:'Ovulation',moon:'Full moon',when:'Around day 14',say:['Stand in your full light.','Speak what you came to say.','Let yourself be seen.'],what:'An ovary releases its egg, which travels down the tube toward your womb.',feel:'Many women feel bright, social and sure of themselves.',aim:'Connect, create and speak up.',herbs:['roh'],hz:164.8},
{name:'Luteal',moon:'Waning moon',when:'About days 15 to 28',say:['Slow down, beloved.','Finish what matters.','Lay the rest at my feet.'],what:'Progesterone rises and keeps your lining thick. If no pregnancy begins, it falls and your period comes.',feel:'You may turn inward, tire sooner or feel more tender as your period gets close.',aim:'Finish, clear out and prepare to let go.',herbs:['sjb','plus','bal'],hz:110}];
const ASK=['What am I ready to put down?','What wants to begin in me?','What do I need to say out loud?','What can I finish, and what can I let go of?'];
const AIMS=[['Rest','Release','Be gentle with myself'],['Begin again','Grow one thing','Trust myself'],['Speak my truth','Connect','Be seen'],['Finish what matters','Clear my space','Let go']];
const SITE='/offerings/',LATE='If your period is late, stop and take a pregnancy test.';
// each herb's days are counted from the first day of the period (day 1) and from ovulation (ov)
const late=(d,c)=>d>c.ov||d<=3;
const HERBS={
sjb:{name:'St. John’s Bush',color:[1,.42,.5],on:late,from:c=>c.ov+1,to:c=>c.n+3,when:'Start at the beginning of your luteal phase. Stop around day 2 or 3 of your period.',max:LATE,grow:[['sjb','St. John’s Bush']],sub:'Justicia secunda, also called Blood Bush',home:'St. Lucia. You use the leaves and stems.',know:'It turns the water a rich red. It is not the same plant as St. John’s Wort.',how:['Tea: steep 1 tablespoon per cup of hot water, covered, for 15 to 30 minutes.','Extract: shake well. Take it under the tongue or in a room temperature drink. Glycerin (alcohol-free): 1 to 2 mL a day. Spirits (alcohol): 0.5 to 1 mL a day.'],tea:{put:'1 tablespoon of St. John’s Bush for each cup of hot water',min:15},links:[['tea','St-Johns-Bush'],['extract','blood-bush-extract-het-her-womb-st-john-s-bush-extract']]},
plus:{name:'Het Her Womb PLUS',color:[1,.72,.3],on:late,from:c=>c.ov+1,to:c=>c.n+3,when:'Start at the beginning of your luteal phase. Stop around day 2 or 3 of your period.',max:LATE,grow:[['sjb','St. John’s Bush'],['porter','Blue Vervain'],['raspberry','Red Raspberry Leaf']],sub:'Three herbs in one blend',home:'In the tea, the St. John’s Bush and Blue Vervain come from St. Lucia. The Red Raspberry Leaf comes from Oregon.',know:'This is the Caribbean blue vervain, also called blue porterweed. It is a different plant from American blue vervain.',how:['Tea: steep 1 to 2 teaspoons in 8 to 10 oz of hot water for 15 to 30 minutes, then strain.','Extract: shake well. Take 1 to 2 mL under the tongue or in a room temperature drink.'],tea:{put:'1 to 2 teaspoons of Het Her Womb PLUS in 8 to 10 oz of hot water',min:15},links:[['tea','het-her-womb-plus-tea-1-5oz'],['extract','het-her-womb-plus-poly-herbal-menstrual-support']]},
bal:{name:'Balance',color:[.72,.6,1],on:late,from:c=>c.ov+1,to:c=>c.n+3,when:'Start at the beginning of your luteal phase. Stop around day 2 or 3 of your period.',max:LATE,grow:[['sjb','St. John’s Bush'],['mint','Peppermint'],['basil','Holy Basil'],['raspberry','Red Raspberry Leaf'],['ashwagandha','Ashwagandha'],['reishi','Reishi Mushroom'],['burdock','Burdock Root'],['dandelion','Dandelion Root']],sub:'Eight herbs in one extract, made with devotion to Ma’at',know:'All of its herbs are organic.',how:['Shake well. Take 0.5 to 2 mL a day under the tongue or in a room temperature drink.'],links:[['extract','balance-women-s-health-poly-herbal-extract']]},
roh:{name:'Rohini',color:[1,.6,.82],on:(d,c)=>d>=2&&d<=Math.min(15,c.ov),from:()=>2,to:c=>Math.min(15,c.ov),when:'Start on day 2 of your cycle. Continue for 2 weeks, up to ovulation.',grow:[['shatavari','Shatavari'],['yam','Wild Yam'],['ashwagandha','Ashwagandha'],['basil','Holy Basil'],['thistle','Milk Thistle'],['dandelion','Dandelion Root'],['burdock','Burdock Root'],['clover','Red Clover'],['dongquai','Dong Quai'],['vitex','Vitex'],['schisandra','Schisandra Berry'],['nettle','Nettle Leaf']],sub:'Twelve herbs in one extract',know:'All of its herbs are organic.',how:['Shake well. Take 0.5 to 2 mL a day under the tongue or in a room temperature drink.'],links:[['extract','rohini-Traditional-women-s-fertility-wellness-tincture']]}};
const ICON={sjb:'<path d="M13 24C13 15 13 9 13 3M13 20C7 20 4 16 4 12c5 0 9 3 9 8ZM13 20c6 0 9-4 9-8-5 0-9 3-9 8ZM13 12C9 12 7 9 7 6c4 0 6 2 6 6ZM13 12c4 0 6-3 6-6-4 0-6 2-6 6Z"/>',plus:'<path d="M10 3h6v5l3 4v11a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 7 23V12l3-4ZM10 7h6M13 14v7M9.500 17.500h7"/>',bal:'<path d="M13 3v20M5 8h16M5 8l-3 8a3.500 3.500 0 0 0 6 0ZM21 8l-3 8a3.500 3.500 0 0 0 6 0ZM9 23h8"/>',roh:'<path d="M13 22c-5-3-6-9 0-17 6 8 5 14 0 17ZM13 22C7 23 3 19 2 13c5 0 8 2 11 9ZM13 22c6 1 10-3 11-9-5 0-8 2-11 9Z"/>'};
const mkCycle=n=>({n,ov:n-(n>=28?14:n>=25?13:12)}),phaseOf=(d,c)=>d<=5?0:d<c.ov-1?1:d<=c.ov?2:3;
const S={phase:3,herb:null,talking:false,cycle:mkCycle(28),you:null,youKey:0,hold:0,holdI:3,fill:0,breath:0,sky:null,days:[d=>d<=5,d=>d>5&&d<S.cycle.ov-1,d=>d>=S.cycle.ov-1&&d<=S.cycle.ov,d=>d>S.cycle.ov]};
let pick=null,scene=null,me=null; // me = {start (UTC ms), n, day}; lives only in this open page
const css=c=>`rgb(${c.map(v=>Math.round(255*(.25+.75*v))).join()})`,ico=k=>`<svg viewBox="0 0 26 26" fill="#170d2e" stroke="${css(HERBS[k].color)}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICON[k]}</svg>`;
const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())},show=t=>new Date(t).toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'UTC'});

// ---- tonight's real moon: angle between moon and sun (0 new, 180 full)
function moonAngle(t){const d=t/DAY-10957.5,r=Math.PI/180,s=x=>Math.sin(x*r),g=357.529+.98560028*d,sun=280.459+.98564736*d+1.915*s(g)+.02*s(2*g),M=134.963+13.064993*d,F=93.272+13.22935*d,D=297.85+12.190749*d,mo=218.316+13.176396*d+6.289*s(M)+1.274*s(2*D-M)+.658*s(2*D)-.186*s(g)+.214*s(2*M)-.114*s(2*F);return(((mo-sun)%360)+360)%360}
const moonName=e=>e<7||e>353?'new moon':e<83?'waxing crescent':e<97?'first quarter':e<173?'waxing gibbous':e<187?'full moon':e<263?'waning gibbous':e<277?'last quarter':'waning crescent';
const skyNow=()=>{const e=moonAngle(Date.now());S.sky=e;const n=moonName(e);$('#tonight').innerHTML=`<b>Tonight</b>${n}`;return{e,n,lit:Math.round(50*(1-Math.cos(e*Math.PI/180)))}};

// ---- wheel
const at=(x,y)=>`left:${50+x*38.46}%;top:${50-y*38.46/1.1}%`;
$('#wheel').innerHTML=`<p id="tonight"></p><span id="you"></span>`+[['dn',0,-1],['dn',-1,0],['lf',0,1],['dn',1,0]].map(([c,x,y],i)=>`<button class="moon ${c}" id="moon${i}" data-p="${i}" style="${at(x,y)}"><span>${PHASES[i].name}</span></button>`).join('')
+[['sjb',.27,1.17],['plus',.42,-1.02],['bal',.73,-.66],['roh',-.84,-.80]].map(([k,x,y])=>`<button class="herb" data-h="${k}" style="${at(x,y)};--c:${css(HERBS[k].color)};translate:-17px -50%" aria-haspopup="dialog">${ico(k)}<span>${HERBS[k].name}</span></button>`).join('');
const ringAngle=d=>{const{n,ov}=S.cycle,o=ov+.5;return Math.PI*(d<=o?1.5-(d-1)/(o-1):.5-(d-o)/(n+1-o))};
function whenText(i){const{n,ov}=S.cycle,f=ov-2;return['about days 1 to 5',f<=6?'around day 6':`about days 6 to ${f}`,`around day ${ov}`,`about days ${ov+1} to ${n}`][i]}
// her own dates for a herb: the window she is in now, or the next one
function herbDates(h){if(!me)return'';const c=S.cycle,t=today();for(let k=-1;k<3;k++){const a=me.start+(k*c.n+h.from(c)-1)*DAY,b=me.start+(k*c.n+h.to(c)-1)*DAY;if(b>=t)return a<=t?`By your dates, you are in this window now, until about ${show(b)}.`:`By your dates, that is about ${show(a)} to ${show(b)}.`}return''}
function paint(){const p=PHASES[S.phase],h=pick&&HERBS[pick];S.herb=h?{color:h.color,days:d=>h.on(d,S.cycle)}:null;
 all('.moon').forEach((b,i)=>b.setAttribute('aria-pressed',i===S.phase));all('.herb').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.h===pick);b.classList.toggle('away',!p.herbs.includes(b.dataset.h))});
 $('#panel').innerHTML=`<div class="head"><h2>${p.name}</h2><span class="tag">${p.moon}, ${whenText(S.phase)}</span></div>
<p class="say quiet">${p.say.map(s=>`<span>${s}</span>`).join(' ')}</p>
<button id="hear" class="solid"></button>
<dl><div><dt>What is happening</dt><dd>${p.what}</dd></div><div><dt>How it may feel</dt><dd>${p.feel}</dd></div><div><dt>Your intention</dt><dd>${p.aim}</dd></div>
<div><dt>Herbs for this phase</dt><dd>Touch one to watch it grow.<div class="pick">${p.herbs.map(k=>`<button data-h="${k}" aria-pressed="${k===pick}" aria-haspopup="dialog">${HERBS[k].name}</button>`).join('')}</div></dd></div></dl>
<p class="care">Do not take these herbs if you are or might be pregnant. Ask your health care provider first if you take medicine or have a health condition. These days are a rough guide. Every womb has its own rhythm, so your cycle may be longer or shorter than 28 days, and it may not follow the moon.</p>`;label();scene&&scene.refresh()}
const PLAY='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 2v16l14-8z" fill="currentColor"/></svg>',STOP='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z" fill="currentColor"/></svg>';
let playing=false;const label=()=>{const b=$('#hear');if(b)b.innerHTML=playing?STOP+'Stop':PLAY+'Listen'};

// ---- sound: a singing bowl and low drone stand in for her voice
let ac=null,bus=null,timers=[],riser=null;const later=(f,ms)=>timers.push(setTimeout(f,ms));
const wake=()=>{try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!=='running')ac.resume()}catch(e){}return ac};
function out(){if(!wake())return null;if(!bus){bus=ac.createGain();bus.gain.value=.5;bus.connect(ac.destination)}return bus}
function tone(f,g,wait,a,d){if(!out())return;const t=ac.currentTime+.02+wait,o=ac.createOscillator(),e=ac.createGain();o.frequency.value=f;e.gain.setValueAtTime(.0001,t);e.gain.exponentialRampToValueAtTime(g,t+a);e.gain.exponentialRampToValueAtTime(.0001,t+a+d);o.connect(e).connect(bus);o.start(t);o.stop(t+a+d+.1)}
const bowl=(hz,wait=0,k=1)=>[[2,.16],[5.43,.07],[10.7,.03]].forEach(([m,g])=>tone(hz*m,g*k,wait,.012,3.6/Math.sqrt(m))),drone=(hz,len)=>[[1,.22],[1.503,.1],[2.005,.08]].forEach(([m,g])=>tone(hz*m,g,0,1.6,len));
function hush(){timers.forEach(clearTimeout);timers=[];S.talking=false;playing=false;if(bus){const g=bus;bus=null;g.gain.setTargetAtTime(0,ac.currentTime,.25);setTimeout(()=>g.disconnect(),1800)}const q=$('#panel .say');q&&q.classList.add('quiet');label()}
function speak(){hush();const p=PHASES[S.phase],q=$('#panel .say');playing=true;label();drone(p.hz,10);q.classList.remove('quiet');
 [...q.children].forEach((s,i)=>{s.classList.remove('lit');bowl(p.hz*[1,1.125,1.5][i],.3+i*2.9);later(()=>{s.classList.add('lit');S.talking=true},300+i*2900);later(()=>{S.talking=false},2500+i*2900)});later(hush,9600)}
const murmur=ms=>{S.talking=true;later(()=>{S.talking=false},ms)};

// ---- hold a moon and its light builds
let held=null;const HOLD=2400;
function holdOn(b,e){wake();held={i:+b.dataset.p,t:performance.now(),x:e.clientX,y:e.clientY,done:false};S.holdI=held.i;
 const hz=PHASES[held.i].hz;try{if(ac){const o=ac.createOscillator(),o2=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter(),t=ac.currentTime;o.type='sawtooth';o2.type='sawtooth';o.frequency.setValueAtTime(hz,t);o2.frequency.setValueAtTime(hz*1.506,t);o.frequency.linearRampToValueAtTime(hz*1.02,t+2.6);f.type='lowpass';f.frequency.setValueAtTime(90,t);f.frequency.exponentialRampToValueAtTime(1500,t+2.6);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.0001,t+.2);g.gain.exponentialRampToValueAtTime(.11,t+2.5);o.connect(f);o2.connect(f);f.connect(g).connect(ac.destination);o.start();o2.start();riser={o,o2,g}}}catch(x){}
 const tick=()=>{if(!held)return;const q=(performance.now()-held.t-180)/HOLD;S.hold=Math.max(0,Math.min(1,q));scene&&scene.refresh();if(q>=1&&!held.done){held.done=true;S.flash=1;S.hold=0;calm(.5);S.phase=held.i;pick=null;hush();paint();navigator.vibrate&&navigator.vibrate(30);bowl(PHASES[held.i].hz*2,0,1.2);later(speak,900)}else if(!held.done)requestAnimationFrame(tick)};requestAnimationFrame(tick)}
const calm=s=>{if(riser){const r=riser;riser=null;r.g.gain.cancelScheduledValues(ac.currentTime);r.g.gain.setTargetAtTime(.0001,ac.currentTime,s);r.o.stop(ac.currentTime+s*6);r.o2.stop(ac.currentTime+s*6)}};
let skip=false;const holdOff=()=>{if(!held)return;skip=held.done;if(!held.done){calm(.12);S.hold=0}held=null;scene&&scene.refresh()};
all('.moon').forEach(b=>{b.addEventListener('pointerdown',e=>{if(e.button)return;skip=false;holdOn(b,e)});b.addEventListener('contextmenu',e=>e.preventDefault())});
addEventListener('pointerup',()=>{if(held){wake();holdOff()}},{signal});addEventListener('pointercancel',holdOff,{signal});addEventListener('pointermove',e=>{if(held&&!held.done&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>34)holdOff()},{signal});

// ---- find my day
function dayForm(){const t=new Date(),iso=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 $('#day').innerHTML=`<h2>Find my day</h2><form class="form" id="dform" novalidate><label for="first">First day of your last period<input type="date" id="first" max="${iso(t)}" required></label>
<label for="len">How long is your cycle, from one period to the next?<select id="len"><option value="0">I’m not sure</option>${Array.from({length:25},(_,i)=>`<option value="${i+21}"${me&&me.n===i+21&&!me.guess?' selected':''}>${i+21} days</option>`).join('')}</select></label>
<p class="err" id="derr" role="alert"></p><button class="solid">Show my day</button></form><p class="note">Your dates stay on this screen. They are not saved or sent to anyone, and they disappear when you close the page.</p>`;if(me)$('#first').value=new Date(me.start).toISOString().slice(0,10)}
function findDay(){const v=$('#first').value,err=m=>{$('#derr').textContent=m;$('#first').focus()};if(!/^\d{4}-\d\d-\d\d$/.test(v))return err('Choose the first day of your last period.');
 const[y,m,d]=v.split('-').map(Number),start=Date.UTC(y,m-1,d),n0=+$('#len').value,n=n0||28,day=Math.round((today()-start)/DAY)+1;
 if(day<1)return err('That date is in the future. Choose the day your last period began.');if(day>n+60)return err('That was a while ago. Enter your most recent period. If you have not had one in over 60 days, talk with your health care provider.');
 me={start,n,day,guess:!n0};S.cycle=mkCycle(n);hush();pick=null;const isLate=day>n,spot=Math.min(day,n);S.you=spot;S.youKey++;const a=ringAngle(spot),tag=$('#you');tag.classList.remove('on');tag.textContent=isLate?'You':`You, day ${day}`;tag.style.cssText=at(Math.cos(a)*.8,Math.sin(a)*.8);
 const c=S.cycle,ph=phaseOf(spot,c),sky=skyNow(),mq=Math.floor(((sky.e+45)%360)/90),df=(mq-ph+4)%4,next=start+n*DAY;
 const moonLine=`Tonight’s moon is a ${sky.n}, ${sky.lit}% lit. `+(df===0?'You and the sky are in the same season.':df===2?'You are on the opposite side of the circle from the sky.':'You and the sky are keeping different time.')+' Every pattern is natural.';
 $('#day').innerHTML=isLate?`<p class="big">Your period may be late</p><p>By your numbers, it was due around ${show(next)}. Cycles often shift by a few days.</p><p>Pause the herbs for now. If there is any chance you could be pregnant, take a test.</p><p>${moonLine}</p><div class="acts"><button class="line" data-do="edit">Change my dates</button><button class="line" data-do="clear">Clear</button></div>`
 :`<p class="big">Day ${day}, ${PHASES[ph].name.toLowerCase()}</p><p>Your next period may begin around ${show(next)}.${me.guess?' We used a 28-day cycle because you weren’t sure.':''}</p><p>${moonLine}</p><div class="acts"><button class="line" data-do="edit">Change my dates</button><button class="line" data-do="clear">Clear</button></div><p class="note">This is an estimate. Please don’t use it to prevent or plan a pregnancy.${n>35?' If your cycles are often longer than 35 days, mention it to your health care provider.':''}</p>`;
 $('#t-day').setAttribute('aria-expanded','false');scrollTo({top:0,behavior:'smooth'});bowl(196,0,.8);
 later(()=>{if(!isLate)S.phase=ph;paint();tag.classList.add('on');bowl(PHASES[ph].hz*2,0,1);if(!isLate)later(speak,700)},matchMedia('(prefers-reduced-motion:reduce)').matches?50:2500)}
function clearDay(){hush();me=null;S.you=null;S.cycle=mkCycle(28);$('#you').classList.remove('on');$('#day').innerHTML='';$('#t-day').setAttribute('aria-expanded','false');paint()}

// ---- meet the herb
let plant=null;const sheet=$('#sheet');
const CARE='<p class="care">Do not take this if you are or might be pregnant. Ask your health care provider first if you take medicine or have a health condition. These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease.</p>';
const rows=a=>a.filter(x=>x[1]).map(x=>`<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
// g = -1 shows the whole formula, otherwise the story of one herb inside it
function meet(k,g=-1){hush();pick=k;if(!PHASES[S.phase].herbs.includes(k))S.phase=k==='roh'?1:3;paint();const h=HERBS[k],many=h.grow.length>1,hd=herbDates(h),one=many?g>=0:true;if(!many)g=0;
 const s=one&&STORIES[h.grow[g][0]],prep=[['How to prepare it',h.how.join('<br>')],['When to take it',`${h.when}${hd?` <strong>${hd}</strong>`:''} ${h.max||''}`]];
 const story=s?[['Its story',s.story],['Where it grows',s.home],['Its energy',s.energy],['Traditional benefits',s.gifts],[many?`Why it belongs in ${h.name}`:'Why we use it',s.why[k]],['Take care',s.care]]:[];
 $('#about').innerHTML=`<h2 id="hname">${one?h.grow[g][1]:h.name}</h2><p class="tag">${s?s.latin:h.sub}</p>${many?`<p class="lead">${one?`One of the herbs in ${h.name}.`:'Touch an herb to hear its story.'}</p><div class="pick${one?' row':''}"><button data-g="-1" aria-pressed="${!one}">The whole blend</button>${h.grow.map((x,i)=>`<button data-g="${i}" aria-pressed="${i===g}">${x[1]}</button>`).join('')}</div>`:''}
<dl>${rows(many?(one?story:[['Where it grows',h.home],['Good to know',h.know],...prep]):[...story,...prep])}</dl>
${one&&many?'':`<div class="acts">${h.tea?`<button class="solid" data-tea="${k}">Begin the tea ritual</button>`:''}</div><p>${h.links.map(l=>`<a href="${SITE+l[1]}">See the ${l[0]}</a>`).join('')}</p>`}${CARE}`;
 const on=$('#about .row [aria-pressed=true]');if(!sheet.open){sheet.showModal();sheet.scrollTop=0}if(on){const r=on.parentElement;r.scrollLeft=on.offsetLeft-r.offsetLeft-(r.clientWidth-on.offsetWidth)/2}plant&&plant.stop();plant=growPlant($('#plant'),h.grow[Math.max(0,g)][0]);bowl(262,0,.5);bowl(330,.9,.35);bowl(392,1.9,.35)}
sheet.addEventListener('close',()=>{plant&&plant.stop();plant=null});

// ---- tea ritual: tea, intention, breath, steep, one question
const rite=$('#rite');let R=null,raf=0;
const riteOpen=k=>{if(sheet.open)sheet.close();hush();R={tea:k||null,aim:''};root.classList.add('rite');rite.hidden=false;S.near=true;S.fill=0;scrollTo({top:0});k?askAim():askTea()};
function riteClose(){cancelAnimationFrame(raf);hush();R=null;S.near=false;S.fill=0;S.breath=0;root.classList.remove('rite');rite.hidden=true;rite.innerHTML='';scrollTo({top:0});scene&&scene.refresh()}
const step=(h,quit=true)=>{rite.innerHTML=h+(quit?'<div><button class="quit" data-do="quit">Leave the ritual</button></div>':'');const f=rite.querySelector('h2');if(f){f.tabIndex=-1;f.focus({preventScroll:true});f.style.outline='none'}scene&&scene.refresh()};
const askTea=()=>{step(`<h2>Which tea is with you?</h2><div class="pick">${['sjb','plus'].map(k=>`<button data-brew="${k}">${HERBS[k].name}</button>`).join('')}</div><p class="note">Do not take these teas if you are or might be pregnant.</p>`);bowl(147)};
function askAim(){const h=HERBS[R.tea],c=S.cycle,off=me&&!(me.day<=me.n&&h.on(me.day,c));
 step(`<h2>What do you want from this cup?</h2><div class="pick">${AIMS[S.phase].map(a=>`<button data-aim="${a}">${a}</button>`).join('')}</div><form id="own" class="acts"><label for="aim" style="flex:1 1 200px;text-align:left">Or use your own words<input id="aim" maxlength="60" autocomplete="off"></label><button class="line" style="align-self:end">Use mine</button></form>${off?`<p class="note">You are outside the days for this tea. ${me.day>me.n?'Your period may be late, so pause it for now.':herbDates(h)} You can do this ritual with plain warm water today.</p>`:'<p class="note">Do not take this tea if you are or might be pregnant.</p>'}`);bowl(165)}
function pour(){step(`<h2>Pour your water</h2><p>Use ${HERBS[R.tea].tea.put}. Cover your cup so the steam stays in.</p><div class="acts"><button class="solid" data-do="breathe">It’s covered</button></div>`);bowl(147)}
function breathe(){hush();step('<h2 id="bw">Breathe in</h2><p class="count" id="bc">4</p><p>Let your breath follow the light in the womb.</p><div class="acts"><button class="line" data-do="steep">Go to the steeping</button></div>');const IN=4,OUT=6,N=5,t0=performance.now();let last=-1;
 const f=()=>{const t=(performance.now()-t0)/1000,k=Math.floor(t/(IN+OUT)),q=t%(IN+OUT),inn=q<IN;if(!R||!$('#bw'))return;if(k>=N){S.breath=0;return steepAsk()}S.breath=inn?.5-.5*Math.cos(Math.PI*q/IN):.5+.5*Math.cos(Math.PI*(q-IN)/OUT);$('#bc').textContent=Math.ceil(inn?IN-q:IN+OUT-q);const key=k*2+(inn?0:1);if(key!==last){last=key;$('#bw').textContent=inn?'Breathe in':'Breathe out';bowl(inn?147:110,0,.7)}scene&&scene.refresh();raf=requestAnimationFrame(f)};f()}
const steepAsk=()=>{S.breath=0;step(`<h2>How long will it steep?</h2><p>Longer makes a stronger cup.</p><div class="pick">${[15,20,30].map(m=>`<button data-min="${m}">${m} minutes</button>`).join('')}</div>`);bowl(165)};
function steep(min){hush();cancelAnimationFrame(raf);const len=min*6e4,end=Date.now()+len,words=PHASES[S.phase].say;let w=-1;step(`<h2 id="aimline"></h2><p class="count" id="clock" role="timer" aria-live="off"></p><p class="say" id="word"></p><p class="note">Keep this page open. A bowl will ring when your tea is ready.</p><div class="acts"><button class="line" data-do="ready">My tea is ready</button></div>`);$('#aimline').textContent=R.aim;drone(PHASES[S.phase].hz,9);
 const f=()=>{if(!R||!$('#clock'))return;const left=Math.max(0,end-Date.now()),q=1-left/len,s=Math.ceil(left/1000);$('#clock').textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;S.fill=Math.max(.001,q);const i=Math.min(words.length-1,Math.floor(q*words.length));if(i!==w){w=i;$('#word').textContent=words[i];bowl(PHASES[S.phase].hz*[1,1.125,1.5][i],0,.9);murmur(2300)}scene&&scene.refresh();if(left<=0)return ready();raf=requestAnimationFrame(f)};f()}
function ready(){cancelAnimationFrame(raf);hush();S.fill=1;S.holdI=2;S.flash=1;bowl(196,0,1.3);bowl(294,.5,1);bowl(392,1,.9);murmur(2200);step(`<h2>Your cup is ready</h2><p>Strain it, let it cool a little, and take your first sip slowly.</p><p class="say">${ASK[S.phase]}</p><label for="words" class="note">Write if you want to. Your words stay on this screen and are not saved.</label><textarea id="words"></textarea><div class="acts"><button class="solid" data-do="quit">Finish</button><button class="line" data-do="copy">Copy my words</button></div><p class="note"><a style="color:var(--gold)" href="${SITE}womb_wellness_journal">Keep writing in the Cycle Syncing planner</a></p>`,false)}

root.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='dform')findDay();if(e.target.id==='own'){const v=$('#aim').value.trim();if(v){R.aim=v;pour()}else $('#aim').focus()}});
const DO={edit(){dayForm();$('#t-day').setAttribute('aria-expanded','true')},clear:clearDay,quit:riteClose,breathe,steep(){cancelAnimationFrame(raf);steepAsk()},ready,copy(b){const v=$('#words').value;navigator.clipboard?.writeText(v).then(()=>{b.textContent='Copied'},()=>{$('#words').select();b.textContent='Select and copy'})}};
root.addEventListener('click',e=>{const a=e.target.closest('a[href^="/"]');if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();go(a.getAttribute('href'));return}
 const b=e.target.closest('button');if(!b)return;wake();const d=b.dataset;
 if(d.p){if(skip){skip=false;return}hush();S.phase=+d.p;pick=null;paint()}
 else if(d.h)meet(d.h);else if(d.g){meet(pick,+d.g);sheet.scrollTo({top:0,behavior:'smooth'})}else if(d.tea)riteOpen(d.tea);
 else if(d.brew){R.tea=d.brew;askAim()}else if(d.aim){R.aim=d.aim;pour()}else if(d.min)steep(+d.min);else if(d.do)DO[d.do](b);
 else if(b.id==='hear')playing?hush():speak();else if(b.id==='shut')sheet.close();else if(b.id==='t-rite')riteOpen();
 else if(b.id==='t-day'){const o=b.getAttribute('aria-expanded')==='true';b.setAttribute('aria-expanded',!o);if(o)$('#day').innerHTML='';else{dayForm();$('#day').scrollIntoView({behavior:'smooth',block:'center'})}}});
skyNow();document.addEventListener('visibilitychange',()=>{document.hidden||skyNow()},{signal});paint();
const plain=()=>root.classList.add('still');
try{const r=startScene($('#sky'),$('#wheel'),S,signal);r?r.then(s=>{if(!s)return;scene=s;$('#sky').classList.add('on')}).catch(plain):plain()}catch(e){console.warn('The womb page is showing without its moving scene:',e);plain()}
return()=>{cancelAnimationFrame(raf);held=null;calm(.1);hush();ctl.abort();plant&&plant.stop();if(sheet.open)sheet.close();try{ac&&ac.close()}catch(e){}root.innerHTML='';root.classList.remove('rite','still')};
}
