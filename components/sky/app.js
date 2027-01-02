// The Living Sky page. mount(root, go) builds it inside one element and returns a function that takes it down.
import { Sky } from './scene.js';
import { KEYS, report, place as spot, longitude, signOf, SIGNS } from './ephemeris.js';
import { GRAHAS } from './grahas.js';
import { makeSound } from './sound.js';

const DAY = 864e5, ICON = {
  play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3v14l12-7z" fill="currentColor"/></svg>', stop: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z" fill="currentColor"/></svg>',
  back: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 12.5A6 6 0 1 1 15 6.6M15.6 2.8v4.4h-4.4" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
};
const SHELL = `<section class="stage" aria-label="The sky of the nine grahas"><canvas aria-hidden="true"></canvas>
<header><h1>The Living Sky</h1><p class="sub"></p></header>
<div class="tags">${KEYS.map(k => `<button class="tag" data-k="${k}" style="--c:${GRAHAS[k].color}">${GRAHAS[k].name.replace('The ', '')}<i hidden>${ICON.back}</i></button>`).join('')}<span class="here">You</span></div>
<div class="time"><div class="when"><p class="date"></p><button data-do="now">Back to now</button></div><input type="range" min="-365" max="365" step=".25" value="0" aria-label="Move through time, in days from now"><div class="acts"><button data-do="year"></button><button data-do="music"></button><button data-do="list">List</button></div></div>
<div class="card" hidden><div class="in"></div><div class="nav"><button data-do="prev"></button><button data-do="all">Whole sky</button><button data-do="next"></button></div></div></section>
<section class="list" aria-labelledby="list-h"><h2 id="list-h">Where they stand</h2><p class="on"></p><ul>${KEYS.map(k => `<li><button data-k="${k}" style="--c:${GRAHAS[k].color}"><b>${GRAHAS[k].name}</b><strong></strong><span></span><em></em></button></li>`).join('')}</ul></section>
<p class="about">These are the star signs of Jyotish, measured from the stars themselves. Your Western sign is measured from the seasons, so it is often one sign later. A turning arrow means a planet is retrograde. The circles show order, not true distance.<button data-do="watch">Tithi and moon dates</button></p>`;

