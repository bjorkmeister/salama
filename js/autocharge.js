// Hintavahti: kun käyttäjä on ottanut sen käyttöön, Salama tarkistaa pörssisähkön hinnat muutaman
// kerran päivässä ja tallentaa halvat tunnit autoon kertaluonteisiksi latausaikatauluiksi.
// Auto aloittaa ja lopettaa latauksen itse, joten selain saa olla kiinni. Teslan rajapintaa
// kutsutaan vain silloin, kun uudet hinnat ovat tulleet ja suunnitelma tallennetaan autoon.

import { LOC } from './i18n.js';
import { icon } from './icons.js';
import { esc, fmtNum, hhmm } from './ui.js';
import { nextTime } from './spot.js';
import { store } from './store.js';
import { chargePowerKw } from './features.js';

const H = 3600000;
const KEY = 'tdash.spotAuto';
const LOG_KEY = 'tdash.spotAutoLog';
export const SCHED_NAME = 'Salama: hintavahti';
export const MAX_BLOCKS = 6;

export const AUTO_DEFAULTS = { enabled: false, mode: 'cheapest', maxC: 5, dep: 420, planned: null };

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

/** Viimeisen tunnetun hintatunnin loppu: muuttuu, kun uudet hinnat julkaistaan. */
export const pricesEnd = (hours) => (hours?.length ? hours[hours.length - 1].end : 0);

/**
 * Valitsee lataustunnit.
 * @returns {{hours:number[], needH:number, waiting:boolean, reason:string}}
 */
export function autoPlan(hours, cfg, { kwh, kw }, now = Date.now()) {
  const cur = hourOf(now);
  // Kuluva tunti mukaan vain, jos siitä on jäljellä yli puolet.
  const first = now - cur < H / 2 ? cur : cur + H;
  const future = hours.filter((h) => h.start >= first);
  if (cfg.mode === 'threshold') {
    const sel = future.filter((h) => h.c <= cfg.maxC).map((h) => h.start);
    return { hours: sel, needH: 0, waiting: false, reason: sel.length ? `Tunnit, joilla hinta on enintään ${fmtNum(cfg.maxC, 2)} snt/kWh` : `Ei yhtään tuntia alle ${fmtNum(cfg.maxC, 2)} snt/kWh` };
  }
  const deadline = nextTime(cfg.dep, now);
  const needH = kwh > 0 ? Math.max(1, Math.ceil(kwh / Math.max(1, kw * 0.9))) : 0;
  if (!needH) return { hours: [], needH, waiting: false, reason: 'Akku on jo latausrajassa' };
  const covered = pricesEnd(hours) >= deadline;
  if (!covered && Math.ceil((deadline - first) / H) > needH) {
    return { hours: [], needH, waiting: true, reason: 'Odotetaan huomisen hintoja (julkaistaan yleensä noin klo 14)' };
  }
  const avail = future.filter((h) => h.start < deadline);
  const sel = [...avail].sort((a, b) => a.c - b.c || a.start - b.start).slice(0, needH).map((h) => h.start).sort((a, b) => a - b);
  return { hours: sel, needH, waiting: false, reason: `Halvimmat ${needH} h ennen klo ${hhmm(cfg.dep).replace(':', '.')}` };
}

/** Yhdistää peräkkäiset tunnit latausjaksoiksi. */
export function toBlocks(sel) {
  const out = [];
  for (const t of sel) {
    const last = out[out.length - 1];
    if (last && last.end === t) last.end = t + H;
    else out.push({ start: t, end: t + H });
  }
  return out;
}

/**
 * Rajoittaa jaksojen määrän ja laskee keskihinnat. Hintarajatilassa jätetään myöhäisimmät pois
 * (ne ajastetaan seuraavalla kerralla); halvimpien tuntien tilassa yhdistetään lähimmät jaksot,
 * jotta tarvittava latausaika säilyy.
 */
export function limitBlocks(blocks, hours, max = MAX_BLOCKS, merge = true) {
  let b = blocks.map((x) => ({ ...x }));
  if (!merge) b = b.slice(0, max);
  while (b.length > max) {
    let gi = 0;
    for (let i = 1; i < b.length - 1; i++) if (b[i + 1].start - b[i].end < b[gi + 1].start - b[gi].end) gi = i;
    b.splice(gi, 2, { start: b[gi].start, end: b[gi + 1].end });
  }
  return b.map((x) => {
    const hs = hours.filter((h) => h.start >= x.start && h.start < x.end);
    return { start: x.start, end: x.end, avg: hs.length ? hs.reduce((a, h) => a + h.c, 0) / hs.length : null };
  });
}

/** Koko suunnitelma: jaksot, jotka tallennetaan autoon. */
export function buildPlan(hours, cfg, need, now = Date.now()) {
  const p = autoPlan(hours, cfg, need, now);
  return { ...p, blocks: limitBlocks(toBlocks(p.hours), hours, MAX_BLOCKS, cfg.mode !== 'threshold'), pricesEnd: pricesEnd(hours) };
}

