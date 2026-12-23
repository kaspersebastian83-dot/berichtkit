/* BerichtKit – Berichtsmodell: Fassade über die Berichtsarten (ohne Browserteile, in Node testbar).
   Die Bausteine stehen in bericht-gemeinsam.js, die Texte je Berichtsart in bericht-asbest.js und bericht-brand.js.
   app.js und die Tests sprechen nur mit dieser Datei (globalThis.BerichtText); bericht() wählt die Berichtsart nach form.art. */
(function (root) {
'use strict';
const lade = (name, datei) => root[name] || (typeof require === 'function' ? require(datei) : null);
const G = lade('BerichtGemeinsam', './bericht-gemeinsam.js');
const ARTEN = { asbest: lade('BerichtAsbest', './bericht-asbest.js'), brand: lade('BerichtBrand', './bericht-brand.js') };
if (!G || !ARTEN.asbest || !ARTEN.brand) throw new Error('BerichtKit: bericht-gemeinsam.js/bericht-asbest.js/bericht-brand.js nicht geladen (Reihenfolge der Skripte in index.html).');

/** Alle Berichtsarten, die es geben soll (Reihenfolge = Auswahl). bereit = fertig für Berichte in „Mitteilungen“. Eine Berichtsart
    mit Modul, die noch nicht bereit ist, baut trotzdem ihr Modell – für Tests und die Vorschau (#…&art=<art>&vorschau=1) –,
    aber immer mit Sperre: nur als Entwurf herunterladen, nie in „Mitteilungen“. brand ist bereit ab 1.14.0 (nach Schritt 5;
    eigener Commit, damit er sich notfalls einzeln zurücknehmen lässt). */
const BEREIT = { asbest: true, brand: true };
/** Berichte-Baum (ab 1.17.0) – daraus baut app.js die Berichtswahl oben („Welcher Bericht?“ / „Welche Form?“).
    Stufe 1 = Berichtsart: art, name, symbol (Kachelbild in app.js). Stufe 2 = Form, nur wenn es sie gibt:
    form: { feld, formen: [{ id, name, hinweis }] } – gespeichert wird die id unter form[art][feld] (eigene Angabe), die erste
    Form ist die Vorgabe. bald: true → Kachel „kommt bald“, nicht wählbar (z. B. eine geplante Berichtsart ohne Modul).
    Neue Berichtsart: hier ein Eintrag + Modul in ARTEN (+ BEREIT, wenn fertig). */
const BERICHTSARTEN = [
  { art: 'asbest', name: 'Asbestbericht', symbol: 'asbest' },
  { art: 'brand', name: 'Brandbericht', symbol: 'brand', form: { feld: 'titel', formen: [
    { id: 'Sanierungsvorschlag', name: 'Sanierungsvorschlag', hinweis: 'mit Sanierungskonzept – 6. Sanierungsmaßnahmen und 8. Zusammenfassung.' },
    { id: 'Untersuchungsbericht', name: 'Untersuchungsbericht', hinweis: 'ohne Sanierungskonzept – 6. heißt „Schlussfolgerungen“, kein Abschnitt 8.' },
  ] } },
].map(a => ({ ...a, bald: !!a.bald, bereit: !a.bald && !!ARTEN[a.art] && !!BEREIT[a.art], modul: !a.bald && !!ARTEN[a.art] }));
const IM_AUFBAU = { brand: 'Der Brandbericht ist noch im Aufbau – nur als Entwurf herunterladen, nicht in „Mitteilungen“ speichern.' };
/** form.art → Berichtsart; leer oder fehlend = 'asbest' (alle Berichte bis 1.9.0). Unbekannte Werte bleiben unbekannt. */
const berichtsart = form => G.s(form && form.art).toLowerCase() || 'asbest';

/** Berichtsmodell für eingabe.form.art (siehe Modellbeschreibung in bericht-asbest.js / bericht-brand.js). Eine Berichtsart ohne
    Modul wirft – die App bietet sie dann gar nicht erst an („kommt bald“). Nicht bereit → Sperre (siehe BEREIT). */
function bericht(eingabe) {
  const art = berichtsart(eingabe && eingabe.form), modul = ARTEN[art];
  if (!modul) throw new Error(`Berichtsart „${art}“ gibt es in BerichtKit noch nicht.`);
  const m = modul.bericht(eingabe);
  if (!BEREIT[art]) m.sperren.unshift(IM_AUFBAU[art] || `Die Berichtsart „${art}“ ist noch im Aufbau – nur als Entwurf herunterladen.`);
  return m;
}

const API = { VERSION: 1, BERICHTSARTEN, berichtsart, bericht,
  // Brandbericht: Vorgaben der Brand-Seite (app.js) und Objektart je Nutzung
  brandVorgabe: ARTEN.brand.vorgabe, brandObjektart: ARTEN.brand.objektart, nominativ: G.nominativ,
  // Brandbericht 6.: Unterabschnitte in Reihenfolge der Umfang-Haken [Haken, Feld, Titel, Lücke] (Formular zeigt die passenden Felder)
  brandSanierung: ARTEN.brand.SAN, freitext: G.freitext,
  // B2 (Audit Lauf 2): passt die ResultKit-Übernahme noch zum Ordner (app.js rechnet, das Modell sperrt)
  ergebnisStand: G.ergebnisStand, ergebnisStandText: G.ergebnisStandText,
  // ab 1.29.0: Proben aus dem Lager – app.js liest die Namen in „Laboraufträge“ nur, wenn es eine gibt
  lagerProben: G.lagerProben,
  // unverändert wie bis 1.9.0 (app.js, Tests)
  istStorniert: G.istStorniert, istVersicherer: G.istVersicherer, svVorschlag: G.svVorschlag, rolleFestgelegt: G.rolleFestgelegt,
  alsEntwurf: G.alsEntwurf, entwurfName: G.entwurfName, beschreibungKey: G.beschreibungKey, beschreibungWeichtAb: G.beschreibungWeichtAb, asbestBefund: G.asbestBefund,
  kmfWerte: G.kmfWerte, person: G.person, anredeStandard: G.anredeStandard, rollentext: G.rollentext, namensteile: G.namensteile,
  matrixMaterial: G.matrixMaterial, raumAusschreiben: G.raumAusschreiben, datumDE: G.datumDE, zeilen: G.zeilen, liste: G.liste,
  zahlwort: G.zahlwort, probenSammeln: G.probenSammeln, projektSicht: G.projektSicht, projektNummer: G.projektNummer,
  gleichesProjekt: G.gleichesProjekt, text: G.text, mitArtikel: G.mitArtikel, objektImSatz: G.objektImSatz };
if (typeof module === 'object' && module.exports) module.exports = API;
root.BerichtText = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
