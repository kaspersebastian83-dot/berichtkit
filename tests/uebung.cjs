// Kennzeile „ÜBUNG – kein echtes Gutachten“ (1.29.2, Spektron-Tour, PR C) – node tests/uebung.cjs
// 1  _Projekt.json uebung: true → Kennzeile vor allen anderen, Brand- und Asbestbericht; sonst ist das Modell unverändert
//    (Dateiname, Lücken, Sperren, Hinweise, Text) – nur genau `true` zählt.
// 2  alsEntwurf: „ÜBUNG“ bleibt vorn, dann „ENTWURF“, dann „Vorläufig“; Dateiname wie ohne Übung.
// 3  Word mit Übung: Kennzeile (rot, fett) auf dem Deckblatt über dem Titel und in der zweiten Kopfzeile jeder Folgeseite;
//    ab 1.38.1 steht zwischen Logo und Text genau eine Leerzeile, die Kennzeile bekommt eine eigene Zeile darunter (Seitenaufteilung
//    bleibt, der Textbeginn ist fest). Mit LibreOffice (soffice) zusätzlich: gleiche Seitenzahl.
// 4  Ohne Übung (Feld fehlt, false, 'true', 1): Word byte-gleich mit BerichtKit 1.29.1 aus der Git-Historie (ohne Zeitstempel;
//    ab 1.31.0 ohne die DIN-5008-Schreibweise, optionen.din = false; ab 1.38.1 bis auf die zweite Leerzeile im Kopf der Folgeseiten) –
//    alle Beispielberichte (Asbest und Brand), auch als Entwurf.
// Nur erfundene Daten (tests/daten).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm'), zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..'), ALT_COMMIT = 'b03d583';   // BerichtKit 1.29.1 (main vor diesem Zweig)
const T = require('../bericht-text.js'), W = require('../bericht-docx.js'), B = require('./daten/beispiel.cjs');
const ASBEST = require('./daten/faelle.cjs').faelle, BRAND = require('./daten/brand.cjs').faelle;
const FAELLE = [...Object.entries(ASBEST).map(([n, f]) => ['asbest ' + n, f]), ...Object.entries(BRAND).map(([n, f]) => ['brand ' + n, f])];
const UEB = { art: 'uebung', text: 'ÜBUNG – kein echtes Gutachten' };
let n = 0; const ok = name => { n++; console.log('ok –', name); };

/* docx-Bibliothek je Datei frisch laden: sie zählt Bild-IDs (wp:docPr) über alle Dateien eines Laufs hoch */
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
const wortlaut = tt => Object.keys(tt).sort().map(k => k + '\n' + ohneZeit(tt[k])).join('\n');
const word = async (Wm, m, opt) => { const D = frischesDocx(); const buf = await D.Packer.toBuffer(Wm.erstellen(D, m, bilder, opt)); return { buf, tt: teile(buf) }; };

const modell = (Tm, f, pjExtra) => {
  const m0 = Tm.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...f, pj: { ...f.pj, ...pjExtra } });
  return f.entwurf || m0.sperren.length ? Tm.alsEntwurf(m0) : m0;
};
const ohneKenn = m => JSON.stringify({ ...m, kennzeilen: null });

