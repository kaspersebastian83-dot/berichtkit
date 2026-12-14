// Bericht je Mitteilung (bericht-mitteilung.js + Berichtsmodell) – reine Rechnung, erfundene Daten (claude/berichtkit-ortstermine-plan.md 4.2–4.7).
// node tests/mitteilung.cjs
'use strict';
process.env.TZ = process.env.TZ || 'Europe/Berlin';
const assert = require('node:assert/strict');
const T = require('../bericht-text.js'), V = require('../bericht-vorgaben.js'), BM = require('../bericht-mitteilung.js'), A = require('../anlagen.js'), LA = require('../laborauftraege.js');
const D = require('./daten/mitteilungen.cjs');
let n = 0; const fall = (name, fn) => { fn(); n++; console.log('ok –', name); };
const tx = x => (Array.isArray(x) ? x : [x]).map(r => r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b || '') : String(r)).join('');
const ST = { fremd: '', labor: { neu: [], fehlt: [], geaendert: [] }, laborAnders: false, labelkitAnders: false, uebernommen: '' };
const W1 = { name: `1._Mitteilung_${D.NR.A}.docx`, t: Date.parse('2026-08-19T08:00:00Z') };
const AUF1 = { id: 'aufg-1', art: 'gutachten', word: `Mitteilungen/${W1.name}`, erstellt: '2026-08-19T09:00:00.000Z', anlagen: ['Laborergebnisse/AR-26-0001-01.pdf'] };
/** Berichtsmodell wie app.js modell() es baut (Filter nur hier, lkAlle für Berichtsart und „Datum weicht ab“) */
function bericht(k, o = {}) {
  const pj = o.pj || D.pj(k), lk = o.lk || D.lk(k), erg = o.erg !== undefined ? o.erg : D.fix(`ergebnisse-2.7.0-${k}.json`), ergStand = o.ergStand || ST;
  const mt = BM.bestimmen({ pj, link: o.link || '', word: o.word || [W1], aufgaben: BM.aufgabenFuerListe(o.aufgaben || [AUF1], []), berichte: o.berichte || [] });
  const f = mt ? BM.filter({ pj, lk, erg, ergStand, mt }) : null;
  const b13 = !mt ? BM.einAuftragHinweis(pj, lk, o.word || [W1]) : '';
  const hinweise = [...(b13 ? [b13] : []), ...(f ? f.hinweise : [])];
  const mitteilung = mt ? { id: mt.id, nr: mt.nr, termine: BM.termineDaten(mt, pj), sperren: [...(mt.sperren || []), ...(f ? f.sperren : [])], hinweise } : hinweise.length ? { termine: [], sperren: [], hinweise } : undefined;
  const art = o.art || 'brand';
  const m = T.bericht({ pj, ordner: { name: D.ORDNER[k], nr: D.NR[k] }, lk: f ? f.lk : lk, erg: f ? f.erg : erg, ...(f ? { lkAlle: lk, ergAlle: erg } : {}), ...(mitteilung ? { mitteilung } : {}),
    ergStand, cfg: { labor: 'Eurofins Umwelt West GmbH' }, mitarbeiter: [], fotos: {}, anlagen: {}, form: { art, mitteilung: mt ? mt.nr : 1, datum: '2026-11-28', brand: T.brandVorgabe(pj), ...(o.form || {}) } });
  const abschnitt = nr => (m.abschnitte.find(a => a.titel.startsWith(nr + '.')) || { inhalt: [] }).inhalt.map(x => x.runs ? tx(x.runs) : x.t === 'tab' ? 'TAB:' + x.zeilen.map(z => z[0]).join(',') : '').join(' | ');
  return { m, mt, f, abschnitt, pj, lk };
}

fall('Projekt A: m1 → P1–P13 und AR-0001, m2 → P14–P21 und AR-0002 (B2)', () => {
  const a2 = bericht('A', { link: 'm2' }), a1 = bericht('A', { link: 'm1' });
  assert.equal(a2.mt.nr, 2); assert.equal(a1.mt.nr, 1);
  assert.match(a2.abschnitt(4), /PAK-Belastung wurden vier Wischproben/); assert.match(a2.abschnitt(4), /vier Materialproben \(Putz\)/); assert.doesNotMatch(a2.abschnitt(4), /Chlorid/);
  assert.deepEqual(a2.m.anlagenListe.filter(x => x.art === 'pruefbericht').map(x => x.dateien[0]), ['Laborergebnisse/AR-26-0002-01.pdf']);
  assert.match(a1.abschnitt(4), /Chloridbelastung wurden fünf Wischproben/); assert.match(a1.abschnitt(4), /PAK-Belastung wurden acht Wischproben/); assert.doesNotMatch(a1.abschnitt(4), /Asbest/);
  assert.deepEqual(a1.m.anlagenListe.filter(x => x.art === 'pruefbericht').map(x => x.dateien[0]), ['Laborergebnisse/AR-26-0001-01.pdf']);
  assert.deepEqual(a2.m.proben.map(p => p.label), ['P18', 'P19', 'P20', 'P21']); assert.deepEqual(a1.m.proben, []);
});

fall('Projekt B: ein Prüfbericht mit beiden Runden in beiden Mitteilungen, je nur mit den eigenen Werten, gelbe Zeile', () => {
  const b1 = bericht('B', { link: 'm1', word: [] }), b2 = bericht('B', { link: 'm2', word: [] });
  for (const b of [b1, b2]) assert.deepEqual(b.m.anlagenListe.filter(x => x.art === 'pruefbericht').map(x => x.dateien[0]), ['Laborergebnisse/AR-26-0003-01.pdf']);
  assert.ok(b1.m.hinweise.some(h => /AR-26-0003-01 enthält auch Proben aus Auftrag 2 \(P14–P21\) – nicht in diesem Bericht; der Prüfbericht liegt auch der 2\. Mitteilung bei\.$/.test(h)));
  assert.ok(b2.m.hinweise.some(h => /AR-26-0003-01 enthält auch Proben aus Auftrag 1 \(P1–P13\) – nicht in diesem Bericht; der Prüfbericht liegt auch der 1\. Mitteilung bei\.$/.test(h)));
  assert.ok(b1.f.erg.berichte[0].proben.every(p => +p.label.slice(1) <= 13)); assert.ok(b2.f.erg.berichte[0].proben.every(p => +p.label.slice(1) >= 14));
  assert.match(b1.abschnitt(4), /acht Wischproben/); assert.match(b2.abschnitt(4), /vier Wischproben/);
});

fall('P22 (neu, ohne Auftrag) in keiner Mitteilung, gelbe Zeile nennt sie (B3); „noch nicht alle Ergebnisse“ nur je Auftrag', () => {
  for (const id of ['m1', 'm2']) {
    const a = bericht('A', { link: id });
    assert.ok(!a.f.lk.proben.some(p => p._nr === 22)); assert.ok(a.m.hinweise.some(h => /Noch keinem Laborauftrag zugeordnet, darum in keiner Mitteilung: P22/.test(h)));
    assert.ok(!a.m.hinweise.some(h => /noch kein Ergebnis für P22/.test(h)), 'P22 zählt nicht als „ohne Ergebnis“');
    assert.ok(!a.m.hinweise.some(h => /Noch nicht alle Ergebnisse da/.test(h)), 'beide Aufträge vollständig');
  }
  const nn = bericht('N', { link: 'm2', word: [] });
  assert.ok(nn.m.hinweise.some(h => /Noch nicht alle Ergebnisse da: Auftrag 2: 8 von 8 offen/.test(h)));
});