/** opts.at: open the sky at another moment, for testing. opts.focus: go straight to one graha. */
export function mount(root, go, { at = null, focus: first = null } = {}) {
  root.innerHTML = SHELL; const $ = s => root.querySelector(s), ctl = new AbortController(), { signal } = ctl, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const base = at ?? Date.now(), t0 = Date.now(), real = () => base + Date.now() - t0, S = { ms: base, focus: null, hot: null, push: 0, held: false }, sound = makeSound();
  const tags = Object.fromEntries(KEYS.map(k => [k, { el: $(`.tag[data-k=${k}]`), side: 0 }])), range = $('input'), card = $('.card'), stage = $('.stage'); let off = 0, year = 0, sky = null, raf = 0;
  const date = (ms, y = true) => new Date(ms).toLocaleDateString(undefined, { month: 'long', day: 'numeric', ...(y ? { year: 'numeric' } : {}) }), sameYear = ms => new Date(ms).getFullYear() === new Date(S.ms).getFullYear();

  // ---- words
  const day = ms => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear(ms) ? {} : { year: 'numeric' }) });
  function words() {
    const k = S.focus, g = GRAHAS[k], r = report(k, S.ms), i = KEYS.indexOf(k), name = j => GRAHAS[KEYS[(j + 9) % 9]].name;
    const moves = r.node ? 'Always backward' : r.back ? `Retrograde${r.turnsAt ? ` until ${day(r.turnsAt)}` : ''}` : r.turnsAt ? `Forward until ${day(r.turnsAt)}` : 'Always forward';
    $('.in').innerHTML = `<h2 tabindex="-1">${g.name}</h2><p class="san">${g.san}${g.day ? `, honored on ${g.day}s` : ''}</p><p class="where">${r.degree}° ${r.sign}${r.dignity ? `, ${r.dignity}` : ''}<span>in the mansion of ${r.mansion[0]}, “${r.mansion[1]}”</span></p>
<p class="line">${g.line}</p><p class="text">${g.text}</p><dl><div><dt>Motion</dt><dd>${moves}</dd></div>${r.entersAt ? `<div><dt>Next sign</dt><dd>${r.enters} around ${day(r.entersAt)}</dd></div>` : ''}</dl>`;
    $('[data-do=prev]').textContent = name(i - 1); $('[data-do=next]').textContent = name(i + 1); card.style.setProperty('--c', g.color);
  }
  function paint() {
    const now = Math.abs(off) < .2 && !year; $('.sub').textContent = now ? 'The nine grahas, right now. Touch one.' : 'The nine grahas on this day. Touch one.';
    $('.date').textContent = date(S.ms); range.setAttribute('aria-valuetext', date(S.ms)); $('[data-do=now]').hidden = now; list(); $('[data-do=year]').innerHTML = year ? `${ICON.stop}Stop` : `${ICON.play}Watch a year`; $('[data-do=music]').innerHTML = sound.on ? `${ICON.stop}Music` : `${ICON.play}Music`; $('[data-do=music]').setAttribute('aria-label', sound.on ? 'Stop the music' : 'Play the music');
    KEYS.forEach(k => { tags[k].el.lastElementChild.hidden = k === 'rahu' || k === 'ketu' || !tags[k].back; });
  }
  let listed = 0; const list = () => { // nine lines of plain words, kept in step with the sky
    if (Math.abs(S.ms - listed) < 6e4 || (year && Math.abs(S.ms - listed) < DAY)) return; listed = S.ms; $('.on').textContent = Math.abs(off) < .2 ? `Right now, ${date(S.ms)}` : date(S.ms);
    KEYS.forEach(k => { const r = spot(k, S.ms), b = $(`.list [data-k=${k}]`); b.children[1].textContent = `${r.degree}° ${r.sign}`; b.children[2].textContent = r.mansion; b.children[3].textContent = r.note; });
  };
  let asked = 0; const motion = () => { asked = S.ms; KEYS.forEach(k => { const a = longitude(k, S.ms - 36e5), b = longitude(k, S.ms + 36e5); const was = tags[k].back; tags[k].back = ((b - a + 540) % 360) - 180 < 0; if (was !== tags[k].back) tags[k].wide = 0; }); };
  const moved = () => { S.ms = real() + off * DAY; range.value = off; if (Math.abs(S.ms - asked) > DAY / 2) motion(); paint(); sky?.refresh(); };

  // ---- going to a graha and back
  function focus(k) { stopYear(); S.focus = k; S.hot = null; stage.classList.toggle('near', !!k); card.hidden = !k; if (k) { words(); card.scrollTop = 0; const c = $('.in'); c.getAnimations?.().forEach(a => a.cancel()); if (!still) c.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 350, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }); $('.in h2').focus({ preventScroll: true }); sound.bowl(GRAHAS[k].hz, 0, .8); } sky?.refresh(); }
  const walk = d => { if (S.focus) focus(KEYS[(KEYS.indexOf(S.focus) + d + 9) % 9]); };
  function stopYear() { if (year) { year = 0; cancelAnimationFrame(raf); paint(); } }
  function goYear() { if (year) return stopYear(); const from = Math.abs(off) > 364 ? 0 : off, n = performance.now(); year = 1; const f = t => { if (!year) return; off = Math.min(365, from + Math.max(0, t - n) / 1000 * 11); moved(); if (off >= 365) return stopYear(); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); paint(); }

  // ---- names beside the grahas: each takes the clearest side and keeps it while it can
  const SIDES = [[1, 0], [-1, 0], [0, -1], [0, 1], [.8, -1], [-.8, -1], [.8, 1], [-.8, 1]];
  function place(at, e, earth, show) {
    const W = stage.clientWidth, done = [], discs = KEYS.map(k => at[k]), calm = e < .5;
    const box = (p, t, s) => { const w = t.wide, h = 30, x = s[0] === 0 ? p.x - w / 2 : s[0] === 1 ? p.x + p.r + 5 : s[0] === -1 ? p.x - p.r - 5 - w : s[0] > 0 ? p.x + p.r * .5 : p.x - p.r * .5 - w, y = s[1] === 0 ? p.y - h / 2 : s[1] < 0 ? p.y - p.r - h : p.y + p.r; return [Math.min(W - w - 4, Math.max(4, x)), y, w, h]; };
    const over = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
    for (const k of KEYS) {
      const t = tags[k], p = at[k]; if (!t.wide) t.wide = t.el.offsetWidth; const cost = i => { const b = box(p, t, SIDES[i]); let c = i * 3; for (const d of done) c += over(b, d) * 2; discs.forEach((d, j) => { if (KEYS[j] !== k) c += over(b, [d.x - d.r, d.y - d.r, d.r * 2, d.r * 2]) * 1.5; }); c += over(b, [earth.x - 16, earth.y - 16, 32, 50]); return c; };
      if (!t.on && show > 0) { t.on = 1; t.el.style.pointerEvents = 'auto'; } let best = t.side, low = cost(best) * .7 - 25; SIDES.forEach((_, i) => { const c = cost(i); if (c < low) { low = c; best = i; } }); t.side = best; const b = box(p, t, SIDES[best]); done.push(b);
      t.x = t.x == null ? b[0] : t.x + (b[0] - t.x) * (still ? 1 : .3); t.y = t.y == null ? b[1] : t.y + (b[1] - t.y) * (still ? 1 : .3);
      t.el.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px)`; t.el.style.opacity = Math.max(0, 1 - e * 3) * p.pop; t.el.style.visibility = calm ? '' : 'hidden';
      t.p = p;
    }
    const h = $('.here'); h.style.transform = `translate(${earth.x}px,${earth.y + 11}px) translateX(-50%)`; h.style.opacity = Math.max(0, 1 - e * 3) * show;
  }

  // ---- touch: drag to turn the wheel, tap a graha or its name
  const cv = $('canvas'); let d = null; const hit = (x, y) => { let best = null, low = 30; for (const k of KEYS) { const p = tags[k].p; if (!p) continue; const q = Math.hypot(p.x - x, p.y - y) - p.r; if (q < low) { low = q; best = k; } } return best; };
  const xy = ev => { const b = cv.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; };
  cv.addEventListener('pointerdown', ev => { const [x, y] = xy(ev); d = { x, y, x0: x, y0: y, far: 0 }; S.held = true; });
  addEventListener('pointermove', ev => {
    const [x, y] = xy(ev); if (sky && ev.pointerType === 'mouse') { sky.p.x += (x / sky.W * 2 - 1 - sky.p.x) * .12; sky.p.y += (y / sky.H * 2 - 1 - sky.p.y) * .12; }
    if (!d) { if (ev.pointerType === 'mouse' && !S.focus && ev.target === cv) { const h = hit(x, y); if (h !== S.hot) { S.hot = h; cv.style.cursor = h ? 'pointer' : 'grab'; } } return; }
    const e = sky && !S.focus && sky.mid; d.far = Math.max(d.far, Math.hypot(x - d.x0, y - d.y0));
    if (e && d.far > 6) { const a = Math.atan2(y - e.y, x - e.x), b = Math.atan2(d.y - e.y, d.x - e.x); let t = (b - a) * 180 / Math.PI; t = ((t + 540) % 360) - 180; S.push = Math.max(-14, Math.min(14, t)); sky.refresh(); } d.x = x; d.y = y;
  }, { signal, passive: true });
  const up = ev => { if (!d) return; const q = d; d = null; S.held = false; const [x, y] = xy(ev); if (ev.type === 'pointercancel') return; if (q.far < 8 && !S.focus) { const h = hit(x, y); if (h) focus(h); } else if (S.focus && Math.abs(x - q.x0) > 50) walk(x < q.x0 ? 1 : -1); };
  addEventListener('pointerup', up, { signal }); addEventListener('pointercancel', up, { signal });
  let sx = null, sy = 0; card.addEventListener('touchstart', ev => { sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; }, { passive: true }); card.addEventListener('touchend', ev => { const c = ev.changedTouches[0], q = c.clientX - sx; if (Math.abs(q) > 60 && Math.abs(q) > 1.8 * Math.abs(c.clientY - sy)) walk(q < 0 ? 1 : -1); }, { passive: true });
  root.addEventListener('pointerover', ev => { const t = ev.target.closest?.('.tag'); if (t && ev.pointerType === 'mouse') S.hot = t.dataset.k; }); root.addEventListener('pointerout', ev => { if (ev.target.closest?.('.tag')) S.hot = null; }); root.addEventListener('focusin', ev => { if (ev.target.matches('.tag')) S.hot = ev.target.dataset.k; });
  root.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return; if (b.dataset.k) { if (b.closest('.list')) stage.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); return focus(b.dataset.k); } const a = b.dataset.do;
    if (a === 'watch') go('/sky-watch'); if (a === 'list') { stopYear(); $('.list').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); } if (a === 'prev') walk(-1); if (a === 'next') walk(1); if (a === 'all') { const k = S.focus; focus(null); tags[k].el.focus({ preventScroll: true }); S.hot = null; } if (a === 'year') goYear(); if (a === 'now') { stopYear(); const from = off, n = performance.now(); const f = t => { const q = Math.min(1, Math.max(0, t - n) / (still ? 1 : 1100)); off = from * (1 - q) ** 3; if (q === 1) off = 0; moved(); if (q < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); } if (a === 'music') { sound.on ? sound.stop() : sound.play(); paint(); }
  });
  root.addEventListener('keydown', ev => { if (!S.focus) return; if (ev.key === 'ArrowRight') walk(1); if (ev.key === 'ArrowLeft') walk(-1); if (ev.key === 'Escape') focus(null); });
  range.addEventListener('input', () => { stopYear(); off = Math.abs(+range.value) < 4 ? 0 : +range.value; S.ms = real() + off * DAY; if (Math.abs(S.ms - asked) > DAY / 2) motion(); paint(); sky?.refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && sound.on) { sound.stop(); paint(); } }, { signal });

  motion(); paint();
  const begin = () => { if (signal.aborted) return; try { sky = new Sky(cv, S, place, still); if (KEYS.includes(first) && !S.focus) setTimeout(() => !signal.aborted && !S.focus && focus(first), still ? 0 : 1600); cv.addEventListener('webglcontextlost', plain, { once: true }); } catch (e) { console.warn('The sky is showing as a list:', e); plain(); } };
  function plain() { if (signal.aborted) return; stage.classList.add('plain'); KEYS.forEach(k => { const t = tags[k].el; t.removeAttribute('style'); t.insertAdjacentHTML('beforeend', `<small>${SIGNS[signOf(longitude(k, S.ms))]}</small>`); }); }
  Promise.race([document.fonts.load('600 40px "Cormorant Garamond"'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(begin);
  const live = setInterval(() => { if (!off && !year && !document.hidden) { S.ms = real(); paint(); } }, 6e4);
  return () => { ctl.abort(); clearInterval(live); cancelAnimationFrame(raf); year = 0; sound.end(); sky?.dispose(); root.innerHTML = ''; };
}
