// Schreibweise nach DIN 5008 in der Word-Datei (ab 1.31.0) – node tests/din5008.cjs
// 1  dinText: Bis-Strich, Gedankenstrich, Anführungszeichen, geschützte Leerzeichen; Nummern, Normen mit Datum und Labor-Nr. bleiben.
// 2  Word (alle Beispielberichte, Asbest und Brand, auch als Entwurf): Kopf der Folgeseiten, Deckblatt-Kopf und Kommentare
//    byte-gleich wie ohne DIN-Schreibweise; im Text ändern sich nur Leerzeichen, Striche und Anführungszeichen (gleicher Wortlaut);
//    Lücken unverändert; Sprache Deutsch und automatische Silbentrennung eingeschaltet; Telefon im Deckblatt-Kopf „02405 41848-0“.
// 3  Zwischentitel aus dem Freitext (Räume, „## …“) erscheinen nicht mehr als eigene Abschnitte im Navigationsbereich von Word.
// Nur erfundene Daten (tests/daten).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), zlib = require('node:zlib');
const ROOT = path.join(__dirname, '..');
const T = require('../bericht-text.js'), W = require('../bericht-docx.js'), B = require('./daten/beispiel.cjs');
const ASBEST = require('./daten/faelle.cjs').faelle, BRAND = require('./daten/brand.cjs').faelle;
const FAELLE = [...Object.entries(ASBEST).map(([n, f]) => ['asbest ' + n, f]), ...Object.entries(BRAND).map(([n, f]) => ['brand ' + n, f])];
let n = 0; const ok = name => { n++; console.log('ok –', name); };
const NB = ' ';

/* ---------- 1: dinText ---------- */
const F = W.dinText;
const faelle = [
  ['Chrysotil, 5 - 20 %', `Chrysotil, 5${NB}– 20${NB}%`],
  ['5–10 µg/cm²', `5${NB}– 10${NB}µg/cm²`],
  ['5 -20 µg/m²', `5${NB}– 20${NB}µg/m²`],
  ['wie z. B. Kunststoffe', `wie z.${NB}B. Kunststoffe`],
  ['i. d. R. reicht', `i.${NB}d.${NB}R. reicht`],
  ['bei 50 °C konditioniert', `bei 50${NB}°C konditioniert`],
  ['Abb. 1: Küche', `Abb.${NB}1: Küche`],
  ['gemäß VDI 3866 Blatt 5', `gemäß VDI${NB}3866 Blatt${NB}5`],
  ['VdS 2357:2014-06', `VdS${NB}2357:2014-06`],
  ['ca. 10 µg/m²', `ca.${NB}10${NB}µg/m²`],
  ['< 0,5', `<${NB}0,5`],
  ['Probe 9 (12,3 mg/kg)', `Probe${NB}9 (12,3${NB}mg/kg)`],
  ['Fliesenkleber - asbesthaltig', `Fliesenkleber${NB}– asbesthaltig`],
  ['Material "Fliesenkleber"', 'Material „Fliesenkleber“'],
  ['Material “Fliesenkleber”', 'Material „Fliesenkleber“'],
  ['Am  12.10.2026 ', 'Am 12.10.2026 '],
  [' kam es in dem Wohngebäude ', ' kam es in dem Wohngebäude '],
];
for (const [ein, aus] of faelle) assert.equal(F(ein), aus, JSON.stringify(ein));
// bleibt, wie es ist
for (const x of ['AR-999-2026-000101-01', '999-2026-0001101', '16 EPA-PAK', '2 gelbe Gläschen', '12.10.2026', '08:30 Uhr'.replace(' ', NB),
  'EG-KIZ-01', 'Herr Muster (VN)', '–', '-', 'Raum 2 (Flur)', 'im Mai 2026 ein', '„Fliesenkleber“']) assert.equal(F(x), x, JSON.stringify(x));
