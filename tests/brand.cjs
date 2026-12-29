// Brandbericht, Schritt 3 (Gerüst), 4 (Befund 5.2–5.7) und 5 (Freitext, Fotos) – node tests/brand.cjs: Regeln aus dem Doc „Textbausteine Brand-Sanierungsvorschlag“ und den
// Entscheidungen in „berichtkit-brand-befunde-mitteilungen.md“ an erfundenen Daten (tests/daten/brand.cjs). Der ganze Bericht ist
// zusätzlich im Golden-Test festgeschrieben (tests/brand-golden.cjs); hier stehen die einzelnen Regeln, damit klar ist, was gewollt ist.
const assert = require('node:assert/strict');
const T = require('../bericht-text.js'), BR = require('../bericht-brand.js'), L = require('../bericht-luecken.js'), A = require('../anlagen.js');
const B = require('./daten/beispiel.cjs'), D = require('./daten/brand.cjs');
let n = 0; const fall = (name, fn) => { fn(); n++; console.log('ok –', name); };
const modell = (f, o = {}) => T.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...f, ...o });
const abschnitt = (m, nr) => m.abschnitte.find(a => a.titel.startsWith(nr + '.'));
const text = (m, nr) => abschnitt(m, nr).inhalt.map(x => T.text(x.runs)).join('\n');
const F = D.faelle;
const mitForm = (f, brand = {}, o = {}) => ({ ...f, form: { ...f.form, ...o, brand: { ...f.form.brand, ...brand } } });

fall('Berichtsart brand: bereit ab 1.14.0 (nach Schritt 5) – Speichern in „Mitteilungen“ ohne Sperre „noch im Aufbau“', () => {
  assert.deepEqual(T.BERICHTSARTEN.map(a => [a.art, a.bereit, a.modul]), [['asbest', true, true], ['brand', true, true]]);
  const m = modell(F.BR1_voll_Versicherung);
  assert.deepEqual(m.sperren, []);
  assert.equal(m.dateiname, '1._Mitteilung_99.9002.docx');
  assert.deepEqual(m.abschnitte.map(a => a.titel), ['1. Veranlassung', '2. Aufgabenstellung', '3. Ortsbesichtigung', '4. Probenahme', '5. Befund',
    '6. Sanierungsmaßnahmen', '7. Arbeitsschutzmaßnahmen', '8. Zusammenfassung Sanierungsmaßnahmen']);
  // Modul direkt (ohne Fassade) gleich – die Sperre „im Aufbau“ setzte bericht-text.js, solange brand nicht bereit war
  assert.deepEqual(BR.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...F.BR1_voll_Versicherung }).sperren, []);
});

fall('Deckblatt und Kopf: Titel wählbar, keine Betreffzeile, „Schaden vom:“ / „Brandschaden“ (Befunde Nr. 4), Schaden-Nr. mehrzeilig', () => {
  const m = modell(F.BR1_voll_Versicherung);
  assert.equal(m.deckblatt.titel, 'Sanierungsvorschlag vom 27.10.2026');
  assert.deepEqual(m.deckblatt.betreff, ['Schaden vom:', '\t', '12.10.2026']);
  assert.deepEqual(m.kopf.map(T.text), ['Sanierungsvorschlag vom 27.10.2026', 'Brandschaden vom 12.10.2026',
    'VN: Muster Hausverwaltung GmbH, Hauptstr. 5, 12345 Musterstadt', 'Risiko: Erdgeschoss links, Brandweg 7, 54321 Beispielstadt']);
  assert.deepEqual(m.deckblatt.felder.map(f => f[0]), ['VN:', 'Risiko:', 'Versicherer:', 'Schaden-Nr.:']);
  const u = modell(F.BR2_nur_PAK_ohne_Versicherung_GB0);
  assert.equal(u.deckblatt.titel, 'Untersuchungsbericht vom 27.10.2026');
  assert.deepEqual(u.deckblatt.betreff, ['Brandschaden']); assert.equal(T.text(u.kopf[1]), 'Brandschaden');
  assert.deepEqual(u.deckblatt.felder.map(f => f[0]), ['Auftraggeber:', 'Schadenort:'], 'ohne Versicherung und ohne Schaden-Nr.: Zeile entfällt');
  const l = modell(F.BR3_Luecken);
  assert.equal(T.text(l.deckblatt.betreff), 'Schaden vom:\t[Schadendatum]'); assert.equal(T.text(l.kopf[1]), 'Brandschaden vom [Schadendatum]');
  assert.deepEqual(l.deckblatt.felder.at(-1), ['Schaden-Nr.:', [{ gap: '[Schaden-Nr.]' }]], 'mit Versicherung fehlt die Schaden-Nr. als Lücke');
  const mehr = modell({ ...F.BR1_voll_Versicherung, pj: D.pj({ schadennummer: '4711 (Inh.)\n4712 (BU); 4713 (Geb.)' }) });
  assert.deepEqual(mehr.deckblatt.felder.at(-1), ['Schaden-Nr.:', ['4711 (Inh.)', '4712 (BU)', '4713 (Geb.)']]);
  const ja = modell(mitForm(F.BR1_voll_Versicherung, { titel: 'Unsinn' }));
  assert.equal(ja.deckblatt.titel, 'Sanierungsvorschlag vom 27.10.2026', 'unbekannter Titel → Vorbelegung');
});

fall('1. Veranlassung: Objektart nach Nutzung, Brandort im Satz, Variante „unbekannt“, Korrosionsabsätze nur mit Chlorid', () => {
  const m = modell(F.BR1_voll_Versicherung);
  assert.equal(T.text(abschnitt(m, 1).inhalt[0].runs), 'Am 12.10.2026 kam es in dem Wohngebäude Brandweg 7, 54321 Beispielstadt (Erdgeschoss links) zu einem Brandschaden.');
  assert.equal(abschnitt(m, 1).inhalt.length, 5, 'mit Chlorid: Satz 1 + vier Absätze');
  const u = modell(F.BR2_nur_PAK_ohne_Versicherung_GB0);
  assert.equal(T.text(abschnitt(u, 1).inhalt[0].runs), 'In dem Bürogebäude Brandweg 7, 54321 Beispielstadt (Erdgeschoss links) kam es zu einem Brandschaden. Der genaue Zeitpunkt des Schadens ist nicht bekannt.');
  assert.equal(abschnitt(u, 1).inhalt.length, 3, 'nur PAK: ohne die beiden Korrosionsabsätze (Befunde Nr. 7)');
  assert.doesNotMatch(text(u, 1), /Korrosionsrisiko besteht|Chlorwasserstoff/);
  for (const [nutzung, art] of [['Gewerbe/Industrie', 'in dem Gewerbeobjekt'], ['Landwirtschaft', 'in dem landwirtschaftlichen Objekt'], ['Öffentlich', 'in dem Objekt'], ['', 'in dem Objekt']])
    assert.match(text(modell({ ...F.BR1_voll_Versicherung, pj: D.pj({ nutzung }) }), 1), new RegExp(`kam es ${art} Brandweg`), nutzung);
  assert.match(text(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF), 1), /^Am 12\.10\.2026 kam es in einer Lagerhalle der Muster Logistik GmbH, Industriestraße 3, 54321 Beispielstadt zu einem Brandschaden\./);
  assert.ok(modell(F.BR3_Luecken).hinweise.some(h => /Nutzung fehlt in der Projektzentrale/.test(h)));
  assert.equal(BR.objektart('Wohnen'), 'in dem Wohngebäude');
});

fall('2. Aufgabenstellung: Umfang aus den Haken, Asbest-Satz, Sanierungskonzept nur beim Sanierungsvorschlag', () => {
  assert.equal(text(modell(F.BR1_voll_Versicherung), 2), 'Am 05.10.2026 wurde unser Büro durch die Beispiel Versicherung AG beauftragt, Art und Ausmaß der Schadstoffbelastung an den Gebäudeoberflächen und an der technischen Einrichtung festzustellen. Zusätzlich waren Materialproben auf Asbest zu untersuchen. Aus den getroffenen Feststellungen ist ein Sanierungskonzept abzuleiten.');
  assert.match(text(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF), 2), /an den Gebäudeoberflächen, an der technischen Einrichtung und an den Warenvorräten festzustellen\. Aus den/);
  assert.equal(text(modell(F.BR2_nur_PAK_ohne_Versicherung_GB0), 2), 'Am 05.10.2026 wurde unser Büro durch die Muster Hausverwaltung GmbH beauftragt, Art und Ausmaß der Schadstoffbelastung an den Gebäudeoberflächen festzustellen.');
  assert.match(text(modell(F.BR3_Luecken), 2), /^Am \[Auftragsdatum\] .* Schadstoffbelastung \[Umfang wählen\] festzustellen\./);
  // Vorbelegung: nur Gebäude
  assert.deepEqual(BR.vorgabe({ nutzung: 'Wohnen' }).umfang, { gebaeude: true, technik: false, waren: false });
  assert.match(text(modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, form: { ...F.BR2_nur_PAK_ohne_Versicherung_GB0.form, brand: {} } }), 2), /an den Gebäudeoberflächen festzustellen\. Aus den getroffenen/);
});

fall('3. Ortsbesichtigung: Anwesende / nur unser Büro / Teilnehmerliste, zweite Person, Ortstermin oder LabelKit-Datum', () => {
  const m = modell(F.BR1_voll_Versicherung);
  assert.equal(text(m, 3), 'Am 14.10.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.\nBei dem Ortstermin waren Herr Muster (VN) und Herr Beispiel (Sanierungsfirma Muster GmbH) sowie Herr Messer und Herr vom Beispiel (Sachverständigenbüro Dr. Heinz Schiffers & Partner) anwesend.');
  assert.match(text(modell(F.BR2_nur_PAK_ohne_Versicherung_GB0), 3), /Bei dem Ortstermin war Herr Messer \(Sachverständigenbüro/);
  assert.match(text(modell(mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { person2: 'Tst' })), 3), /Bei dem Ortstermin waren Herr Messer und Frau Dr\. Test \(Sach/);
  assert.match(text(modell(mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { person2: 'Mes' })), 3), /war Herr Messer \(/, 'zweite Person = Probenehmer zählt einmal');
  assert.match(text(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF), 3), /Die bei dem Ortstermin anwesenden Personen sind der vor Ort erstellten Teilnehmerliste zu entnehmen\.$/);
  assert.match(text(modell(F.BR3_Luecken), 3), /^Am \[Ortstermin\] fand .*\nBei dem Ortstermin waren \[Anwesende eintragen\] sowie Herr Messer/);
  assert.match(text(modell(mitForm(F.BR1_voll_Versicherung, { person2: '' }, { probenehmer: '' })), 3), /sowie \[Probenehmer\] \(Sachverständigenbüro/);
  assert.match(text(modell(mitForm(F.BR1_voll_Versicherung, {}, { probenehmer: '' })), 3), /sowie Herr vom Beispiel \(Sach/, 'ohne Probenehmer: die zweite Person allein');
  // mehrere Probenahmetage ohne Ortstermin
  const zwei = modell({ ...F.BR4_Gewerbe_Teilnehmerliste_ENTWURF, pj: D.pj({ ortstermin: '' }), lk: D.lk({ pak: [[1, '2026-10-15', 'A', 'Wischprobe'], [2, '2026-10-14', 'B', 'Wischprobe']] }) });
  assert.match(text(zwei, 3), /^Am 14\.10\.2026 und am 15\.10\.2026 fanden Besichtigungen der Schadenstelle mit Probenahme statt\./);
  // Ortstermin fehlt → Probenahmedatum aus LabelKit + Hinweis; weicht ab → Hinweis
  const ohne = modell({ ...F.BR1_voll_Versicherung, pj: D.pj({ ortstermin: '' }) });
  assert.match(text(ohne, 3), /^Am 14\.10\.2026 fand/); assert.ok(ohne.hinweise.some(h => /Ortstermin fehlt in der Projektzentrale – in 3\. steht das Probenahmedatum aus LabelKit \(14\.10\.2026\)/.test(h)));
  assert.ok(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF).hinweise.some(h => /Probenahmedatum in LabelKit \(15\.10\.2026\) weicht vom Ortstermin der Projektzentrale \(14\.10\.2026\) ab/.test(h)));
  assert.equal(T.nominativ({ name: 'Ohne Anrede', geschlecht: '', satz: 'Ohne Anrede' }), 'Ohne Anrede');
  assert.equal(T.nominativ({ name: 'Dr. S. Kasper', geschlecht: 'm', satz: 'Herrn Dr. S. Kasper' }), 'Herr Dr. S. Kasper');
  assert.equal(T.nominativ({ name: 'Stefan Cremer', geschlecht: 'm', satz: 'unseren Messtechniker Herrn Cremer' }), 'Herr Cremer', 'eigener Satz im Akkusativ gilt hier nicht');
});

fall('1.26.0: Brandbericht 3. – Probenahmedatum gegen alle Ortstermine, Text „Am … fand“ weiter nur Termin 1, mit einem Termin wie bisher', () => {
  const ZWEI = { ortstermin: '2026-08-12', weitereOrtstermine: [{ id: 't2', datum: '2026-08-20', bezeichnung: 'Nachbeprobung' }], ortsterminZaehler: 2 };
  const mit = (o, pak, chlorid = []) => modell({ ...F.BR1_voll_Versicherung, pj: D.pj(o), lk: D.lk({ pak: pak.map((d, i) => [i + 1, d, 'A', 'Wischprobe']), chlorid: chlorid.map((d, i) => [pak.length + i + 1, d, 'B', 'Wischprobe']) }) });
  const zeile = m => m.hinweise.filter(h => /^Probenahmedatum in LabelKit/.test(h));
  // zwei Termine, alle Daten passen (auch über die Probenarten hinweg) → keine Zeile
  const passt = mit(ZWEI, ['2026-08-12'], ['2026-08-20']);
  assert.deepEqual(zeile(passt), []);
  assert.match(text(passt, 3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\./, 'Text nimmt weiter Termin 1 (Stufe 4)');
  assert.equal(passt.brand.ortstermin, '12.08.2026');
  assert.deepEqual(passt.sperren, []);
  // Basti 28.11.2026: Proben laut LabelKit nur beim zweiten Termin → Termin 1 bleibt im Satz, aber ohne „mit Probenahme“
  const nurZweiter = mit(ZWEI, ['2026-08-20']);
  assert.deepEqual(zeile(nurZweiter), []);
  assert.match(text(nurZweiter, 3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle statt\.\n/);
  assert.match(text(mit(ZWEI, ['2026-08-20', '2026-08-21']), 3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle statt\./, 'auch wenn ein Datum zu keinem Termin passt');
  assert.match(text(mit(ZWEI, []), 3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\./, 'ohne LabelKit-Daten wie bisher');
  // 1.26.1: ohne LabelKit-Datum bei mehreren Terminen nicht still – gelbe Zeile (ohne Datei, Probe ohne Datum); mit einem Termin keine
  const HW = 'Kein Probenahmedatum in LabelKit – bitte in 3. prüfen, ob am ersten Ortstermin (12.08.2026) Proben genommen wurden („mit Probenahme“).';
  assert.ok(mit(ZWEI, []).hinweise.includes(HW));
  assert.ok(modell({ ...F.BR1_voll_Versicherung, pj: D.pj(ZWEI), lk: null }).hinweise.includes(HW), 'ohne LabelKit-Datei');
  assert.ok(modell({ ...F.BR1_voll_Versicherung, pj: D.pj(ZWEI), lk: D.lk({ pak: [[1, '', 'A', 'Wischprobe']] }) }).hinweise.includes(HW), 'Probe ohne Datum');
  assert.deepEqual(mit(ZWEI, []).sperren, [], 'nur Hinweis');
  assert.ok(!mit(ZWEI, ['2026-08-12']).hinweise.includes(HW), 'mit Datum keine Zeile');
  assert.ok(!mit({ ortstermin: '2026-08-12' }, []).hinweise.some(h => /^Kein Probenahmedatum/.test(h)), 'ein Termin wie bisher');
  assert.match(text(mit({ ortstermin: '2026-08-12' }, ['2026-08-20']), 3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt\./, 'ein Termin wie bisher (gelbe Zeile sagt es)');
  assert.match(text(mit({ ...ZWEI, ortstermin: '12.08.2026' }, ['2026-08-20']), 3), /^Am 12\.08\.2026 fand eine Besichtigung der Schadenstelle statt\./, 'Termin 1 im deutschen Format');
  // ein Datum passt zu keinem Termin → nur dieses Datum und alle Termine
  assert.deepEqual(zeile(mit(ZWEI, ['2026-08-12', '2026-08-21'], ['2026-08-20'])),
    ['Probenahmedatum in LabelKit (21.08.2026) passt zu keinem Ortstermin der Projektzentrale (12.08.2026, 20.08.2026) – bitte prüfen.']);
  assert.deepEqual(mit(ZWEI, ['2026-08-21']).sperren, [], 'nur Hinweis');
  // ungültiger oder leerer weiterer Termin wird übergangen
  assert.deepEqual(zeile(mit({ ...ZWEI, weitereOrtstermine: [{ id: 't2', datum: '' }, { id: 't3', datum: '2026-08-20' }], ortsterminZaehler: 3 }, ['2026-08-12', '2026-08-20'])), []);
  assert.deepEqual(zeile(mit({ ...ZWEI, weitereOrtstermine: [{ id: 't2', datum: 'bald' }] }, ['2026-08-12', '2026-08-20'])),
    ['Probenahmedatum in LabelKit (12.08.2026 und 20.08.2026) weicht vom Ortstermin der Projektzentrale (12.08.2026) ab – bitte prüfen.'], 'nur ungültiger weiterer → wie ein Termin');
  // Termin 1 leer, nur Termin 2 (Codex-Review #38): Datum passt → keine Zeile, und „fehlt“ nennt nur das Feld „Ortstermin“ (Termin 1)
  const nurT2 = mit({ ortstermin: '', weitereOrtstermine: [{ id: 't2', datum: '2026-08-20' }], ortsterminZaehler: 2 }, ['2026-08-20']);
  assert.deepEqual(zeile(nurT2), []);
  assert.deepEqual(nurT2.hinweise.filter(h => /fehlt in der Projektzentrale – in 3\./.test(h)),
    ['Der erste Ortstermin (Feld „Ortstermin“) fehlt in der Projektzentrale – in 3. steht das Probenahmedatum aus LabelKit (20.08.2026).']);
  assert.ok(mit({ ortstermin: '' }, ['2026-08-20']).hinweise.includes('Ortstermin fehlt in der Projektzentrale – in 3. steht das Probenahmedatum aus LabelKit (20.08.2026).'), 'ohne jeden Termin wie bisher');
  // ein Termin → wie bisher (alle Daten genannt)
  assert.deepEqual(zeile(mit({ ortstermin: '2026-08-12' }, ['2026-08-12', '2026-08-20'])),
    ['Probenahmedatum in LabelKit (12.08.2026 und 20.08.2026) weicht vom Ortstermin der Projektzentrale (12.08.2026) ab – bitte prüfen.']);
  assert.deepEqual(zeile(mit({ ortstermin: '2026-08-12' }, ['2026-08-12'])), []);
});

fall('4. Probenahme: Absätze je Gruppe, Zahlwort bis zwölf, Einzahl, gemeinsamer Prüfbericht Chlorid/PAK, mehrere Prüfberichte', () => {
  const m = modell(F.BR1_voll_Versicherung), t = text(m, 4).split('\n');
  assert.equal(t[0], 'Zur Messung der Chloridbelastung wurden drei Wischproben entnommen. Die Proben wurden der Eurofins Beispiel-Labor GmbH zur Untersuchung auf Chlorid übergeben.');
  assert.equal(t[1], 'Zur Messung der PAK-Belastung wurden vier Wischproben entnommen und auf die 16 Einzelkomponenten nach EPA (Environmental Protection Agency) untersucht; zusätzlich wird der Summenwert angegeben. Zusätzlich wurde eine Materialprobe entnommen und auf PAK untersucht. Die Analysenergebnisse sind dem Prüfbericht Nr. AR-999-2026-000101-01 zu entnehmen.');
  // Asbest vor KMF (Abweichung von der Doc-Reihenfolge: die Dämmstoffprobe ist erst „entnommen“, dann „zusätzlich untersucht“)
  assert.equal(t[2], 'Zusätzlich wurden drei Materialproben (Fliesenkleber, Putz, Dämmstoff Mineralwolle) entnommen und der Eurofins Beispiel-Labor GmbH zur Untersuchung auf Asbest übergeben. Die Ergebnisse sind im Prüfbericht Nr. AR-999-2026-000102-01 dokumentiert.');
  assert.equal(t[3], 'An einer Materialprobe künstlicher Mineralfaserdämmung wurde zusätzlich untersucht, ob es sich um WHO-Fasern handelt, und der Kanzerogenitätsindex (KI) bestimmt.');
  assert.equal(t[4], 'Zusätzlich wurden zwei Materialproben entnommen und am 20.10.2026 sensorisch auf Brandgeruch geprüft. Das Ergebnis ist in Abschnitt 5.6 dargestellt.', 'ab 1.25.0 Verweis auf 5.x statt auf die Anlage');
  assert.equal(t[5], 'Die Entnahmestellen sind in der Bilddokumentation und im Probenplan dargestellt. Der Probenplan dient ausschließlich der Dokumentation der Entnahmestellen und -flächen. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln.');
  assert.equal(t[6], 'Probe 9 ist in Abbildung 1 dargestellt.', 'Fotos ab 1.14.0: eigener Satz mit Probennummer vor den Abbildungen');
  const l = text(modell(F.BR3_Luecken), 4).split('\n');
  assert.equal(l[0], 'Zur Messung der Chloridbelastung wurde eine Wischprobe entnommen. Die Probe wurde der [Labor] zur Untersuchung auf Chlorid übergeben. Die Analysenergebnisse sind dem Prüfbericht Nr. AR-999-2026-000301-01 zu entnehmen.');
  assert.match(l[1], /Die Analysenergebnisse sind den Prüfberichten Nr\. AR-999-2026-000302-01 und Nr\. AR-999-2026-000303-01 zu entnehmen\.$/);
  assert.equal(l[2], 'Zusätzlich wurde eine Materialprobe entnommen und am [Prüfdatum Brandgeruch] sensorisch auf Brandgeruch geprüft. Das Ergebnis ist in Abschnitt 5.4 dargestellt.');
  assert.equal(l[3], 'Die Entnahmestellen sind in der Bilddokumentation dargestellt.');
  // ab 13 als Ziffer; stornierte zählen nicht
  const viele = Array.from({ length: 13 }, (_, i) => [i + 1, '2026-10-14', 'Raum ' + i, 'Wischprobe']);
  const vm = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ pak: [...viele, [20, '2026-10-14', 'storno', 'Wischprobe', B.STORNO]] }) });
  assert.match(text(vm, 4), /^Zur Messung der PAK-Belastung wurden 13 Wischproben entnommen/);
  // nur Asbest: „Es wurden …“ statt „Zusätzlich …“
  const nurAsb = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ asbest: [[1, '2026-10-14', 'Keller', 'Putz', 'Putze / Spachtelmassen']] }), erg: D.erg([{ nr: 'AR-1', proben: [[1, D.W.kein, 'Asbest']] }]) });
  assert.match(text(nurAsb, 4), /^Es wurde eine Materialprobe \(Putz\) entnommen und der .* Das Ergebnis ist im Prüfbericht Nr\. AR-1 dokumentiert\.\nDie Entnahmestelle ist in der Bilddokumentation/);
  // keine Proben: Lücke + Hinweis
  const leer = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({}), erg: D.erg([]) });
  assert.equal(text(leer, 4), '[Probenahme beschreiben]'); assert.ok(leer.hinweise.some(h => /Keine Proben/.test(h)));
  // Chlorid-Proben ohne Prüfbericht: Lücke + Hinweis; Chlorid-Materialprobe im Chlorid-Absatz, Sonstige ohne Parameter: Lücke
  const ohneB = modell({ ...F.BR1_voll_Versicherung, erg: D.erg([]), lk: D.lk({ chlorid: [[1, '2026-10-14', 'EG', 'Wischprobe'], [2, '2026-10-14', 'EG', 'Material']], sonstige: [[3, '2026-10-14', 'EG', 'Material']] }) });
  const o = text(ohneB, 4).split('\n');
  assert.equal(o[0], 'Zur Messung der Chloridbelastung wurde eine Wischprobe entnommen. Zusätzlich wurde eine Materialprobe entnommen. Die Proben wurden der Eurofins Beispiel-Labor GmbH zur Untersuchung auf Chlorid übergeben. Die Analysenergebnisse sind dem Prüfbericht Nr. [Prüfbericht-Nr.] zu entnehmen.');
  assert.equal(o[1], 'Zusätzlich wurde eine weitere Probe entnommen und auf [Untersuchungsparameter] untersucht. Die Analysenergebnisse sind dem Prüfbericht Nr. [Prüfbericht-Nr.] zu entnehmen.');
  for (const re of [/Chlorid: noch kein Prüfbericht/, /Weitere Proben \(LabelKit „Sonstige“\): noch kein Prüfbericht/, /Untersuchungsparameter fehlt/]) assert.ok(ohneB.hinweise.some(h => re.test(h)), String(re));
  assert.ok(!ohneB.hinweise.some(h => /noch nicht berücksichtigt/.test(h)), 'Chlorid-Material und Sonstige stehen jetzt im Text');
  // Chlorid-Bohrmehl (LabelKit „Sonstige“ mit Haken „Chlorid-Bohrmehl“) und Materialprobe; ohne Wischprobe beginnt der Absatz mit ihnen
  const bm = text(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen), 4).split('\n')[0];
  assert.match(bm, /^Zur Messung der Chloridbelastung wurden fünf Wischproben entnommen\. Zusätzlich wurden eine Materialprobe und zwei Bohrmehlproben entnommen\. Die Proben wurden/);
  const nurBm = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ sonstige: [[1, '2026-10-14', 'Stütze', 'Material (mineralisch)', { notiz: 'Chlorid', tiefe: '0 – 2 mm' }]] }), erg: D.erg([{ nr: 'BM-1', proben: [[1, D.W.clMat('300', 'mg/kg'), 'Sonstige']] }]) });
  assert.match(text(nurBm, 4), /^Zur Messung der Chloridbelastung wurde eine Bohrmehlprobe entnommen\. Die Probe wurde der .* zu entnehmen\./, 'ohne Haken: Tiefe + „Chlorid“ im Parameter = Bohrmehl');
  assert.equal(abschnitt(nurBm, 1).inhalt.length, 5, 'Chlorid-Bohrmehl bringt die Korrosionsabsätze in 1.');
});