fall('Ein Auftrag (keine Kennung in LabelKit): ohne Ebene kein Filter (K15); mit Ebene 1. Mitteilung alle Proben mit Zeile, weitere nur Entwurf (Review 1)', () => {
  const lk = D.lk('E'), erg = D.fix('ergebnisse-2.7.0-E.json'), pj = D.pj('A');
  const m2 = BM.filter({ pj, lk, erg, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm2', word: [], aufgaben: [] }) });
  assert.ok(m2.sperren.some(x => /^In LabelKit gibt es nur einen Laborauftrag – BerichtKit weiß nicht, welche Proben zur 2\. Mitteilung gehören; nur Entwurf/.test(x)));
  assert.equal(m2.lk.proben, lk.proben, 'Proben nicht gefiltert');
  const m1 = BM.filter({ pj, lk, erg, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm1', word: [], aufgaben: [] }) });
  assert.deepEqual(m1.sperren, []); assert.ok(m1.hinweise.some(h => /^In LabelKit gibt es nur einen Laborauftrag – alle Proben stehen in dieser 1\. Mitteilung/.test(h)));
  const nurEine = D.pj('A'); nurEine.weitereMitteilungen = nurEine.weitereMitteilungen.slice(0, 1);
  const e1 = BM.bestimmen({ pj: nurEine, link: 'm1', word: [], aufgaben: [] });
  if (e1) assert.equal(BM.filter({ pj: nurEine, lk, erg, ergStand: ST, mt: e1 }), null, 'eine Mitteilung mit Termin 1: dieselben Objekte');
  assert.equal(BM.filter({ pj: D.pj('E'), lk, erg, ergStand: ST, mt: null }), null, 'ohne Ebene');
  assert.equal(BM.bestimmen({ pj: D.pj('E'), word: [] }), null, 'Projekt E: keine Ebene');
  assert.equal(BM.bestimmen({ pj: D.pj('A', { mitteilungen: false }), word: [] }), null, 'ohne weitereMitteilungen keine Ebene');
});

fall('Lage unbekannt (Übernahme veraltet, Kennungen ≠, LabelKit nicht lesbar) → Sperre mit dem Grund (B4); ohne Übernahme nur LabelKit', () => {
  let a = bericht('A', { link: 'm2', ergStand: { ...ST, laborAnders: true, labor: { neu: ['AR-26-0009-01.pdf'], fehlt: [], geaendert: [] } } });
  assert.ok(a.m.sperren.some(x => /Laboraufträge gerade nicht sicher zuzuordnen: ResultKit-Übernahme veraltet/.test(x)));
  a = bericht('A', { link: 'm2', ergStand: { ...ST, labelkitAnders: true } });
  assert.ok(a.m.sperren.some(x => /ResultKit-Übernahme veraltet/.test(x)), 'LabelKit-Datei seit der Übernahme geändert');
  const erg = D.fix('ergebnisse-2.7.0-A.json'); erg.auftrag.proben.find(p => p.label === 'P14').auftrag = 'a1';
  a = bericht('A', { link: 'm2', erg });
  assert.ok(a.m.sperren.some(x => /passen nicht zu LabelKit/.test(x)), 'Kennungen ≠');
  const pj = D.pj('A'), mt = BM.bestimmen({ pj, link: 'm2', word: [], aufgaben: [] });
  const f = BM.filter({ pj, lk: null, erg: D.fix('ergebnisse-2.7.0-A.json'), ergStand: ST, mt });
  assert.ok(f.sperren.some(x => /LabelKit-Datei gerade nicht lesbar/.test(x)), 'LabelKit nicht lesbar');
  a = bericht('A', { link: 'm2', erg: null });
  assert.deepEqual(a.m.sperren.filter(x => /Laboraufträge/.test(x)), [], 'ohne Übernahme keine Werte – nur nach LabelKit gefiltert');
  assert.match(a.abschnitt(4), /vier Wischproben/);
});

fall('Runde 2 nur Asbest → Berichtsart bleibt Brand (K2); Asbestbericht-Rückfrage sieht alle Proben', () => {
  const lk = D.lk('A'); lk.proben = lk.proben.filter(p => p._nr <= 8);   // Runde 2 ohne PAK: nur P18–P21 (Asbest)
  lk.weitereAuftraege[0].proben = [18, 19, 20, 21];
  const a = bericht('A', { link: 'm2', lk });
  assert.equal(V.artAusProben(a.f.lk).art, 'asbest', 'die gefilterten Proben allein sähen nach Asbest aus');
  assert.equal(V.artWaehlen({ adresse: '', datei: null, lk }).art, 'brand', 'Berichtsart aus allen Proben');
  const asb = bericht('A', { link: 'm2', lk, art: 'asbest' });
  assert.match(asb.m.brandProben || '', /^5 Chlorid-Proben, 8 PAK-Proben und 2 Brandgeruch-Proben$/, 'Rückfrage „Asbestbericht für ein Brandprojekt?“ aus allen Proben');
  assert.deepEqual(asb.m.proben.map(p => p.label), ['P18', 'P19', 'P20', 'P21']);
});

fall('N (1. Mitteilung nach Runde 2): mit Mitteilungen keine Sperre; ohne Mitteilungen gesperrt, aber offene Asbestproben abwählbar (B13)', () => {
  const mit = bericht('N', { link: 'm1', word: [] });
  assert.deepEqual(mit.m.sperren, []); assert.deepEqual(mit.m.offen, []);
  const ohne = bericht('N', { pj: D.pj('N', { mitteilungen: false }), word: [] });
  assert.equal(ohne.mt, null);
  assert.deepEqual(ohne.m.offen.map(o => o.label), ['P18', 'P19', 'P20', 'P21']); assert.equal(ohne.m.sperren.length, 4);
  assert.ok(ohne.m.hinweise.some(h => /^2 Laboraufträge, 1 Mitteilung – gehört Auftrag 2 \(P14–P21\) hierher\?/.test(h)), 'B13 gelbe Zeile');
  const ab = bericht('N', { pj: D.pj('N', { mitteilungen: false }), word: [], form: { aus: { P18: false, P19: false, P20: false, P21: false } } });
  assert.deepEqual(ab.m.sperren, [], 'abgewählt → frei');
  assert.equal(BM.einAuftragHinweis(D.pj('E'), D.lk('E'), []), '', 'ein Auftrag: keine Zeile');
});

fall('3. Ortsbesichtigung: Termin der Mitteilung, beide Termine, „mit Probenahme“ je Termin (B6)', () => {
  assert.match(bericht('A', { link: 'm2' }).abschnitt(3), /^Am 20\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\. \|/);
  assert.match(bericht('A', { link: 'm1' }).abschnitt(3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\. \|/);
  const beide = D.pj('A'); beide.weitereMitteilungen[1].termine = ['t1', 't2']; beide.weitereMitteilungen[1].auftraege = ['a1', 'a2'];
  assert.match(bericht('A', { pj: beide, link: 'm2' }).abschnitt(3), /^Am 12\.08\.2026 und am 20\.08\.2026 fanden Besichtigungen der Schadenstelle mit Probenahme statt\. \|/);
  const t1ohne = D.pj('A'); t1ohne.weitereMitteilungen[1].termine = ['t1', 't2'];   // nur Auftrag 2: keine Probe vom 12.08.
  assert.match(bericht('A', { pj: t1ohne, link: 'm2' }).abschnitt(3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle statt\. Am 20\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\. \|/);
  // „Datum weicht ab“ bleibt gegen alle Termine und alle LabelKit-Proben (P22 vom 21.08. auch in m1)
  assert.ok(bericht('A', { link: 'm1' }).m.hinweise.some(h => /Probenahmedatum in LabelKit \(21\.08\.2026\) passt zu keinem Ortstermin/.test(h)));
  // ohne Ebene: Wortlaut wie bis 1.27.0
  assert.match(bericht('A', { pj: D.pj('A', { mitteilungen: false }), word: [] }).abschnitt(3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\./);
});

fall('Nummer aus dem Eintrag (M13), Dateiname gilt mit Hinweis; beim Büro → fest (B11); Vorwahl und unbekannte Kennung (B1)', () => {
  const pj = D.pj('A'), auf = BM.aufgabenFuerListe([AUF1], []);
  let mt = BM.bestimmen({ pj, link: 'm2', word: [W1], aufgaben: auf });
  assert.equal(mt.nr, 2); assert.equal(mt.erste, false); assert.equal(mt.fest, false);
  mt = BM.bestimmen({ pj, link: 'm1', word: [W1], aufgaben: auf });
  assert.equal(mt.fest, true, 'beim Büro'); assert.equal(mt.erste, true);
  assert.equal(BM.bestimmen({ pj, link: 'm1', word: [W1], aufgaben: BM.aufgabenFuerListe([AUF1], [{ id: 'v', aufgabe: 'aufg-1', schritt: 'geloescht', wert: true, zeit: '2026-08-20T00:00:00Z' }]) }).fest, false, 'zurückgezogen');
  mt = BM.bestimmen({ pj, word: [W1], aufgaben: auf });
  assert.equal(mt.id, 'm2'); assert.equal(mt.quelle, 'vorwahl', 'nächste ohne Datei');
  mt = BM.bestimmen({ pj, link: 'm7', word: [W1], aufgaben: auf });
  assert.equal(mt.id, 'm2'); assert.ok(mt.hinweise.some(h => /„m7“ aus dem Link gibt es in der Projektzentrale nicht/.test(h)));
  assert.equal(BM.bestimmen({ pj, gemerkt: 'm1', word: [W1], aufgaben: auf }).id, 'm1', 'im Browser gemerkt');
  const w3 = { name: `3._Mitteilung_${D.NR.A}.docx`, t: 3 };
  mt = BM.bestimmen({ pj, link: 'm2', word: [W1, w3], aufgaben: auf, berichte: [{ datei: w3.name, am: '2026-11-28T10:00:00Z', mitteilung: 3, mitteilungId: 'm2' }] });
  assert.equal(mt.nr, 3); assert.ok(mt.hinweise.some(h => /als „3\._Mitteilung_26\.0999\.docx“ gespeichert/.test(h)));
  assert.match(BM.bestandHinweis(D.pj('A', { mitteilungen: false }), [W1, { name: `2._Mitteilung_${D.NR.A}.docx` }]), /in der Projektzentrale zuordnen/);
  assert.equal(BM.bestandHinweis(D.pj('A', { mitteilungen: false }), [W1]), '');
});

fall('Eingaben je Mitteilung (B5): m2 erbt nichts von m1, m1 unverändert; Pfade mehrstufig', () => {
  const eigen = { labor: 'L', brand: { schadenbild: 'Text 1', gb: '2', umfang: { waren: true } }, aus: { P3: false }, datum: '2026-08-19', mitteilung: 1,
    jeMitteilung: { m2: { brand: { schadenbild: 'Text 2' }, aus: { P15: false } } } };
  const m1 = { id: 'm1', erste: true }, m2 = { id: 'm2', erste: false };
  assert.deepEqual(BM.sicht(eigen, null), { labor: 'L', brand: eigen.brand, aus: { P3: false }, datum: '2026-08-19', mitteilung: 1 }, 'ohne Ebene: die Datei');
  assert.deepEqual(BM.sicht(eigen, m1), { labor: 'L', brand: eigen.brand, aus: { P3: false }, datum: '2026-08-19' }, 'm1: ohne Nummer');
  assert.deepEqual(BM.sicht(eigen, m2), { labor: 'L', brand: { umfang: { waren: true }, schadenbild: 'Text 2' }, aus: { P15: false } }, 'm2: projektweit + eigene');
  assert.deepEqual(BM.dateiPfad(['brand', 'schadenbild'], m2), ['jeMitteilung', 'm2', 'brand', 'schadenbild']);
  assert.deepEqual(BM.dateiPfad(['brand', 'umfang'], m2), ['brand', 'umfang'], 'Umfang projektweit');
  assert.deepEqual(BM.dateiPfad(['labor'], m2), ['labor']); assert.deepEqual(BM.dateiPfad(['versOk'], m2), ['versOk']); assert.deepEqual(BM.dateiPfad(['sv'], m2), ['sv']);
  assert.deepEqual(BM.dateiPfad(['aus', 'P15'], m2), ['jeMitteilung', 'm2', 'aus', 'P15']);
  assert.deepEqual(BM.dateiPfad(['brand', 'schadenbild'], m1), ['brand', 'schadenbild'], '1. Mitteilung wie bisher');
  assert.deepEqual(BM.dateiPfad(['brand', 'schadenbild'], null), ['brand', 'schadenbild']);
});

fall('Brandgeruch nur in der Mitteilung mit Termin 1 (B8)', () => {
  const a1 = bericht('A', { link: 'm1' }), a2 = bericht('A', { link: 'm2' });
  assert.match(a1.abschnitt(4), /sensorisch auf Brandgeruch geprüft/); assert.match(a1.abschnitt(5), /Sensorische Prüfung auf Brandgeruch/);
  assert.doesNotMatch(a2.abschnitt(4), /Brandgeruch/); assert.doesNotMatch(a2.abschnitt(5), /Brandgeruch/);
  assert.ok(a2.m.hinweise.includes('Brandgeruch-Prüfung gehört zur 1. Mitteilung – hier nicht im Bericht.'));
  assert.ok(!a1.m.hinweise.some(h => /Brandgeruch-Prüfung gehört/.test(h)));
});

fall('Anlagen je Termin: Bilddoku, Plan, Ergebniskarte, Anlage Probenahme; über alle Termine „alle Termine“ (B9, B10)', () => {
  const ms = iso => Date.parse(iso), O = D.ORDNER.A;
  const fk = D.fk('A', { alle: `Bilddokumentation_${D.NR.A}_Teststadt_2026-08-22 - alle Termine.pdf` });
  const fotos = [...new Set([...fk.bilddoku.dateien, ...Object.values(fk.bilddokus).flatMap(x => x.dateien)])].map(name => ({ name, t: ms('2026-08-22T10:00:00') }));
  const plaene = D.PLAENE('A').map(name => ({ name, t: ms('2026-08-22T11:00:00') })), mitteilungen = ['t1', 't2', 'alle'].map(k => ({ name: D.ANLAGE[k]('A'), t: ms('2026-08-22T12:00:00') }));
  const wahl = (pj, link) => {
    const mt = BM.bestimmen({ pj, link, word: [], aufgaben: [] });
    const e = { pj, fotos, plaene, labor: [], fk, bk: [], plan: { name: 'x', t: ms('2026-08-22T10:59:00'), sha: 'a'.repeat(64) }, ordnerName: O, projektNr: D.NR.A, lage: null, mitteilungen, protokoll: '' };
    const r = BM.anlagenWahl(mt, e, A), g = A.erkennen({ ordnerName: O, projektNr: D.NR.A, fotos, plaene, mitteilungen, fk, plan: e.plan, wahl: r.wahl });
    return { r, g, Z: A.zusammenstellen({ profil: 'brand', pruefberichte: [], gefunden: g, ohnePruefbericht: true }) };
  };
  let w = wahl(D.pj('A'), 'm2');
  const name = (g, art) => g[art] ? g[art].dateien.map(p => p.split('/').pop()) : null;
  assert.deepEqual(name(w.g, 'bilddoku'), [`Bilddokumentation_${D.NR.A}_Teststadt_${D.T2}.pdf`]);
  assert.deepEqual(name(w.g, 'probenplan'), [`Probenplan ${O} - EG - Termin 20.08.2026.pdf`]);
  assert.deepEqual(name(w.g, 'ergebniskarte'), [`Probenplan ${O} - EG - Termin 20.08.2026 - Ergebniskarte.pdf`]);
  assert.deepEqual(name(w.g, 'probenahme'), [D.ANLAGE.t2('A')]);
  assert.deepEqual(w.Z.liste.map(x => x.art), ['bilddoku', 'probenplan'], 'Bilddoku und Plan angehakt, Ergebniskarte und Anlage Probenahme nur angeboten');
  w = wahl(D.pj('A'), 'm1');
  assert.deepEqual(name(w.g, 'probenplan'), [`Probenplan ${O} - EG - Termin 12.08.2026.pdf`], 'Termin 1 mit eigenem Zusatz');
  assert.equal(w.g.ergebniskarte, undefined, 'keine Ergebniskarte für den 12.08. – nie die eines anderen Termins');
  assert.deepEqual(name(w.g, 'probenahme'), [D.ANLAGE.t1('A')], 'Anlage ohne Termin-Teil = Termin 1');
  const beide = D.pj('A'); beide.weitereMitteilungen[1].termine = ['t1', 't2'];
  w = wahl(beide, 'm2');
  assert.deepEqual(name(w.g, 'bilddoku'), [`Bilddokumentation_${D.NR.A}_Teststadt_2026-08-22 - alle Termine.pdf`]);
  assert.deepEqual(name(w.g, 'probenplan'), [`Probenplan ${O} - EG - alle Termine.pdf`]);
  assert.deepEqual(name(w.g, 'probenahme'), [D.ANLAGE.alle('A')]);
  // ohne „alle Termine“: je Termin, als eine Anlage
  const fk2 = D.fk('A');
  const mt = BM.bestimmen({ pj: beide, link: 'm2', word: [], aufgaben: [] });
  const r = BM.anlagenWahl(mt, { pj: beide, fotos, plaene: plaene.filter(p => !/alle Termine/.test(p.name)), labor: [], fk: fk2, bk: [], ordnerName: O, projektNr: D.NR.A, mitteilungen: [], protokoll: '' }, A);
  assert.equal(r.wahl.bilddoku.dateien.length, 2); assert.equal(r.wahl.probenplan.dateien.length, 2);
  // fehlt der Plan eines Termins → gelb „fehlt“
  const r2 = BM.anlagenWahl(BM.bestimmen({ pj: D.pj('A'), link: 'm2', word: [], aufgaben: [] }), { pj: D.pj('A'), fotos: [], plaene: plaene.filter(p => !/20\.08/.test(p.name)), labor: [], fk: null, bk: [], ordnerName: O, projektNr: D.NR.A, mitteilungen: [], protokoll: '' }, A);
  assert.equal(r2.wahl.probenplan, null); assert.ok(r2.hinweise.includes('Probenplan: Plan für 20.08. fehlt – nicht im Bericht.'), r2.hinweise.join(' / '));
  assert.ok(r2.hinweise.some(h => /^Bilddokumentation fehlt für den 20\.08\./.test(h)));
  // Plan ohne Termin im Namen (= Termin 1), aber erst nach Termin 2 entstanden → Hinweis, sperrt nichts (K11)
  const r3 = BM.anlagenWahl(BM.bestimmen({ pj: D.pj('A'), link: 'm1', word: [], aufgaben: [] }), { pj: D.pj('A'), fotos: [], plaene: [{ name: `Probenplan ${O} - EG.pdf`, t: ms('2026-08-25T10:00:00') }, { name: `Probenplan ${O} - EG - Termin 20.08.2026.pdf`, t: ms('2026-08-21T10:00:00') }], labor: [], fk: null, bk: [], ordnerName: O, projektNr: D.NR.A, mitteilungen: [], protokoll: '' }, A);
  assert.deepEqual(r3.wahl.probenplan.dateien, [`Pläne/Probenplan ${O} - EG.pdf`]);
  assert.ok(r3.hinweise.some(h => /^Probenplan: „Probenplan .* - EG\.pdf“ hat keinen Termin im Namen, ist aber nach dem 20\.08\.2026 entstanden/.test(h)));
  const r4 = BM.anlagenWahl(BM.bestimmen({ pj: D.pj('A'), link: 'm1', word: [], aufgaben: [] }), { pj: D.pj('A'), fotos: [], plaene: [{ name: `Probenplan ${O} - EG.pdf`, t: ms('2026-08-13T10:00:00') }, { name: `Probenplan ${O} - EG - Termin 20.08.2026.pdf`, t: ms('2026-08-21T10:00:00') }], labor: [], fk: null, bk: [], ordnerName: O, projektNr: D.NR.A, mitteilungen: [], protokoll: '' }, A);
  assert.ok(!r4.hinweise.some(h => /hat keinen Termin im Namen/.test(h)), 'vor Termin 2 entstanden: kein Hinweis');
});

fall('Kein Filter ohne Mitteilungs-Ebene: Brand- und Asbestbericht wie bis 1.27.0 (Golden-Tests prüfen die Beispielberichte)', () => {
  const pj = D.pj('A', { mitteilungen: false }), lk = D.lk('A'), erg = D.fix('ergebnisse-2.7.0-A.json');
  const e = { pj, ordner: { name: D.ORDNER.A, nr: D.NR.A }, lk, erg, ergStand: ST, cfg: { labor: 'X' }, mitarbeiter: [], fotos: {}, anlagen: {}, form: { art: 'brand', mitteilung: 2, datum: '2026-11-28', brand: T.brandVorgabe(pj) } };
  assert.equal(JSON.stringify(T.bericht(e)), JSON.stringify(T.bericht({ ...e })), 'gleich');
  const m = T.bericht(e);
  assert.match(m.abschnitte[3].inhalt.map(x => tx(x.runs)).join(' '), /PAK-Belastung wurden 13 Wischproben/, 'wie heute: alle Proben');
});

fall('Review/Codex: Mitteilung ohne oder mit unbekanntem Laborauftrag → nur Entwurf; ohne Ortstermin keine Anlage je Termin', () => {
  const ohneA = D.pj('A'); ohneA.weitereMitteilungen[1].auftraege = [];
  let a = bericht('A', { pj: ohneA, link: 'm2' });
  assert.ok(a.m.sperren.some(x => /^Die 2\. Mitteilung ist keinem Laborauftrag zugeordnet – in der Projektzentrale zuordnen; bis dahin nur Entwurf\.$/.test(x)));
  const a99 = D.pj('A'); a99.weitereMitteilungen[1].auftraege = ['a99'];
  a = bericht('A', { pj: a99, link: 'm2' });
  assert.ok(a.m.sperren.some(x => /ist der 2\. Mitteilung zugeordnet, gibt es in LabelKit aber nicht \(mehr\).*nur Entwurf/.test(x)), a.m.sperren.join(' / '));
  const ohneT = D.pj('A'); ohneT.weitereMitteilungen[1].termine = [];
  const mt = BM.bestimmen({ pj: ohneT, link: 'm2', word: [], aufgaben: [] });
  const r = BM.anlagenWahl(mt, { pj: ohneT, fotos: [{ name: `Bilddokumentation_${D.NR.A}_Teststadt_${D.T2}.pdf`, t: 1 }], plaene: [{ name: `Probenplan ${D.ORDNER.A} - EG.pdf`, t: 1 }], labor: [], fk: null, bk: [], ordnerName: D.ORDNER.A, projektNr: D.NR.A, mitteilungen: [], protokoll: '' }, A);
  assert.deepEqual(r.wahl, { bilddoku: null, probenplan: null, ergebniskarte: null, probenahme: null });
  assert.ok(r.hinweise.includes('Die 2. Mitteilung ist keinem Ortstermin zugeordnet – Bilddokumentation, Probenplan und Anlage Probenahme werden nicht vorgeschlagen. In der Projektzentrale zuordnen.'));
});

fall('Review K10: nur Dateien ohne Termin im Namen → für Termin 1, für die 2. Mitteilung „fehlt“ (nie still die von Termin 1)', () => {
  const O = D.ORDNER.A, pj = D.pj('A'), ms = iso => Date.parse(iso);
  const e = { pj, fotos: [], plaene: [{ name: `Probenplan ${O} - EG.pdf`, t: ms('2026-08-13T10:00:00') }], labor: [], fk: null, bk: [], ordnerName: O, projektNr: D.NR.A,
    mitteilungen: [{ name: '26-0999_Anlage-3_Probenahme_2026-08-13.docx', t: ms('2026-08-13T11:00:00') }], protokoll: '' };
  const r2 = BM.anlagenWahl(BM.bestimmen({ pj, link: 'm2', word: [], aufgaben: [] }), e, A);
  assert.equal(r2.wahl.probenplan, null); assert.equal(r2.wahl.probenahme, null);
  assert.ok(r2.hinweise.includes('Probenplan: Plan für 20.08. fehlt – nicht im Bericht.'), r2.hinweise.join(' / '));
  assert.ok(r2.hinweise.includes('Anlage Probenahme für den 20.08. fehlt – die vorhandene gehört zu einem anderen Termin und kommt nicht in den Bericht.'));
  const g = A.erkennen({ ordnerName: O, projektNr: D.NR.A, fotos: [], plaene: e.plaene, mitteilungen: e.mitteilungen, wahl: r2.wahl });
  assert.equal(g.probenplan, undefined); assert.equal(g.probenahme, undefined);
  const r1 = BM.anlagenWahl(BM.bestimmen({ pj, link: 'm1', word: [], aufgaben: [] }), e, A);
  assert.deepEqual(r1.wahl.probenplan.dateien, [`Pläne/Probenplan ${O} - EG.pdf`]); assert.deepEqual(r1.wahl.probenahme.dateien, ['Mitteilungen/26-0999_Anlage-3_Probenahme_2026-08-13.docx']);
  assert.ok(!r1.hinweise.some(h => /hat keinen Termin im Namen/.test(h)));
  const jung = { ...e, plaene: [{ name: `Probenplan ${O} - EG.pdf`, t: ms('2026-08-25T10:00:00') }] };
  assert.ok(BM.anlagenWahl(BM.bestimmen({ pj, link: 'm1', word: [], aufgaben: [] }), jung, A).hinweise.some(h => /^Probenplan: „.* - EG\.pdf“ hat keinen Termin im Namen, ist aber nach dem 20\.08\.2026 entstanden/.test(h)), 'K11 auch ohne Termin-Dateien');
});

fall('Review 6: stornierte Probe im gemischten Prüfbericht heißt nicht „ohne Laborauftrag“', () => {
  const lk = D.lk('B'); lk.proben.find(p => p._nr === 3).storniert = true;
  const b1 = bericht('B', { link: 'm1', word: [], lk });
  const h = b1.m.hinweise.filter(x => /^Prüfbericht AR-26-0003-01/.test(x));
  assert.equal(h.length, 1); assert.doesNotMatch(h[0], /ohne Laborauftrag/); assert.match(h[0], /Auftrag 2 \(P14–P21\)/);
});

fall('Codex #97: Bilddoku nach dem Datum im Namen – fehlender Teil wird erkannt; vermerkte Bilddoku prüft Fotos und Deckblatt (o15)', () => {
  const M = require('../mitteilungen.js'), pj = D.pj('A'), l = M.liste(pj, [], []);
  const teil = { name: `Bilddokumentation_${D.NR.A}_Teststadt_${D.T2}_Teil_1_von_2.pdf`, t: 5 };
  const z = M.bilddokuJeMitteilung(l.mitteilungen.find(x => x.eintrag && x.eintrag.id === 'm2'), l, { pj, fotos: [teil], fk: null, projektNr: D.NR.A }, A, { fund: true });
  assert.equal(z[0].fund.unvollstaendig, true); assert.match(z[0].fund.grund, /^Teil fehlt/);
  const fk = D.fk('A'); fk.bilddokus.t2.bestand = ['P14_EG_Wand.jpg'];
  const name = fk.bilddokus.t2.dateien[0], e = { pj, fotos: [{ name, t: Date.parse('2026-08-21T10:00:00Z') }], fk, projektNr: D.NR.A, bilder: [{ name: 'P14_EG_Wand.jpg' }, { name: 'P15_EG_Decke.jpg' }], projekt: {} };
  const m2 = l.mitteilungen.find(x => x.eintrag && x.eintrag.id === 'm2');
  const k = M.bilddokuJeMitteilung(m2, l, e, A, { fund: true })[0].fund;
  assert.equal(k.veraltet, true); assert.match(k.grund, /seit der PDF neu in „Fotos“: „P15_EG_Decke\.jpg“/);
  assert.equal(M.bilddokuJeMitteilung(m2, l, { ...e, bilder: undefined }, A, { fund: true })[0].fund.veraltet, false, 'ohne Fotos wie bisher');
});

fall('Codex #41 Runde 2: ohne Ortstermin mit Datum Lücke in 3. (nie Termin 1); Termin 1 in zwei Mitteilungen → Brandgeruch nur in der ersten', () => {
  const ohneT = D.pj('A'); ohneT.weitereMitteilungen[1].termine = [];
  const a = bericht('A', { pj: ohneT, link: 'm2' });
  assert.match(a.abschnitt(3), /^Am \[Ortstermin\] fand eine Besichtigung der Schadenstelle statt\. \|/); assert.doesNotMatch(a.abschnitt(3), /12\.08\.2026/);
  assert.ok(a.m.hinweise.includes('Die 2. Mitteilung hat keinen Ortstermin mit Datum – in der Projektzentrale zuordnen; in 3. steht eine Lücke.'));
  const beide = D.pj('A'); beide.weitereMitteilungen[1].termine = ['t1', 't2'];
  assert.match(bericht('A', { pj: beide, link: 'm1' }).abschnitt(4), /Brandgeruch/);
  const m2 = bericht('A', { pj: beide, link: 'm2' });
  assert.doesNotMatch(m2.abschnitt(4), /Brandgeruch/); assert.ok(m2.m.hinweise.includes('Brandgeruch-Prüfung gehört zur 1. Mitteilung – hier nicht im Bericht.'));
  // Word-Anlage mit Termin-Teil gegen die Regel: nie „ohne Teil“ (= Termin 1)
  assert.equal(A.wordTermin('26-0999_Anlage-3_Termin-20-8-2026_Probenahme_2026-08-21.docx'), '?'); assert.equal(A.wordTermin('x_alle-Termine-2_Probenahme_2026-08-21.docx'), '?');
  assert.equal(A.wordFinden('probenahme', [{ name: '26-0999_Anlage-3_Termin-foo_Probenahme_2026-08-21.docx', t: 1 }], '', null, { termin: '2026-08-12', ersterTermin: true }), null);
  // zusammengelegt: unvollständig und veraltet – beide Gründe
  const z = A.zusammenlegen([{ art: 'bilddoku', dateien: ['a'], t: 1, key: 'a', veraltet: null, grund: 'Teil fehlt – gefunden 1 von 2', unvollstaendig: true }, { art: 'bilddoku', dateien: ['b'], t: 2, key: 'b', veraltet: true, grund: 'nach dem Erstellen geändert', unvollstaendig: false }]);
  assert.match(z.grund, /Teil fehlt/); assert.match(z.grund, /nach dem Erstellen geändert/);
});

fall('Codex #41 Runde 3: Datei unter anderer Nummer beim Büro → fest; Termin 1 keiner Mitteilung zugeordnet → nur Entwurf; Bilddoku eines anderen Projekts kein Fund', () => {
  const pj = D.pj('A'), w2 = { name: `3._Mitteilung_${D.NR.A}.docx`, t: 3 };
  const auf = BM.aufgabenFuerListe([{ id: 'aufg-3', art: 'gutachten', word: `Mitteilungen/${w2.name}`, erstellt: '2026-11-28T09:00:00.000Z', anlagen: [] }], []);
  const mt = BM.bestimmen({ pj, link: 'm2', word: [W1, w2], aufgaben: [...BM.aufgabenFuerListe([AUF1], []), ...auf], berichte: [{ datei: w2.name, am: '2026-11-28T08:00:00Z', mitteilung: 3, mitteilungId: 'm2' }] });
  assert.equal(mt.nr, 3); assert.equal(mt.fest, true, 'die Datei unter Nummer 3 ist beim Büro'); assert.equal(mt.aufgabe.id, 'aufg-3');
  // umgekehrt: die Datei mit der Nummer aus dem Eintrag (2.) ist beim Büro, die gespeicherte 3. nicht → frei (Runde 6)
  const w2b = { name: `2._Mitteilung_${D.NR.A}.docx`, t: 2 };
  const auf2 = BM.aufgabenFuerListe([{ id: 'aufg-2', art: 'gutachten', word: `Mitteilungen/${w2b.name}`, erstellt: '2026-11-27T09:00:00.000Z', anlagen: [] }], []);
  const mtb = BM.bestimmen({ pj, link: 'm2', word: [W1, w2b, w2], aufgaben: [...BM.aufgabenFuerListe([AUF1], []), ...auf2], berichte: [{ datei: w2.name, am: '2026-11-28T08:00:00Z', mitteilung: 3, mitteilungId: 'm2' }] });
  assert.equal(mtb.nr, 3); assert.equal(mtb.fest, false, 'die 3. ist nicht beim Büro'); assert.equal(mtb.aufgabe, null);
  assert.equal(mtb.m.fest, false, 'auch die Zeile für Filter und Anlagen (Runde 7)'); assert.ok(mtb.l.mitteilungen.includes(mtb.m));
  assert.ok(!mtb.l.mitteilungen.some(x => x.eintrag && x.eintrag.id === 'm2' && x !== mtb.m), 'die alte Zeile ist ersetzt');
  assert.ok(!mt.l.mitteilungen.some(x => x.nr === 3 && x !== mt.m), 'die Zeile der 3. Datei geht in der Mitteilung auf (Runde 8)'); assert.equal(mt.m.fest, true);
  // Runde 9: Kachel zeigt den Stand der gespeicherten Datei; ohne Link wird die schon geschriebene m2 nicht als „nächste ohne Datei“ vorgewählt
  const k2 = mt.kacheln.find(k => k.id === 'm2'); assert.equal(k2.nr, 3); assert.equal(k2.fest, true);
  const pj3 = D.pj('A'); pj3.weitereMitteilungen.push({ id: 'm3', nr: 3, termine: ['t2'], auftraege: [] });
  const w4 = { name: `4._Mitteilung_${D.NR.A}.docx`, t: 4 };
  const ohneLink = BM.bestimmen({ pj: pj3, word: [W1, w4], aufgaben: BM.aufgabenFuerListe([AUF1], []), berichte: [{ datei: w4.name, am: '2026-11-28T08:00:00Z', mitteilung: 4, mitteilungId: 'm2' }] });
  assert.equal(ohneLink.id, 'm3', 'm2 ist schon als 4. gespeichert – vorgewählt die nächste ohne Datei');
  // Runde 10: neuester Eintrag zeigt auf eine gelöschte Datei, ein älterer auf eine vorhandene → die vorhandene gilt
  const weg = BM.bestimmen({ pj, link: 'm2', word: [W1, w2], aufgaben: [], berichte: [{ datei: w2.name, am: '2026-11-27T08:00:00Z', mitteilung: 3, mitteilungId: 'm2' }, { datei: `5._Mitteilung_${D.NR.A}.docx`, am: '2026-11-28T08:00:00Z', mitteilung: 5, mitteilungId: 'm2' }] });
  assert.equal(weg.nr, 3);
  // Runde 11: Nummer 3 inzwischen von m3 belegt → beide nur Entwurf, nichts zugeordnet
  const pjK = D.pj('A'); pjK.weitereMitteilungen.push({ id: 'm3', nr: 3, termine: ['t2'], auftraege: [] });
  const ber = [{ datei: w2.name, am: '2026-11-28T08:00:00Z', mitteilung: 3, mitteilungId: 'm2' }];
  for (const id of ['m2', 'm3']) {
    const k = BM.bestimmen({ pj: pjK, link: id, word: [W1, w2], aufgaben: [], berichte: ber });
    assert.ok(k.sperren.some(x => /^Die Nummer 3 ist doppelt belegt: /.test(x)), id);
    if (id === 'm2') assert.ok(k.sperren.some(x => /„3\._Mitteilung_26\.0999\.docx“ wurde für die 2\. Mitteilung gespeichert/.test(x)));
  }
  assert.equal(BM.bestimmen({ pj: pjK, link: 'm2', word: [W1, w2], aufgaben: [], berichte: ber }).nr, 2, 'keine Nummer aus der Datei übernommen');
  // Runde 17: zwei Mitteilungen beanspruchen dieselbe Datei (3.) → beide nur Entwurf, keine bekommt die Nummer
  const pjD = D.pj('A'); pjD.weitereMitteilungen.push({ id: 'm4', nr: 4, termine: ['t2'], auftraege: [] });
  const berD = [{ datei: w2.name, am: '2026-11-28T08:00:00Z', mitteilung: 3, mitteilungId: 'm2' }, { datei: w2.name, am: '2026-11-28T09:00:00Z', mitteilung: 3, mitteilungId: 'm4' }];
  for (const [id, nrSoll] of [['m2', 2], ['m4', 4]]) {
    const k = BM.bestimmen({ pj: pjD, link: id, word: [W1, w2], aufgaben: [], berichte: berD });
    assert.equal(k.nr, nrSoll, id); assert.ok(k.sperren.some(x => /^Die Nummer 3 ist doppelt belegt: „3\._Mitteilung_26\.0999\.docx“ wurde für die \d\. Mitteilung gespeichert/.test(x)), id);
    assert.ok(!k.l.mitteilungen.some(x => !x.eintrag && x.nr === 3), id + ': die Zeile der Datei gehört keiner (Runde 20)');
  }
  // Runde 18: dazu gehört die Nummer 3 auch noch m3 laut Projektzentrale → auch m3 nur Entwurf, die Datei gehört keiner
  const pjD3 = D.pj('A'); pjD3.weitereMitteilungen.push({ id: 'm3', nr: 3, termine: ['t2'], auftraege: [] }, { id: 'm4', nr: 4, termine: ['t2'], auftraege: [] });
  for (const id of ['m2', 'm3', 'm4']) {
    const k = BM.bestimmen({ pj: pjD3, link: id, word: [W1, w2], aufgaben: [], berichte: berD });
    assert.ok(k.sperren.some(x => /^Die Nummer 3 ist doppelt belegt/.test(x)), id);
    if (id === 'm3') assert.equal(k.m.datei, '', 'die Datei gehört keiner');
  }
  // Runde 19: zwei Paare zugleich (m2/m4 → 3, m3/m5 → 4) – alle vier nur Entwurf, keine Datei zugeordnet
  const pjP = D.pj('A'); pjP.weitereMitteilungen.push({ id: 'm3', nr: 3, termine: ['t2'], auftraege: [] }, { id: 'm4', nr: 4, termine: ['t2'], auftraege: [] }, { id: 'm5', nr: 5, termine: ['t2'], auftraege: [] });
  const w4b = { name: `4._Mitteilung_${D.NR.A}.docx`, t: 4 };
  const berP = [...berD, { datei: w4b.name, am: '2026-11-28T10:00:00Z', mitteilung: 4, mitteilungId: 'm3' }, { datei: w4b.name, am: '2026-11-28T11:00:00Z', mitteilung: 4, mitteilungId: 'm5' }];
  for (const id of ['m2', 'm3', 'm4', 'm5']) {
    const k = BM.bestimmen({ pj: pjP, link: id, word: [W1, w2, w4b], aufgaben: [], berichte: berP });
    assert.ok(k.sperren.some(x => /^Die Nummer [34] ist doppelt belegt/.test(x)), id);
    assert.ok(k.l.mitteilungen.filter(x => x.eintrag && ['m3', 'm4'].includes(x.id)).every(x => x.datei === '' && !x.fest), id + ': Besitzer neutral');
  }
  // Runde 26: m2 beansprucht 3 (gehört m3), m3 selbst hat eindeutig 4 → auch die Zeile der 4 gehört keiner
  const pjZ = D.pj('A'); pjZ.weitereMitteilungen.push({ id: 'm3', nr: 3, termine: ['t2'], auftraege: [] });
  const berZ = [{ datei: w2.name, am: '2026-11-28T08:00:00Z', mitteilung: 3, mitteilungId: 'm2' }, { datei: w4b.name, am: '2026-11-28T10:00:00Z', mitteilung: 4, mitteilungId: 'm3' }];
  const kZ = BM.bestimmen({ pj: pjZ, link: 'm3', word: [W1, w2, w4b], aufgaben: [], berichte: berZ });
  assert.ok(kZ.sperren.length); assert.ok(!kZ.l.mitteilungen.some(x => !x.eintrag && (x.nr === 3 || x.nr === 4)));
  const aufK = BM.aufgabenFuerListe([{ id: 'aufg-3', art: 'gutachten', word: `Mitteilungen/${w2.name}`, erstellt: '2026-11-28T09:00:00.000Z', anlagen: ['Laborergebnisse/AR-26-0002-01.pdf'] }], []);
  const kk = BM.bestimmen({ pj: pjK, link: 'm2', word: [W1, w2], aufgaben: aufK, berichte: ber });
  const z3 = kk.l.mitteilungen.find(x => x.eintrag && x.eintrag.id === 'm3');
  assert.deepEqual([z3.datei, z3.fest, z3.aufgabe], ['', false, null], 'die Datei gehört keiner (Runde 12)');
  const ohneT1 = D.pj('A'); ohneT1.weitereMitteilungen[0].termine = ['t2']; ohneT1.weitereMitteilungen[1].termine = ['t2'];
  const a = bericht('A', { pj: ohneT1, link: 'm2' });
  assert.ok(a.m.sperren.some(x => /^Die Brandgeruch-Prüfung gehört zur Mitteilung mit dem ersten Ortstermin, aber keiner Mitteilung ist Termin 1 zugeordnet/.test(x)));
  const Mi = require('../mitteilungen.js'), l = Mi.liste(pj, [], []), m2 = l.mitteilungen.find(x => x.eintrag && x.eintrag.id === 'm2');
  const fremd = [{ name: `Bilddokumentation_26.0123_Anderswo_${D.T2}.pdf`, t: 5 }];
  const z = Mi.bilddokuJeMitteilung(m2, l, { pj, fotos: fremd, fk: null, projektNr: D.NR.A }, A, { fund: true });
  assert.equal(z[0].fehlt, true); assert.deepEqual(z[0].dateien, []);
  assert.deepEqual(Mi.bilddokuJeMitteilung(m2, l, { pj, fotos: fremd, fk: null, projektNr: D.NR.A }, A, null).map(x => x.dateien), [[`Fotos/${fremd[0].name}`]], 'Projektzentrale ohne Fund wie 1.56.0');
});

fall('Codex #41 Runde 5: LabelKit nicht lesbar, Übernahme nur mit Auftrag 1 → weitere Mitteilung nur Entwurf, 1. Mitteilung wie bisher', () => {
  const pj = D.pj('A'); pj.weitereMitteilungen[1].auftraege = [];
  const erg = D.fix('ergebnisse-2.7.0-E.json');   // ein Auftrag, keine Kennung
  const f2 = BM.filter({ pj, lk: null, erg, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm2', word: [], aufgaben: [] }) });
  assert.ok(f2 && f2.sperren.some(x => /^Laboraufträge gerade nicht zuzuordnen: .* – nur Entwurf\.$/.test(x)));
  assert.equal(BM.filter({ pj, lk: null, erg, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm1', word: [], aufgaben: [] }) }), null);
  const pjX = D.pj('A'); pjX.weitereMitteilungen[1].auftraege = {}; pjX.weitereMitteilungen[1].termine = 't2';   // Runde 21: keine Liste → wie leer, kein Absturz
  const fX = BM.filter({ pj: pjX, lk: null, erg, ergStand: ST, mt: BM.bestimmen({ pj: pjX, link: 'm2', word: [], aufgaben: [] }) });
  assert.ok(fX.sperren.length);
  assert.ok(BM.filter({ pj: pjX, lk: D.lk('A'), erg: D.fix('ergebnisse-2.7.0-A.json'), ergStand: ST, mt: BM.bestimmen({ pj: pjX, link: 'm2', word: [], aufgaben: [] }) }).sperren.length);
  for (const a of [undefined, {}, 'a1x', ['nonsense'], ['']]) {   // Runde 22: 1. Mitteilung ohne Liste der Aufträge, LabelKit nicht lesbar → nur Entwurf
    const pjY = D.pj('A'); if (a === undefined) delete pjY.weitereMitteilungen[0].auftraege; else pjY.weitereMitteilungen[0].auftraege = a;
    assert.ok(BM.filter({ pj: pjY, lk: null, erg, ergStand: ST, mt: BM.bestimmen({ pj: pjY, link: 'm1', word: [], aufgaben: [] }) }).sperren.length, String(a));
  }
  const pj1 = D.pj('A'); pj1.weitereMitteilungen[0].auftraege = [];   // Runde 7: auch die 1. Mitteilung ausdrücklich ohne Auftrag
  assert.ok(BM.filter({ pj: pj1, lk: null, erg, ergStand: ST, mt: BM.bestimmen({ pj: pj1, link: 'm1', word: [], aufgaben: [] }) }).sperren.length);
  assert.equal(BM.filter({ pj, lk: null, erg: null, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm2', word: [], aufgaben: [] }) }), null, 'ohne Werte nichts zu vermischen');
});

// ---------- ab 1.33.0: Prüfbericht in ResultKit von Hand einer Mitteilung zugeordnet (berichte[].mitteilung, ResultKit 2.8.0) ----------
/** Nachanalyse an Proben der 1. Runde: neuer Prüfbericht AR-26-0004-01 mit P3 und P5 (erfundene Werte) */
function mitNachanalyse(erg, mitteilung) {
  const e = JSON.parse(JSON.stringify(erg)), quelle = e.berichte[0];
  const probe = l => ({ ...JSON.parse(JSON.stringify(quelle.proben.find(p => p.label === l))), reportId: 'b9', werte: [{ p: 'PCB gesamt', r: '0,2', u: 'mg/kg' }] });
  e.berichte.push({ id: 'b9', bericht: 'AR-26-0004-01', labor: quelle.labor, auftragsreferenz: quelle.auftragsreferenz, sources: { xml: 'AR-26-0004-01.xml', pdf: 'AR-26-0004-01.pdf' },
    ...(mitteilung ? { mitteilung } : {}), proben: [probe('P3'), probe('P5')] });
  return e;
}
const pb = b => b.m.anlagenListe.filter(x => x.art === 'pruefbericht').map(x => x.dateien[0]);
fall('Wahl von Hand: Nachanalyse an Proben der 1. Runde ganz in die 2. Mitteilung, P3/P5 dort dazu; in der 1. nur AR-0001', () => {
  const ohne = mitNachanalyse(D.fix('ergebnisse-2.7.0-A.json'), '');
  const a1o = bericht('A', { link: 'm1', erg: ohne }), a2o = bericht('A', { link: 'm2', erg: ohne });
  assert.deepEqual(pb(a1o), ['Laborergebnisse/AR-26-0001-01.pdf', 'Laborergebnisse/AR-26-0004-01.pdf'], 'ohne Wahl: nach Auftrag 1 in die 1.');
  assert.deepEqual(pb(a2o), ['Laborergebnisse/AR-26-0002-01.pdf']);
  const erg = mitNachanalyse(D.fix('ergebnisse-2.7.0-A.json'), 'm2');
  const a1 = bericht('A', { link: 'm1', erg }), a2 = bericht('A', { link: 'm2', erg });
  assert.deepEqual(pb(a2), ['Laborergebnisse/AR-26-0002-01.pdf', 'Laborergebnisse/AR-26-0004-01.pdf']);
  assert.deepEqual(pb(a1), ['Laborergebnisse/AR-26-0001-01.pdf']);
  assert.ok(a2.f.lk.proben.some(p => p._nr === 3) && a2.f.lk.proben.some(p => p._nr === 5), 'P3, P5 in der 2. Mitteilung');
  assert.ok(a1.f.lk.proben.some(p => p._nr === 3), 'P3 bleibt in der 1. (AR-0001 ohne Wahl)');
  assert.deepEqual(a1.f.erg.berichte.map(b => b.bericht), ['AR-26-0001-01']);
  assert.deepEqual(a2.f.sperren, []);
  assert.ok(a2.f.hinweise.some(h => /^Prüfbericht AR-26-0004-01 ist in ResultKit dieser 2\. Mitteilung zugeordnet – mit allen seinen Proben \(P3 und P5\)/.test(h)));
  assert.ok(a1.f.hinweise.some(h => /^Prüfbericht AR-26-0004-01 ist in ResultKit der 2\. Mitteilung zugeordnet – nicht in diesem Bericht/.test(h)));
});
fall('Wahl von Hand: einziger Bericht der 2. Runde in die 1. Mitteilung → seine Proben wandern mit, die 2. hat sie nicht mehr', () => {
  const erg = D.fix('ergebnisse-2.7.0-A.json'); erg.berichte[1].mitteilung = 'm1';
  const a1 = bericht('A', { link: 'm1', erg }), a2 = bericht('A', { link: 'm2', erg });
  assert.deepEqual(pb(a1), ['Laborergebnisse/AR-26-0001-01.pdf', 'Laborergebnisse/AR-26-0002-01.pdf']);
  assert.deepEqual(pb(a2).filter(Boolean), []);
  for (const n of [14, 18, 21]) { assert.ok([...a1.f.lk.proben, ...a1.f.lk.asbestProben].some(p => p._nr === n), `P${n} in der 1.`); assert.ok(![...a2.f.lk.proben, ...a2.f.lk.asbestProben].some(p => p._nr === n), `P${n} nicht in der 2.`); }
});
fall('Ein Auftrag (keine Kennung): Wahl von Hand gibt der 2. Mitteilung ihre Prüfberichte – keine Sperre mehr; die 1. ohne sie', () => {
  const lk = D.lk('E'), pj = D.pj('A'), erg = mitNachanalyse(D.fix('ergebnisse-2.7.0-E.json'), 'm2');
  const m2 = BM.filter({ pj, lk, erg, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm2', word: [], aufgaben: [] }) });
  assert.deepEqual(m2.sperren, []); assert.deepEqual(m2.erg.berichte.map(b => b.bericht), ['AR-26-0004-01']);
  assert.deepEqual(m2.lk.proben.map(p => p._nr).sort((a, b) => a - b), [3, 5]);
  const m1 = BM.filter({ pj, lk, erg, ergStand: ST, mt: BM.bestimmen({ pj, link: 'm1', word: [], aufgaben: [] }) });
  assert.deepEqual(m1.sperren, []); assert.deepEqual(m1.erg.berichte.map(b => b.bericht), ['AR-26-0001-01']);
  assert.ok(m1.lk.proben.some(p => p._nr === 3), 'P3 bleibt (AR-0001 ohne Wahl)');
  assert.ok(m1.hinweise.some(h => /außer den Prüfberichten, die in ResultKit einer anderen Mitteilung zugeordnet sind/.test(h)));
});
fall('Wahl einer Mitteilung, die es nicht gibt: zählt nicht (wie bis 1.32), gelbe Zeile', () => {
  const erg = D.fix('ergebnisse-2.7.0-A.json'); erg.berichte[1].mitteilung = 'm7';
  const a2 = bericht('A', { link: 'm2', erg });
  assert.deepEqual(pb(a2), ['Laborergebnisse/AR-26-0002-01.pdf']);
  const ohne = bericht('A', { link: 'm2' });
  assert.deepEqual(a2.f.lk, ohne.f.lk, 'ohne gültige Wahl derselbe Weg wie bis 1.32'); assert.deepEqual(a2.f.sperren, ohne.f.sperren);
  assert.deepEqual(a2.f.hinweise, [...ohne.f.hinweise.slice(0, 0), 'Prüfbericht AR-26-0002-01 ist in ResultKit der Mitteilung „m7“ zugeordnet, die es nicht (mehr) gibt – zählt wie ohne Wahl; in ResultKit neu zuordnen.', ...ohne.f.hinweise]);
});

console.log(`${n} Fälle bestanden.`);
