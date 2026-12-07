// Diktat einfügen (ab 1.30.0): Text aus ChatGPT aufräumen und ins Freitextfeld setzen (node tests/diktat.cjs) – ohne Browser.
// Ergebnis muss die Schreibweise der Freitextfelder treffen: geprüft auch über freitext() (Absatz, Aufzählung, Zwischentitel).
const assert = require('node:assert/strict');
const D = require('../diktat.js'), G = require('../bericht-gemeinsam.js'), BR = require('../bericht-brand.js');
let n = 0; const ok = name => { n++; console.log('ok –', name); };
const VB = BR.SCHADENBILD_START;

// ---------- 1: typische Antwort von ChatGPT (Kopieren-Knopf liefert Markdown) ----------
const CHAT = [
  'Gerne! Hier ist der Text im Gutachterstil:', '',
  '## Brandlast und Schadenbild', '',
  'Der Brand ereignete sich am **12.11.2026** in der Küche im Erdgeschoss. 🔥', '',
  '### Küche (Brandraum)',
  '* Starke Rußablagerungen an *allen* Wandflächen',
  '* Deckenverkleidung thermisch beschädigt',
  '  - Kunststoffleuchte geschmolzen', '',
  '**Flur:**', '',
  'Leichte Rußbeaufschlagung, siehe [Foto](https://example.org/1).', '',
  '---', '',
  'Wenn du möchtest, kann ich den Text noch kürzen oder um Sanierungsmaßnahmen ergänzen.'].join('\n');
let r = D.aufraeumen(CHAT);
assert.equal(r.text, [
  'Der Brand ereignete sich am 12.11.2026 in der Küche im Erdgeschoss.',
  '## Küche (Brandraum)',
  '- Starke Rußablagerungen an allen Wandflächen',
  '- Deckenverkleidung thermisch beschädigt',
  '- Kunststoffleuchte geschmolzen',
  '## Flur',
  'Leichte Rußbeaufschlagung, siehe Foto.'].join('\n'));
assert.deepEqual(r.entfernt.map(x => x.split(' „')[0]), ['Einleitung', 'Überschrift', 'Angebot am Ende']);
assert.ok(r.geaendert);
const bl = G.freitext(r.text);
assert.deepEqual(bl.map(b => b.t), ['p', 'h2', 'li', 'li', 'li', 'h2', 'p'], 'Schreibweise der Freitextfelder');
ok('ChatGPT-Antwort: Markdown, Begrüßung, Abschnittsüberschrift und Angebot weg; Absätze, Aufzählung, Zwischentitel bleiben');

// ---------- 2: Text, der schon passt, bleibt (auch [Lücke], „1.“, Zeilenenden \r\n, geschütztes Leerzeichen) ----------
r = D.aufraeumen('Die Küche war stark verrußt.\r\n\r\n1. Decke\r\nDas Datum ist [Datum ergänzen]. ');
assert.equal(r.text, 'Die Küche war stark verrußt.\n1. Decke\nDas Datum ist [Datum ergänzen].');
assert.deepEqual(r.entfernt, []); assert.equal(r.geaendert, false);
// Gutachten-Sätze, die wie eine Begrüßung/ein Angebot anfangen, bleiben (kein „:“/„!“ am Ende, nur ein Absatz)
assert.equal(D.aufraeumen('Natürlich belüftete Räume waren nicht betroffen.\nKlar erkennbar war die Brandausbreitung.').text, 'Natürlich belüftete Räume waren nicht betroffen.\nKlar erkennbar war die Brandausbreitung.');
// Review #47: „Wenn sie …“/„Falls sie …“ (sie = Flächen) ist eine Anweisung, kein Angebot; Überschrift mit Ortsangabe bleibt
assert.equal(D.aufraeumen('Die Wandflächen sind zu trocknen.\n\nWenn sie trocken sind, können sie neu beschichtet werden.').text, 'Die Wandflächen sind zu trocknen.\nWenn sie trocken sind, können sie neu beschichtet werden.');
assert.equal(D.aufraeumen('Die Decke ist zu prüfen.\n\nFalls sie beschädigt ist, ist sie rückzubauen.').text, 'Die Decke ist zu prüfen.\nFalls sie beschädigt ist, ist sie rückzubauen.');
assert.equal(D.aufraeumen('## Schadenbild im Obergeschoss\nDie Wände sind stark verrußt.').text, '## Schadenbild im Obergeschoss\nDie Wände sind stark verrußt.');
assert.equal(D.aufraeumen('# 5.1 Brandlast und Schadenbild\nText.').text, 'Text.', 'nummerierter Abschnittstitel fällt weg');
assert.equal(D.aufraeumen('**Schadenbild:**\nText.').text, 'Text.', 'fetter Abschnittstitel fällt weg');
assert.equal(D.aufraeumen('Text.\n\nWenn Sie möchten, ergänze ich die Maßnahmen.').text, 'Text.', 'Angebot mit „Sie“ fällt weg');
assert.equal(D.aufraeumen('Wenn die Decke rückgebaut wird, ist der Raum frei.').text, 'Wenn die Decke rückgebaut wird, ist der Raum frei.', 'einziger Absatz bleibt');
// Rückmeldung zu #47: Vergleichszeichen am Zeilenanfang sind Befund, kein Markdown – „> 100 µg/m²“ darf nie „100 µg/m²“ werden
for (const z of ['> 100 µg/m²', '>100 µg/m²', '< 5 µg/cm²', '≥ 10 µg/cm²', '≤ BG', '+ 5 °C', '>> 1000 µg/m²', '> ca. 100 µg/m²'])
  assert.equal(D.aufraeumen(z).text, z, z);