fall('Anlagen: Prüfberichte Chlorid, PAK, Asbest/KMF, dann Bilddokumentation, Probenplan – ab 1.25.0 keine Anlage Brandgeruch', () => {
  // BR1 hat Brandgeruch-Proben und eine (frühere) Anlage Brandgeruch der Projektzentrale in „Mitteilungen“ – sie wird nicht mehr Anlage
  const m = modell(F.BR1_voll_Versicherung);
  assert.deepEqual(m.anlagenListe.map(a => [a.nr, a.art]), [[1, 'pruefbericht'], [2, 'pruefbericht'], [3, 'bilddoku'], [4, 'probenplan']]);
  assert.deepEqual(m.anlagenTeile.map(a => T.text(a.zeilen[0])), ['Prüfbericht Nr. AR-999-2026-000101-01', 'Prüfbericht Nr. AR-999-2026-000102-01', 'Bilddokumentation', 'Probenplan']);
  assert.ok(!m.anlagenDateien.some(d => /Brandgeruch/.test(d)));
  assert.ok(!m.anlagenZeilen.some(z => z.art === 'brandgeruch'), 'keine Zeile in der Anlagenliste der Oberfläche');
  // keine Hinweise zur Anlage – weder „nicht gefunden“ (BR3, keine Datei) noch „veraltet“ / falsche Nummer (BR4) – und keine Lücke
  for (const f of [F.BR1_voll_Versicherung, F.BR3_Luecken, F.BR4_Gewerbe_Teilnehmerliste_ENTWURF]) {
    const x = modell(f);
    assert.ok(!x.hinweise.some(h => /Sensorische Prüfung auf Brandgeruch|Brandgeruch-Anlage|PN 98|für die Anlage in LabelKit/.test(h)), x.hinweise.join(' | '));
    assert.ok(!x.luecken.includes('[Anlage-Nr. Brandgeruch]'));
    assert.ok(!Object.keys(x.hinweisAktionen).some(h => /Brandgeruch/.test(h)));
  }
  // eine früher gespeicherte Wahl „Anlage Brandgeruch angehakt“ (bis 1.24.x) ändert nichts
  const an = modell(mitForm(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF, {}, { anlagen: { brandgeruch: { an: true, key: 'egal' } } }));
  assert.deepEqual(an.anlagenListe.map(a => a.art), ['pruefbericht', 'pruefbericht', 'bilddoku', 'probenplan']);
  assert.match(text(an, 4), /Das Ergebnis ist in Abschnitt 5\.4 dargestellt\./);
  assert.doesNotMatch(text(an, 5), /Anlage 5|Einzelbewertungen der Prüfpersonen sind/);
  // die Art gibt es nicht mehr – weder im Asbest- noch im Brandprofil
  assert.equal(A.ARTEN.brandgeruch, undefined); assert.equal(A.brandgeruchFinden, undefined);
  for (const p of Object.values(A.PROFILE)) assert.ok(!p.fest.includes('brandgeruch') && !p.optional.includes('brandgeruch'));
});

fall('Freitext-Schreibweise (bericht-gemeinsam.js freitext): Absätze, „- “ Aufzählung, „## Titel“, [Abb: Datei], **fett**, [Lücke]', () => {
  const G = require('../bericht-gemeinsam.js'), hinweise = [], abb = { n: 4 };
  const fk = { 'a.jpg': { beschreibung: 'EG, Küche' }, 'b.jpg': { beschreibung: '' }, 'c.jpg': { beschreibung: 'OG', aussortiert: true } };
  const b = G.freitext('Erster Absatz mit **fett**.\r\n\n  ## Küche  \n- Punkt eins\n– Punkt zwei\n• drei\n* vier\n[Abb: a.jpg]\n[Abb: b.jpg]\n[abb.: c.jpg | Eigene Unterschrift]\n[Abb: x.jpg]\nText mit [Wert eintragen] und [klein] Klammern.\n##\n-\n- \n**in der [Raum eintragen]** Ende',
    { abb, fotoKit: fk, hinweise, feld: '5.1' });
  assert.deepEqual(b.map(x => x.t), ['p', 'h2', 'li', 'li', 'li', 'li', 'fig', 'fig', 'fig', 'fig', 'p', 'p'], 'leere Punkte „-“ entfallen');
  assert.deepEqual(b[0].runs, ['Erster Absatz mit ', { b: 'fett' }, '.']);
  assert.deepEqual(b[1], { t: 'h2', stufe: 2, runs: ['Küche'] }, '„## Titel“ = Zwischentitel ohne Nummer');
  assert.deepEqual(b.slice(2, 6).map(x => T.text(x.runs)), ['Punkt eins', 'Punkt zwei', 'drei', 'vier']);
  assert.deepEqual(b[6], { t: 'fig', label: 'foto:a.jpg', datei: 'a.jpg', caption: 'Abb. 5: EG, Küche' }, 'Abbildungen zählen weiter (abb.n)');
  assert.deepEqual(b[7].caption, ['Abb. 6: ', { gap: '[Bildunterschrift ergänzen]' }], 'ohne Beschreibung → Lücke');
  assert.equal(b[8].caption, 'Abb. 7: Eigene Unterschrift', '„[Abb.: Datei | Text]“ – eigene Bildunterschrift, auch kleingeschrieben');
  assert.deepEqual(b[9].caption, ['Abb. 8: ', { gap: '[Bildunterschrift ergänzen]' }]);
  assert.equal(abb.n, 8);
  assert.deepEqual(b[10].runs, ['Text mit ', { gap: '[Wert eintragen]' }, ' und [klein] Klammern.'], 'nur [Großbuchstabe …] wird Lücke (Muster der Projektzentrale)');
  assert.deepEqual(b[11].runs, [{ b: 'in der ' }, { gap: '[Raum eintragen]', b: true }, ' Ende'], 'Lücke im Fetten bleibt eine Lücke (Review)');
  // Bildunterschrift aus FotoKit mit „[Großbuchstabe …]“ → Lücke (sonst fände die Projektzentrale eine Lücke ohne Gelb/Kommentar)
  assert.deepEqual(G.freitext('[Abb: k.jpg]', { fotoKit: { 'k.jpg': { beschreibung: 'Küche [Brandraum]' } } })[0].caption, ['Abb. 1: ', 'Küche ', { gap: '[Brandraum]' }]);
  // selbst geschriebene Lücken → Feld (lueckenFelder), nicht „in Word“
  const lf = {}; G.freitext('A [Zustand prüfen]\n[Abb: zz.jpg]', { fotoKit: {}, feld: '5.1', feldId: '#fbSchadenbild', lueckenFelder: lf });
  assert.deepEqual(lf, { '[Zustand prüfen]': { feld: '#fbSchadenbild', wo: '5.1' } }, '[Bildunterschrift ergänzen] hat ihren eigenen Eintrag');
  assert.deepEqual(L.zuordnen(['[Zustand prüfen]'], 'brand', lf)[0], { luecke: '[Zustand prüfen]', feld: '#fbSchadenbild', ziel: '#fbSchadenbild',
    wo: 'Befund & Texte › 5.1 (selbst eingetragene Lücke – im Feld oder in Word ausfüllen)', bekannt: true });
  assert.deepEqual(hinweise, [
    'Foto „b.jpg“ (5.1): keine Beschreibung in FotoKit – dort ergänzen oder im Feld „[Abb: b.jpg | Bildunterschrift]“ schreiben.',
    'Foto „c.jpg“ (5.1) ist in FotoKit aussortiert – trotzdem im Bericht.',
    'Foto „x.jpg“ (5.1) ist in FotoKit nicht bekannt – Dateinamen prüfen.',
    'Foto „x.jpg“ (5.1): keine Beschreibung in FotoKit – dort ergänzen oder im Feld „[Abb: x.jpg | Bildunterschrift]“ schreiben.']);
  assert.deepEqual(G.freitext('  \n\n'), [], 'leer → keine Blöcke (Aufrufer setzt die Lücke)');
  // 8. Zusammenfassung: jede Zeile Aufzählung, „Bereich: Maßnahme“ → fetter Bereich; kein Label bei Satz vor dem Doppelpunkt
  const z = G.freitext('## Gebäude\nKüche: Rückbau\n- Flur: Reinigung\n**Bad:** Fliesen\nNur Text\nDas ist ein ganzer Satz. Danach: nichts\nUhrzeit 10:30 Uhr\nWhg. 2: Reinigung\nz. B. Flur: Reinigung\n**[Bereich]:** Maßnahme', { label: true });
  assert.deepEqual(z.map(x => [x.t, x.runs]), [['h2', ['Gebäude']], ['li', [{ b: 'Küche:' }, ' ', 'Rückbau']], ['li', [{ b: 'Flur:' }, ' ', 'Reinigung']],
    ['li', [{ b: 'Bad:' }, ' Fliesen']], ['li', ['Nur Text']], ['li', ['Das ist ein ganzer Satz. Danach: nichts']], ['li', ['Uhrzeit 10:30 Uhr']],
    ['li', [{ b: 'Whg. 2:' }, ' ', 'Reinigung']], ['li', [{ b: 'z. B. Flur:' }, ' ', 'Reinigung']], ['li', [{ gap: '[Bereich]', b: true }, { b: ':' }, ' Maßnahme']]], 'Abkürzungen bleiben Bereich');
});

fall('5.1 Brandlast und Schadenbild: Freitext mit Fotos; leer oder nur die Vorbelegung „Der Brand ereignete sich “ → Lücke', () => {
  assert.equal(BR.vorgabe({}).schadenbild, 'Der Brand ereignete sich ');
  const m = modell(F.BR1_voll_Versicherung), b = abschnitt(m, 5).inhalt;
  assert.deepEqual(b.slice(0, 9).map(x => x.t), ['h2', 'p', 'h2', 'p', 'fig', 'h2', 'li', 'li', 'h2']);
  assert.equal(T.text(b[8].runs), '5.2 Korrosionsschäden', 'danach weiter mit 5.2');
  assert.equal(T.text(b[1].runs), 'Der Brand ereignete sich in der Küche im Erdgeschoss. Brandlast waren im Wesentlichen die Einbauküche und Kunststoffe der Elektrogeräte.');
  assert.deepEqual(b[4], { t: 'fig', label: 'foto:IMG_0101.jpg', datei: 'IMG_0101.jpg', caption: 'Abb. 2: EG, Küche (Brandraum)' }, 'nach dem Asbestfoto (Abb. 1) in 4.');
  assert.ok(m.luecken.includes('[Zustand des Bodenbelags prüfen]'));
  for (const sb of ['Der Brand ereignete sich ', 'Der Brand ereignete sich', '  ', '']) {
    const l = modell(mitForm(F.BR1_voll_Versicherung, { schadenbild: sb }));
    assert.deepEqual(abschnitt(l, 5).inhalt[1], { t: 'p', runs: [{ gap: '[Brandlast und Schadenbild beschreiben]' }] }, JSON.stringify(sb));
  }
  assert.ok(modell(F.BR2_nur_PAK_ohne_Versicherung_GB0).luecken.includes('[Brandlast und Schadenbild beschreiben]'), 'ohne Eingabe = Vorbelegung → Lücke');
  // Vorbelegung stehen gelassen, darunter nur ein Foto: der halbe Satz wird die Lücke, das Foto bleibt (Review)
  const halb = abschnitt(modell(mitForm(F.BR1_voll_Versicherung, { schadenbild: 'Der Brand ereignete sich \n[Abb: IMG_0101.jpg]' })), 5).inhalt;
  assert.deepEqual(halb[1], { t: 'p', runs: [{ gap: '[Brandlast und Schadenbild beschreiben]' }] }); assert.equal(halb[2].t, 'fig');
  assert.deepEqual(modell(F.BR1_voll_Versicherung).lueckenFelder, { '[Zustand des Bodenbelags prüfen]': { feld: '#fbSchadenbild', wo: '5.1' } });
});

fall('6. Sanierungsmaßnahmen: Einleitungssatz (Befunde-Doc), 6.1–6.3 nach den Umfang-Haken fortlaufend, ein Haken ohne Nummer; Untersuchungsbericht: Schlussfolgerungen', () => {
  const EINL = 'Auf Grundlage der vorliegenden Befunde und der analytischen Untersuchungsergebnisse werden folgende Sanierungsmaßnahmen empfohlen:';
  const m = modell(F.BR1_voll_Versicherung), b = abschnitt(m, 6).inhalt;
  assert.equal(T.text(b[0].runs), EINL);
  assert.deepEqual(b.filter(x => x.t === 'h2' && !x.stufe).map(x => T.text(x.runs)), ['6.1 Gebäude', '6.2 Technische Einrichtung']);
  assert.deepEqual(b.filter(x => x.stufe === 2).map(x => T.text(x.runs)), ['Küche (Brandraum)', 'Flur'], 'Zwischentitel (Räume) ohne Nummer');
  assert.deepEqual(b.find(x => x.t === 'fig').caption, 'Abb. 3: EG, Flur nach der Grobreinigung', 'eigene Bildunterschrift');
  assert.deepEqual(b.at(-1), { t: 'p', runs: [{ gap: '[Sanierungsmaßnahmen technische Einrichtung beschreiben]' }] }, 'leeres Feld → Lücke mit Anweisung');
  // Gebäude + Warenvorräte: 6.1 Gebäude, 6.2 Warenvorräte (Titel fest, Nummern fortlaufend)
  const gw = abschnitt(modell(mitForm(F.BR1_voll_Versicherung, { umfang: { gebaeude: true, technik: false, waren: true }, sanWaren: 'Entsorgung.' })), 6).inhalt;
  assert.deepEqual(gw.filter(x => x.t === 'h2' && !x.stufe).map(x => T.text(x.runs)), ['6.1 Gebäude', '6.2 Warenvorräte']);
  // ein Haken: kein Unterabschnitt, Freitext direkt unter dem Satz
  const eins = modell(mitForm(F.BR1_voll_Versicherung, { umfang: { gebaeude: true, technik: false, waren: false }, sanTechnik: 'steht nicht drin' }));
  assert.ok(!abschnitt(eins, 6).inhalt.some(x => x.t === 'h2' && !x.stufe)); assert.equal(T.text(abschnitt(eins, 6).inhalt[0].runs), EINL);
  assert.equal(abschnitt(eins, 6).inhalt[1].t, 'h2'); assert.equal(abschnitt(eins, 6).inhalt[1].stufe, 2, 'erste Zeile des Freitexts („## Küche“)');
  assert.ok(eins.hinweise.includes('Sanierungsmaßnahmen Technische Einrichtung: Text eingetragen, aber „Technische Einrichtung“ ist unter Umfang nicht angehakt – steht nicht im Bericht.'));
  // kein Haken: Lücke (Umfang fehlt auch in 2.)
  assert.equal(text(modell(F.BR3_Luecken), 6), EINL + '\n[Sanierungsmaßnahmen ergänzen]');
  assert.deepEqual(L.zuordnen(['[Sanierungsmaßnahmen ergänzen]'], 'brand')[0].ziel, '#fbUmfang');
  // drei Haken, 6.1 leer
  assert.equal(text(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF), 6), [EINL, '6.1 Gebäude', '[Sanierungsmaßnahmen Gebäude beschreiben]', '6.2 Technische Einrichtung',
    'Reinigung der Regalanlage.', '6.3 Warenvorräte', 'Regal 3', 'Entsorgung der verrußten Kartonagen', ''].join('\n'));
  // Untersuchungsbericht: „6. Schlussfolgerungen“, ohne Einleitungssatz, ohne 6.x, ohne 8.
  const u = modell(F.BR2_nur_PAK_ohne_Versicherung_GB0);
  assert.equal(abschnitt(u, 6).titel, '6. Schlussfolgerungen'); assert.equal(abschnitt(u, 8), undefined);
  assert.deepEqual(abschnitt(u, 6).inhalt.map(x => [x.t, T.text(x.runs)]), [['p', 'Die PAK-Belastung liegt im Bereich der Hintergrundbelastung.'], ['li', 'Eine Sanierung ist aus chemischer Sicht nicht erforderlich.']]);
  assert.equal(text(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen), 6), '[Schlussfolgerungen ergänzen]');
  const umg = modell(mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { sanGebaeude: 'x', zusammenfassung: 'y' }));
  assert.equal(text(umg, 6).includes('x'), false, 'Sanierungsfelder gelten nur beim Sanierungsvorschlag');
  assert.ok(umg.hinweise.includes('6. Sanierungsmaßnahmen Gebäude und 8. Zusammenfassung: Text eingetragen, gehört aber zum Titel „Sanierungsvorschlag“ – steht nicht im Bericht.'));
  assert.ok(modell(mitForm(F.BR1_voll_Versicherung, { schlussfolgerungen: 'z' })).hinweise.includes('6. Schlussfolgerungen: Text eingetragen, gehört aber zum Titel „Untersuchungsbericht“ – steht nicht im Bericht.'));
});

fall('8. Zusammenfassung Sanierungsmaßnahmen: eigener Abschnitt nach 7., vor der Unterschrift; „Bereich: Maßnahme“ fett, „## Titel“; leer → Lücke', () => {
  const m = modell(F.BR1_voll_Versicherung);
  assert.deepEqual(m.abschnitte.map(a => a.titel).slice(-2), ['7. Arbeitsschutzmaßnahmen', '8. Zusammenfassung Sanierungsmaßnahmen']);
  assert.deepEqual(abschnitt(m, 8).inhalt, [{ t: 'h2', stufe: 2, runs: ['Gebäude'] }, { t: 'li', runs: [{ b: 'Küche (Brandraum):' }, ' ', 'Rückbau der Deckenverkleidung, Feinreinigung, Freimessung'] },
    { t: 'li', runs: [{ b: 'Flur:' }, ' ', 'Feinreinigung'] }, { t: 'h2', stufe: 2, runs: ['Technische Einrichtung'] },
    { t: 'li', runs: [{ b: 'Elektroinstallation Küche:' }, ' ', 'Prüfung durch einen Elektrofachbetrieb'] }]);
  assert.equal(text(modell(F.BR3_Luecken), 8), '[Zusammenfassung der Sanierungsmaßnahmen ergänzen]');
  assert.equal(abschnitt(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen), 8), undefined, 'Untersuchungsbericht ohne 8.');
});

