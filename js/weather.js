// Sää auton sijainnissa (Open-Meteo, ilmainen, ei avainta) ja esilämmityssuositus.

import { store } from './store.js';

let cache = null;

async function fetchJson(url) {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (r.ok) return r.json();
  } catch { /* CORS tai verkko */ }
  const proxy = store.settings.proxyUrl.trim().replace(/\/+$/, '');
  if (!proxy) return null;
  try {
    const u = new URL(url);
    const r = await fetch(`${proxy}/${u.host}${u.pathname}${u.search}`, { cache: 'no-store' });
    if (r.ok) return r.json();
  } catch { /* */ }
  return null;
}

/** Normalisoi Open-Meteon vastauksen: { now, hours: [{t, temp, feels, code, pp, wind}] }. */
export function normalizeWeather(j) {
  const off = (j.utc_offset_seconds || 0) * 1000;
  const toMs = (s) => Date.parse(`${s}Z`) - off; // ajat ovat paikallista aikaa ilman vyöhykettä
  const h = j.hourly || {};
  const hours = (h.time || []).map((t, i) => ({
    t: toMs(t), temp: h.temperature_2m?.[i], feels: h.apparent_temperature?.[i],
    code: h.weather_code?.[i], pp: h.precipitation_probability?.[i], wind: h.wind_speed_10m?.[i],
  })).filter((x) => x.temp != null);
  const c = j.current || {};
  return {
    now: { temp: c.temperature_2m, feels: c.apparent_temperature, code: c.weather_code, wind: c.wind_speed_10m },
    hours,
  };
}

export async function getWeather(lat, lon, { force = false } = {}) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (!force && cache && cache.key === key && Date.now() - cache.at < 30 * 60 * 1000) return cache;
  const q = new URLSearchParams({
    latitude: lat.toFixed(3), longitude: lon.toFixed(3),
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,apparent_temperature,weather_code,precipitation_probability,wind_speed_10m',
    timezone: 'auto', forecast_days: '3', wind_speed_unit: 'ms',
  });
  const j = await fetchJson(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!j || !j.hourly) throw new Error('Säätietoja ei saatu. Jos käytät CORS-Workeria, päivitä sen koodi uusimpaan versioon (sallii sääpalvelun).');
  cache = { key, at: Date.now(), source: 'Open-Meteo', ...normalizeWeather(j) };
  return cache;
}

// WMO-säätilakoodit suomeksi + ikoni
const CODES = [
  [[0], 'Selkeää', 'sun'], [[1], 'Enimmäkseen selkeää', 'sun'], [[2], 'Puolipilvistä', 'cloud'], [[3], 'Pilvistä', 'cloud'],
  [[45], 'Sumua', 'fog'], [[48], 'Kuurasumua', 'fog'],
  [[51, 53, 55], 'Tihkusadetta', 'rain'], [[56, 57], 'Jäätävää tihkua', 'rain'],
  [[61], 'Heikkoa sadetta', 'rain'], [[63], 'Sadetta', 'rain'], [[65], 'Rankkasadetta', 'rain'], [[66, 67], 'Jäätävää sadetta', 'rain'],
  [[71], 'Heikkoa lumisadetta', 'snow'], [[73], 'Lumisadetta', 'snow'], [[75], 'Runsasta lumisadetta', 'snow'], [[77], 'Lumijyväsiä', 'snow'],
  [[80, 81], 'Sadekuuroja', 'rain'], [[82], 'Rankkoja sadekuuroja', 'rain'], [[85, 86], 'Lumikuuroja', 'snow'],
  [[95], 'Ukkosta', 'storm'], [[96, 99], 'Ukkosta ja raekuuroja', 'storm'],
];
export function describe(code) {
  const hit = CODES.find(([cs]) => cs.includes(code));
  return hit ? { text: hit[1], icon: hit[2] } : { text: '–', icon: 'cloud' };
}

const SNOW = [71, 73, 75, 77, 85, 86];
const ICE = [56, 57, 66, 67];
const WET = [45, 48, 51, 53, 55, 61, 63, 65, 80, 81, 82];

