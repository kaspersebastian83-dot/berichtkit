// Bericht mit Lücken heißt „…_ENTWURF.docx“ (ab 1.38.0; Chromium, OPFS, nur erfundene Daten) – node tests/entwurf-browser.cjs
// 1  Mit Lücken: Statuszeile und Rückfrage nennen den Entwurf; in „Mitteilungen“ liegt nur „…_ENTWURF.docx“, ohne rote Kopfzeile;
//    vermerkt unter „entwuerfe“, nicht unter „berichte“ (die Spektron-Leiste hakt ihn nicht ab und meldet ihn nicht als fehlend);
//    kein „Ans Büro übergeben“. Danach neu geöffnet: weiter die 1. Mitteilung.
// 2  Noch einmal mit Lücken: „gibt es schon“ zum Entwurf; Abbrechen, Daneben („_ENTWURF (2)“) und Ersetzen.
// 3  Die fertige Datei liegt schon da (in Word fertig gemacht): Speichern mit Lücken fasst sie nicht an und fragt nicht nach ihr.
// 4  „Word nur herunterladen“ mit Lücken: derselbe Entwurfsname.
// 5  Ohne Lücken: fertiger Name wie immer, unter „berichte“ vermerkt, „Ans Büro übergeben“ da.
// 6  Fertige Datei beim Büro: wie bisher nur „Als 2. Mitteilung speichern“ – mit Lücken als Entwurf der 2.
// 7  Ein Kollege speichert die Angaben gleichzeitig aus einem älteren Stand (ohne den Entwurf): der Vermerk kommt zurück, auch ohne weitere Eingabe.
//    „Entwurf ist fertig“ in der Projektzentrale (Vermerk steht unter „berichte“) macht das nicht rückgängig.
// 8  Anderes Projekt geöffnet, während das erste noch gelesen wird: nichts vom ersten im zweiten.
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
function zipTeile(buf) {
  const out = {}, eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0, n = buf.readUInt16LE(eocd + 10); i < n; i++) {
    const methode = buf.readUInt16LE(p + 10), groesse = buf.readUInt32LE(p + 20), lName = buf.readUInt16LE(p + 28), ofs = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + lName);
    const start = ofs + 30 + buf.readUInt16LE(ofs + 26) + buf.readUInt16LE(ofs + 28), daten = buf.subarray(start, start + groesse);
    out[name] = (methode === 8 ? zlib.inflateRawSync(daten) : daten).toString('utf8');
    p += 46 + lName + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
const LK = '_Spektron/LabelKit/99.9001_16.10.2026_Daten.json', PJ = '_Spektron/_Projekt.json', BK = '_Spektron/BerichtKit/_BerichtKit.json';
// Lücke „[Auftragsdatum]“: ohne Auftragsdatum in den Projektdaten
const mitLuecke = B.pj({ auftragsdatum: '' }), ohneLuecke = B.pj();
let n = 0; const ok = name => { n++; console.log('ok –', name); };