fall('Fotos: Asbest-/KMF-Proben wie im Asbestbericht (in 4., erstes FotoKit-Foto oder eigene Wahl), dann die Fotos der Freitextfelder – Abb. fortlaufend', () => {
  const m = modell(F.BR1_voll_Versicherung), pr = abschnitt(m, 4).inhalt;
  assert.deepEqual(pr.at(-1), { t: 'fig', label: 'P9', datei: 'P9_Fliesenkleber_Kueche.jpg', caption: 'Abb. 1: Fliesenkleber, EG Küche Boden' }, 'ohne Punkt wie die Freitext-Fotos');
  assert.deepEqual(pr.at(-2), { t: 'p', runs: ['Probe 9 ist in Abbildung 1 dargestellt.'] });
  assert.deepEqual(m.abschnitte.flatMap(a => a.inhalt).filter(x => x.t === 'fig').map(x => x.caption.slice(0, 7)), ['Abb. 1:', 'Abb. 2:', 'Abb. 3:']);
  // alle Asbest/KMF-Proben mit Foto: „Die Materialproben sind in den Abbildungen 1 bis 3 dargestellt.“
  const alle = modell(mitForm({ ...F.BR1_voll_Versicherung, fotos: { P9: [{ datei: 'a.jpg' }], P10: [{ datei: 'b.jpg' }], P11: [{ datei: 'c.jpg' }] } }, { schadenbild: '', sanGebaeude: '' }));
  assert.match(text(alle, 4), /Die Proben 9 bis 11 sind in den Abbildungen 1 bis 3 dargestellt\./);
  // eigene Wahl in der Probenliste („kein Foto“) gilt wie im Asbestbericht
  const kein = modell(mitForm(F.BR1_voll_Versicherung, {}, { foto: { P9: '' } }));
  assert.ok(!abschnitt(kein, 4).inhalt.some(x => x.t === 'fig')); assert.equal(abschnitt(kein, 5).inhalt.find(x => x.t === 'fig').caption, 'Abb. 1: EG, Küche (Brandraum)');
  const zwei = modell(mitForm({ ...F.BR1_voll_Versicherung, fotos: { P9: [{ datei: 'a.jpg' }], P11: [{ datei: 'c.jpg' }] } }));
  assert.match(text(zwei, 4), /Die Proben 9 und 11 sind in den Abbildungen 1 und 2 dargestellt\./);
  assert.ok(m.luecken.every(l => !/Foto/.test(l)), 'Fotos selbst sind keine Lücke im Modell ([Foto fehlt] setzt erst Word ein)');
});

fall('7. Arbeitsschutzmaßnahmen: GB 0 eigener Satz, GB 1–3 mit Nummer, übrige Bereiche, TRGS 521 (KMF) und TRGS 519 (Asbest)', () => {
  const BR1 = mitForm(F.BR1_voll_Versicherung, { bereich: '', bereich2: '', gb2: '', zusatz: '' });   // ohne Bereich/Zusatz (eigener Fall unten)
  const t = text(modell(BR1), 7).split('\n');
  assert.equal(t[0], 'Bei Durchführung der oben angegebenen Sanierungsmaßnahmen sind Arbeitsschutzmaßnahmen für den Gefahrenbereich 2 (GB 2) gemäß Richtlinien zur Brandschadensanierung, VdS Schadenverhütung im Gesamtverband der Deutschen Versicherungswirtschaft e. V. (GDV), VdS 2357:2014-06, vorzunehmen.');
  assert.equal(t[1], 'Bei Arbeiten in den übrigen Wohnungen sind keine über den normalen Arbeitsschutz hinausgehenden Maßnahmen notwendig.');
  assert.match(t[2], /^Das Einbaujahr des Dämmstoffs ist nicht bekannt\. .*TRGS 521/);
  assert.match(t[3], /^Bei dem Material „Fliesenkleber“ \(Probe 9\) handelt es sich um ein asbesthaltiges Material\. .*TRGS 519/);
  assert.match(text(modell(mitForm(BR1, {}, { einbau: 'vor1996' })), 7), /Der Dämmstoff wurde vor 1996 eingebaut/);
  const g0 = text(modell(mitForm(BR1, { gb: '0' })), 7).split('\n')[0];
  assert.equal(g0, 'Bei Durchführung der oben angegebenen Sanierungsmaßnahmen sind aus chemischer Sicht keine über die üblichen Arbeitsschutzmaßnahmen hinausgehenden besonderen Schutzmaßnahmen gegen brandbedingte Schadstoffe erforderlich. Die untersuchten Bereiche sind gemäß Richtlinien zur Brandschadensanierung, VdS Schadenverhütung im Gesamtverband der Deutschen Versicherungswirtschaft e. V. (GDV), VdS 2357:2014-06, dem Gefahrenbereich 0 (GB 0) zuzuordnen.');
  assert.doesNotMatch(text(modell(mitForm(BR1, { gb: '0' })), 7), /übrigen/, 'bei GB 0 kein Satz zu den übrigen Bereichen');
  assert.match(text(modell(mitForm(BR1, { gb: '3' })), 7), /für den Gefahrenbereich 3 \(GB 3\) gemäß/);
  assert.match(text(modell(mitForm(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF, { uebrige: true })), 7), /in den übrigen Bereichen sind keine/);
  assert.match(text(modell(F.BR3_Luecken), 7), /für den Gefahrenbereich \[Gefahrenbereich wählen\] gemäß/);
  // Untersuchungsbericht (ohne Sanierungsmaßnahmen): vorläufige Formulierung, bei GB 0 ohne doppeltes „untersuchte Bereiche“
  assert.match(text(modell(F.BR2_nur_PAK_ohne_Versicherung_GB0), 7), /^Bei Sanierungsarbeiten sind aus chemischer Sicht/);
  assert.match(text(modell(mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { gb: '1' })), 7), /^Bei Sanierungsarbeiten in den untersuchten Bereichen sind Arbeitsschutzmaßnahmen für den Gefahrenbereich 1/);
  // Vorbelegung „übrige Wohnungen“ nur bei Nutzung Wohnen
  assert.equal(BR.vorgabe({ nutzung: 'Wohnen' }).uebrige, true); assert.equal(BR.vorgabe({ nutzung: 'Büro' }).uebrige, false);
});

fall('7.: Bereich, zweiter Bereich mit eigenem Gefahrenbereich (Befunde Nr. 10, 26.0517), Zusatz am Ende; fehlende Bereichsangabe → Lücke', () => {
  const t = text(modell(F.BR1_voll_Versicherung), 7).split('\n');
  assert.match(t[0], /^Bei Durchführung der oben angegebenen Sanierungsmaßnahmen im Erdgeschoss sind Arbeitsschutzmaßnahmen für den Gefahrenbereich 2 \(GB 2\) gemäß /);
  assert.match(t[1], /^Bei Durchführung der oben angegebenen Sanierungsmaßnahmen im Obergeschoss sind aus chemischer Sicht keine über die üblichen .* erforderlich\. Die untersuchten Bereiche im Obergeschoss sind gemäß .* dem Gefahrenbereich 0 \(GB 0\) zuzuordnen\.$/,
    'mit Bereich: kein Widerspruch zum ersten Bereich mit GB 2 (Review)');
  assert.equal(t[2], 'Bei Arbeiten in den übrigen Wohnungen sind keine über den normalen Arbeitsschutz hinausgehenden Maßnahmen notwendig.');
  assert.equal(t.at(-1), 'Bei Arbeiten an der Mineralwolldämmung sind zusätzlich die Hinweise der TRGS 521 zu beachten.', 'Zusatz zuletzt, nach TRGS 519');
  assert.deepEqual(abschnitt(modell(F.BR1_voll_Versicherung), 7).inhalt.at(-1).runs, ['Bei Arbeiten an der Mineralwolldämmung sind zusätzlich die Hinweise der ', { b: 'TRGS 521' }, ' zu beachten.']);
  // nur ein Bereich (ohne zweiten): steht im Satz, keine Lücke
  assert.match(text(modell(mitForm(F.BR1_voll_Versicherung, { bereich2: '', gb2: '' })), 7), /^Bei Durchführung der oben angegebenen Sanierungsmaßnahmen im Erdgeschoss sind Arbeitsschutz/);
  // zweiter Gefahrenbereich ohne Bereichsangaben → beide Bereiche als Lücke
  const l = text(modell(F.BR3_Luecken), 7).split('\n');
  assert.match(l[0], /^Bei Durchführung der oben angegebenen Sanierungsmaßnahmen \[Bereich eintragen\] sind Arbeitsschutzmaßnahmen für den Gefahrenbereich \[Gefahrenbereich wählen\] gemäß/);
  assert.match(l[1], /^Bei Durchführung der oben angegebenen Sanierungsmaßnahmen \[Zweiten Bereich eintragen\] sind Arbeitsschutzmaßnahmen für den Gefahrenbereich 1 \(GB 1\) gemäß/);
  // zweiter Bereich ohne GB → Lücke; „übrige“ auch, wenn nur der zweite Bereich GB 1–3 hat
  const ohneGb = text(modell(mitForm(F.BR1_voll_Versicherung, { gb: '0', gb2: '' })), 7).split('\n');
  assert.match(ohneGb[1], /Gefahrenbereich \[Gefahrenbereich zweiter Bereich wählen\] gemäß/);
  assert.match(text(modell(mitForm(F.BR1_voll_Versicherung, { gb: '0', gb2: '1' })), 7), /in den übrigen Wohnungen/);
  // Untersuchungsbericht mit Bereich: „Bei Sanierungsarbeiten im Erdgeschoss …“
  assert.match(text(modell(mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { bereich: 'im Erdgeschoss' })), 7), /^Bei Sanierungsarbeiten im Erdgeschoss sind aus chemischer Sicht.* Die untersuchten Bereiche im Erdgeschoss sind gemäß/);
  assert.match(text(modell(mitForm(F.BR1_voll_Versicherung, { gb: '0', bereich: '' })), 7), /Die untersuchten Bereiche \[Bereich eintragen\] sind gemäß/);
  assert.match(text(modell(mitForm(F.BR5_Gewerbe_Bohrmehl_Tabellen, { bereich: 'im Verkaufsraum' })), 7), /^Bei Sanierungsarbeiten im Verkaufsraum sind Arbeitsschutzmaßnahmen für den Gefahrenbereich 1/);
  // ohne Bereich bleiben die Sätze wie bis 1.13.0 (Runs gleich – kleiner Golden-Diff)
  assert.deepEqual(abschnitt(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF), 7).inhalt[0].runs.length, 2);
});

fall('Asbestproben im Brandbericht: Sperren und Hinweise wie im Asbestbericht (ohne Ergebnis, storniert, fremde LabelKit-Datei)', () => {
  const f = F.BR1_voll_Versicherung;
  const offen = modell({ ...f, lk: { ...f.lk, asbestProben: [...f.lk.asbestProben, { id: 12, _nr: 12, datum: '2026-10-14', z2: 'Keller', z3: 'Kitt', matrix: 'Kitte' }] } });
  assert.ok(offen.sperren.some(s => /^P12: in LabelKit als Asbestprobe erfasst, aber noch kein Ergebnis/.test(s)));
  const st = modell({ ...f, lk: { ...f.lk, asbestProben: f.lk.asbestProben.map(p => p._nr === 9 ? { ...p, ...B.STORNO } : p) } });
  assert.ok(st.hinweise.some(h => /^P9 ist in LabelKit storniert/.test(h))); assert.match(text(st, 4), /wurden zwei Materialproben \(Putz, Dämmstoff Mineralwolle\)/);
  assert.doesNotMatch(text(st, 7), /TRGS 519/, 'stornierte positive Probe bringt keinen TRGS-519-Satz');
  const fremd = modell({ ...f, lk: { ...f.lk, projekt: { nr: '11.1111' } } });
  assert.ok(fremd.sperren.some(s => /gehört zu Projekt 11\.1111/.test(s)));
  // abgewählt (Proben-Liste) zählt nicht
  assert.match(text(modell(mitForm(f, {}, { aus: { P10: false } })), 4), /zwei Materialproben \(Fliesenkleber, Dämmstoff Mineralwolle\)/);
});

