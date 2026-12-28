# BerichtKit (Spektron)

Erstellt den **Asbest-Untersuchungsbericht** („1. Mitteilung“) als Word-Datei im Format des Büros – aus den Daten, die
die anderen Spektron-Apps schon im Projektordner abgelegt haben. Läuft im Browser (Edge/Chrome), ohne Server, ohne Installation.
Ab 1.14.0 auch den **Brandbericht** („Sanierungsvorschlag“ / „Untersuchungsbericht“) mit `#projekt=<Ordner>&art=brand`: Deckblatt,
Kopf, 1.–4., 5. Befund (5.1 Freitext, 5.2–5.7 aus den Laborwerten), 6. Sanierungsmaßnahmen bzw. Schlussfolgerungen, 7., 8. Zusammenfassung,
Unterschriften, Anlagen – Freitextfelder mit Fotos aus FotoKit (bis 1.13.0 nur als Vorschau mit `&vorschau=1`, Speichern gesperrt).

Adresse: `https://kaspersebastian83-dot.github.io/berichtkit/` · aus der Projektzentrale: `…/berichtkit/#projekt=<Ordnername>&art=asbest|brand`

**Berichtsart ohne `&art=`** (ab 1.15.0, z. B. aus der Spektron-Leiste): gemerkte Berichtsart des Projekts (`_BerichtKit.json`, Feld `art`;
Dateien bis 1.14.0: Art des zuletzt gespeicherten Berichts) → LabelKit-Proben wie Projektzentrale `Stufen.berichtsart` (Chlorid inkl.
Bohrmehl, PAK, Brandgeruch → Brand; nur Asbest → Asbest) → Asbestbericht. Gemerkt wird nur ausdrückliches `&art=`, Umschalten und
Speichern; danach steht `&art=` immer in der Adresse. Regel: `bericht-vorgaben.js` `artWaehlen`, Test `tests/leiste.cjs`.

## Was woher kommt

| Im Bericht | Quelle | Datei |
|---|---|---|
| Deckblatt (VN/Auftraggeber, Risiko/Schadenort, Versicherer, Schaden-Nr.), Auftragsdatum | Projektzentrale | `_Projekt.json` – „mit Versicherung“, wenn `versicherer` eingetragen ist oder (bei eingetragenem VN) der Auftraggeber eine Versicherung ist, sonst „ohne“; im Bericht unter „Auftrag“ umstellbar. Versicherer: `versicherer`, sonst der Auftraggeber (als „angenommen“ angezeigt, mit „✓ stimmt“ bestätigt – `versOk` gilt nur für diesen Auftraggeber) |
| Proben: Entnahmestelle, Material (`z3`, leer → aus der Matrix), Probenahmedatum; Probenehmer (Feldbogen, nur genauer Name) | LabelKit (Asbest-Tabelle) | `*_Daten.json` – die Datei, die ResultKit übernommen hat (`auftrag.quelle`), sonst die neueste |
| Ergebnis, Labor-Nr., Prüfbericht-Nr., KI-Wert (falls im XML) | ResultKit | `_Ergebnisse.json` |
| Fotos zu den Proben (Probe-Nr. in FotoKit) | FotoKit | `_Bildumbenenner.json` + `Fotos/` |
| Anlagen (Bilddokumentation, Probenplan, optional Ergebniskarte/Raumbuch/Wandansichten/Anlage Probenahme) | FotoKit, PlanKit | `Fotos/Bilddokumentation_*.pdf`, `Pläne/Probenplan *.pdf`, `Mitteilungen/*_Raumbuch_*.docx` … – siehe „Anlagen“ |
| Namen | Projektzentrale | `<Archiv>/_Spektron-Mitarbeiter.json` |
| Rollen, Frau/Herr (ohne Eintrag: Büro-Standard nach Nachname), Labor | BerichtKit „Einstellungen“ | `<Archiv>/_Spektron-BerichtKit.json` – die Rolle („als Sachverständige(r)“/„als Messtechniker(in)“) ist je Unterschrift vorgewählt und im Bericht änderbar. Ab 1.8.0 wird auch `rolle: 'sv'` gespeichert; ohne `rolle` gilt die Person als SV, die Rolle aber als „nicht festgelegt“ (Hinweis, wenn sie selbst Proben genommen hat) |
| Unterschriften | von Hand abgelegt | `<Archiv>/_Spektron-Unterschriften/<Kürzel>.png` |
| Angaben zum Bericht (Variante, Daten, Personen, Auswahl der Proben und Fotos) | BerichtKit, gemeinsam für alle | `_Spektron/BerichtKit/_BerichtKit.json` (Vor Spektron: `Mitteilungen/`) |

Die Ablageorte im Projekt bestimmt das gemeinsame Modul `spektron-ordner.js` (Bereich `berichtkit`; byte-gleich mit der Projektzentrale, in CI geprüft).
Die Ortstermine (Termin 1 und weitere) liest `ortstermine.js` (ab 1.26.0, ebenfalls byte-gleich mit der Projektzentrale, in CI geprüft).

## In der Suite

- **Projektzentrale:** Kachel „Bericht“ (bzw. „Jetzt dran“, unter „Mehr zum Projekt …“ auch „Asbestbericht/Brandbericht öffnen“) öffnet BerichtKit mit dem Projekt (`#projekt=<Ordnername>&art=…`).
- **Kopfband** oben (`mosaik-leiste.js`, Block `MOSAIK-LEISTE v3`, byte-gleich mit LabelKit; FotoKit, ResultKit, PlanKit, BelegKit tragen noch v2): BerichtKit startet die Leiste mit `{kopfband: true}` – Projekt groß, sechs Kacheln (Proben, Fotos, Labor, Plan, Bericht mit Berichtsart, Abrechnung), „Weiter: … →“ mit Grund. Haken beim Bericht wie Leiste v2 (gespeicherter Bericht der gemerkten Art, ohne `_BerichtKit.json` nach dem Dateinamen).
- **Oberfläche (ab 1.16.0):** vier Karten in Berichtsreihenfolge (`details.karte`: Bericht & Auftrag · Vor Ort & Proben · Befund & Texte nur Brand · Anlagen & Unterschrift), zugeklappt mit Zusammenfassung und „n offen“ (Lücken aus `bericht-luecken.js` nach der Karte ihres Feldes + offene Annahmen); beim Öffnen ist die erste Karte mit offenen Stellen auf. Hinweise als aufklappbare Zeile (Sperre → offen, rot). Fußleiste: links „Mehr …“ (`MosaikLeiste.mehr`: Word nur herunterladen, Einstellungen, anderen Projektordner wählen, Über BerichtKit; darunter Handbuch, Rückmeldung, Alle Projekte), rechts genau eine Hauptaktion (Speichern · gesperrt „Entwurf herunterladen →“ · gespeichert „Ans Büro übergeben →“).
- **Berichtswahl (ab 1.17.0):** oben über Formular und Vorschau zwei Kachelreihen aus dem Berichte-Baum `BERICHTSARTEN` in `bericht-text.js` – „Welcher Bericht?“ (Stufe 1: `art`, `name`, `symbol`, optional `bald: true` = „kommt bald“) und „Welche Form?“ (Stufe 2, nur mit `form: { feld, formen:[{id, name, hinweis}] }`; gespeichert unter `form[art][feld]`, beim Brandbericht `form.brand.titel`). Umschalten der Berichtsart wie bisher (Adresse + gemerkt in `_BerichtKit.json`); gibt es schon einen gespeicherten Bericht der offenen Art, fragt BerichtKit einmal in der Karte nach. Neue Berichtsart = ein Eintrag im Baum + Modul.
- **Spektron-Look (ab 1.17.0):** eigener `<style>`-Block `SPEKTRON-LOOK v1` in `index.html` (Tokens `--sp-*`, Bausteine `.sp-wahl`, `.sp-kachel`, `.sp-knopf`, `.sp-haupt`, `.sp-rueckfrage`, `.sp-pille`) ohne App-Farbe – BerichtKit setzt `--sp-app`/`--sp-app-dunkel` danach auf seine Leistenfarbe. Soll byte-gleich in die anderen Apps (Schritt 3); `tests/leiste.cjs` prüft das für Apps, die den Block tragen.
- **Gemeinsame Angaben:** Was im Formular selbst geändert wird, liegt in `_BerichtKit.json` im Projekt und gilt für alle Kollegen. Hat jemand inzwischen gespeichert, lädt BerichtKit dessen Stand und meldet es – nichts wird stumm überschrieben. Dazu die Liste der gespeicherten Berichte (Datei, Zeit, Kürzel aus „Ich bin …“, Mitteilung-Nr., Berichtsdatum).
- **Vorgaben werden nicht eingefroren** (`bericht-vorgaben.js`): Heutiges Datum, nächste freie Mitteilung, Auftragsdatum und Auftraggeber
  (Projektzentrale), Probenehmer (LabelKit), Labor (Einstellungen) werden bei jedem Öffnen neu berechnet; in der Datei stehen nur selbst
  geänderte Felder (`nurEigene: true`). Gibt es die gespeicherte Mitteilung-Nr. schon in „Mitteilungen“, wird die nächste freie vorgeschlagen
  (außer die Nummer wurde bewusst zurückgestellt – `mitteilungAm` – und seitdem kein Bericht mit ihr gespeichert);
  ein Datum, das zu einer schon gespeicherten Mitteilung gehört, weicht dem heutigen – beides mit Hinweis. Ältere Dateien (bis 1.6.1, ganzes
  Formular) werden beim Öffnen bereinigt: leere Werte, Werte gleich der heutigen Vorgabe und ein Datum vor heute fallen weg, alles andere bleibt
  (Hinweis nennt die Felder, die von den Projektdaten abweichen).
