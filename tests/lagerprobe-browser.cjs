// BerichtKit 1.29.0 – Proben aus dem Lager im echten Browser (Chromium, privates Dateisystem OPFS, nur erfundene Daten).
// LabelKit-Dateien: Vorlagen aus Schritt 0 (tests/daten/labelkit-5.6.0-lager-*.json, von LabelKit 5.6.0 mit dem LagerKit-0.3.0-Kern geschrieben),
// die Dateien in „Laboraufträge“ mit genau den Namen, die LabelKit dort gespeichert hat (Inhalt hier nur ein Platzhalter).
//  1  Z1 (anderes Projekt, Termin 25.11., nur P1 aus dem Lager): Satz in Vorschau und in der gespeicherten Word-Datei, Tag aus „…_PAK_29.11.2026_…“
//  2  A1 (2. Mitteilung ohne Termin, nur P14 aus dem Lager): 3. nur der Satz – in Vorschau und Word
//  3  Projekte ohne Probe aus dem Lager (Brand ein Termin, Asbest, Brand mit Mitteilungs-Ebene): „Laboraufträge“ nicht gelesen; Word-Datei
//     (ohne Zeitstempel) und _BerichtKit.json (ohne am/geaendert/geaendertMit) byte-gleich mit BerichtKit 1.28.0 aus der Git-Historie
// node tests/lagerprobe-browser.cjs   (lokal LANG=C.UTF-8; braucht die Git-Historie bis 790bc2c – in CI fetch-depth 0)
'use strict';
process.env.TZ = process.env.TZ || 'Europe/Berlin';
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), ALT_COMMIT = '790bc2c';
const ALT = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-1.28.0-'));
execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${ALT_COMMIT} | tar -x -C "${ALT}"`]);
assert.match(fs.readFileSync(path.join(ALT, 'app.js'), 'utf8'), /APP_VERSION = '1\.28\.0'/, 'BerichtKit 1.28.0 aus der Git-Historie');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let u = decodeURIComponent(new URL(q.url, 'http://x').pathname), basis = ROOT;
  if (u.startsWith('/alt/')) { basis = ALT; u = u.slice(4); }
  const p = path.join(basis, u);
  if (!p.startsWith(basis) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
function zipDateien(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), out = {}; let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0, n = buf.readUInt16LE(eocd + 10); i < n; i++) {
    const methode = buf.readUInt16LE(p + 10), groesse = buf.readUInt32LE(p + 20), lName = buf.readUInt16LE(p + 28), ofs = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + lName), start = ofs + 30 + buf.readUInt16LE(ofs + 26) + buf.readUInt16LE(ofs + 28), daten = buf.subarray(start, start + groesse);
    out[name] = (methode === 8 ? zlib.inflateRawSync(daten) : daten).toString('utf8');
    p += 46 + lName + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
const ohneZeit = t => t.replace(/<dcterms:(created|modified)[^>]*>[^<]*<\/dcterms:\1>/g, '').replace(/w:date="[^"]*"/g, 'w:date=""');
/* ab 1.31.0 (DIN 5008, tests/din5008.cjs): Sprache, Silbentrennung, geschützte Leerzeichen, Striche, Anführungszeichen, Zwischentitel
   ohne Gliederungsebene und Telefon im Deckblatt-Kopf – für den Vergleich mit 1.28.0 auf beiden Seiten gleich gemacht; alles andere bleibt byte-gleich */
const ohneDin = t => t.replace('Tel: 02405 41848-0', 'Tel: 02405-418 480').replace(/<w:lang w:val="de-DE"\/>|<w:autoHyphenation\/>|<w:consecutiveHyphenLimit w:val="2"\/>/g, '')
  .replace(/<w:outlineLvl w:val="2"\/>/g, '').replace(/\u00A0/g, ' ').replace(/ ?[–-] ?/g, '-').replace(/[„“”]|&quot;/g, '"');
/* ab 1.31.0: Anlagen-Verzeichnis ohne Nummern (hinter der Unterschrift bis zum Seitenende) und Verweise „(Anlage n)“ im Text –
   für den Vergleich mit 1.28.0 auf beiden Seiten weggelassen; das neue Verzeichnis prüfen tests/browser.cjs, tests/din5008.cjs und die Golden-Dateien */
const ohneAnlagen = (k, t) => {
  // ab 1.38.1: im Kopf der Folgeseiten eine statt zwei Leerzeilen zwischen Logo und Text (tests/uebung.cjs) – die zweite hier weggelassen
  if (/^word\/header\d+\.xml$/.test(k) && t.includes('PAGE')) return t.replace(/(<w:p>(?:(?!<\/w:p>).)*<w:t[^>]*(?:\/>|><\/w:t>)(?:(?!<\/w:p>).)*<\/w:p>)\1/s, '$1');
  if (k !== 'word/document.xml') return t;
  const a = t.lastIndexOf('</w:tbl>') + 8, e = t.lastIndexOf('<w:sectPr');
  return (e > a ? t.slice(0, a) + t.slice(e) : t).replace(/ ?\(Anlage \d+\)/g, '');
};
/** Absätze der Word-Datei als Text (Läufe zusammengefügt) */
const wordAbsaetze = xml => xml.split('</w:p>').map(p => (p.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join('')).filter(Boolean)
  .map(t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'));
let n = 0; const ok = name => { n++; console.log('ok –', name); };
const vorlage = k => { const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'daten', `labelkit-5.6.0-lager-${k}.json`), 'utf8')), m = d._erzeugt; delete d._erzeugt; return { lk: d, namen: m.laborauftraege, ordner: m.ordner, nr: m.ordner.slice(0, 7) }; };
const ohneLager = lk => { for (const k of ['proben', 'chloridProben', 'asbestProben', 'sonstigeProben']) for (const p of lk[k] || []) delete p.ausLager; return lk; };
const pjBasis = (nr, o) => ({ format: 'mosaik-projekt', version: 1, projektnummer: nr, schadenort: 'Teststadt', objekt: 'Musterweg 9, 52000 Teststadt', nutzung: 'Wohnen',
  auftraggeber: 'Beispiel Versicherung AG, Versicherungsallee 1, 54321 Beispielstadt', versicherungsnehmer: 'Erika Muster, Musterweg 9, 52000 Teststadt',
  schadennummer: 'BV-2026-0815', schadendatum: '2026-08-08', schadenereignis: 'Küchenbrand', auftragsdatum: '2026-08-10', zustaendig: { kuerzel: 'Ka' }, ...o });
const T2 = { weitereOrtstermine: [{ id: 't2', datum: '2026-08-20', bezeichnung: 'Nachbeprobung', wer: 'Ka' }], ortsterminZaehler: 2 };
const MT = { weitereMitteilungen: [{ id: 'm1', nr: 1, termine: ['t1'], auftraege: ['a1'], angelegt: '2026-08-20T09:00:00.000Z', von: 'Ka' },
  { id: 'm2', nr: 2, termine: [], auftraege: ['a2'], angelegt: '2026-11-29T09:00:00.000Z', von: 'Ka' }], mitteilungZaehler: 2 };
const SATZ = (nr, d = '12.08.2026', l = '29.11.2026') => `Probe ${nr} wurde am ${d} entnommen und als Rückstellprobe aufbewahrt und am ${l} zur Untersuchung an das Labor gegeben.`;

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const context = await browser.newContext({ timezoneId: 'Europe/Berlin' });
  await context.addInitScript(() => {
    const orig = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (k) {
      if (k !== 'archiv' || this.name !== 'kv') return orig.call(this, k);
      const req = { result: undefined, error: null, onsuccess: null, onerror: null };
      navigator.storage.getDirectory().then(r => r.getDirectoryHandle('Archiv')).then(h => { req.result = h; if (req.onsuccess) req.onsuccess({ target: req }); }, () => { if (req.onsuccess) req.onsuccess({ target: req }); });
      return req;
    };
    try { localStorage.setItem('spektron-ich', 'Ka'); } catch (e) { /* leer */ }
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
  const page = await context.newPage(); page.setDefaultTimeout(20000);
  const fehler = []; page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept());
  const schreib = (pfad, inhalt) => page.evaluate(async ([pfad, inhalt]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true });
    const tt = pfad.split('/'); for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true });
    const w = await (await d.getFileHandle(tt.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close();
  }, [pfad, inhalt]);
  const lies = (pfad, bin) => page.evaluate(async ([pfad, bin]) => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); const tt = pfad.split('/');
    try { for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x); const f = await (await d.getFileHandle(tt.at(-1))).getFile();
      if (!bin) return await f.text(); const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); } catch (e) { return null; } }, [pfad, bin]);
  const loesche = pfad => page.evaluate(async pfad => { try { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); const tt = pfad.split('/');
    for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x); await d.removeEntry(tt.at(-1)); } catch (e) { /* gibt es (noch) nicht */ } }, pfad);
  /** Ein Entwurf (mit Lücken, ab 1.38.0) wird fertig wie mit „Entwurf ist fertig“ in der Projektzentrale: Datei und Vermerk unter dem fertigen Namen */
  const fertigMachen = async (bk, w) => { const j = JSON.parse(await lies(bk)), name = w.split('/').pop(), e = (j.entwuerfe || []).find(x => x.datei === name); if (!e) return;
    const { entwurf, ...b } = e, pfad = w.replace(name, entwurf), b64 = await lies(pfad, true); assert.ok(b64, 'Entwurf liegt in „Mitteilungen“'); assert.equal(await lies(w, true), null, 'noch kein fertiger Name');
    await page.evaluate(async ([pfad, b64]) => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); const tt = pfad.split('/'); for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x);
      const f = await (await d.getFileHandle(tt.at(-1), { create: true })).createWritable(); await f.write(Uint8Array.from(atob(b64), c => c.charCodeAt(0))); await f.close(); }, [w, b64]);
    await loesche(pfad); j.berichte.push(b); j.entwuerfe = j.entwuerfe.filter(x => x !== e); if (!j.entwuerfe.length) delete j.entwuerfe; await schreib(bk, JSON.stringify(j, null, 1)); };
  const oeffne = async (hash, basis = '') => {
    await page.goto('about:blank');
    await page.goto(url + basis + 'index.html#' + hash);
    const name = decodeURIComponent(/projekt=([^&]*)/.exec(hash)[1]);
    await page.waitForFunction(n => S.dir && S.dir.name === n && !document.getElementById('app').hidden && !S.laedt && document.getElementById('vorschau').textContent.length > 200, name);
    await page.evaluate(() => render());
  };
  /** Abschnitt (Brand 3., Asbest 2.) aus dem Modell, Absätze der Vorschau, gelbe Zeilen */
  const stand = nr => page.evaluate(nr => { const m = modell(), tx = x => (Array.isArray(x) ? x : [x]).map(r => r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b || '') : String(r)).join('');
    const a = m.abschnitte.find(x => x.titel.startsWith(nr));
    return { absatz: a.inhalt.filter(x => x.runs).map(x => tx(x.runs)), vorschau: [...document.querySelectorAll('#vorschau p')].map(p => p.textContent.replace(/\s+/g, ' ').trim()),
      hinweise: m.hinweise, sperren: m.sperren, laboruebergaben: S.laboruebergaben, version: APP_VERSION }; }, nr);
  const wordAusModell = () => page.evaluate(async () => { const { blob } = await wordBlob(T.alsEntwurf(modell())); const b = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); });
  /** Projekt aus einer Vorlage anlegen: _Projekt.json, LabelKit-Datei, „Laboraufträge“ mit LabelKits Dateinamen */
  const anlegen = async (k, pj, o = {}) => {
    const v = vorlage(k), O = o.ordner || v.ordner;
    await schreib(`${O}/_Spektron/_Projekt.json`, JSON.stringify(pj, null, 1));
    await schreib(`${O}/_Spektron/LabelKit/${v.nr}_Daten.json`, JSON.stringify(o.lk ? o.lk(v.lk) : v.lk, null, 1));
    for (const name of v.namen) await schreib(`${O}/Laboraufträge/${name}`, 'xls');
    if (o.erg) { await schreib(`${O}/_Spektron/ResultKit/_Ergebnisse.json`, JSON.stringify(o.erg, null, 1)); await schreib(`${O}/Laborergebnisse/AR-26-0101-01.pdf`, '%PDF-1.4\n% erfunden\n'); }
    return O;
  };
  try {
    await page.goto(url + 'index.html');
    await schreib('_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Ka', appKuerzel: 'KA', name: 'Dr. Kai Test', aktiv: true }] }));
    await schreib('_Spektron-BerichtKit.json', JSON.stringify({ format: 'spektron-berichtkit', version: 1, labor: 'Eurofins Umwelt West GmbH', personen: { Ka: { rolle: 'sv', geschlecht: 'm' } } }));
    const ANW = 'Bei dem Ortstermin waren [Anwesende eintragen] sowie Herr Dr. Test (Sachverständigenbüro Dr. Heinz Schiffers & Partner) anwesend.';

    // ---------- 1: Z1 – Satz in Vorschau und gespeicherter Word-Datei ----------
    const OZ = await anlegen('Z1', pjBasis('26.1001', { ortstermin: '2026-11-25' }));
    await oeffne(`projekt=${encodeURIComponent(OZ)}&art=brand`);
    let s = await stand('3.');
    assert.notEqual(s.version, '1.28.0');
    assert.deepEqual(s.laboruebergaben, ['26.1001_PAK_29.11.2026_Laboruebergabe.xls'], 'nur die Namen in „Laboraufträge“');
    assert.deepEqual(s.absatz, ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle statt.', SATZ(1), ANW]);
    assert.ok(s.vorschau.includes(SATZ(1)), 'Satz in der Vorschau');
    assert.ok(!s.hinweise.some(h => /weicht vom Ortstermin|aus dem Lager/.test(h)), 'keine gelbe Datumszeile');
    await page.evaluate(() => { S.form.brand = { ...S.form.brand, schadenbild: 'Der Brand ereignete sich in der Halle.', gb: '1', anwesende: 'Herr Muster (VN)' }; formMerken(['brand', 'schadenbild'], ['brand', 'gb'], ['brand', 'anwesende']); render(); });
    await page.click('#btnErstellen');
    await page.waitForFunction(() => /Als Entwurf gespeichert/.test(document.getElementById('status').textContent));
    const wz = wordAbsaetze(zipDateien(Buffer.from(await lies(`${OZ}/Mitteilungen/1._Mitteilung_26.1001_ENTWURF.docx`, true), 'base64'))['word/document.xml']);
    const i3 = wz.indexOf('3. Ortsbesichtigung');
    assert.ok(i3 >= 0, '3. in der Word-Datei');
    // ab 1.31.0 geschützte Leerzeichen in der Word-Datei („Probe 1“, DIN 5008) – hier als Leerzeichen verglichen
    assert.deepEqual(wz.slice(i3 + 1, i3 + 4).map(x => x.replace(/\u00A0/g, ' ')), ['Am 25.11.2026 fand eine Besichtigung der Schadenstelle statt.', SATZ(1),
      'Bei dem Ortstermin waren Herr Muster (VN) sowie Herr Dr. Test (Sachverständigenbüro Dr. Heinz Schiffers & Partner) anwesend.'], 'eigener Absatz in der Word-Datei');
    const bkZ = JSON.parse(await lies(`${OZ}/_Spektron/BerichtKit/_BerichtKit.json`));
    assert.equal(bkZ.version, 1); assert.ok(!/ausLager|Rückstell|laboruebergaben/i.test(JSON.stringify(bkZ)), '_BerichtKit.json ohne neues Feld');
    assert.deepEqual(await page.evaluate(async n => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(n);
      const l = await d.getDirectoryHandle('Laboraufträge'); const out = []; for await (const h of l.values()) out.push(h.name); return out; }, OZ), ['26.1001_PAK_29.11.2026_Laboruebergabe.xls'], '„Laboraufträge“ unverändert');
    // eine zweite Laborübergabe PAK kommt dazu (nur „Laboraufträge“ geändert): beim Zurückkommen ins Fenster neu gelesen → Lücke; weg → wieder der Tag (Codex #42)
    const X2 = `${OZ}/Laboraufträge/26.1001_PAK_1.12.2026_Laboruebergabe.xls`;
    await schreib(X2, 'xls');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => (S.laboruebergaben || []).length === 2 && modell().abschnitte.find(a => a.titel.startsWith('3.')).inhalt.some(x => x.runs && x.runs.some(r => r && r.gap === '[Datum Laborauftrag]')));
    assert.ok((await stand('3.')).hinweise.some(h => /mehrere Laborübergaben PAK in „Laboraufträge“ \(29\.11\.2026 und 01\.12\.2026\)/.test(h)));
    assert.ok(await page.evaluate(() => S.meldungen.some(t => /Laborübergaben in „Laboraufträge“/.test(t))), 'bleibend gemeldet');
    await loesche(X2);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => (S.laboruebergaben || []).length === 1);
    assert.deepEqual((await stand('3.')).absatz[1], SATZ(1));
    ok('Z1: „Am 25.11.2026 fand eine Besichtigung … statt.“, Satz zu Probe 1 (Tag aus der Laborübergabe-Datei) in Vorschau und gespeicherter Word-Datei; keine Datumszeile');

    // ---------- 2: A1 – 2. Mitteilung ohne Termin, nur P14 aus dem Lager ----------
    const OA = await anlegen('A', pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT }));
    await oeffne(`projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=m2`);
    s = await stand('3.');
    assert.deepEqual(s.absatz, [SATZ(14)], 'S6: nur der Satz');
    assert.ok(s.vorschau.includes(SATZ(14)));
    assert.ok(!s.hinweise.some(h => /keinen Ortstermin mit Datum/.test(h)));
    const wa = wordAbsaetze(zipDateien(Buffer.from(await wordAusModell(), 'base64'))['word/document.xml']), j3 = wa.indexOf('3. Ortsbesichtigung');
    assert.deepEqual(wa.slice(j3 + 1, j3 + 3).map(x => x.replace(/\u00A0/g, ' ')), [SATZ(14), '4. Probenahme'], 'Word: 3. nur der Satz');   // ab 1.31.0 geschützte Leerzeichen
    ok('A1: 2. Mitteilung ohne Termin, nur P14 aus dem Lager – 3. nur der Satz (Nachauftrag 29.11.) in Vorschau und Word, keine Zeile „keinen Ortstermin“');

    // ---------- 3: ohne Probe aus dem Lager wie 1.28.0 ----------
    const erg = (nr, labels) => ({ format: 'spektron-ergebnisse', version: 1, projekt: nr, uebernommen: '2026-12-03T10:00:00.000Z', app: { name: 'ResultKit', version: '2.7.0' }, vollstaendig: true,
      auftrag: { quelle: nr + '_Daten.json', proben: labels.map(([l, desc]) => ({ label: l, typ: 'Asbest', ref: 'Probe ' + l.slice(1), desc })) },
      berichte: [{ bericht: 'AR-26-0101-01', datum: '2026-12-02', sources: { pdf: 'AR-26-0101-01.pdf' }, proben: labels.map(([l, desc], i) => ({ label: l, ref: 'Probe ' + l.slice(1), labNr: '999-26-' + (2001 + i), desc, art: 'Material', typ: 'Asbest',
        werte: [{ p: 'Asbestart', r: 'Kein Asbest nachgewiesen', u: '' }] })) }] });
    /* ab 1.32.0: Chlorid-/PAK-Proben ohne Ergebnis bekommen 5.2/5.3 mit Platzhaltern (1.28.0: Abschnitt fehlt). Damit der Vergleich byte-gleich
       bleibt, hat Z2 hier Ergebnisse zu seinen PAK-Proben – dann rechnen beide Versionen 5.2 aus den Werten (die 2. Mitteilung von A hat
       keine Chlorid-/PAK-Proben). Die Platzhalter selbst prüfen tests/brand.cjs und tests/lagerprobe.cjs. */
    const PAK = r => [{ p: 'Naphthalin', r: '< 0,5', u: 'µg/m²' }, { p: 'Summe 16 EPA-PAK exkl. BG', r, u: 'µg/m²' }];
    const ergWerte = (nr, proben) => ({ format: 'spektron-ergebnisse', version: 1, projekt: nr, uebernommen: '2026-12-03T10:00:00.000Z', app: { name: 'ResultKit', version: '2.7.0' }, vollstaendig: true,
      auftrag: { quelle: nr + '_Daten.json', proben: proben.map(([l, typ]) => ({ label: l, typ, ref: 'Probe ' + l.slice(1) })) },
      berichte: [{ bericht: 'AR-26-0101-01', datum: '2026-12-02', sources: { pdf: 'AR-26-0101-01.pdf' }, proben: proben.map(([l, typ, werte, art], i) => ({ label: l, ref: 'Probe ' + l.slice(1), labNr: '999-26-' + (3001 + i), art, typ, werte })) }] });
    const FAELLE = [
      { name: 'Brand, ein Termin (Z2 ohne ausLager)', k: 'Z2', art: 'brand', ordner: '26.1002 Teststadt Ka Vergleich', pj: pjBasis('26.1002', { ortstermin: '2026-11-25' }), datei: '1._Mitteilung_26.1002.docx',
        erg: ergWerte('26.1002', [['P1', 'PAK', [{ p: 'Summe 16 EPA-PAK exkl. BG', r: '3,4', u: 'mg/kg' }], 'Material'], ['P2', 'PAK', PAK('16'), 'Wischprobe']]) },
      { name: 'Asbest (S2 ohne ausLager)', k: 'S2', art: 'asbest', ordner: '26.1004 Teststadt Ka Vergleich', pj: pjBasis('26.1004', { ortstermin: '2026-11-25' }), datei: '1._Mitteilung_26.1004.docx',
        erg: erg('26.1004', [['P1', 'KG Flur, Putz, Wand'], ['P2', 'KG Heizraum, Fliesenkleber']]) },
      { name: 'Brand mit Mitteilungs-Ebene, 2. Mitteilung (A ohne ausLager)', k: 'A', art: 'brand', mt: 'm2', ordner: '26.0999 Teststadt Ka Vergleich', pj: pjBasis('26.0999', { ortstermin: '2026-08-12', ...T2, ...MT }), datei: '2._Mitteilung_26.0999.docx', aus: 'P14' },   // P14 ohne Ergebnis: abgewählt
    ];
    for (const F of FAELLE) {
      const O = await anlegen(F.k, F.pj, { ordner: F.ordner, lk: ohneLager, erg: F.erg }), BK = `${O}/_Spektron/BerichtKit/_BerichtKit.json`, W = `${O}/Mitteilungen/${F.datei}`;
      // Ergebnistabellen abgewählt: ab 1.37.0 vorbelegt an, 1.28.0 kannte sie nur auf Wunsch und mit „Einordnung“
      const lauf = async basis => {
        await page.evaluate(() => localStorage.clear()); await loesche(BK); await loesche(W);
        await oeffne(`projekt=${encodeURIComponent(O)}&art=${F.art}${F.mt ? '&mitteilung=' + F.mt : ''}`, basis);
        const gelesen = await page.evaluate(() => S.laboruebergaben === undefined ? 'fehlt' : S.laboruebergaben);
        await page.evaluate(([art, aus]) => { if (art === 'brand') { S.form.brand = { ...S.form.brand, schadenbild: 'Der Brand ereignete sich im Keller.', gb: '1', tabellen: false }; formMerken(['brand', 'schadenbild'], ['brand', 'gb'], ['brand', 'tabellen']); }
          if (aus) { S.form.aus = { ...(S.form.aus || {}), [aus]: false }; formMerken('aus'); } render(); }, [F.art, F.aus || '']);
        await page.click('#btnErstellen');
        await page.waitForFunction(() => /[Gg]espeichert: Mitteilungen/.test(document.getElementById('status').textContent));
        await page.waitForTimeout(3000); await fertigMachen(BK, W);
        const j = JSON.parse(await lies(BK)); delete j.geaendert; delete j.geaendertMit; for (const b of j.berichte) delete b.am;
        const roh = await lies(W, true); assert.ok(roh, `${F.name}: Word-Datei gespeichert (${basis || 'neu'})`);
        const z = zipDateien(Buffer.from(roh, 'base64'));
        return { json: JSON.stringify(j, null, 1), word: Object.keys(z).sort().map(k => k + '\n' + ohneAnlagen(k, ohneDin(ohneZeit(z[k])))).join('\n'), version: await page.evaluate(() => APP_VERSION), gelesen };
      };
      const alt = await lauf('alt/'), neu = await lauf('');
      assert.equal(alt.version, '1.28.0'); assert.notEqual(neu.version, '1.28.0');
      assert.equal(neu.gelesen, null, `${F.name}: ohne Probe aus dem Lager wird „Laboraufträge“ nicht gelesen`);
      assert.equal(neu.json, alt.json, `${F.name}: _BerichtKit.json (ohne am/geaendert/geaendertMit) byte-gleich mit 1.28.0`);
      assert.equal(neu.word, alt.word, `${F.name}: Word-Datei (ohne Zeitstempel) byte-gleich mit 1.28.0`);
    }
    ok('Ohne Probe aus dem Lager (Brand ein Termin, Asbest, Brand 2. Mitteilung): „Laboraufträge“ nicht gelesen; Word-Datei und _BerichtKit.json byte-gleich mit BerichtKit 1.28.0');

    assert.deepEqual(fehler, [], 'keine Seitenfehler');
    console.log(`${n} Teile bestanden.`);
  } finally { await browser.close(); server.close(); fs.rmSync(ALT, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