fall('Lücke → Feld: jede Lücke des Brandberichts steht in FELDER.brand, Felder gibt es im Formular', () => {
  const fs = require('node:fs'), path = require('node:path');
  const quelle = fs.readFileSync(path.join(__dirname, '..', 'bericht-brand.js'), 'utf8');
  const namen = new Set([...quelle.matchAll(/gap: (?:sanierung \? )?'(\[[^'$]+\])'(?: : '(\[[^'$]+\])')?/g)].flatMap(x => [x[1], x[2]]).filter(Boolean));
  for (const x of quelle.matchAll(/\bL\([^;]*?, '([^']+)'\)/g)) namen.add(`[${x[1]}]`);
  for (const k of ['VN', 'Risiko', 'Versicherer', 'Auftraggeber', 'Schadenort', 'Projektnummer', 'Sachverständige(r)', 'Prüfbericht-Nr.']) namen.add(`[${k}]`);
  assert.ok(namen.size >= 25, `Lücken gefunden (${namen.size})`);
  for (const g of namen) assert.ok(L.eintrag(g, 'brand'), `Lücke ${g} fehlt in FELDER.brand`);
  // Lücken, die jemand selbst in ein Freitextfeld geschrieben hat („[Zustand prüfen]“), haben keinen Eintrag – sie heißen „in Word ausfüllen“
  const G = require('../bericht-gemeinsam.js');
  const eigene = f => new Set(BR.FREITEXT.flatMap(k => G.freitext((f.form.brand || {})[k] || '').flatMap(x => (x.runs || []).filter(r => r && r.gap).map(r => r.gap))));
  for (const [name, f] of Object.entries(F)) for (const g of L.offene(modell(f))) if (!eigene(f).has(g)) assert.ok(L.eintrag(g, 'brand'), `${name}: ${g}`);
  assert.deepEqual(L.zuordnen(['[Zustand des Bodenbelags prüfen]'], 'brand')[0], { luecke: '[Zustand des Bodenbelags prüfen]', feld: '', ziel: '', wo: 'in Word ausfüllen', bekannt: false });
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  for (const e of L.FELDER.brand) for (const id of `${e.feld || ''} ${e.ziel || ''}`.match(/#[\w-]+/g) || []) assert.ok(html.includes(`id="${id.slice(1)}"`), `${id} in index.html`);
  assert.equal(L.zuordnen(['[Gefahrenbereich wählen]'], 'brand')[0].feld, '#fbGb');
  // ab 1.14.0 hat jede Freitext-Lücke ihr Feld – kein „Formular dafür folgt“ mehr
  assert.ok(!L.FELDER.brand.some(e => /folgt/.test(e.wo)), 'kein „Formular dafür folgt“');
  for (const [g, id] of [['[Brandlast und Schadenbild beschreiben]', '#fbSchadenbild'], ['[Sanierungsmaßnahmen Gebäude beschreiben]', '#fbSanGebaeude'],
    ['[Sanierungsmaßnahmen technische Einrichtung beschreiben]', '#fbSanTechnik'], ['[Sanierungsmaßnahmen Warenvorräte beschreiben]', '#fbSanWaren'],
    ['[Schlussfolgerungen ergänzen]', '#fbSchluss'], ['[Bewertung der PAK-Materialproben ergänzen]', '#fbPakMaterial'], ['[Bewertung der Chlorid-Bohrmehlproben ergänzen]', '#fbChloridBohrmehl'], ['[Zusammenfassung der Sanierungsmaßnahmen ergänzen]', '#fbZusammenfassung'],
    ['[Bereich eintragen]', '#fbBereich'], ['[Zweiten Bereich eintragen]', '#fbBereich2'], ['[Gefahrenbereich zweiter Bereich wählen]', '#fbGb2']])
    assert.equal(L.zuordnen([g], 'brand')[0].feld, id, g);
  assert.equal(L.zuordnen(['[Hintergrundreferenz 10 oder 100 µg/m²]'], 'brand')[0].feld, '#fbReferenz');
  for (const g of ['[Bewertung der PAK-Bohrmehlproben ergänzen]', '[Bewertung der weiteren Untersuchungen ergänzen]', '[Schlussfolgerung für nicht eindeutige Ergebnisse ergänzen]'])
    assert.equal(L.zuordnen([g], 'brand')[0].wo, 'in Word ergänzen', g);
});

fall('Prüfberichte erkennen: „Chlorid“ nur als eigener Parameter, stornierte Proben zählen nicht, KMF-Bericht ohne Asbestwerte wird Anlage', () => {
  const f = F.BR2_nur_PAK_ohne_Versicherung_GB0;
  const lhkw = modell({ ...f, erg: D.erg([{ nr: 'LHKW-1', proben: [[3, [{ p: 'Vinylchlorid', r: '< 0,1', u: 'mg/kg' }], 'Sonstige']] }, ...f.erg.berichte.map(b => ({ nr: b.bericht, proben: b.proben.map(p => [+p.label.slice(1), p.werte, p.typ]) }))]) });
  assert.equal(abschnitt(lhkw, 1).inhalt.length, 3, 'Vinylchlorid ist kein Chlorid – keine Korrosionsabsätze');
  assert.deepEqual(lhkw.anlagenListe.filter(a => a.art === 'pruefbericht').map(a => a.titel), ['Prüfbericht']);
  assert.equal(T.text(lhkw.anlagenTeile[0].zeilen[0]), 'Prüfbericht Nr. AR-999-2026-000201-01');
  // Chlorid-Wert nur zu einer stornierten Probe: Bericht ist kein Chlorid-Bericht
  const st = modell({ ...f, lk: D.lk({ pak: [[1, '2026-10-14', 'A', 'Wischprobe']], chlorid: [[2, '2026-10-14', 'B', 'Wischprobe', B.STORNO]] }),
    erg: D.erg([{ nr: 'CL-1', proben: [[2, D.W.cl('9'), 'Chlorid']] }, { nr: 'PAK-1', proben: [[1, D.W.pak('20'), 'PAK']] }]) });
  assert.deepEqual(st.anlagenListe.filter(a => a.art === 'pruefbericht').length, 1); assert.doesNotMatch(text(st, 1), /Korrosionsrisiko besteht/);
  // KMF-Prüfbericht ohne Asbestwerte: eigene Anlage, Verweis im KMF-Absatz
  const kmf = modell({ ...f, lk: D.lk({ pak: [[1, '2026-10-14', 'A', 'Wischprobe']], asbest: [[2, '2026-10-14', 'Dach', 'Dämmstoff Mineralwolle', 'Sonstige']] }),
    erg: D.erg([{ nr: 'PAK-1', proben: [[1, D.W.pak('20'), 'PAK']] }, { nr: 'KMF-1', proben: [[2, [{ p: 'WHO-Fasern', r: 'nachgewiesen', u: '' }, { p: 'Kanzerogenitätsindex KI', r: '30', u: '' }], 'Asbest']] }]) });
  assert.deepEqual(kmf.anlagenTeile.filter(a => /Prüfbericht/.test(T.text(a.zeilen[0]))).map(a => T.text(a.zeilen[0])), ['Prüfbericht Nr. PAK-1', 'Prüfbericht Nr. KMF-1']);
  assert.match(text(kmf, 4), /\nAn einer Materialprobe künstlicher Mineralfaserdämmung wurde untersucht, ob es sich um WHO-Fasern handelt, und der Kanzerogenitätsindex \(KI\) bestimmt\. Das Ergebnis ist im Prüfbericht Nr\. KMF-1 dokumentiert\.\n/);
  assert.match(text(kmf, 7), /TRGS 521/);
});

fall('Ohne Laborproben (nur Brandgeruch / gar keine Proben): keine Platzhalter-Anlage „Prüfbericht“, Nummern ab 1 (Codex, PR #14)', () => {
  const f = F.BR1_voll_Versicherung;
  const nurBg = modell({ ...f, lk: D.lk({ brandgeruch: [[1, 'Sofa', 'Stoff', '+', '+', '+', '+', '+']], bgDatum: '2026-10-20', bgBlind: false }), erg: D.erg([]) });
  assert.deepEqual(nurBg.anlagenListe.map(a => [a.nr, a.art]), [[1, 'bilddoku'], [2, 'probenplan']]);
  assert.ok(!nurBg.luecken.includes('[Prüfbericht-Nr.]')); assert.ok(!nurBg.luecken.includes('[Labor]'));
  assert.equal(text(nurBg, 4), 'Es wurde eine Materialprobe entnommen und am 20.10.2026 sensorisch auf Brandgeruch geprüft. Das Ergebnis ist in Abschnitt 5.2 dargestellt.\nDie Entnahmestelle ist in der Bilddokumentation und im Probenplan dargestellt. Der Probenplan dient ausschließlich der Dokumentation der Entnahmestelle und -fläche. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln.');
  const keine = modell({ ...f, lk: D.lk({}), erg: D.erg([]) });
  assert.deepEqual(keine.anlagenListe.map(a => a.art), ['bilddoku', 'probenplan']);
  // Laborproben ohne Prüfbericht: Platzhalter bleibt (Prüfbericht folgt), wie im Asbestbericht
  const ohneBericht = modell({ ...f, lk: D.lk({ pak: [[1, '2026-10-14', 'A', 'Wischprobe']] }), erg: D.erg([]) });
  assert.equal(T.text(ohneBericht.anlagenTeile[0].zeilen[0]), 'Prüfbericht Nr. [Prüfbericht-Nr.]');
  // Asbestbericht ohne Ergebnisse: Platzhalter wie bisher
  assert.equal(A.zusammenstellen({ profil: 'asbest', pruefberichte: [] }).liste[0].art, 'pruefbericht');
  assert.deepEqual(A.zusammenstellen({ profil: 'brand', pruefberichte: [], ohnePruefbericht: true }).nr, {});
});

/* ---------- Schritt 4: Befund 5.2–5.7 ---------- */
const BW = require('../bericht-bewertung.js');
// Unterabschnitte 5.x = h2 mit Nummer; Zwischentitel aus dem Freitext (stufe 2, ab 1.14.0) zählen nicht
const h2s = m => abschnitt(m, 5).inhalt.filter(x => x.t === 'h2' && !x.stufe).map(x => x.runs[0]);
const absaetze = m => abschnitt(m, 5).inhalt.filter(x => x.t === 'p').map(x => T.text(x.runs));
const tabellen = m => abschnitt(m, 5).inhalt.filter(x => x.t === 'tab');
/** Ergebnistabelle Chlorid/PAK (ab 1.35.0 ohne Spalte „Einordnung“): je Zeile die Spalten sp, dazu 'fett', wenn der Wert hervorgehoben ist */
const erg4 = (tab, sp = [3]) => { assert.equal(tab.kopf.length, 4); (tab.hervor || []).forEach(h => assert.equal(h[1], 3));
  return tab.zeilen.map((z, i) => [...sp.map(k => z[k]), ...((tab.hervor || []).some(h => h[0] === i) ? ['fett'] : [])]); };
const LEG_CL = 'Korrosionschemisch relevante Größenordnung: 5 bis 10 µg/cm²', LEG_FETT = '; Werte darüber sind fett und grau hinterlegt.';
const unterabschnitt = (m, titel) => { const i = abschnitt(m, 5).inhalt; const a = i.findIndex(x => x.t === 'h2' && x.runs[0].endsWith(titel)); if (a < 0) return null;
  const b = i.findIndex((x, j) => j > a && x.t === 'h2' && !x.stufe); return i.slice(a + 1, b < 0 ? undefined : b); };
const utext = (m, titel) => (unterabschnitt(m, titel) || []).filter(x => x.t === 'p').map(x => T.text(x.runs)).join('\n');

fall('5. Befund: 5.1 immer, dann nur, wozu es Ergebnisse gibt – Chlorid, PAK, KMF, Asbest, Brandgeruch, weitere; fortlaufend nummeriert', () => {
  assert.deepEqual(h2s(modell(F.BR1_voll_Versicherung)), ['5.1 Brandlast und Schadenbild', '5.2 Korrosionsschäden', '5.3 Organische Schadstoffe', '5.4 Künstliche Mineralfaserwolle', '5.5 Asbest', '5.6 Sensorische Prüfung auf Brandgeruch']);
  assert.deepEqual(h2s(modell(F.BR2_nur_PAK_ohne_Versicherung_GB0)), ['5.1 Brandlast und Schadenbild', '5.2 Organische Schadstoffe']);
  assert.deepEqual(h2s(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF)), ['5.1 Brandlast und Schadenbild', '5.2 Korrosionsschäden', '5.3 Organische Schadstoffe', '5.4 Sensorische Prüfung auf Brandgeruch', '5.5 Weitere Untersuchungen']);
  // Proben ohne Ergebnis: ab 1.32.0 stehen 5.2/5.3 schon da (fester Text + gelbe Platzhalter), die Nummern bleiben, wenn die Ergebnisse kommen
  assert.deepEqual(h2s(modell({ ...F.BR1_voll_Versicherung, erg: D.erg([]), lk: D.lk({ chlorid: [[1, '2026-10-14', 'EG', 'Wischprobe']], pak: [[2, '2026-10-14', 'EG', 'Wischprobe']] }) })), ['5.1 Brandlast und Schadenbild', '5.2 Korrosionsschäden', '5.3 Organische Schadstoffe']);
  // Tabellennummern laufen über 5. (Chlorid 1, PAK 2, Asbest 3, ab 1.23.0 Brandgeruch 4); ohne Haken Asbest 1, Brandgeruch 2
  const BG_TAB = 'Sensorische Prüfung auf Brandgeruch – Einzelbewertungen der Prüfpersonen';
  assert.deepEqual(tabellen(modell(F.BR1_voll_Versicherung)).map(t => t.caption), ['Tabelle 1: Chlorid-Wischproben', 'Tabelle 2: PAK-Wischproben', 'Tabelle 3: Materialproben und Ergebnisse (Asbest)', 'Tabelle 4: ' + BG_TAB]);
  assert.deepEqual(tabellen(modell(mitForm(F.BR1_voll_Versicherung, { tabellen: false }))).map(t => t.caption), ['Tabelle 1: Materialproben und Ergebnisse (Asbest)', 'Tabelle 2: ' + BG_TAB]);
  assert.equal(BR.vorgabe({}).tabellen, true, 'Haken „Ergebnistabellen“: ab 1.37.0 Vorbelegung an');
});

fall('1.32.0: Chlorid-/PAK-Proben ohne Ergebnis – 5.2/5.3 mit festem Text und Platzhaltern, die sich mit den Ergebnissen füllen', () => {
  const lkBeide = D.lk({ chlorid: [[1, '2026-10-14', 'EG', 'Wischprobe'], [2, '2026-10-14', 'EG', 'Wischprobe']], pak: [[3, '2026-10-14', 'EG', 'Wischprobe']] });
  const m = modell({ ...F.BR1_voll_Versicherung, erg: D.erg([]), lk: lkBeide });
  const cl = utext(m, 'Korrosionsschäden').split('\n');
  assert.match(cl[0], /^Abhängig von Material und Umgebungsbedingungen ist ab Chloridflächenbelastungen/);
  assert.deepEqual(cl.slice(1), ['[Chlorid-Ergebnisse folgen]', '[Abschluss Chlorid folgt mit den Ergebnissen]']);
  const pak = utext(m, 'Organische Schadstoffe').split('\n');
  assert.match(pak[0], /^Schädliche organische Verbindungen/);
  assert.match(pak[1], /^Gemäß Richtlinien zur Brandschadensanierung/);
  assert.match(pak[2], /^Erfahrungsgemäß liegt die Hintergrundbelastung/);
  assert.equal(pak[3], '[PAK-Ergebnisse folgen]');
  assert.match(pak[4], /^Die beim Brand gebildeten organischen Schadstoffe sind adsorptiv/);
  assert.equal(tabellen(m).filter(t => /Chlorid|PAK/.test(t.caption)).length, 0, 'keine leere Ergebnistabelle');
  ['[Chlorid-Ergebnisse folgen]', '[Abschluss Chlorid folgt mit den Ergebnissen]', '[PAK-Ergebnisse folgen]'].forEach(g => assert.ok(m.luecken.includes(g), g + ' zählt bei „Stellen noch offen“'));
  // Hinweis „noch kein Prüfbericht“ bleibt
  assert.ok(m.hinweise.some(h => /^Chlorid: noch kein Prüfbericht/.test(h)) && m.hinweise.some(h => /^PAK: noch kein Prüfbericht/.test(h)));
  // nur Chlorid-Material/Bohrmehl ohne Wischprobe: kein Einleitungssatz zu Flächenbelastungen, nur der Platzhalter, kein Abschluss
  const nurMat = modell({ ...F.BR1_voll_Versicherung, erg: D.erg([]), lk: D.lk({ chlorid: [[1, '2026-10-14', 'EG', 'Putz']] }) });
  assert.equal(utext(nurMat, 'Korrosionsschäden'), '[Chlorid-Ergebnisse folgen]');
  // mit Ergebnissen wie bisher – keine Platzhalter
  const voll = modell(F.BR1_voll_Versicherung);
  assert.ok(!voll.luecken.some(g => /folgen|folgt mit/.test(g)));
});

fall('5.2 Chlorid: fester Text, Spanne, Zähl-Absatz Form B, höchster Wert, Referenzprobe eigener Satz, Tabelle oder Verweis, Abschluss A/B', () => {
  const m = modell(F.BR1_voll_Versicherung), t = utext(m, 'Korrosionsschäden').split('\n');
  assert.match(t[0], /^Abhängig von Material und Umgebungsbedingungen ist ab Chloridflächenbelastungen in der Größenordnung von 5 bis 10 µg\/cm² \(korrosionschemisch relevante Größenordnung nach VdS 2357\)/);
  assert.equal(t[1], 'Die ermittelten Chloridflächenbelastungen liegen zwischen 4,1 und 12,3 µg/cm². Von den zwei Chlorid-Wischproben liegt eine oberhalb der korrosionschemisch relevanten Größenordnung (Probe 1) und eine darunter. Die höchste Belastung wurde mit 12,3 µg/cm² in Probe 1 (EG Küche Brandraum Decke) festgestellt. Die Referenzprobe (Probe 3) ergab < 0,5 µg/cm². Die Ergebnisse sind in Tabelle 1 zusammengefasst.');
  assert.equal(t[2], 'Nach fachgerechter Durchführung der unter 6. angegebenen Sanierungsmaßnahmen ist davon auszugehen, dass die nachgewiesenen Chloridflächenbelastungen unter die korrosionschemisch relevante Größenordnung reduziert werden.');
  const tab = tabellen(m)[0];
  assert.deepEqual(tab.kopf, ['Probe', 'Labor-Nr.', 'Entnahmestelle', 'Chlorid [µg/cm²]']);
  assert.deepEqual(erg4(tab, [0, 3]), [['1', '12,3', 'fett'], ['2', '4,1'], ['3 (Referenz)', '< 0,5']]); assert.equal(tab.legende, LEG_CL + LEG_FETT);
  assert.equal(tab.spalten.reduce((a, b) => a + b), 9070); assert.deepEqual(tab.ohneUmbruch, [1]);
  // ohne Haken: Verweis auf den Prüfbericht mit Anlage
  assert.match(utext(modell(mitForm(F.BR1_voll_Versicherung, { tabellen: false })), 'Korrosionsschäden'), /Die Referenzprobe \(Probe 3\) ergab < 0,5 µg\/cm²\. Die Einzelergebnisse sind dem Prüfbericht zu entnehmen\.\n/);
  // mg/m² (älterer Bericht): im Bericht in µg/cm² (Komma verschoben, ab 1.22.0), Einordnung mit dem Rohwert; drei Gruppen, „in diesem Bereich“, < BG-Satz, ab 1.24.0 ohne Vermerk
  const g = modell(F.BR5_Gewerbe_Bohrmehl_Tabellen), gt = utext(g, 'Korrosionsschäden').split('\n');
  assert.equal(gt[1], 'Die oberhalb der Bestimmungsgrenze ermittelten Chloridflächenbelastungen liegen zwischen 2 und 15 µg/cm². Von den fünf Chlorid-Wischproben liegt eine oberhalb der korrosionschemisch relevanten Größenordnung (Probe 1), zwei in diesem Bereich (Proben 2 und 3) und zwei darunter. Die höchste Belastung wurde mit 15 µg/cm² in Probe 1 (Verkaufsraum Regal 1) festgestellt. Bei Probe 5 lag der Chloridgehalt unterhalb der Bestimmungsgrenze. Die Ergebnisse sind in Tabelle 1 zusammengefasst.');
  assert.deepEqual(erg4(tabellen(g)[0]), [['15', 'fett'], ['7'], ['6'], ['2'], ['< 0,5']], '„im Bereich“ (5–10) ist nicht hervorgehoben');
  assert.equal(tabellen(g)[0].kopf[3], 'Chlorid [µg/cm²]');
  // Untersuchungsbericht: Abschluss B ohne „unter 6. angegebenen Sanierungsmaßnahmen“ (vorläufig wie 7.)
  assert.equal(gt[gt.length - 1], 'Nach fachgerechter Durchführung von Sanierungsarbeiten ist davon auszugehen, dass die nachgewiesenen Chloridflächenbelastungen unter die korrosionschemisch relevante Größenordnung reduziert werden.');
  // Material- und Bohrmehlproben: Werte im Satz (mit Tiefe), Bewertung als Lücke, vor dem Abschluss
  assert.equal(gt[2], 'Zusätzlich wurde an der Materialprobe (Probe 6, Verkaufsraum Kassenband) ein Chloridgehalt von 0,02 M.-% ermittelt. [Bewertung der Chlorid-Materialproben ergänzen]');
  // Bohrmehl ab 1.40.0: ab zwei Proben Tabelle nach Tiefe, Bewertung darunter; abgewählt oder nicht eindeutig → Satz wie bisher
  assert.equal(gt[3], 'Die Chloridgehalte der zwei Bohrmehlproben sind in Tabelle 2 nach Entnahmetiefe zusammengefasst.');
  assert.equal(utext(modell(mitForm(F.BR5_Gewerbe_Bohrmehl_Tabellen, { tabellen: false })), 'Korrosionsschäden').split('\n')[3], 'Zusätzlich wurden an den Bohrmehlproben folgende Chloridgehalte ermittelt: 1.200 mg/kg (Probe 12, Verkaufsraum Stütze, Tiefe 0 – 2 mm) und 450 mg/kg (Probe 13, Verkaufsraum Stütze, Tiefe 2 – 5 mm). [Bewertung der Chlorid-Bohrmehlproben ergänzen]');
  // Abschluss A: alle unterhalb; „Beide“; eine Probe: ein Satz mit Wert und Einordnung
  const unten = c => modell({ ...mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { tabellen: false }), lk: D.lk({ chlorid: c.map((r, i) => [i + 1, '2026-10-14', 'Raum ' + (i + 1), 'Wischprobe']) }),
    erg: D.erg([{ nr: 'CL-1', proben: c.map((r, i) => [i + 1, D.W.cl(r), 'Chlorid']) }]) });
  const a = utext(unten(['1,2', '3']), 'Korrosionsschäden').split('\n');
  assert.equal(a[1], 'Die ermittelten Chloridflächenbelastungen liegen zwischen 1,2 und 3 µg/cm². Beide Chlorid-Wischproben liegen unterhalb der korrosionschemisch relevanten Größenordnung. Die höchste Belastung wurde mit 3 µg/cm² in Probe 2 (Raum 2) festgestellt. Die Einzelergebnisse sind dem Prüfbericht zu entnehmen.');
  assert.equal(a[2], 'Eine korrosionschemisch relevante Chloridbelastung liegt nicht vor.');
  assert.equal(utext(unten(['7,5']), 'Korrosionsschäden').split('\n')[1], 'Die Chlorid-Wischprobe (Probe 1, Raum 1) ergab 7,5 µg/cm² und liegt damit im Bereich der korrosionschemisch relevanten Größenordnung. Die Einzelergebnisse sind dem Prüfbericht zu entnehmen.');
  const nn = utext(unten(['< 0,5', 'n. n.', '< 0,5']), 'Korrosionsschäden').split('\n')[1];
  assert.equal(nn, 'Alle drei Chlorid-Wischproben liegen unterhalb der korrosionschemisch relevanten Größenordnung. In keiner der drei Chlorid-Wischproben war Chlorid oberhalb der Bestimmungsgrenze nachweisbar. Die Einzelergebnisse sind dem Prüfbericht zu entnehmen.');
  // im Bereich ohne „oberhalb“ zuerst: Größenordnung ausgeschrieben
  assert.match(utext(unten(['6', '2']), 'Korrosionsschäden'), /Von den zwei Chlorid-Wischproben liegt eine im Bereich der korrosionschemisch relevanten Größenordnung \(Probe 1\) und eine darunter\./);
  // nicht einzuordnen (Einheit je Probe, „< 12“ mit BG über 5): Tabelle „–“, nicht gezählt, Hinweis
  const x = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, form: { ...F.BR2_nur_PAK_ohne_Versicherung_GB0.form, brand: { ...F.BR2_nur_PAK_ohne_Versicherung_GB0.form.brand, tabellen: true } },
    lk: D.lk({ chlorid: [[1, '', 'A', 'Wischprobe'], [2, '', 'B', 'Wischprobe'], [3, '', 'C', 'Wischprobe']] }),
    erg: D.erg([{ nr: 'CL-1', proben: [[1, D.W.cl('12', 'µg/Probe'), 'Chlorid'], [2, D.W.cl('< 12'), 'Chlorid'], [3, D.W.cl('22'), 'Chlorid']] }]) });
  assert.deepEqual(erg4(tabellen(x)[0]), [['12 µg/Probe'], ['< 12 µg/cm²'], ['22 µg/cm²', 'fett']]);
  assert.equal(tabellen(x)[0].legende, LEG_CL + LEG_FETT + ' Nicht eingeordnet: Proben 1 und 2.', 'nicht einzuordnen: sonst sähen die Werte unauffällig aus');
  assert.equal(tabellen(x)[0].kopf[3], 'Chlorid', 'gemischte Einheiten: Einheit je Zelle');
  assert.match(utext(x, 'Korrosionsschäden'), /Die Chlorid-Wischprobe \(Probe 3, C\) ergab 22 µg\/cm²/);
  assert.equal(x.hinweise.filter(h => /nicht einzuordnen/.test(h)).length, 2);
  // LabelKit-Probe ohne Ergebnis: Hinweis
  const fehlt = modell({ ...F.BR1_voll_Versicherung, lk: D.lk({ chlorid: [[1, '2026-10-14', 'EG', 'Wischprobe'], [2, '2026-10-14', 'EG', 'Wischprobe']] }), erg: D.erg([{ nr: 'CL-1', proben: [[1, D.W.cl('3'), 'Chlorid']] }]) });
  assert.ok(fehlt.hinweise.includes('Chlorid: noch kein Ergebnis für P2 – in 5.2 nicht berücksichtigt.'));
});

fall('Einordnung wie ResultKit: Chlorid 5 bis einschließlich 10 µg/cm² (umgerechnet, KORROSION-CHLORID v2), PAK-Referenz 10/100 µg/m², Zahlen streng lesen', () => {
  const cl = (r, u = 'µg/cm²') => BW.chloridStufe({ r, u });
  assert.deepEqual(['4,99', '5', '9,99', '10', '0'].map(r => cl(r)), [0, 1, 1, 1, 0]);
  assert.deepEqual([cl('50', 'mg/m²'), cl('99', 'mg/m²'), cl('100', 'mg/m2'), cl('49', 'mg/m²')], [1, 1, 1, 0], '1 µg/cm² = 10 mg/m²');
  assert.deepEqual([cl('< 0,5'), cl('n. n.'), cl('unter BG'), cl('< 5'), cl('< 12'), cl('(n. b.)'), cl('12', 'µg/Probe'), cl('> 50')], [0, 0, 0, 0, -1, -1, -1, -1]);
  assert.deepEqual([BW.pakStufe({ r: '9,9', u: 'µg/m²' }, 10), BW.pakStufe({ r: '10', u: 'µg/m²' }, 10), BW.pakStufe({ r: '99', u: 'µg/m²' }, 100), BW.pakStufe({ r: '0,1', u: 'µg/100 cm²' }, 10), BW.pakStufe({ r: '10', u: 'mg/kg' }, 10)], [0, 1, 0, 1, -1]);
  assert.deepEqual(['2300', '2.300', '1.234,5', '12,3', '1 250', '< 0,5', 'n. n.'].map(BW.labNumber).map(v => (Number.isNaN(v) ? 'NaN' : v)), [2300, 'NaN', 1234.5, 12.3, 1250, 'NaN', 'NaN']);
  assert.deepEqual(['< 0,5', 'n. n.', '(n. b.)', 'unter BG', '12', 'abc'].map(BW.labQualifier), ['below', 'notDetected', 'notDetermined', 'below', 'measured', 'unrated']);
  assert.equal(BR.referenzVorgabe('Wohnen'), '10'); assert.equal(BR.referenzVorgabe('Landwirtschaft'), '100'); assert.equal(BR.referenzVorgabe(''), '');
  // Gleich halten mit ResultKit (wenn daneben ausgecheckt): Umrechnungstabellen und Grenzen
  const fs = require('node:fs'), path = require('node:path'), rk = path.join(__dirname, '..', '..', 'resultkit', 'src', 'bewertung.ts');
  if (fs.existsSync(rk)) {
    const q = fs.readFileSync(rk, 'utf8');
    const obj = re => JSON.parse(q.match(re)[1].replace(/'/g, '"').replace(/([{,])\s*([\d.]+)\s*(?=[,}])/g, '$1$2').replace(/:\s*\./g, ':0.'));
    assert.deepEqual(obj(/CHLORID_JE_UG_CM2:Record<string,number>=(\{[^}]*\})/), BW.CHLORID_JE_UG_CM2, 'KORROSION-CHLORID v1 wie ResultKit');
    assert.deepEqual(obj(/const factor=\((\{[^}]*\})/), BW.PAK_JE_UG_M2, 'VdS-Faktor wie ResultKit');
    assert.match(q, /from:5\*f,[^]*from:10\*f/); assert.match(q, /usage==='residential'\?10:100/);
    // KORROSION-CHLORID v2 (B13, Audit Lauf 2): die Stufe „oberhalb“ zählt in ResultKit erst über 10 (ueber:true) – wie hier
    assert.match(q, /from:10\*f,color:'#[0-9a-f]{6}',ueber:true\}/, 'ResultKit: oberhalb mit ueber:true');
    assert.match(q, /stufeErreicht=\(c:\{from:number;ueber\?:boolean\},v:number\)=>c\.ueber\?v>c\.from:v>=c\.from;/, 'ResultKit: stufeErreicht wie hier');
    assert.deepEqual([BW.chloridStufe({ r: '10', u: 'µg/cm²' }), BW.chloridStufe({ r: '10,01', u: 'µg/cm²' }), BW.chloridStufe({ r: '5', u: 'µg/cm²' })], [1, 2, 1], 'BerichtKit: 10 im Bereich, darüber oberhalb, 5 im Bereich');
    assert.match(q, /RESIDENTIAL=\['Wohnen','Büro','Öffentlich','Gesundheit & Labor'\],INDUSTRIAL=\['Gewerbe\/Industrie','Landwirtschaft'\]/);
    console.log('   (ResultKit bewertung.ts daneben: Tabellen und KORROSION-CHLORID v2 gleich)');
  } else assert.ok(!process.env.RESULTKIT_PFLICHT, '../resultkit fehlt (RESULTKIT_PFLICHT) – in der CI muss der Vergleich laufen');
});