- **Daten neu lesen:** `_Projekt.json`, die LabelKit-Datei und `_Ergebnisse.json` werden beim Zurückkommen ins Fenster (z. B. nach „Übernehmen“
  in ResultKit) und vor dem Speichern/Herunterladen verglichen (Name, Größe, Änderungszeit) und bei Änderung neu gelesen – mit bleibendem Hinweis
  „Daten neu gelesen: …“. Vor dem Speichern hält BerichtKit dann an: erst die neue Vorschau ansehen, dann noch einmal klicken.
- **Gegenlesen (ab 1.21.0, Audit D19):** nach dem Speichern neben „Ans Büro übergeben →“ der Knopf „Gegenlesen (LektorKit) ↗“ – Fenster `lektorkit`, `../lektorkit/#projekt=<Ordnername>&datei=Mitteilungen/<Datei>.docx`.
- **Kopfband kompakt (ab 1.21.0, Audit E7):** `MosaikLeiste.start('bericht', {kopfband: true, kompakt: true})` – 56 px wie LabelKit, FotoKit, PlanKit, ResultKit (bei 1190 px bisher 160 px, zweizeilig). Block unverändert.
- **Übernahme ohne Dateivermerk (ab 1.21.0, Nachtrag Audit Lauf 2):** `_Ergebnisse.json` ohne `dateien` und ohne `stand` (alte ResultKit-Fassung) → `ergebnisStand` gibt `{ unbekannt: true, fremd, … }`; gelbe Zeile „… keinen Vermerk, aus welchen Dateien sie stammt – bitte in ResultKit erneut übernehmen“ mit Sprung, keine Sperre. Ein fremdes Projekt sperrt weiter.
- **Offline:** Service Worker „Netz zuerst“ wie in der Projektzentrale (`sw.js`).
- **Handbuch:** „Mehr …“ › „📘 Handbuch ↗“ öffnet AidKit, Kapitel `#app-berichtkit` („BerichtKit Schritt für Schritt“).

## Regeln

- **Nur lesen** – BerichtKit ändert keine Projektdatei der anderen Apps (Anlagen werden nur gefunden, nie verschoben oder umbenannt). Es schreibt nur die Word-Datei nach `Mitteilungen/`
  (vorhandene Datei: Dialog „Ersetzen“ / „Daneben als (2) speichern“ / „Abbrechen“ – Abbrechen ist der Standard; nennt eine Büroaufgabe die Datei
  schon, gibt es statt „Ersetzen“ nur „Als nächste Mitteilung speichern“), seine eigenen Angaben (`_BerichtKit.json`) und die Einstellungen in den Archivordner.
  Die Büroaufgaben (`_Spektron/Buero`, bzw. `_Buero`) werden dafür nur gelesen.
- **Laborwerte und Probenbezeichnungen werden nie bearbeitet.** Ergebnistexte kommen wörtlich aus dem Prüfbericht (über ResultKit).
  Einzige Ausnahme: ein KI-Wert, der nicht in den Labordaten steht, kann aus dem PDF eingetragen werden (im Formular markiert).
- **Raumkürzel in der Entnahmestelle** (Tabelle, Abb.-Unterschriften): SZ, WZ, KiZ, GZ, HWR, TRH werden als ganzes Wort ausgeschrieben
  (`bericht-gemeinsam.js` `raumAusschreiben`, mit Hinweis). **Kern-IDs bleiben unberührt** (ab 1.20.1, Audit Lauf 4 D14): „EG-WZ-B-7-T2“,
  alte IDs mit KZ/TH („EG-KZ-B-7-T1“, „EG-TH-A-3“) und neue mit KIZ/TRH erscheinen wie in LabelKit. Muster `KERN_ID_RE` wie AidKit
  `konventionen.js` `MUSTER` (`tests/text.cjs` vergleicht mit `../aidkit`; LektorKit trägt eine Kopie).
- **Nichts wird erfunden.** Fehlt eine Angabe, steht sie im Bericht als gelb markierte Lücke, z. B. `[Auftragsdatum]`, mit einem
  Word-Kommentar am Rand („Noch ausfüllen: Auftragsdatum“, Autor „BerichtKit“) – in Word mit Überprüfen › Nächster Kommentar von
  Lücke zu Lücke; ist die Stelle gefüllt, den Kommentar löschen. Ausnahme: Lücken in der Kopfzeile der Folgeseiten bleiben nur gelb
  (einen Kommentar dort lädt LibreOffice nicht) – sie stehen immer auch auf dem Deckblatt oder im Text und haben dort ihren Kommentar.
- **Offene Stellen im Formular:** oben „n Stellen noch offen“; Klick springt zum Feld, das die nächste Lücke füllt (Zuordnung in
  `bericht-luecken.js`), leere Pflichtfelder sind gelb umrandet. Lücken ohne Feld in BerichtKit (Projektzentrale, LabelKit, in Word)
  nennen in den Hinweisen, wo sie zu füllen sind.
- **Keine Namen, Unterschriften oder Kundendaten im Repository** – Namen kommen aus der Mitarbeiterliste, Unterschriften aus dem Archivordner.
  Die Testdaten sind erfunden.

## Prüfungen vor dem Speichern

- **Übungsprojekt** (ab 1.29.2): Steht in `_Projekt.json` genau `uebung: true` (setzt nur die Projektzentrale beim Übungsprojekt im
  Übungsordner `_Spektron-Uebung`, Spektron-Tour), bekommt der Bericht die rote Kennzeile „ÜBUNG – kein echtes Gutachten“ vor allen anderen
  (auch vor „ENTWURF“) – Deckblatt über dem Titel, eigene Zeile im Kopf jeder Folgeseite (unter Logo und Leerzeile), Vorschau. Dateiname, Lücken, Sperren, Speichern und
  Übergabe wie bei jedem Projekt; ohne das Feld (oder mit einem anderen Wert als `true`) byte-gleiches Word wie 1.29.1 (bis auf spätere gewollte Änderungen, z. B. ab 1.38.1 eine statt zwei Leerzeilen unter dem Logo; `tests/uebung.cjs`).
- **Zwei Bilddokumentationen (ab 1.39.0):** Nennt FotoKits Vermerk (`bilddoku.dateien`) die PDFs der normalen Fotos und der Asbest-Fotos (`…_Asbest.pdf`, FotoKit ab 2.20.0),
  sind beide zusammen die Anlage „Bilddokumentation“ (`anlagen.js` `bilddokuFinden`, byte-gleich in der Projektzentrale).
- **Lücken (ab 1.38.0):** Der Bericht wird nach Rückfrage („Als Entwurf speichern“) als `<n>._Mitteilung_<Nr>_ENTWURF.docx` gespeichert – ohne rote Kopfzeile, Lücken gelb. Eine fertige Datei
  daneben bleibt unberührt. Vermerk in `_BerichtKit.json` unter `entwuerfe` (Felder wie `berichte`: `datei` = fertiger Name, dazu `entwurf` = Dateiname), nicht unter `berichte`. In Word fertig schreiben, dann in der
  Projektzentrale (ab 1.72.0) „Entwurf ist fertig“: prüft Lücken, legt die Datei unter dem fertigen Namen ab und macht aus dem Vermerk einen Eintrag in `berichte`. Test: `tests/entwurf-browser.cjs`.