assert.equal(D.aufraeumen('Chlorid:\n> 100 µg/m² in der Küche\n* > 10 µg/cm² im Flur').text, 'Chlorid:\n> 100 µg/m² in der Küche\n- > 10 µg/cm² im Flur');
assert.equal(D.aufraeumen('Gerne! Hier ist der Text:\n\n> 100 µg/m² PAK').text, '> 100 µg/m² PAK', 'auch nach der Begrüßung');
ok('Text ohne Markdown bleibt; Gutachten-Sätze mit „Natürlich …“/„Wenn …“ bleiben; Vergleichszeichen > < ≥ ≤ + bleiben');

// ---------- 3: einzelne Zeichen ----------
assert.equal(D.aufraeumen('Das ist ***sehr*** wichtig und __fett__ und _kursiv_ und `code`.').text, 'Das ist sehr wichtig und fett und kursiv und code.');
assert.equal(D.aufraeumen('```\nx\n```\n***\n___').text, 'x');
assert.equal(D.aufraeumen('- [ ] Decke prüfen\n- [x] Wand').text, '- Decke prüfen\n- Wand');
assert.equal(D.aufraeumen('Brandlast und Schadenbild:\nDer Raum war verrußt.').text, 'Der Raum war verrußt.', 'Abschnitt als Zeile mit Doppelpunkt');
assert.equal(D.aufraeumen('**Der Raum war verrußt.**').text, 'Der Raum war verrußt.', 'fetter Satz ist kein Zwischentitel');
assert.equal(D.aufraeumen('Stück_1_a und 5*3*2').text, 'Stück_1_a und 5*3*2', 'Unterstriche/Sterne in Wörtern und Zahlen bleiben');
assert.equal(D.aufraeumen('').text, ''); assert.equal(D.aufraeumen(null).text, '');
assert.equal(D.aufraeumen('Hier ist der Text:\n\nSoll ich noch etwas ändern?').text, 'Soll ich noch etwas ändern?', 'ein einziger Absatz bleibt immer');
ok('fett/kursiv/Code/Trennlinie/Haken, Abschnitt mit Doppelpunkt, fetter Satz, Wörter mit _ und *');

// ---------- 4: einsetzen – Vorbelegung 5.1, anhängen, ersetzen ----------
assert.equal(D.einsetzen(VB, 'Der Brand ereignete sich am 12.11.', { vorbelegung: VB }), 'Der Brand ereignete sich am 12.11.');
assert.equal(D.einsetzen(VB, 'Am 12.11. brannte die Küche.', { vorbelegung: VB }), 'Am 12.11. brannte die Küche.', 'Vorbelegung ersetzt');
assert.equal(D.einsetzen(VB, 'am 12.11. in der Küche.', { vorbelegung: VB }), 'Der Brand ereignete sich am 12.11. in der Küche.', 'klein → hinter der Vorbelegung');
assert.equal(D.einsetzen('  Der Brand   ereignete sich  ', 'Neu.', { vorbelegung: VB }), 'Neu.');
assert.equal(D.einsetzen('', 'am Montag.', { vorbelegung: VB }), 'am Montag.', 'leeres Feld: kein Satzanfang dazuerfinden');
assert.equal(D.einsetzen('Eigener Satz.\n', 'Diktat.', { vorbelegung: VB }), 'Eigener Satz.\nDiktat.', 'anhängen');
assert.equal(D.einsetzen('Eigener Satz.', 'Diktat.', { vorbelegung: VB, modus: 'ersetzen' }), 'Diktat.');
assert.equal(D.einsetzen('Eigener Satz.', '  ', {}), 'Eigener Satz.', 'leeres Diktat ändert nichts');
assert.ok(D.nurVorbelegung(VB, VB) && D.nurVorbelegung('', VB) && D.nurVorbelegung(' ', '') && !D.nurVorbelegung('x', VB));
ok('einsetzen: Vorbelegung ersetzt oder fortgesetzt, anhängen, ersetzen');

// ---------- 5: Seite bindet diktat.js ein, Knopf unter jedem Freitextfeld ----------
const fs = require('node:fs'), path = require('node:path'), html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.ok(html.indexOf('src="diktat.js"') > 0 && html.indexOf('src="diktat.js"') < html.indexOf('src="app.js"'), 'diktat.js vor app.js');
const textareas = [...html.matchAll(/<textarea id="(fb\w+)"/g)].map(m => m[1]), knoepfe = [...html.matchAll(/class="diktat-knopf" data-fuer="(\w+)"/g)].map(m => m[1]);
assert.deepEqual(knoepfe, textareas, 'je Freitextfeld ein Knopf');
const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
assert.ok(!/addEventListener\('paste'/.test(app) && !/onpaste/.test(app), 'Strg+V im Feld ohne eigenen Eingriff (ab 1.30.1)');
assert.equal(D.vonChatGPT, undefined);
ok('index.html: diktat.js geladen, „Diktat einfügen …“ unter jedem Freitextfeld; Strg+V ohne eigenen Eingriff');
console.log(`\n${n} Prüfungen bestanden.`);