assert.equal(F('08:30 Uhr'), `08:30${NB}Uhr`);
assert.equal(F(F('Chrysotil, 5 - 20 % z. B. 50 °C')), F('Chrysotil, 5 - 20 % z. B. 50 °C'), 'zweimal angewandt wie einmal');
ok(`dinText: ${faelle.length} Schreibweisen nach DIN 5008, Nummern/Normen/Labor-Nr. unverändert, zweimal wie einmal`);

/* ---------- 2: Word ---------- */
const DOCX = fs.readFileSync(path.join(ROOT, 'vendor/docx.iife.js'), 'utf8');
const frischesDocx = () => vm.runInThisContext('(function(){' + DOCX + '\n;return docx;})()');
const bilder = { logoSvg: fs.readFileSync(path.join(ROOT, 'assets/logo-schiffers.svg')), logoPng: fs.readFileSync(path.join(ROOT, 'assets/logo-schiffers.png')), sig: {}, fotos: {} };
function teile(buf) {
  const out = {}, eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); let p = buf.readUInt32LE(eocd + 16);
  for (let i = 0, k = buf.readUInt16LE(eocd + 10); i < k; i++) {
    const methode = buf.readUInt16LE(p + 10), groesse = buf.readUInt32LE(p + 20), lName = buf.readUInt16LE(p + 28), ofs = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + lName);
    const start = ofs + 30 + buf.readUInt16LE(ofs + 26) + buf.readUInt16LE(ofs + 28), daten = buf.subarray(start, start + groesse);
    out[name] = (methode === 8 ? zlib.inflateRawSync(daten) : daten).toString('utf8');
    p += 46 + lName + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}