- **Gesperrt** (nur „Entwurf herunterladen“ mit Kopfzeile „ENTWURF – nicht versenden“ und `_ENTWURF` im Dateinamen):
  LabelKit-Datei eines anderen Projekts; LabelKit-Asbestprobe ohne Ergebnis in ResultKit (unter „Proben“ abwählbar).
- **Hinweis:** Entnahmestelle LabelKit ↔ Prüfbericht weicht ab (Vergleich wie ResultKit `beschreibungWeichtAb`; wird nach dem
  Gegentest mit echten Projekten zur Sperre, Schalter `ABGLEICH_SPERRT` in `bericht-gemeinsam.js`); vorläufiger Prüfbericht (dazu Kopfzeile
  „Vorläufig“); Versicherer, Probenehmer oder Unterschrift nur angenommen – je eine Meldung mit „✓ stimmt“ (`pnQuelle`, `versOk`, `svOk`).
  Unterschrift angenommen heißt: Der Zuständige ist Messtechniker(in) oder fehlt, vorgeschlagen ist die erste Sachverständige der Liste (`svVorschlag`).
- **Stornierte Proben** (LabelKit ab 4.49.0, `storniert: {am, kuerzel, grund}` an der Asbestprobe): keine Probe mehr – nicht in Tabelle 1, nicht im Text
  (Probenzahl, Aufzählungen, Sätze je Probe), nicht in der Probenliste, nicht im Abgleich; sie sperrt nie. Die übrigen Proben behalten ihre
  LabelKit-Nummer (kein Neu-Durchnummerieren, Tabelle 1 z. B. 1, 2, 4). Hat der Prüfbericht trotzdem einen Wert für sie, kommt er nicht in den
  Bericht – nur Hinweis „P3 ist in LabelKit storniert – der Laborwert (Prüfbericht …) kommt nicht in den Bericht.“
  Ausnahme: Sind **alle** Asbestproben in LabelKit storniert und bleibt kein Ergebnis übrig, sperrt das (Datenfehler, nur Entwurf) –
  „Alle Asbestproben in LabelKit sind storniert (P3 und P7) – ohne Probe gibt es keinen Bericht. …“; ein Bericht mit 0 Proben wäre falsch.
- **Asbestbericht in einem Projekt mit Brand-Proben** (ab 1.18.0, Audit M2; nicht stornierte Chlorid-, Chlorid-Bohrmehl-, PAK- oder Brandgeruch-Proben
  in LabelKit, Regel `artAusProben` wie die Projektzentrale): keine Sperre, aber ein Hinweis zuerst mit „Zum Brandbericht“ und eine Rückfrage vor
  Speichern, „Word nur herunterladen“ und „Entwurf herunterladen“ („Zum Brandbericht“ · „Trotzdem …“ · „Abbrechen“ = Standard für Enter/Esc).
  Gemerkt wird der Asbestbericht dort nicht beim Öffnen (Link, Lesezeichen, Kachel – die Adresse behält `art=asbest` ohne `auto=1`), sondern erst
  mit „Trotzdem …“ oder beim Speichern. Bestätigt gilt bis zum nächsten Öffnen oder bis sich die LabelKit-Datei ändert.
- **Brandbericht – Entnahmestelle der Chlorid-/PAK-Wischproben** (ab 1.18.0, M3): gleicher Vergleich wie bei Asbest (`abgleichVon`), gegen den
  Prüfbericht des genommenen Werts; Hinweis, Schalter `ABGLEICH_SPERRT` gilt mit.
- **Brandbericht – Rollen** (ab 1.18.0, M4): jede automatisch angenommene Freimessung/Referenzprobe (`rolleAuto`, Regel der Projektzentrale – dort
  ändern) einer Chlorid-/PAK-Wischprobe ist eine Annahme mit Grund (`rolleGrund`) und „✓ stimmt“ / „Normale Probe“; gleicher Raum/Ort und gleiche
  Rolle = eine Zeile. Die Wahl steht je Probe in `form.brand.rolle` (`{ auto, wahl: 'ok'|'keine' }`) und gilt nur, solange der Name dieselbe Rolle
  ergibt. „Normale Probe“ wertet die Probe regulär; das Datenarchiv der Projektzentrale übernimmt die Wahl (außer bei einer eigenen Korrektur
  dort), „Übersicht drucken“ in ResultKit geht weiter nach dem Namen – mit „Rückgängig“; Probenbezeichnungen bleiben unverändert.
- **Brandgeruch-Tabelle in 5.6** (ab 1.23.0, Rückmeldung R-20261126-135349-SK, Plan `brandgeruch-tabelle-plan.md`, Teil B): nach dem
  Ergebnis-Absatz eine Tabelle `t: 'tab'` (Kopf Nr. · Probe · Person 1–5, Spalten `[600, 3020, 1090, 1090, 1090, 1090, 1090]` wie die Anlage der
  Projektzentrale, Nr. und Personen zentriert). Zeilen = dieselben Proben wie die Ergebnis-Sätze (nicht storniert, Nr. = Platz in der LabelKit-Liste);
  Probe = `z1, z2` mit Komma (eine Tabellenzelle kann in Vorschau und Word keinen Zeilenumbruch); Werte aus `p1`–`p5`, „ohne“ (`-`) als „–“ wie
  im Methodensatz. Nur wenn alle Bewertungen lesbar sind – Blind-Modus oder eine fehlt/unlesbar → keine Tabelle, Lücke und Hinweis wie bisher
  (eine leere Zelle würde Vorschau und Word als „–“ = ohne Brandgeruch zeigen; Test in `tests/brand.cjs`). `tabNr` läuft nach Chlorid/PAK/Asbest
  weiter. Wortlaut der Überschrift vorläufig.
- **Keine Anlage Brandgeruch mehr** (ab 1.25.0, Basti 27.11.2026): Weil die Tabelle in 5.6 steht, gehört die Word-Anlage der Projektzentrale
  („Anlage PN 98 / Brandgeruch“ in `Mitteilungen/`) nicht mehr zum Brandbericht – `PROFILE.brand` ohne `brandgeruch`, die Art und
  `brandgeruchFinden` sind aus `anlagen.js` entfernt (eine solche Datei im Ordner wird nicht angehängt, kein Hinweis, keine Lücke
  `[Anlage-Nr. Brandgeruch]`). 4. verweist auf den Unterabschnitt: „Das Ergebnis ist in Abschnitt 5.6 dargestellt.“ (Nummer aus dem Befund,
  in 4. als Platzhalter vorgemerkt und beim Bau von 5.6 eingesetzt). Der Schluss-Satz unter der Tabelle entfällt; verdeckt/unvollständig
  endet 5.6 mit der Lücke `[Ergebnis der Brandgeruchprüfung ergänzen]`.
- **Chlorid im Bericht immer in µg/cm²** (ab 1.22.0, Rückmeldung R-20261117-143433-VD, Plan `berichtkit-chlorid-einheit-plan.md`):
  Chlorid-Wischproben in mg/m² werden in 5.2 (Spanne, höchster Wert, eine Probe, Referenz/Freimessung, Tabelle mit Kopf „Chlorid [µg/cm²]“)
  in µg/cm² gezeigt. `chloridAnzeige`/`kommaVerschieben` in `bericht-bewertung.js` (außerhalb des KORROSION-CHLORID-Blocks) verschieben das Komma
  auf dem Text des Prüfberichts um eine Stelle („47“ → „4,7“, „120“ → „12“, „100,1“ → „10,01“, „< 5“ → „< 0,5“) – keine Rundung, keine
  Gleitkomma-Rechnung; das Dezimalzeichen des Prüfberichts bleibt. Eingeordnet wird mit dem Rohwert (`chloridStufe`), Grenzen und Abschluss A/B
  unverändert. Umgerechnet nur, was sich einordnen lässt; „1.250“, „µg/Probe“, „n. b.“ bleiben wie im Prüfbericht („–“ + Hinweis), ebenso
  Chlorid-Material und Bohrmehl. Hinweis „Chlorid: Der Prüfbericht gibt mg/m² an – im Bericht in µg/cm² umgerechnet.“ ohne Sperre (nur in der App).
  **Ab 1.24.0 kein Vermerk im Bericht** (Entscheidung Basti): der Satz „Der Prüfbericht (Anlage n) weist die Chloridgehalte in mg/m² aus; sie sind
  hier in µg/cm² umgerechnet …“ (1.22.0–1.23.1) und der Hinweis „Probe n bleibt in mg/m² – Vermerk in 5.2 in Word anpassen.“ sind entfallen.
  LektorKit 1.0.3 rechnet Chlorid selbst um und meldet die umgerechneten Werte als belegt. Noch offen: FotoKit, PlanKit, ResultKit (Bildschirm), AidKit ziehen nach (Plan, Abschnitt 5).