(async () => {
  await new Promise(r => server.listen(0, r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const context = await browser.newContext();
  // Archiv-Handle wie aus „mosaik-suite“/„archiv“ direkt aus dem OPFS (wie tests/browser.cjs)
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
  const page = await context.newPage();
  const fehler = []; page.on('pageerror', e => fehler.push(e.message)); page.on('console', m => { if (m.type() === 'error') fehler.push(m.text()); });
  const dialoge = []; page.on('dialog', d => { dialoge.push(d.message()); d.accept(); });
  const datei = (pfad, inhalt) => page.evaluate(async ({ P, pfad, inhalt }) => {
    let d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true })).getDirectoryHandle(P, { create: true });
    const teile = pfad.split('/'); for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t, { create: inhalt != null });
    if (inhalt == null) { const b = new Uint8Array(await (await (await d.getFileHandle(teile.at(-1))).getFile()).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); }
    const w = await (await d.getFileHandle(teile.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close(); return null;
  }, { P: PROJEKT, pfad, inhalt });
  const liste = () => page.evaluate(async P => { const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P)).getDirectoryHandle('Mitteilungen');
    const l = []; for await (const h of d.values()) if (/\.docx$/i.test(h.name)) l.push(h.name); return l.sort(); }, PROJEKT);
  const text = async pfad => Buffer.from(await datei(pfad), 'base64').toString('utf8'), json = async pfad => JSON.parse(await text(pfad));
  const oeffnen = async () => { await page.goto('about:blank'); await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=asbest'); await page.waitForSelector('#app:not([hidden]) .blatt'); };
  const status = re => page.waitForFunction(q => new RegExp(q).test(document.getElementById('status').textContent), re.source, { timeout: 20000 });
  const luecken = async wert => { await page.waitForSelector('#dlgFrage[open]'); const d = { titel: await page.textContent('#frTitel'), text: await page.textContent('#frText'), knoepfe: await page.$$eval('#frKnoepfe button', b => b.map(x => x.textContent)) };
    await page.click(`#frKnoepfe button[value="${wert}"]`); return d; };
  try {
    await page.goto(url + 'index.html');
    await page.waitForSelector('#start:not([hidden])');
    await page.evaluate(async dateien => { const a = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true });
      for (const [n, t] of dateien) { const w = await (await a.getFileHandle(n, { create: true })).createWritable(); await w.write(t); await w.close(); } },
    [['_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: B.mitarbeiter })], ['_Spektron-BerichtKit.json', JSON.stringify(B.cfg)]]);
    await datei(PJ, JSON.stringify(mitLuecke));
    await datei(LK, JSON.stringify(B.lk([[1, '2026-10-16', 'EG Küche Brandraum Wand A', 'Fliesenkleber', 'Putze / Spachtelmassen']])));
    await datei('_Spektron/ResultKit/_Ergebnisse.json', JSON.stringify(B.erg([[1, 'kein']])));
    await datei('Mitteilungen/.leer', '');
    const EW = '1._Mitteilung_99.9001_ENTWURF.docx', FERTIG = '1._Mitteilung_99.9001.docx';

    // ---------- 1: mit Lücken ----------
    await oeffnen();
    await status(/^Speichert als Entwurf: Mitteilungen\/1\._Mitteilung_99\.9001_ENTWURF\.docx · \d+ Lücken? gelb markiert$/);
    await page.click('#btnErstellen');
    const d1 = await luecken('ja');
    assert.match(d1.titel, /^Noch (1 Lücke|\d+ Lücken) im Bericht$/); assert.deepEqual(d1.knoepfe, ['Als Entwurf speichern', 'Abbrechen']);
    assert.match(d1.text, /^Gelb markiert:\n[\s\S]*\[Auftragsdatum\][\s\S]*\n\nAls Entwurf speichern\? Die (Lücke steht|Lücken stehen) dann gelb in „1\._Mitteilung_99\.9001_ENTWURF\.docx“\. In Word fertig schreiben, danach in der Projektzentrale „Entwurf ist fertig“ klicken\.$/);
    await status(/✓ Als Entwurf gespeichert: Mitteilungen\/1\._Mitteilung_99\.9001_ENTWURF\.docx/);
    assert.deepEqual(await liste(), [EW], 'nur der Entwurf, kein fertiger Name');
    const teile = zipTeile(Buffer.from(await datei('Mitteilungen/' + EW), 'base64'));
    assert.ok(teile['word/document.xml'].includes('[Auftragsdatum]'));
    assert.ok(!Object.values(teile).some(x => x.includes('ENTWURF – nicht versenden')), 'keine rote Kopfzeile');
    let z = await json(BK);
    assert.deepEqual(z.berichte, [], 'nicht als gespeicherter Bericht vermerkt'); assert.equal(z.art, 'asbest');
    assert.equal(z.entwuerfe.length, 1); assert.equal(z.entwuerfe[0].datei, FERTIG); assert.equal(z.entwuerfe[0].entwurf, EW);
    assert.deepEqual(z.entwuerfe[0].anlagen, ['Laborergebnisse/AR-999-2026-000001-01.pdf']); assert.equal(z.entwuerfe[0].mitteilung, 1); assert.ok(z.entwuerfe[0].luecken >= 1);
    assert.ok(await page.isHidden('#btnUebergabe'), 'Entwurf: kein „Ans Büro übergeben“'); assert.ok(await page.isHidden('#btnLektor'));
    await oeffnen();
    assert.equal(await page.inputValue('#fMitteilung'), '1', 'weiter die 1. Mitteilung');
    ok('Mit Lücken: nur „…_ENTWURF.docx“, keine rote Kopfzeile, unter „entwuerfe“ vermerkt, nächstes Öffnen weiter die 1. Mitteilung');

    // ---------- 2: Entwurf gibt es schon ----------
    const inWord = 'in Word ergänzt'; await datei('Mitteilungen/' + EW, inWord);
    const ersetzen = async wahl => { await page.click('#btnErstellen'); await page.waitForSelector('#dlgErsetzen[open]'); const t = await page.textContent('#dlgErsetzen'); await page.click(wahl); return t; };
    const t2 = await ersetzen('#ersAbbrechen');
    assert.match(t2, /„1\._Mitteilung_99\.9001_ENTWURF\.docx“ gibt es schon/); assert.match(t2, /auch was dort schon in Word ergänzt wurde/);
    await status(/Nicht gespeichert – „1\._Mitteilung_99\.9001_ENTWURF\.docx“ ist unverändert\./);
    assert.equal(await text('Mitteilungen/' + EW), inWord);
    await ersetzen('#ersDaneben'); await luecken('ja');
    await status(/Als Entwurf gespeichert: Mitteilungen\/1\._Mitteilung_99\.9001_ENTWURF \(2\)\.docx/);
    assert.equal(await text('Mitteilungen/' + EW), inWord, 'Daneben lässt den ersten Entwurf stehen');
    assert.deepEqual((await json(BK)).entwuerfe.map(e => [e.datei, e.entwurf]), [[FERTIG, EW], [FERTIG, '1._Mitteilung_99.9001_ENTWURF (2).docx']]);
    await ersetzen('#ersErsetzen'); await luecken('ja'); await status(/Als Entwurf gespeichert: Mitteilungen\/1\._Mitteilung_99\.9001_ENTWURF\.docx/);
    assert.notEqual(await text('Mitteilungen/' + EW), inWord);
    assert.equal((await json(BK)).entwuerfe.length, 2, 'je Datei ein Vermerk (der neueste)');
    ok('Entwurf gibt es schon: Abbrechen, Daneben als „_ENTWURF (2)“, Ersetzen');

    // ---------- 3: fertige Datei daneben ----------
    await page.evaluate(async P => { const d = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P)).getDirectoryHandle('Mitteilungen');
      for (const n of ['1._Mitteilung_99.9001_ENTWURF.docx', '1._Mitteilung_99.9001_ENTWURF (2).docx']) await d.removeEntry(n); }, PROJEKT);
    await datei('Mitteilungen/' + FERTIG, 'fertig aus Word');
    await page.fill('#fMitteilung', '1'); await page.dispatchEvent('#fMitteilung', 'change');
    await page.click('#btnErstellen'); await luecken('ja');
    await status(/Als Entwurf gespeichert: Mitteilungen\/1\._Mitteilung_99\.9001_ENTWURF\.docx/);
    assert.equal(await text('Mitteilungen/' + FERTIG), 'fertig aus Word', 'die fertige Datei bleibt, wie sie ist');
    ok('Fertige Datei schon da: Speichern mit Lücken legt nur den Entwurf daneben');

    // ---------- 4: herunterladen ----------
    await page.click('#btnMehr');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#mehrLaden')]);
    assert.equal(dl.suggestedFilename(), EW);
    ok('Herunterladen mit Lücken: derselbe Entwurfsname');

    // ---------- 6: fertige Datei beim Büro ----------
    await datei('_Spektron/Buero/aufgaben/aufgabe-entwurf-test.json', JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'aufgabe', id: 'aufgabe-entwurf-test', art: 'gutachten',
      erstellt: '2026-10-30T15:00:00.000Z', projekt: { name: PROJEKT, nr: '99.9001' }, word: 'Mitteilungen/' + FERTIG, empfaenger: [] }));
    await page.click('#btnErstellen'); await page.waitForSelector('#dlgErsetzen[open]');
    assert.equal(await page.textContent('#ersTitel'), 'Schon beim Büro'); assert.match(await page.textContent('#ersText'), /„1\._Mitteilung_99\.9001\.docx“ ist schon beim Büro/);
    await page.click('#ersNaechste'); await luecken('ja');
    await status(/Als Entwurf gespeichert: Mitteilungen\/2\._Mitteilung_99\.9001_ENTWURF\.docx/);
    ok('Schon beim Büro: „Als 2. Mitteilung speichern“, mit Lücken als Entwurf der 2.');

    // ---------- 5: ohne Lücken ----------
    await datei(PJ, JSON.stringify(ohneLuecke)); await oeffnen();
    await status(/^Speichert als Mitteilungen\/2\._Mitteilung_99\.9001\.docx$/);
    await page.click('#btnErstellen');
    await status(/✓ Gespeichert: Mitteilungen\/2\._Mitteilung_99\.9001\.docx/);
    assert.ok(await page.isHidden('#dlgFrage')); assert.ok(await page.isVisible('#btnUebergabe'));
    z = await json(BK); assert.deepEqual(z.berichte.map(b => b.datei), ['2._Mitteilung_99.9001.docx']); assert.equal(z.berichte[0].luecken, 0); assert.ok(!('entwurf' in z.berichte[0]));
    ok('Ohne Lücken: fertiger Name, Vermerk unter „berichte“ und „Ans Büro übergeben“ wie immer');

    // ---------- 7: Kollege schreibt gleichzeitig ----------
    const namen = d => (d.entwuerfe || []).map(e => e.entwurf).sort(), alleE = [EW, '1._Mitteilung_99.9001_ENTWURF (2).docx'].sort();   // den Entwurf der 2. hat in Teil 5 der fertige Bericht abgelöst
    assert.deepEqual(namen(await json(BK)), [...alleE, '2._Mitteilung_99.9001_ENTWURF.docx']);
    const bis = async (soll, was) => { let d; for (let i = 0; i < 60; i++) { d = await json(BK).catch(() => null); if (d && soll(d)) return d; await page.waitForTimeout(100); } assert.fail(was + ': ' + JSON.stringify(d && [namen(d), d.form, d.berichte.map(b => [b.datei, b.am])])); };
    const tippen = async t => { await page.fill('#fDatum', t); await page.dispatchEvent('#fDatum', 'change'); };
    await page.waitForTimeout(3000);   // Nachprüfung aus Teil 5 abwarten
    const ohneE = async o => { const { entwuerfe, ...rest } = await json(BK); await datei(BK, JSON.stringify({ ...rest, geaendertVon: 'Kol', ...(o ? o(entwuerfe) : {}) })); };
    await ohneE(); await tippen('2026-10-17');
    await bis(d => JSON.stringify(d.form).includes('2026-10-17') && String(namen(d)) === String(alleE), 'Vermerke nach eigener Eingabe zurück');
    await ohneE(); await bis(d => String(namen(d)) === String(alleE), 'Vermerke nach der Nachprüfung zurück, ohne weitere Eingabe');
    await page.waitForTimeout(3000);
    // fertig gemacht: Eintrag wandert nach „berichte“ (hier dazu aus einem später gespeicherten Entwurf eines anderen Fensters)
    await ohneE(e => { const { entwurf, ...b } = e.find(x => x.entwurf === EW); return { entwuerfe: e.filter(x => x.entwurf !== EW), berichte: [...z.berichte, { ...b, am: new Date().toISOString() }] }; });
    await tippen('2026-10-18');
    const d7 = await bis(d => JSON.stringify(d.form).includes('2026-10-18'), 'Eingabe gespeichert');
    assert.ok(!namen(d7).includes(EW), 'fertig gemachter Entwurf kommt nicht zurück'); assert.ok(d7.berichte.some(b => b.datei === FERTIG));
    ok('Kollege schreibt gleichzeitig: Vermerke zum Entwurf bleiben, fertig gemachte kommen nicht zurück');

    // ---------- 8: anderes Projekt, während das erste noch gelesen wird ----------
    const P2 = '99.9002 Nebenweg Musterstadt Tst', artVorher = (await json(BK)).art;
    await page.goto('about:blank'); await page.goto(url + 'index.html'); await page.waitForSelector('#start:not([hidden])');
    await page.evaluate(async ({ P, P2 }) => {
      await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(P2, { create: true });
      // Projekt 1 liest langsam (wie über das Netzlaufwerk)
      const D = FileSystemDirectoryHandle.prototype, F = FileSystemFileHandle.prototype, gd = D.getDirectoryHandle, gf = D.getFileHandle, lies = F.getFile;
      D.getDirectoryHandle = async function (n, o) { const h = await gd.call(this, n, o); if (this.__p1 || n === P) h.__p1 = true; return h; };
      D.getFileHandle = async function (n, o) { const h = await gf.call(this, n, o); if (this.__p1) h.__p1 = true; return h; };
      F.getFile = async function () { if (this.__p1) await new Promise(r => setTimeout(r, 300)); return lies.call(this); };
    }, { P: PROJEKT, P2 });
    for (const stufe of ['gerade begonnen', 'Ergebnisse gelesen']) {
      await page.evaluate(P => { location.hash = '#projekt=' + encodeURIComponent(P) + '&art=asbest'; }, PROJEKT);
      // im selben Schritt umschalten, sobald die Stufe erreicht ist – sonst wäre das Lesen womöglich schon fertig
      await page.waitForFunction(({ P, P2, ganz }) => {
        if (!S.dir || S.dir.name !== P || !S.laedt || (ganz && !S.erg)) return false;
        location.hash = '#projekt=' + encodeURIComponent(P2) + '&art=brand'; return true;
      }, { P: PROJEKT, P2, ganz: stufe !== 'gerade begonnen' }, { polling: 5 });
      await page.waitForFunction(P => S.dir && S.dir.name === P && !S.laedt, P2);
      await page.waitForTimeout(2500);   // früher kamen die Daten von Projekt 1 auch noch danach
      assert.deepEqual(await page.evaluate(() => ({ nr: S.ordner.nr, art: S.art, pj: S.pj, lk: S.lk, erg: S.erg })), { nr: '99.9002', art: 'brand', pj: null, lk: null, erg: null }, `Wechsel: ${stufe}`);
    }
    assert.equal((await json(BK)).art, artVorher, 'Berichtsart des ersten Projekts bleibt');
    ok('Anderes Projekt während des Lesens: keine Ergebnisse, Proben oder Projektdaten des vorigen im neuen');

    assert.deepEqual(dialoge, [], 'keine Browser-Dialoge'); assert.deepEqual(fehler, [], 'keine Skriptfehler');
    console.log(`Entwurf im Browser: ${n} Teile bestanden.`);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
