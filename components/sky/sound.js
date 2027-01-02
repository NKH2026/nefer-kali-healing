// Singing bowls over a slow pad, made live in the browser. Phones get a louder mix with higher voices.
const SMALL = matchMedia('(pointer:coarse)').matches;
export function makeSound() {
  let ac = null, bus = null, timers = [], silent = null, on = false;
  const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { /* no sound here */ } return ac; };
  const out = () => { if (!wake()) return null; if (!bus) { bus = ac.createGain(); bus.gain.value = SMALL ? 1.35 : .5; const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 8; bus.connect(c).connect(ac.destination); } return bus; };
  const tone = (f, g, wait, a, d) => { if (!out()) return; const t = ac.currentTime + .02 + wait, o = ac.createOscillator(), e = ac.createGain(); o.frequency.value = f; e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0001, t + a + d); o.connect(e).connect(bus); o.start(t); o.stop(t + a + d + .1); };
  const bowl = (hz, wait = 0, k = 1) => (SMALL ? [[2, .13], [4, .12], [5.43, .1], [10.7, .035]] : [[2, .16], [5.43, .07], [10.7, .03]]).forEach(([m, g]) => tone(hz * m, g * k, wait, .012, 4 / Math.sqrt(m)));
  const pad = (hz, wait = 0) => (SMALL ? [[2, .07], [3.006, .08], [4.01, .07], [6.02, .025]] : [[1, .2], [1.503, .1], [2.005, .08], [3.01, .025]]).forEach(([m, g], i) => tone(hz * m * (1 + i * .0007), g, wait, 3.2, 9));
  // An iPhone on silent mutes web audio. Once she asks for the music, play it like a music app would.
  const aloud = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; else if (!silent && /iP(hone|ad|od)/.test(navigator.userAgent)) { const n = 8000, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), t = (o, x) => [...x].forEach((c, i) => { b[o + i] = c.charCodeAt(0); }); t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); t(36, 'data'); v.setUint32(40, n, true); silent = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); silent.loop = true; silent.play().catch(() => { silent = null; }); } } catch { /* optional */ } };
  const stop = () => { on = false; timers.forEach(clearTimeout); timers = []; if (bus) { const g = bus; bus = null; g.gain.setTargetAtTime(0, ac.currentTime, .3); setTimeout(() => g.disconnect(), 2200); } };
  const ROOTS = [98, 110, 82.4, 123.5], TOP = [2, 3, 2.667, 4, 3.333, 2.25];
  return {
    bowl, wake, stop, get on() { return on; },
    play() { stop(); aloud(); on = true; let n = 0; const round = () => { const r = ROOTS[Math.floor(n / 2) % 4]; pad(r); bowl(r * TOP[n % 6] / 2, 1.2, .34); bowl(r * TOP[(n + 2) % 6] / 2, 4.3, .24); n++; timers.push(setTimeout(round, 7600)); }; round(); },
    end() { stop(); silent?.pause(); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; ac?.close(); } catch { /* gone */ } },
  };
}