- **Chlorid genau 10 µg/cm²** (ab 1.19.0, Audit m7, Entscheidung 4): `KORROSION-CHLORID v2` in `bericht-bewertung.js` – gleich in ResultKit,
  PlanKit, FotoKit. Die Stufe „oberhalb“ trägt `ueber: true` und zählt erst über 10 µg/cm² (umgerechnet, z. B. 100 mg/m²); genau 10 liegt „im
  Bereich“, genau 5 bleibt „im Bereich“. Keine neue Zahl, keine Rundung.
- **Probenplan nach dem Umbenennen des Ordners** (ab 1.19.0, o11; nur mit lesbarer `.probenplan`, sonst wie bisher): frühere Ordnernamen kommen
  aus den Namen der eigenen `.probenplan`-Dateien, die Plannamen (Geschosse) aus der gelesenen `.probenplan`. Eine PDF gehört zum längsten passenden
  Ordnernamen (danach Ende oder „ - “); ein Geschoss, das es im Plan nicht gibt, und eine PDF mit der Projektnummer, aber unbekanntem Namen sind
  „Plan unklar“. Nur ein früherer Name oder eine neuere andere Fassung → gefunden, nicht vorgehakt, Hinweis nennt die Dateien; die PDF unter dem
  jetzigen Namen, die die neueste ist, bleibt vorgehakt (Hinweis nennt die andere).
- **Bilddokumentation – Stand selbst prüfen** (ab 1.19.0, o15): Ist FotoKits Vermerk nicht schon „veraltet“, vergleicht BerichtKit die Bilder direkt
  in „Fotos“ (Endungen und Hilfsnamen wie FotoKit) mit `bilddoku.bestand` und Objekt/Schadenereignis/Schadendatum/Ortstermin aus `_Projekt.json`
  (nur gefüllte) mit `projekt` in `_Bildumbenenner.json` (wie FotoKit `applyPJ`). Abweichung → „veraltet“ mit Grund, nicht vorgehakt. Offen: ein unter
  demselben Namen ersetztes Foto sieht BerichtKit nicht; FotoKit-Dateien ohne `bestand` prüfen nur das Deckblatt.
- **ResultKit-Übernahme gegen den Ordner** (ab 1.20.0, Audit Lauf 2 B2): `_Ergebnisse.json` merkt sich in `dateien` (sonst den Zeilen von
  `stand`) die Prüfberichte (xml/pdf direkt in „Laborergebnisse“) und die LabelKit-Datei (`Laboraufträge/…`). `ergebnisStand` vergleicht mit dem
  Ordner: neue, geänderte oder fehlende Prüfberichte → Sperre (Entwurf geht) und gelbe Zeile `#ergStand` mit „In ResultKit erneut übernehmen ↗“; nur
  die LabelKit-Datei geändert → gelbe Zeile, keine Sperre; `projekt` einer anderen Projektnummer → immer Sperre. Ohne `dateien` und `stand` (sehr
  alte Datei): unbekannt, nichts davon. Der Fokus-Stempel enthält jetzt auch „Laborergebnisse“.
- **Asbestbericht – Probenahmedatum gegen den Ortstermin** (ab 1.20.0, B5): wie im Brandbericht ein Hinweis, wenn kein eigenes Datum eingetragen ist
  und ein LabelKit-Datum vom Ortstermin der Projektzentrale abweicht; nicht bei zugestellter Probe.
- **Probenahmedatum gegen alle Ortstermine** (ab 1.26.0, Brand- und Asbestbericht): Termine = `ortstermin` (Termin 1) plus
  `weitereOrtstermine` aus `_Projekt.json`, gelesen mit `ortstermine.js` (byte-gleiche Kopie aus der Projektzentrale, `Ortstermine.liste`; in CI
  geprüft) – BerichtKit rechnet die Liste nicht selbst und vergibt keine Kennungen. Die Projektsicht trägt dazu `ortstermine` (nur gültige
  Daten JJJJ-MM-TT, sortiert). Erfüllt, wenn jedes LabelKit-Datum zu **einem** Termin passt; bei mehreren Terminen nennt die gelbe Zeile nur die
  Daten, die zu keinem passen, und alle Termine („… passt zu keinem Ortstermin der Projektzentrale (12.08.2026, 20.08.2026) – bitte prüfen.“).
  Mit einem Termin (auch wenn ein weiterer Termin kein gültiges Datum hat) Bedingung und Text wie bisher. Nur Hinweis, sperrt nichts. Der Satz
  „Am … fand eine Besichtigung statt“ nimmt weiter nur Termin 1; bei mehreren Terminen steht „mit Probenahme“ nur, wenn LabelKit für diesen Tag
  eine Probe hat. Ohne LabelKit-Datum bleibt „mit Probenahme“, bei mehreren Terminen mit gelber Zeile „Kein Probenahmedatum in LabelKit – bitte in 3.
  prüfen …“ (ab 1.26.1, nur Hinweis).
- **Fehlende Unterschrift** (ab 1.20.0, B6): Hinweis mit „Einstellungen öffnen“, wenn im Archivordner unter `_Spektron-Unterschriften` keine PNG für
  den Unterzeichner liegt; nur mit Archivordner (sonst ist unbekannt, welche es gibt), keine Sperre.
- **`_BerichtKit.json` nicht lesbar** (ab 1.18.0, M7: kein JSON, leer, Lesefehler, fremdes Format): BerichtKit schreibt sie nie – rote Zeile über den
  Karten, Eingaben bleiben im Browser, ein gespeicherter Bericht wird vorgemerkt. „Neu anlegen …“ legt zuerst den Inhalt byte-gleich als
  `_BerichtKit.unlesbar.json` in denselben Ordner (eine vorhandene Kopie wird nur nach Nennung ihres Datums ersetzt), dann die neue Datei aus dem
  Formular. Eine Datei einer neueren BerichtKit-Fassung (`version` > 1) bleibt unberührt, ohne „Neu anlegen“.
- **Projekt vor 26.0560 ohne Datei am früheren Ort** (ab 1.18.0, m3): Öffnen legt nichts an (weder `Mitteilungen/_BerichtKit.json` noch „Mitteilungen“);
  Berichtsart und frühere Angaben bleiben im Browser, bis die Datei ohnehin entsteht (gespeicherter Bericht oder eigene Eingabe).
- **Asbestbericht ohne Proben** (m4): Meldung vor jeder Rückfrage und bevor „Mitteilungen“ angelegt wird.
- **Lücken** sperren nicht – Rückfrage vor dem Speichern; die Übergabe ans Büro prüft, ob noch welche in der Word-Datei stehen.
- Nach dem Speichern: `_BerichtKit.json` → `berichte[]` mit `anlagen` (alle Anlage-Dateien, z. B. `Laborergebnisse/<Prüfbericht>.pdf`, `Fotos/Bilddokumentation_….pdf`), `anlagenListe` und `luecken`; Knopf
  „Ans Büro übergeben →“ öffnet `../Projektzentrale/#projekt=<Ordner>&uebergabe=Mitteilungen/<Datei>`.

## Anlagen

`anlagen.js` (ohne Browserteile, `node tests/anlagen.cjs`) erkennt, was im Projektordner liegt, und nummeriert in der **festen
Hausreihenfolge**: Anlage 1 = Prüfbericht(e) (mehrere zählen hoch), dann **Bilddokumentation**, dann **Probenplan**. Das Modul kennt
nur Arten von Anlagen; welche ein Bericht erwartet, sagt das Profil (`PROFILE.asbest`, `PROFILE.brand`). Brandbericht: Prüfberichte
in der Reihenfolge Chlorid, PAK, Asbest/KMF (ein Bericht für mehrere Parameter = eine Anlage), dann Bilddokumentation und Probenplan.
Die frühere Anlage **Sensorische Prüfung auf Brandgeruch** der Projektzentrale (1.12.0–1.24.x) gibt es ab 1.25.0 nicht mehr – die
Einzelbewertungen stehen als Tabelle in 5.6.

