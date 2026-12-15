// Auto ylhäältä päin: auton oma väri, kiiltävä pinta, lasikaton läpi näkyvä
// sisätila (istuinlämmitys hehkuu), latauskaapeli, tilasymbolit.

import { icon } from './icons.js';
import { esc, fmtNum, fmtTemp } from './ui.js';
import { store } from './store.js';

// Teslan värikoodit → maalin perussävy
export const PAINTS = {
  PearlWhite: ['#e9eaeb', 'Helmiäisvalkoinen'],
  SolidBlack: ['#1c1e22', 'Musta'],
  ObsidianBlack: ['#1a1b20', 'Obsidiaaninmusta'],
  MidnightSilver: ['#5a5f67', 'Keskiyön hopea'],
  StealthGrey: ['#4a4e55', 'Stealth Grey'],
  Quicksilver: ['#a7acb2', 'Quicksilver'],
  SilverMetallic: ['#b9bdc2', 'Hopea'],
  DeepBlue: ['#233f78', 'Syvänsininen'],
  MarineBlue: ['#1d3a6b', 'Marine Blue'],
  RedMulticoat: ['#a1161f', 'Punainen'],
  UltraRed: ['#b3131c', 'Ultra Red'],
  MidnightCherryRed: ['#5a1219', 'Kirsikanpunainen'],
  Stainless: ['#b4b7b9', 'Ruostumaton teräs'],
};

function paintOf(cfg) {
  const pick = store.settings.carColor;
  const key = pick && pick !== 'auto' ? pick : cfg.exterior_color;
  if (!key) return null;
  const hit = PAINTS[key] || PAINTS[Object.keys(PAINTS).find((k) => key.toLowerCase().includes(k.toLowerCase().replace(/metallic$/, '')))];
  return hit ? hit[0] : null;
}

function mix(hex, to, f) {
  const a = hex.match(/\w\w/g).map((x) => parseInt(x, 16));
  const b = to.match(/\w\w/g).map((x) => parseInt(x, 16));
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join('');
}

const open = (x) => x && x !== 0;

// Korin ääriviiva (ylhäältä, keula ylhäällä): pyöränkaaret ja kapeampi vyötärö.
const BODY = 'M100 10C128 10 150 14 160 24C168 32 172 44 174 58C178 70 180 84 180 100C180 118 177 130 175 142C173 170 173 250 175 282C177 292 180 306 180 322C180 340 178 356 175 368C172 386 166 400 152 406C138 412 118 413 100 413C82 413 62 412 48 406C34 400 28 386 25 368C22 356 20 340 20 322C20 306 23 292 25 282C27 250 27 170 25 142C23 130 20 118 20 100C20 84 22 70 26 58C28 44 32 32 40 24C50 14 72 10 100 10Z';
// Yhtenäinen lasikatto: tuulilasi, katto ja takalasi.
const CANOPY = 'M60 126C74 114 126 114 140 126C146 144 152 166 153 186C156 226 156 272 151 314C148 336 128 348 100 348C72 348 52 336 49 314C44 272 44 226 47 186C48 166 54 144 60 126Z';
const HOOD = 'M46 40C70 26 130 26 154 40L150 120C130 114 70 114 50 120Z';
const TRUNK = 'M52 352C72 360 128 360 148 352L150 398C130 406 70 406 50 398Z';

function seat(x, y, w, lvl) {
  const cx = x + w / 2;
  return `<g>
    <rect x="${x}" y="${y}" width="${w}" height="30" rx="7" fill="#262b33"/>
    <rect x="${x + 5}" y="${y + 4}" width="${w - 10}" height="22" rx="4" fill="#2f3540"/>
    <path d="M${x + 7} ${y + 10}h${w - 14}M${x + 7} ${y + 16}h${w - 14}" stroke="#262b33" stroke-width="1"/>
    <rect x="${x + 1}" y="${y + 28}" width="${w - 2}" height="12" rx="5" fill="#1f242b"/>
    <rect x="${cx - 7}" y="${y + 40}" width="14" height="5" rx="2.5" fill="#363c47"/>
    ${lvl ? `<circle cx="${cx}" cy="${y + 15}" r="${9 + lvl * 4}" fill="url(#car-heat)" opacity="${0.35 + lvl * 0.2}"/>` : ''}
  </g>`;
}