const day = (t) => {
  const d = new Date(t), today = new Date();
  if (d.toDateString() === today.toDateString()) return 'tänään';
  today.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return 'huomenna';
  return d.toLocaleDateString(LOC(), { weekday: 'short', day: 'numeric', month: 'numeric' });
};
const hm = (t) => new Date(t).toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' });
export const blockText = (b) => `${day(b.start)} klo ${hm(b.start)}–${hm(b.end)}`;

/** Hintavahdin kortti lataussivulle. */
export function autoCard(d, st) {
  const cfg = autoCfg();
  const c = d.charge_state || {};
  const need = chargeNeed(c);
  const sp = st.spot;
  const plan = sp?.hours ? buildPlan(sp.hours, cfg, need) : null;
  const saved = cfg.planned;
  const savedNow = saved?.blocks?.filter((b) => b.end > Date.now()) || [];
  const status = !cfg.enabled ? '<span class="chip">Pois</span>'
    : savedNow.length ? `<span class="chip online"><span class="dot"></span>${savedNow.length} ${savedNow.length === 1 ? 'latausjakso' : 'latausjaksoa'} autossa</span>`
      : '<span class="chip asleep"><span class="dot"></span>Odottaa hintoja</span>';
  const mode = cfg.mode;
  const log = autoLog().slice(0, 5);
  const list = (blocks) => blocks.map((b) => `<div class="item">${icon('bolt')}<div class="grow"><div class="t">${esc(blockText(b))}</div></div><span class="num small">${b.avg != null ? `${fmtNum(b.avg, 2)} snt/kWh` : ''}</span></div>`).join('');

  return `<section class="card span-12 live"><div class="card-head"><h2>${icon('calendar')}Hintavahti – automaattinen ajastus</h2>${status}</div>
    <div class="switch-row"><div><div class="t">Ajasta lataus automaattisesti halvoille tunneille</div>
      <div class="d">Kun uudet pörssihinnat julkaistaan, Salama tallentaa halvat tunnit autoon latausaikatauluina. Auto lataa itse, vaikka selain olisi kiinni, ja lopettaa latausrajaan (${c.charge_limit_soc ?? '–'} %).</div></div>
      <button class="switch ${cfg.enabled ? 'on' : ''}" role="switch" aria-checked="${cfg.enabled}" aria-label="Hintavahti" data-act="auto-toggle"></button></div>
    <form class="row" data-form="auto" style="margin:6px 0 12px">
      <label class="field">Ehto<select class="input" name="mode" style="width:auto">
        <option value="cheapest" ${mode === 'cheapest' ? 'selected' : ''}>Halvimmat tunnit ennen lähtöä</option>
        <option value="threshold" ${mode === 'threshold' ? 'selected' : ''}>Kun hinta on alle rajan</option></select></label>
      ${mode === 'threshold'
        ? `<label class="field">Hintaraja snt/kWh<input class="input" type="number" name="maxC" step="0.1" value="${cfg.maxC}" style="width:110px"></label>`
        : `<label class="field">Valmis klo<input class="input" type="time" name="dep" value="${hhmm(cfg.dep)}" style="width:120px"></label>`}
      <button class="btn" type="submit" style="align-self:flex-end">Tallenna ehto</button>
    </form>
    ${!plan ? `<p class="muted small">${sp?.error ? esc(sp.error) : 'Haetaan hintoja…'}</p>` : `
      <div class="row" style="justify-content:space-between;align-items:center;margin-top:4px"><b class="small">Suunnitelma nykyisillä hinnoilla</b>${cfg.enabled ? `<button class="btn sm" data-act="auto-now">${icon('refresh')}Tallenna autoon nyt</button>` : ''}</div>
      <p class="muted small" style="margin:4px 0 8px">${esc(plan.reason)}${mode === 'cheapest' && plan.needH ? ` · tarvitaan ${fmtNum(need.kwh, 1)} kWh` : ''}.</p>
      ${plan.blocks.length ? `<div class="list">${list(plan.blocks)}</div>` : ''}
      ${cfg.enabled && saved ? `<p class="small" style="margin:12px 0 0">${savedNow.length ? `<b>Autossa nyt:</b> ${esc(savedNow.map(blockText).join(', '))}` : 'Autossa ei ole tulevia hintavahdin latausjaksoja.'} <span class="muted">(päivitetty ${new Date(saved.at).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })})</span></p>` : ''}`}
    ${log.length ? `<div class="list" style="margin-top:12px">${log.map((l) => `<div class="item">${icon(l.kind === 'err' ? 'alert' : 'check')}<div class="grow small">${esc(l.msg)}</div><span class="muted tiny">${new Date(l.t).toLocaleString(LOC(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</span></div>`).join('')}</div>` : ''}
    <p class="muted tiny" style="margin:10px 0 0">Hinnat tarkistetaan, kun Salama avataan, ja muutaman tunnin välein sen ollessa auki. Hintojen haku ei käytä Teslan rajapintaa. Autoon otetaan yhteyttä vain, kun uudet hinnat ovat tulleet (yleensä kerran päivässä): hintavahdin vanhat aikataulut poistetaan ja uudet tallennetaan. Huomisen hinnat julkaistaan noin klo 14, joten riittää, että avaat Salaman kerran iltapäivällä tai illalla. Aikataulut sidotaan auton nykyiseen sijaintiin, ja niitä on enintään ${MAX_BLOCKS} kerrallaan.</p>
  </section>`;
}