| Art | Wo | Erkannt an | Veraltet, wenn … |
|---|---|---|---|
| Bilddokumentation | `Fotos/` | `Bilddokumentation_…pdf`, Teile `…_Teil_1_von_2.pdf` = **eine** Anlage; FotoKit ab 1.29 vermerkt die erzeugte PDF (`bilddoku`); ab 1.18.0 (m9) nie mit der Projektnummer eines anderen Projekts im Namen (Hinweis), ohne Nummer und ohne Vermerk nicht vorgehakt („Projekt unklar“) | FotoKit: `dokuGeaendert` nach `bilddoku.erstellt` (Beschreibungen, Auswahl, Reihenfolge, Projektdaten geändert); BerichtKit selbst: Fotos oder Deckblatt seit der PDF anders (o15) – bei einer Bilddoku **je Termin** (`bilddokus[t]`, ab 1.29.3) nur die Fotos dieses Termins (s. „Mehrere Mitteilungen“) |
| Probenplan | `Pläne/` | `Probenplan <Ordner>.pdf` (alle Geschosse) oder `… - EG.pdf`, `… - OG.pdf` (= eine Anlage), „ (2)“ = neuere Fassung | `.probenplan` nach dem PDF gespeichert |
| Ergebniskarte | `Pläne/` | `Probenplan … - Ergebniskarte.pdf` | wie Probenplan |
| Raumbuch, Wandansichten, Anlage Probenahme | `Mitteilungen/` | PlanKit-Namen `<Nr>_Raumbuch_<Datum>.docx` usw. | Prüfsumme der `.probenplan` laut `_Anlagen-Protokoll.txt` ≠ jetzt; sonst Dateizeit |

- Gefunden und aktuell → angehakt. **Veraltet oder unvollständig → Hinweis und nicht angehakt** (selbst anhaken geht, mit Hinweis).
  Feste Anlagen, die fehlen, stehen grau da mit Link in die App. Jede feste Anlage, die nicht oder mit Mangel im Bericht ist (fehlt,
  veraltet, unvollständig), bekommt zusätzlich einen Hinweis mit Sprung in die App – nichts fällt still heraus. Ergebniskarte, Raumbuch, Wandansichten und Anlage Probenahme
  sind optional: angeboten, nie vorgehakt, angehakt hinter dem Probenplan. „+ Weitere Datei …“ für eigene Anlagen aus dem Projektordner.
- Die eigene Wahl gilt nur für denselben Stand (`form.anlagen[art].key`): eine neu erstellte oder inzwischen veraltete Anlage wird wieder nach der Regel vorgehakt.
- Text: In „2. Probenahme und Untersuchung“ ein Satz „Die Entnahmestellen sind zusätzlich in der Bilddokumentation und im Probenplan dargestellt.“ – je nach Auswahl gekürzt (bis 1.30 mit „(Anlage 2)“ usw.). Ab 1.36.0 folgt in beiden Berichtsarten, nur mit Probenplan als Anlage: „Der Probenplan dient ausschließlich der Dokumentation der Entnahmestellen und -flächen. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln.“ (`bericht-gemeinsam.js` `mitPlanZweck`; nicht in `anlagen.js`, die byte-gleich in der Projektzentrale liegt).
- Bis 1.30: Trug die Bilddokumentation eine andere Anlagen-Nr. als im Bericht (FotoKit „Anlagen-Nr.“), erschien ein Hinweis. Ab 1.31.0 entfällt er (Verzeichnis ohne Nummern).
- Neu gelesen beim Öffnen, wenn das Fenster wieder nach vorn kommt (z. B. aus FotoKit) und vor dem Speichern.
- Beim Speichern: `berichte[].anlagen` = Pfade **aller** Anlage-Dateien (die Übergabe in der Projektzentrale hakt sie vor), `anlagenListe` = `{ nr, art, titel, dateien }`.

## Texte

Aufbau (ab 1.10.0, Vorbereitung für weitere Berichtsarten):

| Datei | Inhalt |
|---|---|
| `bericht-text.js` | Fassade für `app.js` und Tests (`BerichtText`): wählt die Berichtsart nach `form.art` (leer = `asbest`), `BERICHTSARTEN` mit `bereit` |
| `bericht-gemeinsam.js` | Bausteine jeder Berichtsart: Helfer, Lücken, Personen/Rollen, Proben aus LabelKit/ResultKit mit Asbest-/KMF-Befund und Abgleich, Projektsicht, Deckblatt mit/ohne Versicherung, Kopfzeilen, Auftraggeber mit Artikel, Unterschriften, Anlagen; ab 1.14.0 `freitext()` (Schreibweise der Freitextfelder, siehe unten) |
| `bericht-asbest.js` | Berichtsart `asbest` – die Texte unten |
| `bericht-brand.js` | Berichtsart `brand` (Doc „Textbausteine Brand-Sanierungsvorschlag“ + Entscheidungen aus fünf echten Mitteilungen) – ab 1.12.0 das Gerüst: Deckblatt („Schaden vom:“ / „Brandschaden“), Kopf, 1. Veranlassung, 2. Aufgabenstellung, 3. Ortsbesichtigung, 4. Probenahme (ab 1.13.0 mit Chlorid-Material/-Bohrmehl und weiteren Proben aus LabelKit „Sonstige“), 7. Arbeitsschutzmaßnahmen, Unterschriften, Anlagen; ab 1.13.0 5. Befund: 5.2 Chlorid, 5.3 PAK, 5.4 KMF, 5.5 Asbest, 5.6 Brandgeruch (ab 1.23.0 mit Tabelle der Einzelbewertungen, ab 1.25.0 ohne Anlage), 5.7 weitere Untersuchungen (nur, was es gibt; Spanne, Zähl-Absatz, höchster Wert, < BG, Referenzprobe/Freimessung, Ergebnistabellen hinter dem Haken, ab 1.35.0 ohne „Einordnung“, Asbest-Tabelle immer); ab 1.14.0 Freitext: 5.1 Brandlast und Schadenbild, 6. Sanierungsmaßnahmen (Einleitungssatz, 6.1–6.3 nach den Umfang-Haken) bzw. Schlussfolgerungen, 7. Bereich/zweiter Bereich mit eigenem GB/Zusatz, 8. Zusammenfassung („Bereich: Maßnahme“), Asbest-/KMF-Fotos in 4. wie im Asbestbericht. Eigene Angaben der Brand-Seite stehen in `form.brand` (in `_BerichtKit.json` unter `brand`, feldweise gemerkt) |
| `bericht-bewertung.js` | ab 1.13.0: Einordnung der Laborwerte für 5.2/5.3 – Zahlen lesen, BG/n. n., KORROSION-CHLORID v1 (5–10 µg/cm², Einheit umgerechnet) und VdS-Faktor Σ16 EPA-PAK **aus ResultKit `bewertung.ts`/`uebersicht.ts`**, Rolle Referenzprobe/Freimessung aus dem Datenarchiv der Projektzentrale, Anhang B (VDI 3866 Blatt 5) aus `nwg` – dort ändern, hier nachziehen (`tests/brand.cjs` vergleicht die Tabellen, wenn `../resultkit` daneben liegt, und `rolleAuto` mit `../projektzentrale` – in CI Pflicht). Nur hier (ab 1.31.1): `pakSummeUnterBG` – Σ16 EPA-PAK „(n.b.)“ mit allen 16 Einzelwerten < BG zählt als kein Nachweis, unter der Referenz, wenn Σ BG ≤ Referenz |
| `bericht-luecken.js` | je Berichtsart: welche Lücke welches Formularfeld füllt (Zähler, Sprung, gelbe Umrandung) bzw. wo sie sonst zu füllen ist |
| `diktat.js` | ab 1.30.0: „Diktat einfügen …“ – Text aus ChatGPT für die Freitextfelder aufräumen (`aufraeumen`: Markdown → Freitext-Schreibweise, Begrüßung/Angebot/Abschnittsüberschrift weg), ins Feld setzen (`einsetzen`: Vorbelegung 5.1 ersetzen oder fortsetzen, anhängen, ersetzen), ohne Browserteile (Node-Test `tests/diktat.cjs`) |

