// mitteilungen.js und laborauftraege.js sind Kopien aus der Projektzentrale (BerichtKit Stufe 4, B9) – hier byte-genau vergleichen.
// BerichtKit rechnet die Wahl je Mitteilung mit genau denselben Bausteinen wie die Projektzentrale, damit beide dieselbe Liste zeigen.
// In CI holt der Workflow die Projektzentrale daneben (gleichnamiger Zweig, sonst Basiszweig, sonst main) und setzt MITTEILUNGEN_PFLICHT.
// Lokal läuft der Vergleich, sobald ../projektzentrale daneben liegt (kein „SKIP“, wenn sie da ist).
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const datei = process.argv[2] || 'mitteilungen.js';
const hier = path.join(__dirname, '..', datei), vorlage = path.join(__dirname, '..', '..', 'projektzentrale', datei);
assert.ok(fs.existsSync(hier), datei + ' fehlt in BerichtKit');
if (!fs.existsSync(vorlage)) {
  assert.ok(!process.env.MITTEILUNGEN_PFLICHT, 'Projektzentrale nicht neben dem Repo: ' + vorlage);
  console.log('SKIP ' + datei + ': keine Projektzentrale daneben (' + vorlage + ')');
  process.exit(0);
}
const a = fs.readFileSync(hier), b = fs.readFileSync(vorlage);
if (!a.equals(b)) {
  const la = a.toString('utf8').split('\n'), lb = b.toString('utf8').split('\n'), i = la.findIndex((z, n) => z !== lb[n]);
  assert.fail(`${datei} weicht von der Projektzentrale ab (erste Abweichung Zeile ${i + 1}):\n  BerichtKit:      ${la[i]}\n  Projektzentrale: ${lb[i]}`);
}
console.log('OK ' + datei + ': byte-gleich mit der Projektzentrale');