export function carSvg(d) {
  const v = d.vehicle_state || {}, c = d.charge_state || {}, cl = d.climate_state || {}, cfg = d.vehicle_config || {};
  const charging = c.charging_state === 'Charging';
  const plugged = c.charging_state && c.charging_state !== 'Disconnected';
  const awake = d.state ? d.state === 'online' : true;
  const paint = paintOf(cfg) || '#4d535c';
  const dark = mix(paint, '#000000', 0.5);
  const deep = mix(paint, '#000000', 0.68);
  const light = mix(paint, '#ffffff', 0.32);
  const isLight = parseInt(paint.slice(1, 3), 16) > 150;
  const line = isLight ? mix(paint, '#000000', 0.3) : mix(paint, '#ffffff', 0.2);
  const heating = cl.is_climate_on && (cl.driver_temp_setting ?? 21) >= (cl.inside_temp ?? 21);
  const cabin = cl.is_climate_on ? (heating ? '#ff8a3d' : '#4cc3ff') : null;
  const portColor = charging || c.charging_state === 'Complete' ? 'var(--accent)' : plugged ? '#4cc3ff' : c.charge_port_door_open ? '#e8f6ff' : null;
  const mirrorX = (path) => path.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (m, x, y) => `${200 - +x} ${y}`);

  // Ovet: auki oleva ovi kääntyy saranastaan ulospäin
  const door = (key, x, y, h, hinge, angle) => open(v[key])
    ? `<g transform="rotate(${angle} ${hinge} ${y})"><rect x="${x}" y="${y}" width="7" height="${h}" rx="3" fill="url(#car-paint)" stroke="var(--warn)" stroke-width="1.1"/><rect x="${x + (angle > 0 ? 4.5 : 0.5)}" y="${y + 4}" width="2" height="${h - 8}" rx="1" fill="#14171c"/></g>` : '';
  const winL = { fd_window: 'M47 188C45 206 45 220 46 230', rd_window: 'M46 240C45 262 46 282 48 300' };
  const windowStrip = (key, path) => open(v[key])
    ? `<path d="${path}" stroke="var(--cool)" stroke-width="3.5" stroke-linecap="round" fill="none" filter="url(#car-bloom)"/><path d="${path}" stroke="#bfe9ff" stroke-width="1.6" stroke-linecap="round" fill="none"/>` : '';

  return `<svg class="car" viewBox="0 0 200 420" role="img" aria-label="Auto ylhäältä">
  <defs>
    <linearGradient id="car-paint" x1="0" x2="1"><stop offset="0" stop-color="${deep}"/><stop offset=".14" stop-color="${dark}"/><stop offset=".32" stop-color="${paint}"/><stop offset=".5" stop-color="${light}"/><stop offset=".68" stop-color="${paint}"/><stop offset=".86" stop-color="${dark}"/><stop offset="1" stop-color="${deep}"/></linearGradient>
    <linearGradient id="car-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".08" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
    <linearGradient id="car-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3a4c" stop-opacity=".92"/><stop offset=".2" stop-color="#0f151d" stop-opacity=".7"/><stop offset=".8" stop-color="#0b0f15" stop-opacity=".7"/><stop offset="1" stop-color="#121a24" stop-opacity=".9"/></linearGradient>
    <radialGradient id="car-stage"><stop offset="0" stop-color="var(--surface-3)" stop-opacity=".9"/><stop offset=".7" stop-color="var(--surface-3)" stop-opacity=".25"/><stop offset="1" stop-color="var(--surface-3)" stop-opacity="0"/></radialGradient>
    <radialGradient id="car-heat"><stop offset="0" stop-color="#ff7a2f" stop-opacity=".95"/><stop offset="1" stop-color="#ff7a2f" stop-opacity="0"/></radialGradient>
    <radialGradient id="car-glow"><stop offset="0" stop-color="var(--accent)" stop-opacity=".9"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></radialGradient>
    <radialGradient id="car-beam" cx=".5" cy="1" r="1"><stop offset="0" stop-color="#e8f6ff" stop-opacity=".32"/><stop offset="1" stop-color="#e8f6ff" stop-opacity="0"/></radialGradient>
    <filter id="car-soft" x="-30%" y="-20%" width="160%" height="140%"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="car-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="car-bloom" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <clipPath id="car-body"><path d="${BODY}"/></clipPath>
    <clipPath id="car-cabin"><path d="${CANOPY}"/></clipPath>
  </defs>

  <!-- lava ja varjo -->
  <ellipse cx="100" cy="212" rx="118" ry="232" fill="url(#car-stage)"/>
  <ellipse cx="100" cy="214" rx="82" ry="198" fill="#000" opacity=".55" filter="url(#car-soft)"/>
  ${v.locked === false && awake ? '<path d="M42 24 L18 -46 L182 -46 L158 24Z" fill="url(#car-beam)"/>' : ''}

  <!-- renkaat -->
  ${[[13, 70], [171, 70], [13, 292], [171, 292]].map(([x, y]) => `<g><rect x="${x}" y="${y}" width="16" height="60" rx="6" fill="#0a0b0e"/>
    <path d="${Array.from({ length: 9 }, (_, i) => `M${x + (x < 100 ? 1.5 : 9)} ${y + 7 + i * 5.8}h5.5`).join('')}" stroke="#1d2026" stroke-width="1.6"/></g>`).join('')}

  <!-- kori -->
  <path d="${BODY}" fill="url(#car-paint)"/>
  <path d="${BODY}" fill="url(#car-shade)"/>
  <g clip-path="url(#car-body)">
    <ellipse cx="100" cy="66" rx="42" ry="30" fill="#fff" opacity=".16" filter="url(#car-blur)"/>
    <ellipse cx="100" cy="380" rx="38" ry="16" fill="#fff" opacity=".12" filter="url(#car-blur)"/>
    <path d="M168 150C171 200 171 260 168 292M32 150C29 200 29 260 32 292" stroke="#fff" stroke-opacity=".14" stroke-width="2.5" fill="none" filter="url(#car-bloom)"/>
  </g>
  <path d="${BODY}" fill="none" stroke="${line}" stroke-width="1"/>
  <path d="M70 120C64 90 66 58 76 32M130 120C136 90 134 58 124 32" stroke="${line}" stroke-opacity=".55" stroke-width=".8" fill="none"/>
  <path d="M60 19C80 13 120 13 140 19" stroke="#fff" stroke-opacity=".18" stroke-width="1" fill="none"/>

  <!-- peilit ja vilkut -->
  ${['M175 140C184 136 192 137 193 142C193 147 186 150 176 149Z'].flatMap((m) => [m, mirrorX(m)]).map((m) => `<path d="${m}" fill="${dark}" stroke="${line}" stroke-width=".8"/>`).join('')}
  <path d="M189 138.5L192.5 142.5M11 138.5L7.5 142.5" stroke="#ffb347" stroke-width="1.4" stroke-linecap="round" opacity=".75"/>

  <!-- ajovalot ja takavalopalkki -->
  <g stroke-linecap="round" fill="none">
    ${awake ? '<path d="M72 21C56 21 43 26 35 36M128 21C144 21 157 26 165 36" stroke="#cfeeff" stroke-width="6" opacity=".55" filter="url(#car-bloom)"/>' : ''}
    <path d="M72 21C56 21 43 26 35 36M128 21C144 21 157 26 165 36" stroke="${awake ? '#f2fbff' : '#8f9aa6'}" stroke-width="2.6"/>
    ${awake ? '<path d="M40 398C70 407 130 407 160 398" stroke="#ff2b2b" stroke-width="7" opacity=".45" filter="url(#car-bloom)"/>' : ''}
    <path d="M40 398C70 407 130 407 160 398" stroke="${awake ? '#ff4a4a' : '#7d2328'}" stroke-width="2.6"/>
  </g>

  <!-- sisätila lasikaton alla -->
  <g clip-path="url(#car-cabin)">
    <rect x="40" y="110" width="120" height="250" fill="#0e1115"/>
    ${cabin ? `<rect x="40" y="110" width="120" height="250" fill="${cabin}" opacity=".16"><animate attributeName="opacity" values=".1;.24;.1" dur="3s" repeatCount="indefinite"/></rect>` : ''}
    <path d="M52 178C80 170 120 170 148 178L148 194C120 188 80 188 52 194Z" fill="#191d24"/>
    <rect x="86" y="181" width="28" height="4.5" rx="1.2" fill="${awake ? '#3f8fd0' : '#23272e'}"/>
    ${awake ? '<rect x="86" y="181" width="28" height="4.5" rx="1.2" fill="#6bb8ff" opacity=".55" filter="url(#car-bloom)"/>' : ''}
    <ellipse cx="73" cy="197" rx="12" ry="4" fill="none" stroke="#4a525e" stroke-width="2.4"/>
    <circle cx="73" cy="197" r="2.2" fill="#4a525e"/>
    <rect x="95" y="198" width="10" height="50" rx="4" fill="#1a1e25"/><rect x="97" y="202" width="6" height="16" rx="2" fill="#0b0d10"/>
    ${seat(60, 204, 30, cl.seat_heater_left || 0)}${seat(110, 204, 30, cl.seat_heater_right || 0)}
    <rect x="56" y="266" width="88" height="28" rx="8" fill="#262b33"/>
    ${[[60, 'seat_heater_rear_left'], [88, 'seat_heater_rear_center'], [116, 'seat_heater_rear_right']].map(([x, k]) => `<rect x="${x}" y="270" width="24" height="20" rx="4" fill="#2f3540"/>${cl[k] ? `<circle cx="${x + 12}" cy="280" r="${9 + cl[k] * 4}" fill="url(#car-heat)" opacity="${0.35 + cl[k] * 0.2}"/>` : ''}`).join('')}
    <rect x="57" y="292" width="86" height="11" rx="5" fill="#1f242b"/>
    ${[66, 93, 120].map((x) => `<rect x="${x}" y="302" width="14" height="5" rx="2.5" fill="#363c47"/>`).join('')}
  </g>

  <!-- lasi, heijastukset ja kattokaaret -->
  <path d="${CANOPY}" fill="url(#car-glass)"/>
  <g clip-path="url(#car-cabin)">
    <path d="M70 116L94 116L58 262L42 262Z" fill="#fff" opacity=".06"/>
    <path d="M122 150L134 150L112 300L103 300Z" fill="#fff" opacity=".045"/>
  </g>
  <path d="M64 124C78 116 122 116 136 124" stroke="#fff" stroke-opacity=".32" stroke-width="1.3" fill="none"/>
  <path d="M49 177C80 170 120 170 151 177" stroke="${paint}" stroke-width="4" fill="none"/>
  <path d="M46 233H154" stroke="${paint}" stroke-width="5"/>
  <path d="M46 233H154" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>
  <path d="${CANOPY}" fill="none" stroke="${deep}" stroke-width="1.6"/>

  <!-- ikkunat (auki = sininen hehku) -->
  ${Object.entries(winL).map(([k, path]) => windowStrip(k, path)).join('')}
  ${windowStrip('fp_window', mirrorX(winL.fd_window))}${windowStrip('rp_window', mirrorX(winL.rd_window))}

  <!-- ovisaumat ja kahvat -->
  <path d="M174 146H152M175 234H155M178 306H152M26 146H48M25 234H45M22 306H48" stroke="${line}" stroke-width=".9" opacity=".9"/>
  <path d="M165 200h6M165 272h6M29 200h6M29 272h6" stroke="${deep}" stroke-width="2.4" stroke-linecap="round"/>
  ${door('df', 25, 146, 88, 25, 34)}${door('dr', 24, 234, 72, 24, 30)}${door('pf', 168, 146, 88, 175, -34)}${door('pr', 169, 234, 72, 176, -30)}

  <!-- etuluukku -->
  <g class="hot" data-act="frunk" data-label="Etuluukku">
    ${open(v.ft) ? `<path d="${HOOD}" fill="#0b0d10"/><path d="M60 46C80 38 120 38 140 46L138 92C120 88 80 88 62 92Z" fill="#15181d" stroke="#22262d"/>
      <path d="M50 96C72 86 128 86 150 96L151 122C130 115 70 115 49 122Z" fill="url(#car-paint)" stroke="var(--warn)" stroke-width="1.3"/>` : ''}
    <path class="zone" d="${HOOD}"/>
  </g>
  <!-- takaluukku -->
  <g class="hot" data-act="trunk" data-label="Takaluukku">
    ${open(v.rt) ? `<path d="${TRUNK}" fill="#0b0d10"/><path d="M60 368C80 374 120 374 140 368L141 392C120 398 80 398 59 392Z" fill="#15181d" stroke="#22262d"/>
      <path d="M48 344C72 352 128 352 152 344L153 366C130 374 70 374 47 366Z" fill="url(#car-paint)" stroke="var(--warn)" stroke-width="1.3"/>` : ''}
    <path class="zone" d="${TRUNK}"/>
  </g>

  <!-- latauskaapeli ja -portti (valon väri kertoo tilan) -->
  ${plugged ? `<path d="M27 371C6 384 -10 400 -14 434" stroke="#22262c" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M27 371C6 384 -10 400 -14 434" stroke="#3a4049" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <path d="M27 371C6 384 -10 400 -14 434" stroke="${charging ? 'var(--accent)' : '#5a6270'}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-dasharray="${charging ? '4 7' : 'none'}">${charging ? '<animate attributeName="stroke-dashoffset" from="0" to="22" dur=".8s" repeatCount="indefinite"/>' : ''}</path>
    <rect x="20" y="366" width="12" height="9" rx="2.5" fill="#2a2f36" stroke="#4a515b" stroke-width=".8" transform="rotate(-30 26 370.5)"/>` : ''}
  <g class="hot" data-act="chargeport" data-label="Latausluukku">
    ${charging ? '<circle cx="27" cy="370" r="22" fill="url(#car-glow)"><animate attributeName="r" values="14;24;14" dur="2s" repeatCount="indefinite"/></circle>' : ''}
    ${portColor ? `<circle cx="27" cy="370" r="7" fill="${portColor}" opacity=".45" filter="url(#car-bloom)"/>` : ''}
    <circle cx="27" cy="370" r="4.6" fill="${portColor || dark}" stroke="${line}" stroke-width=".8"/>
    <circle cx="27" cy="370" r="14" fill="transparent"/>
  </g>

  <!-- lukko -->
  <g class="hot" data-act="lock-toggle" data-label="${v.locked ? 'Avaa lukitus' : 'Lukitse'}" transform="translate(100 233)">
    <circle r="17" fill="var(--surface)" fill-opacity=".9" stroke="${v.locked ? 'var(--line)' : 'var(--warn)'}" stroke-width="1.5"/>
    <g transform="translate(-9 -10) scale(.78)" fill="none" stroke="${v.locked ? 'var(--accent)' : 'var(--warn)'}" stroke-width="2.2" stroke-linecap="round">
      <rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="${v.locked ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V8a4 4 0 0 1 7.5-2'}"/></g>
  </g>
  ${v.sentry_mode ? `<g transform="translate(100 125)"><circle r="9" fill="#ff3b3b" opacity=".25"><animate attributeName="r" values="5;12;5" dur="1.8s" repeatCount="indefinite"/></circle><circle r="3.4" fill="#ff3b3b"/></g>` : ''}
</svg>`;
}

