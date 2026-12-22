// Proben aus dem Lager (BerichtKit 1.29.0, Plan claude/berichtkit-lagerprobe-plan.md Abschnitt 3, Entscheidungen S1–S9) – reine Rechnung mit den
// echten Modulen. Vorlagen: tests/daten/labelkit-5.6.0-lager-*.json – geschrieben von der echten LabelKit-5.6.0-App im Browser, die LagerKit-Dateien
// dazu vom echten LagerKit-0.3.0-Kern (Schritt 0, nur erfundene Daten; Kopfzeile „_erzeugt“ mit den Namen in „Laboraufträge“).
//  A  „26.0999 Teststadt Ka“ (Termine 12.08./20.08.), P1–P13 Auftrag 1 (14.08.), R2 ganz → P14 Asbest (12.08.), Nachauftrag 2 am 29.11.
//  Z1 „26.1001 … Inventar“ (Termin 25.11.), nur P1 aus dem Lager (PAK); Z2 dazu P2 vom 25.11.; S1/S2 dasselbe als Asbestbericht.
// node tests/lagerprobe.cjs
'use strict';
process.env.TZ = process.env.TZ || 'Europe/Berlin';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { execFileSync } = require('node:child_process');
const T = require('../bericht-text.js'), G = require('../bericht-gemeinsam.js'), BM = require('../bericht-mitteilung.js'), BR = require('../bericht-brand.js');
let n = 0; const fall = (name, fn) => { fn(); n++; console.log('ok –', name); };
const tx = x => (Array.isArray(x) ? x : [x]).map(r => r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b || '') : String(r)).join('');
const kopie = x => JSON.parse(JSON.stringify(x));
/** Vorlage aus Schritt 0 → { lk, namen (Dateien in „Laboraufträge“), ordner, nr } */
function vorlage(k) {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'daten', `labelkit-5.6.0-lager-${k}.json`), 'utf8')), m = d._erzeugt; delete d._erzeugt;
  assert.match(m.von, /^LabelKit 5\.6\.0 @f45858d .*LagerKit 0\.3\.0 @b7cc09a/, 'Vorlage aus Schritt 0');
  return { lk: d, namen: m.laborauftraege, ordner: m.ordner, nr: m.ordner.slice(0, 7) };
}
const pjBasis = (nr, o) => ({ format: 'mosaik-projekt', version: 1, projektnummer: nr, schadenort: 'Teststadt', objekt: 'Musterweg 9, 52000 Teststadt', nutzung: 'Wohnen',
  auftraggeber: 'Beispiel Versicherung AG, Versicherungsallee 1, 54321 Beispielstadt', versicherungsnehmer: 'Erika Muster, Musterweg 9, 52000 Teststadt',
  schadennummer: 'BV-2026-0815', schadendatum: '2026-08-08', schadenereignis: 'Küchenbrand', auftragsdatum: '2026-08-10', zustaendig: { kuerzel: 'Ka' }, ...o });
const T2 = { weitereOrtstermine: [{ id: 't2', datum: '2026-08-20', bezeichnung: 'Nachbeprobung', wer: 'Ka' }], ortsterminZaehler: 2 };
const MT = t2 => ({ weitereMitteilungen: [{ id: 'm1', nr: 1, termine: ['t1'], auftraege: ['a1'], angelegt: '2026-08-20T09:00:00.000Z', von: 'Ka' },
  { id: 'm2', nr: 2, termine: t2, auftraege: ['a2'], angelegt: '2026-11-29T09:00:00.000Z', von: 'Ka' }], mitteilungZaehler: 2 });
const ST = { fremd: '', labor: { neu: [], fehlt: [], geaendert: [] }, laborAnders: false, labelkitAnders: false, uebernommen: '' };
/** ResultKit-Ergebnisse (von Hand nach dem Muster von ResultKit 2.7.0) – für die Asbestberichte */
const ergAsbest = (nr, labels) => ({ format: 'spektron-ergebnisse', version: 1, projekt: nr, uebernommen: '2026-12-03T10:00:00.000Z', app: { name: 'ResultKit', version: '2.7.0' }, vollstaendig: true,
  auftrag: { quelle: nr + '_Daten.json', proben: labels.map(([l, desc]) => ({ label: l, typ: 'Asbest', ref: 'Probe ' + l.slice(1), desc })) },
  berichte: [{ bericht: 'AR-26-0101-01', datum: '2026-12-02', sources: { pdf: 'AR-26-0101-01.pdf' }, proben: labels.map(([l, desc], i) => ({ label: l, ref: 'Probe ' + l.slice(1), labNr: '999-26-' + (2001 + i), desc, art: 'Material', typ: 'Asbest',
    werte: [{ p: 'Asbestart', r: 'Kein Asbest nachgewiesen', u: '' }] })) }] });
