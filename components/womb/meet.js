// Meet a product or an herb one idea at a time, in the spirit of the Find My Path quiz.
import { growPlant } from './plants.js';
import { STORIES } from './herbs.js';
import { worldMap } from './map.js';

const CAUTION = 'Do not use if you are or might be pregnant. Ask your health care provider first if you take medicine or have a health condition.';
const FDA = 'These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease.';
const TOPICS = ['Its story', 'Where it grows', 'Its energy', 'Traditional benefits', '', 'Take care'];

/** ctx: { sheet, HERBS, cycle(), dates(h), chime(step), onTea(key), go(path) } */
export function meeting(ctx) {
  const { sheet, HERBS } = ctx, $ = s => sheet.querySelector(s);
  let key = null, at = null, trail = [], plant = null, shown = null, parade = 0;
  const h = () => HERBS[key], many = () => h().grow.length > 1, story = i => STORIES[h().grow[i][0]], name = i => h().grow[i][1];
  const big = (label, d, n) => `<button class="opt" data-${d} style="--n:${n}"><span>${label}</span></button>`;
  const say = (top, title, text, rest = '') => `${top ? `<p class="topic">${top}</p>` : ''}<h2 id="hname" tabindex="-1">${title}</h2>${text ? `<p class="soft">${text}</p>` : ''}${rest}`;

  function show(id, much, glow) { // the plant on stage, how far it has grown, and the light around it
    if (shown !== id) { plant && plant.stop(); plant = growPlant($('#plant'), id); shown = id; }
    plant.grow(much); plant.aura(glow);
  }
  const ring = () => { // her cycle as a ring, with this product's days lit
    const c = ctx.cycle(), o = c.ov + .5, dots = [];
    for (let d = 1; d <= c.n; d++) { const a = Math.PI * (d <= o ? 1.5 - (d - 1) / (o - 1) : .5 - (d - o) / (c.n + 1 - o)), on = h().on(d, c); dots.push(`<circle class="${on ? 'lit' : ''}" cx="${(100 + 80 * Math.cos(a)).toFixed(1)}" cy="${(100 - 80 * Math.sin(a)).toFixed(1)}" r="${on ? 6 : 3.4}"/>`); }
    return `<svg viewBox="-34 -14 268 228" role="img" aria-label="Your cycle with the days for ${h().name} lit">${dots.join('')}<text x="100" y="0">Ovulation</text><text x="100" y="204">Period begins</text><text class="mid" x="100" y="94">From day ${h().from(c)}</text><text class="mid" x="100" y="118">to day ${(h().to(c) - 1) % c.n + 1}</text></svg>`;
  };

  function view() {
    const c = h(), one = at.herb != null, s = one && story(at.herb), step = at.step;
    let words = '', extra = '', topics = 0; clearInterval(parade);
    if (one) {
      topics = 6; const T = TOPICS.map((t, i) => i === 4 ? (many() ? `Why it’s in ${c.name}` : 'Why we use it') : t), next = step < 6 ? big(step ? `${T[step]}` : 'Hear its story', 'next', 2) : '';
      show(c.grow[at.herb][0], [.34, .46, .56, .72, .84, .93, 1][step], step === 3 ? s.energy[2] : null);
      if (step === 0) words = say('', name(at.herb), s.hook, `<p class="fine">${s.latin}</p><div class="opts">${next}</div>`);
      if (step === 1) words = say(T[0], s.story[0], s.story[1], `<div class="opts">${next}</div>`);
      if (step === 2) { words = say(T[1], s.home[0], s.home[1], `<div class="opts">${next}</div>`); extra = worldMap(s.home[2], s.home[1]); }
      if (step === 3) words = `<p class="topic">${T[2]}</p><h2 id="hname" tabindex="-1" class="three" style="--glow:${s.energy[2]}">${s.energy[0].map((w, i) => `<span style="--n:${i}">${w}</span>`).join(' ')}</h2><p class="soft">${s.energy[1]}</p><div class="opts">${next}</div>`;
      if (step === 4) words = `<h2 id="hname" tabindex="-1" class="small">${T[3]}</h2><ul class="gifts">${s.gifts[0].map((g, i) => `<li style="--n:${i}">${g}</li>`).join('')}</ul><p class="soft">${s.gifts[1]}</p><div class="opts">${next}</div>`;
      if (step === 5) words = say(T[4], s.why[key][0], s.why[key][1], `<div class="opts">${next}</div>`);
      if (step === 6) {
        const n = (at.herb + 1) % c.grow.length;
        words = `<h2 id="hname" tabindex="-1" class="small">${T[5]}</h2><ul class="care-list">${s.care.map(x => `<li>${x}.</li>`).join('')}</ul><div class="opts">${many() ? big(`Meet ${name(n)}`, `herb="${n}"`, 1) + big(`Back to ${c.name}`, 'home', 2) : big('How to prepare it', 'prep', 1) + big('When to take it', 'when', 2)}</div><p class="fine">${CAUTION} ${FDA}</p>`;
      }
    } else if (at.page === 'herbs') {
      show(c.grow[0][0], 1, null);
      words = say('', 'Which herb is calling you?', '', `<div class="opts grid">${c.grow.map((g, i) => big(g[1], `herb="${i}"`, i)).join('')}</div>`);
    } else if (at.page === 'prep') {
      show(c.grow[0][0], 1, null); const f = at.form != null ? c.forms[at.form] : c.forms.length === 1 ? c.forms[0] : null;
      words = !f ? say('', 'Which one do you have?', '', `<div class="opts">${c.forms.map((x, i) => big(x.name, `form="${i}"`, i)).join('')}</div>`)
        : say(f.name, f.amount, f.of, `<ol class="steps">${f.steps.map((x, i) => `<li style="--n:${i}">${x}</li>`).join('')}</ol><div class="opts">${big('When to take it', 'when', 3)}${f.tea ? big('Begin the tea ritual', 'tea', 4) : ''}</div><p class="fine">${CAUTION}</p>`);
    } else if (at.page === 'when') {
      show(c.grow[0][0], .2, null); extra = ring();
      words = say('When to take it', c.start, c.stop, `${ctx.dates(c) ? `<p class="yours">${ctx.dates(c)}</p>` : ''}${c.max ? `<p class="soft">${c.max}</p>` : ''}<div class="opts">${big('How to prepare it', 'prep', 1)}</div><p class="fine">Every cycle is different, so these days are a guide. ${CAUTION}</p>`);
    } else if (at.page === 'shop') {
      show(c.grow[0][0], 1, null);
      words = say('', 'Which one would you like to see?', '', `<div class="opts">${c.links.map((l, i) => big(l[0][0].toUpperCase() + l[0].slice(1), `go="${i}"`, i)).join('')}</div>`);
    } else {
      show(c.grow[0][0], 1, null);
      // the herbs of a blend take turns on stage
      if (many() && !matchMedia('(prefers-reduced-motion:reduce)').matches) { let i = 0; parade = setInterval(() => { i = (i + 1) % c.grow.length; show(c.grow[i][0], 1, null); }, 7500); }
      words = say('', c.name, c.sub, `<div class="opts grid">${big(many() ? 'Meet the herbs' : 'Meet the herb', many() ? 'herbs' : 'herb="0"', 0)}${big('How to prepare it', 'prep', 1)}${big('When to take it', 'when', 2)}${big('See it in the shop', 'shop', 3)}${c.tea ? big('Begin the tea ritual', 'tea', 4) : ''}</div>`);
    }
    $('.words').innerHTML = words; $('.words').className = `words${one ? ` s${step}` : ''}`; $('.extra').innerHTML = extra; sheet.classList.toggle('with-extra', !!extra);
    $('.moons').innerHTML = topics ? Array.from({ length: 7 }, (_, i) => `<button data-step="${i}" class="${i < step ? 'done' : i === step ? 'now' : ''}" aria-label="${i ? TOPICS[i - 1] || 'Why we use it' : name(at.herb)}"${i === step ? ' aria-current="step"' : ''}></button>`).join('') : '';
    $('[data-back]').style.visibility = trail.length || (one && step) ? 'visible' : 'hidden';
    sheet.scrollTop = 0; const t = $('#hname'); t && t.focus({ preventScroll: true });
  }
  const to = (next, keep = true) => { if (keep && at) trail.push(at); at = next; view(); ctx.chime(at.step || 0); };
  const back = () => { if (at.herb != null && at.step) { at = { herb: at.herb, step: at.step - 1 }; view(); } else if (trail.length) { at = trail.pop(); view(); } };
  const step = n => { if (at.herb != null && n >= 0 && n <= 6) { at = { herb: at.herb, step: n }; view(); ctx.chime(n); } };

  const shop = i => { const p = `/offerings/${h().links[i][1]}`; sheet.close(); ctx.go(p); };
  sheet.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('close' in d) sheet.close(); else if ('back' in d) back(); else if ('next' in d) step(at.step + 1); else if (d.step) step(+d.step);
    else if ('herbs' in d) to({ page: 'herbs' }); else if (d.herb) to({ herb: +d.herb, step: 0 }, at.herb == null);
    else if ('home' in d) { trail = []; to({ page: 'menu' }, false); } else if ('prep' in d) to({ page: 'prep' }); else if (d.form) to({ page: 'prep', form: +d.form });
    else if ('when' in d) to({ page: 'when' }); else if ('tea' in d) ctx.onTea(key); else if ('shop' in d) h().links.length > 1 ? to({ page: 'shop' }) : shop(0); else if (d.go) shop(+d.go);
  });
  sheet.addEventListener('keydown', e => { if (at && at.herb != null) { if (e.key === 'ArrowRight') step(at.step + 1); if (e.key === 'ArrowLeft') step(at.step - 1); } });
  let x0 = null, y0 = 0; // swipe between cards
  sheet.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null; if (Math.abs(dx) > 60 && Math.abs(dx) > 1.8 * Math.abs(dy)) { if (dx < 0) { if (at.herb != null) step(at.step + 1); } else back(); } }, { passive: true });
  const end = () => { clearInterval(parade); plant && plant.stop(); plant = null; shown = null; at = null; trail = []; };
  sheet.addEventListener('close', end);
  return { open(k) { key = k; trail = []; at = { page: 'menu' }; if (!sheet.open) sheet.showModal(); view(); ctx.chime(0); }, end };
}
