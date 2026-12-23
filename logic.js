'use strict';
/* Eisenlog – Trainingsplan und Rechenlogik.
   Hier steht nur Rechnung, keine Oberfläche. Alle Gewichte in kg.
   Die App braucht keine Bewertungen: Sie liest nur, ob die Ziele geschafft wurden. */

const DAY_KEYS = ['ober', 'unter', 'push', 'pull', 'beine'];
// Freiwillige Einheit für Ruhetage. Steht in keinem Wochenplan und zählt nicht beim Volumen des Blocks.
const XTRA_KEYS = ['extra'];
// Wochentag (0 = Sonntag) → Einheit. Mo und Mi frei.
const WEEK0 = { 2: 'ober', 4: 'unter', 5: 'push', 6: 'pull', 0: 'beine' };
const STEPS = [0.625, 1.25, 2, 2.5, 5, 10];

// Muskeln: Name, harte Sätze pro Woche [von, bis]. Hauptmuskel zählt 1 Satz, Nebenmuskel 0,5.
const MUSCLES = {
  side: ['Seitliche Schulter', 12, 20], rear: ['Hintere Schulter', 8, 14], chest: ['Brust', 8, 14],
  back: ['Rücken', 12, 18], quads: ['Quads', 8, 14], hams: ['Beinbeuger', 8, 12], bi: ['Bizeps', 6, 10],
  tri: ['Trizeps', 6, 10], calves: ['Waden', 6, 10], low: ['Unterer Rücken', 4, 8], abs: ['Bauch', 4, 6],
};
const MUSCLE_PRIO = ['side', 'rear', 'chest', 'back', 'quads', 'hams', 'bi', 'tri', 'calves', 'low', 'abs'];
// Arbeitssätze pro Übung (Dezember 2026: immer 2 harte Sätze)
const SETS = 2;