fall('5.3 PAK: fester Text, Referenz aus der Nutzung oder gewählt (mit Begründung), Zähl-Absatz, n. n.-Satz, Referenzprobe/Freimessung, Material, Abschluss', () => {
  const m = modell(F.BR1_voll_Versicherung), t = utext(m, 'Organische Schadstoffe').split('\n');
  assert.equal(t.length, 6);
  assert.match(t[2], /ca\. 100 µg\/m² vorliegen\. Für das vorliegende Objekt wird die Hintergrundreferenz von ca\. 10 µg\/m² herangezogen\.$/);
  assert.equal(t[3], 'Die ermittelten Summenwerte (16 EPA-PAK) liegen zwischen 85 und 2300 µg/m². Beide PAK-Wischproben erreichen oder überschreiten die Hintergrundreferenz von ca. 10 µg/m². Der höchste Summenwert wurde mit 2300 µg/m² in Probe 4 (EG Küche Brandraum Decke) festgestellt. Die Referenzprobe (Probe 6) ergab 9 µg/m². Die Freimessung (Probe 7) ergab 7 µg/m². Die Ergebnisse sind in Tabelle 2 zusammengefasst.');
  assert.equal(t[4], 'Zusätzlich wurde an der Materialprobe (Probe 8, EG Küche Dämmung) ein Summenwert (16 EPA-PAK) von 14 mg/kg ermittelt. [Bewertung der PAK-Materialproben ergänzen]');
  assert.match(t[5], /^Die beim Brand gebildeten organischen Schadstoffe sind adsorptiv sehr stark an den Ruß gebunden\. .* nach ordnungsgemäßer Durchführung der angegebenen Sanierungsmaßnahmen keine Gesundheitsgefährdung durch Brandkondensate gegeben ist\.$/);
  assert.deepEqual(erg4(tabellen(m)[1], [0, 3]), [['4', '2300', 'fett'], ['5', '85', 'fett'], ['6 (Referenz)', '9'], ['7 (Freimessung)', '7']]);
  assert.equal(tabellen(m)[1].legende, 'Hintergrundreferenz: ca. 10 µg/m²; Werte ab dieser Größenordnung sind fett und grau hinterlegt.');
  // ohne gewählte Referenz wird nichts eingeordnet – nichts fett, kein Vergleichswert; keine Überschreitung → nur der Vergleichswert
  const ohneR = tabellen(modell(mitForm(F.BR1_voll_Versicherung, { referenz: '' })))[1]; assert.equal(ohneR.hervor, undefined); assert.equal(ohneR.legende, undefined);
  const r100 = tabellen(modell(mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { tabellen: true, referenz: '100' })))[0];
  assert.equal(r100.hervor, undefined); assert.equal(r100.legende, 'Hintergrundreferenz: ca. 100 µg/m².');
  // Gewerbe mit 10 µg/m² und Begründung (Befunde Nr. 5); n. n.-Satz; Proben-Liste mit „und“
  const g = utext(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen), 'Organische Schadstoffe').split('\n');
  assert.match(g[2], /Für das vorliegende Objekt wird die Hintergrundreferenz von ca\. 10 µg\/m² herangezogen\. Aufgrund der Nutzung als Lebensmittelverkaufsstätte wird die für Wohn- und Bürobereiche übliche Hintergrundbelastung herangezogen\.$/);
  assert.equal(g[3], 'Die oberhalb der Bestimmungsgrenze ermittelten Summenwerte (16 EPA-PAK) liegen zwischen 4 und 31 µg/m². Von den vier PAK-Wischproben erreichen oder überschreiten zwei die Hintergrundreferenz von ca. 10 µg/m² (Proben 7 und 10); zwei liegen darunter. Der höchste Summenwert wurde mit 31 µg/m² in Probe 10 (Lager Wand) festgestellt. Bei Probe 8 war keine der untersuchten PAK-Einzelverbindungen oberhalb der Bestimmungsgrenze nachweisbar. Die Referenzprobe (Probe 11) ergab 3 µg/m². Die Ergebnisse sind in Tabelle 3 zusammengefasst.');
  assert.match(g[4], /nach ordnungsgemäßer Durchführung von Sanierungsarbeiten keine Gesundheitsgefährdung/, 'Untersuchungsbericht: vorläufig wie 7.');
  assert.ok(!modell(F.BR5_Gewerbe_Bohrmehl_Tabellen).hinweise.some(h => /weicht von der Nutzung/.test(h)), 'mit Begründung kein Hinweis');
  const ohneGrund = modell(mitForm(F.BR5_Gewerbe_Bohrmehl_Tabellen, { referenzGrund: '' }));
  assert.ok(ohneGrund.hinweise.includes('Hintergrundreferenz 10 µg/m² weicht von der Nutzung „Gewerbe/Industrie“ (100 µg/m²) ab – Begründung unter „Befund & Texte“ ergänzen?'));
  // Vorbelegung aus der Nutzung (Gewerbe → 100); keine Nutzung → Lücke im Referenzsatz und statt des Zähl-Satzes + Hinweis
  assert.match(utext(modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF), 'Organische Schadstoffe'), /Die PAK-Wischprobe \(Probe 2, Halle Regal 3\) ergab einen Summenwert von 410 µg\/m² und erreicht oder überschreitet damit die Hintergrundreferenz von ca\. 100 µg\/m²\./);
  const l = modell(F.BR3_Luecken), lt = utext(l, 'Organische Schadstoffe').split('\n');
  assert.match(lt[2], /vorliegen\. \[Hintergrundreferenz 10 oder 100 µg\/m²\]$/);
  assert.equal(lt[3], 'Die ermittelten Summenwerte (16 EPA-PAK) liegen zwischen 12 und 140 µg/m². [Hintergrundreferenz 10 oder 100 µg/m²] Der höchste Summenwert wurde mit 140 µg/m² in Probe 2 (EG Küche Decke) festgestellt. Die Ergebnisse sind in Tabelle 2 zusammengefasst.');
  assert.ok(l.hinweise.includes('Hintergrundreferenz PAK fehlt (Nutzung in der Projektzentrale nicht eingetragen) – unter „Befund & Texte“ 10 oder 100 µg/m² wählen.'));
  assert.equal(L.offene(l).filter(x => x === '[Hintergrundreferenz 10 oder 100 µg/m²]').length, 1, 'im Zähler einmal');
  // „1.250“ (Tausenderpunkt ohne Gebietsschema) bleibt wie ResultKit unbewertet: Tabelle „–“, nicht gezählt, Hinweis
  const amb = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, erg: D.erg([{ nr: 'P-1', proben: [[1, D.W.pak('1.250'), 'PAK'], [2, D.W.pak('8'), 'PAK']] }]) });
  assert.match(utext(amb, 'Organische Schadstoffe'), /Die PAK-Wischprobe \(Probe 2, EG Büro Wand\) ergab einen Summenwert von 8 µg\/m² und liegt damit unterhalb der Hintergrundreferenz von ca\. 10 µg\/m²\./);
  assert.ok(amb.hinweise.includes('Probe 1: Σ 16 EPA-PAK „1.250 µg/m²“ nicht einzuordnen (Wert oder Einheit) – in 5.2 nicht mitgezählt, bitte im Prüfbericht prüfen.'));
  // Probennummern im Satz: ab drei aufeinanderfolgenden „bis“
  assert.equal(BR.nrText([{ nr: 2 }, { nr: 6 }, { nr: 7 }, { nr: 8 }]), '2 und 6 bis 8'); assert.equal(BR.nrText([{ nr: 1 }, { nr: 2 }, { nr: 5 }]), '1, 2 und 5');
});

fall('5.3 PAK: Summe „(n.b.)“ (Eurofins „nicht berechenbar“, alle 16 Einzelwerte < BG) zählt als Probe unter der Referenz (Rückmeldung 14.12.2026)', () => {
  // Erfundene Werte mit demselben Grenzfall: P1 alle 16 < BG 0,25 → Summe „(n.b.)“, Σ BG 4 ≤ 10; P2 = 18 (über der Referenz), P3 = 0,62
  const NAMEN = ['Naphthalin', 'Acenaphthylen', 'Acenaphthen', 'Fluoren', 'Phenanthren', 'Anthracen', 'Fluoranthen', 'Pyren', 'Benzo[a]anthracen', 'Chrysen',
    'Benzo[b]fluoranthen', 'Benzo[k]fluoranthen', 'Indeno[1,2,3-cd]pyren', 'Benzo[a]pyren', 'Dibenzo[a,h]anthracen', 'Benzo[ghi]perylen'];
  const SUM = 'Summe 16 EPA-PAK exkl. BG';
  const pak16 = (summe, einzel = {}, bg = '< 0,25') => [...NAMEN.map(p => ({ p, r: einzel[p] || bg, u: 'µg/m²', loq: '0,25' })), { p: SUM, r: summe, u: 'µg/m²' }];
  const nb = pak16('(n.b.)'), p2 = pak16('18', { Phenanthren: '4,4', Fluoranthen: '1,6' }), p3 = pak16('0,62', { Fluoranthen: '0,62' });
  // Regel in bericht-bewertung.js: n. b. mit allen 16 Einzelwerten < BG → { bg: Summe der BG in µg/m² }; Einordnung wie „< BG“
  assert.deepEqual(BW.pakSummeUnterBG({ r: '(n.b.)', u: 'µg/m²' }, nb), { bg: 4 });
  assert.equal(BW.pakStufe({ r: '(n.b.)', u: 'µg/m²' }, 10, BW.pakSummeUnterBG({ r: '(n.b.)', u: 'µg/m²' }, nb)), 0, '16 × 0,25 = 4 ≤ 10');
  assert.equal(BW.pakStufe({ r: '(n.b.)', u: 'µg/m²' }, 10), -1, 'ohne Einzelwerte bleibt n. b. nicht einzuordnen');
  const hoheBG = pak16('(n.b.)', {}, '< 1,0');
  assert.equal(BW.pakStufe({ r: '(n.b.)', u: 'µg/m²' }, 10, BW.pakSummeUnterBG({ r: '(n.b.)', u: 'µg/m²' }, hoheBG)), -1, 'Σ BG 16 > 10: nichts sicher');
  assert.equal(BW.pakStufe({ r: '(n.b.)', u: 'µg/m²' }, 100, BW.pakSummeUnterBG({ r: '(n.b.)', u: 'µg/m²' }, hoheBG)), 0, 'Σ BG 16 ≤ 100');
  for (const [werte, warum] of [[nb.filter(w => w.p !== 'Chrysen'), 'eine Einzelverbindung fehlt'], [pak16('(n.b.)', { Pyren: '0,4' }), 'ein Einzelwert gemessen'],
    [pak16('n. b.', { Pyren: 'n. b.' }), 'Einzelwert selbst n. b.']])
    assert.equal(BW.pakSummeUnterBG({ r: 'n. b.', u: 'µg/m²' }, werte), null, warum);
  assert.equal(BW.pakSummeUnterBG({ r: '18', u: 'µg/m²' }, p2), null, 'nur für n. b.');
  // Bericht: drei Wischproben im Zähl-Satz, n. b.-Probe „liegt darunter“ und im BG-Satz, Spanne über die gemessenen, kein Hinweis „nicht einzuordnen“
  const f = { ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ pak: [[1, '2026-10-14', 'EG Diele Wand', 'Wischprobe'], [2, '2026-10-14', 'EG Küche Decke', 'Wischprobe'], [3, '2026-10-14', 'OG Bad Regal', 'Wischprobe']] }),
    erg: D.erg([{ nr: 'AR-999-2026-000601-01', proben: [[1, nb, 'PAK'], [2, p2, 'PAK'], [3, p3, 'PAK']] }]) };
  const m = modell(f), t = utext(m, 'Organische Schadstoffe').split('\n');
  assert.equal(t[3], 'Die oberhalb der Bestimmungsgrenze ermittelten Summenwerte (16 EPA-PAK) liegen zwischen 0,62 und 18 µg/m². Von den drei PAK-Wischproben erreicht oder überschreitet eine die Hintergrundreferenz von ca. 10 µg/m² (Probe 2); zwei liegen darunter. Der höchste Summenwert wurde mit 18 µg/m² in Probe 2 (EG Küche Decke) festgestellt. Bei Probe 1 war keine der untersuchten PAK-Einzelverbindungen oberhalb der Bestimmungsgrenze nachweisbar. Die Ergebnisse sind in Tabelle 1 zusammengefasst.');
  assert.ok(!m.hinweise.some(h => /nicht einzuordnen/.test(h)), m.hinweise.join(' | '));
  // Tabelle: Wert wie im Prüfbericht, nicht hervorgehoben, Legende erklärt „(n.b.)“
  const mt = modell(mitForm(f, { tabellen: true }));
  assert.deepEqual(erg4(tabellen(mt)[0], [0, 3]), [['1', '(n.b.)'], ['2', '18', 'fett'], ['3', '0,62']]);
  assert.match(tabellen(mt)[0].legende, / \(n\.b\.\): Summe nicht berechenbar, alle 16 Einzelverbindungen unterhalb der Bestimmungsgrenze\.$/);
  // Ohne Einzelwerte (nur die Summe übernommen) bleibt es beim Hinweis – nichts erraten
  const nurSumme = modell({ ...f, erg: D.erg([{ nr: 'AR-999-2026-000601-01', proben: [[1, [{ p: SUM, r: '(n.b.)', u: 'µg/m²' }], 'PAK'], [2, p2, 'PAK'], [3, p3, 'PAK']] }]) });
  assert.match(utext(nurSumme, 'Organische Schadstoffe'), /Von den zwei PAK-Wischproben/);
  assert.ok(nurSumme.hinweise.some(h => /^Probe 1: Σ 16 EPA-PAK „\(n\.b\.\)“ nicht einzuordnen/.test(h)));
});

fall('Referenzprobe und Freimessung: erkannt wie im Datenarchiv der Projektzentrale („REF“/„Referenz“, „F-“ vorn), mehrere in einem Satz', () => {
  assert.deepEqual(['OG Wohnzimmer REF Wand', 'Referenzfläche Büro', 'F-EG Küche Wand', 'EG Küche F-1 Wand', 'Brandraum Decke', 'Refektorium Wand'].map(z => BW.rolleAuto(z, '')),
    ['referenz', 'referenz', 'frei', '', '', '']);
  assert.equal(BW.rolleAuto('', 'Wand nach Sanierung'), 'frei');
  const m = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ pak: [[1, '', 'A', 'Wischprobe'], [2, '', 'B', 'Wischprobe'], [3, '', 'REF Büro 1', 'Wischprobe'], [4, '', 'REF Büro 2', 'Wischprobe'], [5, '', 'F-A', 'Wischprobe'], [6, '', 'F-B', 'Wischprobe']] }),
    erg: D.erg([{ nr: 'P-1', proben: [[1, D.W.pak('50'), 'PAK'], [2, D.W.pak('5'), 'PAK'], [3, D.W.pak('3'), 'PAK'], [4, D.W.pak('2'), 'PAK'], [5, D.W.pak('4'), 'PAK'], [6, D.W.pak('6'), 'PAK']] }]) });
  assert.match(utext(m, 'Organische Schadstoffe'), /Von den zwei PAK-Wischproben erreicht oder überschreitet eine die Hintergrundreferenz von ca\. 10 µg\/m² \(Probe 1\); eine liegt darunter\. .* Die Referenzproben ergaben 3 µg\/m² \(Probe 3\) und 2 µg\/m² \(Probe 4\)\. Die Freimessungen ergaben 4 µg\/m² \(Probe 5\) und 6 µg\/m² \(Probe 6\)\./);
  assert.match(utext(m, 'Organische Schadstoffe'), /zwischen 5 und 50 µg\/m²/, 'Spanne ohne Referenzproben und Freimessungen');
});

fall('5.4 KMF und 5.5 Asbest: Texte wie im Asbestbericht, Methode VDI 3866 Blatt 5 mit Anhang B aus der Nachweisgrenze, Tabelle immer', () => {
  const m = modell(F.BR1_voll_Versicherung);
  assert.equal(utext(m, 'Künstliche Mineralfaserwolle'), 'In der Dämmstoffprobe 11 (EG Küche Decke) wurden WHO-Fasern (lungengängige Fasern) nachgewiesen. Der Prüfbericht weist einen Kanzerogenitätsindex von KI = 26 aus.\nNach der seit 05.06.2026 geltenden Fassung der TRGS 905 werden WHO-Fasern nicht mehr über den Kanzerogenitätsindex, sondern nach den Kategorien für krebserzeugende Stoffe in Anhang I der CLP-Verordnung bewertet. Der KI-Wert wird daher nur ergänzend angegeben.');
  assert.equal(utext(m, 'Asbest'), 'Die Materialproben wurden gemäß VDI 3866 Blatt 5 auf Asbest untersucht, bei Probe 10 unter Anwendung des Verfahrens nach Anhang B. Die Ergebnisse sind in Tabelle 3 zusammengefasst.\nIn Probe 9 (Material: „Fliesenkleber“) wurde Asbest nachgewiesen: Chrysotil, 5 - 20 %.\nIn den übrigen Proben wurde kein Asbest nachgewiesen.');
  assert.deepEqual(unterabschnitt(m, 'Asbest').at(-1).zeilen[0], ['9', '999-2026-0001109', 'EG Küche Boden', 'Fliesenkleber', 'Chrysotil, 5 - 20 %']);
  assert.ok(!m.hinweise.some(h => /Anhang B/.test(h)), 'positive Probe (1 %-Stufe) braucht kein Anhang B');
  // eine Probe, negativ, Anhang B; keine Probe positiv → „In der Materialprobe …“; ohne Haken trotzdem Tabelle
  const eine = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ asbest: [[1, '2026-10-14', 'Keller', 'Putz', 'Putze / Spachtelmassen']] }), erg: D.erg([{ nr: 'AR-1', proben: [[1, D.W.kein, 'Asbest']] }]) });
  assert.equal(utext(eine, 'Asbest'), 'Die Materialprobe wurde gemäß VDI 3866 Blatt 5 unter Anwendung des Verfahrens nach Anhang B auf Asbest untersucht. Das Ergebnis ist in Tabelle 1 zusammengefasst.\nIn der Materialprobe wurde kein Asbest nachgewiesen.');
  assert.equal(unterabschnitt(eine, 'Asbest').at(-1).caption, 'Tabelle 1: Materialprobe und Ergebnis (Asbest)');
  // negativ, Matrix spricht für Anhang B, Bericht nennt nur 1 %: Hinweis; keine Angabe zur Nachweisgrenze: weder Satz noch Hinweis
  const nurEins = [{ p: 'Asbestart', r: 'Kein Asbest nachgewiesen', u: '', nwg: '1 %' }];
  const p1 = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ asbest: [[1, '2026-10-14', 'Keller', 'Putz', 'Putze / Spachtelmassen'], [2, '2026-10-14', 'Dach', 'Platte', 'Faserzementprodukte (z.B. Eternit)']] }),
    erg: D.erg([{ nr: 'AR-1', proben: [[1, nurEins, 'Asbest'], [2, [{ p: 'Asbestart', r: 'Kein Asbest nachgewiesen', u: '' }], 'Asbest']] }]) });
  assert.match(utext(p1, 'Asbest'), /^Die Materialproben wurden gemäß VDI 3866 Blatt 5 auf Asbest untersucht\. Die Ergebnisse sind in Tabelle 1 zusammengefasst\.\nIn keiner der zwei Materialproben wurde Asbest nachgewiesen\.$/);
  assert.deepEqual(p1.hinweise.filter(h => /Anhang B/.test(h)), ['Probe 1: Matrix „Putze / Spachtelmassen“ wird meist nach VDI 3866 Blatt 5 Anhang B untersucht, der Prüfbericht nennt dafür keine Nachweisgrenze von 0,001 % – bitte prüfen.']);
  assert.equal(BW.anhangB([{ p: 'Asbestart', r: '-', u: '', nwg: '0,001 %' }, { p: 'Asbestart', r: 'Kein Asbest', u: '', nwg: '1 %' }]), false, '„-“ = Stufe nicht untersucht');
  // nicht eindeutig: Satz + Lücke
  const unklar = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ asbest: [[1, '2026-10-14', 'Keller', 'Kitt', 'Kitte']] }), erg: D.erg([{ nr: 'AR-1', proben: [[1, [{ p: 'Asbestart', r: 'Verdacht', u: '' }], 'Asbest']] }]) });
  assert.match(utext(unklar, 'Asbest'), /\nFür Probe 1 \(Material: „Kitt“\) weist der Prüfbericht aus: Verdacht\. \[Schlussfolgerung für nicht eindeutige Ergebnisse ergänzen\]$/);
});

fall('5.6 Brandgeruch: Methode, Ergebnis-Satz je Probe aus p1–p5 (Nr. = Reihenfolge in LabelKit), verdeckt/unvollständig → Lücke, kein Schluss-Satz', () => {
  const t = utext(modell(F.BR1_voll_Versicherung), 'Sensorische Prüfung auf Brandgeruch').split('\n');
  assert.match(t[0], /^Die zwei Materialproben wurden in einem geschlossenen Luftraum auf 50 °C konditioniert und anschließend durch fünf Prüfpersonen/);
  assert.equal(t[1], 'Bei Probe 1 (Sofa Wohnzimmer, Stoffbezug) wurde von vier Prüfpersonen ein mittelstarker und von einer Prüfperson ein starker Brandgeruch festgestellt. Bei Probe 2 (Teppich Flur, Wolle) wurde von drei Prüfpersonen ein schwacher und von zwei Prüfpersonen kein Brandgeruch festgestellt.');
  assert.equal(t.length, 2, 'ab 1.25.0 kein Schluss-Satz – danach nur noch die Tabelle (s. nächster Fall)');
  const bg = (proben, o = {}) => modell({ ...F.BR1_voll_Versicherung, lk: D.lk({ brandgeruch: proben, bgDatum: '2026-10-20', bgBlind: false, ...o }) });
  assert.match(utext(bg([[1, 'Jacke', '', '++', '++', '++', '++', '++'], [2, '', '', '–', '-', '−', '-', '-']]), 'Brandgeruch'), /Bei Probe 1 \(Jacke\) wurde von allen fünf Prüfpersonen ein starker Brandgeruch festgestellt\. Bei Probe 2 wurde von allen fünf Prüfpersonen kein Brandgeruch festgestellt\./);
  // Gleichstand: die stärkere Bewertung zuerst
  assert.match(utext(bg([[1, 'A', '', '+', '(+)', '+', '(+)', '++']]), 'Brandgeruch'), /von zwei Prüfpersonen ein mittelstarker, von zwei Prüfpersonen ein schwacher und von einer Prüfperson ein starker Brandgeruch/);
  const blind = bg([[1, 'A', '', '+', '+', '+', '+', '+']], { bgBlind: true });
  assert.match(utext(blind, 'Brandgeruch'), /\n\[Ergebnis der Brandgeruchprüfung ergänzen\]$/);
  const halb = bg([[1, 'A', '', '+', '+', '', '+', '+'], [2, 'B', '', '+', '+', '+', '+', 'x']]);
  assert.match(utext(halb, 'Brandgeruch'), /\n\[Ergebnis der Brandgeruchprüfung ergänzen\]$/);
  assert.ok(halb.hinweise.includes('Brandgeruch: Bewertungen fehlen oder sind unlesbar (Probe 1, Probe 2) – in LabelKit alle fünf Bewertungen eintragen.'));
  assert.match(utext(modell(F.BR3_Luecken), 'Brandgeruch'), /\n\[Ergebnis der Brandgeruchprüfung ergänzen\]$/, 'verdeckt: Lücke ist der letzte Absatz');
  for (const x of [blind, halb]) assert.doesNotMatch(utext(x, 'Brandgeruch'), /Anlage|Einzelbewertungen der Prüfpersonen sind/);
});

