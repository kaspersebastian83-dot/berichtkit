// BerichtKit im echten Browser (Chromium): Archiv- und Projektordner werden im privaten Dateisystem des Browsers (OPFS)
// nachgebaut – mit erfundenen Daten. Geprüft: Öffnen über #projekt=, Vorschau, Einstellungen, Word-Datei in „Mitteilungen“.
// node tests/browser.cjs [chromium]   (Playwright wird in CI installiert; lokal reicht ein vorhandenes playwright)
// Mit BERICHT_AUSGABE=<Ordner> wird die erzeugte Word-Datei dort abgelegt (zum Ansehen).
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const { chromium } = require('playwright');
const B = require('./daten/beispiel.cjs');
const ROOT = path.join(__dirname, '..');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const PROJEKT = '99.9001 Musterweg Musterstadt Tst';
/** Eine Datei aus einem ZIP lesen (Word-Datei → word/document.xml) – ohne Bibliothek */
function zipDatei(buf, name) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0, n = buf.readUInt16LE(eocd + 10); i < n; i++) {
    const methode = buf.readUInt16LE(p + 10), groesse = buf.readUInt32LE(p + 20), lName = buf.readUInt16LE(p + 28), ofs = buf.readUInt32LE(p + 42);
    if (buf.toString('utf8', p + 46, p + 46 + lName) === name) {
      const start = ofs + 30 + buf.readUInt16LE(ofs + 26) + buf.readUInt16LE(ofs + 28), daten = buf.subarray(start, start + groesse);
      return (methode === 8 ? zlib.inflateRawSync(daten) : daten).toString('utf8');
    }
    p += 46 + lName + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return null;
}
// FotoKit hält die Deckblattangaben aus _Projekt.json in „projekt“ (applyPJ) – ab 1.19.0 vergleicht BerichtKit sie (o15)
const fkDeckblatt = pj => Object.fromEntries([['objekt', 'objekt'], ['ereignis', 'schadenereignis'], ['sdatum', 'schadendatum'], ['ort', 'ortstermin']]
  .filter(([, pk]) => String(pj[pk] || '').trim()).map(([k, pk]) => [k, String(pj[pk]).trim()]));