Berichtsart aus der Projektzentrale: `#projekt=<Ordner>&art=asbest|brand`. Eine Berichtsart, die noch nicht bereit ist, zeigt
„kommt bald“ mit Knopf „Asbestbericht öffnen“ – nie einen Bericht der falschen Art; hat sie schon ein Modul (Brand), daneben
„Vorschau ansehen (noch nicht fertig)“ (`&vorschau=1`): Formular und Vorschau wie sonst, das Modell trägt aber immer die Sperre
„noch im Aufbau“ (`bericht-text.js` `BEREIT`). `form.art` ist eine Vorgabe und steht nicht in `_BerichtKit.json`.

Die Asbest-Texte folgen dem Doc „Textbausteine Asbest-Untersuchungsbericht“ (Stand 30.10.2026):
Veranlassung (Probenahme durch uns / zugestellte Probe mit Gewährleistungssatz), Probenahme und Untersuchung, Befund mit Tabelle 1
(immer, auch bei einer Probe), Schlussfolgerungen (TRGS 519; KMF nach TRGS 905 Fassung 2026 und TRGS 521), Unterschriften
(Sachverständige(r) allein oder mit Messtechniker; zugestellt: nur Sachverständige(r)), Anlagenverzeichnis je Prüfbericht.
Die Formatierung (A4, Arial 12, 1,5-zeilig, Deckblatt mit Logo, Kopfzeilen, „Seite X von Y“) baut `bericht-docx.js` – für jede
Berichtsart gleich; alle Texte (auch der Titel) kommen aus dem Modell. Blöcke: Absatz `p`, Unterüberschrift `h2` (kursiv, z. B. „5.1 …“;
mit `stufe: 2` Zwischentitel ohne Nummer), Aufzählungspunkt `li` (Word-Liste), Foto `fig` (Bildunterschrift Text oder Runs), Tabelle `tab`
mit `spalten` (Breiten in twips, zusammen 9070; ohne Angabe gleich breit) und `ohneUmbruch` (z. B. Labor-Nr.). Runs: Text, `{ gap }`, `{ b }` (fett).

**Freitext-Schreibweise** (ab 1.14.0, alle Freitextfelder des Brandberichts): neue Zeile = neuer Absatz · `- Text` Aufzählung ·
`## Titel` kursiver Zwischentitel ohne Nummer · `[Abb: Datei]` allein in einer Zeile = Foto mit „Abb. n: …“ (Bildunterschrift = Beschreibung
aus FotoKit; eigene mit `[Abb: Datei | Text]`) · `**fett**` · `[Großbuchstabe …]` bleibt eine gelbe Lücke mit Kommentar. In
„8. Zusammenfassung“ ist jede Zeile ein Aufzählungspunkt, „Bereich: Maßnahme“ setzt den Bereich fett. Abbildungen laufen durch den ganzen
Bericht (erst die Asbest-/KMF-Fotos in 4., dann 5.1, 6., 7., 8.). Leeres Feld → Lücke mit Anweisung (5.1: auch, wenn nur die Vorbelegung
„Der Brand ereignete sich “ dasteht); „Zusatz“ in 7. ist optional.

**Diktat einfügen** (ab 1.30.0): Unter jedem Freitextfeld steht „Diktat einfügen …“. Der Knopf liest die Zwischenablage
(`navigator.clipboard.readText`, z. B. nach „Kopieren“ in ChatGPT) und zeigt im Dialog links den Text wie kopiert, rechts so, wie er ins
Feld kommt (`diktat.js`). Lässt der Browser die Zwischenablage nicht lesen (gesperrt, z. B. am Terminalserver), bleibt links ein leeres
Feld zum Einfügen mit Strg+V. Leeres Feld oder nur die Vorbelegung → „Einfügen“ (beginnt das Diktat klein, geht es hinter „Der Brand
ereignete sich “ weiter), sonst „Unten anhängen“ / „Feld ersetzen“. Strg+V direkt im Feld fügt unverändert ein (ab 1.30.1; in 1.30.0
räumte es auf und machte aus „> 100 µg/m²“ unbemerkt „100 µg/m²“). Vergleichszeichen (`>`, `<`, `≥`, `≤`, `+`) am Zeilenanfang bleiben
auch im Dialog – kein Markdown-Zitat, keine Aufzählung.
**Schreibweise nach DIN 5008** (ab 1.31.0, nur in der Word-Datei): `dinText` in `bericht-docx.js` setzt im Text (Absätze, Aufzählungen,
Bild- und Tabellenunterschriften, Tabellenzellen, Ort/Datum, Unterschriften) den Bis-Strich „5 – 20 %“, den Gedankenstrich „ – “,
deutsche Anführungszeichen und geschützte Leerzeichen (mehrteilige Abkürzungen wie „z. B.“, Zahl und Einheit, „Abb. 1“, „Probe 9“, „VDI 3866“,
„ca. 10“, „< 0,5“). Nicht im Deckblatt, im Kopf der Folgeseiten (Kennzeilen, die BüroKit und die Projektzentrale lesen), in Lücken und in
Spalten ohne Umbruch (Labor-Nr.). Dazu Sprache Deutsch und automatische Silbentrennung (höchstens zwei Trennstriche untereinander) und die Telefonnummer im Kopf des
Deckblatts nach DIN 5008: „Tel: 02405 41848-0“ (vorher „02405-418 480“).
Zwischentitel aus dem Freitext (`h2` mit `stufe: 2`, z. B. Räume) haben ab 1.31.0 keine Gliederungsebene mehr – Word zeigte sonst jeden Raum
im Navigationsbereich als eigenen Abschnitt; dort stehen nur noch „1. …“ und „5.1 …“.
**Anlagenverzeichnis ohne Nummern** (ab 1.31.0, Wunsch Dr. S): Am Ende steht „Anlagen“, darunter je Anlage „Benennung:“ ⇥ Dateiname
(ohne Endung), z. B. „Bilddokumentation:“ ⇥ „26.0123_Musterstadt“. Prüfberichte stehen als „Prüfbericht, Nr.:“ ⇥ Nr. ⇥ (Labor); mehrere
Dateien oder Prüfberichte derselben Benennung stehen untereinander, die Benennung nur in der ersten Zeile. Modell:
`anlagenVerzeichnis` aus `anlagenAusgabe` (`bericht-gemeinsam.js`), Vorschau und Word gleich. Die Verweise im Text tragen keine Nummer mehr
(„… im beigefügten Prüfbericht AR-… dokumentiert.“ statt „… (Anlage 1) dokumentiert.“), die Hinweise auf die Anlagen-Nr. für FotoKit entfallen.
`anlagenListe` mit Nummern (für das BüroKit-Anschreiben) bleibt unverändert.
`optionen.din = false` schreibt die Word-Datei wie vor 1.31.0 (nur für Tests). Tests: `tests/din5008.cjs`, Golden-Dateien, `tests/browser.cjs`.
Jede Lücke (`{ gap }`) wird gelb und bekommt ihren Kommentar in `bericht-docx.js` (außer in der Kopfzeile der Folgeseiten) – das
Modell kennt keine Kommentare.

## Mehrere Mitteilungen (ab 1.28.0)

Hat die Projektzentrale für ein Projekt **weitere Mitteilungen** angelegt (`_Projekt.json` → `weitereMitteilungen`, je Eintrag `id`, `nr`,
`termine`, `auftraege`), schreibt BerichtKit **einen Bericht je Mitteilung**. Projekte ohne gültige Einträge sehen genau aus wie bis 1.27.0.

- **Welche Mitteilung:** `&mitteilung=<id>` im Link (gilt nur für das Projekt im Link, fällt bei Projektwechsel weg). Ohne Link: Kacheln
  „Für welche Mitteilung?“; vorgewählt ist die mit der nächsten freien Nummer (noch keine Datei), sonst die neueste nicht beim Büro. Die Wahl
  merkt sich der Browser je Projekt. Unbekannte Kennung → gelbe Zeile. Nummer aus dem Eintrag; heißt die Datei anders, gilt der Dateiname (Hinweis).
