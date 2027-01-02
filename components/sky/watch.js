// Cosmic Sky Watch: the Moon, the Sun and the lunar day. mount(root, go) builds it and returns a function that takes it down.
import { MoonSky } from './moon.js';
import { house, lunar, moonAngle } from './ephemeris.js';
import { makeSound } from './sound.js';

const DAY = 864e5, MONTH = 29.530588, PLAY = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3v14l12-7z" fill="currentColor"/></svg>', STOP = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zM12 3h4v14h-4z" fill="currentColor"/></svg>';
const row = (id, name, color) => `<li><button class="${id === 'moon' || id === 'sun' ? 'tall' : ''}" data-row="${id}" style="--c:${color}"><b>${name}</b><strong></strong><span></span><em></em></button></li>`;
const SHELL = `<section class="stage" aria-label="The Moon and the lunar day"><canvas aria-hidden="true"></canvas>
<header><h1>Cosmic Sky Watch</h1><div class="when"><p class="date"></p><button data-do="now">Back to now</button></div></header>
<div class="time"><p class="tithi"></p><p class="phase"></p><input type="range" min="-60" max="60" step=".05" value="0" aria-label="Move through time, in days from now"><div class="acts"><button data-do="month"></button><button data-do="music"></button></div></div></section>
<section class="list" aria-label="The sky in words"><ul>${row('moon', 'The Moon', '#dfe6ff')}${row('sun', 'The Sun', '#ffb347')}${row('new', 'Next new moon', '#39406b')}${row('full', 'Next full moon', '#fff3cf')}</ul></section>
<div class="about"><p>A tithi is a lunar day, one of thirty in each moon cycle. The ring shows all thirty, from new moon at the bottom to full moon at the top. Touch one to go there.</p><button class="gold" data-do="sky">Open the living sky</button><p>See all nine planets and travel through time.</p></div>`;

