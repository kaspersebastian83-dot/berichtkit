// Erfundene Testdaten für mehrere Mitteilungen (BerichtKit Stufe 4, claude/berichtkit-ortstermine-plan.md Abschnitt 3 „Wie nachgestellt“).
// Projekt A „26.0999 Teststadt Ka“: Termin 1 12.08.2026 (Erstbegehung), Termin 2 20.08.2026 (Nachbeprobung); m1 = t1/a1, m2 = t2/a2.
// LabelKit-Datei: die Vorlage, die LabelKit 5.5.0 im Browser geschrieben hat (Projektzentrale tests/fixtures) – P1–P13 → a1, P14–P21 → a2 –,
// dazu P22 (PAK, 21.08., ohne Auftrag = neu) und zwei Brandgeruch-Proben. Die Ergebnisdateien hat ResultKit 2.7.0 im Browser
// wirklich übernommen (ergebnisse-2.7.0-*.json, Nachstellung 28.11.2026); dateien/stand passen die Tests an die Dateizeiten an.
// Pläne und Anlage Probenahme: Namen genau so, wie PlanKit 2.7.0 sie geschrieben hat (Inhalt hier nur ein Platzhalter).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const fix = n => JSON.parse(fs.readFileSync(path.join(__dirname, n), 'utf8'));
const NR = { A: '26.0999', N: '26.0996', B: '26.0997', E: '26.0998' };
const ORDNER = { A: '26.0999 Teststadt Ka', N: '26.0996 Teststadt Ka', B: '26.0997 Teststadt Ka', E: '26.0998 Teststadt Ka' };
const T1 = '2026-08-12', T2 = '2026-08-20';

