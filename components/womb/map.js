// A small dotted world map. Each row is 3 degrees of latitude from 72 N to 57 S, each bit 3 degrees of longitude from 168 W.
const LAND = `3c003cbf83fe0000c0037ffffff80.7ffffffae3f80007fcff7ffffffff.3ffffffbc1c0600effffffffffffe.7fffff8300c0003dfffffffffff5c.083fff83a000022cfffffffffe040.000fffe3f0000209fffffffff80c0.0007fffbf80005ffffffffffff080.0001ffffc00001ffffffffffff000.0001ffffc00001ffd7bffffffd000.0001ffff800005df877ffffff9000.0001fffe000007073fbfffff60000.0001fffe000007097fbfffffa2000.0000fffc000003e00fffffff0c000.00007ff8000007f98fffffff90000.00001f0800000fffef7fffff80000.00000f0000001fffff8fffff00000.0000060400001ffff7f1fdfc00000.0000072080001ffff3e0f1e800000.000001e000003ffffbc0e1f080000.0000003000003fffff00607000000.00000011d0001fffff80601000000.00000003f0000fffff80000040000.00000003fe00043fff00008300000.00000003fe00001ffe00006e00000.00000007ff80001ffc00002688000.00000007ffe0000ff800002007000.00000007fff0000ff800000c03800.00000003fff0000ff800000000000.00000001ffe0000ffc80000019000.00000000ffe0000ff98000007d800.000000007fe0000ff1000000ff800.000000007fc00007f3000003ffc00.00000000ff000007e0000003ffe00.00000000ff000007e0000003ffe00.00000000fe000003c0000001ffe00.00000000fc0000020000000103c00.00000001f80000000000000001c02.00000001e00000000000000000002.00000000c00000000000000000004.00000001c00000000000000000008.00000001800000000000000000000.00000001800000000000000000000.00000000000000000000000000000`.split('.').map(r => [...r].map(c => parseInt(c, 16).toString(2).padStart(4, '0')).join(''));
/** spots: [latitude, longitude, radius in degrees]. Land inside a spot glows. */
export function worldMap(spots, words) {
  const near = (la, lo) => spots.some(([a, b, r]) => Math.hypot(la - a, (lo - b) * Math.cos(a * Math.PI / 180)) <= r);
  let off = '', on = '';
  LAND.forEach((row, i) => [...row].forEach((c, j) => {
    if (c !== '1') return; const la = 70.5 - 3 * i, lo = -166.5 + 3 * j, d = `M${j + .5} ${i + .5}h0`;
    if (near(la, lo)) on += d; else off += d;
  }));
  const pins = spots.map(([a, b, r]) => r < 7 ? `<circle cx="${(b + 168) / 3}" cy="${(72 - a) / 3}" r="1.1"/>` : '').join('');
  return `<svg viewBox="0 0 116 43" role="img" aria-label="World map. ${words}"><path class="sea" d="${off}"/><path class="here" d="${on}"/><g class="pin">${pins}</g></svg>`;
}