export function mount(root, go, { at = null } = {}) {
  root.innerHTML = SHELL; const $ = s => root.querySelector(s), ctl = new AbortController(), { signal } = ctl, still = matchMedia('(prefers-reduced-motion:reduce)').matches, sound = makeSound();
  const base = at ?? Date.now(), t0 = Date.now(), real = () => base + Date.now() - t0, S = { ms: base, hot: null }, range = $('input'), stage = $('.stage'), cv = $('canvas'); let off = 0, play = 0, sky = null, raf = 0, last = null, told = 0;
  const day = (ms, o) => new Date(ms).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric', ...o }), clock = ms => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }), isNow = () => Math.abs(off) < .02 && !play;
  const put = (id, a, b, c = '') => { const e = $(`[data-row=${id}]`); e.children[1].textContent = a; e.children[2].textContent = b; e.children[3].textContent = c; };

  function paint(all = true) {
    const now = isNow(); $('.date').textContent = now ? `${day(S.ms)}, ${clock(S.ms)}` : day(S.ms); $('[data-do=now]').hidden = now; range.setAttribute('aria-valuetext', day(S.ms));
    $('[data-do=month]').innerHTML = play ? `${STOP}Stop` : `${PLAY}Watch a month`; const mu = $('[data-do=music]'); mu.innerHTML = `${sound.on ? STOP : PLAY}Music`; mu.setAttribute('aria-label', sound.on ? 'Stop the music' : 'Play the music');
    if (!all && Math.abs(S.ms - told) < 36e5) return; told = S.ms;
    if (!last || S.ms >= Math.min(last.newMoon, last.fullMoon) || S.ms < last.from || S.ms - last.from > DAY) last = { from: S.ms, ...lunar(S.ms) }; const l = { ...lunarNow(S.ms), newMoon: last.newMoon, fullMoon: last.fullMoon };
    $('.tithi').textContent = l.name; $('.phase').textContent = `Lunar day ${l.tithi}, ${l.phase.toLowerCase()}, ${l.lit}% lit`;
    for (const k of ['moon', 'sun']) { const h = house(k, S.ms); put(k, `${h.degree}° ${h.sign}`, `${h.mansion}, “${h.meaning}”`, `Ruled by ${h.ruler}${h.note ? `, ${h.note} here` : ''}`); }
    for (const [id, t] of [['new', l.newMoon], ['full', l.fullMoon]]) { const h = house('moon', t); put(id, day(t, { weekday: 'short', month: 'short', year: undefined }), `${h.sign}, ${h.mansion}`, clock(t)); }
  }
  const lunarNow = ms => lunar(ms);
  const moved = () => { S.ms = real() + off * DAY; range.value = off; paint(!play); sky?.refresh(); };
  const halt = () => { cancelAnimationFrame(raf); if (play) { play = 0; paint(); } };
  const glide = (to, ms) => { halt(); const from = off, n = performance.now(); const f = t => { const q = Math.min(1, Math.max(0, t - n) / (still ? 1 : ms)); off = to + (from - to) * (1 - q) ** 3; if (q === 1) off = to; moved(); if (q < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); };
  function month() { if (play) return halt(); cancelAnimationFrame(raf); const from = off, end = from + MONTH, n = performance.now(); play = 1; const f = t => { if (!play) return; off = Math.min(end, from + Math.max(0, t - n) / 1000 * 1.9); moved(); if (off >= end) return halt(); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); paint(); }
  /** Go to the middle of a tithi, whichever way is nearer. */
  function jump(n) { const gap = ((n * 12 - 6 - moonAngle(S.ms) + 540) % 360) - 180; let to = off + gap / 360 * MONTH; for (let i = 0; i < 4; i++) to += (((n * 12 - 6 - moonAngle(real() + to * DAY) + 540) % 360) - 180) / 360 * MONTH; sound.bowl(110 * (1 + n % 15 / 15), 0, .6); glide(to, 1300); }

  const xy = ev => { const b = cv.getBoundingClientRect(); return [ev.clientX - b.left, ev.clientY - b.top]; }; let down = null;
  cv.addEventListener('pointerdown', ev => { down = [...xy(ev), off, 0]; });
  addEventListener('pointermove', ev => { const [x, y] = xy(ev); if (!sky) return; if (ev.pointerType === 'mouse') { sky.p.x += (x / sky.W * 2 - 1 - sky.p.x) * .12; sky.p.y += (y / sky.H * 2 - 1 - sky.p.y) * .12; S.hot = ev.target === cv ? sky.hit(x, y) : null; cv.style.cursor = S.hot ? 'pointer' : 'grab'; }
    if (down) { down[3] = Math.max(down[3], Math.abs(x - down[0])); if (down[3] > 8) { halt(); off = down[2] + (x - down[0]) / stage.clientWidth * 16; moved(); } } }, { signal, passive: true });
  const up = ev => { const d = down; down = null; if (!d || ev.type === 'pointercancel' || d[3] > 8 || !sky) return; const n = sky.hit(...xy(ev)); if (n) jump(n); }; addEventListener('pointerup', up, { signal }); addEventListener('pointercancel', up, { signal });
  range.addEventListener('input', () => { halt(); off = Math.abs(+range.value) < .5 ? 0 : +range.value; S.ms = real() + off * DAY; paint(); sky?.refresh(); });
  root.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.do, r = b.dataset.row;
    if (a === 'sky') go('/living-sky'); if (a === 'now') glide(0, 1100); if (a === 'month') month(); if (a === 'music') { sound.on ? sound.stop() : sound.play(); paint(); }
    if (r === 'moon' || r === 'sun') go('/living-sky', { graha: r }); if (r === 'new' || r === 'full') { const t = r === 'new' ? last.newMoon : last.fullMoon, to = (t - 9e5 - real()) / DAY; stage.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); glide(to, 1800); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && sound.on) { sound.stop(); paint(); } }, { signal });
  paint(); const plain = () => { if (!signal.aborted) stage.classList.add('plain'); };
  try { sky = new MoonSky(cv, S, still); cv.addEventListener('webglcontextlost', plain, { once: true }); } catch (e) { console.warn('The sky is showing as words:', e); plain(); }
  const live = setInterval(() => { if (isNow() && !document.hidden) { S.ms = real(); paint(); } }, 3e4);
  return () => { ctl.abort(); clearInterval(live); cancelAnimationFrame(raf); play = 0; sound.end(); sky?.dispose(); root.innerHTML = ''; };
}