/** _Projekt.json; mit: weitereMitteilungen (m1 = t1/a1, m2 = t2/a2) oder false (keine Mitteilungs-Ebene) */
function pj(k = 'A', o = {}) {
  const termine = k !== 'E';
  return { format: 'mosaik-projekt', version: 1, projektnummer: NR[k], schadenort: 'Teststadt', objekt: 'Musterweg 9, 52000 Teststadt', nutzung: 'Wohnen',
    auftraggeber: 'Beispiel Versicherung AG, Versicherungsallee 1, 54321 Beispielstadt', versicherungsnehmer: 'Erika Muster, Musterweg 9, 52000 Teststadt',
    schadennummer: 'BV-2026-0815', schadendatum: '2026-08-08', schadenereignis: 'Küchenbrand', auftragsdatum: '2026-08-10', zustaendig: { kuerzel: 'Ka' },
    ortstermin: T1, ...(termine ? { ortsterminBezeichnung: 'Erstbegehung', weitereOrtstermine: [{ id: 't2', datum: T2, bezeichnung: 'Nachbeprobung', wer: 'Ka' }], ortsterminZaehler: 2 } : {}),
    ...(o.mitteilungen === false || !termine ? {} : { weitereMitteilungen: [
      { id: 'm1', nr: 1, termine: ['t1'], auftraege: ['a1'], angelegt: '2026-08-20T09:00:00.000Z', von: 'Ka' },
      { id: 'm2', nr: 2, termine: ['t2'], auftraege: ['a2'], angelegt: '2026-08-20T09:00:00.000Z', von: 'Ka' }], mitteilungZaehler: 2 }),
    ...(o.extra || {}) };
}
/** LabelKit-Datei (LabelKit 5.5.0); A/N/B: zwei Aufträge + P22 neu + Brandgeruch; E: ein Auftrag (Vorlage der Projektzentrale) */
function lk(k = 'A', o = {}) {
  const d = k === 'E' ? fix('labelkit-5.5.0-ein-auftrag.json') : fix('labelkit-5.5.0-zwei-auftraege.json');
  d.projekt = { ...(d.projekt || {}), nr: NR[k] };
  for (const l of ['proben', 'chloridProben', 'asbestProben', 'sonstigeProben']) for (const p of d[l] || []) p.z1 = NR[k];
  if (k !== 'E' && o.p22 !== false) d.proben.push({ id: 22, datum: '2026-08-21', z1: NR[k], z2: 'EG Flur Decke', z3: 'verrußt', z4: 'Untersicht', matrix: 'Wischprobe', cm2: '600', notiz: '', _nr: 22 });
  if (o.brandgeruch !== false) {
    d.brandgeruchProben = [{ id: 1, z1: 'Sofa', z2: 'EG Wohnzimmer', p1: '+', p2: '+', p3: '(+)', p4: '+', p5: '++' }, { id: 2, z1: 'Gardine', z2: 'EG Küche', p1: '-', p2: '-', p3: '(+)', p4: '-', p5: '-' }];
    d.brandgeruchDatum = '2026-08-14'; d.bgBlind = false;
  }
  return d;
}
const SUM = 'Summe 16 EPA-PAK exkl. BG';
/** Zeilen der erfundenen Prüfberichte (für ResultKits labXML): P1–P8 PAK, P9–P13 Chlorid, P14–P17 PAK, P18–P21 Asbest (P21 Chrysotil) */
function laborZeilen(von, bis) {
  const desc = fix('labelkit-5.5.0-zwei-auftraege-desc.json');
  const zeile = n => ({ label: `P${n}`, ref: `Probe ${n}`, desc: desc[`P${n}`], art: n >= 18 && n <= 21 ? 'Material' : 'Wischprobe', labNr: `999-26-${String(1000 + n)}`,
    lines: n <= 8 || (n >= 14 && n <= 17) ? [{ p: SUM, r: String(n * 7 + 3), u: 'µg/m²' }]
      : n <= 13 ? [{ p: 'Chlorid', r: n === 11 ? '12' : String(n - 6), u: 'µg/cm²' }]
        : n === 21 ? [{ p: 'Asbestart', r: 'Chrysotil', u: '' }, { p: 'Asbestgehalt', r: '1 - 5', u: '%' }]
          : [{ p: 'Asbestart', r: 'Kein Asbest nachgewiesen', u: '' }] });
  const out = []; for (let n = von; n <= bis; n++) out.push(zeile(n)); return out;
}
/** FotoKit-Datei (2.7.0) mit Bilddoku je Termin; mit alle: zusätzlich „alle Termine“ */
function fk(k = 'A', o = {}) {
  const nr = NR[k], t1 = `Bilddokumentation_${nr}_Teststadt_${T1}.pdf`, t2 = `Bilddokumentation_${nr}_Teststadt_${T2}.pdf`, P = pj(k);
  // Deckblatt wie FotoKit applyPJ (objekt, ereignis, sdatum, ort) – sonst meldet BerichtKit die Doku „seit der PDF geändert“ (o15)
  const projekt = { anlage: 'Anlage 2', objekt: P.objekt, ereignis: P.schadenereignis, sdatum: P.schadendatum, ort: P.ortstermin };
  const doku = (datei, erstellt, termin) => ({ dateien: [datei], erstellt, anlage: 'Anlage 2', version: '2.7.0', bestand: [], ...(termin ? { termin } : {}) });
  if (k === 'E') return { app: 'Bildumbenenner', format: 1, bilder: {}, projekt, bilddoku: { ...doku(t1, '2026-08-13T10:00:00.000Z'), bestand: undefined }, dokuGeaendert: '2026-08-13T09:00:00.000Z' };
  const bilddokus = { t1: doku(t1, '2026-08-13T10:00:00.000Z', { datum: T1, bezeichnung: 'Erstbegehung' }), t2: doku(t2, '2026-08-21T10:00:00.000Z', { datum: T2, bezeichnung: 'Nachbeprobung' }) };
  const je = { t1: '2026-08-13T09:00:00.000Z', t2: '2026-08-21T09:00:00.000Z', alle: '2026-08-21T09:00:00.000Z' };
  if (o.alle) bilddokus.alle = { ...doku(o.alle, '2026-08-22T10:00:00.000Z'), termine: [{ id: 't1', datum: T1, bezeichnung: 'Erstbegehung' }, { id: 't2', datum: T2, bezeichnung: 'Nachbeprobung' }] };
  return { app: 'Bildumbenenner', format: 1, bilder: {}, projekt, bilddoku: { ...doku(o.alle || t2, '2026-08-21T10:00:00.000Z'), termin: o.alle ? 'alle' : 't2' },
    bilddokus, dokuGeaendert: '2026-08-21T09:00:00.000Z', dokuGeaendertJe: je };
}
/** Dateinamen, wie PlanKit 2.7.0 sie geschrieben hat (Nachstellung 28.11.2026) */
const PLAENE = o => o === 'E' ? [`Probenplan ${ORDNER.E}.pdf`]
  : [`Probenplan ${ORDNER[o]} - EG.pdf`, `Probenplan ${ORDNER[o]} - EG - Termin 12.08.2026.pdf`, `Probenplan ${ORDNER[o]} - EG - Termin 20.08.2026.pdf`,
    `Probenplan ${ORDNER[o]} - EG - Termin 20.08.2026 - Ergebniskarte.pdf`, `Probenplan ${ORDNER[o]} - EG - alle Termine.pdf`];
const ANLAGE = { t1: k => `${NR[k].replace('.', '-')}_Anlage-3_Probenahme_2026-08-13.docx`, t2: k => `${NR[k].replace('.', '-')}_Anlage-3_Termin-20-08-2026_Probenahme_2026-08-21.docx`,
  alle: k => `${NR[k].replace('.', '-')}_Anlage-3_alle-Termine_Probenahme_2026-08-22.docx` };
module.exports = { NR, ORDNER, T1, T2, pj, lk, laborZeilen, fk, PLAENE, ANLAGE, SUM, fix };
