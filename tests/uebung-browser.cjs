// Kennzeile „ÜBUNG – kein echtes Gutachten“ im echten Browser (Chromium, OPFS, nur erfundene Daten) – node tests/uebung-browser.cjs
// 1  Projekt mit _Projekt.json uebung: true: Vorschau zeigt die Kennzeile zuerst, rot; Speichern legt wie immer
//    „Mitteilungen/1._Mitteilung_<Nr>_ENTWURF.docx“ ab (hier mit Lücken, ab 1.38.0), im Word steht sie auf dem Deckblatt und im Folgekopf.
// 2  Dasselbe Projekt ohne uebung: keine Kennzeile in der Vorschau.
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
const PROJEKT = '99.9001 Musterweg Musterstadt Tst', UEB = 'ÜBUNG – kein echtes Gutachten';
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
const pjUeb = { ...B.pj({ objekt: 'ÜBUNG – Einfamilienhaus, Musterstraße 12, 12345 Musterstadt' }), uebung: true };
const daten = {
  pj: pjUeb, lk: B.lk([[1, '2026-10-16', 'EG Küche Brandraum Wand A', 'Fliesenkleber', 'Putze / Spachtelmassen']]), erg: B.erg([[1, 'kein']]),
  ma: { format: 'spektron-mitarbeiter', version: 1, personen: B.mitarbeiter },
};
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
    // Rückfrage „Noch n Lücken im Bericht“ (eigener Dialog) bestätigen
    new MutationObserver(ms => { for (const m of ms) {
      const d = m.target; if (d.id === 'dlgFrage' && d.open && /Lücken? im Bericht$/.test(d.querySelector('#frTitel').textContent)) setTimeout(() => d.querySelector('#frKnoepfe button[value="ja"]').click());
    } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] });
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
  const kennzeilen = () => page.$$eval('#vorschau .kenn span', xs => xs.map(x => ({ art: x.className, text: x.textContent, farbe: getComputedStyle(x).color })));
  try {
    await page.goto(url + 'index.html');
    await page.waitForSelector('#start:not([hidden])');
    await page.evaluate(async ma => { const a = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true });
      const w = await (await a.getFileHandle('_Spektron-Mitarbeiter.json', { create: true })).createWritable(); await w.write(ma); await w.close(); }, JSON.stringify(daten.ma));
    await datei('_Spektron/_Projekt.json', JSON.stringify(daten.pj));
    await datei('_Spektron/LabelKit/99.9001_16.10.2026_Daten.json', JSON.stringify(daten.lk));
    await datei('_Spektron/ResultKit/_Ergebnisse.json', JSON.stringify(daten.erg));
    await datei('Mitteilungen/.leer', '');

    // ---------- 1: mit Übung ----------
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=asbest');
    await page.waitForSelector('#app:not([hidden]) .blatt');
    // Vorschau zeigt die Kennzeilen zweimal wie das Word: Deckblatt und Kopf der Folgeseite
    const k1 = await kennzeilen(), soll = { art: 'uebung', text: UEB, farbe: 'rgb(192, 0, 0)' };
    assert.deepEqual(k1, [soll, soll]);
    assert.equal(await page.$eval('#vorschau .blatt', b => b.firstElementChild.className), 'kenn', 'Deckblatt: Kennzeile über dem Titel');
    assert.ok(await page.isEnabled('#btnErstellen'), 'Speichern wie immer möglich');
    await page.click('#btnErstellen');
    await page.waitForFunction(() => /Als Entwurf gespeichert: Mitteilungen\/1\._Mitteilung_99\.9001_ENTWURF\.docx/.test(document.getElementById('status').textContent), null, { timeout: 20000 });
    const tt = zipTeile(Buffer.from(await datei('Mitteilungen/1._Mitteilung_99.9001_ENTWURF.docx'), 'base64'));
    assert.ok(tt['word/document.xml'].indexOf(UEB) > 0 && tt['word/document.xml'].indexOf(UEB) < tt['word/document.xml'].indexOf('Untersuchungsbericht vom'), 'Word: Deckblatt über dem Titel');
    assert.ok(Object.entries(tt).some(([k, x]) => /^word\/header\d+\.xml$/.test(k) && x.includes('PAGE') && x.includes(UEB)), 'Word: Folgekopf');
    ok('Übung: Vorschau „ÜBUNG – kein echtes Gutachten“ rot (Deckblatt über dem Titel und Folgekopf), gespeichert als 1._Mitteilung_99.9001_ENTWURF.docx (Name wie ohne Übung), Kennzeile im Word auf Deckblatt und Folgekopf');

    // ---------- 2: ohne Übung ----------
    const { uebung, ...ohne } = daten.pj; await datei('_Spektron/_Projekt.json', JSON.stringify(ohne));
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(PROJEKT) + '&art=asbest'); await page.reload();
    await page.waitForSelector('#app:not([hidden]) .blatt');
    assert.deepEqual(await kennzeilen(), []);
    assert.equal(await page.$('#vorschau .kenn'), null);
    ok('Ohne uebung: keine Kennzeile in der Vorschau');

    assert.deepEqual(dialoge, [], 'keine Browser-Dialoge'); assert.deepEqual(fehler, [], 'keine Skriptfehler');
    console.log(`Übung im Browser: ${n} Teile bestanden.`);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
