// BerichtKit 1.29.3 im Browser (Chromium, OPFS, nur erfundene Daten): Bilddoku je Termin mit Fotos im Unterordner (Fehler 4a,
// claude/spektron-tour-ortstermin2-plan.md). Projekt 26.0999: Termin 1 12.08. – 8 Fotos direkt in „Fotos“; Termin 2 20.08. – 4 Fotos in
// „Fotos/fotos Ka 20.08“; FotoKit-Datei von FotoKit 2.7.1 (tests/daten/fotokit-2.7.1-termin-unterordner.json); 1. Mitteilung beim Büro.
//  1  &mitteilung=m2: Bilddoku Termin 2 angehakt, kein Hinweis „veraltet“; Speichern → im Eintrag (die Liste, mit der die Projektzentrale übergibt)
//  2  &mitteilung=m1: Bilddoku Termin 1 angehakt (die Fotos von Termin 2 machen sie nicht „veraltet“)
//  3  Ordner „_aussortiert“ und tiefere Ordner liest BerichtKit wie FotoKit nicht – kein „neu“
//  4  Foto im Termin-2-Ordner dazu → Doku Termin 2 „veraltet“, nicht angehakt; Doku Termin 1 bleibt angehakt
// node tests/bilddoku-termin-browser.cjs
'use strict';
process.env.TZ = process.env.TZ || 'Europe/Berlin';
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const D = require('./daten/mitteilungen.cjs');
const ROOT = path.join(__dirname, '..');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
const NR = D.NR.A, OA = D.ORDNER.A, SUB = 'fotos Ka 20.08', pdf = '%PDF-1.4\n% erfunden\n';
const FK = fs.readFileSync(path.join(__dirname, 'daten', 'fotokit-2.7.1-termin-unterordner.json'), 'utf8'), fk = JSON.parse(FK);
const DOKU = { t1: 'Fotos/' + fk.bilddokus.t1.dateien[0], t2: 'Fotos/' + fk.bilddokus.t2.dateien[0] };
let n = 0; const ok = name => { n++; console.log('ok –', name); };

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();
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
    // Rückfrage „Noch n Lücken im Bericht“ (eigener Dialog) bestätigen
    new MutationObserver(ms => { for (const m of ms) { const d = m.target; if (d.id !== 'dlgFrage' || !d.open) continue;
      setTimeout(() => { const b = d.querySelector('#frKnoepfe button[value="ja"]'); if (b) b.click(); }); } }).observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] });
  });
  const page = await context.newPage(); page.setDefaultTimeout(20000);
  const fehler = []; page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept());
  const schreib = (pfad, inhalt) => page.evaluate(async ([pfad, inhalt]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true });
    const tt = pfad.split('/'); for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true });
    const w = await (await d.getFileHandle(tt.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close();
  }, [pfad, inhalt]);
  const jpg = (pfad, i) => page.evaluate(async ([pfad, i]) => {
    const c = document.createElement('canvas'); c.width = 40 + i; c.height = 30; const g = c.getContext('2d'); g.fillStyle = `hsl(${i * 47},70%,50%)`; g.fillRect(0, 0, c.width, c.height);
    const b = await new Promise(res => c.toBlob(res, 'image/jpeg'));
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true });
    const tt = pfad.split('/'); for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true });
    const w = await (await d.getFileHandle(tt.at(-1), { create: true })).createWritable(); await w.write(b); await w.close(); }, [pfad, i]);
  const lies = pfad => page.evaluate(async pfad => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); const tt = pfad.split('/');
    try { for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x); return await (await (await d.getFileHandle(tt.at(-1))).getFile()).text(); } catch (e) { return null; } }, pfad);
  const liste = pfad => page.evaluate(async pfad => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); for (const x of pfad.split('/')) d = await d.getDirectoryHandle(x);
    const out = []; for await (const h of d.values()) if (h.kind === 'file') { const f = await h.getFile(); out.push({ name: h.name, size: f.size, t: f.lastModified }); } return out.sort((a, b) => a.name.localeCompare(b.name)); }, pfad);
  try {
    await page.goto(url + 'index.html');
    await schreib('_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Ka', appKuerzel: 'KA', name: 'Dr. Kai Test', aktiv: true }] }));
    await schreib('_Spektron-BerichtKit.json', JSON.stringify({ format: 'spektron-berichtkit', version: 1, labor: 'Eurofins Umwelt West GmbH', personen: { Ka: { rolle: 'sv', geschlecht: 'm' } } }));
    // ---------- Projekt (wie tests/mitteilungen-browser.cjs, Fotos und FotoKit-Datei aus der Nachstellung) ----------
    await schreib(`${OA}/_Projekt.json`, JSON.stringify(D.pj('A'), null, 1));
    const lkName = `${NR}_Daten.json`; await schreib(`${OA}/_Spektron/LabelKit/${lkName}`, JSON.stringify(D.lk('A'), null, 1));
    const erg = D.fix('ergebnisse-2.7.0-A.json');
    for (const b of erg.berichte) for (const x of ['xml', 'pdf']) if (b.sources[x]) await schreib(`${OA}/Laborergebnisse/${b.sources[x]}`, x === 'pdf' ? pdf : '<xml/>');
    const lab = (await liste(`${OA}/Laborergebnisse`)).map(d => ({ name: d.name, size: d.size, t: d.t })), lkd = (await liste(`${OA}/_Spektron/LabelKit`)).find(d => d.name === lkName);
    erg.dateien = [...lab, { name: 'Laboraufträge/' + lkName, size: lkd.size, t: lkd.t }]; erg.projekt = NR; erg.auftrag.quelle = lkName;
    await schreib(`${OA}/_Spektron/ResultKit/_Ergebnisse.json`, JSON.stringify(erg, null, 1));
    for (const p of D.PLAENE('A')) await schreib(`${OA}/Pläne/${p}`, pdf);
    await schreib(`${OA}/_Spektron/PlanKit/Probenplan ${OA}.probenplan`, fs.readFileSync(path.join(__dirname, 'daten', 'plankit-2.7.0-zwei-termine.probenplan'), 'utf8'));
    for (const a of ['t1', 't2']) await schreib(`${OA}/Mitteilungen/${D.ANLAGE[a]('A')}`, 'PK');
    for (const name of fk.bilddokus.t1.bestand) await jpg(`${OA}/Fotos/${name}`, 1);
    for (const name of fk.bilddokus.t2.bestand) await jpg(`${OA}/Fotos/${name}`, 2);
    for (const p of [DOKU.t1, DOKU.t2]) await schreib(`${OA}/${p}`, pdf);
    await schreib(`${OA}/_Spektron/FotoKit/_Bildumbenenner.json`, FK);
    // 1. Mitteilung beim Büro (Bilddoku Termin 1)
    const BK = `${OA}/_Spektron/BerichtKit/_BerichtKit.json`;
    await schreib(`${OA}/Mitteilungen/1._Mitteilung_${NR}.docx`, 'PK');
    const anl1 = ['Laborergebnisse/AR-26-0001-01.pdf', DOKU.t1];
    await schreib(BK, JSON.stringify({ format: 'spektron-bericht', version: 1, nurEigene: true, hinweis: 'x', projekt: NR, art: 'brand',
      form: { labor: 'Eurofins Umwelt West GmbH', brand: { schadenbild: 'Küchenbrand (erfunden).', gb: '2', anwesende: 'Frau Muster (VN)' } },
      berichte: [{ datei: `1._Mitteilung_${NR}.docx`, am: '2026-08-19T08:00:00.000Z', von: 'Ka', art: 'brand', mitteilung: 1, datum: '2026-08-19', anlagen: anl1, luecken: 0 }],
      geaendert: '2026-08-19T08:00:00.000Z', geaendertVon: 'Ka', geaendertMit: 'BerichtKit 1.29.2' }, null, 1));
    await schreib(`${OA}/_Spektron/Buero/aufgaben/aufg-0001-m1.json`, JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'aufgabe', id: 'aufg-0001-m1', projekt: OA, art: 'gutachten',
      titel: '1. Mitteilung', von: 'Ka', erstellt: '2026-08-19T09:00:00.000Z', word: `Mitteilungen/1._Mitteilung_${NR}.docx`, anlagen: anl1 }));

    const oeffne = async mt => {
      await page.goto('about:blank'); await page.goto(url + 'index.html#' + `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=${mt}`);
      await page.waitForFunction(n => S.dir && S.dir.name === n && !document.getElementById('app').hidden && !S.laedt && document.getElementById('vorschau').textContent.length > 200, OA);
      await page.waitForFunction(() => S.anlagen && Object.keys(S.anlagen).length > 0);
      await page.evaluate(() => render());
    };
    const stand = () => page.evaluate(() => { const m = modell();
      return { mt: S.mt && S.mt.id, bilddoku: m.anlagenZeilen.filter(z => z.art === 'bilddoku').map(z => ({ an: z.an, dateien: z.dateien, zustand: z.zustand })),
        hinweise: m.hinweise.filter(h => /Bilddok/.test(h)), dateien: m.anlagenDateien }; });

    // ---------- 1 ----------
    await oeffne('m2');
    let s = await stand();
    assert.equal(s.mt, 'm2');
    assert.deepEqual(s.bilddoku, [{ an: true, dateien: [DOKU.t2], zustand: 'ok' }], 'Bilddoku Termin 2 angehakt (bis 1.29.2: „veraltet … nicht mehr in „Fotos““)');
    assert.deepEqual(s.hinweise, []);
    assert.ok(s.dateien.includes(DOKU.t2));
    await page.click('#btnErstellen');
    await page.waitForFunction(() => /Als Entwurf gespeichert/.test(document.getElementById('status').textContent));
    const e2 = JSON.parse(await lies(BK)).entwuerfe.filter(b => b.entwurf === `2._Mitteilung_${NR}_ENTWURF.docx`).pop();   // mit Lücken: Vermerk zum Entwurf (1.38.0)
    assert.equal(e2.datei, `2._Mitteilung_${NR}.docx`);
    assert.equal(e2.mitteilungId, 'm2'); assert.ok(e2.anlagen.includes(DOKU.t2), 'im Vermerk – nach „Entwurf ist fertig“ übergibt die Projektzentrale „aus BerichtKit“ mit dieser Liste');
    assert.deepEqual(JSON.parse(await lies(`${OA}/_Spektron/FotoKit/_Bildumbenenner.json`)), fk, 'FotoKit-Datei nur gelesen');
    ok('&mitteilung=m2: Bilddoku Termin 2 (Fotos im Unterordner) angehakt, ohne „veraltet“; gespeichert → im Eintrag');

    // ---------- 2 ----------
    await oeffne('m1');
    s = await stand();
    assert.deepEqual(s.bilddoku, [{ an: true, dateien: [DOKU.t1], zustand: 'ok' }]); assert.deepEqual(s.hinweise, []);
    ok('&mitteilung=m1: Bilddoku Termin 1 angehakt – die Fotos von Termin 2 machen sie nicht „veraltet“');

    // ---------- 3 ----------
    await jpg(`${OA}/Fotos/_aussortiert/IMG_20260820_2900.jpg`, 3); await jpg(`${OA}/Fotos/${SUB}/tiefer/IMG_20260820_2901.jpg`, 4);
    await oeffne('m2'); s = await stand();
    assert.deepEqual(s.bilddoku, [{ an: true, dateien: [DOKU.t2], zustand: 'ok' }], 'wie FotoKit: „_…“ und tiefere Ordner zählen nicht');
    ok('„_aussortiert“ und tiefere Ordner wie FotoKit nicht gelesen');

    // ---------- 4 ----------
    await jpg(`${OA}/Fotos/${SUB}/IMG_20260820_2009.jpg`, 5);
    await oeffne('m2'); s = await stand();
    assert.deepEqual(s.bilddoku, [{ an: false, dateien: [DOKU.t2], zustand: 'veraltet' }]);
    assert.equal(s.hinweise.length, 1); assert.match(s.hinweise[0], /^Bilddokumentation veraltet \(seit der PDF neu in „Fotos“: „fotos Ka 20\.08\/IMG_20260820_2009\.jpg“ – .*\) – nicht im Bericht\./);
    await oeffne('m1'); s = await stand();
    assert.deepEqual(s.bilddoku, [{ an: true, dateien: [DOKU.t1], zustand: 'ok' }]);
    ok('Foto im Termin-2-Ordner dazu → Doku Termin 2 „veraltet“, nicht angehakt; Doku Termin 1 bleibt angehakt');

    assert.deepEqual(fehler, [], 'keine Skriptfehler');
    console.log(`${n} Fälle ok`);
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); process.exit(1); });
