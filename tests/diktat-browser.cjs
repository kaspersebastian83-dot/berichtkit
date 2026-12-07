// Diktat einfügen im Browser (ab 1.30.0): Knopf unter 5.1 holt die Zwischenablage, Dialog zeigt den aufgeräumten Text, „Einfügen“
// ersetzt die Vorbelegung, „Unten anhängen“/„Feld ersetzen“ bei eigenem Text, gesperrte Zwischenablage → Einfügefeld im Dialog,
// Strg+V im Feld fügt unverändert ein (ab 1.30.1), „> 100 µg/m²“ bleibt auch im Dialog. Erfundene Daten im privaten Dateisystem des Browsers (OPFS).
// node tests/diktat-browser.cjs   (Playwright wie die anderen Browser-Tests); DIKTAT_BILD=<datei.png> legt ein Bild des Dialogs ab
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYP[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
});
let n = 0; const ok = name => { n++; console.log('ok –', name); };
const v = JSON.parse(fs.readFileSync(path.join(__dirname, 'daten', 'labelkit-5.6.0-lager-Z1.json'), 'utf8')), meta = v._erzeugt; delete v._erzeugt;
const O = meta.ordner, NR = O.slice(0, 7);
const PJ = { format: 'mosaik-projekt', version: 1, projektnummer: NR, schadenort: 'Teststadt', objekt: 'Musterweg 9, 52000 Teststadt', nutzung: 'Wohnen',
  auftraggeber: 'Beispiel Versicherung AG, Versicherungsallee 1, 54321 Beispielstadt', schadendatum: '2026-08-08', schadenereignis: 'Küchenbrand',
  auftragsdatum: '2026-08-10', ortstermin: '2026-11-25', zustaendig: { kuerzel: 'Ka' } };
