// Where the nine grahas stand, in the sidereal zodiac of Jyotish (Lahiri).
import { Body, GeoVector, Ecliptic, AstroTime } from 'astronomy-engine';

export const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const MANSIONS = [['Ashwini', 'The Horse Woman'], ['Bharani', 'The Bearer'], ['Krittika', 'The Cutter'], ['Rohini', 'The Red One'], ['Mrigashira', 'The Deer Head'], ['Ardra', 'The Moist One'], ['Punarvasu', 'Return of the Light'], ['Pushya', 'The Nourisher'], ['Ashlesha', 'The Embracer'], ['Magha', 'The Mighty'], ['Purva Phalguni', 'Former Red One'], ['Uttara Phalguni', 'Latter Red One'], ['Hasta', 'The Hand'], ['Chitra', 'The Bright One'], ['Swati', 'The Sword'], ['Vishakha', 'The Forked One'], ['Anuradha', 'Subsequent Success'], ['Jyeshtha', 'The Eldest'], ['Mula', 'The Root'], ['Purva Ashadha', 'Early Victory'], ['Uttara Ashadha', 'Latter Victory'], ['Shravana', 'The Ear'], ['Dhanishta', 'The Wealthiest'], ['Shatabhisha', 'Hundred Physicians'], ['Purva Bhadrapada', 'First Blessed Feet'], ['Uttara Bhadrapada', 'Latter Blessed Feet'], ['Revati', 'The Wealthy']];
export const KEYS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
const BODY = { sun: Body.Sun, moon: Body.Moon, mars: Body.Mars, mercury: Body.Mercury, jupiter: Body.Jupiter, venus: Body.Venus, saturn: Body.Saturn };
const DAY = 864e5, turn = d => ((d % 360) + 360) % 360, gap = (a, b) => turn(a - b + 180) - 180;

/** Longitude in degrees from the start of sidereal Aries. */
export function longitude(key, ms) {
  const t = new AstroTime(new Date(ms)), shift = 23.853 + t.ut / 36525 * 1.3969;
  if (key === 'rahu' || key === 'ketu') return turn(125.04452 - 0.05295376 * t.ut + (key === 'ketu' ? 180 : 0) - shift);
  return turn(Ecliptic(GeoVector(BODY[key], t, true)).elon - shift);
}
export const speed = (key, ms) => gap(longitude(key, ms + DAY / 4), longitude(key, ms - DAY / 4)) * 2; // degrees a day
export const signOf = l => Math.floor(l / 30) % 12, mansionOf = l => Math.floor(l / (360 / 27)) % 27;

/** First moment after ms when test(ms) changes, found by stepping and then halving. */
function change(test, ms, step, most) {
  const was = test(ms);
  for (let t = ms + step; t <= ms + most; t += step) if (test(t) !== was) {
    let a = t - step, b = t; while (b - a > 6e4) { const m = (a + b) / 2; test(m) === was ? a = m : b = m; } return b;
  }
  return null;
}
/** The sign where each graha is strongest, then weakest, in Jyotish. */
const DIGNITY = { sun: [0, 6], moon: [1, 7], mars: [9, 3], mercury: [5, 11], jupiter: [3, 9], venus: [11, 5], saturn: [6, 0], rahu: [1, 7], ketu: [7, 1] };
/** The short version, for lists: degree, sign, mansion, and anything worth noting. */
export function place(key, ms) {
  const lon = longitude(key, ms), node = key === 'rahu' || key === 'ketu';
  return { degree: Math.floor(lon % 30), sign: SIGNS[signOf(lon)], mansion: MANSIONS[mansionOf(lon)][0], note: [!node && speed(key, ms) < 0 && 'retrograde', ['exalted', 'debilitated'][DIGNITY[key].indexOf(signOf(lon))]].filter(Boolean).join(', ') };
}
/** What she needs to know about one graha at one moment. */
export function report(key, ms) {
  const lon = longitude(key, ms), node = key === 'rahu' || key === 'ketu', lights = key === 'sun' || key === 'moon';
  const back = node || speed(key, ms) < 0, pace = { moon: DAY / 12, mercury: DAY / 2, venus: DAY / 2, sun: DAY }[key] || DAY * 2;
  const entersAt = change(t => signOf(longitude(key, t)), ms, pace, DAY * 1100);
  return {
    lon, degree: Math.floor(lon % 30), dignity: ['exalted', 'debilitated'][DIGNITY[key].indexOf(signOf(lon))], sign: SIGNS[signOf(lon)], mansion: MANSIONS[mansionOf(lon)], back, node,
    turnsAt: node || lights ? null : change(t => speed(key, t) < 0, ms, DAY, DAY * 800),
    entersAt, enters: entersAt && SIGNS[signOf(longitude(key, entersAt + 36e5))],
  };
}
/** Angle from the Sun to the Moon: 0 is new, 180 is full. */
export const moonAngle = ms => turn(longitude('moon', ms) - longitude('sun', ms));
