// Kielivalinta (suomi / englanti).
// Käyttöliittymä kirjoitetaan suomeksi. Kun kieleksi on valittu englanti, tämä moduuli kääntää
// sivulle tulevan tekstin ja tietyt attribuutit (title, aria-label, placeholder, data-tip)
// sanakirjan avulla heti, kun ne lisätään sivulle (MutationObserver). Luvut korvataan
// avaimissa merkillä #, joten esim. "Latausraja 80 %" ja "Latausraja 90 %" ovat sama avain.

import { EN, EN_RULES } from './i18n-en.js';

const KEY = 'tdash.lang';
export const LANGS = [['fi', 'Suomi'], ['en', 'English']];

function initial() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v === 'fi' || v === 'en') return v;
    // Aiemmat käyttäjät pysyvät suomessa; uusilla kieli valitaan selaimen kielen mukaan.
    if (['settings', 'tokens', 'key', 'demo'].some((k) => localStorage.getItem(`tdash.${k}`) != null)) return 'fi';
  } catch { /* */ }
  return /^fi\b/i.test(navigator.language || 'fi') ? 'fi' : 'en';
}
let lang = initial();

export const getLang = () => lang;
export const isEn = () => lang === 'en';
/** Päivämäärien ja lukujen muotoilun kieli. */
export const LOC = () => (lang === 'en' ? 'en-GB' : 'fi-FI');

// Luku: 12, 0,40, 0.40, 34 573, 34,573, 07:30, 14.55 (myös miinusmerkit).
const NUM = /[−-]?\d+(?:[.,:/\u00a0\u202f ]\d+)*\.?(?=\D|$)/g;
const norm = (s) => s.replace(NUM, '#');

const DICT = new Map();
for (const [fi, en] of Object.entries(EN)) DICT.set(norm(fi.replace(/\s+/g, ' ').trim()), en);

function fill(en, nums) {
  let i = 0;
  if (/\{\d\}/.test(en)) return en.replace(/\{(\d)\}/g, (_, n) => nums[+n] ?? '');
  if (en.includes('#')) return en.replace(/#/g, () => nums[i++] ?? '#');
  return en.replace(NUM, (m) => (i < nums.length ? nums[i++] : m));
}

function lookup(core) {
  const en = DICT.get(norm(core));
  return en == null ? null : fill(en, core.match(NUM) || []);
}

// Pienet sanat, joita esiintyy koottujen aikojen ja päivien seassa.
const TOKENS = [
  [/\btänään\b/g, 'today'], [/\bhuomenna\b/g, 'tomorrow'], [/\beilen\b/g, 'yesterday'], [/\bklo\b/g, 'at'],
];

const LETTERS = /[A-Za-zÄÖÅäöå]/;
const FI_HINT = /[äöåÄÖÅ]|\b(ja|ei|on|tai|klo|kun|vain|auto|auton|tänään|huomenna|pois|päälle)\b/i;

/** Kääntää yhden tekstin. Palauttaa alkuperäisen, jos käännöstä ei löydy. */
export function tr(text, depth = 0) {
  if (lang !== 'en' || text == null) return text;
  const s = String(text);
  const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
  const core = m[2];
  if (!core || !LETTERS.test(core)) return s;
  let out = null;
  if (core.includes('\n')) out = core.split('\n').map((l) => tr(l, depth + 1)).join('\n');
  else {
    const flat = core.replace(/\s+/g, ' ');
    out = lookup(flat);
    if (out == null) {
      for (const [re, fn] of EN_RULES) {
        const mm = flat.match(re);
        if (mm) { out = fn(mm, (x) => tr(x, depth + 1)); break; }
      }
    }
    if (out == null && depth < 3) {
      // Osissa: "A · B", "A: B", "A – B"
      for (const sep of [' · ', ': ', ' – ', ' → ']) {
        if (!flat.includes(sep)) continue;
        const parts = flat.split(sep).map((p) => tr(p, depth + 1));
        const joined = parts.join(sep);
        if (joined !== flat) { out = joined; break; }
      }
    }
    if (out == null && FI_HINT.test(flat)) {
      let t = flat;
      for (const [re, en] of TOKENS) t = t.replace(re, en);
      if (t !== flat) out = t;
    }
  }
  return out == null ? s : m[1] + out + m[3];
}

// ---------------- DOM ----------------

const ATTRS = ['title', 'aria-label', 'placeholder', 'data-tip', 'alt'];
const SKIP = 'script,style,pre,code,textarea,.leaflet-control-attribution,[data-noi18n]';

function translateText(node) {
  const p = node.parentElement;
  if (!p || p.closest(SKIP)) return;
  const v = node.nodeValue;
  const t = tr(v);
  if (t !== v) node.nodeValue = t;
}
function translateAttrs(el) {
  if (el.closest(SKIP)) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v == null) continue;
    const t = tr(v);
    if (t !== v) el.setAttribute(a, t);
  }
}

export function translateTree(root) {
  if (lang !== 'en' || !root) return;
  if (root.nodeType === Node.TEXT_NODE) return translateText(root);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  translateAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === Node.TEXT_NODE) translateText(n);
    else translateAttrs(n);
  }
}

let observer = null;
function observe() {
  observer?.disconnect();
  observer = null;
  if (lang !== 'en') return;
  observer = new MutationObserver((list) => {
    for (const r of list) {
      if (r.type === 'childList') r.addedNodes.forEach(translateTree);
      else if (r.type === 'attributes') translateAttrs(r.target);
      else if (r.type === 'characterData') translateText(r.target);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

function applyDocument() {
  document.documentElement.lang = lang;
  document.title = lang === 'en' ? 'Salama – your own car dashboard' : 'Salama – oma auton kojelauta';
}

export function setLang(l) {
  lang = l === 'en' ? 'en' : 'fi';
  try { localStorage.setItem(KEY, JSON.stringify(lang)); } catch { /* */ }
  applyDocument();
  observe();
}

export function initI18n() {
  applyDocument();
  observe();
  translateTree(document.body);
}