const CHAT = 'Gerne! Hier ist der Text im Gutachterstil:\n\n## Brandlast und Schadenbild\n\nDer Brand ereignete sich am **12.11.2026** in der Küche.\n\n### Küche\n* Rußablagerungen an *allen* Wänden\n* Leuchte geschmolzen\n\nWenn du möchtest, kann ich den Text kürzen.';
const SAUBER = 'Der Brand ereignete sich am 12.11.2026 in der Küche.\n## Küche\n- Rußablagerungen an allen Wänden\n- Leuchte geschmolzen';

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const context = await browser.newContext({ timezoneId: 'Europe/Berlin', ...(process.env.DIKTAT_BILD ? { viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 } : {}) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url.slice(0, -1) });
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
  const page = await context.newPage(); page.setDefaultTimeout(20000);
  const fehler = []; page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept());
  const schreib = (pfad, inhalt) => page.evaluate(async ([pfad, inhalt]) => {
    let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv', { create: true });
    const tt = pfad.split('/'); for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x, { create: true });
    const w = await (await d.getFileHandle(tt.at(-1), { create: true })).createWritable(); await w.write(inhalt); await w.close();
  }, [pfad, inhalt]);
  const lies = pfad => page.evaluate(async pfad => { let d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Archiv'); const tt = pfad.split('/');
    try { for (const x of tt.slice(0, -1)) d = await d.getDirectoryHandle(x); return await (await (await d.getFileHandle(tt.at(-1))).getFile()).text(); } catch (e) { return null; } }, pfad);
  const feld = id => page.evaluate(id => document.getElementById(id).value, id);
  const dialog = () => page.evaluate(() => ({ offen: document.getElementById('dlgDiktat').open, titel: document.getElementById('dkTitel').textContent,
    quelle: document.getElementById('dkQuelle').textContent, warn: document.getElementById('dkQuelle').classList.contains('warn'), roh: document.getElementById('dkRoh').value,
    ergebnis: document.getElementById('dkErgebnis').textContent, entfernt: document.getElementById('dkEntfernt').textContent,
    einfuegen: document.getElementById('dkEinfuegen').textContent, ersetzen: !document.getElementById('dkErsetzen').hidden }));
  const warteFeld = (id, wert) => page.waitForFunction(([id, wert]) => document.getElementById(id).value === wert, [id, wert]);
  const zwischenablage = t => page.evaluate(t => navigator.clipboard.writeText(t), t);
  try {
    await page.goto(url + 'index.html');
    await schreib('_Spektron-Mitarbeiter.json', JSON.stringify({ format: 'spektron-mitarbeiter', version: 1, personen: [{ ordnerKuerzel: 'Ka', appKuerzel: 'KA', name: 'Dr. Kai Test', aktiv: true }] }));
    await schreib('_Spektron-BerichtKit.json', JSON.stringify({ format: 'spektron-berichtkit', version: 1, labor: 'Eurofins Umwelt West GmbH', personen: { Ka: { rolle: 'sv', geschlecht: 'm' } } }));
    await schreib(`${O}/_Spektron/_Projekt.json`, JSON.stringify(PJ, null, 1));
    await schreib(`${O}/_Spektron/LabelKit/${NR}_Daten.json`, JSON.stringify(v, null, 1));
    for (const name of meta.laborauftraege) await schreib(`${O}/Laboraufträge/${name}`, 'xls');
    await page.goto(url + 'index.html#projekt=' + encodeURIComponent(O) + '&art=brand');
    await page.waitForFunction(n => S.dir && S.dir.name === n && !document.getElementById('app').hidden && !S.laedt && document.getElementById('vorschau').textContent.length > 200, O);
    await page.evaluate(() => { document.getElementById('karteBrandTexte').open = true; });
    assert.equal(await feld('fbSchadenbild'), 'Der Brand ereignete sich ');
    assert.equal(await page.locator('button.diktat-knopf:visible').count() >= 3, true, 'Knöpfe unter den sichtbaren Feldern');

    // ---------- 1: Zwischenablage → Dialog → Einfügen (Vorbelegung ersetzt), gemerkt und in der Vorschau ----------
    await zwischenablage(CHAT);
    await page.click('button.diktat-knopf[data-fuer="fbSchadenbild"]');
    await page.waitForFunction(() => document.getElementById('dlgDiktat').open);
    let d = await dialog();
    assert.equal(d.titel, 'Diktat einfügen – 5.1 Brandlast und Schadenbild');
    assert.equal(d.roh, CHAT); assert.equal(d.warn, false); assert.match(d.quelle, /Aus der Zwischenablage geholt/);
    assert.equal(d.ergebnis, SAUBER); assert.equal(d.einfuegen, 'Einfügen'); assert.equal(d.ersetzen, false);
    assert.match(d.entfernt, /Einleitung „Gerne!.*Überschrift „Brandlast und Schadenbild“.*Angebot am Ende/);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'dkEinfuegen', 'Fokus auf „Einfügen“');
    if (process.env.DIKTAT_BILD) await page.screenshot({ path: process.env.DIKTAT_BILD });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.getElementById('dlgDiktat').open);
    await warteFeld('fbSchadenbild', SAUBER);
    assert.equal(await page.evaluate(() => S.form.brand.schadenbild), SAUBER);
    await page.waitForFunction(() => /eingefügt – bitte gegenlesen/.test(document.getElementById('status').textContent));
    const vs = await page.evaluate(() => [...document.querySelectorAll('#vorschau p, #vorschau li, #vorschau h3, #vorschau h4')].map(x => x.textContent.trim()));
    assert.ok(vs.includes('Der Brand ereignete sich am 12.11.2026 in der Küche.') && vs.includes('Rußablagerungen an allen Wänden'), 'in der Vorschau');
    await page.waitForTimeout(1500);   // gemerkt wird kurz nach der Eingabe
    const z = JSON.parse(await lies(`${O}/_Spektron/BerichtKit/_BerichtKit.json`) || await lies(`${O}/_Spektron/_BerichtKit.json`) || '{}');
    assert.equal(z.form && z.form.brand && z.form.brand.schadenbild, SAUBER, 'in _BerichtKit.json gemerkt');
    ok('Zwischenablage → Dialog (links wie kopiert, rechts aufgeräumt) → „Einfügen“ ersetzt die Vorbelegung, Vorschau und _BerichtKit.json');

    // ---------- 2: eigener Text im Feld → „Unten anhängen“ / „Feld ersetzen“; Abbrechen ändert nichts ----------
    await zwischenablage('* Nachtrag: Flur leicht verrußt');
    await page.click('button.diktat-knopf[data-fuer="fbSchadenbild"]');
    await page.waitForFunction(() => document.getElementById('dlgDiktat').open);
    d = await dialog(); assert.equal(d.einfuegen, 'Unten anhängen'); assert.equal(d.ersetzen, true); assert.equal(d.ergebnis, '- Nachtrag: Flur leicht verrußt');
    await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.getElementById('dlgDiktat').open);
    assert.equal(await feld('fbSchadenbild'), SAUBER, 'Abbrechen ändert nichts');
    await page.click('button.diktat-knopf[data-fuer="fbSchadenbild"]'); await page.waitForFunction(() => document.getElementById('dlgDiktat').open);
    await page.click('#dkEinfuegen'); await page.waitForFunction(() => !document.getElementById('dlgDiktat').open);
    await warteFeld('fbSchadenbild', SAUBER + '\n- Nachtrag: Flur leicht verrußt');
    await page.click('button.diktat-knopf[data-fuer="fbSchadenbild"]'); await page.waitForFunction(() => document.getElementById('dlgDiktat').open);
    await page.click('#dkErsetzen'); await page.waitForFunction(() => !document.getElementById('dlgDiktat').open);
    await warteFeld('fbSchadenbild', '- Nachtrag: Flur leicht verrußt');
    assert.equal(await page.evaluate(() => S.form.brand.schadenbild), '- Nachtrag: Flur leicht verrußt');
    ok('eigener Text: „Unten anhängen“ und „Feld ersetzen“; Esc ändert nichts');

    // ---------- 3: Zwischenablage gesperrt (Terminalserver) → leeres Einfügefeld im Dialog ----------
    await page.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new DOMException('gesperrt', 'NotAllowedError')); });
    await page.click('button.diktat-knopf[data-fuer="fbZusatz"]'); await page.waitForFunction(() => document.getElementById('dlgDiktat').open);
    d = await dialog();
    assert.equal(d.warn, true); assert.match(d.quelle, /ließ sich nicht lesen \(nicht erlaubt, z\. B\. am Terminalserver\).*Strg\+V/);
    assert.equal(d.roh, ''); assert.equal(await page.evaluate(() => document.activeElement.id), 'dkRoh', 'Fokus im Einfügefeld');
    assert.equal(await page.evaluate(() => document.getElementById('dkEinfuegen').disabled), true, 'ohne Text kein Einfügen');
    await page.fill('#dkRoh', '# Hinweis\n**Achtung:** TRGS 524 beachten.');
    d = await dialog(); assert.equal(d.ergebnis, '## Hinweis\nAchtung: TRGS 524 beachten.');
    await page.click('#dkEinfuegen'); await page.waitForFunction(() => !document.getElementById('dlgDiktat').open);
    await warteFeld('fbZusatz', '## Hinweis\nAchtung: TRGS 524 beachten.');
    assert.equal(await page.evaluate(() => S.form.brand.zusatz), '## Hinweis\nAchtung: TRGS 524 beachten.');
    ok('Zwischenablage gesperrt: Hinweis, Fokus im Einfügefeld, Strg+V-Text aufgeräumt ins Feld (7. Zusatz)');

    // ---------- 4: Rückmeldung zu #47 – „> 100 µg/m²“ bleibt im Dialog, Strg+V im Feld fügt unverändert ein ----------
    const GROESSER = '> 100 µg/m² PAK an der Decke\n* > 10 µg/cm² Chlorid im Flur';
    await page.evaluate(() => { navigator.clipboard.readText = Clipboard.prototype.readText.bind(navigator.clipboard); });
    await zwischenablage(GROESSER);
    await page.click('button.diktat-knopf[data-fuer="fbZusatz"]'); await page.waitForFunction(() => document.getElementById('dlgDiktat').open);
    d = await dialog(); assert.equal(d.roh, GROESSER); assert.equal(d.ergebnis, '> 100 µg/m² PAK an der Decke\n- > 10 µg/cm² Chlorid im Flur', 'Größerzeichen bleibt im Dialog');
    await page.click('#dkErsetzen'); await page.waitForFunction(() => !document.getElementById('dlgDiktat').open);
    await warteFeld('fbZusatz', '> 100 µg/m² PAK an der Decke\n- > 10 µg/cm² Chlorid im Flur');
    // echtes Strg+V aus der Zwischenablage: genau der kopierte Text, auch mit Markdown
    const KOPIE = '> 100 µg/m²\n**fett** und # Raute\n* Stern';
    await zwischenablage(KOPIE);
    await page.evaluate(() => { const ta = document.getElementById('fbSanGebaeude'); ta.closest('[hidden]') && ta.closest('[hidden]').removeAttribute('hidden'); ta.value = ''; ta.focus(); });
    await page.keyboard.press('Control+V');
    await warteFeld('fbSanGebaeude', KOPIE);
    assert.equal(await page.evaluate(() => S.form.brand.sanGebaeude), KOPIE, 'unverändert gemerkt');
    // auch ein Einfügen-Ereignis wird nicht abgefangen
    const abgefangen = await page.evaluate(t => { const ta = document.getElementById('fbSchadenbild'); ta.focus();
      const dt = new DataTransfer(); dt.setData('text/plain', t); const e = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      ta.dispatchEvent(e); return e.defaultPrevented; }, CHAT);
    assert.equal(abgefangen, false);
    ok('„> 100 µg/m²“ bleibt im Dialog; Strg+V im Feld fügt genau den kopierten Text ein (kein Aufräumen)');

    assert.deepEqual(fehler, [], 'keine Skriptfehler');
    console.log(`\n${n} Prüfungen bestanden.`);
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { await browser.close(); server.close(); }
})();