const MA = [{ ordnerKuerzel: 'Ka', appKuerzel: 'KA', name: 'Dr. Kai Test', aktiv: true }], CFG = { labor: 'Eurofins Umwelt West GmbH', personen: { Ka: { rolle: 'sv', geschlecht: 'm' } } };
/** Berichtsmodell wie app.js modell() (Filter nur hier, lkAlle für Berichtsart und „Datum weicht ab“), dazu die Namen in „Laboraufträge“ */
function bericht(k, o = {}) {
  const v = vorlage(k), lk = o.lk ? o.lk(kopie(v.lk)) : v.lk, art = o.art || (k[0] === 'S' ? 'asbest' : 'brand');
  const pj = o.pj || pjBasis(v.nr, k === 'A' ? { ortstermin: '2026-08-12', ...T2 } : { ortstermin: '2026-11-25' });
  const erg = o.erg !== undefined ? o.erg : art === 'asbest' ? ergAsbest(v.nr, k === 'S2' ? [['P1', 'KG Flur, Putz, Wand'], ['P2', 'KG Heizraum, Fliesenkleber']] : [['P1', 'KG Flur, Putz, Wand']]) : null;
  const mt = BM.bestimmen({ pj, link: o.link || '', word: [], aufgaben: [], berichte: [] });
  const f = mt ? BM.filter({ pj, lk, erg, ergStand: ST, mt }) : null;
  const b13 = !mt ? BM.einAuftragHinweis(pj, lk, []) : '';
  const hinweise = [...(b13 ? [b13] : []), ...(f ? f.hinweise : [])];
  const mitteilung = mt ? { id: mt.id, nr: mt.nr, termine: BM.termineDaten(mt, pj), sperren: [...(mt.sperren || []), ...(f ? f.sperren : [])], hinweise } : hinweise.length ? { termine: [], sperren: [], hinweise } : undefined;
  const m = T.bericht({ pj, ordner: { name: v.ordner, nr: v.nr }, lk: f ? f.lk : lk, erg: f ? f.erg : erg, ...(f ? { lkAlle: lk, ergAlle: erg } : {}), ...(mitteilung ? { mitteilung } : {}),
    laboruebergaben: o.namen !== undefined ? o.namen : v.namen, ergStand: ST, cfg: CFG, mitarbeiter: MA, fotos: {}, anlagen: {},
    form: { art, mitteilung: mt ? mt.nr : 1, datum: '2026-12-03', probenehmer: 'Ka', ...(art === 'brand' ? { brand: T.brandVorgabe(pj) } : {}), ...(o.form || {}) } });
  const abschnitt = nr => (m.abschnitte.find(a => a.titel.startsWith(nr + '.')) || { inhalt: [] }).inhalt.filter(x => x.runs).map(x => tx(x.runs));
  return { m, mt, abschnitt, gelb: m.hinweise };
}
const ANW = 'Bei dem Ortstermin waren [Anwesende eintragen] sowie Herr Dr. Test (Sachverständigenbüro Dr. Heinz Schiffers & Partner) anwesend.';
const SATZ = (nr, d = '12.08.2026', l = '29.11.2026') => `Probe ${nr} wurde am ${d} entnommen und als Rückstellprobe aufbewahrt und am ${l} zur Untersuchung an das Labor gegeben.`;
const WEICHT = /weicht vom Ortstermin|passt zu keinem Ortstermin/;
const lagerGelb = b => b.gelb.filter(h => /aus dem Lager|Herkunft aus dem Lager/.test(h));
/** eine weitere PAK-Probe in die Liste von Z1 (Kopie von P1) */
const plus = (lk, o) => { const p = { ...kopie(lk.proben[0]), id: lk.proben.length + 1, _nr: lk.proben.length + 1, ...o }; for (const k of Object.keys(o)) if (o[k] === undefined) delete p[k]; lk.proben.push(p); return lk; };