// Übungskatalog: n = Name, g = Gruppe zum Tauschen, m = Hauptmuskel, m2 = Nebenmuskeln, inc = Standard-Schritt,
// r = Standard für neue Übungen [von, bis, Rolle, Pause], free = freie Übung (nicht mehr im Plan), dup = zweite Variante, off = gesperrt
const EX = {
  sh_kabel: { n: 'Kabel-Seitheben', g: 'seitl', m: 'side', inc: 0.625, r: [12, 20, 'iso', 75] },
  sm_masch: { n: 'Seitheben-Maschine', g: 'seitl', m: 'side', r: [12, 20, 'iso', 75] },
  sh_kh: { n: 'Kurzhantel-Seitheben', g: 'seitl', m: 'side', inc: 2.5, free: true },
  y_raise: { n: 'Y-Raises am Kabel', g: 'seitl', m: 'side', m2: ['rear'], inc: 0.625, r: [12, 20, 'iso', 75] },
  sh_kabel2: { n: 'Kabel-Seitheben, Extra-Runde', g: 'seitl', m: 'side', inc: 0.625, dup: true },
  sm_masch2: { n: 'Seitheben-Maschine, Extra-Runde', g: 'seitl', m: 'side', dup: true },
  rev_bf: { n: 'Reverse Butterfly', g: 'hinten', m: 'rear', r: [12, 20, 'iso', 60] },
  rev_kabel: { n: 'Reverse Flys am Kabel', g: 'hinten', m: 'rear', inc: 0.625, r: [12, 20, 'iso', 75] },
  face_pull: { n: 'Face Pulls', g: 'hinten', m: 'rear', m2: ['side'], off: true },
  rev_kh: { n: 'Vorgebeugte KH-Reverse-Flys', g: 'hinten', m: 'rear', inc: 2.5, free: true },
  hs_incl: { n: 'Iso-Lateral Incline (Hammer Strength)', g: 'brust_dr', m: 'chest', m2: ['tri'], r: [6, 10, 'main', 150] },
  hs_incl2: { n: 'Iso-Lateral Incline (Hammer Strength)', g: 'brust_dr', m: 'chest', m2: ['tri'], dup: true },
  bench_lh: { n: 'Bankdrücken Langhantel', g: 'brust_dr', m: 'chest', m2: ['tri'], inc: 2.5, free: true },
  hs_bench: { n: 'Iso-Lateral Bench (Hammer Strength)', g: 'brust_dr', m: 'chest', m2: ['tri'], r: [6, 10, 'main', 150] },
  hs_bench2: { n: 'Iso-Lateral Bench (Hammer Strength)', g: 'brust_dr', m: 'chest', m2: ['tri'], dup: true },
  mp_incl: { n: 'Schrägbankdrücken Multipresse', g: 'brust_dr', m: 'chest', m2: ['tri'], r: [8, 12, 'comp', 120] },
  mp_incl2: { n: 'Schrägbankdrücken Multipresse', g: 'brust_dr', m: 'chest', m2: ['tri'], dup: true },
  kh_schraeg: { n: 'KH-Schrägbankdrücken', g: 'brust_dr', m: 'chest', m2: ['tri'], inc: 2.5, free: true },
  kabel_fly: { n: 'Kabel-Flys', g: 'brust_iso', m: 'chest', r: [12, 15, 'iso', 75] },
  kabel_fly_hoch: { n: 'Kabel-Flys von oben nach unten', g: 'brust_iso', m: 'chest', r: [12, 15, 'iso', 75] },
  butterfly: { n: 'Butterfly-Maschine', g: 'brust_iso', m: 'chest', r: [10, 15, 'iso', 75] },
  dip_masch: { n: 'Dip-Maschine', g: 'trizeps', m: 'tri', m2: ['chest'], r: [8, 12, 'comp', 90] },
  sd_masch: { n: 'Schulterdrücken (Hammer Strength)', g: 'schulterdr', m: 'front', m2: ['tri', 'side'], r: [8, 12, 'comp', 120] },
  sd_steck: { n: 'Schulterdrück-Maschine (Steckgewicht)', g: 'schulterdr', m: 'front', m2: ['tri', 'side'], r: [8, 12, 'comp', 120] },
  sd_kh: { n: 'Schulterdrücken Kurzhanteln', g: 'schulterdr', m: 'front', m2: ['tri'], inc: 2.5, free: true },
  front_kabel: { n: 'Frontheben am Kabel', g: 'front', m: 'front', inc: 0.625, r: [12, 20, 'iso', 60] },
  mp_sd: { n: 'Schulterdrücken Multipresse', g: 'schulterdr', m: 'front', m2: ['tri', 'side'], r: [8, 12, 'comp', 120] },
  lat_einarm: { n: 'Latzug einarmig am Kabel', g: 'lat', m: 'back', m2: ['bi'], r: [10, 15, 'comp', 90] },
  lat_breit: { n: 'Latzug breit', g: 'lat', m: 'back', m2: ['bi'], r: [8, 12, 'comp', 120] },
  lat_eng: { n: 'Latzug eng (V-Griff)', g: 'lat', m: 'back', m2: ['bi'], r: [10, 12, 'comp', 90] },
  pullover: { n: 'Pullover am Kabel', g: 'lat', m: 'back', r: [12, 15, 'iso', 75] },
  tbar: { n: 'T-Bar-Rudern brustgestützt', g: 'rudern', m: 'back', m2: ['bi', 'rear'], r: [6, 10, 'main', 150] },
  row_kabel: { n: 'Kabelrudern eng', g: 'rudern', m: 'back', m2: ['bi', 'rear'], r: [8, 12, 'comp', 120] },
  row_einarm: { n: 'Kabelrudern einarmig', g: 'rudern', m: 'back', m2: ['bi', 'rear'], r: [10, 12, 'comp', 90] },
  row_breit: { n: 'Kabelrudern breit', g: 'rudern', m: 'back', m2: ['rear', 'bi'], r: [8, 12, 'comp', 120] },
  hs_lowrow: { n: 'Low Row (Hammer Strength)', g: 'rudern', m: 'back', m2: ['bi', 'rear'], r: [8, 12, 'comp', 120] },
  row_masch: { n: 'Rudermaschine mit Scheiben, breit', g: 'rudern', m: 'back', m2: ['rear', 'bi'], r: [8, 12, 'comp', 120] },
  rstr: { n: 'Rückenstrecker-Maschine', g: 'unt_ruecken', m: 'low', r: [10, 15, 'iso', 90] },
  pend_do: { n: 'Pendulum / V-Squat', g: 'quads_dr', m: 'quads', off: true },
  pend_so: { n: 'Pendulum / V-Squat', g: 'quads_dr', m: 'quads', off: true },
  presse: { n: 'Beinpresse', g: 'quads_dr', m: 'quads', inc: 5, r: [10, 15, 'comp', 120] },
  presse_tief: { n: 'Beinpresse, Füße tief', g: 'quads_dr', m: 'quads', inc: 5, r: [8, 12, 'comp', 120] },
  presse_schraeg: { n: 'Schräge Beinpresse', g: 'quads_dr', m: 'quads', inc: 5, r: [6, 10, 'main', 150] },
  presse_so: { n: 'Beinpresse, Füße hoch und breit', g: 'quads_dr', m: 'quads', m2: ['hams'], inc: 5, r: [10, 15, 'comp', 120] },
  strecker: { n: 'Beinstrecker', g: 'quads_iso', m: 'quads', r: [12, 15, 'iso', 75] },
  bb_sitz: { n: 'Beinbeuger sitzend', g: 'hams', m: 'hams', r: [10, 15, 'iso', 75] },
  bb_lieg: { n: 'Beinbeuger liegend', g: 'hams', m: 'hams', r: [8, 12, 'iso', 90] },
  rdl: { n: 'Rumänisches Kreuzheben mit Kurzhanteln', g: 'hams', m: 'hams', m2: ['low'], inc: 2.5, free: true },
  adduktoren: { n: 'Adduktoren-Maschine', g: 'add', m: 'add', r: [12, 15, 'iso', 60] },
  abduktoren: { n: 'Abduktoren-Maschine', g: 'abd', m: 'glute', off: true },
  waden_steh: { n: 'Wadenheben stehend', g: 'waden', m: 'calves', r: [12, 20, 'iso', 60] },
  waden: { n: 'Wadenheben sitzend', g: 'waden', m: 'calves', r: [12, 20, 'iso', 60] },
  waden_presse: { n: 'Wadenheben an der Beinpresse', g: 'waden', m: 'calves', r: [10, 15, 'iso', 60] },
  curl_schraeg: { n: 'KH-Curls im Sitzen (Schrägbank)', g: 'bizeps', m: 'bi', inc: 2.5, r: [10, 15, 'iso', 75] },
  scott: { n: 'Scott-Curls Maschine', g: 'bizeps', m: 'bi', r: [8, 12, 'iso', 75] },
  curl_kabel: { n: 'Kabel-Curls', g: 'bizeps', m: 'bi', r: [10, 15, 'iso', 75] },
  hammer_kabel: { n: 'Hammercurls am Kabel (Seil)', g: 'bizeps', m: 'bi', r: [10, 15, 'iso', 75] },
  hammer: { n: 'Hammercurls', g: 'bizeps', m: 'bi', inc: 2.5, free: true },
  sz_reverse: { n: 'SZ-Curls im Obergriff', g: 'bizeps', m: 'bi', inc: 2.5, free: true },
  crunch: { n: 'Bauch-Maschine (Crunch)', g: 'bauch', m: 'abs', r: [10, 15, 'iso', 60] },
  beinheben: { n: 'Beinheben hängend', g: 'bauch', m: 'abs', bw: true, free: true },
  tri_oh: { n: 'Trizeps über Kopf am Kabel', g: 'trizeps', m: 'tri', r: [10, 15, 'iso', 75] },
  tri_seil: { n: 'Trizeps-Pushdown mit Seil', g: 'trizeps', m: 'tri', r: [10, 15, 'iso', 75] },
  tri_stange: { n: 'Trizeps-Pushdown mit Stange', g: 'trizeps', m: 'tri', r: [10, 15, 'iso', 75] },
  tri_einarm: { n: 'Trizeps einarmig mit Schlaufe', g: 'trizeps', m: 'tri', r: [12, 20, 'iso', 60] },
  tri_sz: { n: 'Trizeps-Drücken SZ-Stange am Kabel', g: 'trizeps', m: 'tri', r: [10, 15, 'iso', 75] },
};
const PLAN_V = 17;
// Rolle: main = schwere Hauptübung (1–2 im Tank), comp = Grundübung (1–2 im Tank), iso = bis zum Versagen
const REST = { main: 150, comp: 120, iso: 75 };
const KNEE = 'Bauch fest, Rücken flach, aus der Ferse drücken, Füße breit';
// Plan ab Dezember 2026: [id, Sätze, Wdh. von, bis, Rolle, Lengthened Partials, Hinweis, Pause in s]
const PLAN_RAW = {
  ober: ['Oberkörper', 'Seitheben zuerst, dann schwer drücken und rudern', [
    ['sm_masch', 2, 12, 20, 'iso', 0, '', 75],
    ['hs_incl', 2, 6, 10, 'main', 0, 'Gewicht pro Seite', 150],
    ['row_kabel', 2, 8, 12, 'comp', 0, 'Zughilfen', 120],
    ['hs_bench2', 2, 8, 12, 'comp', 0, 'Gewicht pro Seite', 120],
    ['lat_einarm', 2, 10, 15, 'comp', 0, 'Ellbogen Richtung Hüfte', 90],
    ['butterfly', 2, 10, 15, 'iso', 0, '', 75],
    ['sh_kabel', 2, 12, 20, 'iso', 0, 'Handgelenkschlaufe', 75],
    ['rev_kabel', 2, 12, 20, 'iso', 0, '', 75],
    ['curl_kabel', 2, 10, 15, 'iso', 0, '', 75],
    ['tri_seil', 2, 10, 15, 'iso', 0, '', 75]]],
  unter: ['Unterkörper', 'Quads, Beinbeuger, Waden, unterer Rücken, Bauch', [
    ['bb_lieg', 2, 8, 12, 'iso', 0, 'Zuerst, wärmt die Knie auf', 90],
    ['presse_schraeg', 2, 6, 10, 'main', 0, KNEE + '. Gewicht pro Seite', 150],
    ['presse_tief', 2, 8, 12, 'comp', 0, 'Füße tief und eng. ' + KNEE, 120],
    ['strecker', 2, 12, 15, 'iso', 0, 'Letzter Satz: Drop-Satz, nur den ersten Teil eintragen', 75],
    ['bb_sitz', 2, 10, 15, 'iso', 0, '', 75],
    ['adduktoren', 2, 12, 15, 'iso', 0, '', 60],
    ['waden', 2, 12, 20, 'iso', 0, 'Unten 2 Sek. halten', 60],
    ['rstr', 2, 10, 15, 'iso', 0, '', 90],
    ['crunch', 2, 10, 15, 'iso', 0, 'Gegen das Hohlkreuz', 60],
    ['sm_masch2', 2, 15, 20, 'iso', 0, 'Extra-Runde Schultern', 60]]],
  push: ['Push', 'Schwer drücken zuerst, dann Schultern und Trizeps', [
    ['hs_bench', 2, 6, 10, 'main', 0, 'Gewicht pro Seite', 150],
    ['mp_incl', 2, 8, 12, 'comp', 0, 'Gewicht pro Seite, ohne Stange', 120],
    ['mp_sd', 2, 6, 10, 'comp', 0, 'Gewicht pro Seite, ohne Stange', 120],
    ['sm_masch', 2, 12, 20, 'iso', 0, '', 75],
    ['kabel_fly', 2, 12, 15, 'iso', 0, 'Von unten nach oben (obere Brust)', 75],
    ['sh_kabel2', 2, 15, 20, 'iso', 0, 'Handgelenkschlaufe', 60],
    ['rev_bf', 2, 12, 20, 'iso', 0, '', 60],
    ['tri_oh', 2, 10, 15, 'iso', 0, '', 75],
    ['tri_einarm', 2, 12, 20, 'iso', 0, '', 60]]],
  pull: ['Pull', 'Rücken-Masse: Dicke und Breite, hintere Schulter, Bizeps', [
    ['tbar', 2, 6, 10, 'main', 0, 'Zughilfen', 150],
    ['lat_breit', 2, 8, 12, 'comp', 0, 'Zughilfen', 120],
    ['hs_lowrow', 2, 8, 12, 'comp', 0, 'Gewicht pro Seite', 120],
    ['lat_eng', 2, 10, 12, 'comp', 0, '', 90],
    ['row_einarm', 2, 10, 12, 'comp', 0, '', 90],
    ['pullover', 2, 12, 15, 'iso', 0, 'Arme fast gestreckt, oben weit in die Dehnung', 75],
    ['rev_bf', 2, 12, 20, 'iso', 0, '', 60],
    ['sh_kabel2', 2, 15, 20, 'iso', 0, 'Extra-Runde Schultern', 60],
    ['scott', 2, 8, 12, 'iso', 0, '', 75],
    ['curl_schraeg', 2, 10, 15, 'iso', 0, 'Im Sitzen auf der Schrägbank, Gewicht pro Hantel', 75]]],
  beine: ['Beine', 'Beinbeuger, Quads, Waden, Adduktoren, Bauch', [
    ['bb_lieg', 2, 8, 12, 'iso', 0, 'Zuerst, wärmt die Knie auf', 90],
    ['presse_schraeg', 2, 6, 10, 'main', 0, KNEE + '. Gewicht pro Seite', 150],
    ['presse_so', 2, 10, 15, 'comp', 0, 'Füße hoch und breit, mehr Po. ' + KNEE, 120],
    ['bb_sitz', 2, 10, 15, 'iso', 0, 'Anderer Winkel, mehr Dehnung', 75],
    ['strecker', 2, 12, 15, 'iso', 0, '', 75],
    ['adduktoren', 2, 12, 15, 'iso', 0, '', 60],
    ['waden', 2, 12, 20, 'iso', 0, '', 60],
    ['waden_presse', 2, 10, 15, 'iso', 0, 'Zweiter Winkel, Bein gestreckt', 60],
    ['rstr', 2, 10, 15, 'iso', 0, '', 90],
    ['crunch', 2, 10, 15, 'iso', 0, '', 60]]],
  extra: ['Arme + seitliche Schulter', 'Extra für Ruhetage: nur kleine Muskeln, die sich schnell erholen', [
    ['sm_masch', 2, 12, 20, 'iso', 0, '', 75],
    ['sh_kabel', 2, 12, 20, 'iso', 0, 'Handgelenkschlaufe', 75],
    ['scott', 2, 8, 12, 'iso', 0, '', 75],
    ['tri_oh', 2, 10, 15, 'iso', 0, '', 75],
    ['curl_schraeg', 2, 10, 15, 'iso', 0, 'Im Sitzen auf der Schrägbank, Gewicht pro Hantel', 75],
    ['tri_seil', 2, 10, 15, 'iso', 0, '', 75],
    ['curl_kabel', 2, 10, 15, 'iso', 0, '', 75],
    ['tri_einarm', 2, 12, 20, 'iso', 0, '', 60],
    ['sh_kabel2', 2, 15, 20, 'iso', 0, 'Letzte Runde Schultern', 60]]],
};

