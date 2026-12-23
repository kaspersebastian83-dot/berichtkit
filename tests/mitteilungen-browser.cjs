// BerichtKit 1.28.0 – Bericht je Mitteilung im echten Browser (Chromium, privates Dateisystem OPFS, nur erfundene Daten).
// Ablauf wie die Nachstellung (claude/berichtkit-ortstermine-plan.md Abschnitt 3): Projekt A „26.0999 Teststadt Ka“, Termin 1 12.08. (m1, Auftrag 1),
// Termin 2 20.08. (m2, Auftrag 2), 1. Mitteilung beim Büro; LabelKit-Datei von LabelKit 5.5.0, Ergebnisse von ResultKit 2.7.0 übernommen.
//  1  &mitteilung=m2: Nummer 2, nur P14–P21, nur AR-0002, Bilddoku und Plan vom 20.08. angehakt, Anlage Probenahme Termin 2, 3. nennt den 20.08.
//  2  Speichern → Eintrag mit mitteilungId, titel und genau der Liste, die die Projektzentrale (mitteilungen.js) rechnet; Rücksprung mit &mitteilung=m2
//  3  Ohne Link: Kacheln „Für welche Mitteilung?“ mit Vorwahl; Eingaben je Mitteilung (m1 erbt nichts von m2 und umgekehrt)
//  4  m1 beim Büro → nur Entwurf (B11)
//  5  Projektwechsel über „Anderen Projektordner wählen …“: der Link-Teil fällt weg (K3)
//  6  Zwei Fenster, Eingaben in derselben Mitteilung → nichts verloren (K6)
//  7  BerichtKit 1.27.0 (aus der Git-Historie) schreibt danach → mitteilungId und jeMitteilung bleiben (K5, K7)
//  8  Projekt E (ein Termin, ein Auftrag): Word-Datei (ohne Zeitstempel) und _BerichtKit.json (ohne am/geaendert/geaendertMit) byte-gleich mit 1.27.0
// node tests/mitteilungen-browser.cjs   (lokal LANG=C.UTF-8; braucht die Git-Historie bis 56fb173 – in CI fetch-depth 0)
'use strict';
process.env.TZ = process.env.TZ || 'Europe/Berlin';
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const D = require('./daten/mitteilungen.cjs');
const M = require('../mitteilungen.js'), A = require('../anlagen.js'), LA = require('../laborauftraege.js');
const ROOT = path.join(__dirname, '..'), ALT_COMMIT = '56fb173';
// BerichtKit 1.27.0 aus der Git-Historie (für 7 und 8)
const ALT = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-1.27.0-'));
execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${ALT_COMMIT} | tar -x -C "${ALT}"`]);
assert.match(fs.readFileSync(path.join(ALT, 'app.js'), 'utf8'), /APP_VERSION = '1\.27\.0'/, 'BerichtKit 1.27.0 aus der Git-Historie');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  let u = decodeURIComponent(new URL(q.url, 'http://x').pathname), basis = ROOT;
  if (u.startsWith('/alt/')) { basis = ALT; u = u.slice(4); }
  const p = path.join(basis, u);
  if (!p.startsWith(basis) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
/** Eine Datei aus einem ZIP lesen (Word-Datei) – ohne Bibliothek */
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
   ohne Gliederungsebene und Telefon im Deckblatt-Kopf – für den Vergleich mit 1.27.0 auf beiden Seiten gleich gemacht; alles andere bleibt byte-gleich */
const ohneDin = t => t.replace('Tel: 02405 41848-0', 'Tel: 02405-418 480').replace(/<w:lang w:val="de-DE"\/>|<w:autoHyphenation\/>|<w:consecutiveHyphenLimit w:val="2"\/>/g, '')
  .replace(/<w:outlineLvl w:val="2"\/>/g, '').replace(/\u00A0/g, ' ').replace(/ ?[–-] ?/g, '-').replace(/[„“”]|&quot;/g, '"');
/* ab 1.31.0: Anlagen-Verzeichnis ohne Nummern (hinter der Unterschrift bis zum Seitenende) und Verweise „(Anlage n)“ im Text –
   für den Vergleich mit 1.27.0 auf beiden Seiten weggelassen; das neue Verzeichnis prüfen tests/browser.cjs, tests/din5008.cjs und die Golden-Dateien.
   Ab 1.36.0 ebenso der Satz zum Zweck des Probenplans (tests/anlagen.cjs, tests/brand.cjs). */
const ohneAnlagen = (k, t) => {
  // ab 1.38.1: im Kopf der Folgeseiten eine statt zwei Leerzeilen zwischen Logo und Text (tests/uebung.cjs) – die zweite hier weggelassen
  if (/^word\/header\d+\.xml$/.test(k) && t.includes('PAGE')) return t.replace(/(<w:p>(?:(?!<\/w:p>).)*<w:t[^>]*(?:\/>|><\/w:t>)(?:(?!<\/w:p>).)*<\/w:p>)\1/s, '$1');
  if (k !== 'word/document.xml') return t;
  const a = t.lastIndexOf('</w:tbl>') + 8, e = t.lastIndexOf('<w:sectPr');
  return (e > a ? t.slice(0, a) + t.slice(e) : t).replace(/ ?\(Anlage \d+\)/g, '')
    .replace(/ Der Probenplan dient ausschließlich der Dokumentation der Entnahmestellen? und ?-flächen?\. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln\./g, '');
};
const pdf = '%PDF-1.4\n% erfunden\n';
let n = 0; const ok = name => { n++; console.log('ok –', name); };
const t = x => (Array.isArray(x) ? x : [x]).map(r => r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b || '') : String(r)).join('');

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
    window.showDirectoryPicker = async () => (await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv')).getDirectoryHandle(localStorage.getItem('test-wahl'));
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
  const fehler = []; const beob = p => { p.on('pageerror', e => fehler.push(e.message)); p.on('dialog', d => d.accept()); }; beob(page);
  const schreib = (pfad, inhalt, pg = page) => pg.evaluate(async ([pfad, inhalt]) => {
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
  const liste = pfad => page.evaluate(async pfad => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); for (const x of pfad.split('/')) d = await d.getDirectoryHandle(x);
    const out = []; for await (const h of d.values()) if (h.kind === 'file') { const f = await h.getFile(); out.push({ name: h.name, size: f.size, t: f.lastModified }); } return out.sort((a, b) => a.name.localeCompare(b.name)); }, pfad);
  try {
    await page.goto(url + 'index.html');
    await schreib('_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Ka', appKuerzel: 'KA', name: 'Dr. Kai Test', aktiv: true }] }));
    await schreib('_Spektron-BerichtKit.json', JSON.stringify({ format: 'spektron-berichtkit', version: 1, labor: 'Eurofins Umwelt West GmbH', personen: { Ka: { rolle: 'sv', geschlecht: 'm' } } }));
    // ---------- Projekt anlegen (Dateien wie in der Nachstellung; PDFs nur Platzhalter – BerichtKit liest von ihnen Namen und Zeit) ----------
    const anlegen = async (k, o = {}) => {
      const O = D.ORDNER[k], nr = D.NR[k];
      await schreib(`${O}/_Projekt.json`, JSON.stringify(D.pj(k, o.pj || {}), null, 1));
      const lkName = `${nr}_Daten.json`; await schreib(`${O}/_Spektron/LabelKit/${lkName}`, JSON.stringify(D.lk(k, o.lk || {}), null, 1));
      const erg = D.fix(`ergebnisse-2.7.0-${k}.json`);
      for (const b of erg.berichte) for (const x of ['xml', 'pdf']) if (b.sources[x]) await schreib(`${O}/Laborergebnisse/${b.sources[x]}`, x === 'pdf' ? pdf : '<xml/>');
      // Stand der Übernahme an die Dateizeiten anpassen (ResultKit hat ihn beim Übernehmen genauso gebildet)
      const lab = (await liste(`${O}/Laborergebnisse`)).map(d => ({ name: d.name, size: d.size, t: d.t })), lkd = (await liste(`${O}/_Spektron/LabelKit`)).find(d => d.name === lkName);
      erg.dateien = [...lab, { name: 'Laboraufträge/' + lkName, size: lkd.size, t: lkd.t }]; erg.projekt = nr;
      erg.auftrag.quelle = lkName;
      await schreib(`${O}/_Spektron/ResultKit/_Ergebnisse.json`, JSON.stringify(erg, null, 1));
      for (const p of D.PLAENE(k)) await schreib(`${O}/Pläne/${p}`, pdf);
      await schreib(`${O}/_Spektron/PlanKit/Probenplan ${O}.probenplan`, fs.readFileSync(path.join(__dirname, 'daten', 'plankit-2.7.0-zwei-termine.probenplan'), 'utf8'));
      const f = D.fk(k, o.fk || {});
      for (const d of new Set([...(f.bilddoku ? f.bilddoku.dateien : []), ...Object.values(f.bilddokus || {}).flatMap(x => x.dateien)])) await schreib(`${O}/Fotos/${d}`, pdf);
      await schreib(`${O}/_Spektron/FotoKit/_Bildumbenenner.json`, JSON.stringify(f, null, 1));
      if (k !== 'E') for (const a of ['t1', 't2']) await schreib(`${O}/Mitteilungen/${D.ANLAGE[a](k)}`, 'PK');
    };
    await anlegen('A'); await anlegen('E', { lk: { brandgeruch: false } });
    // 1. Mitteilung von A: übergeben (Büroaufgabe), Eintrag wie 1.27.0 ihn schreibt, eigene Angaben der 1. Mitteilung direkt in „form“
    const OA = D.ORDNER.A, BK_A = `${OA}/_Spektron/BerichtKit/_BerichtKit.json`, B1 = `Fotos/Bilddokumentation_${D.NR.A}_Teststadt_${D.T1}.pdf`;
    await schreib(`${OA}/Mitteilungen/1._Mitteilung_${D.NR.A}.docx`, 'PK');
    const bk0 = { format: 'spektron-bericht', version: 1, nurEigene: true, hinweis: 'x', projekt: D.NR.A, art: 'brand',
      form: { labor: 'Eurofins Umwelt West GmbH', brand: { schadenbild: 'Der Brand ereignete sich in der Küche (Text der 1. Mitteilung).', gb: '2', anwesende: 'Frau Muster (VN)' } },
      berichte: [{ datei: `1._Mitteilung_${D.NR.A}.docx`, am: '2026-08-19T08:00:00.000Z', von: 'Ka', art: 'brand', mitteilung: 1, datum: '2026-08-19', anlagen: ['Laborergebnisse/AR-26-0001-01.pdf', B1],
        anlagenListe: [{ nr: 1, art: 'pruefbericht', titel: 'Prüfbericht', dateien: ['Laborergebnisse/AR-26-0001-01.pdf'] }, { nr: 2, art: 'bilddoku', titel: 'Bilddokumentation', dateien: [B1] }], luecken: 0 }],
      geaendert: '2026-08-19T08:00:00.000Z', geaendertVon: 'Ka', geaendertMit: 'BerichtKit 1.27.0' };
    await schreib(BK_A, JSON.stringify(bk0, null, 1));
    await schreib(`${OA}/_Spektron/Buero/aufgaben/aufg-0001-m1.json`, JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'aufgabe', id: 'aufg-0001-m1', projekt: OA, art: 'gutachten',
      titel: '1. Mitteilung', von: 'Ka', erstellt: '2026-08-19T09:00:00.000Z', word: `Mitteilungen/1._Mitteilung_${D.NR.A}.docx`, anlagen: bk0.berichte[0].anlagen }));
    const pjA = await lies(`${OA}/_Projekt.json`);

    const oeffne = async (pg, hash, basis = '') => {
      await pg.goto('about:blank');   // immer neu laden – ein Sprung nur im #… öffnete sonst im selben Fenster weiter
      await pg.goto(url + basis + 'index.html#' + hash);
      const name = decodeURIComponent(/projekt=([^&]*)/.exec(hash)[1]);
      await pg.waitForFunction(n => S.dir && S.dir.name === n && !document.getElementById('app').hidden && !S.laedt && document.getElementById('vorschau').textContent.length > 200, name);
      await pg.waitForFunction(() => S.anlagen && Object.keys(S.anlagen).length > 0);
      await pg.evaluate(() => render());
    };
    const stand = pg => pg.evaluate(() => { const m = modell(), tx = x => (Array.isArray(x) ? x : [x]).map(r => r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b || '') : String(r)).join('');
      return { mt: S.mt && { id: S.mt.id, nr: S.mt.nr }, nr: S.form.mitteilung, sperren: m.sperren, hinweise: m.hinweise, drei: tx(m.abschnitte.find(a => a.titel.startsWith('3.')).inhalt[0].runs),
        vier: m.abschnitte.find(a => a.titel.startsWith('4.')).inhalt.map(x => x.runs ? tx(x.runs) : '').join(' | '), anlagen: m.anlagenZeilen.map(z => ({ art: z.art, an: z.an, dateien: z.dateien, zustand: z.zustand })),
        anlagenDateien: m.anlagenDateien, schadenbild: S.form.brand.schadenbild, kacheln: [...document.querySelectorAll('#wahlMt [data-mt]')].map(b => [b.dataset.mt, b.getAttribute('aria-pressed')]),
        zeile: !document.getElementById('zeileMitteilung').hidden, bezug: document.getElementById('wahlMtNotiz').textContent, hash: location.hash,
        erstellen: !document.getElementById('btnErstellen').hidden, laden: !document.getElementById('btnLaden').hidden }; });

    // ---------- 1: &mitteilung=m2 ----------
    await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=m2`);
    let s = await stand(page);
    assert.deepEqual(s.mt, { id: 'm2', nr: 2 }); assert.equal(s.nr, 2, 'Nummer aus dem Eintrag');
    assert.equal(s.bezug, '2. Mitteilung · Bezug: Termin 20.08. (Nachbeprobung) · Auftrag 2 (P14–P21)');
    assert.deepEqual(s.kacheln, [['m1', 'false'], ['m2', 'true']]); assert.ok(s.zeile);
    assert.equal(s.drei, 'Am 20.08.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.');
    assert.match(s.vier, /PAK-Belastung wurden vier Wischproben/); assert.match(s.vier, /vier Materialproben \(Putz\)/); assert.doesNotMatch(s.vier, /Chlorid|Brandgeruch/);
    assert.match(s.vier, /Prüfbericht Nr\. AR-26-0002-01/); assert.doesNotMatch(s.vier, /AR-26-0001-01/);
    const an = art => s.anlagen.filter(z => z.art === art);
    assert.deepEqual(an('pruefbericht').map(z => [z.dateien[0], z.an]), [['Laborergebnisse/AR-26-0002-01.pdf', true]]);
    assert.deepEqual(an('bilddoku').map(z => [z.dateien[0], z.an]), [[`Fotos/Bilddokumentation_${D.NR.A}_Teststadt_${D.T2}.pdf`, true]]);
    assert.deepEqual(an('probenplan').map(z => [z.dateien[0], z.an]), [[`Pläne/Probenplan ${OA} - EG - Termin 20.08.2026.pdf`, true]], 'Plan vom 20.08. angehakt');
    assert.deepEqual(an('ergebniskarte').map(z => [z.dateien[0], z.an]), [[`Pläne/Probenplan ${OA} - EG - Termin 20.08.2026 - Ergebniskarte.pdf`, false]], 'optional, nicht vorgehakt');
    assert.deepEqual(an('probenahme').map(z => [z.dateien[0], z.an]), [[`Mitteilungen/${D.ANLAGE.t2('A')}`, false]], 'Anlage Probenahme Termin 2 (optional)');
    assert.ok(s.hinweise.some(h => /Brandgeruch-Prüfung gehört zur 1\. Mitteilung/.test(h)), 'B8');
    assert.ok(s.hinweise.some(h => /Noch keinem Laborauftrag zugeordnet.*P22/.test(h)), 'B3');
    assert.ok(!s.hinweise.some(h => /Text der 1\. Mitteilung/.test(h)) && !/Text der 1\. Mitteilung/.test(s.schadenbild || ''), 'm2 erbt den Text der 1. nicht');
    assert.deepEqual(s.sperren, []); assert.ok(s.erstellen);
    assert.match(s.hash, /mitteilung=m2/);
    ok('&mitteilung=m2: Nummer 2, nur P14–P21 und AR-0002, Bilddoku/Plan 20.08. angehakt, Anlage Probenahme Termin 2, 3. nennt den 20.08., Brandgeruch und P22 gelb');

    // ---------- 2: Speichern → Eintrag; Liste wie die Projektzentrale; Rücksprung ----------
    // Liste der Projektzentrale (mitteilungen.js anlagenListen, eigener Vorschlag) mit denselben Dateien – vor dem Speichern gerechnet
    const pjDaten = JSON.parse(pjA), lkA = D.lk('A'), ergA = JSON.parse(await lies(`${OA}/_Spektron/ResultKit/_Ergebnisse.json`));
    const nm = l => l.map(f => ({ name: f.name, t: f.t }));
    const ePZ = { pj: pjDaten, fotos: nm((await liste(`${OA}/Fotos`)).filter(f => /\.pdf$/i.test(f.name))), plaene: nm(await liste(`${OA}/Pläne`)), labor: nm((await liste(`${OA}/Laborergebnisse`)).filter(f => /\.pdf$/i.test(f.name))),
      fk: D.fk('A'), bk: bk0.berichte, ordnerName: OA, projektNr: D.NR.A, lage: M.auftragsLage(LA.lesen(lkA), { ...M.ergebnisAuszug(ergA), veraltet: false }) };
    const auf = [{ id: 'aufg-0001-m1', art: 'gutachten', word: `Mitteilungen/1._Mitteilung_${D.NR.A}.docx`, erstellt: '2026-08-19T09:00:00.000Z', anlagen: bk0.berichte[0].anlagen, geloescht: false }];
    const lPZ = M.liste(pjDaten, [{ name: `1._Mitteilung_${D.NR.A}.docx`, rel: `Mitteilungen/1._Mitteilung_${D.NR.A}.docx`, t: 1 }], auf);
    const listePZ = M.pfade(M.anlagenListen(lPZ, ePZ, A).get('m2').zeilen);
    assert.deepEqual(s.anlagenDateien, listePZ, 'BerichtKit zeigt dieselbe Liste wie die Projektzentrale');
    await page.evaluate(() => { S.form.brand = { ...S.form.brand, schadenbild: 'Nachbeprobung im Obergeschoss (Text der 2. Mitteilung).' }; formMerken(['brand', 'schadenbild']); render(); });
    // hier geht es um den fertigen Bericht: Lücken-Prüfung abgeschaltet (mit Lücken: tests/entwurf-browser.cjs und bilddoku-termin-browser.cjs)
    await page.evaluate(() => { BerichtLuecken.offene = () => []; });
    await page.click('#btnErstellen');
    await page.waitForFunction(() => /Gespeichert/.test(document.getElementById('status').textContent));
    const bk1 = JSON.parse(await lies(BK_A)), e2 = bk1.berichte.filter(b => b.datei === `2._Mitteilung_${D.NR.A}.docx`).pop();
    assert.equal(e2.mitteilungId, 'm2'); assert.equal(e2.titel, 'Sanierungsvorschlag'); assert.equal(e2.mitteilung, 2);
    assert.ok(await page.evaluate(() => S.mt.m.datei && (S.mtWord || []).some(w => /^2\._Mitteilung_/.test(w.name))), 'nach dem ersten Speichern kennt die Wahl die neue Datei (Codex Runde 15)');
    assert.deepEqual(e2.anlagen, listePZ, 'Eintrag = Liste der Projektzentrale (kein P9-Gelb, R9 ohne Unterschied)');
    assert.equal(bk1.version, 1); assert.deepEqual(Object.keys(bk1).sort(), Object.keys(bk0).sort(), 'oben nichts Neues');
    assert.equal(bk1.form.brand.schadenbild, bk0.form.brand.schadenbild, 'Angaben der 1. Mitteilung unverändert');
    assert.equal(bk1.form.jeMitteilung.m2.brand.schadenbild, 'Nachbeprobung im Obergeschoss (Text der 2. Mitteilung).');
    // Liste der Projektzentrale nach dem Speichern: aus BerichtKit, ohne gelbe Zeile, Vergleich ohne Unterschied
    const lPZ2 = M.liste(pjDaten, [1, 2].map(k => ({ name: `${k}._Mitteilung_${D.NR.A}.docx`, rel: `Mitteilungen/${k}._Mitteilung_${D.NR.A}.docx`, t: k })), auf);
    const nach = M.anlagenListen(lPZ2, { ...ePZ, bk: bk1.berichte }, A).get('m2');
    assert.equal(nach.quelle, 'berichtkit'); assert.ok(!nach.zeilen.some(z => z.warnung), 'kein P9-Gelb');
    assert.deepEqual(M.vergleich(M.pfade(nach.zeilen), e2), { fehlen: [], mehr: [] });
    assert.equal(await lies(`${OA}/_Projekt.json`), pjA, '_Projekt.json byte-gleich – BerichtKit schreibt sie nie');
    const ueb = await page.getAttribute('#btnUebergabe', 'href'), lek = await page.getAttribute('#btnLektor', 'href');
    assert.match(ueb, /uebergabe=Mitteilungen%2F2\._Mitteilung_26\.0999\.docx&mitteilung=m2$/); assert.match(lek, /&mitteilung=m2$/);
    ok('Speichern → Eintrag mit mitteilungId, titel und genau der Liste der Projektzentrale; Angaben unter jeMitteilung.m2; Rücksprung und LektorKit mit &mitteilung=m2');

    // ---------- 3: ohne Link – Kacheln mit Vorwahl, Eingaben je Mitteilung ----------
    await page.evaluate(() => localStorage.clear());
    await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand`);
    s = await stand(page);
    assert.ok(s.zeile); assert.deepEqual(s.kacheln, [['m1', 'false'], ['m2', 'true']], 'Vorwahl: neueste nicht beim Büro');
    assert.equal(s.schadenbild, 'Nachbeprobung im Obergeschoss (Text der 2. Mitteilung).');
    await page.click('#wahlMt [data-mt="m1"]');
    await page.waitForFunction(() => S.mt && S.mt.id === 'm1' && !S.laedt);
    s = await stand(page);
    assert.equal(s.nr, 1); assert.equal(s.schadenbild, 'Der Brand ereignete sich in der Küche (Text der 1. Mitteilung).', 'm1 unverändert');
    assert.equal(s.drei, 'Am 12.08.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.');
    assert.match(s.hash, /mitteilung=m1/);
    ok('Ohne Link: Kacheln mit Vorwahl; Wechsel auf m1 – Eingaben je Mitteilung (m1 und m2 erben nichts voneinander)');

    // ---------- 4: m1 beim Büro → nur Entwurf ----------
    assert.ok(s.sperren.some(x => /1\. Mitteilung ist schon beim Büro.*Zurückholen/.test(x)), 'B11'); assert.ok(!s.erstellen && s.laden, 'nur „Entwurf herunterladen“');
    // „Zurückholen“ in der Projektzentrale, dann zurück ins Fenster: Speichern geht wieder, ohne neu zu öffnen (Codex #41); wieder übergeben → Entwurf
    const VZ = `${OA}/_Spektron/Buero/vermerke/v-zurueck-m1.json`;
    await schreib(VZ, JSON.stringify({ format: 'spektron-buerokit', version: 1, typ: 'vermerk', id: 'v-zurueck-m1', aufgabe: 'aufg-0001-m1', schritt: 'geloescht', wert: true, von: 'Ka', zeit: new Date().toISOString() }));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => S.mt && S.mt.fest === false && !document.getElementById('btnErstellen').hidden);
    assert.deepEqual(await page.evaluate(() => [S.mt.m.fest, S.mt.l.mitteilungen.find(x => x.id === 'm1').fest]), [false, false], 'Liste und Zeile der Mitteilung neu, nicht nur der äußere Stand (Codex Runde 4)');
    assert.ok((await stand(page)).sperren.every(x => !/schon beim Büro/.test(x)));
    await loesche(VZ);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => S.mt && S.mt.fest === true && document.getElementById('btnErstellen').hidden);
    // neue Übergabe mit anderer fester Liste, während das Fenster im Hintergrund war: beim Zurückkommen die neue Aufgabe (Codex Runde 13)
    const AF = `${OA}/_Spektron/Buero/aufgaben/aufg-0001-m1.json`, af = JSON.parse(await lies(AF));
    await schreib(AF, JSON.stringify({ ...af, anlagen: [...(af.anlagen || []), 'Fotos/neu.pdf'] }));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => S.mt && S.mt.fest === true && S.mt.aufgabe && S.mt.aufgabe.anlagen.includes('Fotos/neu.pdf'));
    await schreib(AF, JSON.stringify(af));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => S.mt && !S.mt.aufgabe.anlagen.includes('Fotos/neu.pdf'));
    // ein anderes Fenster legt eine Word-Datei für eine weitere Mitteilung an: beim Zurückkommen kennt die Wahl sie (Codex Runde 16)
    const W9 = `${OA}/Mitteilungen/9._Mitteilung_${D.NR.A}.docx`;
    await schreib(W9, 'x');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => (S.mtWord || []).some(w => /^9\._Mitteilung_/.test(w.name)) && S.mt.l.mitteilungen.some(x => x.nr === 9));
    await loesche(W9);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => !(S.mtWord || []).some(w => /^9\._Mitteilung_/.test(w.name)) && !S.mt.l.mitteilungen.some(x => x.nr === 9));
    // eine Datei taucht wieder auf und macht die Nummer strittig → beim Zurückkommen gesperrt (Codex Runde 24)
    const bkV = await lies(BK_A), bkJ = JSON.parse(bkV);
    await schreib(BK_A, JSON.stringify({ ...bkJ, berichte: [...bkJ.berichte, { datei: `2._Mitteilung_${D.NR.A}.docx`, am: '2026-11-29T00:00:00.000Z', von: 'Ka', art: 'brand', mitteilung: 2, mitteilungId: 'm1' }] }));
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => S.mt && (S.mt.sperren || []).some(x => /doppelt belegt/.test(x)));
    await schreib(BK_A, bkV);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(() => S.mt && !(S.mt.sperren || []).some(x => /doppelt belegt/.test(x)));
    assert.ok(await page.evaluate(() => !S.mtHinweise.some(h => /Büroaufgaben gerade nicht lesbar/.test(h))));
    ok('m1 beim Büro → nur Entwurf, Hinweis auf „Zurückholen“ (B11); nach dem Zurückholen und wieder Übergeben beim Zurückkommen ins Fenster richtig');

    // ---------- 5: Projektwechsel → Link-Teil weg ----------
    await page.evaluate(n => localStorage.setItem('test-wahl', n), D.ORDNER.E);
    await page.evaluate(() => waehlen());
    await page.waitForFunction(n => S.dir && S.dir.name === n && !S.laedt, D.ORDNER.E);
    s = await stand(page);
    assert.doesNotMatch(s.hash, /mitteilung=/, 'K3'); assert.equal(s.mt, null); assert.ok(!s.zeile, 'ein Projekt ohne Ebene: keine Zeile');
    ok('Projektwechsel über „Anderen Projektordner wählen …“: mitteilung= fällt aus der Adresse (K3)');

    // ---------- 6: zwei Fenster, dieselbe Mitteilung ----------
    const p2 = await context.newPage(); beob(p2);
    await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=m2`); await oeffne(p2, `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=m2`);
    await Promise.all([page.evaluate(() => { S.form.brand = { ...S.form.brand, gb: '3' }; formMerken(['brand', 'gb']); return zustandSchreiben(); }),
      p2.evaluate(() => { S.form.brand = { ...S.form.brand, zusatz: 'Zusatz aus Fenster 2.' }; formMerken(['brand', 'zusatz']); return zustandSchreiben(); })]);
    await page.waitForTimeout(3500);
    let bk2 = JSON.parse(await lies(BK_A));
    assert.equal(bk2.form.jeMitteilung.m2.brand.gb, '3'); assert.equal(bk2.form.jeMitteilung.m2.brand.zusatz, 'Zusatz aus Fenster 2.');
    assert.equal(bk2.form.jeMitteilung.m2.brand.schadenbild, 'Nachbeprobung im Obergeschoss (Text der 2. Mitteilung).', 'nichts verloren');
    assert.equal(bk2.form.brand.gb, '2', 'm1 unverändert');
    await p2.close();
    ok('Zwei Fenster ändern Angaben derselben Mitteilung → beide Felder da, nichts verloren (K6)');

    // ---------- 7: BerichtKit 1.27.0 schreibt danach ----------
    await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand`, 'alt/');
    assert.equal(await page.evaluate(() => APP_VERSION), '1.27.0');
    await page.evaluate(() => { S.form.labor = 'Labor aus 1.27.0'; formMerken('labor'); return zustandSchreiben(); });
    await page.waitForTimeout(3000);
    bk2 = JSON.parse(await lies(BK_A));
    assert.equal(bk2.geaendertMit, 'BerichtKit 1.27.0'); assert.equal(bk2.form.labor, 'Labor aus 1.27.0');
    assert.equal(bk2.berichte.find(b => b.datei === `2._Mitteilung_${D.NR.A}.docx`).mitteilungId, 'm2', 'mitteilungId bleibt');
    assert.equal(bk2.form.jeMitteilung.m2.brand.schadenbild, 'Nachbeprobung im Obergeschoss (Text der 2. Mitteilung).', 'jeMitteilung bleibt');
    ok('BerichtKit 1.27.0 schreibt danach: mitteilungId im Eintrag und form.jeMitteilung bleiben (K5, K7)');

    // ---------- 8: Projekt E wie 1.27.0 (Word und _BerichtKit.json) ----------
    const OE = D.ORDNER.E, BK_E = `${OE}/_Spektron/BerichtKit/_BerichtKit.json`, WE = `${OE}/Mitteilungen/1._Mitteilung_${D.NR.E}.docx`;
    // Ergebnistabellen abgewählt: ab 1.37.0 vorbelegt an, 1.27.0 kannte sie nur auf Wunsch und mit „Einordnung“
    const lauf = async basis => {
      await page.evaluate(() => localStorage.clear()); await loesche(BK_E); await loesche(WE);
      await oeffne(page, `projekt=${encodeURIComponent(OE)}&art=brand`, basis);
      await page.evaluate(() => { S.form.brand = { ...S.form.brand, schadenbild: 'Der Brand ereignete sich im Keller.', gb: '1', tabellen: false }; formMerken(['brand', 'schadenbild'], ['brand', 'gb'], ['brand', 'tabellen']); render(); });
      await page.click('#btnErstellen');
      await page.waitForFunction(() => /[Gg]espeichert: Mitteilungen/.test(document.getElementById('status').textContent));
      await page.waitForTimeout(3000); await fertigMachen(BK_E, WE);
      const j = JSON.parse(await lies(BK_E)); delete j.geaendert; delete j.geaendertMit; for (const b of j.berichte) delete b.am;
      const z = zipDateien(Buffer.from(await lies(WE, true), 'base64'));
      return { json: JSON.stringify(j, null, 1), word: Object.keys(z).sort().map(k => k + '\n' + ohneAnlagen(k, ohneDin(ohneZeit(z[k])))).join('\n'), version: await page.evaluate(() => APP_VERSION) };
    };
    const alt = await lauf('alt/'), neu = await lauf('');
    assert.equal(alt.version, '1.27.0'); assert.notEqual(neu.version, '1.27.0');
    assert.equal(neu.json, alt.json, '_BerichtKit.json (ohne am/geaendert/geaendertMit) byte-gleich mit 1.27.0');
    assert.equal(neu.word, alt.word, 'Word-Datei (ohne Zeitstempel) byte-gleich mit 1.27.0');
    ok('Projekt E (ein Termin, ein Auftrag): Word-Datei und _BerichtKit.json byte-gleich mit BerichtKit 1.27.0 (K15)');

    // ---------- 8b: Büro-Ordner da, eine Aufgaben-Datei nicht lesbar → Büro-Stand nicht prüfbar, vorhandene Word-Datei bleibt (Bastis Prüffall) ----------
    {
      const KA = `${OA}/_Spektron/Buero/aufgaben/kaputt.json`, W2 = `${OA}/Mitteilungen/2._Mitteilung_${D.NR.A}.docx`;
      await page.evaluate(() => localStorage.clear());
      await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=m2`);
      const vorher = await lies(W2, true); assert.ok(vorher, '2. Mitteilung liegt schon da');
      await schreib(KA, '{ "format": "spektron-buerokit", "version": 1, "typ": "aufg');   // abgebrochen geschrieben
      await page.evaluate(() => { document.getElementById('status').textContent = ''; });
      await page.click('#btnErstellen');
      await page.waitForFunction(() => /ließ sich nicht prüfen – nicht gespeichert/.test(document.getElementById('status').textContent));
      assert.equal(await lies(W2, true), vorher, 'Word-Datei unverändert (Ebene)');
      // beim Zurückkommen ins Fenster sichtbar (Codex, letzte Runde); wieder lesbar → Zeile weg
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => S.mtHinweise.some(h => /^Büroaufgaben gerade nicht lesbar/.test(h)) && modell().hinweise.some(h => /^Büroaufgaben gerade nicht lesbar/.test(h)));
      await loesche(KA);
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForFunction(() => !S.mtHinweise.some(h => /^Büroaufgaben gerade nicht lesbar/.test(h)));
      // ohne Mitteilungs-Ebene (Projekt E): Rückfrage ohne „Ersetzen“; ohne Büro-Ordner geht das Speichern (Entwurf daneben)
      const KE = `${OE}/_Spektron/Buero/aufgaben/kaputt.json`, vorE = await lies(WE, true);
      await schreib(KE, 'kein JSON');
      await oeffne(page, `projekt=${encodeURIComponent(OE)}&art=brand`);
      await page.evaluate(() => { S.form.mitteilung = 1; S.form.mitteilungAm = new Date().toISOString(); formMerken('mitteilung', 'mitteilungAm'); render(); });   // die vorhandene 1. noch einmal
      await page.click('#btnErstellen');
      await page.waitForFunction(() => document.getElementById('dlgErsetzen').open);
      assert.deepEqual(await page.evaluate(() => [document.getElementById('ersTitel').textContent, document.getElementById('ersErsetzen').hidden]), ['Büro-Stand unklar', true]);
      await page.click('#ersAbbrechen');
      await page.waitForFunction(() => /ist unverändert/.test(document.getElementById('status').textContent));
      assert.equal(await lies(WE, true), vorE, 'Word-Datei unverändert (ohne Ebene)');
      await loesche(KE); await loesche(`${OE}/_Spektron/Buero/aufgaben`); await loesche(`${OE}/_Spektron/Buero`);
      await oeffne(page, `projekt=${encodeURIComponent(OE)}&art=brand`);
      await page.evaluate(() => { S.form.mitteilung = 1; S.form.mitteilungAm = new Date().toISOString(); formMerken('mitteilung', 'mitteilungAm'); render(); });   // die vorhandene 1. noch einmal
      await page.click('#btnErstellen');
      // ab 1.38.0: mit Lücken nur der Entwurf daneben – die fertige Datei wird nicht angefasst, darum auch keine Rückfrage „Ersetzen“
      await page.waitForFunction(() => /Als Entwurf gespeichert: Mitteilungen\/1\._Mitteilung_[\d.]+_ENTWURF\.docx/.test(document.getElementById('status').textContent));
      assert.equal(await lies(WE, true), vorE, 'fertige Datei unverändert neben dem Entwurf');
      ok('Büro-Ordner da, Aufgaben-Datei nicht lesbar → Büro-Stand nicht prüfbar, vorhandene Word-Datei unverändert (mit und ohne Ebene); ohne Büro-Ordner normaler Ablauf');
    }

    // ---------- 9: Datei zuletzt von 1.27.0 → gelbe Zeile (K5); Angaben aus dem Browser übernehmen, ohne jeMitteilung zu verlieren (Review 4) ----------
    await page.evaluate(() => localStorage.clear());
    await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=m2`);
    assert.ok(await page.evaluate(() => S.meldungen.some(t => /^Die Angaben zum Bericht wurden zuletzt mit BerichtKit 1\.27\.0 .*gespeichert – dort galten sie fürs ganze Projekt/.test(t))), 'Zeile zu 1.27.0');
    for (const id of ['m1', 'm2']) {
      await loesche(BK_A);
      await page.evaluate(([k, f]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify({ v: 2, form: f })); }, ['berichtkit:form:' + D.NR.A,
        { labor: 'Labor L', brand: { schadenbild: 'Text 1 aus dem Browser', gb: '2' }, jeMitteilung: { m2: { brand: { schadenbild: 'Text 2 aus dem Browser' } } } }]);
      await oeffne(page, `projekt=${encodeURIComponent(OA)}&art=brand&mitteilung=${id}`);
      await page.waitForTimeout(3000);
      const j = JSON.parse(await lies(BK_A));
      assert.deepEqual(j.form.brand, { schadenbild: 'Text 1 aus dem Browser', gb: '2' }, `mit ${id} geöffnet: Angaben der 1. Mitteilung unverändert`);
      assert.deepEqual(j.form.jeMitteilung, { m2: { brand: { schadenbild: 'Text 2 aus dem Browser' } } }, `mit ${id} geöffnet: jeMitteilung bleibt`);
      assert.equal(j.form.labor, 'Labor L');
    }
    ok('Datei zuletzt mit 1.27.0 gespeichert → gelbe Zeile (K5); Angaben aus dem Browser übernommen, jeMitteilung und 1. Mitteilung unverändert (Review 4)');

    assert.deepEqual(fehler, [], 'keine Seitenfehler');
    console.log(`${n} Teile bestanden.`);
  } finally { await browser.close(); server.close(); fs.rmSync(ALT, { recursive: true, force: true }); }
})().catch(e => { console.error(e); process.exit(1); });