// ---------- Fälle aus Plan Abschnitt 2 / 3.1 ----------
fall('A0 selbes Projekt, keine 2. Mitteilung: Besichtigung mit Probenahme (P1–P13), Satz zu Probe 14 mit Nachauftrag 29.11., keine Datumszeile', () => {
  const b = bericht('A');
  assert.deepEqual(b.abschnitt(3), ['Am 12.08.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', SATZ(14), ANW]);
  assert.ok(b.gelb.some(h => /^2 Laboraufträge, 1 Mitteilung – gehört Auftrag 2 \(P14\) hierher\?/.test(h)), 'B13 bleibt');
  assert.ok(!b.gelb.some(h => WEICHT.test(h))); assert.deepEqual(lagerGelb(b), []);
});
fall('A1 2. Mitteilung ohne Termin, nur Probe aus dem Lager (S6): 3. nur der Satz – keine Lücke, keine Anwesenden, keine Zeile „keinen Ortstermin“', () => {
  const b = bericht('A', { pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT([]) }), link: 'm2' });
  assert.equal(b.mt.nr, 2);
  assert.deepEqual(b.abschnitt(3), [SATZ(14)]);
  assert.ok(!b.gelb.some(h => /keinen Ortstermin mit Datum/.test(h)), 'Zeile entfällt');
  assert.ok(!b.m.luecken.includes('[Ortstermin]') && !b.m.luecken.includes('[Anwesende eintragen]'));
  const b1 = bericht('A', { pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT([]) }), link: 'm1' });
  assert.deepEqual(b1.abschnitt(3), ['Am 12.08.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', ANW], '1. Mitteilung unverändert');
});
fall('A2/A3 2. Mitteilung mit Termin 1 bzw. 2: ohne „mit Probenahme“, Satz zu Probe 14, Anwesende', () => {
  for (const [t, d] of [['t1', '12.08.2026'], ['t2', '20.08.2026']]) {
    const b = bericht('A', { pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT([t]) }), link: 'm2' });
    assert.deepEqual(b.abschnitt(3), [`Am ${d} fand eine Besichtigung der Schadenstelle statt.`, SATZ(14), ANW], t);
    assert.ok(!b.gelb.some(h => /Kein Probenahmedatum in LabelKit/.test(h)), 'nur Lagerproben: keine Zeile 1.26.1');
  }
});
fall('Z1 anderes Projekt, nur Probe aus dem Lager: Termin ohne „mit Probenahme“, Satz mit Tag aus „…_PAK_29.11.2026_Laboruebergabe.xls“, keine Datumszeile', () => {
  const b = bericht('Z1');
  assert.deepEqual(b.abschnitt(3), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle statt.', SATZ(1), ANW]);
  assert.ok(!b.gelb.some(h => WEICHT.test(h)), 'S5'); assert.deepEqual(lagerGelb(b), []);
  assert.doesNotMatch(b.abschnitt(3).join(' '), /26\.0999|R5/, 'S3: keine Projekt- und keine R-Nummer');
});
fall('Z1o ohne Ortstermin: das Lagerdatum wird nie zum Besichtigungstag – „Am [Ortstermin] fand eine Besichtigung … statt.“ + Satz', () => {
  const b = bericht('Z1', { pj: pjBasis('26.1001', {}) });
  assert.deepEqual(b.abschnitt(3), ['Am [Ortstermin] fand eine Besichtigung der Schadenstelle statt.', SATZ(1), ANW]);
  assert.ok(!b.gelb.some(h => /Probenahmedatum aus LabelKit/.test(h)));
});
fall('Z2 Lagerprobe + Probe vom 25.11.: „mit Probenahme“ bleibt (P2), Satz zu Probe 1, keine Datumszeile', () => {
  const b = bericht('Z2');
  assert.deepEqual(b.abschnitt(3), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', SATZ(1), ANW]);
  assert.ok(!b.gelb.some(h => WEICHT.test(h)));
});
fall('S1 Asbestbericht, nur Probe aus dem Lager: kein „Am … wurde durch … entnommen“, Satz, dann Tabellen-Satz; keine Datumszeile', () => {
  const b = bericht('S1');
  assert.deepEqual(b.abschnitt(2)[0], `${SATZ(1)} Die Entnahmestelle ist in Tabelle 1 aufgeführt.`);
  assert.ok(!b.gelb.some(h => WEICHT.test(h)));
  assert.equal(b.m.abschnitte.find(a => a.titel.startsWith('3.')).inhalt.find(x => x.t === 'tab').zeilen.length, 1, 'Tabelle 1 wie bisher');
});
fall('S2 Asbestbericht, Lager + neue Probe: erster Satz nur die neue Probe, dann der Satz, Tabellen-Satz mit beiden', () => {
  const b = bericht('S2');
  assert.equal(b.abschnitt(2)[0], `Am 25.11.2026 wurde durch Herrn Dr. Test (Sachverständigenbüro Dr. Heinz Schiffers & Partner) im Objekt eine Materialprobe entnommen. ${SATZ(1)} Die Entnahmestellen sind in Tabelle 1 aufgeführt.`);
  assert.ok(!b.gelb.some(h => WEICHT.test(h)));
});

// ---------- weitere Fälle (Plan 3.6) ----------
fall('Zwei Proben aus dem Lager, gleiches Datum → ein Satz („Proben 1 und 2 … Rückstellproben“); anderes Datum → zwei Sätze, nach Datum', () => {
  const zwei = o => lk => plus(lk, { ausLager: { id: 'U-R9', probe: 'R9', projekt: '26.0999' }, ...o });
  assert.deepEqual(bericht('Z1', { lk: zwei({}) }).abschnitt(3)[1], 'Proben 1 und 2 wurden am 12.08.2026 entnommen und als Rückstellproben aufbewahrt und am 29.11.2026 zur Untersuchung an das Labor gegeben.');
  assert.deepEqual(bericht('Z1', { lk: zwei({ datum: '2026-07-01' }) }).abschnitt(3)[1], `${SATZ(2, '01.07.2026')} ${SATZ(1)}`);
  const drei = lk => zwei({})(plus(lk, { ausLager: { id: 'U-R10', probe: 'R10', projekt: '26.0999' } }));
  assert.match(bericht('Z1', { lk: drei }).abschnitt(3)[1], /^Proben 1 bis 3 wurden am 12\.08\.2026/);
});
fall('Probenahmedatum leer → Lücke „[Probenahmedatum]“ + gelbe Zeile (S8)', () => {
  const b = bericht('Z1', { lk: lk => { lk.proben[0].datum = ''; return lk; } });
  assert.equal(b.abschnitt(3)[1], 'Probe 1 wurde am [Probenahmedatum] entnommen und als Rückstellprobe aufbewahrt und am 29.11.2026 zur Untersuchung an das Labor gegeben.');
  assert.ok(b.gelb.includes('Probe 1 kommt aus dem Lager, hat in LabelKit aber kein Probenahmedatum – in LabelKit eintragen.'));
  assert.ok(b.m.luecken.includes('[Probenahmedatum]'));
});
fall('Auftrag 1: eine / zwei / keine Laborübergabe der Art; NFD und „Laboruebergabe“; „_Auftrag-n_“, andere Art und ältere Datei zählen nicht', () => {
  const satz = namen => bericht('Z1', { namen }).abschnitt(3)[1], gelb = namen => lagerGelb(bericht('Z1', { namen }));
  assert.equal(satz(['26.1001_PAK_29.11.2026_Laborübergabe.xls']), SATZ(1));
  assert.equal(satz(['26.1001_PAK_29.11.2026_Laborübergabe.xls'.normalize('NFD')]), SATZ(1), 'NFD');
  assert.equal(satz(['26.1001_PAK_29.11.2026_Laboruebergabe.xls', '26.1001_Asbest_30.11.2026_Laborübergabe.xls', '26.1001_PAK_30.11.2026_Auftrag-2_Laborübergabe.xls',
    '26.1001_PAK_14.8.2026_Laborübergabe.xls', '26.1002_PAK_30.11.2026_Laborübergabe.xls', '26.1001_PAK_31.11.2026_Laborübergabe.xls', 'Notiz.txt']), SATZ(1), 'nur die eine passende Datei');
  assert.equal(satz(['26.1001_PAK_29.11.2026_Laborübergabe.xls', '26.1001_PAK_1.12.2026_Laborübergabe.xls']), SATZ(1, '12.08.2026', '[Datum Laborauftrag]'));
  assert.deepEqual(gelb(['26.1001_PAK_29.11.2026_Laborübergabe.xls', '26.1001_PAK_1.12.2026_Laborübergabe.xls']),
    ['Probe 1 kommt aus dem Lager – der Tag, an dem sie ans Labor ging, ist nicht sicher (mehrere Laborübergaben PAK in „Laboraufträge“ (29.11.2026 und 01.12.2026)); im Satz steht „[Datum Laborauftrag]“.']);
  assert.equal(satz([]), SATZ(1, '12.08.2026', '[Datum Laborauftrag]'));
  assert.deepEqual(gelb([]), ['Probe 1 kommt aus dem Lager – der Tag, an dem sie ans Labor ging, ist nicht sicher (keine Laborübergabe PAK in „Laboraufträge“); im Satz steht „[Datum Laborauftrag]“.']);
  assert.match(gelb(null)[0], /Ordner „Laboraufträge“ nicht lesbar/);
  assert.ok(bericht('Z1', { namen: [] }).m.luecken.includes('[Datum Laborauftrag]'));
  // Sonstige: „Sonstige“ und „Chlorid_Bohrmehl“ sind eine Liste in LabelKit
  const so = lk => { const p = lk.proben.shift(); lk.sonstigeProben = [{ ...p, matrix: 'Bauschutt', notiz: 'PAK' }]; return lk; };
  assert.equal(bericht('Z1', { lk: so, namen: ['26.1001_Chlorid_Bohrmehl_29.11.2026_Laborübergabe.xls'] }).abschnitt(3)[1], SATZ(1));
  assert.equal(bericht('Z1', { lk: so, namen: ['26.1001_Sonstige_29.11.2026_Laborübergabe.xls', '26.1001_PAK_30.11.2026_Laborübergabe.xls'] }).abschnitt(3)[1], SATZ(1));
});
fall('Labordatum nie geraten: neue Probe ohne Auftrag (es gibt Kennungen), Nummer nicht fest, Nachauftrag ohne Tag → Lücke + Grund', () => {
  // A: P15 aus dem Lager, nach dem Nachauftrag angelegt (keine Kennung) – die Datei „…_PAK_14.8.2026…“ von Auftrag 1 darf nicht zählen
  const p15 = lk => { lk.proben.push({ ...kopie(lk.proben[0]), id: 15, _nr: 15, auftrag: undefined, nrFest: { am: '2026-11-30T09:00:00.000Z', anlass: 'Etikett' }, ausLager: { id: 'U-R9', probe: 'R9', projekt: '26.0999' } }); delete lk.proben.at(-1).auftrag; return lk; };
  let b = bericht('A', { lk: p15 });
  assert.deepEqual(b.abschnitt(3).slice(1, 2), [`${SATZ(14)} ${SATZ(15, '12.08.2026', '[Datum Laborauftrag]')}`]);
  assert.ok(lagerGelb(b).some(h => h === 'Probe 15 kommt aus dem Lager – der Tag, an dem sie ans Labor ging, ist nicht sicher (in LabelKit noch keinem Laborauftrag zugeordnet); im Satz steht „[Datum Laborauftrag]“.'));
  b = bericht('Z1', { lk: lk => { delete lk.proben[0].nrFest; return lk; } });
  assert.equal(b.abschnitt(3)[1], SATZ(1, '12.08.2026', '[Datum Laborauftrag]'));
  assert.match(lagerGelb(b)[0], /Probennummer in LabelKit noch nicht fest – noch nicht beim Labor\?/);
  b = bericht('A', { lk: lk => { lk.weitereAuftraege[0].am = ''; return lk; } });
  assert.equal(b.abschnitt(3)[1], SATZ(14, '12.08.2026', '[Datum Laborauftrag]'));
  assert.match(lagerGelb(b)[0], /Laborauftrag 2 hat in LabelKit kein gültiges Datum/);
  b = bericht('A', { lk: lk => { lk.weitereAuftraege[0].am = '2026-02-31'; return lk; } });
  assert.equal(b.abschnitt(3)[1], SATZ(14, '12.08.2026', '[Datum Laborauftrag]'), 'Codex #42: Form stimmt, Tag nicht');
  // Datei der Art von einem früheren Tag als die feste Nummer: zählt nicht (kann die Probe nicht enthalten)
  b = bericht('Z1', { namen: ['26.1001_PAK_28.11.2026_Laborübergabe.xls'] });
  assert.match(lagerGelb(b)[0], /keine Laborübergabe PAK/);
});
fall('Stornierte Probe aus dem Lager: kein Satz, zählt nirgends (wie ohne Proben)', () => {
  const b = bericht('Z1', { lk: lk => { lk.proben[0].storniert = { am: '2026-11-30T09:00:00.000Z', kuerzel: 'Ka', grund: 'Test' }; return lk; } });
  assert.deepEqual(b.abschnitt(3), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', ANW], 'wie ohne Proben (1.28.0)');
  assert.deepEqual(lagerGelb(b), []);
  // neben einer zweiten Probe aus dem Lager: nur diese im Satz („Probe 2“, nicht „Proben 1 und 2“)
  const c = bericht('Z1', { lk: lk => { plus(lk, { ausLager: { id: 'U-R9', probe: 'R9', projekt: '26.0999' } }); lk.proben[0].storniert = true; return lk; } });
  assert.deepEqual(c.abschnitt(3), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle statt.', SATZ(2), ANW]);
});
fall('Doppelte ausLager.id: beide normale Proben, gelbe Zeile, kein Satz; ausLager ohne id: normale Probe', () => {
  const b = bericht('Z1', { lk: lk => plus(lk, {}) });
  assert.deepEqual(b.abschnitt(3), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', ANW]);
  assert.ok(b.gelb.includes('P1 und P2 tragen dieselbe Herkunft aus dem Lager (R5) – in LabelKit prüfen.'));
  assert.ok(b.gelb.some(h => /Probenahmedatum in LabelKit \(12\.08\.2026\) weicht vom Ortstermin/.test(h)), 'als normale Proben');
  for (const a of [{ probe: 'R5' }, { id: '', probe: 'R5' }, { id: 7 }, 'U-R5', ['U-R5'], null]) {
    const c = bericht('Z1', { lk: lk => { lk.proben[0].ausLager = a; return lk; } });
    assert.deepEqual(c.abschnitt(3), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', ANW], JSON.stringify(a));
    assert.ok(c.gelb.some(h => /weicht vom Ortstermin/.test(h)));
  }
  // nie am Text: Bohrkern-„R“ / „Rückstellprobe – nicht analysieren“ ohne ausLager bleibt eine normale Probe
  const r = bericht('Z1', { lk: lk => { delete lk.proben[0].ausLager; lk.proben[0].notiz = 'Rückstellprobe – nicht analysieren'; return lk; } });
  assert.doesNotMatch(r.abschnitt(3).join(' '), /Rückstellprobe/);
});
fall('Asbestbericht „zugestellt“: kein Satz; eigenes Formular-Datum gilt nur für die neuen Proben', () => {
  const z = bericht('S1', { form: { variante: 'zugestellt', eingangsdatum: '2026-11-28' } });
  assert.doesNotMatch(z.m.abschnitte.map(a => a.inhalt.filter(x => x.runs).map(x => tx(x.runs)).join(' ')).join(' '), /Rückstellprobe|aus dem Lager/);
  const f = bericht('S2', { form: { probenahmedatum: '2026-11-26' } });
  assert.equal(f.abschnitt(2)[0], `Am 26.11.2026 wurde durch Herrn Dr. Test (Sachverständigenbüro Dr. Heinz Schiffers & Partner) im Objekt eine Materialprobe entnommen. ${SATZ(1)} Die Entnahmestellen sind in Tabelle 1 aufgeführt.`);
  const f1 = bericht('S1', { form: { probenahmedatum: '2026-11-26' } });
  assert.equal(f1.abschnitt(2)[0], `${SATZ(1)} Die Entnahmestelle ist in Tabelle 1 aufgeführt.`, 'nur Lager: kein erster Satz, auch mit Formular-Datum');
});
fall('Bausteine: ausLager nur gültig mit id-Text; Nummern wie nrText im Brandbericht; Satz an einer Stelle', () => {
  assert.deepEqual(G.ausLager({ ausLager: { id: ' U-R2 ', probe: 'R2', projekt: '26.0999' } }), { id: 'U-R2', probe: 'R2', projekt: '26.0999' });
  for (const a of [undefined, null, {}, { id: '' }, { id: '  ' }, { id: 3 }, 'U', ['U']]) assert.equal(G.ausLager({ ausLager: a }), null, JSON.stringify(a));
  for (const nrs of [[1], [14, 15], [1, 2, 3], [1, 2, 3, 5], [5, 3, 1, 2], [1, 3, 4, 5, 7, 8]]) assert.equal(G.nummernText(nrs), BR.nrText(nrs.map(nr => ({ nr }))), nrs.join(','));
  assert.equal(tx(G.LAGER_SATZ(2, '14 und 15', '12.08.2026', { gap: '[Datum Laborauftrag]' })), 'Proben 14 und 15 wurden am 12.08.2026 entnommen und als Rückstellproben aufbewahrt und am [Datum Laborauftrag] zur Untersuchung an das Labor gegeben.');
  const q = ['bericht-brand.js', 'bericht-asbest.js'].map(d => fs.readFileSync(path.join(__dirname, '..', d), 'utf8')).join('\n');
  assert.doesNotMatch(q, /als Rückstellprobe|aufbewahrt und am|zur Untersuchung an das Labor gegeben/, 'Wortlaut nur in bericht-gemeinsam.js');
});

// ---------- Befunde aus dem unabhängigen Review ----------
fall('Review: Brandgeruch-Probe oder andere Probe mit abweichendem Datum hält „mit Probenahme“ (ein Termin) – wie bis 1.28.0', () => {
  const bg = bericht('Z1', { lk: lk => { lk.brandgeruchProben = [{ id: 1, z1: 'Sofa', z2: 'Halle', p1: '+', p2: '+', p3: '+', p4: '+', p5: '+' }]; lk.brandgeruchDatum = '2026-11-25'; return lk; } });
  assert.equal(bg.abschnitt(3)[0], 'Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.');
  const anders = bericht('Z1', { lk: lk => plus(lk, { datum: '2026-11-24', ausLager: undefined }) });
  assert.deepEqual(anders.abschnitt(3).slice(0, 2), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.', SATZ(1)]);
  assert.ok(anders.gelb.some(h => /Probenahmedatum in LabelKit \(24\.11\.2026\) weicht vom Ortstermin/.test(h)), 'die Datumszeile meldet die andere Probe');
});
fall('Review: Kopie neben stornierter Probe aus dem Lager (gleiche Herkunft) → normale Probe + gelbe Zeile, kein Satz', () => {
  const b = bericht('Z1', { lk: lk => { plus(lk, { datum: '2026-11-25' }); lk.proben[0].storniert = true; return lk; } });
  assert.doesNotMatch(b.abschnitt(3).join(' '), /Rückstellprobe/);
  assert.equal(b.abschnitt(3)[0], 'Am 25.11.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.');
  assert.ok(b.gelb.includes('P1 (storniert) und P2 tragen dieselbe Herkunft aus dem Lager (R5) – in LabelKit prüfen.'));
});
fall('Review: Labordatum – „ (1)“/„.xlsx“ zählen mit, ohne Zeitpunkt der festen Nummer oder ohne Projektnummer Lücke; unlesbares Datum = Lücke', () => {
  const satz = (namen, o = {}) => bericht('Z1', { namen, ...o }).abschnitt(3)[1];
  assert.equal(satz(['26.1001_PAK_29.11.2026_Laborübergabe.xls', '26.1001_PAK_30.11.2026_Laborübergabe (1).xls']), SATZ(1, '12.08.2026', '[Datum Laborauftrag]'));
  assert.equal(satz(['26.1001_PAK_29.11.2026_Laborübergabe.xls', '26.1001_PAK_30.11.2026_Laborübergabe.xlsx']), SATZ(1, '12.08.2026', '[Datum Laborauftrag]'));
  for (const nf of [true, {}, { am: null }, { am: 'x' }]) {
    const b = bericht('Z1', { lk: lk => { lk.proben[0].nrFest = nf; return lk; } });
    assert.equal(b.abschnitt(3)[1], SATZ(1, '12.08.2026', '[Datum Laborauftrag]'), JSON.stringify(nf));
    assert.match(lagerGelb(b)[0], /wann die Probennummer fest wurde/);
  }
  const v = vorlage('Z1'), ohneNr = T.bericht({ pj: pjBasis('', { ortstermin: '2026-11-25' }), ordner: { name: 'Ohne Nummer', nr: '' }, lk: v.lk, laboruebergaben: v.namen, cfg: CFG, mitarbeiter: MA, fotos: {}, anlagen: {},
    form: { art: 'brand', mitteilung: 1, datum: '2026-12-03', probenehmer: 'Ka', brand: T.brandVorgabe({}) } });
  assert.ok(ohneNr.hinweise.some(h => /Projektnummer unbekannt/.test(h)));
  for (const d of ['12.8.26', 'irgendwann', '2026-02-31']) {
    const b = bericht('Z1', { lk: lk => { lk.proben[0].datum = d; return lk; } });
    assert.equal(b.abschnitt(3)[1], SATZ(1, '[Probenahmedatum]'), d);
  }
});
fall('Review: Mitteilung ohne Termin, nur Lager, aber Anwesende eingetragen → gelbe Zeile', () => {
  const b = bericht('A', { pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT([]) }), link: 'm2', form: { brand: { anwesende: 'Herr Muster' } } });
  assert.deepEqual(b.abschnitt(3), [SATZ(14)]);
  assert.ok(b.gelb.some(h => /2\. Mitteilung hat keinen Ortstermin und nur Proben aus dem Lager – in 3\. steht nur der Satz/.test(h)));
});

// ---------- ohne Probe aus dem Lager: Modell wie BerichtKit 1.28.0 (aus der Git-Historie, falls da) ----------
{
  const ALT_COMMIT = '790bc2c', ROOT = path.join(__dirname, '..');
  let alt = null;
  try { alt = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-1.28.0-')); execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${ALT_COMMIT} | tar -x -C "${alt}"`], { stdio: 'ignore' }); } catch (e) { alt = null; }
  if (!alt || !fs.existsSync(path.join(alt, 'bericht-text.js'))) {
    assert.ok(!process.env.LAGERPROBE_PFLICHT, `BerichtKit 1.28.0 (${ALT_COMMIT}) nicht aus der Git-Historie lesbar`);
    console.log(`  (ohne Git-Historie bis ${ALT_COMMIT}: Vergleich mit 1.28.0 übersprungen – im Browser-Test Pflicht)`);
  } else fall('Ohne Probe aus dem Lager: Berichtsmodell (Brand und Asbest, mit und ohne Mitteilungs-Ebene) gleich wie BerichtKit 1.28.0', () => {
    // 1.28.0 eigenständig laden: die Module lesen ihre Nachbarn zuerst aus globalThis – dort stehen die neuen, also kurz wegnehmen
    const NAMEN = ['BerichtAnlagen', 'BerichtAsbest', 'BerichtBewertung', 'BerichtBrand', 'BerichtDocx', 'BerichtGemeinsam', 'BerichtLuecken', 'BerichtMitteilung', 'BerichtText', 'BerichtVorgaben', 'Laborauftraege', 'Mitteilungen', 'Ortstermine', 'SpektronOrdner'];
    const neu = Object.fromEntries(NAMEN.map(k => [k, globalThis[k]])); NAMEN.forEach(k => delete globalThis[k]);
    const TA = require(path.join(alt, 'bericht-text.js'));
    assert.notEqual(TA, T); assert.equal(typeof require(path.join(alt, 'bericht-gemeinsam.js')).lagerProben, 'undefined', 'wirklich 1.28.0');
    NAMEN.forEach(k => { globalThis[k] = neu[k]; });
    // ab 1.31.0 gewollt anders: Anlagenverzeichnis ohne Nummern (anlagenVerzeichnis), kein „(Anlage n)“ im Text, keine Hinweise zur Anlagen-Nr.
    const ohne131 = m => { const x = { ...m, hinweise: (m.hinweise || []).filter(h => !/Anlagen-Nr\.|im Bericht ist sie Anlage/.test(h)) }; delete x.anlagenVerzeichnis;
      return JSON.stringify(ohne132(x)).replace(/ \(Anlagen? \d[^)]*\)/g, ''); };
    // ab 1.32.0 gewollt anders: Chlorid-/PAK-Proben ohne Ergebnis → 5.2/5.3 mit Platzhaltern (1.28.0: Abschnitt fehlt) – herausnehmen, 5.x neu zählen
    const FOLGT = /^\[(?:Chlorid|PAK)-Ergebnisse folgen\]$|^\[Abschluss Chlorid folgt mit den Ergebnissen\]$/;
    const ohne132 = m => {
      const x = JSON.parse(JSON.stringify(m)), b = (x.abschnitte || []).find(a => a.titel === '5. Befund');
      if (!b) return x;
      const teile = []; for (const blk of b.inhalt) { if (blk.t === 'h2' && !blk.stufe) teile.push([]); (teile[teile.length - 1] || (teile[0] = [])).push(blk); }
      const vorab = tl => tl.some(blk => (blk.runs || []).some(r => r && r.gap && FOLGT.test(r.gap)));
      let n = 0;
      b.inhalt = teile.filter(tl => !vorab(tl)).flatMap(tl => { if (tl[0].t === 'h2' && !tl[0].stufe) tl[0] = { ...tl[0], runs: [tl[0].runs[0].replace(/^5\.\d+/, `5.${++n}`), ...tl[0].runs.slice(1)] }; return tl; });
      x.luecken = (x.luecken || []).filter(g => !FOLGT.test(g));
      return x;
    };
    const D = require('./daten/mitteilungen.cjs');
    const ohneTab = pj => ({ ...T.brandVorgabe(pj), tabellen: false });   // ab 1.37.0 vorbelegt an; 1.28.0 hatte sie nur auf Wunsch und mit „Einordnung“
    const ohne = lk => { for (const k of ['proben', 'chloridProben', 'asbestProben', 'sonstigeProben']) for (const p of lk[k] || []) delete p.ausLager; return lk; };
    const vergleiche = (k, o) => {
      const v = vorlage(k), lk = ohne(kopie(v.lk)), art = o.art || 'brand', pj = o.pj, mt = BM.bestimmen({ pj, link: o.link || '', word: [], aufgaben: [], berichte: [] });
      const f = mt ? BM.filter({ pj, lk, erg: o.erg || null, ergStand: ST, mt }) : null;
      const e = () => ({ pj, ordner: { name: v.ordner, nr: v.nr }, lk: f ? kopie(f.lk) : kopie(lk), erg: o.erg || null, ...(f ? { lkAlle: kopie(lk) } : {}),
        ...(mt ? { mitteilung: { id: mt.id, nr: mt.nr, termine: BM.termineDaten(mt, pj), sperren: [], hinweise: [] } } : {}),
        laboruebergaben: v.namen, ergStand: ST, cfg: CFG, mitarbeiter: MA, fotos: {}, anlagen: {}, form: { art, mitteilung: mt ? mt.nr : 1, datum: '2026-12-03', ...(art === 'brand' ? { brand: ohneTab(pj) } : {}) } });
      assert.equal(ohne131(T.bericht(e())), ohne131(TA.bericht(e())), `${k} ${o.link || ''} ${art}`);
    };
    vergleiche('A', { pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2 }) });
    for (const t of [[], ['t1'], ['t2']]) for (const link of ['m1', 'm2']) vergleiche('A', { pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT(t) }), link });
    for (const k of ['Z1', 'Z2']) { vergleiche(k, { pj: pjBasis(k === 'Z1' ? '26.1001' : '26.1002', { ortstermin: '2026-11-25' }) }); vergleiche(k, { pj: pjBasis('26.1001', {}) }); }
    for (const k of ['S1', 'S2']) vergleiche(k, { art: 'asbest', pj: pjBasis(k === 'S1' ? '26.1003' : '26.1004', { ortstermin: '2026-11-25' }), erg: ergAsbest(k === 'S1' ? '26.1003' : '26.1004', [['P1', 'KG Flur, Putz, Wand'], ['P2', 'KG Heizraum, Fliesenkleber']]) });
    // Daten der Mitteilungs-Tests (LabelKit 5.5.0, ohne ausLager)
    for (const link of ['m1', 'm2']) {
      const pj = D.pj('A'), lk = D.lk('A'), erg = D.fix('ergebnisse-2.7.0-A.json'), mt = BM.bestimmen({ pj, link, word: [], aufgaben: [], berichte: [] }), f = BM.filter({ pj, lk, erg, ergStand: ST, mt });
      const e = () => ({ pj, ordner: { name: D.ORDNER.A, nr: D.NR.A }, lk: kopie(f.lk), erg: kopie(f.erg), lkAlle: kopie(lk), ergAlle: erg, mitteilung: { id: mt.id, nr: mt.nr, termine: BM.termineDaten(mt, pj), sperren: [], hinweise: [] },
        ergStand: ST, cfg: CFG, mitarbeiter: MA, fotos: {}, anlagen: {}, form: { art: 'brand', mitteilung: mt.nr, datum: '2026-12-03', brand: ohneTab(pj) } });
      assert.equal(ohne131(T.bericht(e())), ohne131(TA.bericht(e())), 'Mitteilungsdaten ' + link);
    }
  });
  if (alt) fs.rmSync(alt, { recursive: true, force: true });
}

console.log(`${n} Fälle bestanden.`);