function makePlan() {
  const p = {};
  for (const k of DAY_KEYS.concat(XTRA_KEYS)) {
    const [n, f, x] = PLAN_RAW[k];
    p[k] = { n, f, x: x.map(([id, s, lo, hi, role, lp, h, rest]) => ({ id, s, lo, hi, role, rest: rest || REST[role], lp: !!lp, h })) };
  }
  return p;
}

// Aufwärmen: erste Übung eines Muskels 2–3 steigernde Sätze, weitere Übungen desselben Muskels 1 Satz
function warmSets(e, first) {
  if (!first) return [[0.6, 6]];
  return e.role === 'iso' ? [[0.5, 8], [0.75, 4]] : [[0.4, 8], [0.6, 5], [0.8, 3]];
}
// Für jede Übung der Reihe nach: Wie viele Aufwärmsätze? (erste des Muskels in der Einheit = mehr)
function warmPlan(entries) {
  const seen = new Set(), out = {};
  for (const e of entries) {
    const m = EX[e.id] ? EX[e.id].m : e.id;
    out[e.id] = warmSets(e, !seen.has(m));
    seen.add(m);
  }
  return out;
}
// Dauer in Minuten: Arbeitssätze × (45 s + Pause) + Aufwärmsätze × 60 s + Cardio
function estPlan(entries, cardio) {
  const wp = warmPlan(entries);
  let sec = 0;
  for (const e of entries) sec += e.s * (45 + e.rest) + wp[e.id].length * 60;
  return Math.round(sec / 60 + (cardio || 0));
}