(async () => {
  /* ---------- 1 + 2: Modell ---------- */
  for (const [name, f] of FAELLE) {
    const ohne = modell(T, f, {}), mit = modell(T, f, { uebung: true });
    for (const anders of [false, 'true', 1, 'ja', null, {}]) assert.equal(JSON.stringify(modell(T, f, { uebung: anders })), JSON.stringify(ohne), `${name}: uebung ${JSON.stringify(anders)} wirkt wie ohne`);
    assert.deepEqual(mit.kennzeilen[0], UEB, `${name}: ÜBUNG zuerst`);
    assert.deepEqual(mit.kennzeilen.slice(1), ohne.kennzeilen, `${name}: übrige Kennzeilen unverändert dahinter`);
    assert.equal(ohneKenn(mit), ohneKenn(ohne), `${name}: sonst alles gleich (Dateiname, Lücken, Sperren, Hinweise, Text)`);
    assert.equal(mit.dateiname, ohne.dateiname);
    assert.ok(!/UEBUNG|ÜBUNG/i.test(mit.dateiname), `${name}: kein ÜBUNG im Dateinamen`);
  }
  ok(`Modell: uebung: true → „${UEB.text}“ vor den übrigen, sonst unverändert; andere Werte zählen nicht (${FAELLE.length} Beispielberichte, Asbest + Brand)`);

  const dv = modell(T, ASBEST.D_ENTWURF_vorlaeufig, { uebung: true });
  assert.deepEqual(dv.kennzeilen.map(k => k.art), ['uebung', 'entwurf', 'vorlaeufig']);
  assert.match(dv.dateiname, /^1\._Mitteilung_99\.9001_ENTWURF\.docx$/);
  const roh = T.bericht({ cfg: B.cfg, mitarbeiter: B.mitarbeiter, ...BRAND.BR1_voll_Versicherung, pj: { ...BRAND.BR1_voll_Versicherung.pj, uebung: true } });
  assert.deepEqual(T.alsEntwurf(roh).kennzeilen.map(k => k.art), ['uebung', 'entwurf'], 'Brand, gesperrt heruntergeladen: ÜBUNG vor ENTWURF');
  assert.deepEqual(T.alsEntwurf({ dateiname: 'x.docx', kennzeilen: [{ art: 'vorlaeufig', text: 'V' }] }).kennzeilen.map(k => k.art), ['entwurf', 'vorlaeufig'], 'ohne Übung wie bisher');
  ok('alsEntwurf: ÜBUNG · ENTWURF · Vorläufig (alle drei zusammen); ohne Übung ENTWURF zuerst wie bisher');

  /* ---------- 3: Word mit Übung ---------- */
  const proben = [['asbest A', ASBEST.A_positiv_eine_Probe], ['asbest D (Entwurf + Vorläufig)', ASBEST.D_ENTWURF_vorlaeufig],
    ['brand BR1', BRAND.BR1_voll_Versicherung], ['brand BR4 (Vorläufig)', BRAND.BR4_Gewerbe_Teilnehmerliste_ENTWURF]];
  const soffice = (() => { try { execFileSync('soffice', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-uebung-'));
  const absaetzeVon = xml => xml.split(/<w:p[ >]/).slice(1), leer = p => !/<w:t(?: [^>]*)?>[^<]|<w:drawing|PAGE/.test(p);
  for (const [name, f] of proben) {
    const ohne = await word(W, modell(T, f, {})), mit = await word(W, modell(T, f, { uebung: true }));
    const doc = mit.tt['word/document.xml'];
    const iUeb = doc.indexOf(UEB.text), iTitel = doc.indexOf('vom 27.10.2026');
    assert.ok(iUeb > 0 && iUeb < iTitel, `${name}: Kennzeile auf dem Deckblatt über dem Titel`);
    assert.equal(doc.split(UEB.text).length - 1, 1, `${name}: im Text genau einmal (Deckblatt)`);
    const lauf = doc.slice(doc.lastIndexOf('<w:r>', iUeb), iUeb);
    assert.match(lauf, /<w:b\/>/, `${name}: fett`); assert.match(lauf, /<w:color w:val="C00000"\/>/, `${name}: rot wie ENTWURF`);
    const koepfe = Object.keys(mit.tt).filter(k => /^word\/header\d+\.xml$/.test(k));
    const folge = koepfe.filter(k => mit.tt[k].includes('PAGE'));
    assert.ok(folge.length >= 1, `${name}: Folgeseiten-Kopf gefunden`);
    for (const k of koepfe) {
      const absaetze = absaetzeVon(mit.tt[k]), vorher = absaetzeVon(ohne.tt[k]);
      if (folge.includes(k)) {
        const hatte = modell(T, f, {}).kennzeilen.length > 0;
        assert.equal(absaetze.length, vorher.length + (hatte ? 0 : 1), `${name} ${k}: Kennzeile in eigener Zeile, sonst gleich viele Absätze im Kopf`);
        for (const [was, a] of [['mit Übung', absaetze], ['ohne Übung', vorher]]) {
          assert.deepEqual(a.map(leer).map((x, i) => x ? i : -1).filter(i => i >= 0), [1], `${name} ${k} ${was}: genau eine Leerzeile, direkt unter dem Logo`);
          assert.equal(a.length + (hatte || was === 'mit Übung' ? 0 : 1), 7, `${name} ${k} ${was}: Logo, Leerzeile, (Kennzeile,) vier Kopfzeilen`);
        }
        assert.ok(absaetze[2].includes(UEB.text), `${name} ${k}: Kennzeile in der dritten Zeile des Folgekopfs (nach Seitenzahl und Leerzeile)`);
        assert.match(absaetze[2], /<w:color w:val="C00000"\/>/);
      } else {
        assert.equal(mit.tt[k], ohne.tt[k], `${name} ${k}: Deckblatt-Kopf (Adresse) gleich`);
        assert.ok(!mit.tt[k].includes(UEB.text), `${name} ${k}: Deckblatt-Kopf (Adresse) ohne Kennzeile`);
      }
    }
    // alles andere gleich: ohne die Kennzeilen-Absätze ist der Text derselbe; einziger Unterschied, wenn vorher keine Kennzeile
    // da war: der Titel rückt an die Stelle der Kennzeile (Abstand davor 2760 → 0, wie bei „ENTWURF“ seit 1.x)
    const KENN = [UEB.text, 'ENTWURF – nicht versenden', 'Vorläufig – beruht'];
    const ohneKennAbsaetze = xml => xml.split(/(?=<w:p[ >])/).filter(p => !KENN.some(t => p.includes(t))).join('');
    const docOhne = ohne.tt['word/document.xml'], hatteKenn = KENN.some(t => docOhne.includes(t));
    const erwartet = ohneKennAbsaetze(hatteKenn ? docOhne : docOhne.replace('w:before="2760"', 'w:before="0"'));
    assert.equal(ohneKennAbsaetze(doc), erwartet, `${name}: übriger Text des Word gleich`);
    if (soffice) {
      const seiten = buf => { const d = fs.mkdtempSync(path.join(TMP, 'x')); fs.writeFileSync(path.join(d, 'b.docx'), buf);
        execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', d, path.join(d, 'b.docx')], { stdio: 'ignore', env: { ...process.env, HOME: d } });
        const pdf = fs.readFileSync(path.join(d, 'b.pdf'), 'latin1'); return (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length; };
      const a = seiten(ohne.buf), b = seiten(mit.buf);
      assert.ok(a > 0); assert.equal(b, a, `${name}: Seitenzahl gleich (${a})`);
    }
  }
  ok(`Word mit Übung: rot und fett auf dem Deckblatt über dem Titel und in jeder Folgekopfzeile, dort genau eine Leerzeile unter dem Logo${soffice ? ', Seitenzahl gleich (LibreOffice)' : ' (Seitenzahl: LibreOffice fehlt, nicht geprüft)'}`);

  /* ---------- 4: ohne Übung byte-gleich mit 1.29.1 ---------- */
  const ALT = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-1.29.1-'));
  try { execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${ALT_COMMIT} | tar -x -C "${ALT}"`], { stdio: ['ignore', 'ignore', 'pipe'] }); }
  catch (e) { throw new Error(`BerichtKit 1.29.1 (${ALT_COMMIT}) nicht in der Git-Historie – mit fetch-depth: 0 auschecken`); }
  assert.match(fs.readFileSync(path.join(ALT, 'app.js'), 'utf8'), /APP_VERSION = '1\.29\.1'/, 'BerichtKit 1.29.1 aus der Git-Historie');
  const Talt = require(path.join(ALT, 'bericht-text.js')), Walt = require(path.join(ALT, 'bericht-docx.js'));
  let z = 0;
  // ab 1.38.1 gewollt anders: Im Kopf der Folgeseiten steht ohne Kennzeile nur noch eine Leerzeile zwischen Logo und Text (vorher zwei)
  const eineLeerzeile = tt => Object.fromEntries(Object.entries(tt).map(([k, x]) => [k, /^word\/header\d+\.xml$/.test(k) && x.includes('PAGE')
    ? x.replace(/(<w:p>(?:(?!<\/w:p>).)*<w:t[^>]*(?:\/>|><\/w:t>)(?:(?!<\/w:p>).)*<\/w:p>)\1/s, '$1') : x]));
  // ab 1.35.0 gewollt anders: Ergebnistabellen Chlorid/PAK ohne „Einordnung“ (brand-golden, brand.cjs) – ab 1.37.0 vorbelegt an – hier alle ohne sie verglichen
  const ohneTab = f => (f.form.brand ? { ...f, form: { ...f.form, brand: { ...f.form.brand, tabellen: false } } } : f);
  for (const [name, f] of FAELLE.map(([k, x]) => [k, ohneTab(x)])) for (const extra of [{}, { uebung: false }, { uebung: 'true' }]) {
    // ab 1.31.0 setzt BerichtKit die Schreibweise nach DIN 5008 (tests/din5008.cjs) – hier ohne sie verglichen (optionen.din = false)
    const alt = await word(Walt, modell(Talt, f, {})), neu = await word(W, modell(T, f, extra), { din: false });
    assert.equal(wortlaut(neu.tt), wortlaut(eineLeerzeile(alt.tt)), `${name} ${JSON.stringify(extra)}: Word wie 1.29.1`);
    // als Entwurf heruntergeladen (gesperrt) ebenso
    const altE = await word(Walt, Talt.alsEntwurf(modell(Talt, f, {}))), neuE = await word(W, T.alsEntwurf(modell(T, f, extra)), { din: false });
    assert.equal(wortlaut(neuE.tt), wortlaut(eineLeerzeile(altE.tt)), `${name} ${JSON.stringify(extra)}: Entwurf wie 1.29.1`);
    z += 2;
  }
  ok(`Ohne Übung: ${z} Word-Dateien (${FAELLE.length} Beispielberichte × fehlt/false/'true' × normal/Entwurf) byte-gleich mit BerichtKit 1.29.1 (ohne Zeitstempel; Brandberichte ohne Ergebnistabellen; Kopf der Folgeseiten mit einer statt zwei Leerzeilen)`);

  /* Vorschau: Kennzeile rot wie „ENTWURF“ */
  assert.match(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), /\.blatt \.kenn \.entwurf,\.blatt \.kenn \.uebung\{color:#c00000\}/);
  ok('Vorschau: .kenn .uebung rot wie .entwurf');
  console.log(`Übung: ${n} Prüfungen bestanden`);
})().catch(e => { console.error(e); process.exit(1); });