fall('5.6 Brandgeruch-Tabelle (ab 1.23.0, R-20261126-135349-SK): nach dem Ergebnis-Absatz, dieselben Proben und Nummern wie die Sätze, nur vollständig', () => {
  const bg = (proben, o = {}, brand = {}) => modell(mitForm({ ...F.BR1_voll_Versicherung, lk: D.lk({ brandgeruch: proben, bgDatum: '2026-10-20', bgBlind: false, ...o }) }, brand));
  const bgTab = m => (unterabschnitt(m, 'Sensorische Prüfung auf Brandgeruch') || []).filter(x => x.t === 'tab');
  // BR1: Methode · Ergebnis · Tabelle (ab 1.25.0 ohne Schluss-Satz); Kopf, Spalten (= 9070 wie die frühere Anlage der Projektzentrale), Ausrichtung
  const m = modell(F.BR1_voll_Versicherung), u = unterabschnitt(m, 'Sensorische Prüfung auf Brandgeruch');
  assert.deepEqual(u.map(x => x.t), ['p', 'p', 'tab']);
  const tab = u[2];
  assert.equal(tab.caption, 'Tabelle 4: Sensorische Prüfung auf Brandgeruch – Einzelbewertungen der Prüfpersonen');
  assert.deepEqual(tab.kopf, ['Nr.', 'Probe', 'Person 1', 'Person 2', 'Person 3', 'Person 4', 'Person 5']);
  assert.deepEqual(tab.spalten, [600, 3020, 1090, 1090, 1090, 1090, 1090]); assert.equal(tab.spalten.reduce((a, b) => a + b, 0), 9070);
  assert.deepEqual(tab.ausrichtung, ['center', 'left', 'center', 'center', 'center', 'center', 'center']);
  assert.deepEqual(tab.zeilen, [['1', 'Sofa Wohnzimmer, Stoffbezug', '+', '+', '++', '+', '+'], ['2', 'Teppich Flur, Wolle', '(+)', '–', '(+)', '–', '(+)']],
    '„ohne“ (LabelKit „-“) als „–“ wie im Methodensatz; Probe = z1, z2 mit Komma (eine Zelle kann keinen Zeilenumbruch)');
  // Schreibweisen aus LabelKit („–“, „−“, „( + )“) → eine Schreibweise; Probe nur mit z1 oder ganz ohne Beschreibung
  assert.deepEqual(bgTab(bg([[1, 'Jacke', '', '++', '–', '−', '( + )', ' + '], [2, '', '', '-', '-', '-', '-', '-']]))[0].zeilen,
    [['1', 'Jacke', '++', '–', '–', '(+)', '+'], ['2', '', '–', '–', '–', '–', '–']]);
  // stornierte Probe: fehlt in Satz und Tabelle, die übrigen behalten ihren Platz in der LabelKit-Liste
  const st = D.lk({ brandgeruch: [[1, 'A', 'a', '+', '+', '+', '+', '+'], [2, 'B', 'b', '++', '++', '++', '++', '++'], [3, 'C', 'c', '-', '-', '-', '-', '-']], bgDatum: '2026-10-20', bgBlind: false });
  st.brandgeruchProben[1].storniert = true;
  const ms = modell({ ...F.BR1_voll_Versicherung, lk: st });
  assert.deepEqual(bgTab(ms)[0].zeilen.map(z => z.slice(0, 2)), [['1', 'A, a'], ['3', 'C, c']]);
  assert.match(utext(ms, 'Brandgeruch'), /Bei Probe 1 \(A, a\) wurde .* Bei Probe 3 \(C, c\) wurde/);
  assert.doesNotMatch(utext(ms, 'Brandgeruch'), /Probe 2/);
  assert.match(utext(ms, 'Brandgeruch'), /^Die zwei Materialproben/, 'Methodensatz zählt die stornierte nicht');
  // Nummern in Satz und Tabelle gleich
  const nrSatz = [...utext(ms, 'Brandgeruch').matchAll(/Bei Probe (\d+)/g)].map(x => x[1]);
  assert.deepEqual(bgTab(ms)[0].zeilen.map(z => z[0]), nrSatz);
  // keine halbe Tabelle: Blind-Modus (auch ohne bgBlind in der Datei = verdeckt), eine Bewertung fehlt oder ist unlesbar → keine Tabelle, nur die Lücke
  for (const [name, mm] of [['blind', bg([[1, 'A', '', '+', '+', '+', '+', '+']], { bgBlind: true })],
    ['bgBlind fehlt', bg([[1, 'A', '', '+', '+', '+', '+', '+']], { bgBlind: undefined })],
    ['eine fehlt', bg([[1, 'A', '', '+', '+', '+', '+', '+'], [2, 'B', '', '+', '+', '', '+', '+']])],
    ['unlesbar', bg([[1, 'A', '', '+', 'x', '+', '+', '+']])]]) {
    assert.deepEqual(bgTab(mm), [], name);
    assert.match(utext(mm, 'Brandgeruch'), /\n\[Ergebnis der Brandgeruchprüfung ergänzen\]$/, name);
    assert.ok(!tabellen(mm).some(x => /Brandgeruch/.test(x.caption)), name);
  }
  // ohne Datei der Projektzentrale in „Mitteilungen“: derselbe Abschnitt, Tabelle am Ende (sie hängt nur an den Bewertungen)
  const ohneAnl = modell({ ...F.BR1_voll_Versicherung, anlagen: D.anlagen({ brandgeruch: '' }) });
  assert.deepEqual(unterabschnitt(ohneAnl, 'Sensorische Prüfung auf Brandgeruch'), unterabschnitt(modell(F.BR1_voll_Versicherung), 'Sensorische Prüfung auf Brandgeruch'));
  assert.equal(unterabschnitt(ohneAnl, 'Sensorische Prüfung auf Brandgeruch').at(-1).t, 'tab', 'die Tabelle ist der letzte Block von 5.6');
});

fall('Chlorid-Bohrmehl nach Tiefe (ab 1.40.0): eine Zeile je Stelle, Spalten nach Tiefe, sonst Satz mit Hinweis', () => {
  const T3 = ['0 – 2 mm', '2 – 5 mm', '5 – 10 mm'];
  const mm = (ps, o = {}) => modell({ ...mitForm(F.BR2_nur_PAK_ohne_Versicherung_GB0, { tabellen: true, ...o }), lk: D.lk({ ui: { bohrmehlAktiv: true }, sonstige: ps.map(([st, t], i) => [i + 1, '2026-10-14', st, 'Material (mineralisch)', { notiz: 'Chlorid Bohrmehl', tiefe: t }]) }),
    erg: D.erg([{ nr: 'AR-999-2026-000501-01', proben: ps.map(([, , w, u], i) => [i + 1, D.W.clMat(w, u || 'mg/kg'), 'Sonstige']) }]) });
  const tab = m => tabellen(m).find(x => /Bohrmehl/.test(x.caption)), warum = m => m.hinweise.find(h => /Tabelle nach Tiefe/.test(h)) || '';
  // Reihenfolge der Eingabe egal (Tiefen aufsteigend), Werte wörtlich
  const voll = [['Stütze 1', T3[2], '90'], ['Stütze 1', T3[0], '1.200'], ['Stütze 1', T3[1], '450'], ['Stütze 2', T3[0], '800'], ['Stütze 2', T3[1], '< 50'], ['Stütze 2', T3[2], '60']];
  const m = mm(voll, { chloridBohrmehl: 'Eigene Bewertung.' }), t = tab(m);
  assert.deepEqual(t.kopf, ['Proben', 'Entnahmestelle', ...T3.map(x => x.replace(/ /g, '\u00a0') + ' [mg/kg]')]);
  assert.deepEqual(t.zeilen, [['2, 3, 1', 'Stütze 1', '1.200', '450', '90'], ['4, 5, 6', 'Stütze 2', '800', '< 50', '60']]);
  assert.equal(t.spalten.reduce((a, b) => a + b), 9070); assert.equal(t.legende, undefined); assert.equal(warum(m), '');
  const in5 = abschnitt(m, 5).inhalt; assert.equal(in5[in5.indexOf(t) + 1].runs.join(''), 'Eigene Bewertung.', 'Bewertung direkt unter der Tabelle');
  assert.ok(mm(voll).luecken.includes('[Bewertung der Chlorid-Bohrmehlproben ergänzen]'));
  assert.ok(m.brand.mitWischErgebnis && mm(voll, { tabellen: false }).brand.mitWischErgebnis, 'Haken „Ergebnistabellen“ sichtbar, auch ohne Wischproben');
  assert.equal(tab(mm(voll, { tabellen: false })), undefined);
  // eine Tiefe fehlt → Strich mit Erklärung; gemischte Einheiten → Einheit je Zelle
  const l = tab(mm([...voll.slice(0, 5)])); assert.deepEqual(l.zeilen[1], ['4, 5', 'Stütze 2', '800', '< 50', '']); assert.equal(l.legende, '„–“: kein Ergebnis in dieser Tiefe.');
  assert.deepEqual(tab(mm([['Stütze 1', T3[0], '1.200'], ['Stütze 1', T3[1], '0,02', 'M.-%']])).zeilen, [['1, 2', 'Stütze 1', '1.200 mg/kg', '0,02 M.-%']]);
  // nicht eindeutig → Satz mit allen Werten und Hinweis; eine einzelne Probe → Satz ohne Hinweis
  for (const [ps, re] of [[[['Stütze', T3[0], '1'], ['Stütze', T3[0], '2']], /Probe 1 und Probe 2 haben dieselbe Stelle und Tiefe/], [[['Stütze', T3[0], '1'], ['Stütze', '', '2']], /Probe 2 hat in LabelKit keine Tiefe/]]) {
    const x = mm(ps); assert.equal(tab(x), undefined); assert.match(warum(x), re); assert.match(utext(x, 'Korrosionsschäden'), /folgende Chloridgehalte ermittelt: 1 mg\/kg \(Probe 1, .* und 2 mg\/kg \(Probe 2, /);
  }
  const e = mm([['Stütze', T3[0], '1']]); assert.equal(tab(e), undefined); assert.equal(warum(e), '');
});
fall('Ergebnistabellen immer im Bericht (ab 1.37.0): Vorbelegung an, abwählbar, bei einer Probe Einzahl, ohne Wischprobe keine', () => {
  const erg = m => tabellen(m).filter(x => /^Tabelle \d+: (Chlorid|PAK)-Wischprobe/.test(x.caption)).map(x => x.caption);
  const f = F.BR3_Luecken; assert.ok(!('tabellen' in f.form.brand), 'nie angefasst');
  assert.deepEqual(erg(modell(f)), ['Tabelle 1: Chlorid-Wischprobe', 'Tabelle 2: PAK-Wischproben']);
  assert.deepEqual(erg(modell(mitForm(f, { tabellen: false }))), [], 'selbst abgewählt bleibt abgewählt');
  assert.match(utext(modell(f), 'Korrosionsschäden'), /Größenordnung\. Das Ergebnis ist in Tabelle 1 aufgeführt\./);
  assert.match(utext(modell(f), 'Organische Schadstoffe'), /festgestellt\. Die Ergebnisse sind in Tabelle 2 zusammengefasst\./);
  // Proben entnommen, Ergebnisse fehlen noch: Platzhalter, keine leere Tabelle
  assert.deepEqual(erg(modell({ ...f, erg: D.erg([]) })), []);
});

fall('5.6 Brandgeruch-Tabelle: Tabellennummer läuft nach Chlorid/PAK (Haken „Ergebnistabellen“) und Asbest weiter', () => {
  const nr = m => tabellen(m).map(x => x.caption.replace(/:.*/, '') + (/Brandgeruch/.test(x.caption) ? ' BG' : ''));
  const bgCaption = m => tabellen(m).find(x => /Brandgeruch/.test(x.caption)).caption;
  // BR1 mit Haken: Chlorid 1, PAK 2, Asbest 3, Brandgeruch 4
  assert.deepEqual(nr(modell(F.BR1_voll_Versicherung)), ['Tabelle 1', 'Tabelle 2', 'Tabelle 3', 'Tabelle 4 BG']);
  // ohne Haken: nur Asbest 1, Brandgeruch 2
  const ohne = modell(mitForm(F.BR1_voll_Versicherung, { tabellen: false }));
  assert.deepEqual(nr(ohne), ['Tabelle 1', 'Tabelle 2 BG']);
  assert.equal(bgCaption(ohne), 'Tabelle 2: Sensorische Prüfung auf Brandgeruch – Einzelbewertungen der Prüfpersonen');
  // ohne Asbest und ohne Haken: Brandgeruch ist Tabelle 1 (BR4)
  const br4 = modell(mitForm(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF, { tabellen: false }));
  assert.deepEqual(nr(br4), ['Tabelle 1 BG']);
  assert.equal(bgCaption(br4), 'Tabelle 1: Sensorische Prüfung auf Brandgeruch – Einzelbewertungen der Prüfpersonen');
  // nur Brandgeruch-Proben, mit Haken: keine Chlorid-/PAK-Tabelle davor
  const nurBg = modell(mitForm({ ...F.BR1_voll_Versicherung, lk: D.lk({ brandgeruch: [[1, 'Sofa', 'Stoff', '+', '+', '+', '+', '+']], bgDatum: '2026-10-20', bgBlind: false }), erg: D.erg([]) }, { tabellen: true }));
  assert.deepEqual(nr(nurBg), ['Tabelle 1 BG']);
});

fall('5.6 Brandgeruch-Tabelle: nie eine leere Bewertungszelle (Vorschau und Word schreiben für leere Zellen „–“ = ohne Brandgeruch)', () => {
  const STUFEN = ['++', '+', '(+)', '-', '–', '−', ' + ', '( + )', '', 'x', ' ', '0', undefined];
  const ERLAUBT = new Set(['++', '+', '(+)', '–']);
  let mitTab = 0, ohneTab = 0;
  // alle Bewertungen einer Probe aus STUFEN (je Person verschoben) und eine zweite, vollständige Probe – Tabelle nur, wenn alles lesbar
  for (let a = 0; a < STUFEN.length; a++) for (let b = 0; b < STUFEN.length; b++) {
    const p = [0, 1, 2, 3, 4].map(i => STUFEN[(i % 2 ? a : b)]);
    const m = modell({ ...F.BR1_voll_Versicherung, lk: D.lk({ brandgeruch: [[1, 'A', 'a', ...p], [2, 'B', '', '+', '+', '+', '+', '+']], bgDatum: '2026-10-20', bgBlind: false }) });
    const t = (unterabschnitt(m, 'Sensorische Prüfung auf Brandgeruch') || []).find(x => x.t === 'tab');
    if (!t) { ohneTab++; assert.match(utext(m, 'Brandgeruch'), /\[Ergebnis der Brandgeruchprüfung ergänzen\]/); continue; }
    mitTab++;
    for (const z of t.zeilen) for (const c of z.slice(2)) assert.ok(ERLAUBT.has(c), `Bewertungszelle „${c}“ (${JSON.stringify(p)})`);
  }
  assert.ok(mitTab > 0 && ohneTab > 0, `beide Wege geprüft (${mitTab} mit, ${ohneTab} ohne Tabelle)`);
  // alle Testfälle: jede Brandgeruch-Tabelle hat volle Bewertungszellen
  for (const [k, f] of Object.entries(F)) for (const t of tabellen(modell(f)).filter(x => /Brandgeruch/.test(x.caption)))
    for (const z of t.zeilen) { assert.equal(z.length, 7, k); for (const c of z.slice(2)) assert.ok(ERLAUBT.has(c), `${k}: „${c}“`); }
});

fall('5.7 weitere Untersuchungen (LabelKit „Sonstige“ ohne Chlorid-Bohrmehl): Verweis auf den Prüfbericht als Anlage, Bewertung als Lücke', () => {
  const m = modell(F.BR4_Gewerbe_Teilnehmerliste_ENTWURF);
  assert.match(text(m, 4), /\nZusätzlich wurde eine weitere Probe entnommen und auf Schwermetalle untersucht\. Die Analysenergebnisse sind dem Prüfbericht Nr\. AR-999-2026-000402-01 zu entnehmen\.\n/);
  assert.equal(utext(m, 'Weitere Untersuchungen'), 'Die Ergebnisse der weiteren Probe (Probe 3; Schwermetalle) sind dem Prüfbericht Nr. AR-999-2026-000402-01 zu entnehmen. [Bewertung der weiteren Untersuchungen ergänzen]');
  assert.deepEqual(m.anlagenListe.filter(a => a.art === 'pruefbericht').map(a => a.dateien[0]), ['Laborergebnisse/AR-999-2026-000401-01.pdf', 'Laborergebnisse/AR-999-2026-000402-01.pdf']);
  // Sonstige mit PAK-Wert: in 5.3 (weitere Probe), nicht in 5.7; Chlorid-Bohrmehl nie in 5.7
  const pak = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, lk: D.lk({ pak: [[1, '', 'A', 'Wischprobe']], sonstige: [[2, '', 'Schutt', 'Bauschutt', { notiz: 'PAK' }]] }),
    erg: D.erg([{ nr: 'P-1', proben: [[1, D.W.pak('20'), 'PAK'], [2, D.W.pakMat('3'), 'Sonstige']] }]) });
  assert.ok(!h2s(pak).some(h => /Weitere/.test(h)));
  assert.match(utext(pak, 'Organische Schadstoffe'), /Zusätzlich wurde an der weiteren Probe \(Probe 2, Schutt\) ein Summenwert \(16 EPA-PAK\) von 3 mg\/kg ermittelt\. \[Bewertung der weiteren PAK-Proben ergänzen\]/);
  assert.ok(!h2s(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen)).some(h => /Weitere/.test(h)));
});

fall('Entnahmestelle im Befund: LabelKit Raum/Ort, Raum-Kürzel ausgeschrieben wie im Asbestbericht (mit Hinweis)', () => {
  const m = modell({ ...F.BR2_nur_PAK_ohne_Versicherung_GB0, form: { ...F.BR2_nur_PAK_ohne_Versicherung_GB0.form, brand: { ...F.BR2_nur_PAK_ohne_Versicherung_GB0.form.brand, tabellen: true } },
    lk: D.lk({ pak: [[1, '', 'OG SZ Decke', 'Wischprobe'], [2, '', 'OG WZ Wand', 'Wischprobe']] }) });
  assert.deepEqual(tabellen(m)[0].zeilen.map(z => z[2]), ['OG Schlafzimmer Decke', 'OG Wohnzimmer Wand']);
  assert.ok(m.hinweise.some(h => /Abkürzungen ausgeschrieben \(SZ → Schlafzimmer, WZ → Wohnzimmer\)/.test(h)));
});

/* Zweiter Review (PR #15): Fälle, die vorher falsch oder ungetestet waren */
const B2 = F.BR2_nur_PAK_ohne_Versicherung_GB0;
const clFall = (proben, lkChlorid, o = {}) => modell({ ...mitForm(B2, { tabellen: false }), lk: D.lk({ chlorid: lkChlorid || proben.map((x, i) => [i + 1, '', 'Raum ' + (i + 1), 'Wischprobe']), ...o.lk }),
  erg: o.erg || D.erg([{ nr: 'CL-1', proben: proben.map((w, i) => [i + 1, Array.isArray(w) ? w : D.W.cl(w), 'Chlorid']) }]) });
const keineDoppelLeer = m => m.abschnitte.forEach(a => a.inhalt.filter(x => x.t === 'p').forEach(x => assert.ok(!/ {2}/.test(T.text(x.runs)), `doppeltes Leerzeichen in ${a.titel}: ${T.text(x.runs)}`)));

fall('Review: Material-/Bohrmehlproben ohne Wischproben – Satz mit „wurde/wurden“, PAK-Bohrmehl mit eigener Lücke', () => {
  const bm = (werte, liste_ = 'sonstige') => modell({ ...mitForm(B2, { tabellen: false }), lk: D.lk({ ui: { bohrmehlAktiv: true },
    sonstige: werte.map((w, i) => [i + 1, '', 'Stütze', 'Bohrmehl', { tiefe: `${i * 2} – ${i * 2 + 2} mm`, notiz: 'Chlorid' }]) }),
    erg: D.erg([{ nr: 'S-1', proben: werte.map((w, i) => [i + 1, w, 'Sonstige']) }]) });
  assert.equal(utext(bm([D.W.clMat('300', 'mg/kg')]), 'Korrosionsschäden'), 'An der Bohrmehlprobe (Probe 1, Stütze, Tiefe 0 – 2 mm) wurde ein Chloridgehalt von 300 mg/kg ermittelt. [Bewertung der Chlorid-Bohrmehlproben ergänzen]');
  assert.equal(utext(bm([D.W.clMat('300', 'mg/kg'), D.W.clMat('120', 'mg/kg')]), 'Korrosionsschäden'),
    'An den Bohrmehlproben wurden folgende Chloridgehalte ermittelt: 300 mg/kg (Probe 1, Stütze, Tiefe 0 – 2 mm) und 120 mg/kg (Probe 2, Stütze, Tiefe 2 – 4 mm). [Bewertung der Chlorid-Bohrmehlproben ergänzen]');
  assert.match(utext(bm([D.W.pakMat('2')]), 'Organische Schadstoffe'), /^Schädliche[^\n]*\nAn der Bohrmehlprobe \(Probe 1, Stütze, Tiefe 0 – 2 mm\) wurde ein Summenwert \(16 EPA-PAK\) von 2 mg\/kg ermittelt\. \[Bewertung der PAK-Bohrmehlproben ergänzen\]\n/);
  const mat = modell({ ...B2, lk: D.lk({ pak: [[1, '', 'EG Dämmung', 'Dämmstoff']] }), erg: D.erg([{ nr: 'P-1', proben: [[1, D.W.pakMat('14'), 'PAK']] }]) });
  assert.match(utext(mat, 'Organische Schadstoffe'), /\nAn der Materialprobe \(Probe 1, EG Dämmung\) wurde ein Summenwert \(16 EPA-PAK\) von 14 mg\/kg ermittelt\. \[Bewertung der PAK-Materialproben ergänzen\]\n/);
  // 4.: nach dem Chlorid-Absatz (nur Material) beginnt der nächste Absatz mit „Zusätzlich“
  const vor = modell({ ...B2, lk: D.lk({ chlorid: [[1, '', 'EG Putz', 'Putze / Spachtelmassen']], sonstige: [[2, '', 'Schutt', 'Bauschutt', { notiz: 'Schwermetalle' }]] }),
    erg: D.erg([{ nr: 'CL-1', proben: [[1, D.W.clMat('0,02', 'M.-%'), 'Chlorid'], [2, D.W.blei('40'), 'Sonstige']] }]) });
  assert.match(text(vor, 4), /\nZusätzlich wurde eine weitere Probe entnommen und auf Schwermetalle untersucht\./);
});