const daten = {
  pj: B.pj(),
  // P3 in LabelKit storniert (4.49.0), der Prüfbericht hat trotzdem einen Wert dafür
  lk: { ...B.lk([[1, '2026-10-16', 'Umkleide Schwimmbad', 'Fliesenkleber', 'Bituminöse Proben / Kleber'], [2, '2026-10-16', 'Dachboden', 'Dämmstoff Mineralwolle', 'Sonstige'],
    [3, '2026-10-16', 'Heizungskeller', 'Rohrisolierung', 'Rohrisolierungen (Gips-Basis)', B.STORNO]]), nrSchutz: 1 },
  erg: B.erg([[1, 'chrysotil'], [2, 'kmf'], [3, 'kein']]),
  ma: { format: 'spektron-mitarbeiter', version: 1, personen: B.mitarbeiter },
  fk: { app: 'Bildumbenenner', format: 1, reihenfolge: ['01_P1_Fliesenkleber.jpg'], bilder: { '01_P1_Fliesenkleber.jpg': { beschreibung: 'Fliesenkleber', probe: 'P1' }, '02_alt.jpg': { aussortiert: true, probe: 'P1' } },
    projekt: { anlage: 'Anlage 2', ...fkDeckblatt(B.pj()) }, dokuGeaendert: '2026-10-30T09:00:00.000Z',
    bilddoku: { dateien: ['Bilddokumentation_99.9001_Musterstadt_2026-10-30_Teil_1_von_2.pdf', 'Bilddokumentation_99.9001_Musterstadt_2026-10-30_Teil_2_von_2.pdf'], erstellt: '2026-10-30T10:00:00.000Z', anlage: 'Anlage 2' } },
};

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
  const context = await browser.newContext();
  // Archiv-Handle wie aus „mosaik-suite“/„archiv“: direkt aus dem OPFS geliefert. Ein Ordner-Handle aus IndexedDB zurückzulesen
  // bringt manche Headless-Chromium-Builds zum Absturz; die Projektzentrale legt es im echten Browser genauso ab.
  await context.addInitScript(() => {
    const orig = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (k) {
      if (k !== 'archiv' || this.name !== 'kv') return orig.call(this, k);
      const req = { result: undefined, error: null, onsuccess: null, onerror: null };
      navigator.storage.getDirectory().then(r => r.getDirectoryHandle('Archiv')).then(
        h => { req.result = h; if (req.onsuccess) req.onsuccess({ target: req }); },
        () => { if (req.onsuccess) req.onsuccess({ target: req }); });
      return req;
    };
  });
  // Ab BerichtKit 1.29.1 ist die Rückfrage „Noch n Lücken im Bericht“ ein eigener Dialog (vorher Browser-confirm, hier mit
  // page.on('dialog') bestätigt): genauso bestätigen und mitschreiben – sessionStorage „test:luecken“ (Titel, Knöpfe, Fokus)
  await context.addInitScript(() => {
    new MutationObserver(ms => { for (const m of ms) {
      const d = m.target; if (d.id !== 'dlgFrage' || !d.open || !/^Noch \d+ Lücken? im Bericht$/.test(d.querySelector('#frTitel').textContent)) continue;
      const log = JSON.parse(sessionStorage.getItem('test:luecken') || '[]');
      log.push({ titel: d.querySelector('#frTitel').textContent, text: d.querySelector('#frText').textContent,
        knoepfe: [...d.querySelectorAll('#frKnoepfe button')].map(b => b.textContent), fokus: document.activeElement && document.activeElement.textContent });
      sessionStorage.setItem('test:luecken', JSON.stringify(log));
      setTimeout(() => d.querySelector('#frKnoepfe button[value="ja"]').click());
    } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] });
  });
  const page = await context.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message)); page.on('console', m => { if (m.type() === 'error') fehler.push(m.text()); });
  const dialoge = []; page.on('dialog', d => { dialoge.push(d.message()); d.accept(); });
  const lueckenFragen = async () => JSON.parse(await page.evaluate(() => sessionStorage.getItem('test:luecken') || '[]'));
  try {
    await page.goto(url + 'index.html');
    await page.waitForSelector('#start:not([hidden])');
    // Archiv im OPFS anlegen (Ordner „Archiv“ – BerichtKit bekommt ihn als „archiv“, siehe oben)
    await page.evaluate(async ({ PROJEKT, daten }) => {
      const root = await navigator.storage.getDirectory();
      const archiv = await root.getDirectoryHandle('Archiv', { create: true });
      const schreib = async (dir, pfad, inhalt) => {
        const teile = pfad.split('/'); let d = dir;
        for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t, { create: true });
        const w = await (await d.getFileHandle(teile.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close();
      };
      const c = document.createElement('canvas'); c.width = 800; c.height = 450; const x = c.getContext('2d');
      x.fillStyle = '#c9b38a'; x.fillRect(0, 0, 800, 450); x.fillStyle = '#333'; x.font = '60px sans-serif'; x.fillText('Probe 1', 250, 240);
      const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', .9));
      await schreib(archiv, '_Spektron-Mitarbeiter.json', JSON.stringify(daten.ma));
      const p = PROJEKT + '/';
      await schreib(archiv, p + '_Spektron/_Projekt.json', JSON.stringify(daten.pj));
      await schreib(archiv, p + '_Spektron/LabelKit/99.9001_16.10.2026_Daten.json', JSON.stringify(daten.lk));
      await schreib(archiv, p + '_Spektron/ResultKit/_Ergebnisse.json', JSON.stringify(daten.erg));
      await schreib(archiv, p + '_Spektron/FotoKit/_Bildumbenenner.json', JSON.stringify(daten.fk));
      await schreib(archiv, p + 'Fotos/01_P1_Fliesenkleber.jpg', jpg);
      await schreib(archiv, p + 'Mitteilungen/1._Mitteilung_99.9001.docx', 'alt');
      // Anlagen: Bilddoku in zwei Teilen (FotoKit), Probenplan-PDF nach der PlanKit-Datei (aktuell), Raumbuch (optional)
      await schreib(archiv, p + '_Spektron/PlanKit/Probenplan ' + PROJEKT + '.probenplan', '{"plan":1}');
      await new Promise(r => setTimeout(r, 30));
      for (const t of [1, 2]) await schreib(archiv, p + `Fotos/Bilddokumentation_99.9001_Musterstadt_2026-10-30_Teil_${t}_von_2.pdf`, '%PDF-1.4 Teil ' + t);
      await schreib(archiv, p + 'Pläne/Probenplan ' + PROJEKT + '.pdf', '%PDF-1.4 Plan');
      await schreib(archiv, p + 'Mitteilungen/99.9001_Raumbuch_2026-10-30.docx', 'PK');
    }, { PROJEKT, daten });

    // Dateien im Projektordner lesen/ändern (wie ein Kollege oder eine andere App)
    const projektDatei = (pfad, inhalt) => page.evaluate(async ({ P, pfad, inhalt }) => {
      let d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const teile = pfad.split('/'); for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t, { create: inhalt != null });
      if (inhalt == null) { try { return await (await (await d.getFileHandle(teile.at(-1))).getFile()).text(); } catch (e) { return null; } }
      const w = await (await d.getFileHandle(teile.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close(); return inhalt;
    }, { P: PROJEKT, pfad, inhalt });
    const heuteISO = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });

    // Öffnen wie aus der Projektzentrale
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT));
    await page.waitForSelector('#app:not([hidden]) .blatt');
    // 1.26.0: ortstermine.js ist geladen – die Projektsicht kennt alle Ortstermine (nicht nur Termin 1)
    assert.deepEqual(await page.evaluate(() => [typeof Ortstermine, BerichtText.projektSicht({ ortstermin: '2026-08-12', weitereOrtstermine: [{ id: 't2', datum: '2026-08-20' }] }).ortstermine]),
      ['object', ['2026-08-12', '2026-08-20']]);
    // Karten (1.16.0): alle aufklappen, wenn ein Test in Feldern arbeitet – zugeklappt sind Felder nicht klickbar
    const alleAuf = () => page.evaluate(() => document.querySelectorAll('#app details').forEach(d => { d.open = true; }));
    assert.ok((await page.title()).includes(PROJEKT), 'Projekt im Fenstertitel');
    // Beim Öffnen ist genau die erste Karte mit offenen Stellen aufgeklappt (Versicherer angenommen → Bericht & Auftrag)
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('details.karte')].filter(d => d.open).map(d => d.id)), ['karte1']);
    assert.match(await page.textContent('#zus1'), /^Mitteilung 2 · \d\d\.\d\d\.\d{4} · mit Versicherung$/, 'Zusammenfassung der Karte');
    assert.equal(await page.textContent('#offen4'), '1 offen', 'Labor fehlt: Karte Anlagen & Unterschrift');
    assert.equal(await page.inputValue('#fMitteilung'), '2', 'nächste freie Mitteilung');
    let v = await page.textContent('#vorschau');
    assert.match(v, /Untersuchung auf Asbest und künstliche Mineralfasern \(KMF\)/);
    assert.match(v, /Am 05\.10\.2026 wurde unser Büro durch die Beispiel Versicherung AG beauftragt/);
    assert.match(v, /In Probe 1 \(Material: Fliesenkleber\) wurde Asbest nachgewiesen: Chrysotil, 5 - 20 %\./);
    assert.match(v, /Kanzerogenitätsindex von KI = 26 aus/);
    assert.match(v, /Abb\. 1: Fliesenkleber, Umkleide Schwimmbad\./);
    await page.waitForSelector('#vorschau figure img');
    // Stornierte Probe P3: nicht angeboten, nicht im Bericht, sperrt nicht – nur der Hinweis zum Laborwert
    assert.equal(await page.textContent('#probenInfo'), '2 von 2 im Bericht');
    assert.doesNotMatch(await page.textContent('#probenListe'), /Probe 3|Heizungskeller|Rohrisolierung/);
    assert.doesNotMatch(v, /Heizungskeller|Rohrisolierung|999-2026-0000103/);
    assert.match(await page.textContent('#hinweise'), /P3 ist in LabelKit storniert – der Laborwert \(Prüfbericht AR-999-2026-000001-01\) kommt nicht in den Bericht\./);
    assert.doesNotMatch(await page.textContent('#hinweise'), /Gesperrt/);
    assert.ok(await page.isEnabled('#btnErstellen'), 'Speichern nicht gesperrt');
    // Labor fehlt noch → Lücke; Probenehmer ohne Frau/Herr → Hinweis
    assert.match(await page.textContent('#hinweise'), /Lücke im Bericht: \[Labor\] – Anlagen & Unterschrift › Labor/);
    // Offene Stellen: Zähler oben, leeres Pflichtfeld gelb umrandet, Klick springt zum Feld (Zuordnung aus bericht-luecken.js)
    assert.equal(await page.textContent('#lueckenZaehler'), '1 Stelle noch offen');
    assert.ok(await page.isEnabled('#lueckenZaehler'));
    assert.equal(await page.textContent('#lueckenListe'), '[Labor] – Anlagen & Unterschrift › Labor', 'Liste für Vorleser (aria-describedby)');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.offen-feld')].map(el => el.id)), ['fLabor']);
    assert.ok(!(await page.evaluate(() => document.getElementById('karte4').open)), 'Karte noch zu');
    await page.click('#lueckenZaehler');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fLabor', 'Sprung zum Feld, das die Lücke füllt');
    assert.ok(await page.evaluate(() => document.getElementById('karte4').open), 'Sprung klappt die Karte auf');
    await page.click('#lueckenZaehler');   // nur eine Stelle → wieder dieselbe
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fLabor');
    // Versicherer nur angenommen (Auftraggeber): eine Meldung in den Hinweisen, am Feld nur „angenommen“; „✓ stimmt“ bestätigt
    await alleAuf();
    const hw = () => page.textContent('#hinweise');
    assert.equal((await hw()).match(/Versicherer angenommen/g).length, 1, 'nicht doppelt');
    assert.match(await hw(), /Versicherer angenommen: Auftraggeber „Beispiel Versicherung AG“ – bitte prüfen\./);
    assert.equal(await page.textContent('#qVers'), 'angenommen – bitte prüfen'); assert.ok(await page.isVisible('#btnVersOk'));
    await page.click('#hinweise [data-ok="versicherer"]');
    assert.doesNotMatch(await hw(), /Versicherer angenommen/);
    assert.equal(await page.textContent('#qVers'), 'Auftraggeber = Versicherer (bestätigt)'); assert.ok(await page.isHidden('#btnVersOk'));
    // SV hat selbst Proben genommen, Rolle nicht festgelegt → Hinweis mit Knopf zu den Einstellungen
    assert.match(await hw(), /Dr\. Tanja Test hat die Proben genommen und unterschreibt als Sachverständige\(r\) – die Rolle ist in den Einstellungen noch nicht festgelegt\./);
    // Anlagen: Prüfbericht 1, Bilddoku 2 (zwei Dateien = eine Anlage), Probenplan 3; Raumbuch angeboten, nicht angehakt
    const anl = () => page.textContent('#anlagenListe');
    assert.match(await anl(), /Anlage 1\s*Prüfbericht AR-999-2026-000001-01/);
    assert.match(await anl(), /Anlage 2\s*Bilddokumentation[\s\S]*Teil_1_von_2\.pdf · Bilddokumentation_[^ ]*Teil_2_von_2\.pdf/);
    assert.match(await anl(), /Anlage 3\s*Probenplan/);
    assert.match(await anl(), /Weitere gefundene Anlagen[\s\S]*–\s*Raumbuch/);
    assert.ok(!(await page.isChecked('input[data-anl="raumbuch"]')));
    v = await page.textContent('#vorschau');
    assert.match(v, /Die Entnahmestellen sind zusätzlich in der Bilddokumentation und im Probenplan dargestellt\. Der Probenplan dient ausschließlich der Dokumentation der Entnahmestellen und -flächen\. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln\./);
    // ab 1.31.0 Verzeichnis ohne Nummern: „Benennung:“ und Dateiname, in der Reihenfolge der Anlagen
    assert.match(v, /Anlagen\s*Prüfbericht, Nr\.:\s*AR-[\s\S]*Bilddokumentation:\s*Bilddokumentation_[^\s]*\s*Probenplan:/);
    assert.ok(!/Anlage \d/.test(v), 'keine Anlagen-Nummer in der Vorschau');
    // Bilddoku abwählen → Probenplan wird Anlage 2; Raumbuch anhaken → Anlage 3
    await page.uncheck('input[data-anl="bilddoku"]'); await page.check('input[data-anl="raumbuch"]');
    v = await page.textContent('#vorschau');
    assert.match(v, /Die Lage der Entnahmestellen ist im Probenplan dargestellt\. Der Probenplan dient ausschließlich der Dokumentation der Entnahmestellen und -flächen\. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln\./);
    assert.match(v, /Prüfbericht, Nr\.:[^:]*Probenplan:[\s\S]*Raumbuch:/); assert.ok(!/Bilddokumentation:/.test(v));
    await page.check('input[data-anl="bilddoku"]'); await page.uncheck('input[data-anl="raumbuch"]');
    // In FotoKit nach dem Erstellen geändert → beim Zurückkommen veraltet und abgewählt
    await page.evaluate(async P => {
      const p = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const fh = await (await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit')).getFileHandle('_Bildumbenenner.json');
      const d = JSON.parse(await (await fh.getFile()).text()); d.dokuGeaendert = '2026-10-30T11:00:00.000Z';
      const w = await fh.createWritable(); await w.write(JSON.stringify(d)); await w.close();
    }, PROJEKT);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForSelector('#anlagenListe li.z-veraltet');
    assert.ok(!(await page.isChecked('input[data-anl="bilddoku"]')));
    assert.match(await anl(), /veraltet[\s\S]*nach dem Erstellen in FotoKit geändert[\s\S]*in FotoKit öffnen/);
    // … und nicht still: Hinweis „nicht im Bericht“ mit Sprung in FotoKit
    assert.match(await hw(), /Bilddokumentation veraltet – nicht im Bericht\. In FotoKit neu erstellen oder trotzdem anhaken\.\s*in FotoKit öffnen ↗/);
    assert.equal(await page.getAttribute('#hinweise a[target="bildumbenenner"]', 'href'), '../Bildumbenenner/#projekt=' + encodeURIComponent(PROJEKT));
    assert.match(await page.textContent('#vorschau'), /Prüfbericht, Nr\.:[^:]*Probenplan:/);
    // wieder aktuell (neu erstellt) → wieder angehakt
    await page.evaluate(async P => {
      const p = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const fh = await (await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('FotoKit')).getFileHandle('_Bildumbenenner.json');
      const d = JSON.parse(await (await fh.getFile()).text()); d.bilddoku.erstellt = '2026-10-30T12:00:00.000Z';
      const w = await fh.createWritable(); await w.write(JSON.stringify(d)); await w.close();
    }, PROJEKT);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => !document.querySelector('#anlagenListe li.z-veraltet'));
    assert.ok(await page.isChecked('input[data-anl="bilddoku"]'), 'neue Fassung: wieder vorgehakt');
    assert.doesNotMatch(await hw(), /Bilddokumentation veraltet/);

    // Zurück aus ResultKit („Übernehmen“ mit neuem Wert): Laborwerte beim Fokus neu gelesen, bleibender Hinweis
    assert.ok(await page.isHidden('#meldungen'));
    const ergPfad = '_Spektron/ResultKit/_Ergebnisse.json', ergAlt = await projektDatei(ergPfad);
    await projektDatei(ergPfad, ergAlt.replace('"r":"5 - 20"', '"r":"10 - 50"'));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => /Chrysotil, 10 - 50 %/.test(document.getElementById('vorschau').textContent));
    assert.match(await page.textContent('#meldungen'), /Daten neu gelesen \(\d\d:\d\d\): Laborergebnisse \(ResultKit\) – die Vorschau zeigt jetzt den neuen Stand\./);
    // Ohne Fokus geändert (z. B. zweiter Bildschirm): vor dem Herunterladen neu gelesen, erst ansehen, dann noch einmal klicken
    await projektDatei(ergPfad, ergAlt);
    // Statuszeile leeren: „… erst ansehen“ bleibt sonst bis zu 8 s stehen und würde den nächsten Halt vortäuschen
    const statusLeer = () => page.evaluate(() => { S.statusFest = null; document.getElementById('status').textContent = ''; });
    const mehr = async id => { await page.click('#btnMehr'); await page.waitForSelector('#mosaikMehrPop'); await page.click('#' + id); };
    await statusLeer(); await mehr('mehrLaden');
    await page.waitForSelector('#status .warn');
    assert.match(await page.textContent('#status'), /Die Daten haben sich inzwischen geändert – schau dir die Vorschau an und klick dann noch einmal\./);
    assert.match(await page.textContent('#meldungen'), /Daten neu gelesen vor dem Speichern|Daten neu gelesen \(/);
    assert.match(await page.textContent('#vorschau'), /Chrysotil, 5 - 20 %/);
    await page.click('#btnMeldungenWeg'); assert.ok(await page.isHidden('#meldungen'));

    // Einstellungen: Labor und Personen für das Büro speichern
    await page.click('#hinweise [data-aktion="einstellungen"]');
    await page.waitForFunction(() => document.getElementById('dlgEinstellungen').open);
    assert.equal(await page.inputValue('tr[data-k="Tst"] select[data-f="rolle"]'), '', 'Rolle noch nicht festgelegt');
    await page.fill('#eLabor', 'Eurofins Beispiel-Labor GmbH');
    await page.selectOption('tr[data-k="Tst"] select[data-f="geschlecht"]', 'w');
    await page.selectOption('tr[data-k="Tst"] select[data-f="rolle"]', 'sv');
    await page.selectOption('tr[data-k="Mes"] select[data-f="geschlecht"]', 'm');
    await page.selectOption('tr[data-k="Mes"] select[data-f="rolle"]', 'mt');
    await page.click('#eSpeichern');
    await page.waitForFunction(() => !document.getElementById('dlgEinstellungen').open);
    const cfg = await page.evaluate(async () => JSON.parse(await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getFileHandle('_Spektron-BerichtKit.json')).getFile()).text()));
    assert.equal(cfg.format, 'spektron-berichtkit'); assert.equal(cfg.labor, 'Eurofins Beispiel-Labor GmbH');
    assert.deepEqual(cfg.personen.Mes, { geschlecht: 'm', rolle: 'mt' });
    assert.deepEqual(cfg.personen.Tst, { geschlecht: 'w', rolle: 'sv' }, '„Sachverständige(r)“ wird ausdrücklich gespeichert');
    assert.equal(cfg.personen.Vom, undefined, 'nichts eingetragen – kein Eintrag');
    assert.doesNotMatch(await hw(), /hat die Proben genommen/, 'nach einmaligem Festlegen weg');
    await mehr('mehrEinstellungen');   // bleibt beim erneuten Öffnen stehen
    assert.equal(await page.inputValue('tr[data-k="Tst"] select[data-f="rolle"]'), 'sv');
    await page.click('#eAbbrechen'); await page.waitForFunction(() => !document.getElementById('dlgEinstellungen').open);

    // Personen wählen: Probenahme durch Messtechniker → zweite Unterschrift automatisch
    await page.selectOption('#fPn', 'Mes');
    await page.selectOption('#fSv', 'Tst');
    assert.equal(await page.inputValue('#fMt'), 'Mes');
    await page.check('input[name=einbau][value=vor1996]');
    v = await page.textContent('#vorschau');
    assert.match(v, /wurden durch Herrn Messer \(Sachverständigenbüro Dr\. Heinz Schiffers & Partner\) im Objekt zwei Materialproben entnommen/);
    assert.match(v, /Die Proben wurden der Eurofins Beispiel-Labor GmbH zur Untersuchung auf Asbest übergeben/);
    assert.match(v, /Der Dämmstoff wurde vor 1996 eingebaut/);
    assert.match(v, /Die Sachverständige.*Dr\. Tanja Test/s); assert.match(v, /Der Messtechniker.*Max Messer/s);
    assert.doesNotMatch(await page.textContent('#hinweise'), /Lücke im Bericht/);
    assert.equal(await page.textContent('#lueckenZaehler'), '✓ Keine offenen Stellen im Bericht'); assert.ok(await page.isDisabled('#lueckenZaehler'));
    assert.equal(await page.locator('.offen-feld').count(), 0, 'keine gelbe Umrandung ohne Lücke');
    // „als …“ je Unterschrift: folgt den Einstellungen, für diesen Bericht änderbar; Messtechniker darf allein unterschreiben
    const vs = () => page.textContent('#vorschau');
    assert.equal(await page.inputValue('#fR1'), 'sv'); assert.equal(await page.inputValue('#fR2'), 'mt');
    await page.selectOption('#fSv', 'Mes'); assert.equal(await page.inputValue('#fR1'), 'mt');
    assert.match(await vs(), /Der Messtechniker.*Max Messer/s); assert.doesNotMatch(await vs(), /Die Sachverständige/);
    await page.selectOption('#fSv', 'Tst'); await page.selectOption('#fR1', 'mt');
    assert.match(await vs(), /Die Messtechnikerin.*Dr\. Tanja Test/s);
    await page.selectOption('#fR1', 'sv'); assert.match(await vs(), /Die Sachverständige.*Dr\. Tanja Test/s);
    // Deckblatt mit/ohne Versicherung: automatisch (Auftraggeber ist eine Versicherung), umstellbar, zurück auf automatisch
    assert.ok(await page.isChecked('input[name=deckblatt][value=versicherung]'));
    assert.equal(await page.textContent('#qDeckblatt'), 'automatisch: Auftraggeber ist eine Versicherung');
    assert.ok(await page.isVisible('#fVers')); assert.match(await vs(), /Versicherer:/);
    await page.check('input[name=deckblatt][value=direkt]');
    assert.ok(!(await page.isVisible('#fVers'))); assert.doesNotMatch(await vs(), /Versicherer:/); assert.match(await vs(), /Auftraggeber:/);
    assert.equal(await page.textContent('#qDeckblatt'), 'selbst gewählt');
    await page.click('#btnDeckblattAuto');
    assert.ok(await page.isChecked('input[name=deckblatt][value=versicherung]')); assert.ok(!(await page.isVisible('#btnDeckblattAuto')));

    if (process.env.BERICHT_AUSGABE) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.locator('#anlagenListe').evaluate(el => el.closest('.karte').scrollIntoView()); await page.locator('#anlagenListe').evaluate(el => el.closest('.karte')).then(() => page.locator('.karte:has(#anlagenListe)').screenshot({ path: path.join(process.env.BERICHT_AUSGABE, 'anlagen.png') })); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForSelector('#mosaikLeiste .ml-step'); await page.screenshot({ path: path.join(process.env.BERICHT_AUSGABE, 'oberflaeche.png'), fullPage: false }); }
    // Probe abwählen und wieder an
    await page.uncheck('input[data-art="aus"][data-l="P2"]');
    assert.doesNotMatch(await page.textContent('#vorschau'), /KMF/);
    await page.check('input[data-art="aus"][data-l="P2"]');

    // Speichern als 1. Mitteilung → Datei gibt es schon → eigener Dialog mit drei Knöpfen, Abbrechen ist der Standard
    await page.fill('#fMitteilung', '1'); await page.dispatchEvent('#fMitteilung', 'change');
    // vorher noch ein geänderter Laborwert: Speichern hält an, die Datei bleibt unberührt
    await projektDatei(ergPfad, ergAlt.replace('"r":"5 - 20"', '"r":"10 - 50"'));
    await statusLeer(); await page.click('#btnErstellen');
    await page.waitForSelector('#status .warn');
    assert.match(await page.textContent('#meldungen'), /Daten neu gelesen vor dem Speichern \(\d\d:\d\d\): Laborergebnisse \(ResultKit\)/);
    assert.ok(!(await page.evaluate(() => document.getElementById('dlgErsetzen').open)), 'noch keine Rückfrage');
    assert.equal(await projektDatei('Mitteilungen/1._Mitteilung_99.9001.docx'), 'alt');
    // Fokus und Klick fast gleichzeitig (zurück aus ResultKit, gleich auf „Speichern“): auch dann einmal anhalten
    await projektDatei(ergPfad, ergAlt); await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await statusLeer(); await page.click('#btnErstellen');
    await page.waitForFunction(() => /Chrysotil, 5 - 20 %/.test(document.getElementById('vorschau').textContent));
    await page.waitForSelector('#status .warn');
    assert.ok(!(await page.evaluate(() => document.getElementById('dlgErsetzen').open)), 'erst ansehen');
    assert.equal(await projektDatei('Mitteilungen/1._Mitteilung_99.9001.docx'), 'alt');
    const ersetzen = async () => { await page.click('#btnErstellen'); await page.waitForSelector('#dlgErsetzen[open]'); };
    await ersetzen();
    assert.match(await page.textContent('#ersText'), /„1\._Mitteilung_99\.9001\.docx“ gibt es schon in „Mitteilungen“\. Was soll passieren\?/);
    assert.ok(await page.isVisible('#ersErsetzen')); assert.ok(await page.isVisible('#ersDaneben')); assert.ok(await page.isHidden('#ersNaechste'));
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ersAbbrechen', 'Abbrechen hat den Fokus');
    await page.keyboard.press('Enter');   // Enter = Abbrechen
    await page.waitForSelector('#dlgErsetzen', { state: 'hidden' });
    // „close“ kommt als eigene Aufgabe nach dem Schließen – auf die Statuszeile warten, nicht sofort lesen
    await page.waitForFunction(() => /Nicht gespeichert – „1\._Mitteilung_99\.9001\.docx“ ist unverändert\./.test(document.getElementById('status').textContent));
    assert.equal(await projektDatei('Mitteilungen/1._Mitteilung_99.9001.docx'), 'alt', 'Abbrechen speichert nichts');
    await ersetzen(); await page.keyboard.press('Escape'); await page.waitForSelector('#dlgErsetzen', { state: 'hidden' });
    assert.equal(await projektDatei('Mitteilungen/1._Mitteilung_99.9001.docx'), 'alt', 'Esc speichert nichts');
    await ersetzen(); await page.click('#ersErsetzen');
    await page.waitForSelector('#status .ok');
    const b64 = await page.evaluate(async P => {
      const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P)).getDirectoryHandle('Mitteilungen');
      const f = await (await d.getFileHandle('1._Mitteilung_99.9001.docx')).getFile(); const b = new Uint8Array(await f.arrayBuffer());
      let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s);
    }, PROJEKT);
    const buf = Buffer.from(b64, 'base64');
    assert.equal(buf.subarray(0, 2).toString(), 'PK', 'Word-Datei (ZIP)');
    assert.ok(buf.length > 20000);
    // Im Word: Tabelle 1 und Text nur mit P1 und P2 (Nummern wie LabelKit), die stornierte P3 fehlt ganz
    const wort = zipDatei(buf, 'word/document.xml').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    // (Labor-Nr. mit geschütztem Bindestrich – im XML ein eigenes Element)
    // ab 1.31.0 in Word nach DIN 5008: Bis-Strich „5 – 20 %“ (geschützte Leerzeichen, hier zu Leerzeichen; Vorschau unverändert „5 - 20 %“)
    assert.match(wort, /Tabelle 1: Entnommene Proben und Ergebnisse Probe Labor-Nr\. Entnahmestelle Material Ergebnis 1 999\D{1,3}2026\D{1,3}0000101 Umkleide Schwimmbad Fliesenkleber Chrysotil, 5 – 20 % 2 999\D{1,3}2026\D{1,3}0000102 Dachboden /);
    assert.match(wort, /zwei Materialproben entnommen/);
    assert.doesNotMatch(wort, /Heizungskeller|Rohrisolierung|0000103|Probe 3/);
    if (process.env.BERICHT_AUSGABE) { fs.mkdirSync(process.env.BERICHT_AUSGABE, { recursive: true }); fs.writeFileSync(path.join(process.env.BERICHT_AUSGABE, 'browser_1._Mitteilung_99.9001.docx'), buf); }
    // Angaben zum Bericht liegen für alle im Projektordner (_Spektron/BerichtKit/_BerichtKit.json) – auch der gespeicherte Bericht
    const zustand = await page.evaluate(async P => {
      const p = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const d = await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('BerichtKit');
      return JSON.parse(await (await (await d.getFileHandle('_BerichtKit.json')).getFile()).text());
    }, PROJEKT);
    assert.equal(zustand.format, 'spektron-bericht'); assert.equal(zustand.projekt, '99.9001'); assert.equal(zustand.nurEigene, true);
    assert.equal(zustand.form.probenehmer, 'Mes'); assert.equal(zustand.form.versOk, 'Beispiel Versicherung AG', 'Bestätigung gilt für alle'); assert.equal(zustand.form.einbau, 'vor1996'); assert.equal(zustand.form.mitteilung, 1);
    // nur selbst Geändertes: Datum, Variante, Labor (folgt den Einstellungen) und Auftragsdatum werden nicht eingefroren
    for (const k of ['datum', 'variante', 'labor', 'auftragsdatum', 'agSatz', 'kmf']) assert.ok(!(k in zustand.form), 'nicht in der Datei: ' + k);
    assert.equal(zustand.berichte[0].mitteilung, 1); assert.equal(zustand.berichte[0].datum, heuteISO);
    assert.deepEqual(zustand.berichte.map(b => b.datei), ['1._Mitteilung_99.9001.docx']);
    assert.deepEqual(zustand.berichte[0].anlagen, ['Laborergebnisse/AR-999-2026-000001-01.pdf', 'Fotos/Bilddokumentation_99.9001_Musterstadt_2026-10-30_Teil_1_von_2.pdf',
      'Fotos/Bilddokumentation_99.9001_Musterstadt_2026-10-30_Teil_2_von_2.pdf', 'Pläne/Probenplan ' + PROJEKT + '.pdf']); assert.equal(zustand.berichte[0].luecken, 0);
    assert.deepEqual(zustand.berichte[0].anlagenListe.map(a => a.nr + ' ' + a.art), ['1 pruefbericht', '2 bilddoku', '3 probenplan']);
    // Danach: „Ans Büro übergeben →“ öffnet die Projektzentrale mit vorbelegter Word-Datei
    assert.equal(await page.getAttribute('#btnUebergabe', 'href'),
      '../Projektzentrale/#projekt=' + encodeURIComponent(PROJEKT) + '&uebergabe=' + encodeURIComponent('Mitteilungen/1._Mitteilung_99.9001.docx'));
    assert.ok(await page.isVisible('#btnUebergabe'));
    // D19 (Audit Lauf 4/5): daneben „Gegenlesen (LektorKit) ↗“ – eigenes Fenster, Projekt und Datei vorbelegt
    assert.ok(await page.isVisible('#btnLektor'));
    assert.equal(await page.getAttribute('#btnLektor', 'href'),
      '../lektorkit/#projekt=' + encodeURIComponent(PROJEKT) + '&datei=' + encodeURIComponent('Mitteilungen/1._Mitteilung_99.9001.docx'));
    assert.equal(await page.getAttribute('#btnLektor', 'target'), 'lektorkit');
    assert.equal(await page.evaluate(() => new URLSearchParams(new URL(document.getElementById('btnLektor').href).hash.slice(1)).get('datei')), 'Mitteilungen/1._Mitteilung_99.9001.docx', 'LektorKit liest die Datei so');
    // Zwei Rechner gleichzeitig: Ein Kollege ändert ein anderes Feld direkt in der Datei, hier wird gleichzeitig das Datum geändert –
    // beide Änderungen bleiben erhalten, die des Kollegen erscheint auch hier.
    const lesen = () => page.evaluate(async P => {
      const p = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const d = await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('BerichtKit');
      return JSON.parse(await (await (await d.getFileHandle('_BerichtKit.json')).getFile()).text());
    }, PROJEKT);
    await page.evaluate(async P => {
      const p = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const fh = await (await (await p.getDirectoryHandle('_Spektron')).getDirectoryHandle('BerichtKit')).getFileHandle('_BerichtKit.json');
      const d = JSON.parse(await (await fh.getFile()).text()); d.form.agSatz = 'die Beispiel Versicherung AG (Regionaldirektion West)'; d.geaendertVon = 'KOL';
      const w = await fh.createWritable(); await w.write(JSON.stringify(d, null, 1)); await w.close();
    }, PROJEKT);
    await page.fill('#fDatum', '2026-10-28'); await page.dispatchEvent('#fDatum', 'change');
    let gemischt = null;
    for (let i = 0; i < 40 && !(gemischt && gemischt.form.datum === '2026-10-28'); i++) { await page.waitForTimeout(150); gemischt = await lesen(); }
    assert.equal(gemischt.form.datum, '2026-10-28', 'eigene Änderung gespeichert');
    assert.equal(gemischt.form.agSatz, 'die Beispiel Versicherung AG (Regionaldirektion West)', 'Änderung des Kollegen bleibt');
    assert.equal(await page.inputValue('#fAg'), 'die Beispiel Versicherung AG (Regionaldirektion West)', 'und erscheint auch hier');
    // Noch einmal speichern → „Daneben als (2)“: neue Datei, die vorhandene bleibt
    await ersetzen(); await page.click('#ersDaneben');
    await page.waitForFunction(() => /Gespeichert: Mitteilungen\/1\._Mitteilung_99\.9001 \(2\)\.docx/.test(document.getElementById('status').textContent));
    // Schon beim Büro (Büroaufgabe nennt die Datei): kein „Ersetzen“, stattdessen als nächste Mitteilung
    await projektDatei('_Spektron/Buero/aufgaben/0b7c1a2e-buero-test.json', JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'aufgabe',
      id: '0b7c1a2e-buero-test', art: 'gutachten', erstellt: '2026-10-30T15:00:00.000Z', projekt: { name: PROJEKT, nr: '99.9001' }, word: 'Mitteilungen/1._Mitteilung_99.9001.docx', empfaenger: [] }));
    await ersetzen();
    assert.equal(await page.textContent('#ersTitel'), 'Schon beim Büro');
    assert.match(await page.textContent('#ersText'), /„1\._Mitteilung_99\.9001\.docx“ ist schon beim Büro \(übergeben am 30\.10\.2026\) – als nächste Mitteilung speichern\?/);
    assert.ok(await page.isHidden('#ersErsetzen')); assert.equal(await page.textContent('#ersNaechste'), 'Als 2. Mitteilung speichern');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'ersAbbrechen');
    await page.click('#ersNaechste');
    await page.waitForFunction(() => /Gespeichert: Mitteilungen\/2\._Mitteilung_99\.9001\.docx/.test(document.getElementById('status').textContent));
    assert.equal(await page.inputValue('#fMitteilung'), '2');
    assert.match(await page.textContent('#vorschau'), /\(2\. Mitteilung\)/);
    // Nach dem Speichern: Hauptaktion „Ans Büro übergeben →“, Speichern nur noch daneben
    assert.match(await page.getAttribute('#btnUebergabe', 'class'), /\bhaupt\b/); assert.equal(await page.textContent('#btnErstellen'), 'Erneut speichern');
    assert.doesNotMatch(await page.getAttribute('#btnErstellen', 'class') || '', /\bhaupt\b/);
    // ab 1.40.0: danach geändert → „Erneut speichern“ ist wieder Hauptaktion; zurückgeändert → wieder „Ans Büro übergeben“
    const haupt = () => page.evaluate(() => [...document.querySelectorAll('#btnErstellen.haupt, #btnUebergabe.haupt')].map(b => b.id).join());
    const agAlt = await page.inputValue('#fAg');
    await page.fill('#fAg', 'die Andere GmbH'); assert.equal(await haupt(), 'btnErstellen'); assert.ok(await page.isVisible('#btnUebergabe'));
    await page.fill('#fAg', agAlt); await page.dispatchEvent('#fAg', 'change'); assert.equal(await haupt(), 'btnUebergabe');
    // Kopfband (Spektron-Leiste v3): Bericht-Kachel mit Berichtsart ist der eigene Schritt, die anderen Apps sind Links mit demselben Projekt
    await page.waitForSelector('#mosaikLeiste.ml-band .ml-step.hier');
    assert.match(await page.textContent('#mosaikLeiste .ml-step.hier'), /^Asbestbericht ✓$/);
    assert.match(await page.getAttribute('#mosaikLeiste .ml-step.hier', 'title'), /BerichtKit/);
    assert.equal(await page.locator('#mosaikLeiste a.ml-step').count(), 5);
    assert.match(await page.textContent('#mosaikLeiste .ml-proj'), /^99\.9001 · Musterweg Musterstadt/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein waagrechtes Scrollen');
    await page.emulateMedia({ media: 'print' }); assert.ok(await page.isHidden('#mosaikLeiste'), 'Kopfband nicht im Druck'); await page.emulateMedia({ media: 'screen' });
    // Berichtswahl (1.17.0): Kacheln aus dem Berichte-Baum, Asbestbericht gewählt, ohne zweite Stufe; Notiz gemerkt + Proben
    assert.deepEqual(await page.$$eval('#wahlArt .sp-kachel', bs => bs.map(b => [b.dataset.art, b.getAttribute('aria-pressed')])), [['asbest', 'true'], ['brand', 'false']]);
    assert.ok(await page.isHidden('#zeileForm'), 'Asbestbericht: keine „Welche Form?“');
    assert.match(await page.textContent('#wahlArtNotiz'), /Gemerkt für dieses Projekt\..*Passt zu den Proben/);
    assert.ok(await page.isHidden('#wahlArt [data-art=brand] .sp-tag'), 'Brand-Kachel ohne „passt zu den Proben“');
    { const r = await page.evaluate(() => { const a = document.getElementById('wahlArt').getBoundingClientRect(), b = document.querySelector('.formular').getBoundingClientRect(); return [a.top < b.top, document.querySelector('#wahlArt [aria-pressed=true]').offsetHeight]; });
      assert.ok(r[0], 'Berichtswahl über dem Formular'); assert.ok(r[1] >= 60, 'Kachel groß (64 px)'); }
    // Schon ein Asbestbericht gespeichert: Brandbericht wählen fragt erst nach – „Abbrechen“ lässt alles, wie es ist
    await page.click('#wahlArt [data-art=brand]'); await page.waitForSelector('#wahlRueckfrage:not([hidden])');
    assert.match(await page.textContent('#wahlRueckfrageText'), /schon ein Asbestbericht gespeichert \(1\. und 2\. Mitteilung\)\. Trotzdem als Brandbericht weiterarbeiten\? Die gespeicherten Berichte bleiben/);
    assert.equal(await page.textContent('#btnWahlJa'), 'Ja, Brandbericht'); assert.equal(await page.evaluate(() => document.activeElement.id), 'btnWahlJa');
    await page.dblclick('#wahlArt [data-art=brand]');   // Doppelklick auf die Kachel bestätigt nicht – nur „Ja, …“
    assert.ok(await page.isVisible('#wahlRueckfrage')); assert.match(page.url(), /art=asbest/);
    await page.keyboard.press('Escape'); await page.waitForSelector('#wahlRueckfrage', { state: 'hidden' });
    assert.equal(await page.evaluate(() => document.activeElement.dataset.art), 'asbest', 'Abbrechen: Fokus auf der gewählten Kachel');
    assert.match(page.url(), /art=asbest/); assert.equal(await page.getAttribute('#wahlArt [data-art=asbest]', 'aria-pressed'), 'true');
    await page.emulateMedia({ media: 'print' }); assert.ok(await page.isHidden('#berichtswahl'), 'Berichtswahl nicht im Druck'); await page.emulateMedia({ media: 'screen' });
    // „Mehr …“: eigene Einträge, darunter Handbuch (AidKit-Kapitel), Rückmeldung, Alle Projekte
    await page.click('#btnMehr'); await page.waitForSelector('#mosaikMehrPop');
    assert.deepEqual(await page.$$eval('#mosaikMehrPop [role=menuitem]', a => a.map(x => x.textContent)), ['Word nur herunterladen',
      'Einstellungen (Personen, Rollen, Labor) …', 'Anderen Projektordner wählen …', 'Über BerichtKit · Version 1.40.0', '📘 Handbuch ↗', '💬 Rückmeldung ↗', '⌂ Alle Projekte ↗']);
    assert.equal(await page.getAttribute('#mosaikMehrPop a[target=aidkit]', 'href'), '../aidkit/#app-berichtkit');
    await page.keyboard.press('Escape'); await page.waitForSelector('#mosaikMehrPop', { state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement.id), 'btnMehr', 'Esc: Fokus zurück auf „Mehr …“');
    // Ein Kollege (anderer Browser, leerer Speicher) sieht dieselben Angaben
    await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('berichtkit:form:')) localStorage.removeItem(k); });
    await page.reload(); await page.waitForSelector('#app:not([hidden]) .blatt');
    assert.equal(await page.inputValue('#fPn'), 'Mes');
    // 1. und 2. Mitteilung gibt es: vorgeschlagen ist die 3.; das Datum der 2. bleibt nicht stehen
    assert.equal(await page.inputValue('#fMitteilung'), '3');
    assert.equal(await page.inputValue('#fDatum'), heuteISO);
    assert.match(await page.textContent('#meldungen'), /Die 2\. Mitteilung gibt es schon in „Mitteilungen“ – vorgeschlagen ist jetzt die 3\. Mitteilung\./);
    assert.match(await page.textContent('#meldungen'), /Das Berichtsdatum 28\.10\.2026 gehörte zur 2\. Mitteilung – jetzt steht das heutige Datum da\./);
    assert.match(await page.textContent('#hinweise'), /Angaben zum Bericht aus dem Projektordner/);
    // Übergang: _BerichtKit.json von BerichtKit 1.6.1 (ganzes Formular, Datum und Nummer vom ersten Bearbeiten eingefroren)
    const altForm = { datum: '2026-10-01', mitteilung: 1, variante: 'eigen', eingangsdatum: '', auftragsdatum: '2026-10-05', agSatz: 'die Beispiel Versicherung AG',
      probenehmer: 'Mes', sv: 'Tst', mt: 'Mes', labor: '', einbau: 'vor1996', aus: {}, kmf: {}, who: {}, ki: {}, foto: {} };
    const bkPfad = '_Spektron/BerichtKit/_BerichtKit.json';
    const bk = JSON.parse(await projektDatei(bkPfad)); delete bk.nurEigene; bk.form = altForm; bk.berichte = []; bk.geaendertMit = 'BerichtKit 1.6.1';
    await projektDatei(bkPfad, JSON.stringify(bk, null, 1));
    await page.reload(); await page.waitForSelector('#app:not([hidden]) .blatt');
    assert.equal(await page.inputValue('#fDatum'), heuteISO); assert.equal(await page.inputValue('#fMitteilung'), '3');
    assert.equal(await page.inputValue('#fLabor'), 'Eurofins Beispiel-Labor GmbH', 'leeres Labor war eingefroren – jetzt aus den Einstellungen');
    assert.match(await page.textContent('#meldungen'), /Berichtsdatum war seit dem ersten Bearbeiten auf dem 01\.10\.2026 stehen geblieben/);
    assert.match(await page.textContent('#meldungen'), /weicht von den Projektdaten ab: Probenahme durch, Zweite Unterschrift – bitte prüfen\./);
    let neuGeschrieben = null;
    for (let i = 0; i < 40 && !(neuGeschrieben && neuGeschrieben.nurEigene); i++) { await page.waitForTimeout(150); neuGeschrieben = JSON.parse(await projektDatei(bkPfad)); }
    // Vorgaben und Leeres fallen weg; was von der heutigen Vorgabe abweicht (Probenehmer, zweite Unterschrift), bleibt als eigene Angabe
    assert.deepEqual(neuGeschrieben.form, { einbau: 'vor1996', probenehmer: 'Mes', mt: 'Mes' }, 'nur noch eigene Angaben in der Datei');
    // Berichtsart aus der Projektzentrale (#…&art=): eine Berichtsart, die es nicht gibt → Hinweis mit Knopf zum Asbestbericht, kein Bericht der falschen Art
    const startZeigt = async (titel, text) => {
      await page.waitForSelector('#start:not([hidden])');
      assert.equal(await page.textContent('#startTitel'), titel); assert.match(await page.textContent('#startText'), text);
      assert.ok(await page.isHidden('#app')); assert.ok(await page.isHidden('#btnWaehlen')); assert.ok(await page.isVisible('#btnAsbest'));
    };
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=pak');   // nur die Adresse ändert sich, Projekt offen
    await startZeigt('Bericht', /Die Berichtsart „pak“ kennt BerichtKit nicht/);
    assert.ok(await page.isHidden('#btnArtVorschau'), 'ohne Modul keine Vorschau');
    await page.click('#btnAsbest'); await page.waitForSelector('#app:not([hidden]) .blatt');
    await page.waitForFunction(() => /&art=asbest&auto=1$/.test(location.href));   // ab 1.15.0 steht die Berichtsart immer in der Adresse (nach dem Merken mit auto=1) assert.match(await page.textContent('#vorschau'), /Untersuchungsbericht vom/);
    await page.waitForFunction(() => document.getElementById('kopfArt').textContent === 'Asbestbericht'); assert.match(await page.title(), /^Asbestbericht · 99\.9001/);
    // Projekt offen: wieder art=pak, dann zurück (Zurück-Knopf) und per Link art=asbest → der Bericht ist wieder da
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=pak'); await startZeigt('Bericht', /kennt BerichtKit nicht/);
    await page.goBack(); await page.waitForSelector('#app:not([hidden]) .blatt');
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=pak'); await startZeigt('Bericht', /kennt BerichtKit nicht/);
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=asbest'); await page.waitForSelector('#app:not([hidden]) .blatt');
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=pak'); await page.reload();   // frisch geöffnet
    await startZeigt('Bericht', /kennt BerichtKit nicht/);
    // Archiv ist auch hier bekannt – „Projekt wählen“ im Kopf öffnet dann mit Mitarbeitern, Unterschriften, Einstellungen aus dem Archiv
    assert.ok(await page.evaluate(() => !!S.archiv), 'Archiv geladen');
    // Brandbericht ab 1.14.0 bereit: #…&art=brand öffnet direkt das Formular mit der Brand-Seite – ohne „kommt bald“, ohne Sperre „im Aufbau“
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=brand'); await page.reload();
    await page.waitForSelector('#app:not([hidden]) .blatt'); await page.waitForSelector('#karteBrand:not([hidden])', { state: 'attached' });
    assert.match(page.url(), /art=brand/); assert.doesNotMatch(page.url(), /vorschau=/);
    // zuerst offen ist die erste Karte mit offenen Stellen (hier eine Annahme in „Bericht & Auftrag“); „Befund & Texte“ zählt 5.1, 6., 7. GB und 8.
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('details.karte')].filter(d => d.open).map(d => d.id)), ['karte1']);
    assert.equal(await page.textContent('#offen3'), '4 offen'); assert.equal(await page.textContent('#offen2'), '2 offen', 'zwei offene Stellen in „Vor Ort & Proben“');
    await alleAuf();
    assert.ok(await page.isVisible('#karteBrand')); assert.ok(await page.isHidden('#zeileVariante'));
    assert.equal(await page.textContent('#kopfArt'), 'Brandbericht'); assert.equal(await page.textContent('#kopfUnter'), 'Sanierungsvorschlag');
    assert.equal(await page.textContent('#brandVorschauText'), '', 'kein Hinweis „noch im Aufbau“'); assert.ok(await page.isHidden('#brandVorschau'));
    assert.deepEqual(await page.$$eval('#wahlArt .sp-kachel', bs => bs.map(b => b.getAttribute('aria-pressed'))), ['false', 'true'], 'Brandbericht gewählt');
    assert.ok(await page.isVisible('#zeileForm')); assert.equal(await page.getAttribute('#wahlForm [data-form=Sanierungsvorschlag]', 'aria-pressed'), 'true');
    assert.match(await page.textContent('#wahlFormNotiz'), /^Sanierungsvorschlag: mit Sanierungskonzept/);
    assert.ok(await page.isVisible('#wahlArt [data-art=asbest] .sp-tag'), 'Proben sprechen für den Asbestbericht – Kachel sagt es');
    assert.match(await page.textContent('#vorschau'), /Sanierungsvorschlag vom/); assert.match(await page.textContent('#vorschau'), /7\. Arbeitsschutzmaßnahmen/);
    // 5. Befund (ab 1.13.0): 5.1 als Lücke (nur Vorbelegung), Asbest-Abschnitt mit Methode und Tabelle; ohne Chlorid/PAK keine Felder für Tabellen/Referenz
    assert.match(await page.textContent('#vorschau'), /5\.1 Brandlast und Schadenbild[\s\S]*\[Brandlast und Schadenbild beschreiben\][\s\S]*5\.\d Asbest[\s\S]*VDI 3866 Blatt 5/);
    assert.ok(await page.isHidden('#zeileTabellen')); assert.ok(await page.isHidden('#zeileReferenz')); assert.ok(await page.isHidden('#zeileReferenzGrund'));
    assert.ok(await page.evaluate(() => BerichtBewertung.chloridStufe({ r: '60', u: 'mg/m²' }) === 1), 'bericht-bewertung.js geladen');
    assert.ok(await page.isEnabled('#btnErstellen')); assert.equal(await page.textContent('#btnErstellen'), 'Brandbericht als Word speichern →'); assert.ok(await page.isHidden('#btnLaden'));
    assert.doesNotMatch(await page.textContent('#hinweise'), /noch im Aufbau|Gesperrt/);
    assert.ok(await page.evaluate(() => S.luecken.some(x => x.luecke === '[Gefahrenbereich wählen]')));
    await page.selectOption('#fbGb', '2');
    assert.match(await page.textContent('#vorschau'), /Gefahrenbereich 2 \(GB 2\)/);
    assert.ok(await page.evaluate(() => !S.luecken.some(x => x.luecke === '[Gefahrenbereich wählen]')));
    // Freitextfelder (ab 1.14.0): 5.1 mit Vorbelegung, Tippen zieht die Vorschau nach (Cursor bleibt im Feld), Foto einfügen aus FotoKit
    assert.ok(await page.isVisible('#karteBrandTexte'));
    assert.equal(await page.inputValue('#fbSchadenbild'), 'Der Brand ereignete sich ', 'Vorbelegung (Doc)');
    assert.ok(await page.evaluate(() => S.luecken.some(x => x.luecke === '[Brandlast und Schadenbild beschreiben]')), 'nur die Vorbelegung = noch offen');
    await page.click('#fbSchadenbild'); await page.keyboard.press('End');
    await page.keyboard.type('im Keller.\n## Keller\n- Decke **stark** verrußt\n');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'fbSchadenbild', 'Fokus bleibt beim Tippen im Feld');
    assert.match(await page.textContent('#vorschau'), /5\.1 Brandlast und Schadenbild\s*Der Brand ereignete sich im Keller\.\s*Keller\s*Decke stark verrußt/);
    assert.equal(await page.textContent('#vorschau ul.punkte li b'), 'stark');
    assert.ok(await page.evaluate(() => !S.luecken.some(x => x.luecke === '[Brandlast und Schadenbild beschreiben]')));
    const fotoWahl = 'select.foto-einfuegen[data-fuer="fbSchadenbild"]';
    assert.deepEqual(await page.$$eval(fotoWahl + ' option', os => os.map(o => o.value)), ['', '01_P1_Fliesenkleber.jpg'], 'aussortierte Fotos nicht in der Auswahl');
    await page.selectOption(fotoWahl, '01_P1_Fliesenkleber.jpg');
    assert.equal(await page.inputValue('#fbSchadenbild'), 'Der Brand ereignete sich im Keller.\n## Keller\n- Decke **stark** verrußt\n[Abb: 01_P1_Fliesenkleber.jpg]');
    assert.equal(await page.inputValue(fotoWahl), '', 'Auswahl wieder zurück');
    // Schreibmarke mitten in einer Zeile: das Foto kommt ans Zeilenende, der Satz bleibt ganz (Review)
    await page.fill('#fbZusatz', 'Satz eins. Satz zwei.\nZweite Zeile.'); await page.dispatchEvent('#fbZusatz', 'change');
    await page.evaluate(() => { const ta = document.getElementById('fbZusatz'); ta.focus(); ta.setSelectionRange(5, 5); });
    await page.selectOption('select.foto-einfuegen[data-fuer="fbZusatz"]', '01_P1_Fliesenkleber.jpg');
    assert.equal(await page.inputValue('#fbZusatz'), 'Satz eins. Satz zwei.\n[Abb: 01_P1_Fliesenkleber.jpg]\nZweite Zeile.');
    await page.fill('#fbZusatz', ''); await page.dispatchEvent('#fbZusatz', 'change');
    // Asbestfoto der Probe P1 in 4. (wie im Asbestbericht) ist Abb. 1, das Foto aus 5.1 Abb. 2 mit der Beschreibung aus FotoKit
    assert.deepEqual(await page.$$eval('#vorschau figcaption', fs => fs.map(f => f.textContent)), ['Abb. 1: Fliesenkleber, Umkleide Schwimmbad', 'Abb. 2: Fliesenkleber']);
    assert.match(await page.textContent('#vorschau'), /Probe 1 ist in Abbildung 1 dargestellt\./);
    // 6.: Felder nach den Umfang-Haken – einer ohne Nummer, zwei mit 6.1/6.2; leeres Feld ist eine Stelle mit Sprungziel
    assert.ok(await page.isVisible('#fbSanGebaeude')); assert.ok(await page.isHidden('#fbSanTechnik')); assert.ok(await page.isHidden('#fbSchluss'));
    assert.equal(await page.textContent('#lbSanGebaeude'), '6. Sanierungsmaßnahmen Gebäude');
    await page.check('#fbUmfang input[data-umfang="technik"]');
    assert.equal(await page.textContent('#lbSanGebaeude'), '6.1 Sanierungsmaßnahmen Gebäude'); assert.equal(await page.textContent('#lbSanTechnik'), '6.2 Sanierungsmaßnahmen Technische Einrichtung');
    assert.match(await page.textContent('#vorschau'), /empfohlen:\s*6\.1 Gebäude\s*\[Sanierungsmaßnahmen Gebäude beschreiben\]\s*6\.2 Technische Einrichtung\s*\[Sanierungsmaßnahmen technische Einrichtung beschreiben\]/);
    assert.ok(await page.evaluate(() => ['fbSanGebaeude', 'fbSanTechnik'].every(id => document.getElementById(id).classList.contains('offen-feld'))), 'leere Freitextfelder gelb umrandet');
    assert.ok(await page.evaluate(() => lueckenZiele().some(el => el.id === 'fbSanTechnik')), 'Sprungziel');
    await page.fill('#fbSanGebaeude', '## Keller\n- Feinreinigung'); await page.dispatchEvent('#fbSanGebaeude', 'change');
    // 7.: zweiter Bereich mit eigenem GB → erster Bereich fehlt als Lücke (Feld umrandet); Zusatz am Ende
    await page.fill('#fbBereich2', 'im Erdgeschoss'); await page.dispatchEvent('#fbBereich2', 'change'); await page.selectOption('#fbGb2', '0');
    assert.match(await page.textContent('#vorschau'), /Sanierungsmaßnahmen \[Bereich eintragen\] sind Arbeitsschutzmaßnahmen für den Gefahrenbereich 2 \(GB 2\)[\s\S]*Sanierungsmaßnahmen im Erdgeschoss sind aus chemischer Sicht keine/);
    assert.ok(await page.evaluate(() => document.getElementById('fbBereich').classList.contains('offen-feld')));
    await page.fill('#fbBereich', 'im Keller'); await page.dispatchEvent('#fbBereich', 'change');
    await page.fill('#fbZusatz', 'Zusatz zum Arbeitsschutz.'); await page.dispatchEvent('#fbZusatz', 'change');
    // 8.: „Bereich: Maßnahme“ → Aufzählung mit fettem Bereich
    await page.fill('#fbZusammenfassung', 'Keller: Feinreinigung'); await page.dispatchEvent('#fbZusammenfassung', 'change');
    assert.match(await page.textContent('#vorschau'), /Zusatz zum Arbeitsschutz\.\s*8\. Zusammenfassung Sanierungsmaßnahmen\s*Keller: Feinreinigung/);
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('#vorschau ul.punkte li b')].some(b => b.textContent === 'Keller:')));
    // Word: Aufzählung als Word-Liste, kursiver Zwischentitel, zwei Fotos, fettes „Keller:“
    const [dl] = await Promise.all([page.waitForEvent('download'), mehr('mehrLaden')]);
    const wbuf = fs.readFileSync(await dl.path()), wxml = zipDatei(wbuf, 'word/document.xml');
    assert.equal(dl.suggestedFilename(), '3._Mitteilung_99.9001_ENTWURF.docx', 'mit Lücken „…_ENTWURF“ (1.38.0)');
    assert.ok((wxml.match(/<w:numPr>/g) || []).length >= 3, 'Aufzählungspunkte als Word-Liste');
    assert.equal((wxml.match(/<pic:pic /g) || []).length, 2, 'Asbestfoto und Foto aus 5.1');
    assert.match(wxml, /<w:b\/>(?:(?!<\/w:r>)[\s\S])*<w:t[^>]*>Keller:<\/w:t>/, 'fettes „Keller:“');
    // ab 1.31.0 ohne Gliederungsebene (nicht mehr als eigener Abschnitt im Navigationsbereich von Word)
    assert.match(wxml, /<w:p><w:pPr><w:keepNext\/>(?:(?!<\/w:pPr>)[\s\S])*<\/w:pPr>(?:(?!<\/w:p>)[\s\S])*<w:i\/>(?:(?!<\/w:p>)[\s\S])*>Keller</, 'Zwischentitel kursiv ohne Nummer');
    assert.ok(!/<w:outlineLvl w:val="2"\/>/.test(wxml), 'Zwischentitel nicht in der Navigation');
    if (process.env.BERICHT_AUSGABE) fs.writeFileSync(path.join(process.env.BERICHT_AUSGABE, 'browser_brand.docx'), wbuf);
    // Speichern in „Mitteilungen“ freigegeben (bereit): Lücken-Rückfrage wie beim Asbestbericht, dann die Datei, Protokoll mit art „brand“
    await page.click('#btnErstellen'); await page.waitForSelector('#status .ok', { timeout: 15000 });
    const gespeichert = await projektDatei('Mitteilungen/3._Mitteilung_99.9001_ENTWURF.docx');
    assert.ok(gespeichert && gespeichert.startsWith('PK'), 'Brandbericht in „Mitteilungen“ als Entwurf gespeichert (Lücken)');
    let protokoll = null;
    for (let i = 0; i < 40 && !(protokoll && (protokoll.entwuerfe || []).some(b => b.art === 'brand')); i++) { await page.waitForTimeout(150); protokoll = JSON.parse(await projektDatei(bkPfad)); }
    assert.ok(protokoll.entwuerfe.some(b => b.art === 'brand' && b.datei === '3._Mitteilung_99.9001.docx' && b.entwurf === '3._Mitteilung_99.9001_ENTWURF.docx'), 'Protokoll: Entwurf, art brand');
    assert.ok(await page.isHidden('#btnUebergabe'), 'Entwurf: noch kein „Ans Büro übergeben →“');
    await page.click('#wahlForm [data-form=Untersuchungsbericht]');   // „Welche Form?“ statt Titel-Schalter (1.17.0)
    assert.equal(await page.getAttribute('#wahlForm [data-form=Untersuchungsbericht]', 'aria-pressed'), 'true'); assert.equal(await page.textContent('#kopfUnter'), 'Untersuchungsbericht');
    // Untersuchungsbericht: ein Feld „Schlussfolgerungen“, keine Sanierungsfelder, kein 8.
    assert.ok(await page.isVisible('#fbSchluss')); assert.ok(await page.isHidden('#fbSanGebaeude')); assert.ok(await page.isHidden('#fbZusammenfassung'));
    assert.doesNotMatch(await page.textContent('#vorschau'), /8\. Zusammenfassung/);
    assert.match(await page.textContent('#vorschau'), /Untersuchungsbericht vom[\s\S]*6\. Schlussfolgerungen/);
    if (process.env.BERICHT_AUSGABE) { await page.setViewportSize({ width: 1440, height: 1400 }); await page.waitForTimeout(400); await page.locator('#karteBrand').scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(process.env.BERICHT_AUSGABE, 'brand.png') }); }
    let mitBrand = null;   // eigene Angaben der Brand-Seite feldweise unter „brand“, die Berichtsart nie
    for (let i = 0; i < 40 && !(mitBrand && mitBrand.form.brand && mitBrand.form.brand.titel); i++) { await page.waitForTimeout(150); mitBrand = JSON.parse(await projektDatei(bkPfad)); }
    assert.deepEqual(mitBrand.form.brand, { gb: '2', schadenbild: 'Der Brand ereignete sich im Keller.\n## Keller\n- Decke **stark** verrußt\n[Abb: 01_P1_Fliesenkleber.jpg]',
      umfang: { gebaeude: true, technik: true, waren: false }, sanGebaeude: '## Keller\n- Feinreinigung', bereich2: 'im Erdgeschoss', gb2: '0', bereich: 'im Keller',
      zusatz: 'Zusatz zum Arbeitsschutz.', zusammenfassung: 'Keller: Feinreinigung', titel: 'Untersuchungsbericht' }, 'Freitext feldweise in form.brand');
    assert.ok(!('art' in mitBrand.form));
    // „Asbestbericht“ in der Berichtswahl (nach Rückfrage): dasselbe Projekt als Asbestbericht, Brand-Angaben bleiben draußen
    await page.click('#wahlArt [data-art=asbest]'); await page.waitForSelector('#wahlRueckfrage:not([hidden])');   // Brandbericht gespeichert → Rückfrage
    assert.match(await page.textContent('#wahlRueckfrageText'), /schon ein Brandbericht gespeichert \(3\. Mitteilung\)/);
    await page.click('#btnWahlJa');
    await page.waitForFunction(() => document.activeElement && document.activeElement.dataset.art === 'asbest');   // nach dem Umschalten: Fokus auf der neuen Kachel
    await page.waitForFunction(() => document.getElementById('karteBrand').hidden); await page.waitForSelector('#app:not([hidden]) .blatt');
    assert.match(await page.textContent('#vorschau'), /Betreff|Untersuchung auf Asbest/);
    assert.match(page.url(), /&art=asbest&auto=1$/); assert.doesNotMatch(page.url(), /vorschau=/); assert.ok(await page.evaluate(() => document.getElementById('karteBrand').hidden && document.getElementById('karteBrandTexte').hidden)); assert.ok(await page.isEnabled('#btnErstellen'));
    // Umschalten wird gemerkt (_BerichtKit.json „art“) – ohne &art= öffnet BerichtKit danach wieder den Asbestbericht
    let mitArt = null;
    for (let i = 0; i < 40 && !(mitArt && mitArt.art === 'asbest'); i++) { await page.waitForTimeout(150); mitArt = JSON.parse(await projektDatei(bkPfad)); }
    assert.equal(mitArt.art, 'asbest', 'Umschalten gemerkt');
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT)); await page.reload(); await page.waitForSelector('#app:not([hidden]) .blatt');
    assert.match(page.url(), /&art=asbest&auto=1$/, 'ohne art: gemerkte Berichtsart'); assert.ok(await page.evaluate(() => document.getElementById('karteBrand').hidden));
    assert.match(await page.textContent('#wahlArtNotiz'), /^Gemerkt für dieses Projekt\./);
    assert.doesNotMatch(await page.textContent('#vorschau'), /Gefahrenbereich|Sanierungsvorschlag|Untersuchungsbericht vom[\s\S]*Schlussfolgerungen[\s\S]*Arbeitsschutz/);
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=asbest');
    await page.waitForSelector('#app:not([hidden]) .blatt');
    assert.ok(await page.isHidden('#start')); assert.match(await page.textContent('#vorschau'), /Untersuchung auf Asbest/);
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=pak'); await page.reload();
    await startZeigt('Bericht', /Die Berichtsart „pak“ kennt BerichtKit nicht/);
    await page.click('#btnAsbest'); await page.waitForSelector('#app:not([hidden]) .blatt'); await alleAuf();
    // Die Berichtsart ist eine Vorgabe – nach einer eigenen Änderung steht sie nicht in _BerichtKit.json
    await page.fill('#fLabor', 'Labor nach Berichtsart-Wechsel'); await page.dispatchEvent('#fLabor', 'change');
    let nachArt = null;
    for (let i = 0; i < 40 && !(nachArt && nachArt.form.labor === 'Labor nach Berichtsart-Wechsel'); i++) { await page.waitForTimeout(150); nachArt = JSON.parse(await projektDatei(bkPfad)); }
    assert.equal(nachArt.form.labor, 'Labor nach Berichtsart-Wechsel'); assert.ok(!('art' in nachArt.form), 'art nicht in den eigenen Angaben');
    // Mehrere offene Stellen: Zähler zählt je Lücke einmal, jeder Klick springt zur nächsten (Reihenfolge wie im Bericht), auch in
    // die Probenliste (KI-Wert); ist das Feld gefüllt, verschwindet Umrandung und Stelle
    await page.selectOption('#fPn', '');
    await page.check('#probenListe input[data-art="kmf"][data-l="P1"]');   // Fliesenkleber als KMF → KI-Wert fehlt
    assert.equal(await page.textContent('#lueckenZaehler'), '2 Stellen noch offen');
    assert.deepEqual(await page.evaluate(() => S.luecken.map(x => x.luecke)), ['[Probenehmer]', '[KI-Wert]']);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.offen-feld')].map(el => el.id || el.dataset.art + ':' + el.dataset.l).sort()), ['fPn', 'ki:P1']);
    const fokus = () => page.evaluate(() => { const el = document.activeElement; return el.id || el.dataset.art + ':' + el.dataset.l; });
    await page.click('#lueckenZaehler'); assert.equal(await fokus(), 'fPn');
    if (process.env.BERICHT_AUSGABE) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.waitForTimeout(600); await page.screenshot({ path: path.join(process.env.BERICHT_AUSGABE, 'luecken.png') }); }
    await page.click('#lueckenZaehler'); assert.equal(await fokus(), 'ki:P1');
    await page.click('#lueckenZaehler'); assert.equal(await fokus(), 'fPn', 'nach der letzten wieder die erste');
    await page.fill('#probenListe input[data-art="ki"][data-l="P1"]', '30'); await page.dispatchEvent('#probenListe input[data-art="ki"][data-l="P1"]', 'change');
    assert.equal(await page.textContent('#lueckenZaehler'), '1 Stelle noch offen');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.offen-feld')].map(el => el.id)), ['fPn']);
    await page.click('#lueckenZaehler'); assert.equal(await fokus(), 'fPn', 'neue Lückenliste → wieder bei der ersten');
    assert.match(await page.textContent('#vorschau'), /\[Probenehmer\]/);
    // Zugestellte Probe: „Probenahme durch“ ist versteckt – keine Umrandung, kein Sprungziel; offen ist das Eingangsdatum
    await page.check('input[name=variante][value=zugestellt]');
    assert.ok(await page.isHidden('#fPn'));
    assert.deepEqual(await page.evaluate(() => S.luecken.map(x => x.luecke)), ['[Eingangsdatum]']);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.offen-feld')].map(el => el.id)), ['fEingang']);
    await page.click('#lueckenZaehler'); assert.equal(await fokus(), 'fEingang');
    assert.match(await page.getAttribute('#lueckenZaehler', 'aria-label'), /^1 Stelle noch offen – zur nächsten Stelle springen$/);
    assert.equal(await page.textContent('#lueckenListe'), '[Eingangsdatum] – Bericht & Auftrag › Eingangsdatum');
    // Foto-Datei nicht lesbar: in Word stünde [Foto fehlt: …] – Zähler und Hinweise zählen es mit, sobald die Vorschau es merkt
    await projektDatei('Fotos/01_P1_Fliesenkleber.jpg', 'kein Bild');
    await page.evaluate(() => { S.thumbs = {}; render(); });
    await page.waitForFunction(() => S.luecken.some(x => x.luecke === '[Foto fehlt: 01_P1_Fliesenkleber.jpg]'));
    assert.equal(await page.textContent('#lueckenZaehler'), '2 Stellen noch offen');
    assert.match(await page.textContent('#hinweise'), /Lücke im Bericht: \[Foto fehlt: 01_P1_Fliesenkleber\.jpg\] – Vor Ort & Proben › Foto/);

    /* ---------- Audit Kernkette (1.18.0): M2, M3, M4, M7, m3, m4 – erfundene Daten ---------- */
    const DB = require('./daten/brand.cjs'), P2 = DB.ORDNER, bk2 = '_Spektron/BerichtKit/_BerichtKit.json';
    const dateiIn = (P, pfad, inhalt) => page.evaluate(async ({ P, pfad, inhalt }) => {
      let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); d = await d.getDirectoryHandle(P, { create: true });
      const teile = pfad.split('/');
      if (inhalt == null) { try { for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t); return await (await (await d.getFileHandle(teile.at(-1))).getFile()).text(); } catch (e) { return null; } }
      for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t, { create: true });
      const w = await (await d.getFileHandle(teile.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close(); return inhalt;
    }, { P, pfad, inhalt });
    const eintraege = P => page.evaluate(async P => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P); const n = []; for await (const k of d.keys()) n.push(k); return n.sort(); }, P);
    const oeffne = async hash => { await page.goto(url + 'index.html#projekt=' + hash); await page.reload(); await page.waitForSelector('#app:not([hidden]) .blatt'); await page.waitForFunction(() => !S.laedt); };
    const warteBis = async (fn, was) => { for (let i = 0; i < 40; i++) { if (await fn()) return; await page.waitForTimeout(150); } assert.fail('nicht eingetreten: ' + was); };
    // Brand-Projekt (BR1) mit zwei PAK-Wischproben mehr: P12 „F 12 Lager Wand“ 950 µg/m² (Freimessung nur nach dem Namen),
    // P13 mit Leerzeichen am Ende von Raum/Ort in der LabelKit-Übergabe; P5 steht im Prüfbericht an anderer Stelle
    const br = JSON.parse(JSON.stringify(DB.faelle.BR1_voll_Versicherung));
    br.lk.proben.push({ ...br.lk.proben[0], id: 12, _nr: 12, z2: 'F 12 Lager Wand' }, { ...br.lk.proben[0], id: 13, _nr: 13, z2: 'EG Bad Wand ' });
    br.erg.berichte[0].proben.push({ label: 'P12', ref: 'Probe 12', labNr: '999-2026-0001112', typ: 'PAK', reportId: 'b1', werte: DB.W.pak('950') },
      { label: 'P13', ref: 'Probe 13', labNr: '999-2026-0001113', typ: 'PAK', reportId: 'b1', werte: DB.W.pak('20') });
    const alleLk = [...br.lk.proben, ...br.lk.chloridProben, ...br.lk.asbestProben];
    const descVon = l => [l.z2, l.z3, l.z4, l.matrix === 'Wischprobe' ? l.cm2 + ' cm²' : ''].map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(', ');
    br.erg.auftrag = { proben: alleLk.map(l => ({ label: 'P' + l._nr, desc: [l.z2, l.z3, l.z4, l.matrix === 'Wischprobe' ? l.cm2 + ' cm²' : ''].filter(Boolean).join(', ') })) };
    for (const b of br.erg.berichte) for (const pr of b.proben) { const l = alleLk.find(x => 'P' + x._nr === pr.label); pr.desc = pr.label === 'P5' ? 'OG Bad Wand, verrußt, Putz, 600 cm²' : descVon(l); }
    assert.match(br.erg.auftrag.proben.find(a => a.label === 'P13').desc, /^EG Bad Wand , verrußt/, 'LabelKit übergibt ungetrimmt');
    await dateiIn(P2, '_Spektron/_Projekt.json', JSON.stringify(br.pj));
    await dateiIn(P2, '_Spektron/LabelKit/99.9002_Daten.json', JSON.stringify(br.lk));
    await dateiIn(P2, '_Spektron/ResultKit/_Ergebnisse.json', JSON.stringify(br.erg));

    // M2: Brand-Daten mit art=asbest → Hinweis zuerst mit „Zum Brandbericht“, nichts gemerkt, Rückfrage vor Speichern/Herunterladen
    await oeffne(encodeURIComponent(P2) + '&art=asbest');
    assert.equal(await page.textContent('#kopfArt'), 'Asbestbericht');
    assert.match(await page.textContent('#hinweise'), /Die LabelKit-Proben sprechen für den Brandbericht \(3 Chlorid-Proben, 7 PAK-Proben, 2 Brandgeruch-Proben und 3 Asbestproben\)\. Dieser Asbestbericht beschreibt nur die Asbestproben – vor dem Speichern fragt BerichtKit noch einmal\.\s*Zum Brandbericht/);
    assert.equal(await page.$$eval('#hinweise [data-aktion="zur-art"][data-art="brand"]', x => x.length), 1);
    assert.match(page.url(), /&art=asbest$/, 'nicht gemerkt: art=asbest ohne auto=1 (Neu laden bleibt beim Asbestbericht)');
    assert.match(await page.textContent('#wahlArtNotiz'), /^Noch nicht gemerkt – erst, wenn du die Rückfrage beim Speichern bestätigst\./);
    await page.waitForTimeout(1200); assert.equal(await dateiIn(P2, bk2), null, 'bloßes Öffnen merkt den Asbestbericht nicht');
    const frageAuf = async () => { await page.waitForSelector('#dlgFrage[open]'); return page.$$eval('#frKnoepfe button', bs => bs.map(b => [b.textContent, b.className])); };
    const frageZu = () => page.waitForSelector('#dlgFrage', { state: 'hidden' });
    const dlgVorher = (await lueckenFragen()).length;
    await page.click('#btnErstellen');
    assert.deepEqual(await frageAuf(), [['Zum Brandbericht', 'primary'], ['Trotzdem Asbestbericht speichern', ''], ['Abbrechen', '']]);
    assert.equal(await page.textContent('#frTitel'), 'Asbestbericht für ein Brandprojekt?');
    assert.equal(await page.textContent('#frText'), 'In LabelKit stehen für dieses Projekt 3 Chlorid-Proben, 7 PAK-Proben und 2 Brandgeruch-Proben. Im Asbestbericht kommen sie nicht vor – er beschreibt nur die Asbestproben. Gehört das Projekt zu einem Brandschaden, ist der Brandbericht richtig.');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Abbrechen', 'Standard ist Abbrechen');
    await page.keyboard.press('Enter'); await frageZu();
    await page.click('#btnErstellen'); await frageAuf(); await page.keyboard.press('Escape'); await frageZu();
    await page.evaluate(() => { herunterladen(); });   // „Word nur herunterladen“ fragt genauso
    assert.equal((await frageAuf())[1][0], 'Trotzdem Asbestbericht herunterladen'); await page.keyboard.press('Escape'); await frageZu();
    assert.equal((await lueckenFragen()).length, dlgVorher, 'keine Lücken-Rückfrage, nichts erstellt');
    assert.equal(await dateiIn(P2, 'Mitteilungen/1._Mitteilung_99.9002.docx'), null); assert.equal(await dateiIn(P2, bk2), null);
    // „Zum Brandbericht“ → Brandbericht, gemerkt
    await page.click('#btnErstellen'); await frageAuf(); await page.click('#frKnoepfe button:has-text("Zum Brandbericht")');
    await page.waitForFunction(() => document.getElementById('kopfArt').textContent === 'Brandbericht' && !S.laedt);
    await warteBis(async () => (JSON.parse(await dateiIn(P2, bk2) || '{}').art === 'brand'), 'Brandbericht gemerkt');

    // M3: P5 an anderer Stelle → ein Hinweis; P13 nur mit Leerzeichen am Ende → keiner
    const hw3 = await page.textContent('#hinweise');
    assert.match(hw3, /Probe 5: Entnahmestelle passt nicht – LabelKit „EG Flur Wand, verrußt, Putz, 600 cm²“, Prüfbericht AR-999-2026-000101-01 „OG Bad Wand, verrußt, Putz, 600 cm²“ → in LabelKit oder beim Labor klären\./);
    assert.equal((hw3.match(/Entnahmestelle passt nicht/g) || []).length, 1, 'P13 (Leerzeichen am Ende) ohne Hinweis');
    assert.doesNotMatch(hw3, /Gesperrt/, 'ABGLEICH_SPERRT bleibt aus');
    // M4: Annahmen – P12 „F 12 Lager Wand“ als Freimessung, P3/P6 an derselben Referenzstelle eine Zeile
    assert.match(hw3, /Probe 12 als Freimessung angenommen – Raum\/Ort „F 12 Lager Wand“ beginnt mit „F “\. Sie zählt nicht in der Einordnung und steht im Bericht als Freimessung\.\s*✓ stimmt\s*Normale Probe/);
    assert.match(hw3, /Proben 3 und 6 als Referenzproben angenommen – „REF“ in Raum\/Ort „OG Wohnzimmer REF Wand“/);
    assert.match(await page.textContent('#vorschau'), /950 µg\/m² \(Probe 12\)/, 'Bericht wie bisher: Freimessung im eigenen Satz');
    const hinweiseAuf = () => page.evaluate(() => { document.getElementById('hinweisBox').open = true; });
    await hinweiseAuf(); await page.click('[data-nein="rolle:P12"]');
    await page.waitForFunction(() => /Probe 12 wird als normale Probe eingeordnet/.test(document.getElementById('hinweise').textContent));
    assert.match(await page.textContent('#hinweise'), /Umbenennen in LabelKit geht nur, solange die Proben noch nicht beim Labor sind\.\s*Rückgängig/);
    assert.doesNotMatch(await page.textContent('#hinweise'), /Probe 12 als Freimessung angenommen/);
    assert.doesNotMatch(await page.textContent('#vorschau'), /950 µg\/m² \(Probe 12\)/, 'Probe 12 zählt jetzt regulär');
    await warteBis(async () => JSON.stringify((JSON.parse(await dateiIn(P2, bk2)).form.brand || {}).rolle) === '{"P12":{"auto":"frei","wahl":"keine"}}', 'Wahl in _BerichtKit.json');
    assert.match(JSON.parse(await dateiIn(P2, '_Spektron/LabelKit/99.9002_Daten.json')).proben.find(p => p._nr === 12).z2, /^F 12 Lager Wand$/, 'LabelKit unverändert');
    await hinweiseAuf(); await page.click('[data-aktion="rolle-zurueck"][data-l="P12"]');
    await page.waitForFunction(() => /Probe 12 als Freimessung angenommen/.test(document.getElementById('hinweise').textContent));
    await hinweiseAuf(); await page.click('[data-ok="rolle:P3,P6"]');
    await page.waitForFunction(() => !/Proben 3 und 6 als Referenzproben angenommen/.test(document.getElementById('hinweise').textContent));
    await warteBis(async () => { const r = (JSON.parse(await dateiIn(P2, bk2)).form.brand || {}).rolle || {}; return r.P3 && r.P6 && r.P3.wahl === 'ok' && r.P6.wahl === 'ok' && !r.P12; }, 'ein Klick bestätigt beide');

    // M2: wieder art=asbest – „Trotzdem Asbestbericht speichern“ speichert und merkt asbest
    await oeffne(encodeURIComponent(P2) + '&art=asbest');
    assert.equal(JSON.parse(await dateiIn(P2, bk2)).art, 'brand', 'Öffnen ändert die gemerkte Art nicht');
    await page.click('#btnErstellen'); await frageAuf(); await page.click('#frKnoepfe button:has-text("Trotzdem Asbestbericht speichern")');
    await warteBis(async () => !!(await dateiIn(P2, 'Mitteilungen/1._Mitteilung_99.9002.docx')), 'Asbestbericht gespeichert');
    await warteBis(async () => JSON.parse(await dateiIn(P2, bk2)).art === 'asbest', 'nach dem Speichern gemerkt');
    // Fremde LabelKit-Datei sperrt weiter; gesperrt nur „Entwurf herunterladen“, nichts in „Mitteilungen“
    await dateiIn(P2, '_Spektron/LabelKit/99.9002_Daten.json', JSON.stringify({ ...br.lk, projekt: { nr: '99.9555' } }));
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    assert.match(await page.textContent('#hinweise'), /Gesperrt: Die LabelKit-Datei gehört zu Projekt 99\.9555, nicht zu 99\.9002/);
    assert.ok(await page.isHidden('#btnErstellen')); assert.ok(await page.isVisible('#btnLaden'));
    const vorMitt = await eintraege(P2);
    const [dlE] = await Promise.all([page.waitForEvent('download'), page.click('#btnLaden')]);
    assert.match(dlE.suggestedFilename(), /^2\._Mitteilung_99\.9002_ENTWURF\.docx$/);
    assert.deepEqual(await eintraege(P2), vorMitt);
    await dateiIn(P2, '_Spektron/LabelKit/99.9002_Daten.json', JSON.stringify(br.lk));

    // B2 (Audit Lauf 2): ResultKit-Übernahme gegen den Ordner – neue Prüfberichte sperren (Entwurf geht), nur LabelKit geändert: gelbe Zeile ohne Sperre, fremdes Projekt sperrt
    const meta = pfad => page.evaluate(async ({ P, pfad }) => {
      let d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const t = pfad.split('/'); for (const x of t.slice(0, -1)) d = await d.getDirectoryHandle(x);
      const f = await (await d.getFileHandle(t.at(-1))).getFile(); return { name: t.at(-1), size: f.size, t: f.lastModified };
    }, { P: P2, pfad });
    const weg = pfad => page.evaluate(async ({ P, pfad }) => {
      let d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P);
      const t = pfad.split('/'); for (const x of t.slice(0, -1)) d = await d.getDirectoryHandle(x); await d.removeEntry(t.at(-1));
    }, { P: P2, pfad });
    const ergP2 = '_Spektron/ResultKit/_Ergebnisse.json', lkP2 = '_Spektron/LabelKit/99.9002_Daten.json', xml1 = 'Laborergebnisse/AR-999-2026-000101-01.xml', xml2 = 'Laborergebnisse/AR-999-2026-000101-02.xml';
    await dateiIn(P2, xml1, '<xml/>');
    const mitStand = async (o = {}) => { const x = await meta(xml1), l = await meta(lkP2), dateien = [x, { ...l, name: 'Laboraufträge/' + l.name }];
      return JSON.stringify({ ...br.erg, uebernommen: '2026-11-18T09:00:00.000Z', dateien, stand: dateien.map(d => `${d.name}|${d.size}|${d.t}`).join('\n'), ...o }); };
    const sperrenJetzt = () => page.evaluate(() => modell().sperren);
    await dateiIn(P2, ergP2, await mitStand());
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    assert.ok(await page.isHidden('#ergStand'), 'Übernahme passt: keine gelbe Zeile');
    const sperrenVorher = await sperrenJetzt();
    assert.ok(!sperrenVorher.some(x => /seit der Übernahme in ResultKit/.test(x)));
    await page.waitForTimeout(30); await dateiIn(P2, xml2, '<xml v="2"/>');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForSelector('#ergStand:not([hidden])');
    assert.match(await page.textContent('#ergStand'), /Die Prüfberichte in „Laborergebnisse“ haben sich seit der Übernahme in ResultKit \(übernommen am 18\.11\.2026\) geändert \(neu: „AR-999-2026-000101-02\.xml“\)\. Unter dem endgültigen Namen speichern geht erst nach „Erneut übernehmen“ – „Entwurf herunterladen“ geht\.\s*In ResultKit erneut übernehmen ↗/);
    assert.equal(await page.getAttribute('#ergStand a', 'href'), '../resultkit/#projekt=' + encodeURIComponent(P2));
    await page.waitForFunction(() => /Gesperrt: Die Prüfberichte/.test(document.getElementById('hinweise').textContent));
    assert.match(await page.textContent('#hinweise'), /Gesperrt: Die Prüfberichte in „Laborergebnisse“ haben sich seit der Übernahme/);
    assert.ok(await page.isHidden('#btnErstellen')); assert.ok(await page.isVisible('#btnLaden'));
    const vorB2 = await eintraege(P2);
    await statusLeer(); await page.click('#btnLaden');   // eben erst neu gelesen: einmal ansehen, dann noch einmal
    await page.waitForSelector('#status .warn');
    const [dlB2] = await Promise.all([page.waitForEvent('download'), page.click('#btnLaden')]);
    assert.match(dlB2.suggestedFilename(), /_ENTWURF\.docx$/, 'Entwurf geht'); assert.deepEqual(await eintraege(P2), vorB2);
    // nur die LabelKit-Datei neu geschrieben: gelbe Zeile, keine Sperre
    await weg(xml2); await page.waitForTimeout(30); await dateiIn(P2, lkP2, JSON.stringify(br.lk));
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    await page.waitForSelector('#ergStand:not([hidden])');
    assert.match(await page.textContent('#ergStand'), /Die LabelKit-Datei hat sich seit der Übernahme in ResultKit \(übernommen am 18\.11\.2026\) geändert – bitte prüfen/);
    assert.deepEqual(await sperrenJetzt(), sperrenVorher, 'nur LabelKit: keine Sperre');
    // Übernahme aus einem anderen Projekt: immer gesperrt
    await dateiIn(P2, ergP2, await mitStand({ projekt: '99.9555' }));
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    assert.match(await page.textContent('#ergStand'), /gehören zu Projekt 99\.9555, nicht zu 99\.9002/);
    assert.ok((await sperrenJetzt()).some(x => /gehören zu Projekt 99\.9555, nicht zu 99\.9002/.test(x)));
    // Nachtrag Lauf 2 (gebaut in Lauf 5): Übernahme ohne „dateien“ und „stand“ (alte ResultKit-Fassung) → gelbe Zeile, keine Sperre
    { const alt = JSON.parse(await mitStand()); delete alt.dateien; delete alt.stand; await dateiIn(P2, ergP2, JSON.stringify(alt)); }
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    await page.waitForSelector('#ergStand:not([hidden])');
    assert.match(await page.textContent('#ergStand'), /^⚠ Die Übernahme aus ResultKit hat keinen Vermerk, aus welchen Dateien sie stammt – bitte in ResultKit erneut übernehmen\. In ResultKit erneut übernehmen ↗$/);
    assert.equal(await page.getAttribute('#ergStand a', 'href'), '../resultkit/#projekt=' + encodeURIComponent(P2));
    assert.ok(!(await sperrenJetzt()).some(x => /ResultKit/.test(x)), 'Stand unbekannt: keine Sperre');
    assert.ok(await page.isVisible('#btnErstellen'), 'Speichern bleibt frei');
    await dateiIn(P2, ergP2, JSON.stringify(br.erg)); await weg(xml1);
    console.log('ok – B2: Prüfberichte geändert sperrt (Entwurf geht), nur LabelKit gelbe Zeile, fremdes Projekt sperrt, Stand unbekannt gelbe Zeile ohne Sperre');

    // Chlorid im Bericht immer in µg/cm² (1.22.0): BR5 (Prüfbericht in mg/m²) → Hinweis in der Seitenleiste ohne Sperre, Vorschau in µg/cm² – ab 1.24.0 ohne Vermerk
    const br5 = DB.faelle.BR5_Gewerbe_Bohrmehl_Tabellen;
    await dateiIn(P2, '_Spektron/_Projekt.json', JSON.stringify(br5.pj)); await dateiIn(P2, lkP2, JSON.stringify(br5.lk)); await dateiIn(P2, ergP2, JSON.stringify(br5.erg));
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    const hw5 = await page.textContent('#hinweise');
    assert.ok(hw5.includes('Chlorid: Der Prüfbericht gibt mg/m² an – im Bericht in µg/cm² umgerechnet.'), 'Hinweis in der Seitenleiste:\n' + hw5);
    assert.ok(!(await page.evaluate(() => modell().sperren)).some(x => /Chlorid|mg\/m²/.test(x)), 'keine Sperre');
    assert.ok(await page.isVisible('#btnErstellen'), 'Speichern bleibt frei');
    // ab 1.37.0: Haken vorbelegt an, die Tabellen stehen ohne Klick im Bericht
    await alleAuf(); assert.ok(await page.isChecked('#fbTabellen'), 'vorbelegt an');
    await page.waitForFunction(() => /Chlorid \[µg\/cm²\]/.test(document.getElementById('vorschau').textContent));
    assert.doesNotMatch(await page.textContent('#vorschau'), /umgerechnet|10 mg\/m² = 1 µg\/cm²|weist die Chloridgehalte/, 'kein Vermerk mit Tabelle');
    assert.ok((await page.textContent('#hinweise')).includes('Chlorid: Der Prüfbericht gibt mg/m² an – im Bericht in µg/cm² umgerechnet.'), 'Hinweis bleibt mit Tabelle');
    assert.doesNotMatch(await page.textContent('#vorschau'), /Chlorid \[mg\/m²\]/);
    // ab 1.35.0: keine Spalte „Einordnung“, Werte über 10 µg/cm² fett auf grauem Grund, Vergleichswert unter der Tabelle
    const cl5 = await page.evaluate(() => { const t = [...document.querySelectorAll('#vorschau table')].find(x => /Chlorid \[µg\/cm²\]/.test(x.textContent));
      return { kopf: [...t.querySelectorAll('th')].map(x => x.textContent), werte: [...t.querySelectorAll('td:last-child')].map(x => x.textContent), hervor: [...t.querySelectorAll('td.hervor')].map(x => x.textContent),
        fett: [...t.querySelectorAll('td.hervor')].every(x => +getComputedStyle(x).fontWeight >= 600 && getComputedStyle(x).backgroundColor === 'rgb(217, 217, 217)'), legende: document.querySelector('#vorschau .tablegende').textContent }; });
    assert.deepEqual(cl5.kopf, ['Probe', 'Labor-Nr.', 'Entnahmestelle', 'Chlorid [µg/cm²]']);
    assert.deepEqual(cl5.hervor, cl5.werte.filter(w => !/</.test(w) && parseFloat(w.replace(',', '.')) > 10)); assert.ok(cl5.hervor.length && cl5.fett, JSON.stringify(cl5));
    assert.equal(cl5.legende, 'Korrosionschemisch relevante Größenordnung: 5 bis 10 µg/cm²; Werte darüber sind fett und grau hinterlegt.');
    // ab 1.40.0: eigenes Feld für die Bewertung der Chlorid-Bohrmehlproben, der Text steht direkt hinter den Werten, die Lücke ist weg
    assert.ok(await page.isVisible('#fbChloridBohrmehl') && !(await page.isVisible('#fbPakMaterial')), 'nur das Feld mit Ergebnissen');
    assert.ok((await page.evaluate(() => modell().luecken)).includes('[Bewertung der Chlorid-Bohrmehlproben ergänzen]'));
    await page.fill('#fbChloridBohrmehl', 'Eigene Bewertung Bohrmehl.');
    await page.waitForFunction(() => /2\s–\s5\smm \[mg\/kg\]12, 13Verkaufsraum Stütze1\.200450\s*Eigene Bewertung Bohrmehl\./.test(document.getElementById('vorschau').textContent));
    assert.ok(!(await page.evaluate(() => modell().luecken)).some(x => /Bohrmehl/.test(x)));
    if (process.env.BERICHT_AUSGABE) { await page.setViewportSize({ width: 1366, height: 768 }); await page.locator('#zeileChloridBohrmehl').scrollIntoViewIfNeeded(); await page.evaluate(() => [...document.querySelectorAll('#vorschau .tabtitel')].find(x => /Bohrmehl/.test(x.textContent)).scrollIntoView({ block: 'center' })); await page.screenshot({ path: path.join(process.env.BERICHT_AUSGABE, 'bohrmehl.png') }); }
    // abgewählt: Verweis auf den Prüfbericht, bleibt nach dem nächsten Öffnen abgewählt (eigene Wahl in _BerichtKit.json)
    await page.uncheck('#fbTabellen');
    await page.waitForFunction(() => /Die Einzelergebnisse sind dem Prüfbericht zu entnehmen\./.test(document.getElementById('vorschau').textContent));
    const vor5 = await page.textContent('#vorschau');
    assert.match(vor5, /Die oberhalb der Bestimmungsgrenze ermittelten Chloridflächenbelastungen liegen zwischen 2 und 15 µg\/cm²\./);
    assert.ok(vor5.includes('Bei Probe 5 lag der Chloridgehalt unterhalb der Bestimmungsgrenze. Die Einzelergebnisse sind dem Prüfbericht zu entnehmen.'), 'Verweis ohne Tabelle');
    assert.doesNotMatch(vor5, /umgerechnet|10 mg\/m² = 1 µg\/cm²|weist die Chloridgehalte/, 'kein Vermerk ohne Tabelle');
    await warteBis(async () => ((JSON.parse(await dateiIn(P2, bk2)).form || {}).brand || {}).tabellen === false, 'Abwahl gespeichert');
    await oeffne(encodeURIComponent(P2) + '&art=brand'); await alleAuf();
    assert.ok(!(await page.isChecked('#fbTabellen')), 'selbst abgewählt bleibt abgewählt'); assert.doesNotMatch(await page.textContent('#vorschau'), /Tabelle \d+: Chlorid-Wischproben/);
    await dateiIn(P2, '_Spektron/_Projekt.json', JSON.stringify(br.pj)); await dateiIn(P2, lkP2, JSON.stringify(br.lk)); await dateiIn(P2, ergP2, JSON.stringify(br.erg));
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    assert.ok(!(await page.textContent('#hinweise')).includes('im Bericht in µg/cm² umgerechnet'), 'nur µg/cm² (BR1): kein Hinweis');
    console.log('ok – Chlorid µg/cm²: Hinweis in der Seitenleiste ohne Sperre, Vorschau ohne Vermerk mit und ohne Tabelle');

    // M7: abgeschnittene _BerichtKit.json mit getipptem Text → beim Öffnen und Tippen unverändert; „Neu anlegen“ bewahrt sie auf
    const kaputt = '{"format":"spektron-bericht","version":1,"nurEigene":true,"art":"brand","form":{"brand":{"schadenbild":"Der Brand ereignete sich in der Küche, Decke stark verru';
    await dateiIn(P2, bk2, kaputt);
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    await page.waitForSelector('#unlesbar:not([hidden])');
    assert.match(await page.textContent('#unlesbar'), /Die Angaben zum Bericht \(_BerichtKit\.json\) lassen sich nicht lesen – vermutlich abgeschnitten oder ein Sync-Konflikt\. BerichtKit schreibt die Datei nicht; was du hier eingibst, bleibt vorerst nur in diesem Browser\. Gespeicherte Berichte in „Mitteilungen“ sind nicht betroffen\.\s*Neu anlegen …/);
    await alleAuf(); await page.fill('#fLabor', 'Labor nach Unlesbar'); await page.dispatchEvent('#fLabor', 'change');
    await page.waitForTimeout(2500);
    assert.equal(await dateiIn(P2, bk2), kaputt, 'nicht lesbare Datei unverändert'); assert.equal(await dateiIn(P2, '_Spektron/BerichtKit/_BerichtKit.unlesbar.json'), null);
    await page.click('#btnUnlesbarNeu'); await frageAuf();
    assert.match(await page.textContent('#frText'), /^Der jetzige Inhalt bleibt als „_BerichtKit\.unlesbar\.json“ im selben Ordner\./);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Abbrechen');
    await page.click('#frKnoepfe button:has-text("Neu anlegen")'); await frageZu();
    await page.waitForSelector('#unlesbar', { state: 'hidden' });
    assert.equal(await dateiIn(P2, '_Spektron/BerichtKit/_BerichtKit.unlesbar.json'), kaputt, 'alter Inhalt byte-gleich aufbewahrt');
    const neu = JSON.parse(await dateiIn(P2, bk2));
    assert.equal(neu.form.labor, 'Labor nach Unlesbar', 'Getipptes kommt in die neue Datei'); assert.equal(neu.art, 'brand');
    // Datei einer neueren Fassung: bleibt unberührt wie bisher, kein „Neu anlegen“
    const neuer = '{"format":"spektron-bericht","version":2,"form":{"labor":"aus Version 2"}}';
    await dateiIn(P2, bk2, neuer);
    await oeffne(encodeURIComponent(P2) + '&art=brand');
    assert.ok(await page.isHidden('#unlesbar'));
    assert.match(await page.textContent('#hinweise'), /stammt von einer neueren BerichtKit-Fassung – bleibt unverändert/);
    await alleAuf(); await page.fill('#fLabor', 'Labor 3'); await page.dispatchEvent('#fLabor', 'change'); await page.waitForTimeout(2000);
    assert.equal(await dateiIn(P2, bk2), neuer);
    await dateiIn(P2, bk2, JSON.stringify(neu));

    // m3: Projekt 26.0400 ohne _Spektron, mit art=brand geöffnet → nichts geschrieben, Berichtsart nur im Browser gemerkt
    const P3 = '26.0400 Altweg Altstadt Tst';
    await dateiIn(P3, 'Fotos/notiz.txt', 'x');
    await oeffne(encodeURIComponent(P3) + '&art=brand');
    assert.equal(await page.textContent('#kopfArt'), 'Brandbericht');
    await page.waitForTimeout(1500);
    assert.deepEqual(await eintraege(P3), ['Fotos'], 'kein „Mitteilungen“, kein „_Spektron“, keine _BerichtKit.json');
    assert.match(await page.textContent('#wahlArtNotiz'), /^Gemerkt in diesem Browser – im Projektordner erst mit dem ersten gespeicherten Bericht\./);
    await oeffne(encodeURIComponent(P3));
    assert.equal(await page.textContent('#kopfArt'), 'Brandbericht', 'ohne art: im Browser gemerkte Berichtsart');
    // m4: Asbestbericht ohne Proben → „Keine Proben“ vor jeder Rückfrage, „Mitteilungen“ bleibt ungeschaffen
    await oeffne(encodeURIComponent(P3) + '&art=asbest');
    const dlg2 = (await lueckenFragen()).length;
    await page.click('#btnErstellen');
    await page.waitForFunction(() => /Nicht gespeichert – im Asbestbericht ist keine Probe/.test(document.getElementById('fehler').textContent));
    assert.equal((await lueckenFragen()).length, dlg2, 'keine Lücken-Rückfrage'); assert.ok(!(await page.evaluate(() => document.getElementById('dlgFrage').open)));
    assert.deepEqual(await eintraege(P3), ['Fotos']);
    // 1.29.1: Lücken-Rückfrage im eigenen Dialog – Enter = „Als Entwurf speichern“ (bis 1.37.0 „Trotzdem speichern“, wie früher OK), daneben „Abbrechen“; kein Browser-Dialog mehr
    const lf = await lueckenFragen();
    assert.ok(lf.length > 0, 'Lücken-Rückfrage kam vor');
    for (const x of lf) {
      assert.match(x.titel, /^Noch (1 Lücke|\d+ Lücken) im Bericht$/); assert.deepEqual(x.knoepfe, ['Als Entwurf speichern', 'Abbrechen']);
      assert.equal(x.fokus, 'Als Entwurf speichern'); assert.match(x.text, /^Gelb markiert:\n\[[\s\S]*\n\nAls Entwurf speichern\? Die (Lücke steht|Lücken stehen) dann gelb in „\d\._Mitteilung_[\d.]+_ENTWURF( \(\d\))?\.docx“\. In Word fertig schreiben, danach in der Projektzentrale „Entwurf ist fertig“ klicken\.$/);
    }
    assert.deepEqual(dialoge, [], 'keine Browser-Dialoge (alert/confirm)');
    console.log('ok – Audit Kernkette: M2 Rückfrage, M3 Abgleich, M4 Annahmen, M7 unlesbar, m3 nichts angelegt, m4 keine Proben');
    assert.deepEqual(fehler, [], 'keine Fehler in der Konsole');
    console.log('ok – BerichtKit im Browser: öffnen, Vorschau, Einstellungen, Word-Datei in „Mitteilungen“, Angaben im Projektordner, Spektron-Leiste');
  } catch (e) {
    console.log('DIALOGE', dialoge, 'FEHLER', fehler);
    if (process.env.GITHUB_ACTIONS) console.log('::error title=Browsertest Seite::' + (`Status: ${await page.textContent('#status').catch(() => '?')} | Meldungen: ${await page.textContent('#meldungen').catch(() => '?')} | Fehler: ${fehler.join(' / ')} | Dialoge: ${dialoge.join(' / ')}`).slice(0, 1500).replace(/%/g, '%25').replace(/\r?\n/g, '%0A'));
    throw e;
  } finally { await browser.close(); server.close(); }
})().catch(e => {
  console.error(e);
  // In GitHub Actions: Grund als Annotation – sichtbar in der Prüfungsübersicht, auch ohne das ganze Protokoll
  if (process.env.GITHUB_ACTIONS) console.log('::error title=Browsertest::' + String(e && (e.stack || e.message) || e).slice(0, 1500).replace(/%/g, '%25').replace(/\r?\n/g, '%0A'));
  process.exit(1);
});