// Tesla ilmoittaa rengaspaineet bareina (1 bar = 100 kPa ≈ 14,5 psi).
export const TIRE_UNITS = { bar: [1, 1, 'bar'], kpa: [100, 0, 'kPa'], psi: [14.5038, 0, 'psi'] };
export function fmtPressure(bar) {
  const [m, dgt, u] = TIRE_UNITS[store.settings.tireUnit] || TIRE_UNITS.bar;
  return `${fmtNum(bar * m, dgt)} ${u}`;
}
const TIRE_POS = { fl: 'Etu vasen', fr: 'Etu oikea', rl: 'Taka vasen', rr: 'Taka oikea' };

/** Matala paine: Teslan oma varoitus, tai yli 0,25 bar alle suosituksen (oletus 2,4 bar). */
function tireLow(v, pos) {
  if (v[`tpms_hard_warning_${pos}`] || v[`tpms_soft_warning_${pos}`]) return true;
  const p = v[`tpms_pressure_${pos}`];
  const rec = pos[0] === 'f' ? v.tpms_rcp_front_value : v.tpms_rcp_rear_value;
  return p != null && p < (rec ? rec - 0.25 : 2.4);
}

function tires(v) {
  const t = (pos, style) => {
    const p = v[`tpms_pressure_${pos}`];
    if (p == null) return '';
    const rec = pos[0] === 'f' ? v.tpms_rcp_front_value : v.tpms_rcp_rear_value;
    const title = `Rengaspaine, ${TIRE_POS[pos].toLowerCase()}: ${fmtPressure(p)}${rec ? ` (suositus ${fmtPressure(rec)})` : ''}`;
    return `<span class="tire ${tireLow(v, pos) ? 'low' : ''}" style="${style}" title="${esc(title)}" aria-label="${esc(title)}">${fmtPressure(p)}</span>`;
  };
  return t('fl', 'right:95%;top:21%') + t('fr', 'left:95%;top:21%') + t('rl', 'right:95%;top:75%') + t('rr', 'left:95%;top:75%');
}