fall('Ab 1.40.0: eigene Bewertung der PAK-Materialproben statt der Lücke; fehlende Ergebnisse auch bei Material-, Bohrmehl- und weiteren Proben', () => {
  const lk = D.lk({ pak: [[1, '', 'EG Dämmung', 'Dämmstoff']] }), erg = D.erg([{ nr: 'P-1', proben: [[1, D.W.pakMat('14'), 'PAK']] }]);
  const mit = pakMaterial => modell({ ...mitForm(B2, { pakMaterial }), lk, erg }), satz = 'von 14 mg/kg ermittelt.';
  assert.ok(mit('').brand.mitPakMaterial); assert.ok(mit('  \n').luecken.includes('[Bewertung der PAK-Materialproben ergänzen]'), 'leer bleibt die Lücke');
  const m = mit('Die Dämmung ist auszubauen.\n- getrennt entsorgen'), t = utext(m, 'Organische Schadstoffe');
  assert.ok(t.includes(`${satz} Die Dämmung ist auszubauen.\n`), 'erster Absatz direkt hinter den Werten'); assert.match(text(m, 5), /getrennt entsorgen/);
  assert.ok(!m.luecken.includes('[Bewertung der PAK-Materialproben ergänzen]'));
  assert.equal(L.zuordnen(['[Wert prüfen]'], 'brand', mit('Siehe [Wert prüfen]').lueckenFelder)[0].feld, '#fbPakMaterial', 'selbst geschriebene Lücke springt ins Feld');
  assert.ok(!modell({ ...mitForm(B2, { pakMaterial: 'Text ohne Probe' }) }).brand.mitPakMaterial, 'nur Wischproben: kein Feld');
  assert.ok(!text(modell({ ...mitForm(B2, { pakMaterial: 'Text ohne Probe' }) }), 5).includes('Text ohne Probe'));
  const bm = chloridBohrmehl => modell({ ...mitForm(B2, { chloridBohrmehl }), lk: D.lk({ ui: { bohrmehlAktiv: true }, sonstige: [[1, '', 'Stütze', 'Bohrmehl', { tiefe: '0 – 2 mm', notiz: 'Chlorid' }]] }),
    erg: D.erg([{ nr: 'S-1', proben: [[1, D.W.clMat('300', 'mg/kg'), 'Sonstige']] }]) });
  assert.ok(bm('').brand.mitChloridBohrmehl); assert.ok(bm('').luecken.includes('[Bewertung der Chlorid-Bohrmehlproben ergänzen]')); assert.ok(!m.brand.mitChloridBohrmehl);
  assert.equal(utext(bm('Eigene Bewertung.'), 'Korrosionsschäden'), 'An der Bohrmehlprobe (Probe 1, Stütze, Tiefe 0 – 2 mm) wurde ein Chloridgehalt von 300 mg/kg ermittelt. Eigene Bewertung.');
  assert.ok(!bm('Eigene Bewertung.').luecken.some(g => /Bohrmehl/.test(g)));
  const fehlt = (l, e) => modell({ ...B2, lk: D.lk(l), erg: D.erg([{ nr: 'X-1', proben: e }]) }).hinweise.filter(h => /noch kein Ergebnis für/.test(h));
  assert.match(fehlt({ pak: [[1, '', 'Wand', 'Wischprobe'], [2, '', 'Dämmung', 'Dämmstoff']] }, [[1, D.W.pak('12'), 'PAK']]).join(), /^PAK: noch kein Ergebnis für P2 – /);
  assert.match(fehlt({ chlorid: [[1, '', 'Wand', 'Wischprobe'], [2, '', 'Putz', 'Putze / Spachtelmassen']], sonstige: [[3, '', 'Stütze', 'Bohrmehl', { tiefe: '0 – 2 mm', notiz: 'Chlorid' }]] }, [[1, D.W.cl('12'), 'Chlorid']]).join(), /^Chlorid: noch kein Ergebnis für P2, P3 – /);
  assert.match(fehlt({ sonstige: [[1, '', 'Schutt', 'Bauschutt', { notiz: 'Blei' }], [2, '', 'Schutt', 'Bauschutt', { notiz: 'Blei' }]] }, [[1, D.W.blei('40'), 'Sonstige']]).join(), /^Weitere Proben \(LabelKit „Sonstige“\): noch kein Ergebnis für P2 – /);
  assert.deepEqual(fehlt({ pak: [[1, '', 'Dämmung', 'Dämmstoff']] }, [[1, D.W.pakMat('14'), 'PAK']]), [], 'alles da: kein Hinweis');
});

fall('Review: Spanne und höchster Wert in einer Einheit verglichen, < BG ehrlich benannt, unklare Werte ohne Spanne', () => {
  const t = utext(clFall(['12', D.W.cl('60', 'mg/m²'), '3']), 'Korrosionsschäden').split('\n')[1];
  assert.match(t, /^Die ermittelten Chloridflächenbelastungen liegen zwischen 3 und 12 µg\/cm²\./, '60 mg/m² = 6 µg/cm² liegt dazwischen');
  assert.match(t, /Die höchste Belastung wurde mit 12 µg\/cm² in Probe 1 \(Raum 1\) festgestellt\./);
  const pak = modell({ ...B2, erg: D.erg([{ nr: 'P-1', proben: [[1, [{ p: 'Summe 16 EPA-PAK exkl. BG', r: '0,5', u: 'µg/100 cm²' }], 'PAK'], [2, D.W.pak('20'), 'PAK']] }]) });
  const pt = utext(pak, 'Organische Schadstoffe');
  assert.match(pt, /liegen zwischen 20 µg\/m² und 0,5 µg\/100 cm²\./); assert.match(pt, /Der höchste Summenwert wurde mit 0,5 µg\/100 cm² in Probe 1 /);
  assert.match(utext(clFall(['< 0,5', '4,1', '12,3']), 'Korrosionsschäden'), /^[^\n]*\nDie oberhalb der Bestimmungsgrenze ermittelten Chloridflächenbelastungen liegen zwischen 4,1 und 12,3 µg\/cm²\. [^\n]* Bei Probe 1 lag der Chloridgehalt unterhalb der Bestimmungsgrenze\./);
  // „1.250“ nicht lesbar: keine Spanne (sie könnte falsch sein), Zähl-Absatz über die übrigen
  const amb = utext(clFall(['1.250', '4', '7']), 'Korrosionsschäden').split('\n')[1];
  assert.ok(!/zwischen/.test(amb)); assert.match(amb, /^Von den zwei Chlorid-Wischproben liegt eine im Bereich/);
});

fall('Review: Abschluss 5.2 nur aus regulären, eingeordneten Proben – sonst Lücke; nichts einzuordnen → Lücke statt Zähl-Absatz', () => {
  const ende = m => utext(m, 'Korrosionsschäden').split('\n').at(-1);
  const teil = clFall(['2', D.W.cl('12', 'µg/Probe')]);
  assert.equal(ende(teil), '[Abschluss Chlorid ergänzen]', 'eine nicht einzuordnen, keine darüber: kein Schluss A, auch nicht B');
  assert.ok(teil.hinweise.includes('5.2: nicht alle Chlorid-Wischproben einzuordnen – Abschluss (Variante A/B) bitte in Word ergänzen.'));
  assert.match(ende(clFall(['2', D.W.cl('12', 'µg/Probe'), '7'])), /^Nach fachgerechter Durchführung/, 'eine im Bereich: B gilt trotzdem');
  const keine = clFall([D.W.cl('12', 'µg/Probe'), D.W.cl('13', 'µg/Probe')]), kt = utext(keine, 'Korrosionsschäden').split('\n');
  assert.equal(kt[1], '[Einordnung der Chlorid-Wischproben ergänzen] Die Einzelergebnisse sind dem Prüfbericht zu entnehmen.');
  assert.equal(kt.at(-1), '[Abschluss Chlorid ergänzen]');
  const ref = clFall(['8'], [[1, '', 'REF Flur Wand', 'Wischprobe']]), frei = clFall(['6', '2'], [[1, '', 'F-EG Küche Wand', 'Wischprobe'], [2, '', 'F-EG Flur Wand', 'Wischprobe']]);
  for (const m of [ref, frei]) {
    assert.equal(ende(m), '[Abschluss Chlorid ergänzen]', 'nur Referenz/Freimessung: kein „wird reduziert“');
    assert.ok(m.hinweise.includes('5.2: nur Referenzproben/Freimessungen – Abschluss (Variante A/B) bitte in Word ergänzen.'));
  }
  assert.match(utext(frei, 'Korrosionsschäden'), /Die Freimessungen ergaben 6 µg\/cm² \(Probe 1\) und 2 µg\/cm² \(Probe 2\)\./);
  const pak = modell({ ...B2, erg: D.erg([{ nr: 'P-1', proben: [[1, [{ p: 'Summe 16 EPA-PAK exkl. BG', r: '30', u: 'µg/Probe' }], 'PAK'], [2, [{ p: 'Summe 16 EPA-PAK exkl. BG', r: '5', u: 'µg/Probe' }], 'PAK']] }]) });
  assert.match(utext(pak, 'Organische Schadstoffe'), /\n\[Einordnung der PAK-Wischproben ergänzen\] Die Ergebnisse sind in Tabelle 1/);
  for (const g of ['[Abschluss Chlorid ergänzen]', '[Einordnung der Chlorid-Wischproben ergänzen]', '[Einordnung der PAK-Wischproben ergänzen]']) assert.ok(L.eintrag(g, 'brand'), g);
});

fall('Review: eine Probe in mehreren Prüfberichten – Werte zusammen, Wert je Fläche gewinnt (wie ResultKit uebersicht.ts)', () => {
  const m = modell({ ...mitForm(B2, { tabellen: true }), lk: D.lk({ chlorid: [[1, '', 'A', 'Wischprobe'], [2, '', 'B', 'Wischprobe']] }),
    erg: D.erg([{ nr: 'CL-1', proben: [[1, D.W.cl('7200', 'µg/Probe'), 'Chlorid'], [2, D.W.cl('1800', 'µg/Probe'), 'Chlorid']] },
      { nr: 'CL-2', proben: [[1, D.W.cl('12'), 'Chlorid'], [2, D.W.cl('3'), 'Chlorid']] }]) });
  assert.deepEqual(erg4(tabellen(m)[0]), [['12', 'fett'], ['3']]);
  assert.equal(tabellen(m)[0].kopf[3], 'Chlorid [µg/cm²]');
  assert.ok(!m.hinweise.some(h => /nicht einzuordnen/.test(h)));
  assert.equal(tabellen(m)[0].zeilen[0][1], '999-2026-0001101', 'Labor-Nr. aus dem Bericht des gewählten Werts');
});

fall('Review: „n. n.“/„unter BG“ ohne Einheit, keine doppelten Leerzeichen, vorläufiger Bericht „weitere“, Anhang B ohne „%“, PlanKit-Skalen', () => {
  const nn = modell({ ...B2, lk: D.lk({ pak: [[1, '', 'A', 'Wischprobe'], [2, '', 'REF Flur', 'Wischprobe'], [3, '', 'C', 'Wischprobe'], [4, '', 'D', 'Wischprobe']] }),
    erg: D.erg([{ nr: 'P-1', proben: [[1, D.W.pak('20'), 'PAK'], [2, D.W.pakNn(), 'PAK'], [3, D.W.pakNn(), 'PAK'], [4, D.W.pak('4'), 'PAK']] }]) });
  const t = utext(nn, 'Organische Schadstoffe');
  assert.match(t, /Die Referenzprobe \(Probe 2\) ergab n\. n\.\s/); assert.ok(!/n\. n\. µg/.test(t));
  assert.match(t, /festgestellt\. Bei Probe 3 war keine der untersuchten PAK-Einzelverbindungen/);
  for (const m of [nn, ...Object.values(F).map(f => modell(f))]) keineDoppelLeer(m);
  assert.match(utext(clFall(['n. n.']), 'Korrosionsschäden'), /ergab n\. n\. und liegt damit unterhalb/);
  // Prüfbericht nur mit weiteren Proben ist vorläufig → Hinweis nennt ihn
  const v = modell({ ...B2, lk: D.lk({ pak: [[1, '', 'A', 'Wischprobe']], sonstige: [[2, '', 'Schutt', 'Bauschutt', { notiz: 'Schwermetalle' }]] }),
    erg: D.erg([{ nr: 'P-1', proben: [[1, D.W.pak('20'), 'PAK']] }, { nr: 'S-1', vorlaeufig: true, proben: [[2, D.W.blei('40'), 'Sonstige']] }]) });
  assert.ok(v.hinweise.includes('Prüfbericht S-1 ist vorläufig – der Bericht bekommt die Kopfzeile „Vorläufig“.'));
  // Anhang B: bloße Zahl nur bei Einheit %
  assert.equal(BW.anhangB([{ p: 'Asbest', r: 'n. n.', u: '%', nwg: '0,001' }]), true);
  assert.equal(BW.anhangB([{ p: 'Asbest', r: 'n. n.', u: 'Masse-%', nwg: 'NWG 0,1' }]), false);
  assert.equal(BW.anhangB([{ p: 'Asbest', r: 'n. n.', u: '', nwg: '0,001' }]), null);
  assert.equal(BW.anhangB([{ p: 'Asbest', r: 'n. n.', u: '', nwg: '0,001 %' }]), true);
  // PlanKit: eigene Chlorid-/PAK-Skala oder andere Nutzung der Ergebniskarte → Hinweis
  const pl = modell(F.BR5_Gewerbe_Bohrmehl_Tabellen, { planSkalen: { usage: 'industrial', vds: ['Chlorid|mg/m²', 'Summe 16 EPA-PAK exkl. BG|µg/m²'] } });
  assert.ok(pl.hinweise.some(h => /^5\.2: In PlanKit ist für Chlorid eine eigene Skala eingestellt/.test(h)));
  assert.ok(pl.hinweise.some(h => /^5\.3: In PlanKit ist für Σ 16 EPA-PAK eine eigene Skala eingestellt/.test(h)));
  assert.ok(pl.hinweise.includes('5.3: Hintergrundreferenz 10 µg/m², in PlanKit ist für die Ergebniskarte „Gewerbe/Industrie“ (100 µg/m²) eingestellt – Bericht und Karte ordnen sonst verschieden ein.'));
  assert.ok(!modell(F.BR5_Gewerbe_Bohrmehl_Tabellen, { planSkalen: { usage: 'residential', vds: [] } }).hinweise.some(h => /PlanKit/.test(h)));
});

fall('Rolle gleich wie Projektzentrale archiv/auswertung.js (in CI liegt die Projektzentrale daneben; Rollen „quelle“/„brand“ braucht der Bericht nicht)', () => {
  const fs = require('node:fs'), path = require('node:path'), pz = path.join(__dirname, '..', '..', 'projektzentrale', 'archiv', 'auswertung.js');
  if (!fs.existsSync(pz)) { if (process.env.SPEKTRON_ORDNER_PFLICHT) assert.fail('Projektzentrale fehlt daneben'); console.log('   (Projektzentrale nicht daneben – übersprungen)'); return; }
  const P = require(pz), teile = ['', 'F-', 'f_', 'F ', 'REF', 'ref.', 'Referenz', 'unbelastet', 'Nullprobe', 'Hintergrund', 'Freimessung', 'nach Sanierung', 'nach der Sanierung',
    'Sanierungskontrolle', 'Refektorium', 'Prefab', 'EG Küche', 'Kleber', 'Brandraum', 'Ref-3', ' F-1 ', 'Ä-ref'];
  let n_ = 0;
  for (const a of teile) for (const b of teile) for (const c of ['', ' Wand', 'REF']) {
    const ref = a + b + c, desc = b + ' ' + a, pzR = P.rolleAuto(ref, desc);
    assert.equal(BW.rolleAuto(ref, desc), ['quelle', 'brand'].includes(pzR) ? '' : pzR, `${ref} | ${desc}`); n_++;
  }
  console.log(`   (Projektzentrale daneben: rolleAuto gleich, ${n_} Kombinationen)`);
});

/* ---------- Audit Kernkette (1.18.0): M3 Abgleich Chlorid/PAK, M4 Rollen als Annahme ---------- */
/** Kleines Brandprojekt: Wischproben [nr, liste, z2, wert]; Auftrag (LabelKit-Übergabe in _Ergebnisse.json) und Prüfbericht-Beschreibung je Probe */
function wisch(proben, { auftragDesc = {}, berichtDesc = {}, brand = {} } = {}) {
  const lkDaten = D.lk({ pak: proben.filter(p => p[1] === 'pak').map(([nr, , z2]) => [nr, '2026-10-14', z2, 'Wischprobe']),
    chlorid: proben.filter(p => p[1] === 'cl').map(([nr, , z2]) => [nr, '2026-10-14', z2, 'Wischprobe']) });
  const e = D.erg([{ nr: 'AR-999-2026-000501-01', proben: proben.map(([nr, l, , r]) => [nr, l === 'cl' ? D.W.cl(r) : D.W.pak(r), l === 'cl' ? 'Chlorid' : 'PAK']) }]);
  const desc = z2 => `${z2}, verrußt, Putz, 600 cm²`;   // wie ResultKit labelkit.ts description()
  e.auftrag = { proben: proben.map(([nr, , z2]) => ({ label: 'P' + nr, desc: auftragDesc[nr] != null ? auftragDesc[nr] : desc(z2) })) };
  e.berichte[0].proben.forEach(p => { const nr = +p.label.slice(1), z2 = proben.find(x => x[0] === nr)[2]; p.desc = berichtDesc[nr] != null ? berichtDesc[nr] : desc(z2); });
  return { pj: D.pj(), lk: lkDaten, erg: e, anlagen: D.anlagen({ brandgeruch: '' }), form: D.form({ gb: '1', umfang: { gebaeude: true }, ...brand }) };
}
const alles5 = m => text(m, 5);

fall('Audit M3: Entnahmestelle der Chlorid-/PAK-Wischproben wird mit dem Prüfbericht verglichen (Hinweis, Text unverändert)', () => {
  const proben = [[1, 'cl', 'EG Küche Brandraum Decke', '12,3'], [2, 'pak', 'EG Flur Wand', '85'], [4, 'pak', 'EG Küche Brandraum Decke', '140']];
  const gleich = modell(wisch(proben));
  assert.ok(!gleich.hinweise.some(h => /Entnahmestelle passt nicht/.test(h)), 'gleiche Beschreibung → kein Hinweis');
  const anders = modell(wisch(proben, { berichtDesc: { 4: 'OG Bad Wand, verrußt, Putz, 600 cm²' } }));
  assert.ok(anders.hinweise.includes('Probe 4: Entnahmestelle passt nicht – LabelKit „EG Küche Brandraum Decke, verrußt, Putz, 600 cm²“, Prüfbericht AR-999-2026-000501-01 „OG Bad Wand, verrußt, Putz, 600 cm²“ → in LabelKit oder beim Labor klären.'));
  assert.equal(anders.hinweise.filter(h => /Entnahmestelle passt nicht/.test(h)).length, 1);
  assert.deepEqual(anders.sperren, [], 'ABGLEICH_SPERRT bleibt aus');
  assert.equal(alles5(anders), alles5(gleich), 'Berichtstext unverändert');
  // LabelKit übergibt ungetrimmt: „EG Flur Wand “ → „EG Flur Wand , verrußt …“ – kein Unterschied (o2)
  const leer = modell(wisch(proben, { auftragDesc: { 2: 'EG Flur Wand , verrußt, Putz, 600 cm²', 1: 'EG Küche Brandraum Decke  , verrußt, Putz, 600 cm² ' } }));
  assert.ok(!leer.hinweise.some(h => /Entnahmestelle passt nicht/.test(h)), 'Leerzeichen am Ende → kein Hinweis');
  const cl = modell(wisch(proben, { berichtDesc: { 1: 'EG Küche Decke, verrußt, Putz, 600 cm²' } }));
  assert.ok(cl.hinweise.some(h => /^Probe 1: Entnahmestelle passt nicht/.test(h)), 'auch Chlorid');
});

fall('Audit M4: Rollen-Erklärung stimmt immer mit rolleAuto überein (Regel unverändert)', () => {
  const faelle_ = [['F 12 Lager Wand', ''], ['F-Trakt Flur Decke', ''], ['EG Hintergrundlager Wand', ''], ['EG Flur nach Sanierung der Decke 2019', ''],
    ['OG Wohnzimmer REF Wand', ''], ['Referenzstelle Keller', ''], ['Keller unbelastet', ''], ['Nullprobe Treppe', ''], ['Sanierungskontrolle Küche', ''],
    ['EG Küche F-1 Wand', ''], ['Freimessung Küche', ''], ['Refektorium Wand', ''], ['EG Küche', 'F_EG Küche Wand'], ['EG Küche', 'nach der Sanierung'],
    ['', 'Hintergrund OG'], ['F_Bad', 'REF'], ['EG Küche Brandraum Decke', 'EG Küche Brandraum Decke, verrußt'], ['f-eg', ''], ['', '']];
  for (const [z2, desc] of faelle_) {
    const g = BR.rolleGrund(z2, desc);
    assert.equal(g.rolle, BW.rolleAuto(z2, desc), `${z2} | ${desc}`);
    assert.equal(!!g.grund, !!g.rolle, `Grund nur mit Rolle: ${z2} | ${desc}`);
  }
  assert.equal(BR.rolleGrund('F 12 Lager Wand', '').grund, 'Raum/Ort „F 12 Lager Wand“ beginnt mit „F “');
  assert.equal(BR.rolleGrund('EG Hintergrundlager Wand', '').grund, '„Hintergrund“ in Raum/Ort „EG Hintergrundlager Wand“');
  assert.equal(BR.rolleGrund('EG Flur nach Sanierung der Decke 2019', '').grund, '„nach Sanierung“ in Raum/Ort „EG Flur nach Sanierung der Decke 2019“');
  assert.equal(BR.rolleGrund('EG Küche', 'F_EG Küche Wand').grund, 'Beschreibung im Prüfbericht „F_EG Küche Wand“ beginnt mit „F_“');
});