/* ---------- Grundgrößen ---------- */

const r2 = x => Math.round(x * 100) / 100;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const midOf = e => Math.round((e.lo + e.hi) / 2);
const median = a => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// Reserve-Wiederholungen. Alte Einträge haben noch Bewertungen (1 Leicht, 3 Am Limit), neue nicht.
function rir(f) { return f === 1 ? 4 : f === 3 ? 0 : 2; }
// Satzstärke
function e1(w, r, f) { return w * (1 + (r + rir(f)) / 30); }
function roundW(w, inc) { return r2(Math.max(inc, Math.round(w / inc) * inc)); }
// Auf das Raster des Geräts runden, ausgehend von einem echten Gewicht (z. B. 49,5 + 2,5er-Schritte)
function roundRel(w, base, inc) { return r2(Math.max(inc, base + Math.round((w - base) / inc) * inc)); }
// Wiederholungen, die bei Stärke E mit Gewicht w gehen
function repsFor(E, w) { return Math.max(1, Math.round(30 * (E / w - 1)) - 2); }

// Einheitsstärke: höchste Satzstärke einer Übung in einer Einheit
function setsStrength(sets) {
  let m = 0;
  for (const x of sets) if (x.w > 0 && x.r > 0) m = Math.max(m, e1(x.w, x.r, x.f));
  return m;
}