/** Aktiiviset tilasymbolit autokuvan alle. */
export function statusChips(d) {
  const v = d.vehicle_state || {}, c = d.charge_state || {}, cl = d.climate_state || {}, su = v.software_update || {};
  const chips = [];
  const add = (ic, text, kind = '') => chips.push(`<span class="schip ${kind}">${icon(ic)}${esc(text)}</span>`);
  add(v.locked ? 'lock' : 'unlock', v.locked ? 'Lukittu' : 'Auki', v.locked ? 'ok' : 'warn');
  if (v.sentry_mode) add('eye', 'Vartiotila', 'alert');
  if (cl.is_climate_on) add('fan', `${cl.climate_keeper_mode && cl.climate_keeper_mode !== 'off' ? { dog: 'Koiratila', camp: 'Leiritila', on: 'Pidä päällä' }[cl.climate_keeper_mode] : 'Ilmastointi'} ${fmtTemp(cl.driver_temp_setting)}`, 'cool');
  if (cl.is_preconditioning) add('thermo', 'Esilämmitys', 'cool');
  if (c.charging_state === 'Charging') add('bolt', `Lataa ${fmtNum(c.charger_power)} kW`, 'ok');
  else if (c.charging_state && c.charging_state !== 'Disconnected') add('plug', c.charging_state === 'Complete' ? 'Ladattu' : 'Kytketty', '');
  if ([v.fd_window, v.fp_window, v.rd_window, v.rp_window].some(open)) add('window', 'Ikkunat auki', 'warn');
  if ([v.df, v.dr, v.pf, v.pr, v.ft, v.rt].some(open)) add('car', 'Ovi tai luukku auki', 'warn');
  const low = Object.keys(TIRE_POS).filter((pos) => tireLow(v, pos));
  if (low.length) add('alert', `Matala rengaspaine: ${low.map((pos) => TIRE_POS[pos].toLowerCase()).join(', ')}`, 'warn');
  if (v.is_user_present) add('user', 'Joku autossa', '');
  if (v.valet_mode) add('key', 'Valet-tila', 'warn');
  if (v.speed_limit_mode?.active) add('speed', 'Nopeusrajoitin', '');
  if (su.status && su.status !== '') add('update', su.status === 'available' ? 'Päivitys saatavilla' : 'Päivitys', '');
  if ((c.battery_level ?? 100) < 20) add('battery', 'Akku vähissä', 'alert');
  return `<div class="schips">${chips.join('')}</div>`;
}

export function carHero(d) {
  return `<div class="car-col"><div class="car-wrap">${carSvg(d)}${tires(d.vehicle_state || {})}</div>${statusChips(d)}</div>`;
}
