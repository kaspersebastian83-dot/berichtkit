// Berichtsart und Aufteilung der Textbausteine (node tests/berichtsart.cjs): bericht-text.js wählt die Berichtsart,
// bericht-gemeinsam.js / bericht-asbest.js liefern die Bausteine; Word-Ausgabe mit Spaltenbreiten je Tabelle und Unterüberschrift.
// Die Word-Datei entsteht mit derselben docx-Bibliothek wie in der App (vendor/docx.iife.js) – keine zusätzliche Abhängigkeit.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), zlib = require('node:zlib');
const ROOT = path.join(__dirname, '..');
const T = require('../bericht-text.js'), G = require('../bericht-gemeinsam.js'), A = require('../bericht-asbest.js'), W = require('../bericht-docx.js');
const B = require('./daten/beispiel.cjs');
const D = vm.runInThisContext('(function(){' + fs.readFileSync(path.join(ROOT, 'vendor/docx.iife.js'), 'utf8') + '\n;return docx;})()');
let n = 0; const fall = async (name, fn) => { await fn(); n++; console.log('ok –', name); };
const form = (o = {}) => ({ datum: '2026-10-27', mitteilung: 1, variante: 'eigen', probenehmer: 'Mes', sv: 'Tst', mt: 'Mes', ...o });
const eingabe = f => ({ pj: B.pj(), lk: B.lk([[1, '2026-10-16', 'Umkleide Schwimmbad', 'Fliesenkleber', 'Bituminöse Proben / Kleber']]),
  erg: B.erg([[1, 'chrysotil']]), cfg: B.cfg, mitarbeiter: B.mitarbeiter, form: f });
/** Eine Datei aus einem ZIP (Word-Datei → word/document.xml) */
function zipDatei(buf, name) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0, k = buf.readUInt16LE(eocd + 10); i < k; i++) {
    const methode = buf.readUInt16LE(p + 10), groesse = buf.readUInt32LE(p + 20), lName = buf.readUInt16LE(p + 28), ofs = buf.readUInt32LE(p + 42);
    if (buf.toString('utf8', p + 46, p + 46 + lName) === name) {
      const start = ofs + 30 + buf.readUInt16LE(ofs + 26) + buf.readUInt16LE(ofs + 28), daten = buf.subarray(start, start + groesse);
      return (methode === 8 ? zlib.inflateRawSync(daten) : daten).toString('utf8');
    }
    p += 46 + lName + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return null;
}
const bilder = { logoSvg: fs.readFileSync(path.join(ROOT, 'assets/logo-schiffers.svg')), logoPng: fs.readFileSync(path.join(ROOT, 'assets/logo-schiffers.png')), sig: {}, fotos: {} };
const wordXml = async m => zipDatei(await D.Packer.toBuffer(W.erstellen(D, m, bilder)), 'word/document.xml');