- **Beim Büro** (Aufgabe offen in `_Spektron-Buero`): nur „Entwurf herunterladen“, Hinweis auf „Zurückholen“ in der Projektzentrale.
- **Proben und Werte nur über den Laborauftrag** (`laborauftraege.js`, byte-gleich mit der Projektzentrale): Proben der Aufträge dieser
  Mitteilung, Prüfberichte wie die Projektzentrale (`Mitteilungen.pruefberichteFuer`). Ein Prüfbericht mit Proben beider Aufträge kommt in
  beide Berichte, je nur mit den eigenen Werten (gelbe Zeile). Proben ohne Auftrag (neu nach dem letzten Auftrag) in keinem Bericht (gelb).
  Ist die Zuordnung gerade nicht sicher (ResultKit-Übernahme veraltet, Kennungen passen nicht zu LabelKit, LabelKit nicht lesbar, Mitteilung ohne oder mit
  unbekanntem Auftrag, LabelKit mit nur einem Auftrag bei einer weiteren Mitteilung): Speichern gesperrt mit Grund. Die 1. Mitteilung mit nur einem Auftrag: alle Proben, gelbe Zeile.
  Berichtsart, „Datum weicht ab“ und Stand bleiben über **alle** Proben des Projekts.
- **Prüfbericht in ResultKit einer Mitteilung zugeordnet** (ab 1.33.0, ResultKit 2.8.0, `_Ergebnisse.json` → `berichte[].mitteilung`, z. B. `"m2"`):
  Regel MITTEILUNG-JE-BERICHT v1, gleich in ResultKit `src/mitteilung.ts` und Projektzentrale `mitteilungen.js` (`wahlAus`, `pruefberichteFuer`).
  Bericht mit Wahl → ganz in diese Mitteilung (alle seine Proben), in keine andere; ohne Wahl wie oben nach dem Laborauftrag. Eine Probe aus LabelKit
  fällt aus ihrer Mitteilung nur heraus, wenn jeder Prüfbericht, der sie nennt, woanders hin gewählt ist. Gilt auch mit nur einem Auftrag in LabelKit
  (dann darf eine weitere Mitteilung mit eigenen Prüfberichten speichern). Eine Wahl, deren Mitteilung es nicht gibt, zählt nicht (gelbe Zeile).
  Ohne jede Wahl alles wie bis 1.32 (`filter`, `handLage`, `mitHand` in `bericht-mitteilung.js`).
- **Texte:** 3. Ortsbesichtigung mit den Terminen der Mitteilung („mit Probenahme“ je Termin); Brandgeruch nur in der Mitteilung mit Termin 1.
- **Anlagen je Termin** wie die Projektzentrale (`bilddokuJeMitteilung`, `planJeMitteilung`, `wordJeMitteilung`): über alle Tage zuerst
  „alle Termine“, sonst je Tag; Plan und Anlage Probenahme ohne Termin-Teil = Termin 1, nie für einen anderen Termin
  (auch wenn es noch keine Datei mit Termin im Namen gibt). Mitteilung ohne Ortstermin: keine Anlage je Termin (gelb). Fehlt etwas → gelbe Zeile. Raumbuch/Wandansichten: „enthält Proben aller Ortstermine“.
- **Stand der Bilddoku je Termin** (ab 1.29.3, Fehler 4a der Spektron-Tour): FotoKit 2.7 merkt in `bilddokus[t].bestand` nur die Fotos dieses
  Termins, auch aus Unterordnern („Ordner/Datei“). BerichtKit liest dafür die Fotos direkt in „Fotos“ und eine Ebene darunter (wie FotoKit: nicht
  in Ordnern, deren Name leer ist oder mit „_“/„.“ beginnt) und nimmt nur die, die FotoKit diesem Termin zugeordnet hat
  (`Mitteilungen.bilderJeTermin`: Unterordner → `ordnerTermine[Ordner]`, direkt in „Fotos“ → `bilder[Datei].termin`, sonst `ordnerTermine[""]`;
  „alle Termine“ → alle Fotos). Foto dieses Termins dazu, weg oder umbenannt → „veraltet“; Foto eines anderen Termins → nicht. Ein Unterordner,
  der sich nicht lesen lässt, zählt als leer (dann eher „veraltet“). Bis 1.29.2 galt eine solche Doku immer als „veraltet“. Hat das Projekt
  nur noch einen Termin, aber gemerkte Dokus je Termin (früher mehrere Termine), zählen alle Fotos zu Termin 1 – wie in FotoKit. Ohne
  `bilddokus` (nie mehrere Termine) wie bisher; die Projektzentrale (ohne Fotoliste) rechnet unverändert.
- **Eingaben je Mitteilung** unter `form.jeMitteilung.<id>` (Datum, Probenahmedatum, Auswahl, Anlagen, Probenehmer, Brand-Texte); projektweit
  bleiben Umfang, Brandort, Referenz und Angaben je Probe. Die 1. Mitteilung schreibt wie bisher oben.
- **`_BerichtKit.json`:** Einträge in `berichte` zusätzlich mit `mitteilungId` und `titel`; oben nichts Neues, Version bleibt 1 (1.27.0 liest und schreibt weiter).
- Links „Übergabe“ und LektorKit tragen `&mitteilung=`. Regeln: `bericht-mitteilung.js`, Tests `tests/mitteilung.cjs`, `tests/mitteilungen-browser.cjs`.

## Ergebnistabellen Chlorid/PAK (ab 1.37.0 immer im Bericht, ab 1.35.0 ohne „Einordnung“)

Der Haken „Ergebnistabellen Chlorid/PAK in 5.“ ist ab 1.37.0 vorbelegt an (bis 1.36.0 aus) und im Einzelfall abwählbar; die Tabellen gibt es,
sobald Ergebnisse von Wischproben vorliegen. Gespeichert wird nur, was jemand selbst geändert hat (`nurEigene`): Angefangene Berichte, in denen
der Haken nie angefasst wurde, bekommen die Tabellen beim nächsten Öffnen. Ein gespeichertes `brand.tabellen: false` ist immer eine eigene Wahl und bleibt.

Spalten in 5.2 und 5.3: Probe, Labor-Nr., Entnahmestelle, Wert (Einheit im Kopf). Die Einordnung steht nicht mehr als eigene Spalte da:
Überschreitungen sind in der Wert-Spalte fett auf grauem Grund (`hervor: [[Zeile, Spalte]]` im Tabellenblock), die Zeile unter der Tabelle
(`legende`) nennt den Vergleichswert, nicht einzuordnende Proben und die Bedeutung von „(n.b.)“. Hervorgehoben wird Chlorid über 10 µg/cm²
(`CL_HERVOR`, der Bereich 5 bis 10 nicht) und PAK ab der gewählten Hintergrundreferenz (`PAK_HERVOR`), auch bei Referenzproben und
Freimessungen. Ohne gewählte PAK-Referenz gibt es keine Hervorhebung und keinen Vergleichswert. Gebaut in `ergTabelle` (`bericht-brand.js`).

## Eigene Asbest-Nummern (ab 1.34.0)

LabelKit (ab 5.12.0) kann die Asbestproben eines Projekts in einem eigenen Kreis führen: Feld `asbestNummern: "A"` oben in der Datei,
`_nr` bleibt eine Zahl, die Kennung ist dann `A<_nr>` (A1, A2 …); PAK, Chlorid und Sonstige bleiben `P<n>`. Laboraufträge tragen die
A-Nummern in `asbest: [1, 2]` neben `proben` (`laborauftraege.js`). BerichtKit nimmt die Kennung über `lkVorsilbe(lk, liste)`; ResultKit-Labels
und Laborreferenzen „Probe A5“ werden über `refLabel` erkannt (`probenSammeln` gibt dann `nrText: "A5"` mit). Ohne das Feld alles wie bisher
(Golden-Tests unverändert).

## Proben aus dem Lager (ab 1.29.0)

Eine Rückstellprobe, die LabelKit (ab 5.6.0) aus LagerKit übernommen hat, trägt `ausLager: { id, probe, projekt }`. Erkannt wird **nur** an diesem
Feld (Objekt, `id` nicht leer; nicht storniert) – nie an Texten (das Bohrkern-Segment „R“ bleibt, wie es ist). Ohne solche Probe läuft alles wie bis 1.28.0.

- **Satz** (`bericht-gemeinsam.js` `lagerSaetze`, Wortlaut nur in `LAGER_SATZ`): „Probe 14 wurde am 12.08.2026 entnommen und als Rückstellprobe aufbewahrt
  und am 29.11.2026 zur Untersuchung an das Labor gegeben.“ Ein Satz je Gruppe gleicher Daten, nach Datum sortiert; keine Projekt- und keine R-Nummer.
  Brandbericht: eigener Absatz in 3. nach dem Besichtigungssatz; Asbestbericht („Probenahme durch uns“): in 2. vor „Die Entnahmestelle(n) … Tabelle 1“.