const sessTime = s => s.end || Date.parse(s.date + 'T18:00:00') || 0;
// Verlauf einer Übung, neueste Einheit zuerst
function histOf(sessions, id) {
  return sessions.filter(s => s.ex && s.ex[id] && s.ex[id].length).sort((a, b) => sessTime(b) - sessTime(a));
}

// Arbeitsstärke E: gewichtetes Mittel der letzten 3 Einheitsstärken (50 / 30 / 20 %)
const EW = [0.5, 0.3, 0.2];
function workE(h, id) {
  let sum = 0, ws = 0;
  h.slice(0, 3).forEach((s, i) => {
    const v = setsStrength(s.ex[id]);
    if (v > 0) { sum += v * EW[i]; ws += EW[i]; }
  });
  return ws ? sum / ws : 0;
}
// E nach jeder Einheit, älteste zuerst (für das Diagramm und die Stagnation)
function eSeries(h, id) {
  const asc = h.slice().reverse(), out = [];
  for (let k = 0; k < asc.length; k++) out.push({ s: asc[k], v: workE(asc.slice(Math.max(0, k - 2), k + 1).reverse(), id) });
  return out;
}

// Arbeitsgewicht einer Einheit: das häufigste Gewicht, bei Gleichstand das spätere
function workWeight(sets) {
  const c = new Map();
  let best = null, bc = 0;
  for (const x of sets) {
    const n = (c.get(x.w) || 0) + 1;
    c.set(x.w, n);
    if (n >= bc) { bc = n; best = x.w; }
  }
  return best;
}

