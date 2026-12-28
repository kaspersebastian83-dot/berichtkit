// Bilddoku je Termin – Stand gegen die Fotos dieses Termins (1.29.3, Fehler 4a, claude/spektron-tour-ortstermin2-plan.md).
// Bis 1.29.2 verglich BerichtKit die Doku eines Termins (FotoKit bilddokus[t].bestand: nur die Fotos dieses Termins, auch „Ordner/Datei“)
// mit den Fotos direkt in „Fotos“ → mit Fotos im Unterordner immer „veraltet“, nicht angehakt, nicht in der Übergabe.
// FotoKit-Datei: tests/daten/fotokit-2.7.1-termin-unterordner.json – von FotoKit 2.7.1 im Browser geschrieben (erfundenes Projekt
// 26.0999, 8 Fotos direkt in „Fotos“ → Termin 1 12.08., 4 Fotos in „Fotos/fotos Ka 20.08“ → Termin 2 20.08., je Ordner „Ja“, Doku je Termin).
// Vergleich mit BerichtKit 1.29.2 (mitteilungen.js aus der Git-Historie, 7fcbc0c): ohne Fotoliste mit Unterordnern (Projektzentrale) und mit
// einem Termin genau gleich. node tests/bilddoku-termin.cjs
'use strict';
process.env.TZ = process.env.TZ || 'Europe/Berlin';
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { execFileSync } = require('node:child_process');
const M = require('../mitteilungen.js'), A = require('../anlagen.js'), BM = require('../bericht-mitteilung.js');
const D = require('./daten/mitteilungen.cjs');
const ROOT = path.join(__dirname, '..'), ALT_COMMIT = '7fcbc0c';   // BerichtKit 1.29.2
const altDatei = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bk-1.29.2-')), 'mitteilungen.js');
fs.writeFileSync(altDatei, execFileSync('git', ['-C', ROOT, 'show', ALT_COMMIT + ':mitteilungen.js']));
const MALT = require(altDatei);
const altAnlagen = path.join(path.dirname(altDatei), 'anlagen.js');
fs.writeFileSync(altAnlagen, execFileSync('git', ['-C', ROOT, 'show', ALT_COMMIT + ':anlagen.js']));
const AALT = require(altAnlagen);
let n = 0; const fall = (name, fn) => { fn(); n++; console.log('ok –', name); };

const NR = D.NR.A, O = D.ORDNER.A, SUB = 'fotos Ka 20.08';
const FK = JSON.parse(fs.readFileSync(path.join(__dirname, 'daten', 'fotokit-2.7.1-termin-unterordner.json'), 'utf8'));
const DOKU = { t1: `Bilddokumentation_${NR}_Teststadt_${D.T1}.pdf`, t2: `Bilddokumentation_${NR}_Teststadt_${D.T2}.pdf` };
assert.deepEqual(FK.bilddokus.t2.dateien, [DOKU.t2]); assert.deepEqual(FK.bilddokus.t1.dateien, [DOKU.t1]);
const T = Date.parse('2026-12-02T18:17:52Z');
const direkt = [...Array(8)].map((_, i) => `IMG_20260812_${1000 + i}.jpg`), unter = [...Array(4)].map((_, i) => `${SUB}/IMG_20260820_${2000 + i}.jpg`);
const clone = x => JSON.parse(JSON.stringify(x));
/** Eingaben wie BerichtKit app.js anlagenLesen (bilder = Dateien direkt in „Fotos“, bilderAlle = dazu eine Ebene darunter) */
function eingabe(o = {}) {
  const d = o.direkt || direkt, u = o.unter || unter, pdfs = o.pdfs || [DOKU.t1, DOKU.t2];
  const bilder = [...d, ...pdfs].map(name => ({ name }));
  return { pj: o.pj || D.pj('A'), fotos: pdfs.map(name => ({ name, t: T })), plaene: [], labor: [], fk: o.fk || FK, bk: [], ordnerName: O, projektNr: NR, mitteilungen: [], protokoll: '',
    bilder, ...(o.ohneAlle ? {} : { bilderAlle: [...bilder, ...u.map(name => ({ name }))] }), projekt: o.pj || D.pj('A') };
}
const wahl = (mt, e, Mod = M) => {
  const pj = e.pj, m = BM.bestimmen({ pj, link: mt, word: [], aufgaben: [] });
  const r = BM.anlagenWahl(m, e, A);
  const b = Mod.bilddokuJeMitteilung(m.m, m.l, e, A, { fund: true });
  // wie app.js: erkennen() mit der Wahl je Mitteilung, dann zusammenstellen() (Haken und Hinweise der Anlagen-Liste)
  const z = A.zusammenstellen({ profil: 'brand', pruefberichte: [{ nr: 'AR-1', pdf: 'Laborergebnisse/AR-1.pdf' }], labor: 'Labor', gefunden: A.erkennen({ ...e, wahl: r.wahl }) });
  const zeile = z.zeilen.find(x => x.art === 'bilddoku');
  return { fund: r.wahl.bilddoku, an: !!(zeile && zeile.an), hinweise: [...r.hinweise, ...z.hinweise].filter(h => /Bilddok/.test(h)), zeilen: b, dateien: z.liste.flatMap(x => x.dateien) };
};
const aktuell = (r, doku) => { assert.ok(r.fund, 'Fund'); assert.deepEqual(r.fund.dateien, ['Fotos/' + doku]); assert.equal(r.fund.veraltet, false, r.fund.grund); assert.deepEqual(r.hinweise, []);
  assert.ok(r.an, 'angehakt'); assert.ok(r.dateien.includes('Fotos/' + doku), 'in der Liste (Übergabe)'); };