- **Probenahmedatum:** nur `datum` der LabelKit-Probe (LagerKit wird nicht gelesen); fehlt es → „[Probenahmedatum]“ + gelbe Zeile.
- **Labordatum:** Nachauftrag (Kennung a2 …) → Tag des Auftrags (`laborauftraege.js`). Auftrag 1 / ohne Kennung → nur die **Namen** in
  „Laboraufträge“ (`<Nr>_<Art>_<T.M.JJJJ>_Laborübergabe.xls` wie LabelKit auch „ (1)“/.xlsx, ohne „_Auftrag-n_“, nur mit der eigenen Projektnummer, NFC, auch „Laboruebergabe“; Sonstige und Chlorid_Bohrmehl zusammen),
  nur ab dem Tag, an dem die Nummer der Probe fest wurde; **genau ein Tag** → Datum, sonst „[Datum Laborauftrag]“ + gelbe Zeile mit Grund.
  Neue Probe ohne Auftrag (es gibt schon Kennungen) oder Nummer noch nicht fest → Lücke. Der Ordner wird nur gelesen, wenn es eine Probe aus dem Lager gibt.
- **„mit Probenahme“, Ersatz für fehlenden Termin 1, Regel 1.26.0** rechnen ohne Proben aus dem Lager (für die übrigen Proben, auch Brandgeruch, wie bis 1.28.0);
  gibt es nur Proben aus dem Lager, kein „mit Probenahme“ – auch bei einem Termin. Das Datum einer Probe mit gültiger Herkunft ist nie ein Besichtigungstag.
  Mitteilung ohne Termin, nur Proben aus dem Lager → 3. nur der Satz (gelbe Zeile, wenn Anwesende eingetragen sind).
- **„Datum weicht ab“** übergeht Proben aus dem Lager (keine Ersatzzeile). Asbestbericht: „Am … wurde(n) durch … entnommen“ nur mit den neuen Proben.
- **Doppelte Herkunft** (zwei Proben mit derselben `ausLager.id`, auch eine stornierte): beide als normale Proben, gelbe Zeile. Tests: `tests/lagerprobe.cjs`,
  Vorlagen `tests/daten/labelkit-5.6.0-lager-*.json` (von LabelKit 5.6.0 mit dem LagerKit-0.3.0-Kern geschrieben).

## Tests

```
node tests/text.cjs              # alle Berichtsvarianten (Textbausteine); mit ../aidkit: Kern-ID-Muster gleich (AIDKIT_PFLICHT)
node tests/anlagen.cjs           # Anlagen: erkennen, Hausreihenfolge, veraltet, mehrteilig
node tests/berichtsart.cjs       # Berichtsart wählen, Bausteine, Word: Spaltenbreiten je Tabelle, Unterüberschrift
node tests/asbest-golden.cjs     # Asbestbericht festgeschrieben (Beispielberichte); gewollte Änderung: --neu, Diff ansehen
node tests/asbest-nummern.cjs    # ab 1.34.0: eigene Asbest-Nummern A1, A2 … (LabelKit 5.12.0, asbestNummern "A")
node tests/brand.cjs             # Brandbericht: Regeln aus den Textbausteinen (erfundene Daten tests/daten/brand.cjs); mit ../resultkit: Einordnung gleich, mit ../projektzentrale: Rolle gleich
node tests/brand-golden.cjs      # Brandbericht festgeschrieben (fünf Beispiele); gewollte Änderung: --neu, Diff ansehen
node tests/uebung.cjs            # Kennzeile „ÜBUNG“ (uebung: true), ohne Übung Word byte-gleich mit 1.29.1 (braucht Git-Historie; mit soffice auch Seitenzahl)
node tests/luecken-kommentare.cjs  # Word-Kommentar je Lücke (Asbest und Brand, Kopf-Lücken über alle Kombinationen); mit ../projektzentrale: word-luecken.js findet dieselben Lücken
                                   # --beispiel <datei.docx> / --brand <Ordner>: Dateien zum Ansehen (z. B. in LibreOffice)
                                   # (--beispiel <datei.docx> schreibt eine Datei mit vielen Lücken zum Ansehen)
node tests/diktat.cjs            # ab 1.30.0: Diktat aus ChatGPT aufräumen und einsetzen (Vorbelegung 5.1, anhängen, ersetzen), Knopf je Freitextfeld
node tests/sw.cjs                # Offline-Dateien vollständig; Leiste gleich wie LabelKit (falls ../labelkit daneben)
node tests/spektron-ordner.cjs   # gemeinsames Modul (mit ../projektzentrale byte-gleich)
node tests/ortstermine-gleich.cjs  # ortstermine.js mit ../projektzentrale byte-gleich (ORTSTERMINE_PFLICHT)
node tests/mitteilungen-gleich.cjs   # mitteilungen.js mit ../projektzentrale byte-gleich (MITTEILUNGEN_PFLICHT)
node tests/laborauftraege-gleich.cjs # laborauftraege.js mit ../projektzentrale byte-gleich (MITTEILUNGEN_PFLICHT)
node tests/bilddoku-termin.cjs   # ab 1.29.3: Bilddoku je Termin mit Fotos im Unterordner (FotoKit-Datei von 2.7.1), Gegenfälle; ohne Fotoliste und mit einem Termin gleich wie 1.29.2 (braucht Git-Historie)
node tests/mitteilung.cjs        # ab 1.28.0: Bericht je Mitteilung – Proben über den Laborauftrag, Sperren, Texte und Anlagen je Termin, Eingaben je Mitteilung
node tests/lagerprobe.cjs        # ab 1.29.0: Proben aus dem Lager – Satz, Labordatum, „mit Probenahme“, Asbestbericht 2. (Vorlagen von LabelKit 5.6.0)
node tests/kopien-resultkit.mjs  # Beschreibungsvergleich (beschreibungKey/beschreibungWeichtAb) gleich wie ResultKit src/ergebnisse.ts (../resultkit; RESULTKIT_PFLICHT)
node tests/browser.cjs           # im Browser: öffnen, Vorschau, Einstellungen, Word-Datei; ab 1.18.0 Audit-Fälle M2/M3/M4/M7/m3/m4 (Playwright)
node tests/mitteilungen-browser.cjs # im Browser: Link, Kacheln, Speichern wie die Projektzentrale, beim Büro, zwei Fenster, 1.27.0 danach (braucht Git-Historie)
node tests/lagerprobe-browser.cjs # im Browser: Satz in Vorschau und Word (Z1, A1), Projekt ohne Lagerprobe byte-gleich mit 1.28.0 (braucht Git-Historie)
node tests/fotos-unterordner.cjs # im Browser: Fotos in Unterordnern von „Fotos“ (FotoKit ab 2.7.0) – Vorschau und Word über „Unterordner/Datei“, nur eine Ebene (Playwright)
node tests/bilddoku-termin-browser.cjs # im Browser: Bilddoku Termin 2 im Unterordner angehakt und im Eintrag, Termin 1 auch, „_…“/tiefere Ordner nicht, Foto dazu → „veraltet“ (Playwright)
node tests/diktat-browser.cjs   # im Browser: „Diktat einfügen …“ – Zwischenablage, Dialog, Einfügen/Anhängen/Ersetzen, gesperrte Zwischenablage, Strg+V im Feld unverändert (Playwright)
node tests/entwurf-browser.cjs  # im Browser: Bericht mit Lücken als „…_ENTWURF.docx“, Vermerk unter „entwuerfe“, vorhandene Dateien, Herunterladen, beim Büro, ohne Lücken (Playwright)
node tests/uebung-browser.cjs   # im Browser: Übungsprojekt – Kennzeile in Vorschau und gespeichertem Word, Dateiname wie immer (Playwright)
node tests/render-beispiele.cjs <Ordner>   # Beispielberichte als .docx zum Ansehen (nicht in CI)
```

## Drittanbieter

- `vendor/docx.iife.js` – [docx](https://github.com/dolanmiu/docx) 9.8.1, MIT-Lizenz (`vendor/docx-LICENSE.txt`)
- `fonts.css` – IBM Plex Sans/Mono, SIL Open Font License 1.1

## Versionen

Version und Änderungen stehen in `app.js` (`APP_VERSION`, `CHANGELOG`) und erscheinen in der App unter „Mehr …“ › „Über BerichtKit“.
