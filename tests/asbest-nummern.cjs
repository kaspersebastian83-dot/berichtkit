// Eigene Asbest-Nummern A1, A2 … (LabelKit 5.12.0: Feld asbestNummern: "A"; Plan asbest-nummern) – reine Rechnung mit den echten Modulen.
// Ohne das Feld bleibt alles wie bisher (P-Nummern; die Golden-Tests prüfen das). Nur erfundene Daten (99.9001).
// node tests/asbest-nummern.cjs
'use strict';
const assert = require('node:assert/strict');
const T = require('../bericht-text.js'), G = require('../bericht-gemeinsam.js'), BM = require('../bericht-mitteilung.js'), B = require('./daten/beispiel.cjs');
const { form } = require('./daten/faelle.cjs');
let n = 0; const fall = (name, fn) => { fn(); n++; console.log('ok –', name); };
const tx = x => (Array.isArray(x) ? x : [x]).map(r => r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b || '') : String(r)).join('');
/** LabelKit mit A-Nummern: Asbest A1/A2, dazu eine PAK-Probe P1 (eigener Kreis) */
const lkA = () => { const lk = B.lk([[1, '2026-10-16', 'Umkleide', 'Fliesenkleber', 'Bituminöse Proben / Kleber'], [2, '2026-10-16', 'Keller', 'Putz', 'Putze / Spachtelmassen']]);
  lk.asbestNummern = 'A'; lk.proben = [{ id: 7, _nr: 1, z2: 'Küche Wand', matrix: 'Wischprobe' }]; return lk; };
/** ResultKit-Ergebnisse mit Laborreferenz „Probe A1“ (Label A1) */
const ergA = () => { const e = B.erg([[1, 'chrysotil'], [2, 'kein']]); for (const p of e.berichte[0].proben) { p.label = 'A' + p.label.slice(1); p.ref = 'Probe ' + p.label; } return e; };

fall('Vorsilbe: nur Asbestproben im A-Modus bekommen „A“', () => {
  const lk = lkA();
  assert.equal(G.lkVorsilbe(lk, 'asbestProben'), 'A');
  assert.equal(G.lkVorsilbe(lk, 'proben'), 'P');
  assert.equal(G.lkVorsilbe({ ...lk, asbestNummern: '' }, 'asbestProben'), 'P');
  assert.equal(G.lkVorsilbe(null, 'asbestProben'), 'P');
});
fall('Laborreferenz → Label: „Probe A5“ → A5, „Probe 5“/„P5“ → P5', () => {
  assert.equal(G.refLabel('Probe A5'), 'A5');
  assert.equal(G.refLabel('A05'), 'A5');
  assert.equal(G.refLabel('Probe 5'), 'P5');
  assert.equal(G.refLabel('P5'), 'P5');
  assert.equal(G.refLabel(''), '');
});
fall('labelkitAsbest: Schlüssel A1/A2 im A-Modus, sonst P1/P2', () => {
  assert.deepEqual([...G.labelkitAsbest(lkA()).aktiv.keys()], ['A1', 'A2']);
  const lk = lkA(); delete lk.asbestNummern;
  assert.deepEqual([...G.labelkitAsbest(lk).aktiv.keys()], ['P1', 'P2']);
});
fall('probenSammeln: A-Proben finden LabelKit-Angaben, nrText „A1“; ohne Label über die Referenz', () => {
  const r = G.probenSammeln(ergA(), lkA());
  assert.deepEqual(r.proben.map(p => [p.label, p.nr, p.nrText, p.stelle]), [['A1', 1, 'A1', 'Umkleide'], ['A2', 2, 'A2', 'Keller']]);
  assert.deepEqual(r.offen, []);
  const e = ergA(); for (const p of e.berichte[0].proben) delete p.label;
  assert.deepEqual(G.probenSammeln(e, lkA()).proben.map(p => p.label), ['A1', 'A2']);
  // ohne A-Modus kein nrText (Golden-Stand bleibt gleich)
  assert.ok(!('nrText' in G.probenSammeln(B.erg([[1, 'kein']]), B.lk([[1, '', 'Keller', 'Putz', 'Putze / Spachtelmassen']])).proben[0]));
});
fall('Asbestbericht: Tabelle und Texte nennen A1/A2', () => {
  const m = T.bericht({ pj: B.pj(), lk: lkA(), erg: ergA(), form: form(), fotos: { A1: [{ datei: 'x.jpg' }] }, cfg: B.cfg, mitarbeiter: B.mitarbeiter });
  const alles = JSON.stringify(m);
  const tab = []; JSON.parse(alles, (k, v) => { if (k === 'zeilen' && Array.isArray(v)) tab.push(...v); return v; });
  assert.deepEqual(tab.map(z => tx(z[0])).filter(t => /^[AP]?\d+$/.test(t)), ['A1', 'A2']);
  assert.match(alles, /Probe A1/);
  assert.doesNotMatch(alles, /Probe 1\b/);
});
fall('Mitteilungen: labelVon gibt A-Labels nur für Asbestproben', () => {
  const lk = lkA();
  assert.equal(BM.labelVon(lk.asbestProben[0], 'asbestProben', lk), 'A1');
  assert.equal(BM.labelVon(lk.proben[0], 'proben', lk), 'P1');
  assert.equal(BM.labelVon(lk.asbestProben[0], 'asbestProben', { ...lk, asbestNummern: '' }), 'P1');
});
fall('Brandbericht: Asbest-Tabelle, Befunde und Fotoverweis nennen A9 … A11 (Codex #55)', () => {
  const { faelle } = require('./daten/brand.cjs'), f = JSON.parse(JSON.stringify(faelle.BR1_voll_Versicherung));
  f.lk.asbestNummern = 'A';
  for (const b of f.erg.berichte) for (const p of b.proben) if (+p.label.slice(1) >= 9) { p.label = 'A' + p.label.slice(1); p.ref = 'Probe ' + p.label; }
  f.fotos = { A9: f.fotos.P9 };
  const m = T.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...f }), alles = JSON.stringify(m);
  const tab = []; JSON.parse(alles, (k, v) => { if (k === 'zeilen' && Array.isArray(v)) tab.push(...v); return v; });
  const erste = tab.map(z => tx(z[0]));
  assert.ok(['A9', 'A10', 'A11'].every(k => erste.includes(k)), 'Asbest-Tabelle: ' + erste.join(' '));
  assert.ok(!erste.some(k => /^(9|10|11)$/.test(k)), 'keine nackten Zahlen 9–11 in den Tabellen');
  assert.match(alles, /Probe A9/);
  assert.match(alles, /Dämmstoffprobe A11/);
});
fall('Proben aus dem Lager: Sätze und Hinweise mit „A1“, Nummern getrennt „4, 5 und A1 bis A3“', () => {
  assert.equal(G.nummernText([5, 'A2', 4, 'A1', 'A3']), '4, 5 und A1 bis A3');
  assert.equal(G.nummernText([1, 2, 3]), '1 bis 3');
  const lk = lkA();
  const ein = (nr, label) => ({ p: lk.asbestProben[0], liste: 'asbestProben', art: 'Asbest', nr, label, datum: '', lager: { id: 'x' + nr } });
  const r = G.lagerSaetze([ein(1, 'A1'), ein(2, 'A2')], {});
  const t = tx(r.runs) + ' ' + r.hinweise.join(' ');
  assert.match(t, /Proben A1 und A2/);
  assert.doesNotMatch(t, /Proben 1 und 2/);
});
console.log(`${n} Fälle bestanden.`);