/* ---------- Wie lief eine Einheit? ---------- */

// Ziel eines gespeicherten Satzes: das geplante (pw/pr), bei alten Einträgen das Ziel beim Abhaken
const tgtW = x => x.pw !== undefined ? x.pw : x.tw;
const tgtR = x => x.pr !== undefined ? x.pr : x.tr;
// hit = alle Ziele geschafft, miss = ein Ziel verfehlt, bad = selbst leichter genommen (schlechter Tag),
// first = erstes Mal, noch ohne Gewichtsziel. Entscheidend ist der erste Satz, der vom Ziel abweicht.
function sessStatus(sets) {
  if (sets.every(x => tgtW(x) == null)) return 'first';
  const order = sets.slice().sort((a, b) => (a.t || 0) - (b.t || 0));
  for (const x of order) {
    const w = tgtW(x), r = tgtR(x);
    if (w != null && x.w < w * 0.97 - 0.01) { // leichter als geplant: schlechter Tag, außer die Leistung war gleich gut
      if (r == null || x.w * (1 + x.r / 30) < w * (1 + r / 30) * 0.98) return 'bad';
      continue;
    }
    if (r != null && x.r < r) return 'miss';
  }
  return 'hit';
}
// Wiederholungen eines Satzes, umgerechnet auf ein anderes Gewicht (gleiche Satzstärke)
function repsAt(x, w) { return x.w === w ? x.r : Math.max(0, Math.round(30 * (e1(x.w, x.r, x.f) / w - 1)) - rir(x.f)); }

/* ---------- Ziel für die nächste Einheit ----------
   Doppelte Progression: erst die Wiederholungen durch die Spanne, dann Gewicht + 1 Schritt, Wdh. wieder unten.
   Geschafft → +1 Wdh. (ab dem 2. Erfolg in Folge +2). Verfehlt → gleiches Ziel noch mal.
   Zweimal hintereinander verfehlt → 1 Schritt leichter. Schlechter Tag zählt nicht. */