/** Esilämmityssuositus lähtöhetken sään perusteella. */
export function advice(h) {
  const t = h.temp;
  const minutes = t >= 25 ? 10 : t >= 12 ? 0 : t >= 5 ? 10 : t >= 0 ? 15 : t >= -5 ? 20 : t >= -10 ? 30 : t >= -20 ? 40 : 45;
  const snow = SNOW.includes(h.code);
  const ice = ICE.includes(h.code) || (t <= 1 && WET.includes(h.code));
  const defrost = t <= 0 || ice || snow;
  const hot = t >= 25;
  const tips = [];
  if (hot) tips.push('viilennys');
  else if (minutes) tips.push(`esilämmitys n. ${minutes} min`);
  if (defrost) tips.push('max-sulatus');
  if (t < 5) tips.push('istuin- ja rattilämmitys');
  let note = '';
  if (ice) note = 'Jäätävää sadetta: lasit ja ovenkahvat voivat jäätyä. Max-sulatus sulattaa myös ovenkahvat.';
  else if (snow) note = 'Lumisadetta: varaa aikaa lumen harjaamiseen. Lämmin auto helpottaa lumen irtoamista.';
  else if (t <= -15) note = 'Kova pakkanen: esilämmitys lämmittää myös akun, mikä parantaa toimintamatkaa ja latausta.';
  return { minutes, defrost, seats: t < 5, wheel: t < 5, hot, snow, ice, tips, note, needed: minutes > 0 || defrost };
}

/** Komennot "Lämmitä nyt" -painikkeelle säätilan mukaan. */
export function warmSteps(h, d) {
  const a = advice(h);
  if (a.hot) {
    return [['auto_conditioning_start', {}, 'Ilmastointi päälle'], ['set_temps', { driver_temp: 20, passenger_temp: 20 }, 'Lämpötila 20 °C']];
  }
  const s = [['auto_conditioning_start', {}, 'Ilmastointi päälle'], ['set_temps', { driver_temp: 22, passenger_temp: 22 }, 'Lämpötila 22 °C']];
  if (a.defrost) s.push(['set_preconditioning_max', { on: true, manual_override: true }, 'Max-sulatus']);
  if (a.seats) s.push(['remote_seat_heater_request', { seat_position: 0, level: h.temp < -5 ? 3 : 2 }, 'Kuljettajan istuin']);
  if (a.wheel) s.push(['remote_steering_wheel_heat_level_request', { level: 3 }, 'Ratin lämmitys']);
  return s;
}

/** Seuraavan lähdön ajankohta (ms) annetusta kellonajasta (min keskiyöstä). */
export function nextDeparture(minutes) {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (d.getTime() <= Date.now() + 10 * 60000) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** Lähtöä lähin tunti ennusteesta. */
export function hourAt(hours, t) {
  let best = null;
  for (const h of hours) if (!best || Math.abs(h.t - t) < Math.abs(best.t - t)) best = h;
  return best && Math.abs(best.t - t) <= 90 * 60000 ? best : null;
}

/** Demotilan keksitty pakkasennuste. */
export function demoWeather() {
  const h0 = Math.floor(Date.now() / 3600000) * 3600000;
  const hours = [];
  for (let i = -2; i < 60; i++) {
    const t = h0 + i * 3600000, hr = new Date(t).getHours();
    const temp = +(-10 - 4 * Math.cos(((hr - 6) / 24) * 2 * Math.PI) + Math.sin(i / 5)).toFixed(1);
    const code = hr >= 1 && hr <= 5 ? 73 : hr >= 6 && hr <= 9 ? 3 : hr >= 12 && hr <= 15 ? 1 : 2;
    hours.push({ t, temp, feels: +(temp - 5).toFixed(1), code, pp: code === 73 ? 70 : 10, wind: 3.5 });
  }
  const now = hours.find((h) => h.t === h0) || hours[2];
  return { at: Date.now(), source: 'demo (keksitty ennuste)', now: { temp: now.temp, feels: now.feels, code: now.code, wind: now.wind }, hours };
}