(async () => {
  await fall('Berichtsarten: Asbest und Brand bereit (Brand ab 1.14.0)', () => {
    assert.deepEqual(T.BERICHTSARTEN.map(a => [a.art, a.bereit, a.modul]), [['asbest', true, true], ['brand', true, true]]);
    assert.equal(T.berichtsart({}), 'asbest'); assert.equal(T.berichtsart(null), 'asbest');
    assert.equal(T.berichtsart({ art: ' Brand ' }), 'brand');
  });

  await fall('Berichte-Baum (1.17.0): Formen des Brandberichts = Titel des Moduls, erste Form = Vorgabe; Einträge vollständig', () => {
    for (const a of T.BERICHTSARTEN) {
      assert.ok(a.art && a.name && a.symbol, `${a.art}: art, name, symbol`);
      if (a.bald) assert.ok(!a.bereit && !a.modul, `${a.art}: „kommt bald“ ist nie wählbar`);
      if (!a.form) continue;
      assert.ok(a.form.feld && a.form.formen.length >= 2, `${a.art}: Formen`);
      assert.equal(new Set(a.form.formen.map(x => x.id)).size, a.form.formen.length, `${a.art}: Formen eindeutig`);
      for (const x of a.form.formen) assert.ok(x.name && x.hinweis, `${a.art}/${x.id}: Name und Hinweis`);
    }
    const brand = T.BERICHTSARTEN.find(a => a.art === 'brand');
    assert.equal(brand.form.feld, 'titel'); assert.equal(T.brandVorgabe().titel, brand.form.formen[0].id, 'erste Form = Vorgabe des Moduls');
    for (const x of brand.form.formen) {
      const b = T.bericht(eingabe(form({ art: 'brand', brand: { titel: x.id } })));
      assert.equal(b.brand.titel, x.id, `Form ${x.id} kommt im Modell an`); assert.match(b.deckblatt.titel, new RegExp('^' + x.id + ' vom '));
    }
    assert.ok(!T.BERICHTSARTEN.find(a => a.art === 'asbest').form, 'Asbestbericht ohne zweite Stufe');
  });

  await fall('Word: hervorgehobene Zellen fett auf grauem Grund, Legende direkt unter der Tabelle (ab 1.35.0)', async () => {
    const m = T.bericht(eingabe(form()));
    const mit = tab => { const x = JSON.parse(JSON.stringify(m)); x.abschnitte = [{ titel: '5. Befund', inhalt: [{ t: 'tab', caption: 'PAK', kopf: ['Probe', 'Wert'], zeilen: [['1', '8,0'], ['2', '200']], ...tab }] }]; return x; };
    const x = await wordXml(mit({ hervor: [[1, 1]], legende: 'Vergleichswert steht hier.' }));
    const zellen = x.match(/<w:tc>.*?<\/w:tc>/gs).filter(z => /<w:t[ >]/.test(z)), z = wert => zellen.find(c => c.includes(`>${wert}</w:t>`));
    assert.match(z('200'), /w:fill="D9D9D9"/); assert.match(z('200'), /<w:b\/>/);
    for (const w of ['8,0', '1', '2']) { assert.doesNotMatch(z(w), /w:fill/, w); assert.doesNotMatch(z(w), /<w:b\/>/, w); }
    assert.match(z('200'), /<w:keepNext\/>/, 'letzte Zeile bleibt bei der Legende'); assert.doesNotMatch(z('8,0'), /<w:keepNext\/>/);
    assert.match(x, /<\/w:tbl><w:p>(?:(?!<\/w:p>).)*Vergleichswert steht hier\./s, 'Legende direkt nach der Tabelle');
    assert.match(x.match(/<w:r>(?:(?!<\/w:r>).)*Vergleichswert steht hier\./s)[0], /<w:sz w:val="18"\/>/);
    const ohne = await wordXml(mit({}));
    assert.doesNotMatch(ohne, /D9D9D9/); assert.match(ohne, /<\/w:tbl><w:p><w:pPr>(?:(?!<w:t>).)*?<\/w:p>/s, 'ohne Legende Leerabsatz wie bisher');
  });

  await fall('bericht(): ohne art = art „asbest“ = Asbestmodul direkt', () => {
    const ohne = T.bericht(eingabe(form())), mit = T.bericht(eingabe(form({ art: 'asbest' }))), direkt = A.bericht(eingabe(form()));
    assert.deepEqual(mit, ohne); assert.deepEqual(direkt, ohne);
    assert.equal(ohne.deckblatt.titel, 'Untersuchungsbericht vom 27.10.2026'); assert.equal(ohne.kopf[0], ohne.deckblatt.titel);
  });

  await fall('bericht(): Berichtsart ohne Modul wirft – nie ein Asbestbericht stattdessen; Brand baut ohne Sperre „im Aufbau“', () => {
    assert.throws(() => T.bericht(eingabe(form({ art: 'pak' }))), /Berichtsart „pak“ gibt es in BerichtKit noch nicht/);
    const b = T.bericht(eingabe(form({ art: 'brand' })));
    assert.equal(b.deckblatt.titel, 'Sanierungsvorschlag vom 27.10.2026'); assert.ok(b.brand, 'Brandmodell');
    assert.ok(!b.sperren.some(x => /im Aufbau/.test(x)), 'Brand bereit – keine Sperre „noch im Aufbau“');
    assert.deepEqual(T.bericht(eingabe(form())).sperren, [], 'Asbestbericht ohne diese Sperre');
  });

  await fall('Fassade gibt die gemeinsamen Bausteine unverändert weiter', () => {
    for (const k of ['person', 'svVorschlag', 'projektSicht', 'probenSammeln', 'alsEntwurf', 'text', 'mitArtikel', 'raumAusschreiben', 'asbestBefund'])
      assert.equal(T[k], G[k], k);
  });

  await fall('Asbest Tabelle 1: Spaltenbreiten und Labor-Nr. ohne Umbruch stehen im Modell', () => {
    const tab = T.bericht(eingabe(form())).abschnitte[2].inhalt.find(x => x.t === 'tab');
    assert.deepEqual(tab.spalten, [950, 2080, 2240, 1850, 1950]); assert.equal(tab.spalten.reduce((a, b) => a + b), 9070);
    assert.deepEqual(tab.ohneUmbruch, [1]); assert.equal(tab.spalten.length, tab.kopf.length);
  });

  await fall('Word: Spalten aus dem Modell, sonst gleich breit; Unterüberschrift kursiv, nicht unterstrichen', async () => {
    const m = T.bericht(eingabe(form()));
    m.abschnitte.push({ titel: '5. Befund (Probe)', inhalt: [
      { t: 'h2', runs: ['5.1 Chlorid ', { gap: '[Raum]' }] },
      { t: 'tab', caption: 'Tabelle 2: Gleich breit', kopf: ['A', 'B', 'C'], zeilen: [['1-2', 'x', 'y']] },
      { t: 'tab', caption: 'Tabelle 3: Eigene Breiten', kopf: ['A', 'B'], spalten: [2000, 7070], zeilen: [['a', 'b']] },
      { t: 'p', runs: ['Schluss.'] },
    ] });
    const xml = await wordXml(m);
    const grids = [...xml.matchAll(/<w:tblGrid>([\s\S]*?)<\/w:tblGrid>/g)].map(g => [...g[1].matchAll(/w:w="(\d+)"/g)].map(x => +x[1]));
    assert.deepEqual(grids.slice(0, 3), [[950, 2080, 2240, 1850, 1950], [3023, 3023, 3024], [2000, 7070]]);
    const h2 = (xml.match(/<w:p\b[^>]*>(?:(?!<\/w:p>)[\s\S])*?5\.1 Chlorid[\s\S]*?<\/w:p>/) || [])[0];   // genau dieser Absatz
    assert.ok(h2, 'Unterüberschrift im Dokument');
    assert.match(h2, /<w:outlineLvl w:val="1"\/>/); assert.match(h2, /<w:keepNext\/>/); assert.match(h2, /<w:i\/>/);
    assert.doesNotMatch(h2, /<w:u /); assert.match(h2, /w:highlight w:val="yellow"/);   // Lücke bleibt gelb
    // Labor-Nr. (Tabelle 1, Spalte 2) mit geschütztem Bindestrich, sonst nirgends; „1-2“ in Tabelle 2 bleibt normaler Text
    const tabellen = xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/g), zellen = tab => tab.split('<w:tr>')[2].split('<w:tc>').slice(1);
    const z1 = zellen(tabellen[0]);
    assert.ok(z1[1].includes('<w:noBreakHyphen/>'), 'Labor-Nr. ohne Umbruch'); assert.ok(!z1.filter((_, i) => i !== 1).some(z => z.includes('noBreakHyphen')));
    assert.equal(xml.split('<w:noBreakHyphen/>').length - 1, 2, 'nur die Bindestriche der Labor-Nr. 999-2026-0000101');
    assert.match(zellen(tabellen[1])[0], />1-2<\/w:t>/);
  });

  await fall('Word: falsche Spaltenangaben fallen auf statt einer verschobenen Tabelle', async () => {
    const mit = tab => { const m = T.bericht(eingabe(form())); m.abschnitte[2].inhalt = [tab]; return m; };
    const tab = { t: 'tab', caption: 'Tabelle X', kopf: ['A', 'B'], zeilen: [['a', 'b']] };
    await assert.rejects(async () => wordXml(mit({ ...tab, spalten: [4000, 4000] })), /Tabelle X: spalten müssen 2 Breiten mit zusammen 9070/);
    await assert.rejects(async () => wordXml(mit({ ...tab, spalten: [9070] })), /spalten müssen 2 Breiten/);
    await assert.rejects(async () => wordXml(mit({ ...tab, zeilen: [['a', 'b', 'c']] })), /Zeile mit anderer Spaltenzahl/);
  });

  await fall('Lücke → Feld (bericht-luecken.js): jede Lücke, die der Asbestbericht schreiben kann, steht in der Tabelle', () => {
    const L = require('../bericht-luecken.js'), F = require('./daten/faelle.cjs').faelle;
    // aus dem Quelltext: { gap: '[…]' }, L(…, '…'), Deckblatt-Felder „[VN]“ usw. – Brandbericht kommt mit eigener Tabelle
    const quelle = ['bericht-gemeinsam.js', 'bericht-asbest.js', 'anlagen.js', 'bericht-docx.js'].map(d => fs.readFileSync(path.join(ROOT, d), 'utf8')).join('\n');
    const namen = new Set([...quelle.matchAll(/gap: '(\[[^'$]+\])'/g)].map(x => x[1]));
    for (const x of quelle.matchAll(/\bL\([^;]*?, '([^']+)'\)/g)) namen.add(`[${x[1]}]`);
    for (const k of ['VN', 'Risiko', 'Versicherer', 'Auftraggeber', 'Schadenort']) namen.add(`[${k}]`);   // deckblattFelder: [${k}]
    namen.add('[Foto fehlt: x.jpg]');
    assert.ok(namen.size >= 15, `Lücken gefunden (${namen.size})`);
    for (const g of namen) assert.ok(L.eintrag(g, 'asbest'), `Lücke ${g} fehlt in bericht-luecken.js`);
    // … und in den Beispielberichten
    for (const [name, f] of Object.entries(F)) for (const g of T.bericht({ ...f, cfg: B.cfg, mitarbeiter: B.mitarbeiter }).luecken) assert.ok(L.eintrag(g, 'asbest'), `${name}: ${g}`);
    const z = L.zuordnen(['[Labor]', '[KI-Wert]', '[Objekt]', '[Etwas Neues]'], 'asbest');
    assert.deepEqual(z.map(x => [x.feld, x.bekannt]), [['#fLabor', true], ['#probenListe input[data-art="ki"]', true], ['', true], ['', false]]);
    assert.equal(z[2].wo, 'in der Projektzentrale eintragen'); assert.equal(z[3].wo, 'in Word ausfüllen');
    assert.deepEqual([0, 1, 2, 13].map(L.zaehlerText), ['', '1 Stelle noch offen', '2 Stellen noch offen', '13 Stellen noch offen']);
    // Zähler/Rückfrage: fehlende Projektnummer setzt erst bericht-docx.js ein – offene() zählt sie mit, Modell unverändert
    const ohneNr = T.bericht({ ...eingabe(form()), pj: B.pj({ projektnummer: '' }) });
    assert.equal(ohneNr.deckblatt.projektnummer, ''); assert.ok(!ohneNr.luecken.includes('[Projektnummer]'));
    assert.equal(L.offene(ohneNr)[0], '[Projektnummer]'); assert.deepEqual(L.offene(T.bericht(eingabe(form()))), T.bericht(eingabe(form())).luecken);
    // [Foto fehlt: …] nur für Fotos, die im Bericht stehen und sich nicht lesen ließen (Vorschau bzw. beim Speichern)
    const mitFoto = T.bericht({ ...eingabe(form()), fotos: { P1: [{ datei: 'x.jpg' }] } });
    assert.deepEqual(L.offene(mitFoto, ['x.jpg', 'anderes.jpg']), [...mitFoto.luecken, '[Foto fehlt: x.jpg]']);
    assert.deepEqual(L.offene(mitFoto, []), mitFoto.luecken);
    assert.equal(L.zuordnen(['[Foto fehlt: x.jpg]'])[0].ziel, '#probenListe');
    // Jede Berichtsart mit Modul (auch im Aufbau, wegen der Vorschau) hat eine Tabelle (sonst hieße jede Lücke still „in Word ausfüllen“)
    for (const a of T.BERICHTSARTEN.filter(x => x.bereit || x.modul)) assert.ok(Array.isArray(L.FELDER[a.art]) && L.FELDER[a.art].length, `bericht-luecken.js: Tabelle für ${a.art}`);
    // Felder der Tabelle gibt es im Formular (ids aus index.html)
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    for (const e of L.FELDER.asbest) for (const id of `${e.feld || ''} ${e.ziel || ''}`.match(/#[\w-]+/g) || []) assert.ok(html.includes(`id="${id.slice(1)}"`), `${id} in index.html`);
  });

  console.log(`${n} Fälle bestanden.`);
})().catch(e => { console.error(e); process.exit(1); });