const veraltet = (r, re) => { assert.ok(r.fund); assert.equal(r.fund.veraltet, true); assert.match(r.fund.grund, re); assert.ok(!r.an, 'nicht angehakt');
  assert.ok(r.hinweise.some(h => /^Bilddokumentation veraltet/.test(h) && /nicht im Bericht/.test(h)), r.hinweise.join(' | ')); };

fall('Nachgestellter Fall (FotoKit 2.7.1, Termin 2 im Unterordner): Doku Termin 2 und Termin 1 aktuell, angehakt (vorher „veraltet … nicht mehr in „Fotos““)', () => {
  aktuell(wahl('m2', eingabe()), DOKU.t2);
  aktuell(wahl('m1', eingabe()), DOKU.t1);
  // Gegenprobe: BerichtKit 1.29.2 meldete genau den Fehler
  const alt = MALT.bilddokuJeMitteilung(BM.bestimmen({ pj: D.pj('A'), link: 'm2', word: [], aufgaben: [] }).m, M.liste(D.pj('A'), [], []), eingabe(), A, { fund: true });
  assert.equal(alt[0].fund.veraltet, true); assert.match(alt[0].fund.grund, /nicht mehr in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2000\.jpg“/);
});
fall('Termin-2-Ordner: Foto dazu, Foto weg, Foto umbenannt → Doku Termin 2 veraltet; Termin 1 bleibt aktuell', () => {
  let r = wahl('m2', eingabe({ unter: [...unter, `${SUB}/IMG_20260820_2009.jpg`] }));
  veraltet(r, /seit der PDF neu in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2009\.jpg“/);
  aktuell(wahl('m1', eingabe({ unter: [...unter, `${SUB}/IMG_20260820_2009.jpg`] })), DOKU.t1);
  veraltet(wahl('m2', eingabe({ unter: unter.slice(0, 3) })), /seit der PDF nicht mehr in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2003\.jpg“/);
  veraltet(wahl('m2', eingabe({ unter: [...unter.slice(0, 3), `${SUB}/IMG_20260820_2003b.jpg`] })), /neu in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2003b\.jpg“; seit der PDF nicht mehr in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2003\.jpg“/);
});
fall('Foto eines anderen Termins dazu → nicht veraltet (Termin 1 direkt in „Fotos“ für Doku 2; Termin 2 im Ordner für Doku 1); eigener Termin → veraltet', () => {
  const e = eingabe({ direkt: [...direkt, 'IMG_20260812_1009.jpg'] });
  aktuell(wahl('m2', e), DOKU.t2);
  veraltet(wahl('m1', e), /neu in „Fotos“: „IMG_20260812_1009\.jpg“/);
});
fall('Zuordnung nur gelesen, wie FotoKit: Ordner ohne Termin zählt zu keinem; Ordner umgehängt → beide veraltet; eigener Termin je Foto (bilder[…].termin); entfernter Termin', () => {
  // neuer Ordner, in FotoKit noch nicht zugeordnet (gelb) – gehört zu keinem Termin
  const neu = eingabe({ unter: [...unter, 'fotos Ka 21.08/IMG_1.jpg'] });
  aktuell(wahl('m2', neu), DOKU.t2); aktuell(wahl('m1', neu), DOKU.t1);
  // Ordner von Termin 2 nach der PDF an Termin 1 gehängt
  const fk = clone(FK); fk.ordnerTermine[SUB].termin = 't1';
  veraltet(wahl('m2', eingabe({ fk })), /nicht mehr in „Fotos“/); veraltet(wahl('m1', eingabe({ fk })), /neu in „Fotos“: „fotos Ka 20\.08\//);
  // Foto direkt in „Fotos“ mit eigenem Termin (FotoKit: Herkunft-Frage beantwortet) → zählt zu diesem Termin
  const fk2 = clone(FK); fk2.bilder['IMG_20260812_1009.jpg'] = { termin: 't2' };
  const e2 = eingabe({ fk: fk2, direkt: [...direkt, 'IMG_20260812_1009.jpg'] });
  veraltet(wahl('m2', e2), /neu in „Fotos“: „IMG_20260812_1009\.jpg“/); aktuell(wahl('m1', e2), DOKU.t1);
  // eigener Termin, den es nicht (mehr) gibt → zu keinem Termin (wie FotoKit terminVon)
  const fk3 = clone(FK); fk3.bilder['IMG_20260812_1009.jpg'] = { termin: 't7' };
  const e3 = eingabe({ fk: fk3, direkt: [...direkt, 'IMG_20260812_1009.jpg'] });
  aktuell(wahl('m2', e3), DOKU.t2); aktuell(wahl('m1', e3), DOKU.t1);
});
fall('Unterordner nicht lesbar (fehlt in der Liste) → Doku Termin 2 veraltet, nie still aktuell; „Fotos“ nicht lesbar → Stand nicht geprüft wie bisher', () => {
  veraltet(wahl('m2', eingabe({ unter: [] })), /nicht mehr in „Fotos“/);
  const e = eingabe(); e.bilder = null; e.bilderAlle = null;
  const alt = MALT.bilddokuJeMitteilung(BM.bestimmen({ pj: D.pj('A'), link: 'm2', word: [], aufgaben: [] }).m, M.liste(D.pj('A'), [], []), e, A, { fund: true });
  assert.deepEqual(wahl('m2', e).zeilen, alt);
});
fall('FotoKit „Doku geändert“ je Termin gilt weiter (dokuGeaendertJe nach erstellt → veraltet, auch mit passender Fotoliste)', () => {
  const fk = clone(FK); fk.dokuGeaendertJe.t2 = '2026-12-02T18:30:00.000Z';
  veraltet(wahl('m2', eingabe({ fk })), /nach dem Erstellen in FotoKit geändert/); aktuell(wahl('m1', eingabe({ fk })), DOKU.t1);
});
fall('Bilddoku „alle Termine“ mit Unterordnern: alle Fotos zählen (aktuell; ein Foto dazu → veraltet)', () => {
  const ALLE = `Bilddokumentation_${NR}_Teststadt_alle Termine.pdf`, fk = clone(FK);
  fk.bilddokus.alle = { dateien: [ALLE], erstellt: '2026-12-02T18:17:52.000Z', anlage: 'Anlage 2', version: '2.7.1', bestand: [...direkt, ...unter], termine: [] };
  const pj = D.pj('A'); pj.weitereMitteilungen = [{ id: 'm1', nr: 1, termine: ['t1', 't2'], auftraege: ['a1', 'a2'] }]; pj.mitteilungZaehler = 1;
  const e = eingabe({ fk, pj, pdfs: [DOKU.t1, DOKU.t2, ALLE] });
  aktuell(wahl('m1', e), ALLE);
  veraltet(wahl('m1', { ...e, bilderAlle: [...e.bilderAlle, { name: `${SUB}/IMG_20260820_2009.jpg` }] }), /neu in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2009\.jpg“/);
});
/** Projekt A, in dem Termin 2 wieder entfernt wurde (ein Termin; beide Mitteilungen beziehen sich auf Termin 1) */
function EIN() { const pj = D.pj('A'); delete pj.weitereOrtstermine; pj.weitereMitteilungen = [{ id: 'm1', nr: 1, termine: ['t1'], auftraege: ['a1'] }, { id: 'm2', nr: 2, termine: ['t1'], auftraege: ['a2'] }]; return pj; }
fall('Von zwei Terminen zurück auf einen (Dokus je Termin gemerkt): alle Fotos zählen zu Termin 1, wie in FotoKit', () => {
  const ein = EIN();
  // (a) Doku Termin 1 danach neu erstellt – FotoKit nennt im bestand auch die Unterordner-Fotos: aktuell (bis 1.29.2 „veraltet“)
  const neu = clone(FK); neu.bilddokus.t1.bestand = [...direkt, ...unter];
  aktuell(wahl('m1', eingabe({ pj: ein, fk: neu })), DOKU.t1);
  veraltet(wahl('m1', eingabe({ pj: ein, fk: neu, unter: [...unter, `${SUB}/IMG_20260820_2009.jpg`] })), /neu in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2009\.jpg“/);
  veraltet(wahl('m1', eingabe({ pj: ein, fk: neu, unter: unter.slice(0, 3) })), /nicht mehr in „Fotos“/);
  // (b) alte Doku Termin 1 aus der Zeit mit zwei Terminen (nur die Fotos direkt in „Fotos“): ihr fehlen die Unterordner-Fotos → veraltet
  //     (bis 1.29.2 „aktuell“, bis FotoKit wieder gespeichert hatte)
  veraltet(wahl('m1', eingabe({ pj: ein })), /neu in „Fotos“: „fotos Ka 20\.08\//);
});
fall('Byte-gleich mit 1.29.2: Projektzentrale (ohne Fotoliste, auch mit nur noch einem Termin), Bilddoku ohne Termin (ein und zwei Termine)', () => {
  const gleich = (e, mt, was) => {
    const pj = e.pj, m = BM.bestimmen({ pj, link: mt, word: [], aufgaben: [] }), l = M.liste(pj, [], []);
    for (const o of [null, { fund: true }]) assert.equal(JSON.stringify(M.bilddokuJeMitteilung(m.m, l, e, A, o)), JSON.stringify(MALT.bilddokuJeMitteilung(m.m, l, e, A, o)), was + (o ? ' (mit Fund)' : ''));
    assert.equal(JSON.stringify([...M.anlagenListen(l, e, A)]), JSON.stringify([...MALT.anlagenListen(l, e, A)]), was + ' (anlagenListen)');
  };
  // Projektzentrale: kein „bilder“, kein „bilderAlle“
  const pz = eingabe({ ohneAlle: true }); delete pz.bilder; delete pz.projekt;
  for (const mt of ['m1', 'm2']) gleich(pz, mt, 'Projektzentrale ' + mt);
  // Projekt mit nur noch einem Termin: die Projektzentrale (ohne Fotoliste) rechnet wie bisher
  const ein = EIN();
  const pzEin = eingabe({ pj: ein, ohneAlle: true }); delete pzEin.bilder; delete pzEin.projekt;
  for (const mt of ['m1', 'm2']) gleich(pzEin, mt, 'Projektzentrale, ein Termin ' + mt);
  // Bilddoku ohne Termin (FotoKit bis 2.6, nur „bilddoku“) mit Unterordnern
  const alt = { app: 'Bildumbenenner', format: 1, version: '2.6.0', projekt: FK.projekt, bilder: {}, bilddoku: { dateien: [DOKU.t1], erstellt: '2026-12-02T18:17:51.034Z', anlage: 'Anlage 2', version: '2.6.0', bestand: direkt }, dokuGeaendert: '2026-12-02T18:17:50.808Z' };
  for (const mt of ['m1', 'm2']) gleich(eingabe({ fk: alt }), mt, 'ohne bilddokus ' + mt);
  for (const mt of ['m1', 'm2']) gleich(eingabe({ fk: alt, pj: ein }), mt, 'ohne bilddokus, ein Termin ' + mt);   // Projekt, das nie mehrere Termine hatte
  // erkennen() ohne Mitteilungs-Ebene nimmt bilderAlle gar nicht (anlagen.js unverändert)
  // ab 1.31.0 nur ohne Anlagen-Nummern in verweisSatz und ohne die Hinweise zur Anlagen-Nr. der Bilddokumentation geändert – erkennen() gleich
  // ab 1.39.0 nimmt bilddokuFinden() auch zwei vermerkte PDFs (normale Fotos, Asbest-Fotos) – alles andere im Text gleich, mit einer Bilddoku gleiches Ergebnis
  const FN = 'function bilddokuFinden(', ohneFinden = t => {   // alles vor zusammenstellen(), ohne den Rumpf von bilddokuFinden()
    const a = t.slice(0, t.indexOf('function zusammenstellen(')), von = a.indexOf(FN), bis = a.indexOf('\n}\n', von);
    assert.ok(von > 0 && bis > von, 'bilddokuFinden() gefunden');
    return a.slice(0, von) + a.slice(bis);
  };
  const neu = fs.readFileSync(path.join(ROOT, 'anlagen.js'), 'utf8');
  assert.equal(ohneFinden(neu), ohneFinden(fs.readFileSync(altAnlagen, 'utf8')), 'anlagen.js bis zusammenstellen() unverändert (außer bilddokuFinden)');
  assert.doesNotMatch(neu, /bilderAlle/);
  const doku = (dateien, mehr) => ({ ...alt, bilddoku: { ...alt.bilddoku, dateien, ...mehr } }), teile = [1, 2].map(i => DOKU.t1.replace('.pdf', ` - Teil ${i} von 2.pdf`));
  const faelle = [
    ['eine PDF, vermerkt', {}], ['zwei PDFs, eine vermerkt', { pdfs: [DOKU.t1, DOKU.t2], fk: alt }], ['nichts vermerkt', { fk: null }], ['vermerkte PDF fehlt', { pdfs: [DOKU.t2], fk: alt }],
    ['geteilt', { pdfs: teile, fk: doku(teile) }], ['Teil fehlt', { pdfs: teile.slice(0, 1), fk: doku(teile.slice(0, 1)) }], ['Teil fehlt, nicht vermerkt', { pdfs: teile.slice(1), fk: null }],
    ['Foto dazu', { fk: alt, direkt: [...direkt, 'IMG_neu.jpg'] }], ['Inhalt geändert', { fk: { ...alt, dokuGeaendert: '2026-12-03T08:00:00Z' } }], ['ohne Projektnummer', { pdfs: ['Bilddokumentation.pdf'], fk: null }],
  ];
  for (const [was, o] of faelle) {
    const e = { ...eingabe({ pdfs: [DOKU.t1], fk: alt, ...o }), pj: ein, projekt: ein, ...('fk' in o ? { fk: o.fk } : {}) };
    const mit = X => X.erkennen(e);
    assert.ok(mit(A).bilddoku, was + ': Bilddoku gefunden');
    assert.deepEqual(mit(A), mit(AALT), 'erkennen() wie 1.29.2: ' + was);
  }
});
fall('bilderJeTermin: Liste genau nach FotoKits Zuordnung', () => {
  const e = eingabe();
  assert.deepEqual(M.bilderJeTermin('t2', e, FK).map(f => f.name), unter);
  assert.deepEqual(M.bilderJeTermin('t1', e, FK).map(f => f.name), [...direkt, DOKU.t1, DOKU.t2], 'Dateien direkt in „Fotos“ nach ordnerTermine[""] (PDFs filtert anlagen.js)');
  assert.equal(M.bilderJeTermin('alle', e, FK).length, e.bilderAlle.length);
  const e1 = eingabe({ ohneAlle: true }); assert.equal(M.bilderJeTermin('t2', e1, FK), e1.bilder, 'ohne bilderAlle: e.bilder');
  const ein = D.pj('A'); delete ein.weitereOrtstermine; const e2 = eingabe({ pj: ein }); assert.deepEqual(M.bilderJeTermin('t1', e2, FK), e2.bilderAlle, 'ein Termin: alle Fotos');
  const e3 = eingabe({ pj: ein, ohneAlle: true }); assert.equal(M.bilderJeTermin('t1', e3, FK), e3.bilder, 'ein Termin ohne bilderAlle: e.bilder');
  const fk = clone(FK); fk.ordnerTermine = Object.create({ [SUB]: { termin: 't2' } });   // nur eigene Felder zählen
  assert.deepEqual(M.bilderJeTermin('t2', e, fk).map(f => f.name), []);
});
console.log(`${n} Fälle ok`);
