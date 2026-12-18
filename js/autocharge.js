// Hintavahti: seuraa pörssisähkön hintaa ja käynnistää tai pysäyttää latauksen automaattisesti.
// Päätös tehdään tunneittain: joko "lataa kun hinta on alle rajan" tai "lataa halvimpina tunteina
// ennen lähtöä". Vahti toimii, kun sovellus on auki jollain laitteella (selain ei aja taustalla).

import { icon } from './icons.js';
import { esc, fmtNum, hhmm } from './ui.js';
import { nextTime } from './spot.js';
import { store } from './store.js';
import { chargePowerKw } from './features.js';

const H = 3600000;
const KEY = 'tdash.spotAuto';
const LOG_KEY = 'tdash.spotAutoLog';

export const AUTO_DEFAULTS = { enabled: false, mode: 'cheapest', maxC: 5, dep: 420, stop: true, override: 0 };

export function autoCfg() {
  try { return { ...AUTO_DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...AUTO_DEFAULTS }; }
}
export function patchAutoCfg(p) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...autoCfg(), ...p })); } catch { /* */ }
}
export function autoLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch { return []; }
}
export function pushAutoLog(msg, kind = 'ok') {
  const log = [{ t: Date.now(), msg, kind }, ...autoLog()].slice(0, 12);
  try { localStorage.setItem(LOG_KEY, JSON.stringify(log)); } catch { /* */ }
}

export const hourOf = (t = Date.now()) => Math.floor(t / H) * H;
/** Tarvittava energia auton latausrajaan ja latausteho. */
export function chargeNeed(c = {}) {
  const s = store.settings;
  const cap = +s.batteryKwh || 75;
  const kw = +s.chargeKw || +chargePowerKw(c).toFixed(1);
  const kwh = Math.max(0, (((c.charge_limit_soc ?? 80) - (c.battery_level ?? 0)) / 100) * cap);
  return { kwh, kw };
}

export const isPlugged = (c) => !!c?.charging_state && c.charging_state !== 'Disconnected';

/**
 * Laskee lataustunnit.
 * @param {Array<{start,end,c}>} hours tuntihinnat
 * @param {object} cfg vahdin asetukset
 * @param {{kwh:number, kw:number}} need tarvittava energia ja latausteho
 * @returns {{hours:number[], now:boolean, reason:string, needH:number, waiting:boolean}}
 */
export function autoPlan(hours, cfg, { kwh, kw }, now = Date.now()) {
  const cur = hourOf(now);
  const future = hours.filter((h) => h.start >= cur);
  const nowH = future.find((h) => h.start === cur);
  if (cfg.mode === 'threshold') {
    const sel = future.filter((h) => h.c <= cfg.maxC).map((h) => h.start);
    const on = !!nowH && nowH.c <= cfg.maxC;
    return { hours: sel, now: on, needH: 0, waiting: false, reason: nowH ? `Hinta ${fmtNum(nowH.c, 2)} snt/kWh ${on ? '≤' : '>'} raja ${fmtNum(cfg.maxC, 2)}` : 'Tämän tunnin hinta puuttuu' };
  }
  // Halvimmat tunnit ennen lähtöä
  const deadline = nextTime(cfg.dep, now);
  const needH = kwh > 0 ? Math.max(1, Math.ceil(kwh / Math.max(1, kw * 0.9))) : 0;
  if (!needH) return { hours: [], now: false, needH, waiting: false, reason: 'Akku on jo tavoitetasolla' };
  const avail = future.filter((h) => h.start < deadline);
  const covered = future.length && future[future.length - 1].end >= deadline;
  const left = Math.ceil((deadline - cur) / H);
  // Jos huomisen hinnat puuttuvat vielä, odotetaan niitä – paitsi jos aika alkaa loppua.
  if (!covered && left > needH) {
    return { hours: [], now: false, needH, waiting: true, reason: 'Odotetaan lähtöhetkeen asti ulottuvia hintoja (julkaistaan iltapäivällä)' };
  }
  const sel = [...avail].sort((a, b) => a.c - b.c || a.start - b.start).slice(0, needH).map((h) => h.start).sort((a, b) => a - b);
  const on = sel.includes(cur);
  return { hours: sel, now: on, needH, waiting: false, reason: on ? 'Tämä tunti kuuluu halvimpiin' : `Halvimmat ${needH} h ennen lähtöä klo ${hhmm(cfg.dep).replace(':', '.')}` };
}

const fmtHour = (t) => {
  const d = new Date(t);
  const day = d.toDateString() === new Date().toDateString() ? '' : `${d.toLocaleDateString('fi-FI', { weekday: 'short' })} `;
  return `${day}${String(d.getHours()).padStart(2, '0')}`;
};

/** Ryhmittelee peräkkäiset tunnit: "02–05, ti 13–14". */
export function hoursText(list) {
  if (!list.length) return '–';
  const out = [];
  let a = list[0], b = list[0];
  for (const t of [...list.slice(1), null]) {
    if (t === b + H) { b = t; continue; }
    out.push(`${fmtHour(a)}–${String(new Date(b + H).getHours()).padStart(2, '0')}`);
    if (t != null) { a = t; b = t; }
  }
  return out.join(', ');
}