// e = Planeintrag, h = Verlauf (neueste zuerst, ohne Entlastung), inc = Schritt,
// o.days = Tage seit der letzten Einheit, o.reset = Stagnation Stufe 1
function nextPlan(e, h, inc, o = {}) {
  const n = e.s, cl = r => clamp(r, e.lo, e.hi), fill = r => Array(n).fill(r);
  if (!h.length) return { w: o.bw ? 0 : null, reps: fill(midOf(e)), tag: 'new' };
  const last = h[0].ex[e.id], w = workWeight(last), at = (a, i) => a[Math.min(i, a.length - 1)];
  // Geschaffte Wdh. mit dem Arbeitsgewicht (ein leichterer Einstiegssatz zählt nicht mit)
  const atW = last.filter(x => Math.abs(x.w - w) < 0.01), got = (atW.length ? atW : last).map(x => repsAt(x, w));
  // Längere Pause
  if (o.days > 28) return { w: roundRel(w * 0.8, w, inc), reps: fill(cl(e.lo + 2)), tag: 'pause', d: o.days };
  if (o.days > 14) return { w: roundRel(w * 0.9, w, inc), reps: Array.from({ length: n }, (_, i) => cl(at(got, i))), tag: 'pause', d: o.days };
  // Hängt die Übung: einmal 10 % leichter, dafür volle Spanne
  if (o.reset) return { w: roundRel(w * 0.9, w, inc), reps: fill(e.hi), tag: 'reset' };
  const st = sessStatus(last);
  const planW = workWeight(last.map(x => ({ w: tgtW(x) != null ? tgtW(x) : x.w })));
  const planR = i => cl(tgtR(at(last, i)) != null ? tgtR(at(last, i)) : at(got, i));
  const prevBad = h[1] && h[1].ex[e.id] && sessStatus(h[1].ex[e.id]) === 'bad';
  if (st === 'bad' && !prevBad) return { w: planW, reps: Array.from({ length: n }, (_, i) => planR(i)), tag: 'again' };
  const top = l => l.length >= Math.min(n, 2) && l.slice(0, n).every(r => r >= e.hi);
  if (o.bw && top(got)) return { w, reps: fill(e.hi), tag: 'bwmax' };
  if (top(got)) {
    if (e.role !== 'iso') return { w: r2(w + inc), reps: fill(e.lo), tag: 'up', d: inc };
    // Isolation: erst bestätigen (zweimal in Folge alle Sätze oben), dann mehr Gewicht mit gleich schwerem Satz statt ganz unten
    const pl = h[1] && h[1].ex[e.id], pg = pl ? pl.filter(x => Math.abs(x.w - w) < 0.01).map(x => x.r) : [];
    if (!top(pg)) return { w, reps: fill(e.hi), tag: 'confirm' };
    const w2 = r2(w + inc), r = Math.floor(30 * (w * (1 + (e.hi + 2) / 30) / w2 - 1) - 2);
    return { w: w2, reps: fill(clamp(r, e.lo, e.hi - 1)), tag: 'up', d: inc };
  }
  // Deutlich unter der Spanne (z. B. nach Umstellung auf 12–20): leichter starten statt Wdh. hochzuziehen
  if (w > 0 && Array.from({ length: n }, (_, i) => e.lo - at(got, i) - 1).some(x => x >= 2)) {
    const best = Math.max(...(atW.length ? atW : last).map(x => e1(x.w, x.r, x.f))), w2 = r2(Math.max(inc, w + Math.floor((best / (1 + (e.lo + 2) / 30) - w) / inc) * inc));
    if (w2 < w) return { w: w2, reps: fill(e.lo), tag: 'down', d: r2(w - w2) };
  }
  if (st === 'miss') {
    // Zweimal verfehlt und dabei nicht besser geworden → leichter. Wer trotzdem zulegt, bekommt das Ziel noch mal.
    const prev = h.slice(1).find(s => sessStatus(s.ex[e.id]) !== 'bad');
    const sum = l => l.filter(x => Math.abs(x.w - w) < 0.01).reduce((a, x) => a + x.r, 0);
    if (prev && sessStatus(prev.ex[e.id]) === 'miss' && Math.abs(workWeight(prev.ex[e.id]) - w) < 0.01 && sum(last) <= sum(prev.ex[e.id]) && w - inc > 0)
      return { w: r2(w - inc), reps: fill(Math.min(e.hi, e.lo + 2)), tag: 'down', d: inc };
    return { w: Math.max(w, planW), reps: Array.from({ length: n }, (_, i) => cl(Math.min(planR(i), at(got, i) + 1))), tag: 'hold' };
  }
  // Geschafft: +1 Wdh. pro Satz
  return { w, reps: Array.from({ length: n }, (_, i) => cl(at(got, i) + 1)), tag: 'more', d: 1 };
}

/* ---------- Während des Trainings ---------- */