fall('Audit M4: automatisch angenommene Freimessung/Referenz = Annahme; „Normale Probe“ wertet regulär, Namen bleiben', () => {
  const proben = [[1, 'pak', 'EG Küche Brandraum Decke', '140'], [2, 'pak', 'F 12 Lager Wand', '950'], [3, 'pak', 'EG Hintergrundlager Wand', '12'],
    [4, 'pak', 'F-Trakt Flur Decke', '30'], [5, 'pak', 'EG Flur nach Sanierung der Decke 2019', '40']];
  const m = modell(wisch(proben));
  const an = m.annahmen.filter(a => a.id.startsWith('rolle:'));
  assert.deepEqual(an.map(a => a.text), [
    'Probe 2 als Freimessung angenommen – Raum/Ort „F 12 Lager Wand“ beginnt mit „F “. Sie zählt nicht in der Einordnung und steht im Bericht als Freimessung.',
    'Probe 3 als Referenzprobe angenommen – „Hintergrund“ in Raum/Ort „EG Hintergrundlager Wand“. Sie zählt nicht in der Einordnung und steht im Bericht als Referenzprobe.',
    'Probe 4 als Freimessung angenommen – Raum/Ort „F-Trakt Flur Decke“ beginnt mit „F-“. Sie zählt nicht in der Einordnung und steht im Bericht als Freimessung.',
    'Probe 5 als Freimessung angenommen – „nach Sanierung“ in Raum/Ort „EG Flur nach Sanierung der Decke 2019“. Sie zählt nicht in der Einordnung und steht im Bericht als Freimessung.']);
  assert.deepEqual(an[0], { id: 'rolle:P2', text: an[0].text, wert: 'frei', labels: ['P2'] });
  assert.match(alles5(m), /Die Freimessungen ergaben 950 µg\/m² \(Probe 2\)/, 'Bericht wie bisher (Rolle aus dem Namen)');
  // ✓ stimmt → keine Annahme mehr, Text gleich
  const ok = modell(wisch(proben, { brand: { rolle: { P2: { auto: 'frei', wahl: 'ok' } } } }));
  assert.ok(!ok.annahmen.some(a => a.id === 'rolle:P2')); assert.equal(alles5(ok), alles5(m));
  // Normale Probe → zählt regulär, Hinweis mit Rückgängig; Probenbezeichnung im Bericht bleibt
  const nein = modell(wisch(proben, { brand: { rolle: { P2: { auto: 'frei', wahl: 'keine' } } } }));
  assert.ok(!nein.annahmen.some(a => a.id === 'rolle:P2'));
  const h = nein.hinweise.find(x => /^Probe 2 wird als normale Probe/.test(x));
  assert.equal(h, 'Probe 2 wird als normale Probe eingeordnet (deine Wahl in BerichtKit, angenommen war Freimessung – Raum/Ort „F 12 Lager Wand“ beginnt mit „F “). Das Datenarchiv der Projektzentrale übernimmt die Wahl, außer dort steht unter „Zuordnen“ eine eigene Korrektur; nur „Übersicht drucken“ in ResultKit geht weiter nach dem Namen. Umbenennen in LabelKit geht nur, solange die Proben noch nicht beim Labor sind.');
  assert.doesNotMatch(h, /LabelKit umbenennen|in LabelKit umbenennen/);
  assert.deepEqual(nein.hinweisAktionen[h], { rolleZurueck: ['P2'] });
  assert.doesNotMatch(alles5(nein), /Freimessungen? \(Probe 2\)|950 µg\/m² \(Probe 2\)\./);
  assert.match(alles5(nein), /950/); assert.match(alles5(nein), /F 12 Lager Wand/, 'Raum/Ort steht unverändert im Bericht');
  // Wahl gilt nur für die angenommene Rolle: ergibt der Name später eine andere, wird wieder gefragt
  const alt = modell(wisch(proben, { brand: { rolle: { P2: { auto: 'referenz', wahl: 'keine' } } } }));
  assert.ok(alt.annahmen.some(a => a.id === 'rolle:P2')); assert.equal(alles5(alt), alles5(m));
});

fall('Audit M4: gleicher Raum/Ort + gleiche Rolle = eine Annahme (Chlorid und PAK an derselben Referenzstelle)', () => {
  const m = modell(F.BR1_voll_Versicherung);
  const an = m.annahmen.filter(a => a.id.startsWith('rolle:'));
  assert.deepEqual(an.map(a => [a.id, a.labels]), [['rolle:P3,P6', ['P3', 'P6']], ['rolle:P7', ['P7']]]);
  assert.equal(an[0].text, 'Proben 3 und 6 als Referenzproben angenommen – „REF“ in Raum/Ort „OG Wohnzimmer REF Wand“. Sie zählen nicht in der Einordnung und stehen im Bericht als Referenzproben.');
  const beide = { P3: { auto: 'referenz', wahl: 'keine' }, P6: { auto: 'referenz', wahl: 'keine' } };
  const n_ = modell(mitForm(F.BR1_voll_Versicherung, { rolle: beide }));
  assert.ok(!n_.annahmen.some(a => a.id === 'rolle:P3,P6'));
  const h = n_.hinweise.filter(x => /werden als normale Proben eingeordnet/.test(x));
  assert.equal(h.length, 1); assert.match(h[0], /^Proben 3 und 6 werden als normale Proben eingeordnet \(deine Wahl in BerichtKit, angenommen war Referenzproben – „REF“/);
  assert.deepEqual(n_.hinweisAktionen[h[0]], { rolleZurueck: ['P3', 'P6'] });
  // nur eine der beiden bestätigt → die andere bleibt als eigene Zeile
  const eine_ = modell(mitForm(F.BR1_voll_Versicherung, { rolle: { P3: { auto: 'referenz', wahl: 'ok' } } }));
  assert.deepEqual(eine_.annahmen.filter(a => a.id.startsWith('rolle:')).map(a => a.id), ['rolle:P6', 'rolle:P7']);
});

fall('B2 (Audit Lauf 2): Brandbericht – geänderte Prüfberichte und fremdes Projekt sperren, nur LabelKit nicht', () => {
  const st = { fremd: '', labor: { neu: ['AR-9-02.xml'], fehlt: [], geaendert: [] }, laborAnders: true, labelkitAnders: false, uebernommen: '2026-10-20' };
  assert.ok(modell(F.BR1_voll_Versicherung, { ergStand: st }).sperren.some(x => /„Laborergebnisse“ haben sich seit der Übernahme in ResultKit \(übernommen am 20\.10\.2026\) geändert \(neu: „AR-9-02\.xml“\)/.test(x)));
  const ohne = modell(F.BR1_voll_Versicherung).sperren;
  assert.deepEqual(modell(F.BR1_voll_Versicherung, { ergStand: { ...st, laborAnders: false, labelkitAnders: true } }).sperren, ohne, 'nur LabelKit: keine zusätzliche Sperre');
  assert.ok(modell(F.BR1_voll_Versicherung, { ergStand: { ...st, laborAnders: false, fremd: '25.0100' } }).sperren.some(x => /gehören zu Projekt 25\.0100/.test(x)));
});

/* Chlorid im Bericht immer in µg/cm² (Plan berichtkit-chlorid-einheit-plan.md, Rückmeldung R-20261117-143433-VD) */
/* Ab 1.24.0 kein Vermerk zur Umrechnung im Bericht (Entscheidung Basti 26.11.2026) – in keiner Variante (Einzahl, Mehrzahl, ohne Anlagen-Nr.),
   mit und ohne „Ergebnistabellen“. Der Hinweis in der Seitenleiste bleibt (nur App). */
const ohneVermerk = (m, was) => { const t = utext(m, 'Korrosionsschäden');
  assert.ok(!/umgerechnet|10 mg\/m² = 1 µg\/cm²|weis(t|en) die Chloridgehalte/.test(t), `${was}: kein Vermerk in 5.2\n${t}`); return t; };
const CODEX_HINWEIS = /in mg\/m² – Vermerk|in Word anpassen/;
const HINWEIS_UMGERECHNET = 'Chlorid: Der Prüfbericht gibt mg/m² an – im Bericht in µg/cm² umgerechnet.';
const mgm2 = r => D.W.cl(r, 'mg/m²');
/** wie clFall, mit Haken „Ergebnistabellen“ */
const clTab = (proben, lkChlorid) => modell({ ...B2, lk: D.lk({ chlorid: lkChlorid || proben.map((x, i) => [i + 1, '', 'Raum ' + (i + 1), 'Wischprobe']) }),
  erg: D.erg([{ nr: 'CL-1', proben: proben.map((w, i) => [i + 1, Array.isArray(w) ? w : D.W.cl(w), 'Chlorid']) }]), form: { ...B2.form, brand: { ...B2.form.brand, tabellen: true } } });

fall('Chlorid µg/cm²: Komma verschieben auf dem Text des Prüfberichts – keine Rundung, keine Gleitkomma-Rechnung', () => {
  const BW = require('../bericht-bewertung.js');
  for (const [ein, aus] of [['47', '4,7'], ['120', '12'], ['100', '10'], ['100,1', '10,01'], ['5', '0,5'], ['< 5', '< 0,5'], ['<5', '<0,5'], ['50', '5'],
    ['0,5', '0,05'], ['100,0', '10,00'], ['1 250', '125'], ['1.250,5', '125,05'], ['(< 5)', '(< 0,5)'], ['100,00004', '10,000004'], ['0', '0']])
    assert.equal(BW.kommaVerschieben(ein), aus, ein);
  for (const t of ['1.250', '2,5e3', '> 50', 'n. n.', 'n. b.', '', 'abc', '-5']) assert.equal(BW.kommaVerschieben(t), null, t);
  // Anzeige nur für einzuordnende Werte in mg/m²; alles andere bleibt wie im Prüfbericht (null)
  const an = (r, u) => BW.chloridAnzeige({ r, u });
  assert.deepEqual(an('47', 'mg/m²'), { r: '4,7', u: 'µg/cm²' }); assert.deepEqual(an('100', 'mg/m2'), { r: '10', u: 'µg/cm²' });
  assert.deepEqual(an('n. n.', 'mg/m²'), { r: 'n. n.', u: 'µg/cm²' }); assert.deepEqual(an('unter BG', 'mg/m²'), { r: 'unter BG', u: 'µg/cm²' });
  for (const [r, u] of [['47', 'µg/cm²'], ['1.250', 'mg/m²'], ['n. b.', 'mg/m²'], ['< 60', 'mg/m²'], ['12', 'µg/Probe'], ['2,5e3', 'mg/m²'], ['0,02', 'M.-%']])
    assert.equal(an(r, u), null, `${r} ${u}`);
  // Einordnung unverändert mit dem Rohwert: 100 mg/m² im Bereich, 100,1 darüber (KORROSION-CHLORID v2) – Anzeige und Einordnung widersprechen sich nicht
  assert.deepEqual(['47', '100', '100,1', '< 5'].map(r => BW.chloridStufe({ r, u: 'mg/m²' })), [0, 1, 2, 0]);
  assert.deepEqual(['4,7', '10', '10,01', '< 0,5'].map(r => BW.chloridStufe({ r, u: 'µg/cm²' })), [0, 1, 2, 0], 'umgerechnet gleich eingeordnet');
});

fall('Chlorid µg/cm²: 47 / 100 / 100,1 / „< 5“ mg/m² – Spanne, höchster Wert, Tabelle, kein Vermerk mit und ohne Tabelle, Hinweis', () => {
  const tab = (proben, tabellen_) => modell({ ...B2, lk: D.lk({ chlorid: proben.map((x, i) => [i + 1, '', 'Raum ' + (i + 1), 'Wischprobe']) }),
    erg: D.erg([{ nr: 'CL-1', proben: proben.map((r, i) => [i + 1, mgm2(r), 'Chlorid']) }]), form: { ...B2.form, brand: { ...B2.form.brand, tabellen: tabellen_ } } });
  const m = tab(['47', '100', '100,1', '< 5'], true), t = utext(m, 'Korrosionsschäden').split('\n');
  assert.equal(t[1], 'Die oberhalb der Bestimmungsgrenze ermittelten Chloridflächenbelastungen liegen zwischen 4,7 und 10,01 µg/cm². Von den vier Chlorid-Wischproben liegt eine oberhalb der korrosionschemisch relevanten Größenordnung (Probe 3), eine in diesem Bereich (Probe 2) und zwei darunter. Die höchste Belastung wurde mit 10,01 µg/cm² in Probe 3 (Raum 3) festgestellt. Bei Probe 4 lag der Chloridgehalt unterhalb der Bestimmungsgrenze. Die Ergebnisse sind in Tabelle 1 zusammengefasst.');
  ohneVermerk(m, 'mit Tabelle');
  assert.equal(tabellen(m)[0].kopf[3], 'Chlorid [µg/cm²]');
  assert.deepEqual(erg4(tabellen(m)[0]), [['4,7'], ['10'], ['10,01', 'fett'], ['< 0,5']], 'genau 10 µg/cm² ist nicht hervorgehoben');
  assert.ok(m.hinweise.includes(HINWEIS_UMGERECHNET)); assert.deepEqual(m.sperren, [], 'Hinweis ohne Sperre');
  assert.ok(!t[1].includes('mg/m²'), 'kein mg/m² im Text');
  // ohne „Ergebnistabellen“: der Absatz endet mit dem Verweis auf den Prüfbericht, kein Vermerk dahinter
  const ot = tab(['47', '100', '100,1', '< 5'], false), o = ohneVermerk(ot, 'ohne Tabelle').split('\n')[1];
  assert.ok(o.endsWith('Bei Probe 4 lag der Chloridgehalt unterhalb der Bestimmungsgrenze. Die Einzelergebnisse sind dem Prüfbericht zu entnehmen.'), o);
  assert.ok(!o.includes('mg/m²')); assert.ok(ot.hinweise.includes(HINWEIS_UMGERECHNET), 'Hinweis in der Seitenleiste bleibt');
  // nur eine Probe: Satz mit Wert und Einordnung; 100 mg/m² = genau 10 µg/cm² „im Bereich“
  for (const r of ['47', '100', '100,1', '< 5']) for (const tb of [true, false]) ohneVermerk(tab([r], tb), `eine Probe ${r} mg/m², Tabelle ${tb}`);
  assert.match(utext(tab(['100'], false), 'Korrosionsschäden'), /Die Chlorid-Wischprobe \(Probe 1, Raum 1\) ergab 10 µg\/cm² und liegt damit im Bereich der korrosionschemisch relevanten Größenordnung\./);
  assert.match(utext(tab(['100,1'], false), 'Korrosionsschäden'), /ergab 10,01 µg\/cm² und liegt damit oberhalb /);
  // Referenzprobe/Freimessung in mg/m²: eigener Satz in µg/cm²
  const ref = clFall([mgm2('120'), mgm2('47'), mgm2('< 5')], [[1, '', 'Raum 1', 'Wischprobe'], [2, '', 'Raum 2', 'Wischprobe'], [3, '', 'REF Büro', 'Wischprobe']]);
  assert.match(ohneVermerk(ref, 'Referenz'), /Die Referenzprobe \(Probe 3\) ergab < 0,5 µg\/cm²\./);
  const frei = clFall([mgm2('120'), mgm2('35'), mgm2('20')], [[1, '', 'Raum 1', 'Wischprobe'], [2, '', 'F-Raum 1', 'Wischprobe'], [3, '', 'F-Raum 2', 'Wischprobe']]);
  assert.match(ohneVermerk(frei, 'Freimessung'), /Die Freimessungen ergaben 3,5 µg\/cm² \(Probe 2\) und 2 µg\/cm² \(Probe 3\)\./);
  // Abschluss A/B aus dem Rohwert: alles unter 50 mg/m² → A
  assert.match(utext(tab(['47', '12'], false), 'Korrosionsschäden'), /\nEine korrosionschemisch relevante Chloridbelastung liegt nicht vor\.$/);
});

fall('Chlorid µg/cm²: gemischte Einheiten, mehrere Prüfberichte, ohne Anlagen-Nr. – alle in µg/cm², Tabelle vollständig, kein Vermerk', () => {
  const zweiE = { ...B2, lk: D.lk({ chlorid: [1, 2, 3].map(i => [i, '', 'Raum ' + i, 'Wischprobe']) }),
    erg: D.erg([{ nr: 'CL-1', proben: [[1, D.W.cl('12'), 'Chlorid'], [3, D.W.cl('3'), 'Chlorid']] }, { nr: 'CL-2', proben: [[2, mgm2('60'), 'Chlorid']] }]) };
  const zwei = modell(mitForm(zweiE, { tabellen: false }));
  const t = utext(zwei, 'Korrosionsschäden').split('\n')[1];
  assert.match(t, /^Die ermittelten Chloridflächenbelastungen liegen zwischen 3 und 12 µg\/cm²\./);
  assert.ok(t.endsWith('Die Einzelergebnisse sind den Prüfberichten zu entnehmen.'), t); ohneVermerk(zwei, 'zwei Prüfberichte, einer in mg/m²');
  assert.ok(zwei.hinweise.includes(HINWEIS_UMGERECHNET));
  const zweiTab = modell({ ...zweiE, form: { ...B2.form, brand: { ...B2.form.brand, tabellen: true } } });
  assert.equal(tabellen(zweiTab)[0].kopf[3], 'Chlorid [µg/cm²]'); ohneVermerk(zweiTab, 'zwei Prüfberichte, mit Tabelle');
  assert.deepEqual(erg4(tabellen(zweiTab)[0], [0, 3]), [['1', '12', 'fett'], ['2', '6'], ['3', '3']]);
  // ein Prüfbericht, beide Einheiten
  const ein = clTab(['12', mgm2('60'), '3']);
  assert.equal(tabellen(ein)[0].kopf[3], 'Chlorid [µg/cm²]'); ohneVermerk(ein, 'ein Prüfbericht, beide Einheiten');
  // zwei betroffene Prüfberichte (bis 1.23.1 Mehrzahl „Die Prüfberichte (Anlagen 1 und 2) weisen …“) – mit und ohne Tabelle kein Vermerk
  const beideE = { erg: D.erg([{ nr: 'CL-1', proben: [[1, mgm2('120'), 'Chlorid']] }, { nr: 'CL-2', proben: [[2, mgm2('47'), 'Chlorid']] }]) };
  const beide = clFall(null, [1, 2].map(i => [i, '', 'Raum ' + i, 'Wischprobe']), beideE);
  assert.ok(ohneVermerk(beide, 'Mehrzahl').split('\n')[1].endsWith('Die Einzelergebnisse sind den Prüfberichten zu entnehmen.'));
  ohneVermerk(modell({ ...B2, lk: D.lk({ chlorid: [1, 2].map(i => [i, '', 'Raum ' + i, 'Wischprobe']) }), ...beideE, form: { ...B2.form, brand: { ...B2.form.brand, tabellen: true } } }), 'Mehrzahl, mit Tabelle');
  // Prüfbericht ohne Nummer (bis 1.23.1 „Der Prüfbericht weist …“ ohne Klammer) – kein Vermerk, Werte trotzdem in µg/cm²
  const ohneNrE = { erg: D.erg([{ nr: '', proben: [[1, mgm2('120'), 'Chlorid'], [2, mgm2('47'), 'Chlorid']] }]) };
  const ohneNr = clFall(null, [1, 2].map(i => [i, '', 'Raum ' + i, 'Wischprobe']), ohneNrE);
  assert.match(ohneVermerk(ohneNr, 'ohne Anlagen-Nr.'), /liegen zwischen 4,7 und 12 µg\/cm²/);
  ohneVermerk(modell({ ...B2, lk: D.lk({ chlorid: [1, 2].map(i => [i, '', 'Raum ' + i, 'Wischprobe']) }), ...ohneNrE, form: { ...B2.form, brand: { ...B2.form.brand, tabellen: true } } }), 'ohne Anlagen-Nr., mit Tabelle');
});

fall('Chlorid µg/cm²: nicht einzuordnende Werte bleiben wie im Prüfbericht („–“ + Hinweis); Material und Bohrmehl unverändert', () => {
  const m = clTab([mgm2('1.250'), mgm2('47'), D.W.cl('12', 'µg/Probe'), mgm2('n. b.')]);
  assert.equal(tabellen(m)[0].kopf[3], 'Chlorid', 'eine Zelle bleibt in mg/m² → Einheit je Zelle');
  assert.deepEqual(erg4(tabellen(m)[0]), [['1.250 mg/m²'], ['4,7 µg/cm²'], ['12 µg/Probe'], ['n. b.']]);
  assert.equal(tabellen(m)[0].legende, LEG_CL + '. Nicht eingeordnet: Proben 1, 3 und 4.');
  for (const w of ['„1.250 mg/m²“', '„12 µg/Probe“', '„n. b.“']) assert.ok(m.hinweise.some(h => h.includes(`Chlorid ${w} nicht einzuordnen`)), w);
  // Codex PR #33 (bis 1.23.1): „Probe n bleibt in mg/m² – Vermerk in 5.2 in Word anpassen.“ – ab 1.24.0 ohne Vermerk entfallen;
  // die Werte haben weiter ihren „nicht einzuordnen“-Hinweis
  assert.ok(!m.hinweise.some(h => CODEX_HINWEIS.test(h)), m.hinweise.join('\n')); ohneVermerk(m, 'Codex-Fall');
  const zweiMg = clTab([mgm2('1.250'), mgm2('47'), mgm2('< 60')]);
  assert.ok(!zweiMg.hinweise.some(h => CODEX_HINWEIS.test(h)), zweiMg.hinweise.join('\n')); ohneVermerk(zweiMg, 'Codex-Fall, zwei Proben');
  for (const w of ['„1.250 mg/m²“', '„< 60 mg/m²“']) assert.ok(zweiMg.hinweise.some(h => h.includes(`Chlorid ${w} nicht einzuordnen`)), w);
  assert.ok(!clFall([mgm2('1.250'), mgm2('47')]).hinweise.some(h => CODEX_HINWEIS.test(h)), 'ohne Tabelle');
  // nur nicht einzuordnende in mg/m²: nichts umgerechnet → kein Hinweis „umgerechnet“
  const nichts = clFall([mgm2('1.250'), mgm2('n. b.')]);
  assert.ok(!utext(nichts, 'Korrosionsschäden').includes('umgerechnet')); assert.ok(!nichts.hinweise.includes(HINWEIS_UMGERECHNET));
  // Zahl, die labNumber liest, aber nicht als Text verschiebbar ist (Exponent): bleibt mg/m², eigener Hinweis
  const exp = clFall([mgm2('2,5e1'), '3']);
  assert.ok(exp.hinweise.some(h => /Probe 1: Chlorid „2,5e1 mg\/m²“ lässt sich nicht als Text in µg\/cm² umrechnen/.test(h)));
  // Chlorid-Materialprobe und Bohrmehl (BR5) bleiben in ihrer Einheit; Material in mg/m² wird nicht angefasst
  const g = utext(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen), 'Korrosionsschäden').split('\n');
  assert.match(g[2], /Chloridgehalt von 0,02 M\.-% ermittelt/); assert.deepEqual(tabellen(modell(F.BR5_Gewerbe_Bohrmehl_Tabellen))[1].zeilen, [['12, 13', 'Verkaufsraum Stütze', '1.200', '450']]);
  const mat = clFall([mgm2('120'), mgm2('300')], [[1, '', 'Raum 1', 'Wischprobe'], [2, '', 'Putz', 'Putze / Spachtelmassen']]);
  assert.match(utext(mat, 'Korrosionsschäden'), /an der Materialprobe \(Probe 2, Putz\) ein Chloridgehalt von 300 mg\/m² ermittelt/);
});

fall('Chlorid µg/cm²: Projekt nur in µg/cm² – kein Hinweis, Text unverändert', () => {
  const m = modell(F.BR1_voll_Versicherung), t = utext(m, 'Korrosionsschäden');
  assert.ok(!/umgerechnet|mg\/m²/.test(t)); assert.ok(!m.hinweise.includes(HINWEIS_UMGERECHNET));
  assert.deepEqual(tabellen(m)[0].zeilen.map(z => z[3]), ['12,3', '4,1', '< 0,5']);
  const golden = require('./daten/brand-golden.json').BR1_voll_Versicherung;
  assert.deepEqual(JSON.parse(JSON.stringify(m.abschnitte)), golden.abschnitte, 'BR1 wie festgeschrieben');
});

console.log(`Brandbericht: ${n} Fälle bestanden.`);