/** Hintavahdin kortti lataussivulle. */
export function autoCard(d, st) {
  const cfg = autoCfg();
  const c = d.charge_state || {};
  const { kwh, kw } = chargeNeed(c);
  const sp = st.spot;
  const plan = sp?.hours ? autoPlan(sp.hours, cfg, { kwh, kw }) : null;
  const cur = hourOf();
  const paused = cfg.override === cur;
  const nowC = sp?.hours?.find((h) => h.start === cur)?.c;
  let status;
  if (!cfg.enabled) status = '<span class="chip">Pois</span>';
  else if (paused) status = '<span class="chip">Tauolla tämän tunnin</span>';
  else if (!isPlugged(c)) status = '<span class="chip offline"><span class="dot"></span>Odottaa latausjohtoa</span>';
  else if (plan?.now) status = '<span class="chip online"><span class="dot"></span>Lataa nyt</span>';
  else status = '<span class="chip asleep"><span class="dot"></span>Odottaa halvempaa</span>';

  const log = autoLog().slice(0, 5);
  const mode = cfg.mode;
  return `<section class="card span-12 live"><div class="card-head"><h2>${icon('bolt')}Hintavahti – automaattinen lataus</h2>${status}</div>
    <div class="switch-row"><div><div class="t">Lataa automaattisesti halvalla sähköllä</div>
      <div class="d">Salama aloittaa latauksen halvoilla tunneilla${cfg.stop ? ' ja pysäyttää sen kalliilla' : ''}. Auton oma latausraja (${c.charge_limit_soc ?? '–'} %) lopettaa latauksen.</div></div>
      <button class="switch ${cfg.enabled ? 'on' : ''}" role="switch" aria-checked="${cfg.enabled}" aria-label="Hintavahti" data-act="auto-toggle"></button></div>
    <form class="row" data-form="auto" style="margin:6px 0 12px">
      <label class="field">Tapa<select class="input" name="mode" data-autosubmit style="width:auto">
        <option value="cheapest" ${mode === 'cheapest' ? 'selected' : ''}>Halvimmat tunnit ennen lähtöä</option>
        <option value="threshold" ${mode === 'threshold' ? 'selected' : ''}>Aina kun hinta alle rajan</option></select></label>
      ${mode === 'threshold'
        ? `<label class="field">Hintaraja snt/kWh<input class="input" type="number" name="maxC" step="0.1" value="${cfg.maxC}" style="width:110px"></label>`
        : `<label class="field">Valmis klo<input class="input" type="time" name="dep" value="${hhmm(cfg.dep)}" style="width:120px"></label>`}
      <label class="row small" style="align-self:flex-end;padding-bottom:10px"><input type="checkbox" name="stop" ${cfg.stop ? 'checked' : ''}> Pysäytä kalliilla tunnilla</label>
      <button class="btn" type="submit" style="align-self:flex-end">Tallenna</button>
    </form>
    ${!plan ? `<p class="muted small">${sp?.error ? esc(sp.error) : 'Haetaan hintoja…'}</p>` : `
      <div class="kv">
        <div><div class="k">Tämä tunti</div><div class="v">${plan.now ? 'Ladataan' : 'Ei ladata'}</div></div>
        <div><div class="k">Hinta nyt</div><div class="v num">${nowC != null ? fmtNum(nowC, 2) : '–'} <small class="muted">snt/kWh</small></div></div>
        ${mode === 'threshold' ? '' : `<div><div class="k">Tarvitaan</div><div class="v num">${fmtNum(kwh, 1)} kWh · ${plan.needH} h</div></div>`}
      </div>
      <p class="small" style="margin:12px 0 0"><b>Lataustunnit:</b> ${plan.waiting ? 'odottaa huomisen hintoja' : esc(hoursText(plan.hours.filter((t) => t < Date.now() + 36 * 3600000)))}</p>
      <p class="muted small" style="margin:4px 0 0">${esc(plan.reason)}.</p>`}
    ${log.length ? `<div class="list" style="margin-top:12px">${log.map((l) => `<div class="item">${icon(l.kind === 'err' ? 'alert' : 'check')}<div class="grow small">${esc(l.msg)}</div><span class="muted tiny">${new Date(l.t).toLocaleString('fi-FI', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span></div>`).join('')}</div>` : ''}
    <p class="muted tiny" style="margin:10px 0 0">Vahti tarkistaa tilanteen minuutin välein ja toimii, kun Salama on auki jollain laitteella (esim. kotona tabletilla). Jos aloitat tai lopetat latauksen itse, vahti pitää tauon tämän tunnin loppuun. Kun selain on kiinni, käytä yllä olevaa <b>Ajasta lataus</b> -toimintoa: se tallentuu autoon.</p>
  </section>`;
}