// Nach einem abgehakten Satz i: Hat er das Ziel verfehlt, die offenen Sätze anpassen.
// Knapp verfehlt → gleiches Gewicht, Ziel = geschaffte Wdh. Deutlich verfehlt (3+) → leichter, Ziel bleibt.
function adjustAfter(e, x, i, inc) {
  const d = x.sets[i];
  if (!d || !d.done || !(d.w > 0)) return;
  const tr = d.tr == null ? d.r : d.tr, miss = tr - d.r;
  if (miss <= 0) return;
  const E0 = d.w * (1 + d.r / 30); // verfehlt = am Limit
  for (const s of x.sets) {
    if (s.done || s.man) continue;
    if (miss < 3) { s.w = s.tw = d.w; s.r = s.tr = Math.max(1, d.r); }
    else {
      const r = clamp(s.tr == null ? s.r : s.tr, e.lo, e.hi);
      s.w = s.tw = Math.min(d.w, roundRel(E0 / (1 + r / 30), d.w, inc));
      s.r = s.tr = r;
    }
    s.E = e1(s.w, s.r);
    delete s.warn;
  }
}

/* ---------- Gelernt aus den Daten ---------- */

// Gewichtsschritt eines Geräts: der kleinste Sprung (bis 5 kg), den Lucas mindestens zweimal gemacht hat
function learnedStep(sessions, id) {
  const ws = [];
  for (const s of sessions.slice().sort((a, b) => sessTime(a) - sessTime(b))) if (s.ex[id]) for (const x of s.ex[id]) ws.push(x.w);
  const cnt = new Map();
  for (let i = 1; i < ws.length; i++) {
    if (i > 1 && ws[i] === ws[i - 2]) continue; // hin und gleich wieder zurück (Vertipper) zählt nicht
    const d = r2(Math.abs(ws[i] - ws[i - 1]));
    if (d >= 0.5 && d <= 5) cnt.set(d, (cnt.get(d) || 0) + 1);
  }
  const ok = [...cnt].filter(([, c]) => c >= 2).map(([d]) => d);
  return ok.length ? Math.min(...ok) : 0;
}

// Echtes Tempo: Minuten zwischen zwei Sätzen derselben Übung und beim Wechsel der Übung
function paceOf(sessions) {
  const inEx = [], between = [];
  for (const s of sessions.slice().sort((a, b) => sessTime(b) - sessTime(a)).slice(0, 12)) {
    const l = [];
    for (const id in s.ex) for (const x of s.ex[id]) if (x.t) l.push([x.t, id]);
    l.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < l.length; i++) {
      const g = (l[i][0] - l[i - 1][0]) / 60000;
      if (g < 0.4 || g > 15) continue; // nachträglich abgehakt oder lange Unterbrechung
      (l[i][1] === l[i - 1][1] ? inEx : between).push(g);
    }
  }
  return { set: median(inEx) || 3, change: median(between) || 6 };
}
function estMinutes(sets, exercises, pace) {
  if (!sets) return 0;
  return Math.round(1 + (sets - exercises) * pace.set + Math.max(0, exercises - 1) * pace.change);
}

// Hängt eine Übung? E in den letzten 4 Einheiten nie mehr als 1 % über dem besten E davor
function stalled(h, id) {
  const ser = eSeries(h, id).map(p => p.v);
  if (ser.length < 5 || h.slice(0, 4).some(s => sessStatus(s.ex[id]) === 'hit')) return false;
  const best = Math.max(...ser.slice(0, -4));
  return ser.slice(-4).every(v => v <= best * 1.01);
}

// Harte Sätze pro Muskel und Woche im Plan
function muscleSets(plan) {
  const m = {};
  for (const k of DAY_KEYS) for (const e of plan[k].x) {
    const x = EX[e.id];
    if (!x) continue;
    m[x.m] = (m[x.m] || 0) + e.s;
    for (const o of x.m2 || []) m[o] = (m[o] || 0) + e.s * 0.5;
  }
  return m;
}

// Körpergewicht: Trend in kg pro Woche aus den letzten 5 Wochen (mind. 3 Einträge über 2 Wochen)
function bwTrend(list, today) {
  const t0 = Date.parse(today + 'T12:00:00');
  const pts = list.map(p => [(Date.parse(p.d + 'T12:00:00') - t0) / 6048e5, p.kg]).filter(p => p[0] > -5);
  if (pts.length < 3 || Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0])) < 2) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / pts.length, my = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const num = pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0), den = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  return den ? num / den : null;
}