const ohneZeit = t => t.replace(/<dcterms:(created|modified)[^>]*>[^<]*<\/dcterms:\1>/g, '').replace(/w:date="[^"]*"/g, 'w:date=""');
const word = async (m, opt) => { const D = frischesDocx(); return teile(await D.Packer.toBuffer(W.erstellen(D, m, bilder, opt))); };
const modell = f => { const m0 = T.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...f }); return f.entwurf || m0.sperren.length ? T.alsEntwurf(m0) : m0; };
const text = xml => (xml.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('')
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// Wortlaut ohne Typografie: Leerzeichen, Striche und Anführungszeichen vereinheitlicht
const wortlaut = s => s.replace(/[ \s]+/g, '').replace(/[–-]/g, '-').replace(/[„“”"]/g, '"');
const gelb = xml => (xml.match(/<w:r>(?:(?!<\/w:r>).)*?<w:highlight w:val="yellow"\/>(?:(?!<\/w:r>).)*?<\/w:r>/gs) || []).map(text);
const deckblatt = xml => xml.slice(0, xml.indexOf('<w:sectPr'));
let z = 0, geaendert = 0;
(async () => {
  for (const [name, f] of FAELLE) for (const entwurf of [false, true]) {
    const m = entwurf ? T.alsEntwurf(modell(f)) : modell(f);
    const mit = await word(m), ohne = await word(m, { din: false });
    assert.deepEqual(Object.keys(mit).sort(), Object.keys(ohne).sort(), `${name}: gleiche Teile`);
    // Kopfzeilen unverändert – bis auf die Telefonnummer im Kopf des Deckblatts (DIN 5008: „02405 41848-0“)
    const tel = x => x.replace('Tel: 02405 41848-0', 'Tel: 02405-418 480');
    for (const k of Object.keys(mit).filter(k => /^word\/(header\d*|comments|footer\d*|numbering)\.xml$/.test(k)))
      assert.equal(tel(ohneZeit(mit[k])), ohneZeit(ohne[k]), `${name}: ${k} unverändert`);
    assert.equal(Object.keys(mit).filter(k => /^word\/header\d*\.xml$/.test(k) && mit[k].includes('Tel: 02405 41848-0')).length, 1, `${name}: Telefon nach DIN im Deckblatt-Kopf`);
    assert.ok(!Object.values(mit).some(x => x.includes('02405-418 480')), `${name}: alte Schreibweise der Telefonnummer nirgends mehr`);
    const d = mit['word/document.xml'], d0 = ohne['word/document.xml'];
    assert.equal(deckblatt(d), deckblatt(d0), `${name}: Deckblatt unverändert`);
    // gleicher Wortlaut bis Ort/Datum (danach ab 1.31.0 das Anlagenverzeichnis ohne Nummern, siehe 4)
    const bisOrt = x => x.slice(0, x.lastIndexOf('Würselen, '));
    assert.equal(wortlaut(bisOrt(text(d))), wortlaut(bisOrt(text(d0))), `${name}: gleicher Wortlaut`);
    assert.deepEqual(gelb(d), gelb(d0), `${name}: Lücken unverändert`);
    assert.ok(!/ - \d|\d - /.test(text(d)), `${name}: kein „5 - 20“ mehr`);
    if (d !== d0) geaendert++;
    assert.match(mit['word/styles.xml'], /<w:lang w:val="de-DE"\/>/, `${name}: Sprache Deutsch`);
    assert.match(mit['word/settings.xml'], /<w:autoHyphenation\/>|<w:autoHyphenation w:val="(true|1|on)"\/>/, `${name}: Silbentrennung`);
    assert.ok(!/w:lang/.test(ohne['word/styles.xml']) && !/autoHyphenation/.test(ohne['word/settings.xml']), `${name}: ohne DIN wie bisher`);
    z++;
  }
  assert.ok(geaendert >= FAELLE.length, 'die Beispielberichte enthalten Stellen, die sich ändern');
  ok(`Word: ${z} Dateien – Kopf, Deckblatt, Kommentare und Lücken unverändert, gleicher Wortlaut, Sprache Deutsch, Silbentrennung an`);

  const br1 = text((await word(modell(BRAND.BR1_voll_Versicherung)))['word/document.xml']);
  for (const s of [`Chrysotil, 5${NB}– 20${NB}%`, `z.${NB}B.`, `50${NB}°C`, `Abb.${NB}1:`, `VDI${NB}3866`]) assert.ok(br1.includes(s), `BR1 enthält ${JSON.stringify(s)}`);
  ok('Brandbericht BR1: „5 – 20 %“, „z. B.“, „50 °C“, „Abb. 1“, „VDI 3866“ mit geschützten Leerzeichen');

  /* ---------- 3: Zwischentitel aus dem Freitext nicht im Navigationsbereich ---------- */
  const m1 = modell(BRAND.BR1_voll_Versicherung), x1 = (await word(m1))['word/document.xml'], x0 = (await word(m1, { din: false }))['word/document.xml'];
  assert.ok(m1.abschnitte.some(a => a.inhalt.some(x => x.t === 'h2' && x.stufe === 2)), 'BR1 hat Zwischentitel (Räume)');
  assert.equal((x1.match(/<w:outlineLvl w:val="2"\/>/g) || []).length, 0, 'Zwischentitel ohne Gliederungsebene');
  assert.ok((x0.match(/<w:outlineLvl w:val="2"\/>/g) || []).length > 0, 'bis 1.30.1 mit Gliederungsebene');
  assert.equal((x1.match(/<w:outlineLvl w:val="[01]"\/>/g) || []).length, (x0.match(/<w:outlineLvl w:val="[01]"\/>/g) || []).length, '„1. …“ und „5.1 …“ bleiben in der Navigation');
  assert.match(x1, /<w:outlineLvl w:val="1"\/><\/w:pPr><w:r><w:rPr>(?:(?!<\/w:r>).)*<w:t xml:space="preserve">5\.1 /s, '„5.1 …“ Ebene 2 der Navigation');
  ok('Navigation in Word: nur die nummerierten Überschriften (1., 5.1 …), nicht mehr jeder Raum');
  console.log(`DIN 5008: ${n} Prüfungen bestanden`);
})().catch(e => { console.error(e); process.exit(1); });
