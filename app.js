/* BerichtKit – Untersuchungsbericht (Word) aus den Spektron-Projektdaten; Berichtsart über #…&art= (asbest = Asbestbericht,
   brand = Brandbericht ab 1.14.0; eine künftige Berichtsart im Aufbau nur als Vorschau mit #…&art=<art>&vorschau=1).
   Liest nur: _Projekt.json (Projektzentrale), *_Daten.json (LabelKit), _Ergebnisse.json (ResultKit), _Bildumbenenner.json + Fotos (FotoKit).
   Schreibt nur: die Word-Datei in „Mitteilungen“ und – über „Einstellungen“ – _Spektron-BerichtKit.json im Archivordner.
   Laborwerte und Probenbezeichnungen werden nie bearbeitet; fehlende Angaben erscheinen im Bericht gelb markiert. */
'use strict';
const APP_VERSION = '1.40.0';
const APP_DATE = '29.12.2026';
const CHANGELOG = [
  ['1.40.0', '29.12.2026', 'Brandbericht: Neue Felder „Bewertung der Chlorid-Bohrmehlproben“ und „Bewertung der PAK-Materialproben“ unter „Befund & Texte“ (nur wenn es solche Ergebnisse gibt). Chlorid-Bohrmehlproben stehen ab zwei Proben in einer Tabelle nach Tiefe (0–2, 2–5, 5–10 mm), eine Zeile je Stelle. Der Text steht direkt hinter den Werten; bisher blieb dort immer eine gelbe Lücke, und der Bericht ließ sich nur als Entwurf speichern. Fehlen Laborergebnisse, nennt BerichtKit jetzt auch Material-, Bohrmehl- und weitere Proben (bisher nur Wischproben). Wird nach dem Speichern noch etwas geändert, ist „Erneut speichern“ wieder der Hauptknopf, damit nicht der alte Stand ans Büro geht.'],
  ['1.39.1', '29.12.2026', 'Fehlersuche: Wer beim Wechsel in ein anderes Projekt noch in einem Feld stand, findet den Text jetzt im richtigen Projekt – vorher landete er im neuen. Getippter Text geht beim Aktualisieren der Seite nicht mehr verloren (Brandort, Anwesende, Versicherer, Labor, Begründung Referenz). Die Textfelder im Brandbericht ragen bei langen Fotonamen nicht mehr aus der Karte. Einstellungen lassen sich auch ohne offenes Projekt öffnen, ohne dass Namen und Rollen leer erscheinen; eine nicht lesbare Einstellungsdatei wird nur nach Rückfrage überschrieben. In FotoKit gedrehte oder neu zugeordnete Fotos erscheinen nach der Rückkehr ins Fenster gleich in der Vorschau. Eine rote Meldung verschwindet, sobald das Speichern geklappt hat. „Mitteilung Nr.“ nimmt nur ganze Zahlen, Datumsfelder nur vierstellige Jahre.'],
  ['1.39.0', '28.12.2026', 'Zwei Bilddokumentationen im Bericht: Wurden in FotoKit (ab 2.20.0) die normalen Fotos und die Asbest-Fotos getrennt erstellt, gehören beide PDFs zur Anlage „Bilddokumentation“ und stehen je mit eigener Zeile unter „Anlagen“. Ist eine der beiden nicht mehr aktuell, steht der gewohnte Hinweis da. Mit nur einer Bilddokumentation bleibt alles wie bisher.'],
  ['1.38.3', '28.12.2026', 'Steht im Prüfbericht als Asbestgehalt „0 %“, gilt die Probe als „kein Asbest nachgewiesen“ – jetzt in allen Spektron-Apps gleich. Nennt der Prüfbericht eine Asbestart (z. B. Chrysotil), bleibt es „nachgewiesen“.'],
  ['1.38.2', '27.12.2026', 'Wird ein anderes Projekt geöffnet, während BerichtKit das vorige noch liest (z. B. zweimal kurz hintereinander aus der Projektzentrale), stehen keine Laborergebnisse, Proben oder Projektdaten des vorigen Projekts mehr im Bericht des neuen.'],
  ['1.38.1', '23.12.2026', 'Word-Datei: In der Kopfzeile ab Seite 2 steht zwischen Logo und Text nur noch eine Leerzeile statt zwei – im Brand- und im Asbestbericht. Alles andere bleibt wie bisher.'],
  ['1.38.0', '23.12.2026', 'Hat der Bericht noch Lücken, wird er jetzt als Entwurf gespeichert: Der Dateiname endet auf „_ENTWURF“, die Lücken stehen wie bisher gelb im Text. Den Bericht in Word fertig schreiben und danach in der Projektzentrale auf „Entwurf ist fertig“ klicken – dort bekommt er seinen fertigen Namen. Ein schon vorhandener fertiger Bericht wird dabei nicht angetastet. Ohne Lücken bleibt alles wie bisher.'],
  ['1.37.0', '22.12.2026', 'Ergebnistabellen Chlorid und PAK (5.2/5.3) stehen jetzt immer im Bericht, sobald es Ergebnisse von Wischproben gibt. Der Haken „Ergebnistabellen Chlorid/PAK in 5.“ ist vorbelegt und lässt sich im Einzelfall abwählen – dann steht wie bisher der Verweis auf den Prüfbericht da. Auch angefangene Berichte bekommen die Tabellen, wenn der Haken dort nie angefasst wurde. Wer ihn selbst abgewählt hat, behält den Bericht ohne Tabellen. Bei nur einer Wischprobe heißt es „Das Ergebnis ist in Tabelle 1 aufgeführt.“'],
  ['1.36.0', '22.12.2026', 'Zweck des Probenplans im Bericht: Ist ein Probenplan als Anlage dabei, steht hinter dem Verweis auf ihn jetzt „Der Probenplan dient ausschließlich der Dokumentation der Entnahmestellen und -flächen. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln.“ – im Brandbericht in „4. Probenahme“, im Asbestbericht in „2. Probenahme und Untersuchung“. Berichte ohne Probenplan bleiben wie bisher.'],
  ['1.35.0', '22.12.2026', 'Ergebnistabellen Chlorid und PAK (5.2/5.3) ohne die Spalte „Einordnung“: Überschreitungen stehen in der Ergebnisspalte fett auf grauem Grund – Chlorid über 10 µg/cm², PAK ab der gewählten Hintergrundreferenz. Eine Zeile unter der Tabelle nennt den Vergleichswert, erklärt „(n.b.)“ und nennt Proben, die sich nicht einordnen lassen. Die Spalte „Entnahmestelle“ ist dafür breiter. Sätze im Text und Berichte ohne Ergebnistabellen wie bisher.'],
  ['1.34.0', '15.12.2026', 'Eigene Asbest-Nummern: Führt LabelKit (ab 5.12.0) die Asbestproben eines Projekts als A1, A2 …, heißen sie auch im Bericht so – in der Probentabelle, in den Sätzen („In Probe A1 …“), bei Lagerproben und im Abgleich mit dem Laborauftrag. Laborreferenzen „Probe A5“ werden erkannt, Fotos „A5“ zugeordnet. PAK-, Chlorid- und sonstige Proben behalten ihre Nummern. Ohne A-Nummern in LabelKit alles wie bisher.'],
  ['1.33.0', '14.12.2026', 'Mehrere Mitteilungen: Ist ein Prüfbericht in ResultKit (ab 2.8.0) von Hand einer Mitteilung zugeordnet, kommt er mit allen seinen Proben nur in deren Bericht – auch eine Nachanalyse an Proben einer früheren Runde und Projekte, in denen LabelKit nur einen Laborauftrag kennt. Die anderen Berichte sagen in einer gelben Zeile, wohin er gegangen ist. Ohne Zuordnung in ResultKit alles wie bisher (nach dem Laborauftrag).'],
  ['1.32.0', '14.12.2026', 'Brandbericht: Texte schon fertig machen, bevor die Laborergebnisse da sind. Gibt es in LabelKit Chlorid- bzw. PAK-Proben, aber noch kein Ergebnis in ResultKit, stehen 5.2 Korrosionsschäden und 5.3 Organische Schadstoffe jetzt trotzdem im Bericht – mit dem festen Text (VdS 2357, Hintergrundreferenz PAK) und gelben Platzhaltern „[Chlorid-Ergebnisse folgen]“, „[Abschluss Chlorid folgt mit den Ergebnissen]“ und „[PAK-Ergebnisse folgen]“. Sie zählen bei „Stellen noch offen“ mit (ResultKit › Laborergebnisse übernehmen) und füllen sich von selbst, sobald der Prüfbericht übernommen ist. Die Nummern 5.x bleiben dabei gleich. Mit Ergebnissen unverändert.'],
  ['1.31.2', '14.12.2026', 'Ein heruntergeladener Entwurf zählt nicht mehr als Mitteilung: Landet „Entwurf herunterladen“ im Ordner „Mitteilungen“ (z. B. „1._Mitteilung_99.9002_ENTWURF.docx“), schlug BerichtKit beim nächsten Öffnen die 2. Mitteilung vor – auf Deckblatt, im Dateinamen und unter „Bericht & Auftrag“. Dateien mit „Entwurf“, „Vorlage“ oder „Vorbereitung“ im Namen zählen jetzt nicht mehr mit (wie in der Projektzentrale, „nur Entwurf (nicht versenden)“). Eine fertig gespeicherte Mitteilung zählt wie bisher.'],
  ['1.31.1', '14.12.2026', 'Brandbericht, 5.3 Organische Schadstoffe: Eine PAK-Wischprobe, bei der alle 16 Einzelverbindungen unter der Bestimmungsgrenze liegen, zählt jetzt mit. Eurofins schreibt für deren Summe „(n.b.)“ („nicht berechenbar“) – bisher fiel die Probe deshalb aus dem Zähl-Satz („Von den zwei PAK-Wischproben …“ statt drei) und es kam der Hinweis „nicht einzuordnen“. Jetzt liest BerichtKit dafür die Einzelwerte aus dem Prüfbericht: Stehen alle 16 da und sind „< BG“ oder „n. n.“, liegt die Probe unter der Hintergrundreferenz (wenn auch die Summe der Bestimmungsgrenzen sie nicht übersteigt, z. B. 16 × 0,5 = 8 ≤ 10 µg/m²), steht im Satz „Bei Probe … war keine der untersuchten PAK-Einzelverbindungen oberhalb der Bestimmungsgrenze nachweisbar.“ und in der Tabelle als „unter Referenz“. Der Wert selbst bleibt wie im Prüfbericht („(n.b.)“). Fehlen Einzelwerte, bleibt es beim Hinweis – nichts wird erraten.'],
  ['1.31.0', '10.12.2026', 'Weniger Abschnitte in Word: Die Zwischentitel aus den Textfeldern (z. B. „Küche (Brandraum)“) stehen nicht mehr als eigene Abschnitte im Navigationsbereich von Word – dort stehen nur noch die nummerierten Überschriften (1., 5.1 …); im Bericht sehen sie aus wie bisher. Word-Datei nach DIN 5008 geschrieben: Bereiche mit Bis-Strich „5 – 20 %“ (statt „5 - 20 %“ oder „5–20“), Gedankenstrich „ – “ statt „ - “, deutsche Anführungszeichen „…“, und geschützte Leerzeichen, damit Word „z. B.“, „50 °C“, „12,3 µg/cm²“, „Abb. 1“, „Probe 9“ oder „VDI 3866“ nicht über zwei Zeilen trennt. Die Telefonnummer im Kopf des Deckblatts steht jetzt als „02405 41848-0“. Anlagenverzeichnis neu: Am Ende steht „Anlagen“ und darunter je Anlage, was sie ist, und der Dateiname (z. B. „Bilddokumentation: 26.0123_Musterstadt“), Prüfberichte als „Prüfbericht, Nr.:“ mit Nummer und Labor – ohne „Anlage 1:“, „Anlage 2:“ … Auch im Text steht keine Anlagen-Nummer mehr („(Anlage 3)“ fällt weg). Dazu ist die Word-Datei jetzt auf Deutsch eingestellt (Rechtschreibprüfung) und trennt Wörter automatisch – im Blocksatz entstehen so keine großen Lücken mehr zwischen den Wörtern. Sonst bleiben Deckblatt, Kopfzeilen, Lücken und gespeicherte Angaben unverändert.'],
  ['1.30.1', '07.12.2026', 'Diktat einfügen sicherer: Strg+V in einem Textfeld fügt wieder genau das ein, was kopiert wurde – aufgeräumt wird nur noch über „Diktat einfügen …“ mit Vorschau. Ein Größerzeichen am Zeilenanfang bleibt jetzt immer stehen: Aus „> 100 µg/m²“ wurde bisher „100 µg/m²“, weil es wie ein Zitatzeichen von ChatGPT aussah – das hätte den Befund verändert. Ebenso bleibt ein „+“ am Zeilenanfang (z. B. „+ 5 °C“) und wird keine Aufzählung mehr.'],
  ['1.30.0', '07.12.2026', 'Diktat einfügen: Unter jedem Textfeld des Brandberichts (5.1 Brandlast und Schadenbild, 6., 7. Zusatz, 8.) steht „Diktat einfügen …“. Vor Ort in ChatGPT diktiert, dort „Kopieren“ – hier holt der Knopf den Text aus der Zwischenablage und zeigt links den Text wie kopiert, rechts so, wie er ins Feld kommt. Aufgeräumt wird das Markdown von ChatGPT: Rauten-Überschriften und ganze fette Zeilen werden kursive Zwischentitel („## …“), Sternchen und Punkte werden Aufzählungen („- …“), Sternchen für fett/kursiv, Trennlinien, Links und Emojis fallen weg; die Begrüßung („Gerne! Hier ist …:“), das Angebot am Ende („Wenn du möchtest …“) und eine Überschrift, die nur den Abschnitt nennt, ebenso. Absätze und [Lücken] bleiben. In 5.1 ersetzt das Diktat die Vorbelegung „Der Brand ereignete sich “ (beginnt es klein, z. B. „am 12.11. …“, geht es dahinter weiter); steht schon eigener Text im Feld, wählt man „Unten anhängen“ oder „Feld ersetzen“. Lässt der Browser die Zwischenablage nicht lesen (z. B. am Terminalserver), bleibt links ein leeres Feld zum Einfügen mit Strg+V. Auch Strg+V direkt im Textfeld räumt einen Text von ChatGPT so auf (Strg+Z nimmt es zurück). Bericht, Speichern und Dateien unverändert.'],
  ['1.29.4', '04.12.2026', 'Bei mehreren Mitteilungen heißt der Zustand einer Mitteilung, deren Word-Datei da, aber noch nicht beim Büro ist, jetzt „noch nicht übergeben“ statt „Entwurf“ – so wird er nicht mit der Kopfzeile „ENTWURF – nicht versenden“ verwechselt. Liegen für eine Mitteilung nur Entwürfe in „Mitteilungen“ (z. B. „…_ENTWURF.docx“), steht dort „nur Entwurf (nicht versenden)“. Gemeinsamer Baustein mit der Projektzentrale (1.63.2); sonst unverändert.'],
  ['1.29.3', '02.12.2026', 'Bilddokumentation je Ortstermin richtig erkannt: Lagen die Fotos eines weiteren Ortstermins in einem Unterordner von „Fotos“ (z. B. „fotos Ka 20.08“), galt dessen Bilddokumentation hier immer als „veraltet“ – sie war im Bericht der 2. Mitteilung nicht angehakt und fehlte damit auch in der Übergabe ans Büro. Jetzt vergleicht BerichtKit die Bilddokumentation eines Termins nur mit den Fotos dieses Termins, so wie FotoKit sie zugeordnet hat (auch aus Unterordnern). „Veraltet“ meldet BerichtKit weiter, wenn bei den Fotos dieses Termins seit der PDF eins dazugekommen, weggefallen oder umbenannt ist; Fotos eines anderen Termins zählen nicht mehr. Das gilt auch, wenn ein Projekt von mehreren Ortsterminen wieder auf einen zurückgeht: dann zählen wie in FotoKit alle Fotos zu Termin 1. Projekte, die immer nur einen Ortstermin hatten, und Bilddokumentationen ohne Termin: alles wie bisher.'],
  ['1.29.2', '02.12.2026', 'Übungsprojekt erkennbar: Ein Projekt, das die Projektzentrale als Übung angelegt hat (Spektron-Tour „Lernen durch Machen“, Übungsordner), bekommt im Bericht oben die rote Zeile „ÜBUNG – kein echtes Gutachten“ – auf dem Deckblatt über dem Titel und auf jeder Folgeseite im Kopf, in Vorschau und Word, für Brand- und Asbestbericht. Sonst ändert sich nichts: gleicher Dateiname, gleiche Lücken, Prüfungen und Übergabe; echte Projekte bekommen genau dasselbe Word wie bisher.'],
  ['1.29.1', '30.11.2026', 'Kleinigkeiten aus dem Durchklicken: Die Probentabelle passt wieder in die Karte (lange Foto-Namen schoben die Spalte „Ergebnis“ über den Rand), Einstellungen breiter (Rolle nicht mehr abgeschnitten), „1 Lücke“ statt „1 Lücke(n)“, Startseite nennt Asbest- und Brandbericht. Die Rückfrage „Noch … Lücken im Bericht – Trotzdem speichern?“ und die anderen Meldungen (Einstellungen inzwischen geändert, Archivordner gewählt, Anlage außerhalb des Projektordners) kommen jetzt im BerichtKit-Fenster statt als Browser-Meldung; Enter speichert wie bisher, Esc bricht ab.'],
  ['1.29.0', '29.11.2026', 'Proben aus dem Lager: Kommt eine Probe als Rückstellprobe aus LagerKit (in LabelKit „aus Lager R…“), schreibt BerichtKit dafür einen eigenen Satz, z. B. „Probe 14 wurde am 12.08.2026 entnommen und als Rückstellprobe aufbewahrt und am 29.11.2026 zur Untersuchung an das Labor gegeben.“ – im Brandbericht als eigener Absatz in 3. Ortsbesichtigung (vor den Anwesenden), im Asbestbericht in 2. vor dem Verweis auf Tabelle 1. Mehrere Proben mit gleichen Daten stehen in einem Satz. Das erste Datum ist das ursprüngliche Probenahmedatum aus LabelKit, das zweite der Tag des Laborauftrags (Nachauftrag aus LabelKit, sonst aus dem Namen der Laborübergabe-Datei in „Laboraufträge“ – nur, wenn es für die Probenart genau einen Tag gibt). Fehlt eine Angabe, steht eine Lücke mit gelber Zeile. Eine Probe aus dem Lager zählt nicht mehr für „mit Probenahme“ (auch bei nur einem Ortstermin) und nie als Ersatz für einen fehlenden Ortstermin; die gelbe Zeile „Probenahmedatum weicht vom Ortstermin ab“ übergeht sie. Hat eine Mitteilung keinen eigenen Ortstermin und nur Proben aus dem Lager, besteht 3. nur aus diesem Satz. Im Asbestbericht nennt der Satz „Am … wurde durch … entnommen“ nur noch die neuen Proben. Tragen zwei Proben dieselbe Herkunft aus dem Lager, sagt es eine gelbe Zeile. Ein Projekt ohne Probe aus dem Lager sieht genau aus wie bisher.'],
  ['1.28.0', '28.11.2026', 'Bericht je Mitteilung (mehrere Ortstermine und Laboraufträge, Stufe 4): Hat die Projektzentrale für ein Projekt mehrere Mitteilungen angelegt, weiß BerichtKit jetzt, für welche es schreibt – aus dem Link der Projektzentrale, sonst oben über „Für welche Mitteilung?“ (vorgewählt: die nächste ohne Word-Datei, sonst die neueste, die nicht beim Büro ist). Darunter steht der Bezug, z. B. „2. Mitteilung · Bezug: Termin 20.08. (Nachbeprobung) · Auftrag 2 (P14–P21)“. Die Nummer kommt aus der Projektzentrale. In den Bericht kommen nur die Proben und Prüfberichte der Laboraufträge dieser Mitteilung – ein Prüfbericht mit Proben beider Runden nur mit den eigenen Werten, dazu eine gelbe Zeile. Neue Proben, die noch keinem Laborauftrag angehören, stehen in keiner Mitteilung (gelbe Zeile). Kann BerichtKit die Laboraufträge gerade nicht sicher zuordnen (z. B. ResultKit-Übernahme veraltet, die Mitteilung ist keinem oder einem unbekannten Auftrag zugeordnet, oder LabelKit kennt nur einen Auftrag und es ist nicht die 1. Mitteilung), geht nur der Entwurf. Abschnitt 3 nennt die Ortstermine der Mitteilung („Am 20.08.2026 fand eine Besichtigung der Schadenstelle mit Probenahme statt.“; bei zwei Terminen „Am 12.08.2026 und am 20.08.2026 fanden Besichtigungen … statt“). Bilddokumentation, Probenplan, Ergebniskarte und Anlage Probenahme werden je Termin gewählt – mit derselben Rechnung wie die Projektzentrale, über alle Termine zuerst die Fassung „alle Termine“; ohne Termin im Namen gilt eine Datei als Termin 1, nie für einen anderen Termin; fehlt etwas, sagt es eine gelbe Zeile. Die Brandgeruch-Prüfung steht nur in der Mitteilung mit dem ersten Ortstermin. Eigene Eingaben (Texte, Anwesende, Gefahrenbereich, abgewählte Proben, Anlagen-Haken, Datum, Sanierungsvorschlag/Untersuchungsbericht) gelten je Mitteilung; Labor, Versicherer, Deckblatt, Auftraggeber im Satz und Unterschriften fürs Projekt. Ist die Mitteilung schon beim Büro, gibt es nur „Entwurf herunterladen“ (Ändern über „Zurückholen“ in der Projektzentrale). „Ans Büro übergeben →“ und „Gegenlesen“ führen zu genau dieser Mitteilung zurück. Wurden die Angaben zuletzt mit einer älteren BerichtKit-Fassung gespeichert, sagt es eine gelbe Zeile. Lässt sich der Büro-Ordner oder eine Büro-Datei nicht lesen, gilt der Büro-Stand als nicht prüfbar – eine vorhandene Mitteilung wird dann nicht ersetzt. Die Berichtsart bleibt je Projekt. Auch ohne mehrere Mitteilungen: Offene Asbestproben haben in der Probenliste immer ein Kästchen zum Abwählen (auch wenn es noch kein Asbestergebnis gibt), und bei zwei Laboraufträgen mit nur einer Mitteilung fragt eine gelbe Zeile, ob der zweite Auftrag hierher gehört. Ein Projekt mit einer Mitteilung sieht aus wie bisher.'],
  ['1.27.0', '28.11.2026', 'Probenpläne mit Ortstermin im Namen (Vorbereitung für PlanKit 2.7.0): Ein Plan „Probenplan … - Termin 20.08.2026.pdf“ (oder „… - alle Termine.pdf“) gilt nie mehr als Geschoss. Liegen Pläne für mehrere Ortstermine in „Pläne“, hakt BerichtKit keinen davon vor – die Anlagenliste nennt alle und schlägt den neuesten vor („bitte wählen“). Pläne verschiedener Termine werden nie gemischt, Pläne anderer Projekte nie genommen. Ein eigener Plan, dessen Termin im Namen nicht lesbar ist (z. B. „… - 2. Termin.pdf“ oder „Termin 20.8.2026“), wird keinem Termin zugeordnet – der Hinweis nennt ihn. Ist ein Termin-Plan älter als die PlanKit-Datei, heißt der Hinweis „… – prüfen, ob dieser Termin betroffen ist“ (nur Hinweis, sperrt nichts). Ohne solche Pläne ändert sich nichts.'],
  ['1.26.1', '28.11.2026', 'Brandbericht mit mehreren Ortsterminen: Steht in LabelKit kein Probenahmedatum (keine LabelKit-Datei oder Proben ohne Datum), bleibt in 3. „… mit Probenahme statt“ stehen, aber eine gelbe Zeile bittet, das zu prüfen. Nur Hinweis, sperrt nichts. Mit einem Ortstermin ändert sich nichts.'],
  ['1.26.0', '28.11.2026', 'Mehrere Ortstermine: Die gelbe Zeile zum Probenahmedatum (Brandbericht 3. und Asbestbericht „Probenahme durch uns“) vergleicht die LabelKit-Daten jetzt mit allen Ortsterminen der Projektzentrale (Termin 1 und „+ Weiterer Ortstermin“). Passt jedes Datum zu einem der Termine, gibt es keine Zeile mehr; sonst nennt sie nur die Daten, die zu keinem Termin passen, und alle Termine („… passt zu keinem Ortstermin der Projektzentrale (12.08.2026, 20.08.2026) – bitte prüfen.“). Ist nur der erste Ortstermin leer, aber ein weiterer eingetragen, sagt der Brandbericht „Der erste Ortstermin (Feld „Ortstermin“) fehlt …“ statt „Ortstermin fehlt …“. Mit einem Ortstermin bleibt alles wie bisher. Nur Hinweis, sperrt nichts. Der Satz „Am … fand eine Besichtigung statt“ nennt weiter den ersten Ortstermin – bei mehreren Ortsterminen ohne „mit Probenahme“, wenn laut LabelKit an diesem Tag keine Probe genommen wurde.'],
  ['1.25.0', '27.11.2026', 'Brandbericht ohne Anlage „Sensorische Prüfung auf Brandgeruch“: Die Einzelbewertungen stehen seit 1.23.0 als Tabelle in 5.6 – die Word-Anlage der Projektzentrale (Anlage PN 98 / Brandgeruch in „Mitteilungen“) kommt nicht mehr ins Anlagenverzeichnis, auch wenn sie im Ordner liegt, und es gibt keinen Hinweis „nicht gefunden“ / „veraltet“ und keine Lücke [Anlage-Nr. Brandgeruch] mehr. In 4. heißt es jetzt „Das Ergebnis ist in Abschnitt 5.6 dargestellt.“ (die Nummer folgt dem Befund, z. B. 5.4 ohne PAK/KMF/Asbest). Der Schluss-Satz in 5.6 („… in Tabelle n und in Anlage m dargestellt.“) entfällt – die Tabelle steht direkt darüber; verdeckt oder unvollständig bleibt die Lücke [Ergebnis der Brandgeruchprüfung ergänzen] der letzte Absatz. Sie war die letzte feste Anlage – angehakte optionale Anlagen dahinter (z. B. Ergebniskarte) rücken eine Nummer vor. Am Asbestbericht ändert sich nichts.'],
  ['1.24.0', '27.11.2026', 'Brandbericht, 5.2 Korrosionsschäden: Der Satz „Der Prüfbericht (Anlage n) weist die Chloridgehalte in mg/m² aus; sie sind hier in µg/cm² umgerechnet (10 mg/m² = 1 µg/cm²).“ (Mehrzahl „Die Prüfberichte …“) steht nicht mehr im Bericht – in keiner Variante, mit und ohne Ergebnistabellen (Entscheidung Basti). Chlorid-Wischproben stehen weiter in µg/cm² (Komma verschoben), eingeordnet wird wie bisher mit dem Wert des Prüfberichts. Der Hinweis „Chlorid: Der Prüfbericht gibt mg/m² an – im Bericht in µg/cm² umgerechnet.“ bleibt in der Seitenleiste. Entfallen ist der Hinweis „Probe n bleibt in mg/m² – Vermerk in 5.2 in Word anpassen.“ – solche Werte haben weiter ihren Hinweis „nicht einzuordnen“.'],
  ['1.23.1', '26.11.2026', 'Fotos in Unterordnern von „Fotos“ (vor FotoKit 2.7.0): Führt FotoKit ein Foto unter „Unterordner/Datei“ (z. B. „Bilder A/IMG_0001.jpg“), lesen Vorschau und Word-Datei es jetzt dort – bisher stand an der Stelle [Foto fehlt: …]. Genau eine Ebene unter „Fotos“; ein Ordner, dessen Name leer ist, „..“ heißt oder mit „_“ oder „.“ beginnt, wird nicht gelesen (dann wie bisher [Foto fehlt: …]). Fotos direkt in „Fotos“ wie bisher. Bilddoku-Suche und -Stand (Anlagen) unverändert.'],
  ['1.23.0', '26.11.2026', 'Brandbericht, 5.6 Sensorische Prüfung auf Brandgeruch: nach dem Ergebnis-Satz steht die Tabelle der Einzelbewertungen (Nr. · Probe · Person 1–5), zusätzlich zur Anlage der Projektzentrale (Rückmeldung R-20261126-135349-SK). Gleiche Proben und Nummern wie die Sätze und die Anlage (stornierte fehlen, die übrigen behalten ihren Platz in der LabelKit-Liste); „ohne“ steht wie im Methodensatz als „–“. Die Tabelle läuft in der Nummerierung nach Chlorid, PAK und Asbest weiter; der Schluss-Satz nennt dann Tabelle und Anlage. Sind die Bewertungen noch verdeckt (Blind-Modus) oder fehlt eine, gibt es keine Tabelle – wie bisher die Lücke und der Hinweis.'],
  ['1.22.0', '26.11.2026', 'Brandbericht, 5.2 Korrosionsschäden: Chlorid-Wischproben stehen im Bericht immer in µg/cm² – auch wenn der Prüfbericht mg/m² angibt (Rückmeldung R-20261117-143433-VD). Spanne, höchster Wert, Satz bei einer Probe, Referenzprobe/Freimessung und Tabelle (Kopf „Chlorid [µg/cm²]“) zeigen den Wert mit um eine Stelle verschobenem Komma (47 mg/m² → 4,7 µg/cm², „< 5“ → „< 0,5“) – keine Rundung. Eingeordnet wird wie bisher mit dem Wert des Prüfberichts. Wurde umgerechnet, steht in 5.2 der Satz „Der Prüfbericht (Anlage n) weist die Chloridgehalte in mg/m² aus; sie sind hier in µg/cm² umgerechnet (10 mg/m² = 1 µg/cm²).“, dazu ein Hinweis (keine Sperre). Werte, die sich nicht einordnen lassen (z. B. „1.250“, „µg/Probe“, „n. b.“), sowie Chlorid-Material- und Bohrmehlproben bleiben wie im Prüfbericht. Bleibt so ein Wert aus einem umgerechneten Prüfbericht in mg/m² in der Tabelle stehen, weist ein Hinweis darauf hin, den Vermerk in Word anzupassen.'],
  ['1.21.0', '21.11.2026', 'Nach dem Speichern steht neben „Ans Büro übergeben →“ der Knopf „Gegenlesen (LektorKit) ↗“: LektorKit öffnet sich mit genau diesem Bericht – Werte, Proben, Daten und Namen gegen die Projektdaten prüfen, ohne Projekt und Datei zu suchen. Das Kopfband oben ist schmaler (wie in LabelKit, FotoKit, PlanKit und ResultKit) – bei 1190 px Breite 56 statt 160 px, mehr Platz für Formular und Vorschau. Stammen die Laborergebnisse aus einer alten ResultKit-Fassung ohne Vermerk, aus welchen Dateien sie kommen, steht jetzt eine gelbe Zeile mit „In ResultKit erneut übernehmen ↗“ (keine Sperre; bisher stand dazu nichts).'],
  ['1.20.1', '21.11.2026', 'Raumkürzel: Kern-IDs (Bohrkerne) in der Entnahmestelle bleiben unverändert – aus „EG-WZ-B-7-T2“ wird nicht mehr „EG-Wohnzimmer-B-7-T2“. Gilt auch für alte IDs mit KZ/TH und neue mit KIZ/TRH. Im übrigen Text werden SZ, WZ, KiZ, GZ, HWR, TRH weiter ausgeschrieben.'],
  ['1.20.0', '20.11.2026', 'Laborergebnisse: Haben sich die Prüfberichte in „Laborergebnisse“ seit der Übernahme in ResultKit geändert (neu, geändert, nicht mehr da) oder gehört die Übernahme zu einem anderen Projekt, ist Speichern unter dem endgültigen Namen gesperrt – gelbe Zeile mit „In ResultKit erneut übernehmen“, „Entwurf herunterladen“ geht. Hat sich nur die LabelKit-Datei geändert, zeigt die gelbe Zeile das ohne Sperre. Asbestbericht: Hinweis, wenn das Probenahmedatum aus LabelKit vom Ortstermin der Projektzentrale abweicht (wie im Brandbericht; nicht bei zugestellter Probe). Hinweis mit „Einstellungen öffnen“, wenn für den Unterzeichner keine Unterschrift hinterlegt ist.'],
  ['1.19.2', '17.11.2026', 'Schreibweise im Brandbericht: „polyzyklische aromatische Kohlenwasserstoffe“ (Duden) statt „polycyclische“ – in der Einleitung zu den Schadstoffen und im PAK-Befund. Wörtliche Angaben aus Prüfberichten bleiben unverändert.'],
  ['1.19.1', '11.11.2026', 'Hinweis nach „Normale Probe“ im Brandbericht berichtigt: Das Datenarchiv der Projektzentrale übernimmt die Wahl inzwischen; nur „Übersicht drucken“ in ResultKit geht weiter nach dem Namen.'],
  ['1.19.0', '11.11.2026', 'Chlorid genau 10 µg/cm² (bzw. 100 mg/m²) liegt im Brandbericht jetzt „im Bereich“ der korrosionschemisch relevanten Größenordnung (VdS 2357: 5–10 µg/cm²), „oberhalb“ erst darüber – Tabelle, Zähl-Satz und Abschluss in 5.2, gleich wie ResultKit, PlanKit und FotoKit (KORROSION-CHLORID v2); genau 5 bleibt „im Bereich“. Probenplan nach dem Umbenennen des Projektordners: eine PDF unter einem früheren Ordnernamen wird gefunden, aber nicht vorgehakt; passen zwei Probenpläne, wählt BerichtKit keinen still (Hinweis nennt beide, vorgehakt nur der unter dem jetzigen Namen, wenn er der neueste ist); ein früherer, längerer Ordnername gilt nicht mehr als Geschoss. Ohne lesbare PlanKit-Datei wie bisher. Bilddokumentation: BerichtKit prüft selbst, ob seit der PDF Fotos in „Fotos“ dazugekommen oder weggefallen sind oder sich die Deckblattangaben in der Projektzentrale geändert haben – dann „veraltet“, nicht vorgehakt, mit Grund (FotoKit vermerkt es erst beim nächsten Speichern).'],
  ['1.18.1', '11.11.2026', 'LabelKit-Datei nur noch von diesem Projekt (Name beginnt mit der Projektnummer, Regel wie LabelKit 5.1): Die Datei, aus der ResultKit übernommen hat, gilt nur, wenn sie zu diesem Projekt gehört; sonst die Projektdatei nach der Regel – nie mehr die neueste beliebige …_Daten.json. Liegt nur eine fremde Datei da, liest BerichtKit nichts und sagt es in der Quellenliste. Spektron-Leiste: „Proben ✓“ nur für eine Datei dieses Projekts.'],
  ['1.18.0', '11.11.2026', 'Befunde aus dem Audit Kernkette: Asbestbericht in einem Projekt mit Chlorid-, PAK- oder Brandgeruch-Proben – Hinweis mit „Zum Brandbericht“ und eine Rückfrage vor dem Speichern oder Herunterladen; gemerkt wird der Asbestbericht dort erst nach der Rückfrage oder beim Speichern. Brandbericht: Entnahmestelle der Chlorid- und PAK-Wischproben wird mit dem Prüfbericht verglichen (Hinweis); jede automatisch angenommene Freimessung oder Referenzprobe steht als Annahme mit „✓ stimmt“ / „Normale Probe“ (gleicher Raum/Ort = eine Zeile). Nicht lesbare _BerichtKit.json wird nie überschrieben – „Neu anlegen“ bewahrt den Inhalt als _BerichtKit.unlesbar.json auf. Projekt vor 26.0560: bloßes Öffnen legt nichts mehr an. Asbestbericht ohne Proben meldet das vor jeder Rückfrage. Bilddokumentation eines anderen Projekts wird nie Anlage. Projektnummer wie in den anderen Apps; LabelKit-Datei ohne Projektnummer → Hinweis; Leerzeichen um Kommas zählen beim Beschreibungsvergleich nicht.'],
  ['1.17.1', '10.11.2026', 'Dateien an zwei Orten (Audit K1): Liegen Berichtsangaben, Projekt-, LabelKit-, Ergebnis-, Foto- oder Plandateien in „_Spektron“ und zusätzlich am früheren Ort (z. B. eine kopierte Datei), gilt immer die in „_Spektron“ – vorher schaltete eine solche Datei das Projekt ohne Hinweis zurück. Eine Zeile über den Karten nennt beide Dateien mit Datum; gelöscht wird nichts.'],
  ['1.17.0', '01.11.2026', 'Berichtswahl und Spektron-Look: Direkt unter dem Kopfband stehen jetzt zwei Kachelreihen – „Welcher Bericht?“ (Asbestbericht · Brandbericht) und beim Brandbericht „Welche Form?“ (Sanierungsvorschlag · Untersuchungsbericht, daneben, was die Form ändert). Die gewählte Kachel ist weiß mit Rahmen in der BerichtKit-Farbe; daneben steht, ob die Berichtsart für das Projekt gemerkt ist und ob sie zu den LabelKit-Proben passt (die passende andere Kachel trägt „passt zu den Proben“). Ist für das Projekt schon ein Bericht der offenen Art gespeichert, fragt BerichtKit vor dem Umschalten einmal nach. Die Kacheln kommen aus einem Berichte-Baum (bericht-text.js) – weitere Berichtsarten und Formen sind dort je ein Eintrag. Dafür entfallen der Titel-Schalter in „Bericht & Auftrag“, „Als … öffnen“ unter „Mehr …“ und der Hinweis „Zum Brandbericht“. Aussehen wie in den Entwürfen (gemeinsamer Block SPEKTRON-LOOK v1 für alle Apps): Schrift Segoe UI, ruhiges Grau statt Blau, Karten mit runden Ecken, die offene Karte mit Rahmen in BerichtKit-Farbe, der Zähler offener Stellen als gelbe Pille, große Knöpfe unten.'],
  ['1.16.0', '01.11.2026', 'Einfachere Oberfläche (Spektron Schritt 2): Oben steht das neue Kopfband der Spektron-Leiste – das Projekt groß, darunter Objekt, Nutzung, Schadendatum und Zuständig, die sechs Schritte als Kacheln mit Symbol (Proben, Fotos, Labor, Plan, Brandbericht/Asbestbericht, Abrechnung) und ein großes „Weiter: … →“ mit Grund. Die eigene Kopfzeile ist weg. Das Formular hat vier Karten in der Reihenfolge des Berichts – Bericht & Auftrag · Vor Ort & Proben · Befund & Texte (nur Brandbericht) · Anlagen & Unterschrift –, zugeklappt mit einer Zeile Zusammenfassung und „n offen“; aufgeklappt ist beim Öffnen die erste Karte mit offenen Stellen. Der Zähler „n Stellen noch offen“ klappt die richtige Karte auf und springt ins Feld. Die Hinweise stehen als eine aufklappbare Zeile unter dem Zähler (Sperren immer offen und rot). Unten genau eine Hauptaktion: „Brandbericht als Word speichern →“, gesperrt „Entwurf herunterladen →“, nach dem Speichern „Ans Büro übergeben →“ (daneben „Erneut speichern“). Alles andere unter „Mehr …“ unten links: Als Asbest-/Brandbericht öffnen, Word nur herunterladen, Einstellungen, anderen Projektordner wählen, Über BerichtKit (Version), Handbuch, Rückmeldung, Alle Projekte. Bericht, Speichern, Dateien und Verbindung zu den anderen Apps unverändert.'],
  ['1.15.0', '01.11.2026', 'Berichtsart durchgängig: Ohne Angabe in der Adresse (Leiste, „Zuletzt geöffnet“, Lesezeichen) öffnet BerichtKit die für das Projekt gemerkte Berichtsart – sonst die, die zu den LabelKit-Proben passt (Chlorid, Bohrmehl, PAK oder Brandgeruch → Brandbericht, nur Asbest → Asbestbericht), sonst den Asbestbericht. Gemerkt (in _BerichtKit.json) wird nur, was ausdrücklich gewählt wurde: Knopf in der Projektzentrale, „Zum Asbestbericht“/„Zum Brandbericht“ und Speichern. Die Adresse zeigt danach immer &art= (mit &auto=1, sobald gemerkt oder automatisch gewählt – Neu laden und Links der Leiste wählen dann wieder nach der Regel und überschreiben nichts, was ein Kollege inzwischen gemerkt hat; das wird gemeldet). Kopf und Fenstertitel nennen die Berichtsart (Tooltip: gemerkt oder nach den Proben gewählt). Im Asbestbericht steht ein Hinweis mit „Zum Brandbericht“, wenn die Proben nach Brandschaden aussehen. „Projekt wählen“ übernimmt die Berichtsart des vorigen Projekts nicht mehr. „Ans Büro übergeben →“ öffnet die Projektzentrale im eigenen Fenster (BerichtKit bleibt offen). Spektron-Leiste v2: Schritt „BerichtKit · Brandbericht“ (mit gemerkter Art), Haken nur für einen gespeicherten Bericht dieser Art, dessen Datei noch in „Mitteilungen“ liegt, nach dem gespeicherten Bericht „Weiter: Ans Büro übergeben →“, „Weiter“ nennt Ziel und Grund im Tooltip, keine Nummern mehr an den Schritten, „Aktuelles Projekt“ im Projektmenü lädt nicht mehr neu.'],
  ['1.14.0', '01.11.2026', 'Brandbericht fertig – Speichern in „Mitteilungen“ freigegeben: Aus der Projektzentrale mit #…&art=brand öffnet BerichtKit den Brandbericht direkt (ohne „kommt bald“ und ohne Sperre „noch im Aufbau“); Prüfungen, Lücken-Rückfrage, Ersetzen-Dialog und „Ans Büro übergeben“ wie beim Asbestbericht. Schritt 5 – Freitextfelder (am Asbestbericht ändert sich nichts): Neue Karte „Brandbericht – Texte“ mit 5.1 Brandlast und Schadenbild (vorbelegt „Der Brand ereignete sich “, darüber Schadenereignis und Brandgut aus der Projektzentrale als Hilfe), 6. Sanierungsmaßnahmen – ein Feld je angehaktem Umfang (Gebäude, technische Einrichtung, Warenvorräte; mehrere Haken → 6.1, 6.2 …, einer → ohne Nummer), mit dem Einleitungssatz „Auf Grundlage der vorliegenden Befunde und der analytischen Untersuchungsergebnisse werden folgende Sanierungsmaßnahmen empfohlen:“ –, beim Untersuchungsbericht stattdessen „6. Schlussfolgerungen“, 7. Zusatz (optional) und 8. Zusammenfassung Sanierungsmaßnahmen (eigener Abschnitt nach 7., vor der Unterschrift; je Zeile „Bereich: Maßnahme“ mit fettem Bereich; entfällt beim Untersuchungsbericht). Schreibweise in jedem Feld: neue Zeile = Absatz, „- “ Aufzählung, „## Titel“ kursiver Zwischentitel ohne Nummer (z. B. ein Raum), **fett**, [Etwas ergänzen] bleibt eine gelbe Lücke. Fotos: unter jedem Feld „+ Foto einfügen …“ mit allen Fotos aus FotoKit – setzt „[Abb: Datei]“ ein, im Bericht mit „Abb. n:“ und der Beschreibung aus FotoKit als Bildunterschrift (eigene mit „[Abb: Datei | Text]“). Die Fotos der Asbest-/KMF-Proben kommen jetzt wie im Asbestbericht in den Brandbericht (Auswahl in der Probenliste, Abbildungen am Ende von 4.); die Abbildungen sind durch den ganzen Bericht nummeriert. 7.: Feld „Bereich“ (z. B. „im Obergeschoss“) und ein zweiter Bereich mit eigenem Gefahrenbereich (z. B. OG GB 1, EG GB 0). Leere Felder stehen als gelbe Lücke mit Anweisung im Bericht, der Zähler „Stellen noch offen“ springt zum Feld.'],
  ['1.13.0', '31.10.2026', 'Brandbericht Schritt 4 – 5. Befund, weiter als Vorschau (am Asbestbericht ändert sich nichts): Unter „5. Befund“ steht 5.1 „Brandlast und Schadenbild“ noch als gelbe Lücke (Freitext folgt), danach – nur, wozu es Ergebnisse gibt, fortlaufend nummeriert – 5.2 Korrosionsschäden (Chlorid), 5.3 Organische Schadstoffe (PAK), 5.4 Künstliche Mineralfaserwolle, 5.5 Asbest, 5.6 Sensorische Prüfung auf Brandgeruch und 5.7 Weitere Untersuchungen. Chlorid und PAK: fester Text, Spanne der Werte, Zähl-Absatz (wie viele Wischproben oberhalb/im Bereich/unterhalb von 5–10 µg/cm² bzw. über/unter der Hintergrundreferenz), höchster Wert mit Probe und Entnahmestelle, Proben ohne Nachweis über der Bestimmungsgrenze, Referenzproben („REF“/„Referenz“) und Freimessungen („F-…“) in eigenen Sätzen. Laborwerte stehen wie im Prüfbericht; eingeordnet wird mit denselben Grenzen wie in ResultKit (Chlorid in mg/m² umgerechnet). Neu unter „Brandbericht“: Haken „Ergebnistabellen“ (Chlorid/PAK als Tabelle, sonst Verweis auf den Prüfbericht; Asbest-Tabelle immer), Hintergrundreferenz PAK 10/100 µg/m² (Vorbelegung aus der Nutzung) mit optionaler Begründung. Asbest mit Methode nach VDI 3866 Blatt 5 (Anhang B aus der Nachweisgrenze des Prüfberichts), KMF wie im Asbestbericht, Brandgeruch mit Ergebnis-Satz je Probe aus den fünf Bewertungen (verdeckt/unvollständig → Lücke). Chlorid-Materialproben, Chlorid-Bohrmehl und weitere Proben aus LabelKit „Sonstige“ stehen jetzt in 4. und 5. (Werte im Satz, Bewertung als Lücke); Prüfberichte der weiteren Proben werden Anlage. Vorsichtig, wo die Daten nicht reichen: Höchstwert und Spanne werden in einer Einheit verglichen (µg/cm² bzw. µg/m²); gibt es Werte unter der Bestimmungsgrenze, heißt es „Die oberhalb der Bestimmungsgrenze ermittelten …“; der Chlorid-Abschluss A/B kommt nur aus regulär eingeordneten Proben, sonst eine Lücke; eine Probe in mehreren Prüfberichten nimmt wie ResultKit den Wert je Fläche. Hinweis, wenn in PlanKit für Chlorid/PAK eine eigene Skala oder eine andere Nutzung der Ergebniskarte eingestellt ist.'],
  ['1.12.0', '31.10.2026', 'Brandbericht Schritt 3 – Gerüst, als Vorschau (am Asbestbericht ändert sich nichts): Aus der „kommt bald“-Karte oder mit #…&art=brand&vorschau=1 öffnet BerichtKit den Brandbericht mit eigener Formularkarte „Brandbericht“ – Titel (Sanierungsvorschlag / Untersuchungsbericht), Umfang (Gebäude, technische Einrichtung, Warenvorräte), Brandort im Satz (Vorbelegung nach der Nutzung), Anwesende (eintragen / nur unser Büro / Teilnehmerliste), zweite Person vor Ort, Gefahrenbereich GB 0–3, Satz zu den übrigen Wohnungen/Bereichen. Der Bericht: Deckblatt mit „Schaden vom:“ bzw. „Brandschaden“ (Datum unbekannt) statt Betreff, Schaden-Nr. mehrzeilig; Kopfzeile „Brandschaden vom …“; 1. Veranlassung (Korrosionsabsätze nur mit Chlorid-Proben), 2. Aufgabenstellung, 3. Ortsbesichtigung (Ortstermin aus der Projektzentrale, sonst Probenahmedatum aus LabelKit), 4. Probenahme (Chlorid, PAK, Asbest mit Materialien, KMF, Brandgeruch; Zahlwort bis zwölf; gemeinsamer Prüfbericht Chlorid/PAK), 7. Arbeitsschutzmaßnahmen (GB 0 eigener Satz, TRGS 521/519), Unterschriften und Anlagen (Prüfberichte Chlorid, PAK, Asbest/KMF, Bilddokumentation, Probenplan, Brandgeruch aus der Projektzentrale – mit Stand über das Anlagen-Protokoll und Abgleich der Anlagen-Nr.). 5. Befund, 6. Sanierungsmaßnahmen/Schlussfolgerungen und 8. Zusammenfassung stehen als Überschrift mit gelber Lücke da (folgt in Schritt 4/5). Solange der Brandbericht nicht fertig ist, ist Speichern in „Mitteilungen“ gesperrt – „Entwurf herunterladen“ geht. Eigene Angaben der Brand-Seite stehen in _BerichtKit.json unter „brand“; das Protokoll der gespeicherten Berichte merkt sich die Berichtsart.'],
  ['1.11.0', '31.10.2026', 'Offene Stellen sichtbar (Brandbericht Schritt 2, gilt schon für den Asbestbericht): Jede gelbe Lücke in der Word-Datei bekommt einen Kommentar am Rand – „Noch ausfüllen: …“, Autor „BerichtKit“ –, in Word mit Überprüfen › Nächster Kommentar von Lücke zu Lücke; ist die Stelle gefüllt, Kommentar löschen. Gelbe Markierung und [Text] bleiben, die Projektzentrale findet bei der Übergabe dieselben Lücken wie bisher. Lücken in der Kopfzeile der Folgeseiten bleiben nur gelb (LibreOffice kann Kommentare dort nicht laden) – sie stehen immer auch auf dem Deckblatt oder im Text und haben dort ihren Kommentar. Im Formular oben „n Stellen noch offen“: Klick springt zum Feld, das die nächste Lücke füllt; leere Pflichtfelder sind gelb umrandet; in den Hinweisen steht zu jeder Lücke, wo sie zu füllen ist (z. B. „Personen › Labor“, „in der Projektzentrale eintragen“). Zähler und Rückfrage vor dem Speichern zählen auch, was erst die Word-Datei als Lücke einsetzt: fehlende Projektnummer und ein Foto, dessen Datei sich nicht lesen lässt ([Foto fehlt: …]).'],
  ['1.10.0', '31.10.2026', 'Vorbereitung Brandbericht (Schritt 1, am Asbestbericht ändert sich nichts): Die Berichtstexte sind aufgeteilt in gemeinsame Bausteine (bericht-gemeinsam.js: Deckblatt mit/ohne Versicherung, Kopfzeilen, Personen, Unterschriften, Anlagen, Proben und Asbest-Befund) und den Asbestbericht (bericht-asbest.js); bericht-text.js wählt die Berichtsart. Die Projektzentrale kann die Berichtsart mitgeben (#…&art=asbest|brand) – „Brandbericht“ zeigt vorerst „kommt bald“ mit Knopf zum Asbestbericht. Word-Ausgabe: Spaltenbreiten je Tabelle und Unterüberschriften (kursiv) für spätere Berichtsarten. Geprüft: alle Beispielberichte als Modell und Word-Datei vorher/nachher gleich.'],
  ['1.9.0', '31.10.2026', 'Stornierte Proben (Folge zu LabelKit 4.49.0 „Proben stornieren“): Eine in LabelKit stornierte Asbestprobe ist keine Probe mehr – sie fehlt in Tabelle 1, im Text (Probenzahl, Aufzählungen, Sätze je Probe), in der Probenliste und im Abgleich der Entnahmestelle und sperrt das Speichern nie („… noch kein Ergebnis in ResultKit“ kommt für sie nicht mehr). Die übrigen Proben behalten ihre LabelKit-Nummer, es wird nicht neu durchnummeriert (z. B. 1, 2, 4). Steht im Prüfbericht trotzdem ein Wert für die stornierte Probe, kommt er nicht in den Bericht; ein Hinweis sagt es („P3 ist in LabelKit storniert – der Laborwert (Prüfbericht …) kommt nicht in den Bericht.“). Sind alle Asbestproben storniert, gibt es keinen Bericht ohne Proben: Speichern in „Mitteilungen“ ist dann gesperrt (nur Entwurf).'],
  ['1.8.0', '30.10.2026', 'Anlagen fallen nicht mehr still aus dem Bericht: Fehlt die Bilddokumentation oder der Probenplan, ist eine davon veraltet oder unvollständig, steht immer ein Hinweis da („… veraltet – nicht im Bericht. In FotoKit neu erstellen oder trotzdem anhaken.“) – mit Sprung in FotoKit bzw. PlanKit. Annahmen bestätigen: „Versicherer angenommen“ steht nur noch einmal in den Hinweisen, mit „✓ stimmt“ wie beim Probenehmer; ändert sich der Auftraggeber, fragt BerichtKit wieder. Ist der Zuständige Messtechniker (oder fehlt), schlägt BerichtKit für die Unterschrift die erste Sachverständige der Liste vor – jetzt sichtbar als „angenommen – bitte prüfen“ mit „✓ stimmt“. Einstellungen: Die Rolle „Sachverständige(r)“ wird jetzt ausdrücklich gespeichert („nicht festgelegt“ ist eine eigene Wahl) – der Hinweis „… hat die Proben genommen … Rolle nicht festgelegt“ ist nach einmaligem Festlegen weg und hat einen Knopf „Einstellungen öffnen“.'],
  ['1.7.0', '30.10.2026', 'Berichtsdatum und Mitteilung-Nr. bleiben nicht mehr stehen: Vorgaben (heutiges Datum, nächste freie Mitteilung, Auftragsdatum, Auftraggeber, Probenehmer, Labor) werden bei jedem Öffnen neu berechnet; in „_BerichtKit.json“ stehen nur noch Felder, die jemand selbst geändert hat. Gibt es die gespeicherte Mitteilung schon, schlägt BerichtKit die nächste freie vor (außer jemand hat die Nummer bewusst zurückgestellt und noch nicht gespeichert); ein Datum, das zu einer schon gespeicherten Mitteilung gehört, weicht dem heutigen – beides mit Hinweis. Ältere Angaben (bis 1.6.1) werden beim Öffnen einmal bereinigt; was davon bleibt und von den Projektdaten abweicht, nennt ein Hinweis. „Datei gibt es schon“: eigener Dialog mit „Ersetzen“, „Daneben als (2) speichern“ und „Abbrechen“ (Standard, auch Esc) – ist die Mitteilung schon beim Büro, gibt es kein „Ersetzen“, sondern „Als nächste Mitteilung speichern“. Projektdaten, LabelKit und ResultKit werden beim Zurückkommen ins Fenster und vor dem Speichern/Herunterladen neu gelesen, wenn sie sich geändert haben – mit bleibendem Hinweis „Daten neu gelesen“; vor dem Speichern hält BerichtKit dann an, damit du die neue Vorschau erst ansehen kannst.'],
  ['1.6.1', '30.10.2026', 'Entnahmestelle: Raum-Kürzel aus LabelKit (SZ, WZ, KiZ, GZ, HWR, TRH; AZ nicht – im Asbestbericht steht AZ für Asbestzement) werden in Tabelle 1 und in den Bildunterschriften ausgeschrieben, z. B. „Bodenaufbau SZ“ → „Bodenaufbau Schlafzimmer“. Nur ganze Wörter in genau dieser Schreibweise; Geschosse (OG, EG …) bleiben. Ein Hinweis nennt jede Ersetzung. LabelKit, der Abgleich mit dem Prüfbericht und die Laborübergabe bleiben unverändert. Unterschriften: Die PNG in „_Spektron-Unterschriften“ wird jetzt auch gefunden, wenn das Kürzel anders geschrieben ist (Leerzeichen, Punkte, Groß/klein – „Dr. Ka.png“ passt zu „Dr.Ka“).'],
  ['1.6.0', '30.10.2026', 'Anlagen: BerichtKit sucht im Projektordner, was als Anlage beiliegt, und nummeriert in der festen Hausreihenfolge – Anlage 1 Prüfbericht(e), dann Bilddokumentation (FotoKit, „Fotos“), dann Probenplan (PlanKit, „Pläne“). Gefunden und aktuell = angehakt; veraltet (nach dem Erstellen in FotoKit/PlanKit geändert) = Hinweis und nicht angehakt; fehlt = graue Zeile mit Link in die App. Eine Anlage aus mehreren Dateien (Bilddoku in Teilen, Plan je Geschoss) ist eine Anlage. Ergebniskarte, Raumbuch, Wandansichten und die Word-Anlage „Probenahme“ aus PlanKit werden angeboten, aber nur angehakt mitgenommen. „+ Weitere Datei …“ für eigene Anlagen. In „2. Probenahme und Untersuchung“ ein Satz mit Verweis auf Bilddokumentation und Probenplan; Hinweis, wenn die Bilddoku eine andere Anlagen-Nr. trägt. Alle Anlagen-Dateien gehen in die Übergabe ans Büro.'],
  ['1.5.0', '30.10.2026', 'Frau/Herr im Text ohne Einstellungen: Frau Dr. Pütt und Frau Jung, alle anderen aus dem Büro Herr (Einstellung geht vor; in der Unterschrift weiterhin ohne Anrede). Tabelle 1: Spalte „Probe“ nur mit der Nummer, Nummer und Labor-Nr. zentriert (samt Spaltenkopf), Textspalten linksbündig. Material: ist „Bauteil / Material“ in LabelKit leer, kommt es aus der Matrix (z. B. „Putz / Spachtelmasse“) – mit Hinweis.'],
  ['1.4.1', '30.10.2026', 'Projektprüfung vergleicht nur noch die Projektnummer: Steht im LabelKit-Feld „Projektnummer“ zusätzlich die Adresse (ältere Projekte, z. B. „26.0512 Stegerwaldstraße Leverkusen“), wird das Speichern nicht mehr fälschlich gesperrt. Eine andere Nummer sperrt weiter.'],
  ['1.4.0', '30.10.2026', 'Deckblatt „mit Versicherung“ (VN · Risiko · Versicherer) oder „ohne Versicherung“ (Auftraggeber · Schadenort) unter „Auftrag“ umstellbar – z. B. für Hausverwaltung, Sanierer oder Privatauftrag. Ohne Wahl entscheiden die Projektdaten: Versicherer eingetragen → mit; kein VN → ohne; VN da, aber der Auftraggeber ist keine Versicherung → ohne (mit Hinweis). Unterschriften: Jede Unterschrift kann jede Person sein, mit „als Sachverständige(r)“ oder „als Messtechniker(in)“ – vorgewählt nach den Einstellungen, für diesen Bericht änderbar (z. B. Messtechniker allein).'],
  ['1.3.0', '30.10.2026', 'Prüfungen vor dem Speichern: Versicherer aus der Projektzentrale (Feld „Versicherer“), sonst sichtbar „angenommen“; Probenehmer nur bei genauem Namen aus dem LabelKit-Feldbogen, sonst Hinweis „angenommen – bitte prüfen“ mit „✓ stimmt“; es zählt die LabelKit-Datei, die ResultKit übernommen hat; Entnahmestelle LabelKit ↔ Prüfbericht wird verglichen (vorerst Hinweis). Gesperrt wird „In Mitteilungen speichern“, wenn die LabelKit-Datei zu einem anderen Projekt gehört oder eine LabelKit-Probe noch kein Ergebnis hat (abwählbar) – dann gibt es nur „Entwurf herunterladen“ mit Kopfzeile „ENTWURF – nicht versenden“ und „_ENTWURF“ im Namen. Vorläufiger Prüfbericht: Hinweis und Kopfzeile „Vorläufig“. Gespeicherte Berichte merken sich die Prüfbericht-PDFs (Anlagen) und die Zahl der Lücken; danach „Ans Büro übergeben →“ in der Projektzentrale.'],
  ['1.2.0', '30.10.2026', 'Feinschliff nach dem ersten echten Bericht (26.0512): Versicherer als eigenes Feld – ist der Auftraggeber der VN selbst, erscheint er nicht mehr als Versicherer, sondern als Lücke; Auftraggeber im Satz mit Artikel („durch die … eG“); Lage wie „2. OG rechts“ im Text hinter der Adresse in Klammern; Labor-Nr. in Tabelle 1 ohne Umbruch; Hinweis, wenn der Probenehmer ohne festgelegte Rolle als Sachverständige(r) unterschreibt; Anlagen zweizeilig mit hängendem Einzug (Laborname bündig unter der Prüfbericht-Nr.); über jeder Überschrift zwei Leerzeilen, darunter eine, „1. Veranlassung“ ohne Abstand oben.'],
  ['1.1.0', '30.10.2026', 'Teil der Spektron-Suite: Spektron-Leiste oben (Projekt, Arbeitsschritte, Weiter), Knopf „📘 Handbuch“ (AidKit-Kapitel „BerichtKit Schritt für Schritt“), Angaben zum Bericht gemeinsam für alle im Projektordner („_Spektron/BerichtKit/_BerichtKit.json“, ältere Projekte „Mitteilungen“), offline nutzbar.'],
  ['1.0.0', '30.10.2026', 'Erste Fassung: Asbest-Untersuchungsbericht (Mitteilung) aus Projektzentrale, LabelKit, ResultKit und FotoKit – Vorschau, Lücken gelb, Word-Datei in „Mitteilungen“.'],
];
const SO = globalThis.SpektronOrdner, T = globalThis.BerichtText, V = globalThis.BerichtVorgaben;
// ab 1.28.0 (Stufe 4): Bericht je Mitteilung – Bausteine der Projektzentrale (mitteilungen.js, laborauftraege.js) und bericht-mitteilung.js
const BM = globalThis.BerichtMitteilung, LAU = globalThis.Laborauftraege;
const CFG_DATEI = '_Spektron-BerichtKit.json', MA_DATEI = '_Spektron-Mitarbeiter.json', SIG_ORDNER = '_Spektron-Unterschriften';
/** Unterschrift-Datei ↔ Kürzel ohne Groß-/Kleinschreibung, Leerzeichen und Punkte (wie SPEKTRON-ORDNERNAME): „Dr. Ka.png“ = „Dr.Ka“ = „DrKa“ */
const sigKey = k => String(k == null ? '' : k).normalize('NFC').toLowerCase().replace(/[\s.]/g, '');
const $ = id => document.getElementById(id);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- gemeinsamer Speicher der Suite (wie Projektzentrale): DB „mosaik-suite“, Schlüssel „archiv“ ---------- */
const SUITE = {
  db: null,
  open() {
    return this.db || (this.db = new Promise((res, rej) => {
      const r = indexedDB.open('mosaik-suite', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async get(k) { const db = await this.open(); return new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
};
/* ---------- Projektübergabe: #projekt=<Ordnername> (wie ResultKit/FotoKit) ---------- */
const PROJEKT_URL = {
  lesen: () => new URLSearchParams(location.hash.slice(1)).get('projekt') ?? new URLSearchParams(location.search).get('projekt'),
  setzen(name) {
    const url = new URL(location.href);
    const teile = url.hash.slice(1).split('&').filter(t => t && !new URLSearchParams(t).has('projekt'));
    if (name) teile.push('projekt=' + encodeURIComponent(name));
    url.searchParams.delete('projekt'); url.hash = teile.join('&');
    if (url.href !== location.href) try { history.replaceState(history.state, '', url); } catch (e) { /* file:// */ }
  },
};
/* ---------- Berichtsart: #…&art=asbest|brand (Projektzentrale, Leiste) ----------
   Ohne Angabe (ab 1.15.0) entscheidet BerichtKit beim Öffnen des Projekts (bericht-vorgaben.js artWaehlen): gemerkte Berichtsart
   aus _BerichtKit.json → LabelKit-Proben wie die Projektzentrale → Asbestbericht. Gemerkt (Feld „art“ in _BerichtKit.json) wird nur
   ausdrückliches #…&art=, Umschalten und Speichern; danach steht &art= immer in der Adresse. Eine Berichtsart, die es noch nicht gibt
   (T.BERICHTSARTEN, bereit:false), zeigt „kommt bald“ statt eines Berichts der falschen Art. Im Formular ist die Berichtsart eine
   Vorgabe (form.art), nie eine eigene Angabe. */
const ART_URL = {
  lesen: () => String(new URLSearchParams(location.hash.slice(1)).get('art') ?? new URLSearchParams(location.search).get('art') ?? '').trim().toLowerCase(),
  /** &auto=1: die Berichtsart wurde nicht ausdrücklich gewählt (gemerkt, nach den Proben, Link der Leiste) – BerichtKit wählt dann
      beim Öffnen selbst und merkt nichts. Ohne auto ist es eine ausdrückliche Wahl (Projektzentrale, Umschalten). */
  auto: () => /^1$/.test(String(new URLSearchParams(location.hash.slice(1)).get('auto') ?? '')),
  /** art='' entfernt die Angabe */
  setzen(art, auto) {
    const url = new URL(location.href);
    const teile = url.hash.slice(1).split('&').filter(t => t && !new URLSearchParams(t).has('art') && !new URLSearchParams(t).has('auto'));
    if (art) teile.push('art=' + encodeURIComponent(art));
    if (art && auto) teile.push('auto=1');
    url.searchParams.delete('art'); url.hash = teile.join('&');
    if (url.href !== location.href) try { history.replaceState(history.state, '', url); } catch (e) { /* file:// */ }
  },
};
/** Vorschau einer Berichtsart im Aufbau (#…&vorschau=1): Formular und Vorschau, Speichern gesperrt (bericht-text.js BEREIT) */
const VORSCHAU_URL = {
  lesen: () => /^(?:1|ja|true)$/i.test(String(new URLSearchParams(location.hash.slice(1)).get('vorschau') ?? '')),
  setzen(an) {
    const url = new URL(location.href);
    const teile = url.hash.slice(1).split('&').filter(t => t && !new URLSearchParams(t).has('vorschau'));
    if (an) teile.push('vorschau=1');
    url.hash = teile.join('&');
    if (url.href !== location.href) try { history.replaceState(history.state, '', url); } catch (e) { /* file:// */ }
  },
};
/* ---------- Mitteilung: #…&mitteilung=m2 (Projektzentrale, ab 1.28.0, B1) ----------
   Gilt nur für das Projekt aus dem Link: „Anderen Projektordner wählen …“ und ein Projektwechsel nehmen den Teil aus der Adresse (Risiko K3).
   Ohne Mitteilungs-Ebene wird er weder gelesen noch gesetzt. */
const MITTEILUNG_URL = {
  lesen: () => String(new URLSearchParams(location.hash.slice(1)).get('mitteilung') ?? '').trim(),
  setzen(id) {
    const url = new URL(location.href);
    const teile = url.hash.slice(1).split('&').filter(t => t && !new URLSearchParams(t).has('mitteilung'));
    if (id) teile.push('mitteilung=' + encodeURIComponent(id));
    url.hash = teile.join('&');
    if (url.href !== location.href) try { history.replaceState(history.state, '', url); } catch (e) { /* file:// */ }
  },
};
/** Berichtsart laut Adresse → { art, name, bereit, modul, zeigen } oder { art, unbekannt: true }.
    zeigen: Formular öffnen – bereit, oder im Aufbau mit #…&vorschau=1 */
function artAusAdresse() {
  const art = ART_URL.lesen() || 'asbest';
  const a = T.BERICHTSARTEN.find(x => x.art === art) || { art, name: '', bereit: false, modul: false, unbekannt: true };
  return { ...a, zeigen: a.bereit || (a.modul && VORSCHAU_URL.lesen()) };
}

const S = { art: 'asbest', artWahl: null, bald: '', archiv: null, archivOk: false, dir: null, ordner: null, pj: null, lk: null, erg: null, fk: null, fotosDir: null, feldbogen: null,
  mitarbeiter: [], cfg: { personen: {} }, cfgText: null, cfgOrt: 'archiv', sig: {}, form: {}, fotoListe: {}, quellen: [], thumbs: {}, logo: null, laedt: false,
  // Formular = Vorgaben (bei jedem Öffnen neu berechnet) + eigene Angaben (nur die stehen in _BerichtKit.json) – siehe bericht-vorgaben.js
  vorgabe: {}, eigen: {}, naechste: 1,
  // Projektdaten, LabelKit, ResultKit: Stempel (Name|Größe|Zeit) vom letzten Lesen und deren Quellen-Hinweise
  stempel: null, quellenDaten: [], meldungen: [],
  // ab 1.28.0: gewählte Mitteilung (bericht-mitteilung.js bestimmen; null = keine Mitteilungs-Ebene, alles wie bis 1.27.0), Link-Teil beim Öffnen
  mt: null, mtLink: '', mtHinweise: [], mtWord: [], anlagenMt: null };

/* ---------- Dateien ---------- */
async function leseJson(dir, name) {
  let fh; try { fh = await dir.getFileHandle(name); } catch (e) { if (e.name === 'NotFoundError' || e.name === 'TypeMismatchError') return null; throw e; }
  const file = await fh.getFile(), text = await file.text();
  try { return { data: JSON.parse(text), text, file }; } catch (e) { throw new Error(`${name} ist keine lesbare JSON-Datei.`); }
}
async function erlaubt(h, fragen) {
  const o = { mode: 'readwrite' };
  try { if (await h.queryPermission(o) === 'granted') return true; return fragen ? (await h.requestPermission(o)) === 'granted' : false; } catch (e) { return false; }
}
const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* ---------- Start ---------- */
async function start() {
  $('version').textContent = 'v' + APP_VERSION;
  if (!start.einmal) {
    start.einmal = true;
    if (window.MosaikLeiste) MosaikLeiste.start('bericht', { version: APP_VERSION, kopfband: true, kompakt: true });   // Kopfband (Leiste v3), kompakt 56 px wie LabelKit, FotoKit, PlanKit, ResultKit (Audit Lauf 5, E7)
    // offline nutzbar wie die Projektzentrale; nicht beim lokalen Testserver (127.0.0.1), damit Tests immer die aktuelle Fassung laden
    if (/^https?:$/.test(location.protocol) && location.hostname !== '127.0.0.1' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  $('ueberListe').innerHTML = CHANGELOG.map(c => `<li><b>${esc(c[0])}</b> (${esc(c[1])}): ${esc(c[2])}</li>`).join('');
  titelSetzen();
  if (!('showDirectoryPicker' in window)) { zeigeStart('BerichtKit braucht Edge oder Chrome (Zugriff auf Ordner).', false); $('btnWaehlen').disabled = true; return; }
  S.archiv = await SUITE.get('archiv').catch(() => null) || null;   // vor der Berichtsart: auch aus „kommt bald“ heraus wird ein Projekt gewählt
  const art = artAusAdresse();
  if (ART_URL.lesen() && !art.zeigen) { zeigeBald(art); return; }   // ohne Angabe: Wahl beim Öffnen des Projekts (formStart)
  S.art = art.art; S.bald = '';
  const name = PROJEKT_URL.lesen();
  if (name && S.archiv) {
    if (await erlaubt(S.archiv, false)) return projektAusArchiv(name);
    zeigeStart(`Für „${name}“ braucht BerichtKit Zugriff auf den Archivordner.`, true);
    $('btnZugriff').onclick = async () => { if (await erlaubt(S.archiv, true)) projektAusArchiv(name); };
    return;
  }
  zeigeStart(name ? 'Archivordner unbekannt – bitte einmal die Projektzentrale öffnen oder den Projektordner wählen.' : null, false);
}
const START = { titel: $('startTitel').textContent, text: $('startText').textContent };
function zeigeStart(text, zugriff) {
  S.artWechsel = false; $('berichtswahl').removeAttribute('aria-busy');
  $('start').hidden = false; $('app').hidden = true; $('leisteAktionen').hidden = true;
  $('startTitel').textContent = START.titel; $('startText').textContent = text || START.text;
  $('btnZugriff').hidden = !zugriff; $('btnWaehlen').hidden = false; $('btnAsbest').hidden = true; $('btnArtVorschau').hidden = true;
  titelSetzen();
}
/** Berichtsart aus der Adresse gibt es (noch) nicht: „kommt bald“ und ein Knopf zum Asbestbericht – nie ein Bericht der falschen Art */
function zeigeBald(a) {
  S.bald = a.art;
  zeigeStart(a.unbekannt ? `Die Berichtsart „${a.art}“ kennt BerichtKit nicht – es gibt den Asbest- und den Brandbericht.`
    : `Der ${a.name} kommt bald. Bisher erstellt BerichtKit den Asbestbericht.`, false);
  $('startTitel').textContent = a.unbekannt ? 'Bericht' : a.name;
  $('btnWaehlen').hidden = true; $('btnAsbest').hidden = false; $('btnArtVorschau').hidden = !a.modul;
}
/** „Vorschau ansehen (noch nicht fertig)“: Berichtsart im Aufbau mit gesperrtem Speichern öffnen */
function zurVorschau() { VORSCHAU_URL.setzen(true); start(); }
/** „Asbestbericht öffnen“: Angabe aus der Adresse nehmen; ein schon offenes Projekt wieder zeigen, sonst wie beim Start öffnen */
function zumAsbestbericht() { zurBerichtsart('asbest'); }
/** Umschalten: ausdrücklich gewählt → steht in der Adresse und wird für das Projekt gemerkt (formStart) */
function zurBerichtsart(art) {
  ART_URL.setzen(art); VORSCHAU_URL.setzen(false); S.bald = '';
  const name = PROJEKT_URL.lesen();
  if (S.dir && (!name || name === S.dir.name)) { oeffnen(S.dir); return; }   // offenes Projekt neu in der anderen Berichtsart
  start();
}
const ART_NAME = a => (T.BERICHTSARTEN.find(x => x.art === a) || {}).name || 'Bericht';
/** Kopf und Fenstertitel nennen die Berichtsart (ohne geöffnetes Projekt nur „BerichtKit“) */
function titelSetzen() {
  const offen = !!S.dir && !$('app').hidden, name = ART_NAME(S.art);
  $('kopfArt').hidden = !offen; $('kopfArt').textContent = offen ? name : '';
  document.title = offen ? `${name} · ${S.dir.name} · BerichtKit ${APP_VERSION}` : `BerichtKit ${APP_VERSION} · Spektron`;
}

/* ---------- Berichtswahl (ab 1.17.0): „Welcher Bericht?“ / „Welche Form?“ als Kacheln aus dem Berichte-Baum ----------
   bericht-text.js BERICHTSARTEN: Stufe 1 Berichtsart, Stufe 2 Form (form.feld unter form[art]). Umschalten der Berichtsart wie
   bisher über zurBerichtsart (Adresse, gemerkt in _BerichtKit.json); gibt es schon einen gespeicherten Bericht der offenen Art,
   fragt BerichtKit einmal in der Karte nach. Die Form ist eine eigene Angabe (form.brand.titel) – kein Neuladen. */
const WAHL_SYMBOL = {   // Kachelbilder (feste Pfade, kein Nutzertext)
  asbest: '<path d="M4 18 14 8M6 20 16 10M9 21 20 10M3 15 13 5"/>',
  brand: '<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 1-3s0 2 2 2c0-3 2-5 2-8z"/>',
  bericht: '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5"/>',
};
const wahlSvg = s => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${WAHL_SYMBOL[s] || WAHL_SYMBOL.bericht}</svg>`;
/** Kacheln der Berichtsarten einmal bauen (Reihenfolge = Baum); Zustand setzt wahlZeigen */
function wahlBauen() {
  $('wahlArt').innerHTML = T.BERICHTSARTEN.map(a => `<button type="button" class="sp-kachel" data-art="${esc(a.art)}" aria-pressed="false"${a.bald ? ' disabled' : ''}>`
    + `${wahlSvg(a.symbol)}<span>${esc(a.name)}</span>${a.bald ? '<small>kommt bald</small>' : ''}<span class="sp-tag" hidden>passt zu den Proben</span></button>`).join('');
}
/** Gespeicherte Berichte der offenen Berichtsart (Protokoll in _BerichtKit.json, samt Entwürfen; ohne art = Asbestbericht wie bis 1.11.0) */
const gespeicherteDerArt = () => [...((S.zustand && S.zustand.berichte) || []), ...((S.zustand && S.zustand.entwuerfe) || [])].filter(b => b && (b.art || 'asbest') === S.art);
function wahlZeigen(m) {
  const p = V.artAusProben(S.lk), w = S.artWahl || {};
  for (const b of $('wahlArt').querySelectorAll('.sp-kachel')) {
    const a = T.BERICHTSARTEN.find(x => x.art === b.dataset.art) || {}, hier = a.art === S.art, vorschlag = !hier && !a.bald && p.art === a.art;
    b.setAttribute('aria-pressed', String(hier));
    b.querySelector('.sp-tag').hidden = !vorschlag;
    b.title = a.bald ? `${a.name} – kommt bald` : hier ? `${a.name} – für dieses Projekt offen` : `Dieses Projekt als ${a.name} öffnen – BerichtKit merkt sich die Wahl`
      + (vorschlag ? ` (passt zu den Proben: ${p.grund})` : '');
  }
  // gemerkt: was jetzt in _BerichtKit.json steht (auch nach dem Speichern) bzw. gleich geschrieben wird (ausdrückliche Wahl)
  const z = S.zustand || {}, inDatei = z.artNeu || V.artGemerkt({ art: z.art, berichte: z.berichte });
  const lokalArt = z.artLokal || '';   // m3: am früheren Ort ohne Datei nur im Browser gemerkt
  const gemerkt = lokalArt && lokalArt === S.art ? 'Gemerkt in diesem Browser – im Projektordner erst mit dem ersten gespeicherten Bericht.'
    : inDatei === S.art || (w.quelle === 'adresse' && w.merken) ? 'Gemerkt für dieses Projekt.'
    : w.rueckfrage && S.art === 'asbest' ? 'Noch nicht gemerkt – erst, wenn du die Rückfrage beim Speichern bestätigst.'
    : inDatei ? `Für dieses Projekt ist der ${ART_NAME(inDatei)} gemerkt – beim Speichern gilt dieser hier.` : 'Noch nicht gemerkt – wird beim Speichern gemerkt.';
  const notiz = esc(gemerkt) + (p.art === S.art ? ` <b class="sp-ok">Passt zu den Proben</b> (${esc(p.grund)}).`
    : p.art ? ` Die Proben sprechen für den ${esc(ART_NAME(p.art))} (${esc(p.grund)}).` : '');
  if ($('wahlArtNotiz').innerHTML !== notiz) $('wahlArtNotiz').innerHTML = notiz;   // nur bei Änderung (Vorleser sagen sie sonst bei jedem Zeichnen neu an)
  // Rückfrage vor dem Umschalten
  const ziel = S.wahlFrage && S.wahlFrage !== S.art && T.BERICHTSARTEN.find(x => x.art === S.wahlFrage);
  $('wahlRueckfrage').hidden = !ziel;
  if (ziel) {
    const nr = [...new Set(gespeicherteDerArt().map(b => +b.mitteilung || 0).filter(Boolean))].sort((a, b) => a - b);
    const liste = nr.map(n => n + '.'), mehrere = nr.length > 1;   // „1., 2. und 3. Mitteilung“
    const nrText = nr.length ? ` (${mehrere ? liste.slice(0, -1).join(', ') + ' und ' + liste[liste.length - 1] : liste[0]} Mitteilung)` : '';
    $('wahlRueckfrageText').textContent = `Für dieses Projekt ist schon ein ${ART_NAME(S.art)} gespeichert${nrText}. Trotzdem als ${ziel.name} weiterarbeiten? `
      + (mehrere ? 'Die gespeicherten Berichte bleiben in „Mitteilungen“.' : 'Der gespeicherte Bericht bleibt in „Mitteilungen“.');
    $('btnWahlJa').textContent = `Ja, ${ziel.name}`;
  }
  // Stufe 2: Formen der offenen Berichtsart
  const a = T.BERICHTSARTEN.find(x => x.art === S.art), fo = a && a.form;
  $('zeileForm').hidden = !fo;
  if (!fo) return;
  if ($('wahlForm').dataset.art !== S.art) {
    $('wahlForm').dataset.art = S.art;
    $('wahlForm').innerHTML = fo.formen.map(x => `<button type="button" class="sp-kachel flach" data-form="${esc(x.id)}" aria-pressed="false" title="${esc(x.name)}: ${esc(x.hinweis)}"><span>${esc(x.name)}</span></button>`).join('');
  }
  const wert = ((m && m[S.art]) || {})[fo.feld] || ((S.form && S.form[S.art]) || {})[fo.feld], gew = fo.formen.find(x => x.id === wert) || fo.formen[0];
  for (const b of $('wahlForm').querySelectorAll('.sp-kachel')) b.setAttribute('aria-pressed', String(b.dataset.form === gew.id));
  const formNotiz = `${gew.name}: ${gew.hinweis}`; if ($('wahlFormNotiz').textContent !== formNotiz) $('wahlFormNotiz').textContent = formNotiz;
}
/** Klick auf eine Berichtsart: gleich umschalten – oder erst nachfragen, wenn ein Bericht der offenen Art schon gespeichert ist */
function wahlArtKlick(art) {
  if (!art || !S.dir || S.laedt || S.artWechsel) return;   // während des Umschaltens: keine zweite Runde (Doppelklick)
  if (art === S.art) { if (S.wahlFrage) wahlNein(); return; }
  // Rückfrage: bestätigt wird nur mit „Ja, …“ – ein zweiter Klick auf die Kachel lässt die Frage offen
  if (gespeicherteDerArt().length) { if (S.wahlFrage !== art) { S.wahlFrage = art; render(); } $('btnWahlJa').focus(); return; }
  wahlWechseln(art);
}
/** Umschalten starten: Kacheln gesperrt bis das Projekt in der neuen Art offen ist, danach Fokus auf die neue Kachel (oeffnen) */
function wahlWechseln(art) {
  S.wahlFrage = ''; S.artWechsel = true; $('berichtswahl').setAttribute('aria-busy', 'true');
  zurBerichtsart(art);
}
function wahlFertig() {
  if (!S.artWechsel) return;
  S.artWechsel = false; $('berichtswahl').removeAttribute('aria-busy');
  const b = !$('app').hidden && $('wahlArt').querySelector('[aria-pressed="true"]'); if (b) b.focus();
}
function wahlNein() {
  S.wahlFrage = ''; render();
  const b = $('wahlArt').querySelector('[aria-pressed="true"]'); if (b) b.focus();
}

async function projektAusArchiv(name) {
  let dir = null;
  try { dir = await S.archiv.getDirectoryHandle(name); } catch (e) { zeigeStart(`Projektordner „${name}“ nicht im Archivordner gefunden.`, false); return; }
  S.archivOk = true;
  await oeffnen(dir);
}
async function waehlen() {
  let dir;
  try { dir = await window.showDirectoryPicker({ mode: 'readwrite', id: 'berichtkit-projekt', startIn: S.archiv || undefined }); } catch (e) { return; }
  S.archivOk = false;
  if (S.archiv && await erlaubt(S.archiv, false)) {
    const pfad = await S.archiv.resolve(dir).catch(() => null);
    if (pfad && pfad.length) { S.archivOk = true; if (pfad.length > 1) dir = await S.archiv.getDirectoryHandle(pfad[0]); }
    else if (await dir.isSameEntry(S.archiv)) { await melden('Das ist der Archivordner', 'Bitte einen Projektordner darin wählen.'); return; }
  }
  // Anderes Projekt als in der Adresse: die Berichtsart gehört zum vorigen – BerichtKit entscheidet neu (gemerkt → Proben → Asbest).
  // Aus „kommt bald“ heraus gewählt: ebenso. Dasselbe Projekt (z. B. ohne Archivzugriff gewählt): Berichtsart bleibt.
  if (PROJEKT_URL.lesen() !== dir.name || !artAusAdresse().zeigen) { ART_URL.setzen(''); VORSCHAU_URL.setzen(false); S.bald = ''; }
  if (PROJEKT_URL.lesen() !== dir.name) MITTEILUNG_URL.setzen('');   // ab 1.28.0 (K3): die Mitteilung gehört zum vorigen Projekt
  PROJEKT_URL.setzen(dir.name);
  await oeffnen(dir);
}

/* ---------- Projekt lesen ---------- */
/** K1: App-Dateien an zwei Orten (in „_Spektron“ und am früheren Ort) – eine sichtbare Zeile je Bereich, den BerichtKit liest. Nur lesen.
    Beim Öffnen, beim Zurückkommen ins Fenster und vor dem Speichern/Herunterladen. → Kennung der Dateien am früheren Ort
    ('' = keine Zeile) – ohne die Daten in „_Spektron“, die ändern sich beim eigenen Speichern. */
async function zweiOrteZeigen(dir) {
  const el = $('zweiOrte'); if (!el || !dir) return '';
  let z = [];
  try { if (SO.zweiOrte) z = await SO.zweiOrte(dir, ['berichtkit', 'projekt', 'resultkit', 'labelkit', 'fotokit', 'plankit', 'anlagenProtokoll', 'buero']); } catch (e) { z = []; }
  if (S.dir !== dir) return '';
  el.hidden = !z.length; el.innerHTML = z.map(e => esc(SO.zweiOrteText(e))).join('<br>');
  return z.map(e => e.bereich + ':' + e.alt.map(a => a.name + '@' + (a.zeit || 0)).join(',')).join('|');
}
/** Projekte nacheinander öffnen (ab 1.38.2): Kommt der Link zu einem anderen Projekt, während noch gelesen wird, bricht das laufende Lesen ab
    und erst danach beginnt das neue – sonst landen Laborwerte und Proben des einen Projekts im Bericht des anderen. */
let oeffnenLauf = 0, oeffnenKette = Promise.resolve();
function oeffnen(dir) {
  const lauf = ++oeffnenLauf, adresse = location.hash;
  const l = oeffnenKette.then(() => {
    if (lauf !== oeffnenLauf) return;   // inzwischen noch ein Projekt gewählt
    // das abgebrochene Lesen kann Berichtsart oder Mitteilung in die Adresse geschrieben haben
    if (location.hash !== adresse) history.replaceState(history.state, '', location.pathname + location.search + adresse);
    return oeffnenJetzt(dir, () => lauf !== oeffnenLauf);
  });
  oeffnenKette = l.catch(() => {});
  return l;
}
async function oeffnenJetzt(dir, veraltet) {
  // Feld, in dem noch getippt wird, erst abschließen: der Text gehört zum bisherigen Projekt (sonst landete er beim Verlassen im neuen)
  if (S.dir && !S.laedt && $('app').contains(document.activeElement)) document.activeElement.blur();
  await zustandAbschliessen();
  S.laedt = true;
  S.dir = dir; S.kartenGesetzt = false; S.sperreOffen = false; S.wahlFrage = ''; S.asbestBestaetigt = '';   // Karten beim ersten vollständigen Zeichnen nach den offenen Stellen auf-/zuklappen
  // ab 1.28.0: Mitteilung aus dem Link nur für das Projekt aus dem Link (K3) – sonst fällt der Teil aus der Adresse
  S.mt = null; S.mtHinweise = []; S.mtWord = []; S.anlagenMt = null;
  S.mtLink = PROJEKT_URL.lesen() === dir.name ? MITTEILUNG_URL.lesen() : '';
  if (!S.mtLink && MITTEILUNG_URL.lesen()) MITTEILUNG_URL.setzen('');
  $('start').hidden = true; $('app').hidden = false; $('leisteAktionen').hidden = false;
  fehler('');
  const nr = SO.projektNr(dir.name);   // wie die anderen Apps (2–6 Stellen nach dem Punkt), m11
  S.ordner = { name: dir.name, nr, kuerzel: '' };
  S.quellen = []; S.thumbs = {}; S.feldbogen = null; S.anlagen = {}; S.planSkalen = null; S.anlagenVorhanden = null; uebergabeZeigen('');
  S.pj = null; S.erg = null; S.lk = null; S.lkDatei = null; S.laboruebergaben = null; S.stempel = null; S.quellenDaten = []; S.meldungen = []; S.quellenLauf = (S.quellenLauf || 0) + 1;
  S.ergStand = null; ergStandZeigen();   // B2: Stand des vorigen Projekts nicht mitnehmen (auch wenn das Lesen gleich scheitert)
  const q = (ok, text) => S.quellen.push({ ok, text });
  try {
    await archivLesen(); if (veraltet()) return;
    S.ordner.kuerzel = ordnerKuerzel(dir.name);
    // Projektdaten, ResultKit, LabelKit – später beim Zurückkommen ins Fenster und vor dem Speichern erneut verglichen (quellenAuffrischen)
    S.zweiOrteGesehen = ''; zweiOrteZeigen(dir).then(h => { if (S.dir === dir) S.zweiOrteGesehen = h; }).catch(() => {});   // K1: Dateien an zwei Orten? – im Hintergrund
    S.stempel = await quellenStempel(dir).catch(() => null);
    quellenUebernehmen(await quellenLesen(dir)); if (veraltet()) return;
    // FotoKit
    S.fk = null; S.fotosDir = await SO.unter(dir, ['Fotos']).catch(() => null);
    const of = await SO.ort(dir, 'fotokit');
    const rf = of.dir ? await leseJson(of.dir, '_Bildumbenenner.json').catch(() => null) : null;
    if (rf && rf.data) { S.fk = rf.data; q(true, 'Fotos mit Probennummer aus FotoKit'); } else q(false, 'Keine FotoKit-Daten – der Bericht kommt ohne Fotos.');
    if (veraltet()) return;
    fotoListeBauen();
    await formStart(veraltet); if (veraltet()) return;
    await anlagenLesen().catch(e => q(false, 'Anlagen nicht vollständig lesbar: ' + (e && e.message || e)));
  } catch (e) {
    fehler('Projekt konnte nicht gelesen werden: ' + (e && e.message || e));
  }
  if (veraltet()) return;   // S.laedt bleibt: das nächste Projekt folgt sofort
  S.laedt = false;
  titelSetzen();
  render();
  wahlFertig();
  if (window.MosaikLeiste) MosaikLeiste.aktualisieren();
}
async function archivLesen() {
  S.mitarbeiter = []; S.cfg = { personen: {} }; S.cfgText = null; S.sig = {}; S.sigGelesen = false;
  if (S.archivOk && S.archiv) {
    const ma = await leseJson(S.archiv, MA_DATEI).catch(() => null);
    if (ma && ma.data && ma.data.format === 'spektron-mitarbeiter' && Array.isArray(ma.data.personen)) S.mitarbeiter = ma.data.personen.filter(p => p && p.ordnerKuerzel && p.aktiv !== false);
    const c = await leseJson(S.archiv, CFG_DATEI).catch(e => { fehler(e.message); return null; });
    if (c && c.data && c.data.format === 'spektron-berichtkit') S.cfg = { personen: {}, ...c.data };
    S.cfgText = c ? c.text : null; S.cfgOrt = 'archiv';
    const sd = await SO.unter(S.archiv, [SIG_ORDNER]).catch(() => null);
    if (sd) for await (const h of sd.values()) {
      if (h.kind !== 'file' || !/\.png$/i.test(h.name)) continue;
      try {
        const f = await h.getFile(), data = new Uint8Array(await f.arrayBuffer()), bmp = await createImageBitmap(f);
        S.sig[sigKey(h.name.replace(/\.png$/i, ''))] = { data, w: bmp.width, h: bmp.height, url: URL.createObjectURL(f) }; bmp.close();
      } catch (e) { /* unlesbares Bild: ohne Unterschrift */ }
    }
    S.sigGelesen = true;   // B6: erst jetzt weiß BerichtKit, welche Unterschriften fehlen (ohne Archivordner kein Hinweis)
  } else {
    S.cfgOrt = 'lokal';
    try { const c = JSON.parse(localStorage.getItem('berichtkit:cfg') || 'null'); if (c && c.format === 'spektron-berichtkit') S.cfg = { personen: {}, ...c }; } catch (e) { /* leer */ }
  }
}
/* ---------- Projektdaten, ResultKit, LabelKit lesen ----------
   Gelesen beim Öffnen – und erneut, wenn sich eine der Dateien geändert hat (Stempel Name|Größe|Zeit): beim Zurückkommen ins
   Fenster (z. B. nach „Übernehmen“ in ResultKit) und vor dem Speichern/Herunterladen. Sonst landen alte Laborwerte im Word. */
const QUELLE_NAME = { projekt: 'Projektdaten (Projektzentrale)', ergebnisse: 'Laborergebnisse (ResultKit)', labelkit: 'Proben (LabelKit)', labor: 'Prüfberichte in „Laborergebnisse“' };
/** B2: Prüfberichte direkt in „Laborergebnisse“ wie ResultKit (findSubdir, nur *.xml/*.pdf der obersten Ebene) → [{ name, size, t }] */
async function laborDateien(dir) {
  let d = null; try { d = await dir.getDirectoryHandle('Laborergebnisse'); } catch (e) {
    for await (const h of dir.values()) if (h.kind === 'directory' && h.name.normalize('NFC').toLowerCase() === 'laborergebnisse') { d = h; break; } }
  const out = []; if (!d) return out;
  for await (const h of d.values()) if (h.kind === 'file' && /\.(xml|pdf)$/i.test(h.name)) { const f = await h.getFile(); out.push({ name: h.name, size: f.size, t: f.lastModified }); }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
/** ab 1.29.0: Dateinamen direkt in „<Projekt>/Laboraufträge“ (Ort wie die Projektzentrale, Name ohne Groß-/Kleinschreibung und Unicode-Form
    gesucht) → [Name] (NFC); kein Ordner → []; nur Namen, keine Datei wird geöffnet */
async function laborauftragNamen(dir) {
  const d = await SO.unter(dir, ['Laboraufträge']), out = [];
  if (d) for await (const h of d.values()) if (h.kind === 'file') out.push(h.name.normalize('NFC'));
  return out.sort();
}
async function quellenLesen(dir) {
  const r = { pj: null, erg: null, lk: null, lkDatei: null, feldbogen: null, ergStand: null, laboruebergaben: null, quellen: [] }, q = (ok, text) => r.quellen.push({ ok, text });
  // Projektdaten (Projektzentrale)
  const op = await SO.ort(dir, 'projekt');
  const rp = op.dir ? await leseJson(op.dir, '_Projekt.json') : null;
  if (rp && rp.data && rp.data.format === 'mosaik-projekt') { r.pj = rp.data; q(true, 'Projektdaten aus der Projektzentrale'); }
  else q(false, 'Keine Projektdaten (_Projekt.json) – in der Projektzentrale Objekt, Auftraggeber usw. eintragen.');
  // ResultKit
  const or = await SO.ort(dir, 'resultkit');
  const re = or.dir ? await leseJson(or.dir, '_Ergebnisse.json') : null;
  if (re && re.data && re.data.format === 'spektron-ergebnisse' && re.data.version === 1 && Array.isArray(re.data.berichte)) {
    r.erg = re.data; const am = T.datumDE(String(re.data.uebernommen || '').slice(0, 10)); q(true, 'Laborergebnisse aus ResultKit' + (am ? ` (übernommen ${am})` : ''));
    if (re.data.vollstaendig === false) q(false, 'ResultKit: noch nicht alle Ergebnisse da.');
  } else q(false, 'Keine Laborergebnisse – zuerst in ResultKit die Prüfberichte übernehmen.');
  // LabelKit: nur eine Datei dieses Projekts (Audit m1, Regel wie LabelKit 5.1 – spektron-ordner.js labelkitWahl). Die Datei, aus der
  // ResultKit den Auftrag übernommen hat (auftrag.quelle), geht vor – aber nur, wenn sie nach dem Namen zu diesem Projekt gehört.
  // Sonst die Projektdatei nach der Regel; fremde Dateien werden nie gelesen. Fremde Projektnummer im Inhalt sperrt weiter das Speichern.
  const ol = await SO.ort(dir, 'labelkit'), quelle = String((r.erg && r.erg.auftrag && r.erg.auftrag.quelle) || '').trim();
  let lkFremd = '', lkStand = null;
  if (ol.dir) {
    const w = await SO.labelkitWahl(ol.dir, dir.name), nr = SO.projektNr(dir.name);
    lkStand = w.datei ? w.datei.file : null;   // B2: dieselbe Datei wie ResultKit für seinen Stand
    let datei = w.datei ? w.datei.file : null, genau = !!datei && datei.name === quelle;
    if (!genau && quelle && w.eigene.includes(quelle)) try { datei = await (await ol.dir.getFileHandle(quelle)).getFile(); genau = true; } catch (e) { /* inzwischen weg: Projektdatei nach der Regel */ }
    const fremd = w.fremd.length ? `„${w.fremd[0]}“${w.fremd.length > 1 ? ` und ${w.fremd.length - 1} weitere` : ''}` : '';
    if (!datei && fremd) lkFremd = `In „${ol.pfad}“ liegt keine LabelKit-Datei von Projekt ${nr} – nur ${fremd} (nach dem Namen nicht von diesem Projekt). BerichtKit liest sie nicht; Material und Entnahmestelle fehlen dann.`;
    if (datei) {
      try {
        const buf = await datei.arrayBuffer();
        r.lk = JSON.parse(new TextDecoder().decode(buf));
        // Stand der LabelKit-Datei (Name, Zeit, Prüfsumme) – für die Bestätigung der Rückfrage M2 (lkSchluessel)
        r.lkDatei = { name: datei.name, t: datei.lastModified, sha: await sha256(buf) };
        if (genau) q(true, `LabelKit: ${datei.name} (wie in ResultKit übernommen)`);
        else q(false, !quelle ? `LabelKit: ${datei.name} – ResultKit nennt keine LabelKit-Datei; dort die Ergebnisse erneut übernehmen.`
          : w.fremd.includes(quelle) ? `LabelKit-Datei „${quelle}“ aus ResultKit gehört nach dem Namen nicht zu Projekt ${nr} – genommen: ${datei.name}. In ResultKit die Ergebnisse erneut übernehmen.`
          : `LabelKit-Datei „${quelle}“ aus ResultKit nicht gefunden – genommen: ${datei.name}.`);
        if (fremd) q(false, `In „${ol.pfad}“ liegt auch ${fremd} – nach dem Namen nicht von Projekt ${nr}. BerichtKit nimmt sie nicht.`);
      } catch (e) { q(false, `LabelKit-Datei ${datei.name} nicht lesbar.`); }
    }
  }
  if (!r.lk) q(false, lkFremd || 'Keine LabelKit-Daten – Material und Entnahmestelle fehlen dann.');
  // ab 1.29.0 (S2): nur mit einer Probe aus dem Lager die NAMEN der Dateien in „Laboraufträge“ (nichts öffnen, nichts schreiben) – daraus der
  // Tag der Laborübergabe von Auftrag 1 im Satz „… und am … zur Untersuchung an das Labor gegeben“. Ohne Probe aus dem Lager: nicht gelesen.
  if (r.lk && T.lagerProben(r.lk).eintraege.length) r.laboruebergaben = await laborauftragNamen(dir).catch(() => null);
  // B2 (Audit Lauf 2): passt die Übernahme noch zum Ordner? Prüfberichte geändert → Sperre (Modell), nur LabelKit-Datei → gelbe Zeile
  if (r.erg) r.ergStand = T.ergebnisStand(r.erg, await laborDateien(dir).catch(() => []), lkStand && { name: lkStand.name, size: lkStand.size, t: lkStand.lastModified }, SO.projektNr(dir.name));
  // Probenehmer laut Feldbogen (asbestmat) – zugeordnet nur bei genauem Namen oder Kürzel
  const fp = ((r.lk && r.lk.feldprotokolle) || []).find(x => x && x.typ === 'asbestmat' && x.kopf && x.kopf.probenehmer);
  r.feldbogen = fp ? { text: String(fp.kopf.probenehmer).trim(), kuerzel: personFinden(fp.kopf.probenehmer) } : null;
  return r;
}
function quellenUebernehmen(r) { S.pj = r.pj; S.erg = r.erg; S.lk = r.lk; S.laboruebergaben = r.laboruebergaben; S.lkDatei = r.lkDatei; S.feldbogen = r.feldbogen; S.quellenDaten = r.quellen; S.ergStand = r.ergStand; ergStandZeigen(); }
/** B2: gelbe Zeile über den Karten, wenn die ResultKit-Übernahme nicht mehr zum Ordner passt – mit Sprung nach ResultKit */
function ergStandZeigen() {
  const el = $('ergStand'), st = S.ergStand; if (!el) return;
  const teile = [];
  if (st && S.dir) {
    const { am, teile: was } = T.ergebnisStandText(st), nr = S.ordner && S.ordner.nr;
    if (st.fremd) teile.push(`⚠ Die Laborergebnisse aus ResultKit gehören zu Projekt ${esc(st.fremd)}, nicht zu ${esc(nr || 'diesem Projekt')}. Unter dem endgültigen Namen speichern geht erst nach einer Übernahme in diesem Projekt.`);
    if (st.laborAnders) teile.push(`⚠ Die Prüfberichte in „Laborergebnisse“ haben sich seit der Übernahme in ResultKit${esc(am)} geändert (${esc(was)}). Unter dem endgültigen Namen speichern geht erst nach „Erneut übernehmen“ – „Entwurf herunterladen“ geht.`);
    else if (st.unbekannt && !st.fremd) teile.push('⚠ Die Übernahme aus ResultKit hat keinen Vermerk, aus welchen Dateien sie stammt – bitte in ResultKit erneut übernehmen.');
    else if (st.labelkitAnders && !st.fremd) teile.push(`⚠ Die LabelKit-Datei hat sich seit der Übernahme in ResultKit${esc(am)} geändert – bitte prüfen (neue oder stornierte Proben?) und bei Bedarf in ResultKit erneut übernehmen.`);
  }
  el.hidden = !teile.length;
  el.innerHTML = teile.length ? teile.join('<br>') + ` <a href="../resultkit/#projekt=${encodeURIComponent(S.dir.name)}" target="resultkit">In ResultKit erneut übernehmen ↗</a>` : '';
}
/** Stempel der drei Quellen: { projekt, ergebnisse, labelkit } – je „Name|Größe|Zeit“, LabelKit alle *_Daten.json */
async function quellenStempel(dir) {
  const st = f => `${f.name}|${f.size}|${f.lastModified}`;
  const datei = async (bereich, name) => {
    const o = await SO.ort(dir, bereich); if (!o.dir) return '';
    try { return st(await (await o.dir.getFileHandle(name)).getFile()); } catch (e) { return ''; }
  };
  const lk = async () => {
    const o = await SO.ort(dir, 'labelkit'), l = []; if (!o.dir) return '';
    for await (const h of o.dir.values()) if (h.kind === 'file' && /_Daten\.json$/i.test(h.name)) try { l.push(st(await h.getFile())); } catch (e) { /* gerade in Arbeit */ }
    return l.sort().join('\n');
  };
  const labor = async () => (await laborDateien(dir).catch(() => [])).map(d => `${d.name}|${d.size}|${d.t}`).join('\n');
  return { projekt: await datei('projekt', '_Projekt.json'), ergebnisse: await datei('resultkit', '_Ergebnisse.json'), labelkit: await lk(), labor: await labor() };
}
/** Haben sich Projektdaten, LabelKit oder ResultKit seit dem Lesen geändert? Dann neu lesen, Vorgaben neu berechnen und bleibend melden.
    → Liste der geänderten Quellen (leer = nichts geändert) */
async function quellenAuffrischen(anlass) {
  const dir = S.dir; if (!dir || S.laedt || !S.stempel) return [];
  const lauf = S.quellenLauf;
  const jetzt = await quellenStempel(dir).catch(() => null);
  if (!jetzt || dir !== S.dir || lauf !== S.quellenLauf) return [];
  const geaendert = Object.keys(QUELLE_NAME).filter(k => jetzt[k] !== S.stempel[k]);
  // ab 1.29.0 (Codex #42): mit einer Probe aus dem Lager auch die Namen in „Laboraufträge“ vergleichen – eine neue oder umbenannte
  // Laborübergabe ändert das Labordatum im Satz. Nur dann gelesen; sonst (kein Lager) genau wie bis 1.28.0.
  if (!geaendert.length && S.lk && T.lagerProben(S.lk).eintraege.length) {
    const namen = await laborauftragNamen(dir).catch(() => null);
    if (dir !== S.dir || lauf !== S.quellenLauf) return [];
    if (JSON.stringify(namen) === JSON.stringify(S.laboruebergaben)) return [];
    S.laboruebergaben = namen; S.ungesehen = Date.now();
    meldung(`Daten neu gelesen${anlass === 'speichern' ? ' vor dem Speichern' : ''} (${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}): Laborübergaben in „Laboraufträge“ – die Vorschau zeigt jetzt den neuen Stand.`);
    return ['laborauftraege'];
  }
  if (!geaendert.length) return [];
  const uhr = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  let r;
  try { r = await quellenLesen(dir); }
  catch (e) {
    // Nicht lesbar (z. B. gerade in Arbeit): diesen Stand nicht immer wieder versuchen – der Bericht bleibt beim zuletzt gelesenen,
    // das wird bleibend gemeldet; ändert sich die Datei erneut, wird wieder gelesen.
    if (dir !== S.dir || lauf !== S.quellenLauf) return [];
    S.stempel = jetzt;
    meldung(`${geaendert.map(k => QUELLE_NAME[k]).join(', ')} geändert, aber nicht lesbar (${uhr}): ${e && e.message || e} – der Bericht nutzt weiter den vorher gelesenen Stand.`);
    S.ungesehen = Date.now();
    return geaendert;
  }
  if (dir !== S.dir || lauf !== S.quellenLauf) return [];
  const sigAlt = mtSignatur(S.pj);
  S.stempel = jetzt; quellenUebernehmen(r);
  // ab 1.28.0: Mitteilungen oder Ortstermine in der Projektzentrale geändert → das Projekt für die (dann neu bestimmte) Mitteilung neu öffnen
  if (geaendert.includes('projekt') && mtSignatur(S.pj) !== sigAlt) {
    setTimeout(() => { if (S.dir === dir) oeffnen(dir).then(() => meldung('Mitteilungen oder Ortstermine in der Projektzentrale geändert – BerichtKit hat das Projekt neu geöffnet.')); }, 0);
    return geaendert;
  }
  vorgabenNeu();
  S.ungesehen = Date.now();
  meldung(`Daten neu gelesen${anlass === 'speichern' ? ' vor dem Speichern' : ''} (${uhr}): ${geaendert.map(k => QUELLE_NAME[k]).join(', ')} – die Vorschau zeigt jetzt den neuen Stand.`);
  if (window.MosaikLeiste) MosaikLeiste.aktualisieren();
  return geaendert;
}
/** Bleibender Hinweis oben im Formular (bis „Ausblenden“ oder Projektwechsel) – nicht nur in der Statuszeile. */
function meldung(text) { S.meldungen.push(text); meldungenZeigen(); }
function meldungenZeigen() {
  const box = $('meldungen'); if (!box) return;
  box.hidden = !S.meldungen.length;
  $('meldungenListe').innerHTML = S.meldungen.map(t => `<li>${esc(t)}</li>`).join('');
}
function ordnerKuerzel(name) {
  const nr = SO.projektNr(name), rest = (nr && name.normalize('NFC').trim().startsWith(nr) ? name.normalize('NFC').trim().slice(nr.length) : name).replace(/^[\s_-]+/, '').normalize('NFC');
  const norm = v => String(v || '').toLowerCase().replace(/[\s.]/g, '');
  const w = rest.split(/[\s_]+/).filter(Boolean);
  for (let n = Math.min(3, w.length); n >= 1; n--) {
    const ende = norm(w.slice(-n).join(''));
    const p = S.mitarbeiter.find(x => norm(x.ordnerKuerzel) === ende); if (p) return p.ordnerKuerzel;
  }
  return '';
}
function fotoListeBauen() {
  S.fotoListe = {};
  const b = S.fk && S.fk.bilder; if (!b) return;
  const reihe = [...(Array.isArray(S.fk.reihenfolge) ? S.fk.reihenfolge : []), ...Object.keys(b)].filter((x, i, a) => a.indexOf(x) === i && b[x]);
  for (const datei of reihe) {
    const v = b[datei]; if (!v || v.aussortiert || !v.probe) continue;
    for (const teil of String(v.probe).split(/[,;/+]/)) {
      const m = /^\s*(?:P|Probe)\s*(A)?\s*0*(\d+)\s*$/i.exec(teil) || /^\s*(A)\s*0*(\d+)\s*$/i.exec(teil); if (!m) continue;   // „A5“: eigene Asbest-Nummer (LabelKit 5.12.0)
      const l = (m[1] ? 'A' : 'P') + +m[2];
      (S.fotoListe[l] = S.fotoListe[l] || []).push({ datei, beschreibung: v.beschreibung || '', drehung: +v.drehung || 0 });
    }
  }
}
/* ---------- Anlagen: was liegt im Projektordner? (anlagen.js erkennt und nummeriert) ----------
   Gelesen werden nur Namen und Dateizeiten in Fotos/, Pläne/ und Mitteilungen/, das Anlagen-Protokoll und die PlanKit-Datei
   (Prüfsumme). Neu gelesen beim Öffnen, wenn das Fenster wieder in den Vordergrund kommt (z. B. nach FotoKit) und vor dem Speichern. */
const PLAN_KOPIE = / \((vorher|Wiederherstellung|Speicherkandidat|Kopie)\b[^)]*\)\.probenplan$/i;   // wie mosaik-leiste.js
/** Nur die Namen der Dateien direkt im Ordner (Fotos für den Bilddoku-Stand, o15 – ohne Dateien zu öffnen) */
/** 1.29.3 (Fehler 4a): Fotos wie FotoKit 2.7 sie liest – direkt in „Fotos“ („Datei“) und genau eine Ebene darunter („Ordner/Datei“);
    Ordner, deren Name leer ist oder mit „_“ oder „.“ beginnt, nicht; im Unterordner keine Hilfsdateien von FotoKit („umb-tmp_“, „~umb_“).
    Nur für den Stand einer Bilddoku je Termin (mitteilungen.js bilderJeTermin). Ein Unterordner, der sich nicht lesen lässt, fehlt –
    seine Fotos gelten dann als „nicht mehr in Fotos“ (lieber „veraltet“ als still aktuell). null, wenn „Fotos“ selbst nicht lesbar ist. */
async function namenMitUnterordnern(dir) {
  const out = [], unter = [];
  try { for await (const h of dir.values()) { if (h.kind === 'file') out.push({ name: h.name }); else if (h.kind === 'directory' && h.name && !/^[_.]/.test(h.name)) unter.push(h); } } catch (e) { return null; }
  for (const d of unter) {
    const hier = [];
    try { for await (const h of d.values()) if (h.kind === 'file' && !/^(umb-tmp_|~umb_)/.test(h.name)) hier.push({ name: d.name + '/' + h.name }); } catch (e) { continue; }
    out.push(...hier);
  }
  return out;
}
async function dateienIn(dir, muster) {
  const out = []; if (!dir) return out;
  for await (const h of dir.values()) {
    if (h.kind !== 'file' || /^(~\$|\.)/.test(h.name) || !muster.test(h.name)) continue;
    try { out.push({ name: h.name, t: (await h.getFile()).lastModified }); } catch (e) { /* gerade in Arbeit */ }
  }
  return out;
}
const sha256 = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b => b.toString(16).padStart(2, '0')).join('');
async function pfadDa(dir, pfad) {
  const teile = String(pfad || '').split('/').filter(Boolean); if (!teile.length) return false;
  try { let d = dir; for (const t of teile.slice(0, -1)) d = await d.getDirectoryHandle(t); await d.getFileHandle(teile.at(-1)); return true; } catch (e) { return false; }
}
async function anlagenLesen() {
  const dir = S.dir; if (!dir) return;
  const lauf = S.anlagenLauf = (S.anlagenLauf || 0) + 1;
  const [fo, pl, mi] = await Promise.all(['Fotos', 'Pläne', 'Mitteilungen'].map(n => SO.unter(dir, [n]).catch(() => null)));
  // 1.29.3 (4a): „Fotos“ einmal lesen, mit Unterordnern (bilderAlle, für die Bilddoku je Termin); bilder = nur die Dateien direkt in „Fotos“ wie bisher
  const bilderAlle = fo ? await namenMitUnterordnern(fo) : null, bilder = bilderAlle && bilderAlle.filter(f => !f.name.includes('/'));
  const fotos = await dateienIn(fo, /\.pdf$/i), plaene = await dateienIn(pl, /\.pdf$/i), mitteilungen = await dateienIn(mi, /\.(docx?|pdf)$/i);
  let protokoll = null;
  const op = await SO.ort(dir, 'anlagenProtokoll').catch(() => ({}));
  if (op.dir) try { protokoll = await (await (await op.dir.getFileHandle('_Anlagen-Protokoll.txt')).getFile()).text(); } catch (e) { /* ohne Protokoll */ }
  let plan = null, planSkalen = null, planNamen = null;
  const ok = await SO.ort(dir, 'plankit').catch(() => ({}));
  if (ok.dir) {
    const soll = `Probenplan ${dir.name}.probenplan`.normalize('NFC'); let best = null, genau = false;
    const frueher = [];   // o11: Ordnernamen aus den eigenen .probenplan-Dateien (z. B. vor dem Umbenennen des Ordners)
    for await (const h of ok.dir.values()) {
      if (h.kind !== 'file' || !/\.probenplan$/i.test(h.name) || PLAN_KOPIE.test(h.name)) continue;
      const eigen = h.name.normalize('NFC') === soll || !SO.planHaupt || SO.planHaupt(h.name, 'file', { nr: SO.projektNr(dir.name) });
      if (eigen) { const m = /^Probenplan (.+)\.probenplan$/i.exec(h.name.normalize('NFC')); if (m) frueher.push(m[1]); }
      if (genau) continue;
      const f = await h.getFile().catch(() => null); if (!f) continue;
      if (h.name.normalize('NFC') === soll) { best = f; genau = true; continue; }
      // ohne den genauen Namen (z. B. Ordner umbenannt): nur Pläne dieses Projekts – dieselbe Regel wie spektron-ordner.js (K1)
      if (!eigen) continue;
      if (!best || f.lastModified > best.lastModified) best = f;
    }
    if (best) {
      const buf = await best.arrayBuffer();
      plan = { name: best.name, t: best.lastModified, sha: await sha256(buf) };
      // Einstellungen der Ergebniskarte wie ResultKit planEinstellungen(): Nutzung und in PlanKit angepasste VdS-Skalen (nur die Schlüssel)
      try {
        const pj = JSON.parse(new TextDecoder().decode(buf)), r = pj?.results;
        // o11: Plannamen wie PlanKit floorName – nur bei mehr als einem Plan steht der Name im Export („Probenplan <Ordner> - <Plan>.pdf“)
        if (pj && typeof pj === 'object') planNamen = { frueher, geschosse: Array.isArray(pj.sheets) && pj.sheets.length > 1 ? pj.sheets.map(x => String((x && x.name) || '')).filter(Boolean) : [] };
        if (r && typeof r === 'object') planSkalen = { usage: r.usage === 'residential' || r.usage === 'industrial' ? r.usage : '',
          vds: r.vds && typeof r.vds === 'object' && !Array.isArray(r.vds) ? Object.keys(r.vds).filter(k => typeof k === 'string' && k.length <= 330).slice(0, 100) : [] };
      } catch (e) { /* Plan nicht lesbar */ }
    }
  }
  // FotoKit-Daten frisch: dort steht, welche Bilddoku zuletzt erstellt wurde und wann sich ihre Inhalte geändert haben
  const of = await SO.ort(dir, 'fotokit').catch(() => ({}));
  const rf = of.dir ? await leseJson(of.dir, '_Bildumbenenner.json').catch(() => null) : null;
  const vorhanden = new Set();
  for (const x of S.form.anlagenExtra || []) if (x && await pfadDa(dir, x.pfad)) vorhanden.add(x.pfad);
  // ab 1.28.0 (Stufe 4, B9/B10): mit Mitteilungs-Ebene Bilddoku, Plan, Ergebniskarte und Anlage Probenahme je Termin der Mitteilung – mit den
  // Bausteinen der Projektzentrale (mitteilungen.js), damit beide dieselbe Liste rechnen. Ohne Ebene sucht erkennen() wie bis 1.27.0.
  const labor = S.mt ? (await laborDateien(dir).catch(() => [])).filter(d => /\.pdf$/i.test(d.name)).map(d => ({ name: d.name, t: d.t })) : [];
  if (lauf !== S.anlagenLauf || dir !== S.dir) return;
  if (rf && rf.data) {
    if (V.stabil(rf.data.bilder || {}) !== V.stabil((S.fk && S.fk.bilder) || {})) S.thumbs = {};   // in FotoKit gedreht, umbenannt …: Vorschaubilder neu
    S.fk = rf.data; fotoListeBauen();
  }
  S.planSkalen = planSkalen;
  let wahl = null; S.anlagenMt = null;
  if (S.mt && BM) {
    const lage = BM.lageVon(S.lk && LAU ? LAU.lesen(S.lk) : null, S.erg, S.ergStand);
    const e = { pj: S.pj, fotos, plaene, labor, fk: S.fk, bk: (S.zustand && S.zustand.berichte) || [], plan, ordnerName: dir.name, projektNr: S.ordner && S.ordner.nr, lage, mitteilungen, protokoll, bilder, bilderAlle, projekt: S.pj };
    const r = BM.anlagenWahl(S.mt, e, BerichtAnlagen);
    wahl = r.wahl; S.anlagenMt = { hinweise: r.hinweise };
  }
  S.anlagen = BerichtAnlagen.erkennen({ ordnerName: dir.name, projektNr: S.ordner && S.ordner.nr, fotos, plaene, mitteilungen, protokoll, fk: S.fk, plan, planNamen, bilder, projekt: S.pj, ...(wahl ? { wahl } : {}) });
  // Raumbuch und Wandansichten haben keinen Termin (PlanKit T9): bei mehreren Ortsterminen sagen, dass sie alle Proben zeigen
  if (S.anlagenMt && (S.anlagen.raumbuch || S.anlagen.wandansichten) && globalThis.Mitteilungen.termine(S.pj).filter(t => t.datum).length > 1)
    S.anlagenMt.hinweise.push(`${[S.anlagen.raumbuch && 'Raumbuch', S.anlagen.wandansichten && 'Wandansichten'].filter(Boolean).join(' und ')} aus PlanKit ${S.anlagen.raumbuch && S.anlagen.wandansichten ? 'enthalten' : 'enthält'} Proben aller Ortstermine – nur anhaken, wenn das für diese Mitteilung passt.`);
  S.anlagenVorhanden = vorhanden;
}
async function anlageHinzufuegen() {
  if (!S.dir || !window.showOpenFilePicker) return;
  let hs; try { hs = await window.showOpenFilePicker({ multiple: true, startIn: S.dir, id: 'berichtkit-anlage' }); } catch (e) { return; }
  const neu = [...(S.form.anlagenExtra || [])], ausserhalb = [];
  for (const h of hs) {
    const pfad = await S.dir.resolve(h).catch(() => null);
    if (!pfad || !pfad.length) { ausserhalb.push(h.name); continue; }
    const p = pfad.join('/'); if (neu.some(x => x.pfad === p)) continue;
    neu.push({ pfad: p, bezeichnung: h.name.replace(/\.[^.]+$/, '') });
    S.anlagenVorhanden = new Set([...(S.anlagenVorhanden || []), p]);
  }
  if (ausserhalb.length) await melden('Nicht im Projektordner', `Bitte zuerst in den Projektordner kopieren (z. B. nach „Mitteilungen“):\n${ausserhalb.join('\n')}`);
  setze('anlagenExtra', neu);
}
/** Person zu einem Namen aus dem Feldbogen – nur bei genauem Treffer (Name, Kürzel; Leerraum und Groß-/Kleinschreibung egal).
    LabelKit schlägt die Namen der Mitarbeiterliste vor; ungefähre Treffer wären geraten. */
function personFinden(text) {
  const n = v => String(v || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(), t = n(text); if (!t) return '';
  const p = S.mitarbeiter.find(x => [x.ordnerKuerzel, x.appKuerzel, x.name, ((S.cfg.personen || {})[x.ordnerKuerzel] || {}).name].some(v => n(v) === t));
  return p ? p.ordnerKuerzel : '';
}
const rolle = k => ((S.cfg.personen || {})[k] || {}).rolle === 'mt' ? 'mt' : 'sv';
async function naechsteMitteilung() {
  const m = await SO.unter(S.dir, ['Mitteilungen']).catch(() => null), namen = [];
  if (m) for await (const h of m.values()) if (h.kind === 'file') namen.push(h.name);
  return V.naechsteNr(namen);
}
/** Word-Dateien in „Mitteilungen“ mit Dateizeit (ab 1.28.0, für die Liste der Mitteilungen wie in der Projektzentrale) */
async function mitteilungenListe() {
  const m = await SO.unter(S.dir, ['Mitteilungen']).catch(() => null);
  return dateienIn(m, /\.docx$/i);
}
/* ---------- Bericht je Mitteilung (ab 1.28.0, Stufe 4) ---------- */
const BUERO_UNLESBAR = 'Büroaufgaben gerade nicht lesbar – ob eine Mitteilung schon beim Büro ist, weiß BerichtKit nicht. Vor dem Speichern in der Projektzentrale prüfen.';
const mtKey = () => 'berichtkit:mitteilung:' + ((S.ordner && (S.ordner.nr || S.ordner.name)) || '');
/** Welche Mitteilung? (B1) Nur mit Mitteilungs-Ebene (_Projekt.json „weitereMitteilungen“); sonst bleibt S.mt null – alles wie bis 1.27.0. */
async function mitteilungBestimmen() {
  const dir = S.dir; S.mt = null; S.mtHinweise = [];
  const word = await mitteilungenListe().catch(() => []);
  if (S.dir !== dir) return;
  S.mtWord = word;
  if (!BM || !BM.ebene(S.pj)) { const h = BM ? BM.bestandHinweis(S.pj, word) : ''; if (h) S.mtHinweise.push(h); return; }
  // noch kein Büro-Ordner = keine Aufgaben; nur ein Lesefehler ist „nicht lesbar“ (Codex #41, Runde 27)
  const buero = await bueroLesen().then(b => b || { aufgaben: [], vermerke: [] }).catch(() => null);
  if (S.dir !== dir) return;
  let gemerkt = ''; try { gemerkt = localStorage.getItem(mtKey()) || ''; } catch (e) { /* leer */ }
  const mt = BM.bestimmen({ pj: S.pj, link: S.mtLink, gemerkt, word, aufgaben: buero ? BM.aufgabenFuerListe(buero.aufgaben, buero.vermerke) : [], berichte: S.zustand.berichte });
  if (!mt) return;
  S.mt = mt; S.mtHinweise.push(...mt.hinweise);
  if (!buero) S.mtHinweise.push(BUERO_UNLESBAR);
  if (mt.quelle === 'link') try { localStorage.setItem(mtKey(), mt.id); } catch (e) { /* voll/gesperrt */ }
  MITTEILUNG_URL.setzen(mt.id);   // Neu laden bleibt bei dieser Mitteilung
}
/** Kennung der Mitteilungs-Ebene in _Projekt.json – ändert sie sich beim Neu-Lesen, wird das Projekt neu geöffnet */
const mtSignatur = pj => BM && BM.ebene(pj) ? JSON.stringify([globalThis.Mitteilungen.eintraege(pj), globalThis.Mitteilungen.termine(pj)]) : '';
/** Kachel „Für welche Mitteilung?“: gewählt wird im Browser je Projekt gemerkt; das Projekt öffnet neu für diese Mitteilung */
async function mitteilungWaehlen(id) {
  if (!S.dir || !S.mt || S.laedt || id === S.mt.id) return;
  try { localStorage.setItem(mtKey(), id); } catch (e) { /* voll/gesperrt */ }
  MITTEILUNG_URL.setzen(id);
  await oeffnen(S.dir);
}
/** Filter der Proben und Prüfberichte für die gewählte Mitteilung (B2–B4) – null ohne Ebene bzw. mit einem Laborauftrag (dieselben Objekte) */
const mtFilter = () => S.mt && BM ? BM.filter({ pj: S.pj, lk: S.lk, erg: S.erg, ergStand: S.ergStand, mt: S.mt }) : null;
/** Sperre B11: die Mitteilung ist schon beim Büro (oder versandt) – nur Entwurf, Änderungen über „Zurückholen“ in der Projektzentrale */
function mtBueroSperre() {
  const mt = S.mt; if (!mt || !mt.fest) return [];
  const am = mt.aufgabe && Date.parse(mt.aufgabe.erstellt) ? ` (übergeben am ${tagDE(Date.parse(mt.aufgabe.erstellt))})` : '';
  return [`Die ${mt.nr}. Mitteilung ist schon beim Büro${am} – hier nur „Entwurf herunterladen“. Ändern geht über „Zurückholen“ in der Projektzentrale.`];
}
/** Bereinigen der eigenen Angaben (bericht-vorgaben.js formBereinigen) mit Mitteilungs-Ebene: „form“ gehört zur 1. Mitteilung, die Angaben
    einer weiteren unter form.jeMitteilung.<Kennung> werden mit ihrer eigenen Nummer bereinigt – nie die Angaben einer anderen Mitteilung. */
function mtBereinigen(roh, alt) {
  const mt = S.mt, ctx = bereinigenCtx(alt, S.zustand.berichte);
  if (!mt) return V.formBereinigen(roh, ctx);
  // Je Mitteilung nur mit ihren eigenen gespeicherten Berichten – zwei Mitteilungen dürfen dasselbe Berichtsdatum tragen (Review 7, Codex #41)
  const erste = mt.l.mitteilungen.filter(x => x.eintrag).sort((a, b) => a.eintrag.nr - b.eintrag.nr)[0], ersteNr = erste ? erste.eintrag.nr : 1;
  const nurVon = (id, nr) => (S.zustand.berichte || []).filter(b => b && (b.mitteilungId ? b.mitteilungId === id : +b.mitteilung === nr));
  const r = V.formBereinigen(roh, { ...ctx, naechste: ersteNr, berichte: nurVon(erste ? erste.eintrag.id : '', ersteNr) });
  const JK = BM.JE_KEY, je = !mt.erste && r.form[JK] && typeof r.form[JK] === 'object' ? r.form[JK][mt.id] : null;
  if (je && typeof je === 'object') {
    const r2 = V.formBereinigen(je, { ...ctx, alt: false, naechste: mt.nr, berichte: nurVon(mt.id, mt.nr) });
    r.form = { ...r.form, [JK]: { ...r.form[JK], [mt.id]: r2.form } };
    r.entfernt.push(...r2.entfernt.map(k => [JK, mt.id, k].join('\u0000'))); r.hinweise.push(...r2.hinweise);
  }
  return r;
}
/** Zeile „Für welche Mitteilung?“ (nur mit Ebene) und Bezug darunter */
function mtZeigen() {
  const mt = S.mt, zeile = $('zeileMitteilung'); if (!zeile) return;
  zeile.hidden = !mt; if (!mt) return;
  const html = mt.kacheln.map(k => `<button type="button" class="sp-kachel flach" data-mt="${esc(k.id)}" aria-pressed="${k.id === mt.id}" title="${esc(`${k.nr}. Mitteilung · ${k.zustand}${k.bezug ? ' · ' + k.bezug : ''}`)}"><span>${esc(k.nr)}. Mitteilung</span><small>${esc(k.zustand)}</small></button>`).join('');
  if ($('wahlMt').innerHTML !== html) $('wahlMt').innerHTML = html;
  const lkL = S.lk && LAU ? LAU.lesen(S.lk) : null, t = BM.bezugText(mt, S.pj, lkL);
  if ($('wahlMtNotiz').textContent !== t) $('wahlMtNotiz').textContent = t;
}
/** Vorgaben – bei jedem Öffnen neu berechnet, nie in _BerichtKit.json geschrieben (S.naechste bleibt bis zum nächsten Öffnen). */
function vorgabenBerechnen() {
  const P = T.projektSicht(S.pj, S.ordner);
  const pn = (S.feldbogen && S.feldbogen.kuerzel) || P.zustaendig;
  // Unterschrift: Zuständiger, wenn Sachverständige(r) – sonst erste(r) SV der Liste, als Annahme sichtbar (bericht-gemeinsam.js svVorschlag)
  const svV = T.svVorschlag(S.cfg, S.mitarbeiter, P.zustaendig);
  return { art: S.art, datum: heute(), mitteilung: S.mt ? S.mt.nr : S.naechste, variante: 'eigen', eingangsdatum: '', auftragsdatum: P.auftragsdatum,
    agSatz: T.mitArtikel(T.zeilen(P.ag)[0] || '').text, probenehmer: pn, sv: svV.kuerzel, svVorschlag: svV, mt: pn && rolle(pn) === 'mt' ? pn : '', labor: S.cfg.labor || '', einbau: 'unbekannt',
    aus: {}, kmf: {}, who: {}, ki: {}, foto: {},
    // Brand-Seite: eigene Angaben stehen in form.brand (in _BerichtKit.json unter „brand“), je Feld gemerkt wie die Probenangaben
    brand: T.brandVorgabe(S.pj) };
}
/** Formular = Vorgaben + eigene Angaben; die Brand-Seite feldweise (eigene Angaben nur für die geänderten Felder) */
const formNeu = () => {
  // ab 1.28.0: Sicht auf die eigenen Angaben der gewählten Mitteilung (B5) – ohne Mitteilungs-Ebene genau die Datei
  const ei = BM ? BM.sicht(S.eigen, S.mt) : S.eigen;
  const eb = ei.brand && typeof ei.brand === 'object' ? ei.brand : {};
  S.form = { ...S.vorgabe, ...ei, brand: { ...S.vorgabe.brand, ...eb, umfang: { ...((S.vorgabe.brand || {}).umfang || {}), ...(eb.umfang || {}) } } };
};
/** Projektdaten oder Einstellungen neu: Vorgaben neu, eigene Angaben bleiben. */
function vorgabenNeu() { S.vorgabe = vorgabenBerechnen(); formNeu(); }
const bereinigenCtx = (alt, berichte) => ({ vorgabe: S.vorgabe, naechste: S.naechste, heute: heute(), alt, berichte: berichte || [] });
async function formStart(veraltet = () => false) {
  const key = 'berichtkit:form:' + (S.ordner.nr || S.ordner.name);
  let lokal = null; try { lokal = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { /* leer */ }
  S.naechste = await naechsteMitteilung();
  S.vorgabe = vorgabenBerechnen();
  S.formKey = key; S.zustand = { text: null, geplant: 0, pruef: 0, berichte: [], entwuerfe: [], offen: new Set(), nachtrag: [] };
  let lesefehler = false;
  const geteilt = await zustandLesen().catch(e => { lesefehler = true; S.quellen.push({ ok: false, text: 'Angaben zum Bericht nicht lesbar: ' + (e && e.message || e) }); return null; });
  if (veraltet()) return;   // ab hier gelten Berichtsart und Mitteilung aus der Adresse – die gehört schon zum nächsten Projekt
  unlesbarZeigen();
  /* m3 (Audit): Projekt am früheren Ort (vor 26.0560, nie übernommen) und noch keine _BerichtKit.json – beim bloßen Öffnen nichts
     anlegen (auch nicht „Mitteilungen“). Berichtsart und frühere Angaben bleiben in diesem Browser, bis die Datei ohnehin entsteht
     (gespeicherter Bericht oder eigene Eingabe). */
  S.zustand.nurLokal = !geteilt && !lesefehler && S.zustand.ortWo === 'alt';
  const lokalArt = S.zustand.nurLokal && lokal && typeof lokal.art === 'string' ? lokal.art : '';
  if (lokalArt) S.zustand.artLokal = lokalArt;
  // Berichtsart: Adresse → gemerkt → Proben → Asbest; steht danach immer in der Adresse, gemerkt nur bei ausdrücklicher Wahl
  // &auto=1 (Leiste, Neu laden nach automatischer Wahl): wie ohne Angabe – so überschreibt ein alter Link nichts, was ein Kollege gemerkt hat
  const w = V.artWaehlen({ adresse: ART_URL.auto() ? '' : ART_URL.lesen(), datei: geteilt ? geteilt.datei : lokalArt ? { art: lokalArt } : null, lk: S.lk });
  S.art = w.art; S.artWahl = { ...w, lokal: !!lokalArt && w.quelle === 'gemerkt' };
  // ab jetzt gemerkt bzw. automatisch: Neu laden wählt wieder nach der Regel. M2: nicht gemerkter Asbestbericht (Brand-Proben) behält
  // art=asbest ohne auto – Neu laden bleibt beim Asbestbericht, Leiste und „Jetzt dran“ entscheiden weiter nach den Proben.
  ART_URL.setzen(w.art, !w.rueckfrage);
  await mitteilungBestimmen();   // ab 1.28.0 (B1): welche Mitteilung – ohne Mitteilungs-Ebene nichts
  S.vorgabe = vorgabenBerechnen();
  const artMerken = w.merken && w.art !== (S.zustand.art || S.zustand.artLokal);
  if (geteilt) S.quellen.push({ ok: true, text: 'Angaben zum Bericht aus dem Projektordner' + (geteilt.von ? ` (zuletzt ${geteilt.von})` : '') });
  // Eigene Angaben: aus dem Projektordner, sonst aus diesem Browser. Bis 1.6.1 stand dort das ganze Formular (alt) – siehe bericht-vorgaben.js.
  const lokalNeu = !!(lokal && lokal.v === 2 && lokal.form && typeof lokal.form === 'object');
  const roh = geteilt ? geteilt.form : lokalNeu ? lokal.form : (lokal && typeof lokal === 'object' ? lokal : {});
  const r = mtBereinigen(roh, geteilt ? geteilt.alt : !lokalNeu);
  S.eigen = r.form; formNeu();
  // Ausdrücklich gewählte Berichtsart sofort schreiben (nicht erst nach 900 ms – das Fenster könnte gleich wieder zugehen)
  if (artMerken) artMerkenJetzt(w.art);
  for (const h of r.hinweise) S.meldungen.push(h);
  // K5 (Review 5): mit mehreren Mitteilungen und zuletzt von BerichtKit vor 1.28.0 gespeichert – dort galten alle Eingaben fürs ganze Projekt,
  // Eingaben für eine weitere Mitteilung stehen dann bei der 1. Mitteilung
  const mitVon = geteilt && geteilt.datei ? /^BerichtKit (\d+)\.(\d+)\./.exec(String(geteilt.datei.geaendertMit || '')) : null;
  if (S.mt && mitVon && (+mitVon[1] < 1 || (+mitVon[1] === 1 && +mitVon[2] < 28)) && S.mt.l.mitteilungen.filter(x => x.eintrag).length > 1)
    S.meldungen.push(`Die Angaben zum Bericht wurden zuletzt mit ${geteilt.datei.geaendertMit}${geteilt.von ? ` (${geteilt.von})` : ''} gespeichert – dort galten sie fürs ganze Projekt. Was damit für eine weitere Mitteilung eingegeben wurde, steht jetzt bei der 1. Mitteilung – bitte prüfen. Alle BerichtKit-Fenster einmal neu laden.`);
  if (geteilt) {
    // Weggefallenes auch aus der Datei nehmen; eine Datei ohne Kennzeichen „nurEigene“ einmal neu schreiben
    for (const k of r.entfernt) S.zustand.offen.add(k);
    formLokal(); if (r.entfernt.length || geteilt.alt) zustandPlanen();
  } else if (Object.keys(S.eigen).length && !S.zustand.nurLokal && !S.zustand.unlesbar) {
    // frühere Angaben aus diesem Browser einmal in den Projektordner übernehmen. Mit Mitteilungs-Ebene liegt S.eigen schon in der Form der Datei
    // (form + jeMitteilung) – so übernehmen, nicht über die Sicht der gewählten Mitteilung (die enthielte jeMitteilung nicht; Review 4)
    if (S.mt) { for (const k of Object.keys(S.eigen)) S.zustand.offen.add(k); formLokal(); zustandPlanen(); }
    else formMerken(...Object.keys(S.eigen));
  }
  else formLokal();   // m3/M7: bleiben in diesem Browser (früherer Ort ohne Datei, Datei nicht lesbar)
}
/** Berichtsart ausdrücklich merken (Adresse, bestätigte Rückfrage M2): in _BerichtKit.json – am früheren Ort ohne Datei nur im Browser (m3) */
function artMerkenJetzt(art) {
  const z = S.zustand; if (!z || !art) return;
  if (z.nurLokal) { z.artLokal = art; formLokal(); }
  else { z.artNeu = art; zustandSchreiben().catch(e => fehler('Berichtsart nicht gemerkt: ' + (e && e.message || e))); }
  if (S.artWahl) S.artWahl = { ...S.artWahl, merken: true, rueckfrage: false };
}
/* ---------- Angaben zum Bericht – gemeinsam im Projektordner (Bereich „berichtkit“ in spektron-ordner.js) ----------
   { format:'spektron-bericht', version:1, nurEigene:true, projekt, form:{…}, berichte:[{datei, am, von, mitteilung, datum, …}], entwuerfe?, geaendert, geaendertVon, geaendertMit }
   entwuerfe (ab 1.38.0): mit Lücken gespeicherte Berichte, Felder wie berichte[] – datei = der fertige Name, entwurf = „…_ENTWURF.docx“.
   Getrennt von berichte[], damit Spektron-Leiste und Mitteilungsnummer sie nicht als fertigen Bericht zählen; „Entwurf ist fertig“ in der
   Projektzentrale macht daraus einen Eintrag in berichte[].
   form enthält nur eigene Angaben (selbst geändert) – Vorgaben wie heutiges Datum und nächste Mitteilung werden bei jedem Öffnen neu
   berechnet. Dateien ohne „nurEigene“ (bis 1.6.1, oder von einem Rechner mit alter Fassung) werden beim Lesen bereinigt (bericht-vorgaben.js).
   Mehrere Rechner, ein Projektordner – ohne Sperre über Rechner hinweg. Darum:
   1. Jede eigene Änderung wird als „offen“ vermerkt (Feld, bei Probenangaben Feld + Probe).
   2. Schreiben: frisch lesen, nur die offenen Felder über den Stand der Datei legen (Änderungen der Kollegen bleiben), schreiben, zurücklesen.
   3. Kurz danach noch einmal lesen: Steht der eigene Stand noch da, sind die Felder erledigt. Hat ein Kollege in der Zwischenzeit
      geschrieben und dabei eigene Felder überdeckt, werden sie erneut darübergelegt. So geht keine Änderung verloren;
      gleichzeitig dasselbe Feld geändert → die zuletzt gespeicherte Eingabe gilt, und es wird gemeldet. */
const ZUSTAND_DATEI = '_BerichtKit.json';
const ich = () => { try { return (localStorage.getItem('spektron-ich') || '').trim(); } catch (e) { return ''; } };
const json = v => JSON.stringify(v === undefined ? null : v);
function zustandAus(text) {
  const d = JSON.parse(text);
  if (!d || d.format !== 'spektron-bericht' || d.version !== 1 || typeof d.form !== 'object') throw new Error(`${ZUSTAND_DATEI} hat ein unbekanntes Format.`);
  return d;
}
/** Datei einer neueren BerichtKit-Fassung (format stimmt, version > 1): bleibt unberührt, wie bisher – kein „Neu anlegen“ */
const neuereFassung = text => { try { const d = JSON.parse(text); return !!d && d.format === 'spektron-bericht' && typeof d.version === 'number' && d.version > 1; } catch (e) { return false; } };
/** M7 (Audit): Datei da, aber nicht lesbar (abgeschnitten, Sync-Konflikt, von Hand bearbeitet, Lesefehler) → nie schreiben, bis
    „Neu anlegen“ den Inhalt als _BerichtKit.unlesbar.json aufbewahrt hat */
function unlesbarSetzen(z, e) {
  if (!z || z.unlesbar) return;
  z.unlesbar = { grund: String(e && e.message || e) };
  if (S.zustand === z) { unlesbarZeigen(); if (!S.laedt) render(); }
}
async function zustandLesen() {
  const o = await SO.ort(S.dir, 'berichtkit'), z = S.zustand;
  z.ortWo = o.wo;
  if (!o.dir) return null;
  let r; try { r = await leseJson(o.dir, ZUSTAND_DATEI); } catch (e) { unlesbarSetzen(z, e); throw e; }
  if (!r) return null;
  let d; try { d = zustandAus(r.text); } catch (e) {
    if (neuereFassung(r.text)) throw new Error(`${ZUSTAND_DATEI} stammt von einer neueren BerichtKit-Fassung – bleibt unverändert. BerichtKit neu laden (alle Tabs schließen).`);
    unlesbarSetzen(z, e); throw e;
  }
  S.zustand.text = r.text; S.zustand.berichte = Array.isArray(d.berichte) ? d.berichte : []; S.zustand.entwuerfe = Array.isArray(d.entwuerfe) ? d.entwuerfe : [];
  S.zustand.art = typeof d.art === 'string' ? d.art : '';
  return { form: d.form, von: d.geaendertVon || '', alt: d.nurEigene !== true, datei: d };
}
/** Formular-Teil einer gelesenen Datei: nur eigene Angaben – ältere Dateien (ganzes Formular) bereinigt */
const dateiForm = d => d.nurEigene === true ? d.form : V.formBereinigen(d.form, bereinigenCtx(true, Array.isArray(d.berichte) ? d.berichte : [])).form;
/** Wert unter einem Pfad („brand\u0000gb“; ab 1.28.0 beliebig tief, z. B. „jeMitteilung\u0000m2\u0000brand\u0000gb“ – K6) */
function pfadWert(form, pfad) { let v = form; for (const k of (Array.isArray(pfad) ? pfad : pfad.split('\u0000'))) { if (!v || typeof v !== 'object') return undefined; v = v[k]; } return v; }
/** In ziel (Kopie) die Werte aus quelle übertragen: paare = [[Pfad im Ziel, Pfad in der Quelle]]; fehlt der Wert in der Quelle, wird er im Ziel
    gelöscht. Die Ebenen auf dem Weg werden als Kopie angelegt (wie bis 1.27.0 bei zwei Stufen) – so ersetzt ein Fenster nie die ganzen
    Angaben einer Mitteilung des anderen, sondern nur das geänderte Feld. */
function uebertragen(ziel, quelle, paare) {
  const r = JSON.parse(JSON.stringify(ziel || {}));
  for (const [zp, qp] of paare) {
    const z = zp.split('\u0000'), wert = pfadWert(quelle, qp);
    let o = r;
    for (const k of z.slice(0, -1)) o = o[k] = { ...(o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? o[k] : {}) };
    if (wert === undefined) delete o[z[z.length - 1]]; else o[z[z.length - 1]] = wert;
  }
  return r;
}
/** Stand der Datei + eigene offene Felder */
const mischen = (fremd, eigen, offen) => uebertragen(fremd, eigen, [...offen].map(p => [p, p]));
/** Pfad einer Formular-Angabe in der Datei (ab 1.28.0, B5: Angaben einer weiteren Mitteilung unter form.jeMitteilung.<Kennung>) */
const dateiPfad = p => (BM ? BM.dateiPfad(p, S.mt) : p).join('\u0000');
/** Vermerke zu Entwürfen: je Entwurfsdatei der neueste (bei gleicher Zeit der erste) */
const entwuerfeVereinen = (a, b) => [...a, ...b].filter(x => x && x.entwurf).filter((x, i, l) => !l.some((y, j) => y.entwurf === x.entwurf
  && (String(y.am || '') > String(x.am || '') || (String(y.am || '') === String(x.am || '') && j < i)))).slice(-50);
/** Entwürfe der Datei und die hier gemerkten – hat ein Kollege aus einem älteren Stand geschrieben, fehlen sie dort (Review #59).
    Nicht zurück kommt, was inzwischen fertig ist: dazu steht in berichte[] ein Eintrag zum fertigen Namen, der gleich alt („Entwurf ist fertig“ behält am) oder neuer ist. */
const entwuerfeBehalten = (d, gemerkt, berichte) => entwuerfeVereinen(d && Array.isArray(d.entwuerfe) ? d.entwuerfe : [],
  gemerkt.filter(e => e && !berichte.some(b => b && b.datei === e.datei && String(b.am || '') >= String(e.am || ''))));
const berichteVereinen = (a, b) => [...a, ...b].filter((x, i, l) => x && l.findIndex(y => y && y.datei === x.datei && y.am === x.am) === i).slice(-50);
/** Eigene Änderung merken (Feldnamen; Probenangaben als [Feld, Probe]): Wert aus dem Formular in die eigenen Angaben, Speichern planen */
function formMerken(...pfade) {
  const paare = pfade.map(p => Array.isArray(p) ? p : [p]).map(p => [dateiPfad(p), p.join('\u0000')]);
  S.statusFest = null;   // eigene Eingabe: Statuszeile wieder normal
  for (const [k] of paare) S.zustand.offen.add(k);
  S.eigen = uebertragen(S.eigen, S.form, paare);
  formLokal(); zustandPlanen();
}
/** Eigene Angabe aufgeben – das Feld folgt wieder der Vorgabe (auch in der Datei) */
function eigenWeg(...keys) {
  for (const k of keys) { const d = dateiPfad([k]); S.eigen = uebertragen(S.eigen, {}, [[d, d]]); S.zustand.offen.add(d); }
  formNeu(); formLokal(); zustandPlanen();
}
function zustandPlanen() { clearTimeout(S.zustand.geplant); S.zustand.geplant = setTimeout(() => zustandSchreiben().catch(e => fehler('Angaben zum Bericht nicht gespeichert: ' + (e && e.message || e))), 900); }
async function zustandSchreiben(bericht) {
  const dir = S.dir, z = S.zustand; if (!dir || !z) return;
  clearTimeout(z.geplant);
  // M7: nicht lesbare Datei wird nie überschrieben – ein gespeicherter Bericht wird nach „Neu anlegen“ nachgetragen
  if (z.unlesbar) { if (bericht) z.nachtrag.push(bericht); return { unlesbar: true }; }
  const lauf = async () => {
    const o = await SO.ort(dir, 'berichtkit', { anlegen: true });
    if (!o.dir) throw new Error('Ablageort nicht verfügbar.');
    let jetzt; try { jetzt = await leseJson(o.dir, ZUSTAND_DATEI); } catch (e) { unlesbarSetzen(z, e); if (bericht) z.nachtrag.push(bericht); throw new Error(`${ZUSTAND_DATEI} ist nicht lesbar – nicht überschrieben.`); }
    let datei = null;
    if (jetzt) try { datei = zustandAus(jetzt.text); } catch (e) { if (!neuereFassung(jetzt.text)) { unlesbarSetzen(z, e); if (bericht) z.nachtrag.push(bericht); } throw e; }
    const fremd = !!jetzt && jetzt.text !== z.text;
    const offen = [...z.offen], form = mischen(datei ? dateiForm(datei) : S.eigen, S.eigen, offen);
    const berichte = berichteVereinen(datei && Array.isArray(datei.berichte) ? datei.berichte : [], [...z.berichte, ...(bericht && !bericht.entwurf ? [bericht] : [])]);
    const entwuerfe = entwuerfeVereinen(entwuerfeBehalten(datei, z.entwuerfe, berichte), bericht ? [bericht] : []);
    // Gemerkte Berichtsart: eigene Wahl (Adresse, Umschalten, Speichern) geht vor, sonst bleibt, was in der Datei steht;
    // m3: eine nur im Browser gemerkte Art kommt mit, sobald die Datei ohnehin geschrieben wird
    const artNeu = bericht && bericht.art ? bericht.art : z.artNeu || (!datei && z.artLokal) || '', art = artNeu || (datei && typeof datei.art === 'string' ? datei.art : '') || z.art || '';
    const daten = { format: 'spektron-bericht', version: 1, nurEigene: true, hinweis: 'Angaben von BerichtKit zum Bericht dieses Projekts (nur selbst geänderte Felder) – nicht von Hand bearbeiten.',
      projekt: S.ordner.nr || '', ...(art ? { art } : {}), form, berichte, ...(entwuerfe.length ? { entwuerfe } : {}), geaendert: new Date().toISOString(), geaendertVon: ich(), geaendertMit: 'BerichtKit ' + APP_VERSION };
    const text = JSON.stringify(daten, null, 1);
    const fh = await o.dir.getFileHandle(ZUSTAND_DATEI, { create: true }), w = await fh.createWritable(); await w.write(text); await w.close();
    if (await (await fh.getFile()).text() !== text) throw new Error('Zurücklesen stimmt nicht.');
    if (S.zustand === z) fehlerErledigt(FEHLER_ANGABEN);
    const artAlt = z.art; z.text = text; z.berichte = berichte; z.entwuerfe = entwuerfe;
    if (!artNeu && datei) artVonKollege(z, datei); else z.art = art;   // ohne eigene Wahl: was ein Kollege gemerkt hat, wird gemeldet
    if (z.artNeu === artNeu) z.artNeu = '';
    if (z.nurLokal || z.artLokal) { z.nurLokal = false; z.artLokal = ''; if (S.zustand === z) formLokal(); }   // jetzt im Projektordner
    if (z.art !== artAlt && !bericht && window.MosaikLeiste) MosaikLeiste.aktualisieren();   // Leiste: „BerichtKit · <Art>“
    const geschrieben = new Map(offen.map(p => [p, json(pfadWert(form, p))]));
    if (S.zustand === z && fremd && !V.gleich(form, S.eigen)) {   // Änderungen eines Kollegen sind jetzt auch hier
      S.eigen = mischen(form, S.eigen, [...z.offen]); formNeu(); formLokal(); render();   // während des Schreibens Getipptes bleibt
      $('status').textContent = `Angaben von ${datei.geaendertVon || 'einem Kollegen'} übernommen – Ihre Änderungen sind erhalten.`;
    }
    clearTimeout(z.pruef); z.pruef = setTimeout(() => zustandPruefen(dir, z, geschrieben).catch(() => {}), 2500);
  };
  return navigator.locks ? navigator.locks.request('berichtkit:projekt:' + dir.name, lauf) : lauf();
}
/** Nach dem Schreiben: steht der eigene Stand noch in der Datei? Sonst eigene Felder erneut darüberlegen. */
async function zustandPruefen(dir, z, geschrieben) {
  if (S.zustand !== z) return;
  const o = await SO.ort(dir, 'berichtkit'); if (!o.dir) return;
  const jetzt = await leseJson(o.dir, ZUSTAND_DATEI).catch(() => null); if (!jetzt) return;
  const d = zustandAus(jetzt.text), ueberdeckt = [];
  for (const [p, wert] of geschrieben) {
    if (json(pfadWert(d.form, p)) === wert) { if (json(pfadWert(S.eigen, p)) === wert) z.offen.delete(p); }   // steht da und lokal unverändert: erledigt
    else ueberdeckt.push(p);
  }
  if (jetzt.text !== z.text && S.zustand === z) {
    if (ueberdeckt.length) { $('status').textContent = 'Ein Kollege hat gleichzeitig gespeichert – Ihre Änderungen werden erneut gesichert.'; zustandPlanen(); }
    else { z.text = jetzt.text; z.berichte = berichteVereinen(Array.isArray(d.berichte) ? d.berichte : [], z.berichte); z.entwuerfe = entwuerfeBehalten(d, z.entwuerfe, z.berichte); artVonKollege(z, d);
      if (z.entwuerfe.some(e => !(d.entwuerfe || []).some(x => x && x.entwurf === e.entwurf && x.am === e.am))) zustandPlanen();   // eigener Vermerk fehlt dort: nachtragen
      const form = mischen(dateiForm(d), S.eigen, [...z.offen]); if (!V.gleich(form, S.eigen)) { S.eigen = form; formNeu(); formLokal(); render(); } }
  }
}
/** Ein Kollege hat in der Zwischenzeit eine andere Berichtsart gemerkt: nicht still überdecken, sondern melden */
function artVonKollege(z, d) {
  if (typeof d.art !== 'string' || z.artNeu || d.art === z.art) return;
  z.art = d.art;
  if (d.art && d.art !== S.art && S.zustand === z) {
    meldung(`${d.geaendertVon || 'Ein Kollege'} hat für dieses Projekt den ${ART_NAME(d.art)} gemerkt – hier ist der ${ART_NAME(S.art)} offen. Umschalten oben bei „Welcher Bericht?“, sonst gilt beim nächsten Speichern wieder der ${ART_NAME(S.art)}.`);
    if (S.artWahl) S.artWahl = { ...S.artWahl, quelle: 'fremd' };
    titelSetzen(); render();
  }
}
/** Vor dem Projektwechsel: geplantes Speichern sofort ausführen, nichts landet im falschen Projekt. */
async function zustandAbschliessen() {
  const z = S.zustand; if (!z || !S.dir || z.unlesbar) return;
  clearTimeout(z.pruef);
  if (z.offen.size || z.geplant || z.artNeu) { clearTimeout(z.geplant); z.geplant = 0; await zustandSchreiben().catch(e => fehler('Angaben zum Bericht nicht gespeichert: ' + (e && e.message || e))); clearTimeout(z.pruef); }
}
function formLokal() {
  const art = S.zustand && S.zustand.artLokal;   // m3: Berichtsart nur im Browser gemerkt (früherer Ort, noch keine Datei)
  try { localStorage.setItem(S.formKey, JSON.stringify({ v: 2, form: S.eigen, ...(art ? { art } : {}) })); } catch (e) { /* voll/gesperrt */ }
}

/* ---------- M7: _BerichtKit.json nicht lesbar – anzeigen, „Neu anlegen“ mit Kopie _BerichtKit.unlesbar.json ---------- */
const UNLESBAR_KOPIE = '_BerichtKit.unlesbar.json';
function unlesbarZeigen() {
  const el = $('unlesbar'), u = S.zustand && S.zustand.unlesbar; if (!el) return;
  el.hidden = !u;
  if (!u) { el.innerHTML = ''; return; }
  el.innerHTML = `<b>Die Angaben zum Bericht (${esc(ZUSTAND_DATEI)}) lassen sich nicht lesen</b> – vermutlich abgeschnitten oder ein Sync-Konflikt. `
    + 'BerichtKit schreibt die Datei nicht; was du hier eingibst, bleibt vorerst nur in diesem Browser. Gespeicherte Berichte in „Mitteilungen“ sind nicht betroffen.'
    + (S.zustand.nachtrag.length ? ` Noch nicht vermerkt: ${esc(S.zustand.nachtrag.map(b => b.entwurf || b.datei).join(', '))}.` : '')
    + ` <button type="button" class="klein-knopf" id="btnUnlesbarNeu">Neu anlegen …</button>`;
  $('btnUnlesbarNeu').onclick = () => unlesbarNeuAnlegen().catch(e => fehler('Nicht neu angelegt: ' + (e && e.message || e)));
}
const gleicheBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const zeitDE = t => { const d = new Date(t); return `${tagDE(t)}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
async function unlesbarNeuAnlegen() {
  const dir = S.dir, z = S.zustand; if (!dir || !z || !z.unlesbar) return;
  if (!(await erlaubt(dir, true))) throw new Error('Kein Schreibzugriff auf den Projektordner.');
  const o = await SO.ort(dir, 'berichtkit'); if (!o.dir) throw new Error('Ablageort nicht verfügbar.');
  const bytesVon = async (name) => { try { const f = await (await o.dir.getFileHandle(name)).getFile(); return { bytes: new Uint8Array(await f.arrayBuffer()), t: f.lastModified }; } catch (e) { if (e && e.name === 'NotFoundError') return null; throw e; } };
  const vorher = await bytesVon(ZUSTAND_DATEI), kopie = await bytesVon(UNLESBAR_KOPIE);
  const ersetzt = kopie && vorher && !gleicheBytes(kopie.bytes, vorher.bytes);
  const v = await frage({ titel: 'Angaben zum Bericht neu anlegen?',
    text: `Der jetzige Inhalt bleibt als „${UNLESBAR_KOPIE}“ im selben Ordner. Die neue Datei enthält nur, was jetzt im Formular steht – Texte, gemerkte Berichtsart und die Liste gespeicherter Berichte aus der alten Datei nicht.`
      + (ersetzt ? ` Es gibt schon eine „${UNLESBAR_KOPIE}“ vom ${zeitDE(kopie.t)} – sie wird dabei ersetzt.` : ''),
    knoepfe: [{ wert: 'neu', text: 'Neu anlegen', klasse: 'primary' }, { wert: '', text: 'Abbrechen', standard: true }] });
  if (v !== 'neu') return;
  const lauf = async () => {
    const jetzt = await bytesVon(ZUSTAND_DATEI);
    if (jetzt && vorher && !gleicheBytes(jetzt.bytes, vorher.bytes)) throw new Error(`${ZUSTAND_DATEI} hat sich inzwischen geändert – Projekt neu öffnen und noch einmal versuchen.`);
    if (jetzt) {
      try { zustandAus(new TextDecoder().decode(jetzt.bytes)); throw Object.assign(new Error('wieder lesbar'), { lesbar: true }); } catch (e) { if (e.lesbar) throw e; }
      if (!kopie || !gleicheBytes(kopie.bytes, jetzt.bytes)) {
        const kh = await o.dir.getFileHandle(UNLESBAR_KOPIE, { create: true }), kw = await kh.createWritable(); await kw.write(jetzt.bytes); await kw.close();
        if (!gleicheBytes(new Uint8Array(await (await kh.getFile()).arrayBuffer()), jetzt.bytes)) throw new Error(`${UNLESBAR_KOPIE} stimmt nach dem Schreiben nicht – nichts neu angelegt.`);
      }
    }
    const berichte = berichteVereinen([], [...z.berichte, ...z.nachtrag.filter(b => !b.entwurf)]), entwuerfe = entwuerfeVereinen(z.entwuerfe, z.nachtrag);
    const art = z.artNeu || z.artLokal || (S.artWahl && S.artWahl.merken ? S.art : '');
    const daten = { format: 'spektron-bericht', version: 1, nurEigene: true, hinweis: 'Angaben von BerichtKit zum Bericht dieses Projekts (nur selbst geänderte Felder) – nicht von Hand bearbeiten.',
      projekt: S.ordner.nr || '', ...(art ? { art } : {}), form: S.eigen, berichte, ...(entwuerfe.length ? { entwuerfe } : {}), geaendert: new Date().toISOString(), geaendertVon: ich(), geaendertMit: 'BerichtKit ' + APP_VERSION };
    const text = JSON.stringify(daten, null, 1);
    const fh = await o.dir.getFileHandle(ZUSTAND_DATEI, { create: true }), w = await fh.createWritable(); await w.write(text); await w.close();
    if (await (await fh.getFile()).text() !== text) throw new Error('Zurücklesen stimmt nicht.');
    z.text = text; z.berichte = berichte; z.entwuerfe = entwuerfe; z.nachtrag = []; z.art = art; z.artNeu = ''; z.artLokal = ''; z.nurLokal = false; z.unlesbar = null; z.offen.clear();
  };
  try { await (navigator.locks ? navigator.locks.request('berichtkit:projekt:' + dir.name, lauf) : lauf()); }
  catch (e) { if (e && e.lesbar) { meldung(`${ZUSTAND_DATEI} ist inzwischen wieder lesbar – Projekt neu geladen.`); oeffnen(dir); return; } throw e; }
  formLokal(); unlesbarZeigen(); render();
  statusFest(esc(`Angaben zum Bericht neu angelegt – der frühere Inhalt liegt als ${UNLESBAR_KOPIE} daneben.`));
  if (window.MosaikLeiste) MosaikLeiste.aktualisieren();
}
/** Rückfrage mit Knöpfen (dlgFrage); standard = Fokus/Enter, Esc → ''. → Wert des gewählten Knopfs */
function frage({ titel, text, knoepfe }) {
  const d = $('dlgFrage');
  $('frTitel').textContent = titel; $('frText').textContent = text;
  $('frKnoepfe').innerHTML = knoepfe.map((k, i) => `<button value="${esc(k.wert)}" data-i="${i}"${k.klasse ? ` class="${esc(k.klasse)}"` : ''}>${esc(k.text)}</button>`).join('');
  d.returnValue = ''; d.showModal();
  const std = knoepfe.findIndex(k => k.standard); if (std >= 0) $('frKnoepfe').querySelector(`[data-i="${std}"]`).focus();
  return new Promise(res => d.addEventListener('close', () => res(d.returnValue || ''), { once: true }));
}
/** Meldung mit einem Knopf „OK“ (eigener Dialog statt Browser-alert, ab 1.29.1) */
const melden = (titel, text) => frage({ titel, text, knoepfe: [{ wert: 'ok', text: 'OK', klasse: 'primary', standard: true }] });
/** M2 (Audit, Entscheidung 10.11.2026): Asbestbericht, obwohl LabelKit Chlorid-/PAK-/Brandgeruch-Proben hat – eine Rückfrage vor dem
    Speichern/Herunterladen. Bestätigt gilt bis zum nächsten Öffnen oder bis sich die LabelKit-Datei ändert. → true = weiter */
const lkSchluessel = () => (S.lkDatei ? [S.lkDatei.name, S.lkDatei.t, S.lkDatei.sha].join('|') : '-');
async function brandRueckfrage(m, was) {
  if (S.art !== 'asbest' || !m.brandProben || S.asbestBestaetigt === lkSchluessel()) return true;
  const v = await frage({ titel: 'Asbestbericht für ein Brandprojekt?',
    text: `In LabelKit stehen für dieses Projekt ${m.brandProben}. Im Asbestbericht kommen sie nicht vor – er beschreibt nur die Asbestproben. Gehört das Projekt zu einem Brandschaden, ist der Brandbericht richtig.`,
    knoepfe: [{ wert: 'brand', text: 'Zum Brandbericht', klasse: 'primary' }, { wert: 'asbest', text: `Trotzdem Asbestbericht ${was}` }, { wert: '', text: 'Abbrechen', standard: true }] });
  if (v === 'brand') { wahlArtKlick('brand'); return false; }
  if (v !== 'asbest') { statusFest(esc('Nicht ' + (was === 'speichern' ? 'gespeichert.' : 'heruntergeladen.'))); return false; }
  S.asbestBestaetigt = lkSchluessel();
  if (was !== 'speichern') artMerkenJetzt('asbest');   // beim Speichern merkt der gespeicherte Bericht die Art
  ART_URL.setzen('asbest', true); render();
  return true;
}

/* ---------- Modell ---------- */
function modell(ueber) {
  const da = S.anlagenVorhanden, form = { ...S.form, ...(ueber || {}), anlagenExtra: (S.form.anlagenExtra || []).map(x => ({ ...x, fehlt: !!da && !da.has(x.pfad) })) };
  // ab 1.28.0 (Stufe 4): gefiltert wird nur hier (Plan 4.3) – die Berichtsart, „Datum weicht ab“ und der Stand sehen weiter alle Proben (lkAlle).
  // Ohne Mitteilungs-Ebene ist der Filter null: dieselben Objekte und keine weiteren Eingaben wie bis 1.27.0.
  const f = mtFilter(), b13 = !S.mt && BM ? BM.einAuftragHinweis(S.pj, S.lk, S.mtWord) : '';
  const hinweise = [...S.mtHinweise, ...(b13 ? [b13] : []), ...(f ? f.hinweise : []), ...((S.mt && S.anlagenMt && S.anlagenMt.hinweise) || [])];
  const mitteilung = S.mt ? { id: S.mt.id, nr: S.mt.nr, termine: BM.termineDaten(S.mt, S.pj), sperren: [...mtBueroSperre(), ...(S.mt.sperren || []), ...(f ? f.sperren : [])], hinweise }
    : hinweise.length ? { termine: [], sperren: [], hinweise } : undefined;
  return T.bericht({ pj: S.pj, ordner: S.ordner, lk: f ? f.lk : S.lk, erg: f ? f.erg : S.erg, ...(f ? { lkAlle: S.lk, ergAlle: S.erg } : {}), ...(mitteilung ? { mitteilung } : {}),
    ergStand: S.ergStand, laboruebergaben: S.laboruebergaben, cfg: S.cfg, mitarbeiter: S.mitarbeiter, fotos: S.fotoListe, feldbogen: S.feldbogen, anlagen: S.anlagen, planSkalen: S.planSkalen,
    unterschriftDa: S.sigGelesen ? k => !!S.sig[sigKey(k)] : undefined,
    fotoKit: S.fk && S.fk.bilder && typeof S.fk.bilder === 'object' ? S.fk.bilder : null, form });
}

/* ---------- Anzeige ---------- */
function fehler(text) { $('fehler').hidden = !text; $('fehler').textContent = text || ''; }
/** Rote Meldung eines früheren Versuchs wegnehmen – andere (z. B. „Projekt konnte nicht gelesen werden“) bleiben stehen */
function fehlerErledigt(muster) { if (muster.test($('fehler').textContent)) fehler(''); }
const FEHLER_VERSUCH = /^(Nicht gespeichert|Speichern fehlgeschlagen|Nicht erstellt|Erstellen fehlgeschlagen)/, FEHLER_ANGABEN = /^(Angaben zum Bericht nicht gespeichert|Bericht gespeichert, Angaben dazu nicht)/;
function optionen(sel, wert, leer, filter) {
  const liste = S.mitarbeiter.length ? S.mitarbeiter : Object.keys(S.cfg.personen || {}).map(k => ({ ordnerKuerzel: k, name: (S.cfg.personen[k] || {}).name || k }));
  sel.innerHTML = `<option value="">${esc(leer)}</option>` + liste.filter(p => !filter || filter(p.ordnerKuerzel) || p.ordnerKuerzel === wert)
    .map(p => `<option value="${esc(p.ordnerKuerzel)}">${esc(((S.cfg.personen || {})[p.ordnerKuerzel] || {}).name || p.name || p.ordnerKuerzel)} (${esc(p.ordnerKuerzel)})</option>`).join('');
  if (wert && ![...sel.options].some(o => o.value === wert)) sel.insertAdjacentHTML('beforeend', `<option value="${esc(wert)}">${esc(wert)}</option>`);
  sel.value = wert || '';
}
function render() {
  if (S.laedt || !S.dir) return;
  const f = S.form, m = modell(), P = T.projektSicht(S.pj, S.ordner);
  meldungenZeigen();
  $('fDatum').value = f.datum || ''; $('fMitteilung').value = f.mitteilung || 1;
  // ab 1.28.0 (M13): mit Mitteilungs-Ebene kommt die Nummer aus der Projektzentrale – hier nicht änderbar
  $('fMitteilung').readOnly = !!S.mt; $('fMitteilung').title = S.mt ? 'Nummer aus der Projektzentrale (Mitteilung oben gewählt)' : '';
  mtZeigen();
  document.querySelectorAll('input[name=variante]').forEach(r => { r.checked = r.value === (f.variante || 'eigen'); });
  const brand = !!m.brand, zug = !brand && f.variante === 'zugestellt';   // Brandbericht: immer eigene Probenahme
  wahlZeigen(m);   // Berichtswahl oben: „Welcher Bericht?“ / „Welche Form?“
  $('zeileVariante').hidden = brand; document.querySelectorAll('#app .nur-brand').forEach(el => { el.hidden = !brand; }); if (brand) brandZeigen(m, f);
  $('kopfUnter').textContent = brand && m.brand ? m.brand.titel || '' : '';
  $('zeileEingang').hidden = !zug; $('fEingang').value = f.eingangsdatum || '';
  $('fAuftrag').value = f.auftragsdatum || ''; $('fAuftrag').closest('.feld').hidden = zug;
  $('qAuftrag').textContent = P.auftragsdatum ? (f.auftragsdatum === P.auftragsdatum ? 'aus der Projektzentrale' : `Projektzentrale: ${T.datumDE(P.auftragsdatum)}`) : 'in der Projektzentrale nicht eingetragen';
  $('fAg').value = f.agSatz || '';
  { const agName = T.zeilen(P.ag)[0] || '', agIstVn = agName && agName.toLowerCase() === (T.zeilen(P.vn)[0] || '').toLowerCase();
    const pjVers = T.zeilen(P.versicherer)[0] || '';
    $('zeileVers').hidden = !m.versicherungsfall; wertOhneFokus($('fVers'), f.versicherer);
    $('fVers').placeholder = pjVers || (agIstVn || !agName ? 'bitte eintragen' : agName);
    const vq = m.versichererQuelle;   // Annahme „Auftraggeber = Versicherer“ – die Meldung selbst steht einmal in den Hinweisen
    $('qVers').textContent = f.versicherer ? 'eigene Angabe (Deckblatt)' : pjVers ? 'aus der Projektzentrale' : agIstVn ? 'Auftraggeber ist der VN selbst – Versicherer unbekannt'
      : vq ? (vq.angenommen ? 'angenommen – bitte prüfen' : vq.text) : 'in der Projektzentrale nicht eingetragen';
    $('qVers').classList.toggle('annahme', !!(vq && vq.angenommen)); $('btnVersOk').hidden = !(vq && vq.angenommen); }
  // Deckblatt mit/ohne Versicherung: ohne Wahl nach den Projektdaten (bericht-gemeinsam.js versicherungsfallAuto), sonst die eigene Wahl
  document.querySelectorAll('input[name=deckblatt]').forEach(r => { r.checked = r.value === (m.versicherungsfall ? 'versicherung' : 'direkt'); });
  $('qDeckblatt').textContent = f.deckblatt ? 'selbst gewählt' : `automatisch: ${P.versicherungsfallGrund}`;
  $('btnDeckblattAuto').hidden = !f.deckblatt;
  optionen($('fPn'), f.probenehmer, '– bitte wählen –'); $('zeilePn').hidden = zug; $('lbPn').textContent = brand ? 'Vor Ort / Probenahme' : 'Probenahme durch';
  { const q = m.probenehmerQuelle; $('qPn').textContent = q ? (q.angenommen ? 'angenommen – bitte prüfen' : q.text) : '';
    $('qPn').classList.toggle('annahme', !!(q && q.angenommen)); $('btnPnOk').hidden = !(q && q.angenommen); }
  optionen($('fSv'), f.sv, '– bitte wählen –');
  { const q = m.svQuelle; $('qSv').textContent = q && q.angenommen ? 'angenommen – bitte prüfen' : '';
    $('qSv').classList.toggle('annahme', !!(q && q.angenommen)); $('btnSvOk').hidden = !(q && q.angenommen); }
  optionen($('fMt'), f.mt, 'keine'); $('zeileMt').hidden = zug;
  // „als …“: eigene Wahl für diesen Bericht, sonst die Rolle aus den Einstellungen
  $('fR1').value = f.rolle1 || rolle(f.sv); $('fR1').disabled = !f.sv;
  $('fR2').value = f.rolle2 || rolle(f.mt); $('fR2').disabled = !f.mt;
  wertOhneFokus($('fLabor'), f.labor);
  // Proben
  const fq = mtFilter(), alle = T.probenSammeln(fq ? fq.erg : S.erg, fq ? fq.lk : S.lk).proben, imBericht = new Map(m.proben.map(p => [p.label, p]));
  $('probenInfo').textContent = alle.length ? `${m.proben.length} von ${alle.length} im Bericht` : '';
  // B13 (ab 1.28.0, auch ohne Mitteilungs-Ebene): offene Asbestproben haben immer ein Kästchen zum Abwählen – auch ohne jedes Ergebnis
  $('probenListe').innerHTML = alle.length || m.offen.length ? alle.map(p => {
    const b = imBericht.get(p.label), an = !!b, x = b || p;
    const bef = p.befund ? `<span class="befund ${p.befund.gefunden ? 'pos' : p.befund.eindeutig ? 'neg' : 'unk'}">${esc(p.befund.text)}</span>` : '<span class="befund unk">–</span>';
    const fotos = S.fotoListe[p.label] || [];
    const kmf = b ? b.istKmf : false;
    let unter = '';
    if (an) {
      unter += `<label title="Dämmstoff / künstliche Mineralfasern"><input type="checkbox" data-art="kmf" data-l="${esc(p.label)}" ${kmf ? 'checked' : ''}> KMF</label>`;
      if (kmf) {
        unter += `<label><input type="checkbox" data-art="who" data-l="${esc(p.label)}" ${b.whoNachgewiesen ? 'checked' : ''}> WHO-Fasern nachgewiesen</label>`;
        unter += p.kmf.ki ? `<span>KI = ${esc(p.kmf.ki)} <span class="klein">(Labor)</span></span>`
          : `<label>KI <input type="text" data-art="ki" data-l="${esc(p.label)}" value="${esc((f.ki || {})[p.label] || '')}" placeholder="aus PDF" title="Steht nicht in den Labordaten – genau wie im Prüfbericht eintragen"></label>`;
      }
      unter += `<label>Foto <select data-art="foto" data-l="${esc(p.label)}" title="${esc(b.foto || 'kein Foto')}"><option value="">kein Foto</option>${fotos.map(o => `<option value="${esc(o.datei)}" ${o.datei === b.foto ? 'selected' : ''}>${esc(o.datei)}</option>`).join('')}</select></label>`;
    }
    return `<tr class="${an ? '' : 'aus'}"><td><input type="checkbox" data-art="aus" data-l="${esc(p.label)}" ${an ? 'checked' : ''} title="Im Bericht"></td>
      <td style="white-space:nowrap">${esc(p.ref || p.label)}<div class="klein" style="font-size:10.5px">${esc(p.labNr)}</div></td>
      <td>${x.material ? esc(x.material) : '<span class="befund unk">Material fehlt</span>'}<div class="klein">${esc(x.stelle)}</div>${unter ? `<div class="unter">${unter}</div>` : ''}</td>
      <td>${bef}</td></tr>`;
  }).join('') + m.offen.map(o => `<tr class="${o.aus ? 'aus' : ''}"><td><input type="checkbox" data-art="aus" data-l="${esc(o.label)}" ${o.aus ? '' : 'checked'} title="Abwählen, wenn die Probe nicht in diesen Bericht gehört"></td>
      <td>${esc(o.label)}</td><td>${o.material ? esc(o.material) : '–'}<div class="klein">${esc(o.stelle)}</div></td><td><span class="befund unk">noch kein Ergebnis</span></td></tr>`).join('')
    : `<tr><td colspan="4" class="klein">${brand ? 'Keine Asbest- oder KMF-Ergebnisse – im Brandbericht nur, wenn Materialproben darauf untersucht wurden.' : 'Keine Asbestergebnisse gefunden.'}</td></tr>`;
  $('probenTitel').textContent = brand ? 'Asbest- / KMF-Proben' : 'Proben';
  $('einbauWahl').hidden = !m.proben.some(p => p.istKmf && p.whoNachgewiesen);
  anlagenZeigen(m);
  document.querySelectorAll('input[name=einbau]').forEach(r => { r.checked = r.value === (f.einbau || 'unbekannt'); });
  // Hinweise
  const lz = BerichtLuecken.zuordnen(BerichtLuecken.offene(m, fotosFehlen()), T.berichtsart(S.form), m.lueckenFelder);
  $('hinweise').innerHTML = [
    ...m.sperren.map(x => `<li class="sperre">Gesperrt: ${esc(x)}</li>`),
    ...m.annahmen.map(a => `<li class="luecke">${esc(a.text)} <button type="button" class="klein-knopf" data-ok="${esc(a.id)}" title="Stimmt so – Hinweis ausblenden">✓ stimmt</button>`
      + (a.labels ? ` <button type="button" class="klein-knopf" data-nein="${esc(a.id)}" title="Keine ${a.wert === 'frei' ? 'Freimessung' : 'Referenzprobe'} – in BerichtKit als normale Probe einordnen (Probenbezeichnung bleibt)">Normale Probe</button>` : '') + '</li>'),
    ...lz.map(x => `<li class="luecke">Lücke im Bericht: ${esc(x.luecke)} <span class="klein">– ${esc(x.wo)}</span></li>`),
    ...m.hinweise.map(h => `<li>${esc(h)}${aktionHtml(m.hinweisAktionen[h])}</li>`),
    // ab 1.28.0: mit Filter je Mitteilung nennt der Hinweis „Noch nicht alle Ergebnisse da: Auftrag …“ nur die eigenen Aufträge
    ...[...S.quellenDaten.filter(q => !(fq && fq.ids && q.text === 'ResultKit: noch nicht alle Ergebnisse da.')), ...S.quellen].map(q => `<li class="${q.ok ? 'ok' : ''}">${q.ok ? '✓ ' : ''}${esc(q.text)}</li>`),
    ...(S.cfgOrt === 'lokal' ? ['<li>Archivordner nicht verbunden: Einstellungen gelten nur in diesem Browser.</li>'] : []),
  ].join('');
  hinweisBoxZeigen(m);
  // Annahmen gehören zu einer Karte (Versicherer → Auftrag, Probenehmer → Vor Ort, Unterschrift → Anlagen & Unterschrift)
  S.annahmenKarten = m.annahmen.map(a => ANNAHME_KARTE[a.id] || (a.id.startsWith('rolle:') ? 'karteBrandTexte' : '')).filter(Boolean);
  lueckenZeigen(lz);
  kartenZeigen(m, f);
  const gesperrt = m.sperren.length > 0;
  vorschau(gesperrt ? T.alsEntwurf(m) : m);
  $('btnErstellen').disabled = gesperrt;
  $('btnErstellen').title = gesperrt ? 'Gesperrt: ' + m.sperren.join(' · ') : 'Speichert die Word-Datei in „Mitteilungen“ des Projektordners';
  S.gesperrt = gesperrt; geaendertZeigen(m);
  if (S.statusFest && Date.now() < S.statusFest.bis) $('status').innerHTML = S.statusFest.html;   // eben gemeldet – nicht gleich überschreiben
  else (S.statusFest = null, $('status')).textContent = gesperrt ? `Speichern gesperrt (${m.sperren.length}) – siehe Hinweise. „Entwurf herunterladen“ geht.`
    : S.geaendert ? `Seit dem Speichern geändert – speichert als Mitteilungen/${lz.length ? T.entwurfName(m.dateiname) : m.dateiname}`
    : lz.length ? `Speichert als Entwurf: Mitteilungen/${T.entwurfName(m.dateiname)} · ${lz.length} ${lz.length === 1 ? 'Lücke' : 'Lücken'} gelb markiert`
      : `Speichert als Mitteilungen/${m.dateiname}`;
}
/** Brand-Seite füllen (nur Brandbericht): Umfang, Brandort im Satz, Anwesende, zweite Person, Gefahrenbereich; darunter
    Angaben der Projektzentrale und Probenzahlen als Hilfe (nicht im Bericht) */
function brandZeigen(m, f) {
  const b = f.brand || {}, mb = m.brand || {}, z = mb.zahlen || {};
  document.querySelectorAll('#fbUmfang input[data-umfang]').forEach(el => { el.checked = !!(b.umfang || {})[el.dataset.umfang]; });
  wertOhneFokus($('fbBrandort'), b.brandort); $('fbBrandort').placeholder = mb.objektartVorgabe || '';
  const ort = b.brandort || mb.objektartVorgabe;
  $('qbBrandort').textContent = (mb.schadendatum === 'unbekannt' ? `„${ort ? ort[0].toUpperCase() + ort.slice(1) : ''} <Objekt> kam es zu einem Brandschaden.“` : `„Am … kam es ${ort} <Objekt> zu einem Brandschaden.“`) + ' – leer = nach der Nutzung'
    + (mb.nutzung ? ` (${mb.nutzung})` : ' (in der Projektzentrale nicht eingetragen)') + '; eigener Text z. B. „in einer Wohnung im Erdgeschoss des Mehrfamilienhauses“ – die Adresse folgt direkt';
  const anw = b.teilnehmerliste ? 'teilnehmer' : b.nurBuero ? 'buero' : 'liste';
  document.querySelectorAll('input[name=brAnw]').forEach(r => { r.checked = r.value === anw; });
  $('zeileAnwesende').hidden = anw !== 'liste'; wertOhneFokus($('fbAnwesende'), b.anwesende);
  $('zeilePerson2').hidden = anw === 'teilnehmer';   // mit Teilnehmerliste nennt 3. keine Personen
  optionen($('fbPerson2'), b.person2, 'keine', k => k !== f.probenehmer);
  // 5. Befund: Ergebnistabellen (nur mit Chlorid-/PAK-Wischproben), Hintergrundreferenz PAK (Vorbelegung aus der Nutzung) + Begründung
  $('zeileTabellen').hidden = !mb.mitWischErgebnis; $('fbTabellen').checked = !!b.tabellen;
  $('zeileReferenz').hidden = $('zeileReferenzGrund').hidden = !mb.mitPakWisch;
  $('fbReferenz').value = b.referenz || ''; wertOhneFokus($('fbReferenzGrund'), b.referenzGrund);
  $('qbReferenz').textContent = mb.referenzVorgabe ? `Vorbelegung aus der Nutzung „${mb.nutzung}“: ca. ${mb.referenzVorgabe} µg/m² – anders gewählt? Dann Begründung ergänzen`
    : `Nutzung ${mb.nutzung ? `„${mb.nutzung}“ ohne Zuordnung` : 'in der Projektzentrale nicht eingetragen'} – bitte wählen`;
  $('fbGb').value = b.gb || '';
  $('zeileUebrige').hidden = !((b.gb && b.gb !== '0') || (b.gb2 && b.gb2 !== '0')); $('fbUebrige').checked = !!b.uebrige;
  wertOhneFokus($('fbBereich'), b.bereich); wertOhneFokus($('fbBereich2'), b.bereich2); $('fbGb2').value = b.gb2 || '';
  $('qbBereich').innerHTML = `„${mb.titel === 'Untersuchungsbericht' ? 'Bei Sanierungsarbeiten' : 'Bei Durchführung der oben angegebenen Sanierungsmaßnahmen'} <b>…</b> sind …“ – leer = für alle untersuchten Bereiche`;
  brandTexteZeigen(m, f);
  $('lbUebrige').textContent = `Satz „in den übrigen ${mb.nutzung === 'Wohnen' ? 'Wohnungen' : 'Bereichen'} keine besonderen Maßnahmen“ in 7.`;
  const proben = [z.chlorid && `${z.chlorid} Chlorid`, z.chloridAndere && `${z.chloridAndere} Chlorid (Material)`, z.bohrmehl && `${z.bohrmehl} Chlorid-Bohrmehl`,
    z.pak && `${z.pak} PAK (Wischproben)`, z.pakMaterial && `${z.pakMaterial} PAK (Material)`, z.asbest && `${z.asbest} Asbest`, z.kmf && `${z.kmf} KMF`,
    z.brandgeruch && `${z.brandgeruch} Brandgeruch`, z.sonstige && `${z.sonstige} weitere (Sonstige)`].filter(Boolean);
  $('qbProjekt').textContent = [`Proben: ${proben.length ? proben.join(' · ') : 'keine gefunden'}`,
    mb.schadendatum === 'unbekannt' ? 'Schadendatum: nicht bekannt' : mb.schadendatum === 'leer' ? 'Schadendatum: in der Projektzentrale nicht eingetragen' : '',
    mb.schadenereignis && `Schadenereignis: ${mb.schadenereignis}`, mb.brandgut && `Brandgut: ${mb.brandgut}`].filter(Boolean).join(' · ') + ' (Projektzentrale/LabelKit, nur zur Hilfe)';
  const art = T.BERICHTSARTEN.find(a => a.art === 'brand');
  $('brandVorschauText').textContent = art && art.bereit ? '' : 'Vorschau – der Brandbericht ist noch im Aufbau. Speichern in „Mitteilungen“ ist gesperrt, „Entwurf herunterladen“ geht.';
  $('brandVorschau').hidden = !$('brandVorschauText').textContent;   // Berichtsart: oben in der Berichtswahl
}
/** Wert setzen, aber nicht in ein Feld, in dem gerade getippt wird (sonst springt der Cursor bei jedem Neuzeichnen) */
function wertOhneFokus(el, v) { if (el && document.activeElement !== el) el.value = v == null ? '' : v; }
/** Freitextfelder des Brandberichts: 5.1, 6.1–6.3 nach den Umfang-Haken bzw. Schlussfolgerungen, 7. Zusatz, 8. Zusammenfassung;
    dazu je Feld die Fotoauswahl aus FotoKit („[Abb: Datei]“ an der Schreibmarke einfügen) */
function brandTexteZeigen(m, f) {
  const b = f.brand || {}, mb = m.brand || {}, untersuchung = mb.titel === 'Untersuchungsbericht';
  for (const [id, feld] of BRAND_TEXTE) wertOhneFokus($(id), b[feld]);
  $('qbSchadenbild').textContent = [mb.schadenereignis && `Schadenereignis: ${mb.schadenereignis}`, mb.brandgut && `Brandgut: ${mb.brandgut}`].filter(Boolean).join(' · ')
    + (mb.schadenereignis || mb.brandgut ? ' (Projektzentrale, nur zur Hilfe)' : 'Schadenereignis und Brandgut sind in der Projektzentrale nicht eingetragen');
  // 6.: je angehaktem Umfang ein Feld; mehrere → 6.1, 6.2 … (fortlaufend wie im Bericht), einer → ohne Nummer
  const an = (T.brandSanierung || []).filter(([k]) => (b.umfang || {})[k]);
  $('zeilePakMaterial').hidden = !mb.mitPakMaterial; $('zeileChloridBohrmehl').hidden = !mb.mitChloridBohrmehl;   // nur mit Ergebnissen dieser Proben
  $('zeilenSan').hidden = untersuchung; $('zeileSchluss').hidden = !untersuchung; $('zeileZusammenfassung').hidden = untersuchung;
  for (const [k, , titel] of T.brandSanierung || []) {
    const i = an.findIndex(x => x[0] === k), zeile = $('zeileSan' + SAN_ID[k]);
    zeile.hidden = i < 0;
    $('lbSan' + SAN_ID[k]).textContent = `6.${an.length > 1 ? i + 1 : ''} Sanierungsmaßnahmen ${titel}`;
  }
  $('qbSan').textContent = an.length ? 'Einleitungssatz „Auf Grundlage der vorliegenden Befunde … empfohlen:“ setzt BerichtKit davor.' : 'Unter „Umfang“ anhaken, wofür Sanierungsmaßnahmen beschrieben werden (Gebäude, technische Einrichtung, Warenvorräte).';
  // Fotoauswahl: alle Fotos aus FotoKit (nicht aussortiert) in FotoKit-Reihenfolge, mit Beschreibung
  const bilder = (S.fk && S.fk.bilder) || {}, reihe = [...(Array.isArray(S.fk && S.fk.reihenfolge) ? S.fk.reihenfolge : []), ...Object.keys(bilder)]
    .filter((x, i, a) => a.indexOf(x) === i && bilder[x] && !bilder[x].aussortiert);
  const opt = `<option value="">${reihe.length ? '+ Foto einfügen …' : 'keine Fotos in FotoKit'}</option>` + reihe.map(d => {
    const be = String(bilder[d].beschreibung || '').trim(); return `<option value="${esc(d)}">${esc(d)}${be ? ' – ' + esc(be.length > 60 ? be.slice(0, 57) + '…' : be) : ' (ohne Beschreibung)'}</option>`; }).join('');
  document.querySelectorAll('select.foto-einfuegen').forEach(sel => { if (sel.dataset.opt !== opt) { sel.innerHTML = opt; sel.dataset.opt = opt; } sel.value = ''; sel.disabled = !reihe.length; });
}
const BRAND_TEXTE = [['fbSchadenbild', 'schadenbild'], ['fbChloridBohrmehl', 'chloridBohrmehl'], ['fbPakMaterial', 'pakMaterial'], ['fbSanGebaeude', 'sanGebaeude'], ['fbSanTechnik', 'sanTechnik'], ['fbSanWaren', 'sanWaren'],
  ['fbSchluss', 'schlussfolgerungen'], ['fbZusatz', 'zusatz'], ['fbZusammenfassung', 'zusammenfassung']];
const SAN_ID = { gebaeude: 'Gebaeude', technik: 'Technik', waren: 'Waren' };
/** „[Abb: Datei]“ als eigene Zeile an der Schreibmarke des Feldes einfügen */
function abbEinfuegen(ta, datei) {
  // an der Schreibmarke – mitten in einer Zeile ans Zeilenende, damit kein Satz in zwei Absätze zerfällt
  const v = ta.value, p0 = Math.min(ta.selectionStart == null ? v.length : ta.selectionStart, v.length), nl = v.indexOf('\n', p0);
  const pos = p0 > 0 && v[p0 - 1] !== '\n' ? (nl < 0 ? v.length : nl) : p0;
  const vor = v.slice(0, pos), nach = v.slice(pos), zeile = `[Abb: ${datei}]`;
  const neu = vor + (vor && !vor.endsWith('\n') ? '\n' : '') + zeile + (nach && !nach.startsWith('\n') ? '\n' : '') + nach;
  ta.value = neu; const ende = neu.length - nach.length; ta.focus(); ta.setSelectionRange(ende, ende);
  return neu;
}
/* ---------- Diktat einfügen (ab 1.30.0) ----------
   Vor Ort in ChatGPT diktiert → dort „Kopieren“ → hier „Diktat einfügen …“ unter dem Feld. Die Zwischenablage wird gelesen, wo der
   Browser es erlaubt; sonst (z. B. am Terminalserver gesperrt) bleibt links ein leeres Feld zum Einfügen mit Strg+V. Rechts steht der
   aufgeräumte Text (diktat.js), so wie er ins Feld kommt. Leeres Feld oder nur „Der Brand ereignete sich “ → „Einfügen“; steht schon
   eigener Text da → „Unten anhängen“ oder „Feld ersetzen“. */
const diktatVorbelegung = id => (id === 'fbSchadenbild' && window.BerichtBrand ? BerichtBrand.SCHADENBILD_START : '');
async function diktatEinfuegen(id, setzeBrand) {
  const ta = $(id), feld = (BRAND_TEXTE.find(([i]) => i === id) || [])[1]; if (!ta || !feld) return;
  const d = $('dlgDiktat'); if (d.open) return;
  const vb = diktatVorbelegung(id), lb = document.querySelector(`label[for="${id}"]`), titel = lb ? lb.textContent.trim() : '';
  let geholt = '', grund = '';
  try {
    if (navigator.clipboard && navigator.clipboard.readText) geholt = await navigator.clipboard.readText();
    else grund = 'der Browser bietet es hier nicht an';
  } catch (e) { grund = e && e.name === 'NotAllowedError' ? 'nicht erlaubt' : 'nicht lesbar'; }
  const leer = Diktat.nurVorbelegung(ta.value, vb), roh = $('dkRoh'), q = $('dkQuelle');
  $('dkTitel').textContent = 'Diktat einfügen' + (titel ? ` – ${titel}` : '');
  roh.value = geholt || '';
  q.classList.toggle('warn', !geholt.trim());
  q.textContent = geholt.trim() ? 'Aus der Zwischenablage geholt – rechts prüfen, dann „' + (leer ? 'Einfügen' : 'Unten anhängen') + '“.'
    : grund ? `Die Zwischenablage ließ sich nicht lesen (${grund}, z. B. am Terminalserver). Text in ChatGPT mit „Kopieren“ holen und links mit Strg+V einfügen.`
    : 'Die Zwischenablage ist leer. Text in ChatGPT mit „Kopieren“ holen und links mit Strg+V einfügen.';
  $('dkEinfuegen').textContent = leer ? 'Einfügen' : 'Unten anhängen';
  $('dkEinfuegen').title = leer ? (vb && ta.value.trim() ? `Ersetzt die Vorbelegung „${vb.trim()}“ (beginnt das Diktat klein, geht es dahinter weiter)` : 'Ins leere Feld') : 'Unter den Text, der schon im Feld steht';
  $('dkErsetzen').hidden = leer;
  let r = { text: '', entfernt: [] };
  const zeigen = () => {
    r = Diktat.aufraeumen(roh.value);
    const neu = r.text ? (leer ? Diktat.einsetzen(ta.value, r.text, { vorbelegung: vb }) : r.text) : '';
    $('dkErgebnis').textContent = neu || '– noch kein Text –';
    $('dkEntfernt').textContent = r.entfernt.length ? 'Weggelassen: ' + r.entfernt.join(' · ') : '';
    $('dkEinfuegen').disabled = $('dkErsetzen').disabled = !r.text;
  };
  roh.oninput = zeigen; zeigen();
  d.returnValue = ''; d.showModal();
  (r.text ? $('dkEinfuegen') : roh).focus();
  const wahl = await new Promise(res => d.addEventListener('close', () => res(d.returnValue || ''), { once: true }));
  roh.oninput = null;
  if ((wahl !== 'anhaengen' && wahl !== 'ersetzen') || !r.text) return;
  const neu = Diktat.einsetzen(ta.value, r.text, { vorbelegung: vb, modus: wahl });
  setzeBrand({ [feld]: neu });
  ta.value = neu; ta.focus(); ta.setSelectionRange(neu.length, neu.length);
  statusFest(esc(`Diktat in „${titel || 'Feld'}“ ${wahl === 'ersetzen' ? 'eingesetzt (Feld ersetzt)' : leer ? 'eingefügt' : 'angehängt'} – bitte gegenlesen.`));
}

/* Offene Stellen (Lücken im Bericht): Zähler oben „n Stellen noch offen“, leere Pflichtfelder gelb umrandet, Klick auf den
   Zähler springt zum Feld der ersten Stelle – jeder weitere Klick zur nächsten. Welche Lücke welches Feld füllt, steht nur in
   bericht-luecken.js. Gefüllte Felder (Lücke kommt dann aus der Projektzentrale, z. B. Auftraggeber auf dem Deckblatt) und
   versteckte Felder sind kein Sprungziel; Lücken ohne Feld in BerichtKit stehen mit „wo“ in den Hinweisen (letztes Sprungziel). */
/** Ausgeblendet ist nur, was (oder dessen Vorfahr) hidden trägt – ein Feld in einer zugeklappten Karte zählt als sichtbar (der Sprung klappt sie auf) */
const versteckt = el => !el || !!el.closest('[hidden]');
const sichtbar = el => !!el && !el.disabled && !versteckt(el);
const istLeer = el => !String(el.value == null ? '' : el.value).trim();
/** Wiedererkennbar über ein Neuzeichnen hinweg (die Probenliste wird bei jeder Eingabe neu gebaut) */
const zielKey = el => el.id || (el.dataset && el.dataset.art ? `${el.dataset.art}:${el.dataset.l}` : '');
function lueckenZeigen(z) {
  S.luecken = z;
  document.querySelectorAll('.offen-feld').forEach(el => el.classList.remove('offen-feld'));
  for (const x of z) if (x.feld) document.querySelectorAll(x.feld).forEach(el => { if (sichtbar(el) && istLeer(el)) el.classList.add('offen-feld'); });
  const b = $('lueckenZaehler'), n = z.length;
  b.hidden = false; b.disabled = !n; b.classList.toggle('ok', !n);
  b.textContent = n ? BerichtLuecken.zaehlerText(n) : '✓ Keine offenen Stellen im Bericht';
  b.setAttribute('aria-label', n ? `${BerichtLuecken.zaehlerText(n)} – zur nächsten Stelle springen` : 'Keine offenen Stellen im Bericht');
  b.title = n ? z.map(x => `${x.luecke} – ${x.wo}`).join('\n') + '\n\nKlick: zur nächsten Stelle im Formular' : '';
  $('lueckenListe').textContent = z.map(x => `${x.luecke} – ${x.wo}`).join('; ');
  // „n offen“ je Karte: Lücken, deren Feld (oder Ziel) in der Karte liegt, und offene Annahmen der Karte
  const je = {};
  for (const x of z) {
    // wie lueckenZiele: ein leeres, sichtbares Feld, sonst das Ziel – eine Lücke mit gefülltem Feld (kommt z. B. aus der Projektzentrale) gehört zu keiner Karte
    const el = (x.feld ? [...document.querySelectorAll(x.feld)].find(e => sichtbar(e) && istLeer(e)) : null) || (x.ziel ? document.querySelector(x.ziel) : null);
    const k = el && !versteckt(el) && el.closest('details.karte'); if (k) je[k.id] = (je[k.id] || 0) + 1;
  }
  for (const id of S.annahmenKarten || []) je[id] = (je[id] || 0) + 1;
  S.kartenOffen = je;
  for (const [id, nr] of KARTEN) {
    const n = je[id] || 0, o = $('offen' + nr);
    o.hidden = !n; o.textContent = n ? `${n} offen` : '';
    $(id).classList.toggle('fertig', !n);
  }
}
/* ---------- Karten des Formulars ---------- */
const KARTEN = [['karte1', 1], ['karte2', 2], ['karteBrandTexte', 3], ['karte4', 4]];
const ANNAHME_KARTE = { versicherer: 'karte1', probenehmer: 'karte2', sv: 'karte4' };
/** Text der gewählten Option (Personen-Auswahl) ohne „(Kürzel)“ */
const auswahlText = sel => { const o = sel && sel.selectedOptions && sel.selectedOptions[0]; return o && o.value ? o.textContent.replace(/\s*\([^)]*\)\s*$/, '') : ''; };
/** Zusammenfassung je Karte (eine Zeile, zugeklappt) und beim ersten Zeichnen nach dem Öffnen: die erste Karte mit offenen Stellen auf, die anderen zu */
function kartenZeigen(m, f) {
  const brand = !!m.brand, b = f.brand || {}, mb = m.brand || {};
  const zus = {
    1: [`Mitteilung ${f.mitteilung || 1}`, f.datum ? T.datumDE(f.datum) : '', m.versicherungsfall ? 'mit Versicherung' : 'ohne Versicherung'],
    2: [auswahlText($('fPn')) && `Probenahme: ${auswahlText($('fPn'))}`, brand && b.person2 && auswahlText($('fbPerson2')), $('probenInfo').textContent && `${$('probenTitel').textContent}: ${$('probenInfo').textContent}`],
    3: brand ? [b.gb ? `GB ${b.gb}${b.bereich ? ' ' + b.bereich : ''}` : 'Gefahrenbereich fehlt', `${BRAND_TEXTE.filter(([id, k]) => !versteckt($(id)) && String(b[k] || '').trim()).length} von ${BRAND_TEXTE.filter(([id]) => !versteckt($(id))).length} Textfeldern ausgefüllt`] : [],
    4: [`${(m.anlagenListe || []).length} Anlage${(m.anlagenListe || []).length === 1 ? '' : 'n'}`, auswahlText($('fSv')) && `${auswahlText($('fSv'))} als ${$('fR1').value === 'mt' ? 'MT' : 'SV'}`, f.mt && auswahlText($('fMt')), f.labor],
  };
  for (const [, nr] of KARTEN) { const t = (zus[nr] || []).filter(Boolean).join(' · '); $('zus' + nr).textContent = t; $('zus' + nr).title = t; }
  if (!S.kartenGesetzt) {
    S.kartenGesetzt = true;
    const erste = KARTEN.map(([id]) => id).find(id => !$(id).hidden && (S.kartenOffen || {})[id] > 0);
    for (const [id] of KARTEN) $(id).open = id === erste;
  }
}
/** Hinweise als eine Zeile unter dem Zähler: Sperren, Annahmen, Hinweise gezählt; mit Sperre immer offen und rot */
function hinweisBoxZeigen(m) {
  const box = $('hinweisBox'), sp = m.sperren.length, an = m.annahmen.length, hi = m.hinweise.length;
  box.classList.toggle('sperre', sp > 0);
  if (sp && !S.sperreOffen) box.open = true;   // neu gesperrt → aufklappen (danach darf man zuklappen)
  S.sperreOffen = sp > 0;
  $('hinweisZus').textContent = [sp && `Gesperrt (${sp}) – nur Entwurf möglich`, an && `${an} Annahme${an === 1 ? '' : 'n'} prüfen`, hi && `${hi} Hinweis${hi === 1 ? '' : 'e'}`].filter(Boolean).join(' · ')
    || 'Hinweise und Datenquellen';
}
/** Fußleiste: genau eine Hauptaktion – Speichern, gesperrt „Entwurf herunterladen“, nach dem Speichern „Ans Büro übergeben“ */
function aktionenZeigen() {
  const ueb = !$('btnUebergabe').hidden, gesperrt = !!S.gesperrt;
  $('btnErstellen').hidden = gesperrt;
  $('btnErstellen').classList.toggle('haupt', !ueb || !!S.geaendert);
  $('btnErstellen').textContent = ueb ? (S.geaendert ? 'Erneut speichern →' : 'Erneut speichern') : `${ART_NAME(S.art)} als Word speichern →`;
  $('btnLaden').hidden = !gesperrt; $('btnLaden').classList.toggle('haupt', gesperrt);
  $('btnUebergabe').classList.toggle('haupt', ueb && !gesperrt && !S.geaendert);
}
/** Inhalt des Berichts, wie er in Word steht – ab 1.40.0 der Vergleich „seit dem Speichern geändert?“ */
const berichtInhalt = m => JSON.stringify([m.dateiname, m.deckblatt, m.kopf, m.kennzeilen, m.abschnitte, m.ortDatum, m.unterschriften, m.anlagen, m.anlagenDateien]);
/** Nach dem Speichern noch etwas geändert → „Erneut speichern“ ist wieder der Hauptknopf (sonst ginge der alte Stand ans Büro) */
function geaendertZeigen(m) { S.geaendert = !!S.gespeichert && berichtInhalt(m) !== S.gespeichert; aktionenZeigen(); }
/** „Mehr …“ unten links: alles, was nicht auf den ersten Blick muss (Handbuch, Rückmeldung, Alle Projekte hängt die Leiste an) */
function mehrOeffnen() {
  const offen = !!S.dir && !$('app').hidden;   // Berichtsart und Form: oben in der Berichtswahl (ab 1.17.0)
  const eintraege = [
    { id: 'mehrLaden', text: 'Word nur herunterladen', hidden: !offen || !!S.gesperrt, onclick: herunterladen, title: 'Word-Datei herunterladen statt im Projektordner zu speichern' },
    { trenner: true },
    { id: 'mehrEinstellungen', text: 'Einstellungen (Personen, Rollen, Labor) …', onclick: einstellungenOeffnen, title: 'Gilt für das ganze Büro' },
    { id: 'mehrOrdner', text: 'Anderen Projektordner wählen …', onclick: waehlen, title: 'Projektordner direkt wählen (sonst über die Projektzentrale oder das Projekt-Menü oben)' },
    { id: 'mehrUeber', text: `Über BerichtKit · Version ${APP_VERSION}`, onclick: () => $('dlgUeber').showModal() },
  ];
  if (window.MosaikLeiste && MosaikLeiste.mehr) MosaikLeiste.mehr($('btnMehr'), eintraege);
}
/** Sprungziele in Berichtsreihenfolge, jedes einmal: das erste leere, sichtbare Feld der Lücke, sonst ihr Ziel (z. B. die
    Probenliste); Lücken ohne beides (Projektzentrale, in Word) → zuletzt die Hinweisliste, wo sie mit „wo“ stehen */
function lueckenZiele() {
  const ziele = []; let ohne = false;
  for (const x of S.luecken || []) {
    const feld = x.feld ? [...document.querySelectorAll(x.feld)].find(el => sichtbar(el) && istLeer(el)) : null;
    const el = feld || (x.ziel ? document.querySelector(x.ziel) : null);
    if (el && !versteckt(el)) { if (!ziele.includes(el)) ziele.push(el); } else ohne = true;
  }
  if (ohne) ziele.push($('hinweise'));
  return ziele;
}
/** Nächstes Ziel nach dem zuletzt angesprungenen (gemerkt über zielKey, nicht als Nummer – die Liste ändert sich beim
    Ausfüllen); ist das letzte nicht mehr dabei, wieder das erste */
function zurLuecke() {
  const ziele = lueckenZiele(); if (!ziele.length) return;
  const i = S.lueckeLetzt ? ziele.findIndex(el => zielKey(el) === S.lueckeLetzt) : -1;
  const el = ziele[i < 0 ? 0 : (i + 1) % ziele.length]; S.lueckeLetzt = zielKey(el);
  for (let d = el.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;   // Karte bzw. Hinweise aufklappen
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.focus({ preventScroll: true });   // Probenliste und Hinweise haben tabindex="-1" – auch dort landet der Tastaturfokus
  el.classList.remove('luecke-hier'); void el.offsetWidth; el.classList.add('luecke-hier');
  setTimeout(() => el.classList.remove('luecke-hier'), 1600);
}
/** Sprung zu einem Hinweis: in die App, die die Anlage erzeugt, oder in die Einstellungen */
function aktionHtml(a) {
  if (!a) return '';
  if (a.einstellungen) return ' <button type="button" class="klein-knopf" data-aktion="einstellungen">Einstellungen öffnen</button>';
  if (a.art) return ` <button type="button" class="klein-knopf" data-aktion="zur-art" data-art="${esc(a.art)}">Zum ${esc(ART_NAME(a.art))}</button>`;
  if (a.rolleZurueck) return ` <button type="button" class="klein-knopf" data-aktion="rolle-zurueck" data-l="${esc(a.rolleZurueck.join(','))}">Rückgängig</button>`;
  return a.link && S.dir ? ` <a href="${esc(a.link)}#projekt=${encodeURIComponent(S.dir.name)}" target="${esc(a.ziel)}">in ${esc(a.app)} ${a.was === 'erstellen' ? 'erstellen' : 'öffnen'} ↗</a>` : '';
}
/** „✓ stimmt“ – Annahme bestätigen. Versicherer/Unterschrift: bestätigt ist der Wert, der jetzt angenommen ist (ändert er sich, wird wieder gefragt). */
/** M4: Rolle(n) einer Annahme-Zeile setzen – je Probe { auto, wahl: 'ok'|'keine' } in form.brand.rolle; wahl null = Wahl entfernen */
function rolleWaehlen(labels, auto, wahl) {
  const r = { ...((S.form.brand && S.form.brand.rolle) || {}) };
  for (const l of labels) { if (wahl) r[l] = { auto, wahl }; else delete r[l]; }
  S.form.brand = { ...(S.form.brand || {}), rolle: r }; formMerken(['brand', 'rolle']); render();
}
function rolleAnnahme(id, wahl) {
  const a = modell().annahmen.find(x => x.id === id); if (a && a.labels) rolleWaehlen(a.labels, a.wert, wahl);
}
function bestaetigen(id) {
  if (id.startsWith('rolle:')) return rolleAnnahme(id, 'ok');
  if (id === 'probenehmer') return setze('pnQuelle', 'hand');
  const m = modell();
  if (id === 'versicherer' && m.versichererQuelle) return setze('versOk', m.versichererQuelle.wert);
  if (id === 'sv' && S.form.sv) return setze('svOk', S.form.sv);
}
const tagDE = t => { if (!t) return ''; const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; };
const ZUSTAND = { veraltet: 'veraltet', unvollstaendig: 'unvollständig', unbekannt: 'Stand unbekannt', fehlt: 'fehlt', ohneNr: 'Projekt unklar', unklar: 'Plan unklar' };
function anlagenZeigen(m) {
  const zeile = z => {
    const fest = z.art === 'pruefbericht', sperr = fest || z.zustand === 'fehlt';
    const dateien = z.dateien.map(d => d.split('/').pop()), app = z.app && z.app.link && S.dir
      ? ` <a href="${esc(z.app.link)}#projekt=${encodeURIComponent(S.dir.name)}" target="${esc(z.app.ziel)}">in ${esc(z.app.app)} ${z.zustand === 'fehlt' ? 'erstellen' : 'öffnen'} ↗</a>` : '';
    const info = [dateien.length ? esc(dateien.join(' · ')) : '', z.t ? 'Stand ' + tagDE(z.t) : ''].filter(Boolean).join(' · ');
    const extra = z.art === 'sonstiges';
    return `<li class="anl z-${esc(z.zustand)}${z.an ? '' : ' aus'}">
      <label><input type="checkbox" ${extra ? `data-anl-extra="${z.index}"` : `data-anl="${esc(z.art)}" data-key="${esc(z.key || '')}"`} ${z.an ? 'checked' : ''} ${sperr || extra ? 'disabled' : ''}>
        <span class="nr">${z.nr ? 'Anlage ' + z.nr : '–'}</span>
        ${extra ? `<input type="text" data-anl-name="${z.index}" value="${esc(z.bezeichnung)}" placeholder="Bezeichnung im Bericht" aria-label="Bezeichnung im Bericht">` : `<span>${esc(z.titel)}</span>`}
        ${ZUSTAND[z.zustand] ? `<span class="marke ${esc(z.zustand)}">${ZUSTAND[z.zustand]}</span>` : ''}
        ${extra ? `<button type="button" class="klein-knopf" data-anl-weg="${z.index}" title="Aus dem Bericht nehmen (die Datei bleibt)">✕</button>` : ''}</label>
      ${info || z.grund || app ? `<div class="klein">${info}${z.grund ? `${info ? '<br>' : ''}${esc(z.grund)}` : ''}${app}</div>` : ''}</li>`;
  };
  const zs = m.anlagenZeilen || [], fest = zs.filter(z => z.fest || z.art === 'pruefbericht'), opt = zs.filter(z => !z.fest && z.art !== 'pruefbericht' && z.art !== 'sonstiges'), extra = zs.filter(z => z.art === 'sonstiges');
  $('anlagenListe').innerHTML = fest.map(zeile).join('')
    + (opt.length ? `<li class="anl-kopf">Weitere gefundene Anlagen – nur wenn angehakt</li>${opt.map(zeile).join('')}` : '')
    + (extra.length ? `<li class="anl-kopf">Eigene Anlagen</li>${extra.map(zeile).join('')}` : '');
  $('anlagenInfo').textContent = `${(m.anlagenListe || []).length} im Bericht`;
  $('btnAnlageDazu').hidden = !window.showOpenFilePicker;
}
function runsHtml(r) { return (Array.isArray(r) ? r : [r]).map(x => x && typeof x === 'object' ? (x.gap != null ? `<span class="gap">${x.b ? `<b>${esc(x.gap)}</b>` : esc(x.gap)}</span>` : `<b>${esc(x.b)}</b>`) : esc(x)).join(''); }
function vorschau(m) {
  const d = m.deckblatt;
  const kenn = (m.kennzeilen || []).length ? `<p class="kenn">${m.kennzeilen.map(k => `<span class="${esc(k.art)}">${esc(k.text)}</span>`).join(' · ')}</p>` : '';
  const deck = `<div class="blatt">${kenn}<p class="titel">${esc(d.titel)}</p><p class="mitt">(${esc(d.mitteilung)})</p>
    <div class="zeile"><span>Projektnummer:</span><span>${runsHtml(d.projektnummer || { gap: '[Projektnummer]' })}</span></div>
    ${(Array.isArray(d.betreff) ? d.betreff : [d.betreff]).includes('\t')   // Brand: „Schaden vom:⇥Datum“ wie eine Feldzeile
      ? (([k, , ...r]) => `<div class="zeile" style="margin-bottom:12px"><span>${runsHtml(k)}</span><span>${runsHtml(r)}</span></div>`)(d.betreff)
      : `<p style="margin:0 0 12px;text-align:left;line-height:1.35">${runsHtml(d.betreff)}</p>`}
    ${d.felder.map(([k, v]) => `<div class="zeile"><span>${esc(k)}</span><span>${v.map(runsHtml).join('<br>')}</span></div>`).join('')}</div>`;
  const teile = [`${kenn}<div class="kopfzeilen">${m.kopf.map(runsHtml).join('<br>')}</div>`];
  for (const a of m.abschnitte) {
    teile.push(`<h3>${esc(a.titel)}</h3>`);
    a.inhalt.forEach((x, i) => {
      if (x.t === 'li') {   // Aufzählung (Freitext „- “): aufeinanderfolgende Punkte in einer Liste
        if ((a.inhalt[i - 1] || {}).t !== 'li') teile.push('<ul class="punkte">');
        teile.push(`<li>${runsHtml(x.runs)}</li>`);
        if ((a.inhalt[i + 1] || {}).t !== 'li') teile.push('</ul>');
      } else if (x.t === 'p') teile.push(`<p>${runsHtml(x.runs)}</p>`);
      else if (x.t === 'h2') teile.push(`<p><i>${runsHtml(x.runs)}</i></p>`);
      else if (x.t === 'fig') teile.push(`<figure>${S.thumbs[x.datei] ? `<img src="${S.thumbs[x.datei]}" alt="">` : `<span class="ersatz" data-thumb="${esc(x.datei)}">${esc(x.datei)}</span>`}<figcaption>${runsHtml(x.caption)}</figcaption></figure>`);
      else if (x.t === 'tab') teile.push(`<div class="tabtitel">${esc(x.caption)}</div><table><tr>${x.kopf.map((k, i) => `<th${(x.ausrichtung || [])[i] === 'center' ? ' style="text-align:center"' : ''}>${esc(k)}</th>`).join('')}</tr>${x.zeilen.map((z, zi) => `<tr>${z.map((c, i) => `<td${(x.hervor || []).some(h => h[0] === zi && h[1] === i) ? ' class="hervor"' : ''}${(x.ausrichtung || [])[i] === 'center' ? ' style="text-align:center"' : ''}>${esc(c || '–')}</td>`).join('')}</tr>`).join('')}</table>${x.legende ? `<div class="tablegende">${esc(x.legende)}</div>` : ''}`);
    });
  }
  teile.push(`<p style="margin-top:20px">${esc(m.ortDatum)}</p><div class="sig">${m.unterschriften.map(u => {
    const b = u.kuerzel && S.sig[sigKey(u.kuerzel)];
    return `<div><div class="linie">${b ? `<img src="${b.url}" alt="">` : ''}</div>${runsHtml(u.rolle)}<br>${runsHtml(u.name)}</div>`; }).join('')}</div>`);
  // ab 1.31.0 wie in Word: „Anlagen“, dann „Benennung:“ | Dateiname bzw. Nr. (Labor), ohne Nummern (m.anlagenVerzeichnis)
  if (m.anlagenVerzeichnis) teile.push(`<p style="margin-top:28px;margin-bottom:.4em">Anlagen</p><div class="anlverz" style="display:grid;grid-template-columns:4.5cm 1fr;row-gap:.4em;text-align:left">${m.anlagenVerzeichnis
    .map(a => a.zeilen.map((z, j) => `<div>${j ? '' : esc(a.label)}</div><div>${runsHtml(z.map(x => (x === '\t' ? ' ' : x)))}</div>`).join('')).join('')}</div>`);
  else teile.push(`<div style="margin-top:28px;display:grid;grid-template-columns:auto 1fr;column-gap:.7em;row-gap:.5em;text-align:left">${(m.anlagenTeile || [])
    .map(a => `<div>${esc(a.label)}</div><div>${a.zeilen.map(runsHtml).join('<br>')}</div>`).join('')}</div>`);
  $('vorschau').innerHTML = deck + `<div class="blatt">${teile.join('')}</div>`;
  vorschauBilder();
}
async function vorschauBilder() {
  let neuFehlt = false;
  const thumbs = S.thumbs;   // beim Öffnen eines anderen Projekts oder nach einer Änderung in FotoKit ein neues Objekt – dann hier aufhören
  for (const el of document.querySelectorAll('[data-thumb]')) {
    const datei = el.dataset.thumb; if (thumbs[datei] === undefined) {
      thumbs[datei] = null;
      try { const f = await fotoBytes(datei, 480); thumbs[datei] = URL.createObjectURL(new Blob([f.data], { type: 'image/jpeg' })); } catch (e) { thumbs[datei] = ''; neuFehlt = true; }
      if (thumbs !== S.thumbs) return;
    }
    if (thumbs[datei]) { const img = document.createElement('img'); img.src = thumbs[datei]; img.alt = ''; el.replaceWith(img); }
  }
  if (neuFehlt) render();   // nicht lesbares Foto wird in Word zu [Foto fehlt: …] → Zähler und Hinweise nachziehen (einmal je Datei)
}
/** Fotos, deren Datei sich in der Vorschau nicht lesen ließ (S.thumbs[datei] === '') – in Word stünde dort [Foto fehlt: …] */
const fotosFehlen = () => Object.keys(S.thumbs).filter(d => S.thumbs[d] === '');

/* ---------- Bilder ---------- */
function drehungVon(datei) { const b = S.fk && S.fk.bilder && S.fk.bilder[datei]; return b ? +b.drehung || 0 : 0; }
/** Foto über seinen FotoKit-Schlüssel lesen (FotoKit ab 2.7.0, O2/O3): „Datei“ direkt in „Fotos“ oder „Unterordner/Datei“ – genau
    eine Ebene, „/“ als Trenner (wie pfadDa: erst der Ordner, dann die Datei). Ein Ordnerteil, der leer ist, „..“ heißt oder mit „_“
    oder „.“ beginnt, wird nicht gelesen. Wirft, wenn das Foto fehlt – die Aufrufer machen daraus [Foto fehlt: …]. */
async function fotoDatei(datei) {
  if (!S.fotosDir) throw new Error('Ordner „Fotos“ fehlt.');
  const teile = String(datei).split('/');
  if (teile.length === 1) return (await S.fotosDir.getFileHandle(datei)).getFile();
  const [ordner, name] = teile;
  if (teile.length !== 2 || !ordner || ordner === '..' || /^[_.]/.test(ordner)) throw new Error(`„${datei}“ liegt nicht in einem lesbaren Unterordner von „Fotos“.`);
  return (await (await S.fotosDir.getDirectoryHandle(ordner)).getFileHandle(name)).getFile();
}
async function fotoBytes(datei, max = 1600) {
  const file = await fotoDatei(datei);
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const turn = ((Math.round(drehungVon(datei) / 90) % 4) + 4) % 4, s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * s), h = Math.round(bmp.height * s), c = document.createElement('canvas');
    c.width = turn % 2 ? h : w; c.height = turn % 2 ? w : h;
    const ctx = c.getContext('2d'); ctx.translate(c.width / 2, c.height / 2); ctx.rotate(turn * Math.PI / 2); ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
    return { data: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
  } finally { bmp.close(); }
}
async function logoLaden() {
  if (S.logo) return S.logo;
  const hol = async n => new Uint8Array(await (await fetch(n, { cache: 'no-cache' })).arrayBuffer());
  S.logo = { logoSvg: await hol('assets/logo-schiffers.svg'), logoPng: await hol('assets/logo-schiffers.png') };
  return S.logo;
}

/* ---------- Word-Datei ---------- */
/** Logo, Unterschriften und Fotos für die Word-Datei; fehlen = Fotos, die sich nicht lesen ließen (→ [Foto fehlt: …]) */
async function bilderLaden(m) {
  const bilder = { ...(await logoLaden()), sig: {}, fotos: {} };
  for (const u of m.unterschriften) { const b = u.kuerzel && S.sig[sigKey(u.kuerzel)]; if (b) bilder.sig[u.kuerzel] = b; }
  const fehlen = [];
  // Alle Fotos im Bericht: Asbest-/KMF-Proben (label = Probe) und „[Abb: Datei]“ aus den Freitextfeldern (label = foto:Datei)
  for (const a of m.abschnitte) for (const x of a.inhalt) if (x.t === 'fig' && !(x.label in bilder.fotos)) {
    try { bilder.fotos[x.label] = await fotoBytes(x.datei); } catch (e) { bilder.fotos[x.label] = null; if (!fehlen.includes(x.datei)) fehlen.push(x.datei); }
  }
  return { bilder, fehlen };
}
async function wordBlob(m, geladen) {
  if (!m.proben.length && !m.brand) throw new Error('Keine Proben im Bericht.');   // Asbestbericht; der Brandbericht nennt fehlende Proben als Lücke
  const { bilder, fehlen } = geladen || await bilderLaden(m);
  const blob = await docx.Packer.toBlob(BerichtDocx.erstellen(docx, m, bilder));
  return { blob, m, fehlen };
}
const UNGESEHEN_MS = 3000;
/** Vor dem Speichern/Herunterladen: geänderte Daten aus ResultKit, LabelKit, Projektzentrale? Dann erst ansehen lassen. */
async function vorherNeuLesen(anlass) {
  await (S.fokusLauf || Promise.resolve()).catch(() => {});   // gerade beim Zurückkommen ins Fenster neu gelesen? Erst abwarten.
  const geaendert = await quellenAuffrischen(anlass).catch(() => []);
  // K1: inzwischen eine Datei am früheren Ort dazugekommen (z. B. von einer alten App-Fassung)? Dann einmal anhalten, damit die Zeile gelesen wird.
  // S.zweiOrteGesehen: was beim Öffnen bzw. beim letzten Anhalten schon dastand – eine Änderung erst durch den Fokus zählt als neu.
  const zwei = await zweiOrteZeigen(S.dir).catch(() => '');
  if (zwei && zwei !== S.zweiOrteGesehen) { S.zweiOrteGesehen = zwei; statusFest('<span class="warn">App-Dateien liegen an zwei Orten – lies bitte die gelbe Zeile oben und klick dann noch einmal.</span>'); return true; }
  await anlagenLesen().catch(() => {}); render();   // Anlagen frisch: inzwischen in FotoKit/PlanKit erstellt oder geändert?
  // Eben erst neu gelesen (Fokus und Klick fast gleichzeitig, z. B. direkt auf „Speichern“ aus ResultKit zurück): auch dann einmal anhalten
  const ungesehen = S.ungesehen && Date.now() - S.ungesehen < UNGESEHEN_MS;
  S.ungesehen = 0;
  if (!geaendert.length && !ungesehen) return false;
  statusFest('<span class="warn">Die Daten haben sich inzwischen geändert – schau dir die Vorschau an und klick dann noch einmal.</span>');
  return true;
}
/** Statuszeile, die ein Neuzeichnen kurz übersteht (bis zur nächsten eigenen Eingabe, höchstens 8 s) */
function statusFest(html) { S.statusFest = { html, bis: Date.now() + 8000 }; $('status').innerHTML = html; }
const dateiDa = async (dir, name) => { try { await dir.getFileHandle(name); return true; } catch (e) { return false; } };
async function freierName(dir, name) { for (let i = 2; ; i++) { const n = name.replace(/\.docx$/i, ` (${i}).docx`); if (!(await dateiDa(dir, n))) return n; } }
async function speichern() {
  const knopf = $('btnErstellen');
  knopf.disabled = true; fehlerErledigt(FEHLER_VERSUCH);
  try { if (await vorherNeuLesen('speichern')) return; } finally { knopf.disabled = modell().sperren.length > 0; }
  let m0 = modell();
  if (m0.sperren.length) { fehler('Nicht gespeichert – ' + m0.sperren.join(' ')); return; }   // Knopf ist dann ohnehin aus
  // m4: ohne Proben vor jeder Rückfrage und bevor „Mitteilungen“ angelegt wird
  if (!m0.brand && !m0.proben.length) { fehler('Nicht gespeichert – im Asbestbericht ist keine Probe (keine Asbestergebnisse aus ResultKit).'); return; }
  if (!(await brandRueckfrage(m0, 'speichern'))) return;
  knopf.disabled = true; uebergabeZeigen(''); S.speichert = true;   // während der Rückfragen nichts nachladen – der Bericht entsteht aus dem geprüften Stand
  try {
    if (!(await erlaubt(S.dir, true))) throw new Error('Kein Schreibzugriff auf den Projektordner.');
    const ziel = await SO.unter(S.dir, ['Mitteilungen'], true);
    let geladen = await bilderLaden(m0);   // vor den Rückfragen: ein nicht lesbares Foto ist auch eine Lücke
    let offen0 = BerichtLuecken.offene(m0, geladen.fehlen);
    // ab 1.38.0 (Dr. S, 23.12.2026): mit Lücken „…_ENTWURF.docx“ – der fertige Name entsteht erst mit „Entwurf ist fertig“ in der Projektzentrale
    const zielName = () => offen0.length ? T.entwurfName(m0.dateiname) : m0.dateiname;
    let name = zielName(), neueNr = 0;
    const da = await dateiDa(ziel, name), fertigDa = name !== m0.dateiname && await dateiDa(ziel, m0.dateiname);
    const imBuero = n => beimBuero(n).catch(() => ({ unklar: true }));
    // Entwurf: auch die fertige Datei dieser Nummer kann schon beim Büro sein – dann ist die nächste Mitteilung dran
    const buero = (fertigDa && await imBuero(m0.dateiname)) || (da && await imBuero(name)) || null;
    if (da || buero) {
      // Datei gibt es schon: Ersetzen / daneben / abbrechen – ist sie schon beim Büro, wird nicht ersetzt
      const naechste = await naechsteMitteilung(), alt = fertigDa && buero ? m0.dateiname : name;
      // ab 1.28.0 (B11): mit Mitteilungs-Ebene nie „Als n. Mitteilung speichern“ – eine Datei ohne Eintrag kennt die Projektzentrale nicht
      if (S.mt && buero) { statusFest(`<span class="warn">${esc(buero.unklar ? `Ob „${alt}“ schon beim Büro ist, ließ sich nicht prüfen` : `„${alt}“ ist inzwischen beim Büro`)} – nicht gespeichert. Ändern geht über „Zurückholen“ in der Projektzentrale.</span>`); return; }
      const neben = da ? await freierName(ziel, name) : name, wahl = await ersetzenFragen(alt, buero, naechste, neben);
      if (wahl === 'abbrechen') { statusFest(esc(`Nicht gespeichert – „${alt}“ ist unverändert.`)); return; }
      if (wahl === 'daneben') name = neben;
      if (wahl === 'naechste') {   // Nummer erst nach allen Rückfragen übernehmen – bei Abbruch bleibt das Formular, wie es war
        neueNr = naechste; m0 = modell({ mitteilung: naechste });
        if (m0.sperren.length) { fehler('Nicht gespeichert – ' + m0.sperren.join(' ')); return; }
        geladen = await bilderLaden(m0); offen0 = BerichtLuecken.offene(m0, geladen.fehlen);
        name = zielName(); if (await dateiDa(ziel, name)) name = await freierName(ziel, name);
      }
    }
    const istEntwurf = offen0.length > 0;
    // ab 1.29.1 eigener Dialog statt Browser-confirm; Enter = Als Entwurf speichern (wie bisher OK), Esc = Abbrechen
    if (offen0.length && await frage({ titel: offen0.length === 1 ? 'Noch 1 Lücke im Bericht' : `Noch ${offen0.length} Lücken im Bericht`,
      text: `Gelb markiert:\n${offen0.join('\n')}\n\nAls Entwurf speichern? ${offen0.length === 1 ? 'Die Lücke steht' : 'Die Lücken stehen'} dann gelb in „${name}“. In Word fertig schreiben, danach in der Projektzentrale „Entwurf ist fertig“ klicken.`,
      knoepfe: [{ wert: 'ja', text: 'Als Entwurf speichern', klasse: 'primary', standard: true }, { wert: '', text: 'Abbrechen' }] }) !== 'ja') { render(); return; }
    if (neueNr) { S.form.mitteilung = neueNr; S.form.mitteilungAm = new Date().toISOString(); formMerken('mitteilung', 'mitteilungAm'); render(); }
    S.statusFest = null; $('status').textContent = 'Word-Datei wird erstellt …';
    const { blob, m, fehlen } = await wordBlob(m0, geladen);
    const fh = await ziel.getFileHandle(name, { create: true });
    let w; try { w = await fh.createWritable(); } catch (e) { throw new Error(`„${name}“ lässt sich nicht schreiben – ist die Datei noch in Word geöffnet?`); }
    await w.write(blob); await w.close();
    const zurueck = await (await fh.getFile()).arrayBuffer();
    if (zurueck.byteLength !== blob.size) throw new Error('Gespeicherte Datei ist unvollständig – bitte erneut versuchen.');
    clearTimeout(S.zustand.geplant);
    // Protokoll: welche Dateien als Anlage dazugehören (für die Übergabe: Pfade im Projektordner), wie viele Lücken beim Speichern offen waren,
    // Nummer und Datum (beim nächsten Öffnen: eine Nummer, die es schon gibt, und das Datum dazu werden nicht mehr vorgeschlagen)
    // ab 1.28.0 (B12, nur bei mehreren Mitteilungen): Kennung der Mitteilung und Form des Brandberichts im Eintrag – oben in der Datei nichts Neues (K7)
    const mtFelder = S.mt ? { mitteilungId: S.mt.id, ...(m.brand && m.brand.titel ? { titel: m.brand.titel } : {}) } : {};
    const prot = await zustandSchreiben({ datei: istEntwurf ? m0.dateiname : name, ...(istEntwurf ? { entwurf: name } : {}), am: new Date().toISOString(), von: ich(), art: T.berichtsart(S.form), mitteilung: +S.form.mitteilung || 1, ...mtFelder, datum: S.form.datum || '',
      anlagen: m.anlagenDateien, anlagenListe: m.anlagenListe, luecken: BerichtLuecken.offene(m, fehlen).length })
      .catch(e => { fehler('Bericht gespeichert, Angaben dazu nicht: ' + (e && e.message || e)); return null; });
    if (window.MosaikLeiste) MosaikLeiste.aktualisieren();
    // Mitteilungs-Ebene: die neue Datei kennen und die Wahl neu bestimmen – sonst zeigte die Kachel weiter „in Arbeit“ (Codex #41, Runde 15)
    if (S.mt) { S.mtWord = [...(S.mtWord || []).filter(w => w.name !== name), { name, t: Date.now() }]; await mtBueroAuffrischen({ immer: true }).catch(() => {}); }   // liest „Mitteilungen“ dabei neu
    const unlesbar = (prot && prot.unlesbar) || S.zustand.unlesbar; if (unlesbar) unlesbarZeigen();
    statusFest((istEntwurf ? `<span class="ok">✓ Als Entwurf gespeichert: Mitteilungen/${esc(name)}</span> · in Word fertig schreiben, dann in der Projektzentrale „Entwurf ist fertig“`
      : `<span class="ok">✓ Gespeichert: Mitteilungen/${esc(name)}</span>`) + (fehlen.length ? ` · Foto(s) nicht lesbar: ${esc(fehlen.join(', '))}` : '')
      + (unlesbar ? ` · Nicht in ${esc(ZUSTAND_DATEI)} vermerkt (Datei nicht lesbar) – nach „Neu anlegen“ wird er nachgetragen.` : ''));
    if (prot !== null) wahlZeigen(modell());   // „Noch nicht gemerkt – wird beim Speichern gemerkt“ gilt jetzt nicht mehr
    uebergabeZeigen(istEntwurf ? '' : name, m0);
    if (!istEntwurf) geaendertZeigen(modell());   // während des Speicherns weitergetippt
  } catch (e) {
    $('status').textContent = ''; fehler('Speichern fehlgeschlagen: ' + (e && e.message || e));
  } finally { S.speichert = false; knopf.disabled = modell().sperren.length > 0; }
}
/** Rückfrage „gibt es schon“ mit drei Knöpfen; Abbrechen ist der Standard (Fokus, Esc).
    Schon beim Büro: kein „Ersetzen“, stattdessen „Als n. Mitteilung speichern“. → 'ersetzen' | 'daneben' | 'naechste' | 'abbrechen' */
function ersetzenFragen(name, buero, naechste, neben) {
  const d = $('dlgErsetzen'), am = buero && Date.parse(buero.erstellt) ? tagDE(Date.parse(buero.erstellt)) : '';
  $('ersTitel').textContent = buero ? (buero.unklar ? 'Büro-Stand unklar' : 'Schon beim Büro') : 'Datei gibt es schon';
  $('ersText').textContent = buero
    ? (buero.unklar ? `Ob „${name}“ schon beim Büro ist, ließ sich nicht prüfen – als nächste Mitteilung speichern?`
      : `„${name}“ ist schon beim Büro${am ? ` (übergeben am ${am})` : ''} – als nächste Mitteilung speichern?`)
    : `„${name}“ gibt es schon in „Mitteilungen“. Was soll passieren?`;
  $('ersErkl').innerHTML = [
    buero ? `<li><b>Als ${naechste}. Mitteilung speichern</b>: neuer Bericht mit der Nummer ${naechste}, der übergebene bleibt unverändert.</li>`
      : '<li><b>Ersetzen</b>: Die vorhandene Datei wird überschrieben – auch was dort schon in Word ergänzt wurde.</li>',
    `<li><b>Daneben speichern</b>: neue Datei „${esc(neben)}“, die vorhandene bleibt.</li>`,
    '<li><b>Abbrechen</b>: nichts wird gespeichert.</li>'].join('');
  $('ersErsetzen').hidden = !!buero; $('ersNaechste').hidden = !buero;
  $('ersNaechste').textContent = `Als ${naechste}. Mitteilung speichern`;
  $('ersDaneben').textContent = `Daneben als „${(neben.match(/\(\d+\)(?=\.docx$)/i) || ['(2)'])[0]}“ speichern`;   // gleiche Nummer wie in der Erklärung
  d.returnValue = '';
  d.showModal(); $('ersAbbrechen').focus();
  return new Promise(res => d.addEventListener('close', () => res(['ersetzen', 'daneben', 'naechste'].includes(d.returnValue) ? d.returnValue : 'abbrechen'), { once: true }));
}
/** Büroaufgaben des Projekts lesen (nur lesen; Ort wie BüroKit: spektron-ordner.js, Bereich „buero“) und prüfen, ob eine die Datei nennt. */
async function beimBuero(datei) {
  const b = await bueroLesen();
  return b ? V.beimBuero(b.aufgaben, b.vermerke, datei) : null;
}
/** Büroaufgaben und Vermerke des Projekts (BUEROKIT-AUFGABEN v1 und frühere Büroübergaben) → { aufgaben, vermerke } | null (kein Ordner) */
/** Beim Zurückkommen ins Fenster: Büro-Stand der gewählten Mitteilung neu lesen – nach „Zurückholen“ in der Projektzentrale geht Speichern
    wieder, ohne das Projekt neu zu öffnen (Codex #41); inzwischen übergeben → wieder nur Entwurf. → true, wenn sich etwas geändert hat. */
async function mtBueroAuffrischen(o) {
  const mt = S.mt, dir = S.dir; if (!mt || !BM) return false;
  // noch kein Büro-Ordner = keine Aufgaben (nicht „nicht lesbar“) – Word-Dateien und Berichte trotzdem neu (Codex #41, Runde 25)
  const buero = await bueroLesen().then(b => b || { aufgaben: [], vermerke: [] }).catch(() => null);
  // auch die Word-Dateien in „Mitteilungen“ neu lesen – ein anderes Fenster oder ein Kollege kann inzwischen gespeichert, gelöscht oder
  // umbenannt haben; sonst stimmten Kacheln und Nummer nicht mehr (Codex #41, Runde 16)
  const word = await mitteilungenListe().catch(() => null);
  // … und die gespeicherten Berichte (ein anderes Fenster kann gespeichert haben)
  const berichte = await (async () => { const z = await SO.ort(dir, 'berichtkit'); if (!z.dir) return null; const r = await leseJson(z.dir, ZUSTAND_DATEI); if (!r) return null; const d = zustandAus(r.text); return Array.isArray(d.berichte) ? d.berichte : null; })().catch(() => null);
  if (S.dir !== dir || S.mt !== mt) return false;
  // Büro nicht lesbar (Ordner oder eine Datei): wie beim Öffnen sichtbar machen, statt den alten Stand still stehen zu lassen –
  // beim Speichern sperrt der Büro-Check ohnehin (Codex #41, letzte Runde); wieder lesbar → Zeile weg
  const istUnlesbar = h => h === BUERO_UNLESBAR;
  if (!buero) { if (S.mtHinweise.some(istUnlesbar)) return false; S.mtHinweise.push(BUERO_UNLESBAR); return true; }
  const warUnlesbar = S.mtHinweise.some(istUnlesbar);
  if (warUnlesbar) S.mtHinweise = S.mtHinweise.filter(h => !istUnlesbar(h));
  if (word) S.mtWord = word;
  // die gelesenen Berichte auch für die Anlagen danach (anlagenLesen nimmt sie als feste Listen) – Codex #41, Runde 25
  if (berichte) S.zustand.berichte = berichte;
  const n = BM.bestimmen({ pj: S.pj, link: mt.id, word: S.mtWord || [], aufgaben: BM.aufgabenFuerListe(buero.aufgaben, buero.vermerke), berichte: S.zustand.berichte });
  // auch eine neue Übergabe (zurückgeholt und wieder übergeben, andere feste Liste) zählt – nicht nur „beim Büro ja/nein“ (Codex #41, Runde 13)
  // … und über alle Mitteilungen: die feste Liste einer anderen entscheidet mit, was hier angeboten wird (Codex #41, Runde 14)
  const eine = x => [!!x.fest, x.aufgabe ? x.aufgabe.id : '', x.aufgabe && Array.isArray(x.aufgabe.anlagen) ? x.aufgabe.anlagen : []];
  // … samt Sperren, Hinweisen und Kacheln (z. B. eine wieder aufgetauchte Datei macht eine Nummer strittig; Codex #41, Runde 24)
  const sig = x => JSON.stringify([x.nr, eine(x), x.sperren || [], x.hinweise || [], x.kacheln || [], (x.l && x.l.mitteilungen || []).map(y => [y.id || '', y.nr, y.datei || '', y.zustand || '', ...eine(y)])]);
  if (!n || n.id !== mt.id || (sig(n) === sig(mt) && !(o && o.immer))) return warUnlesbar;
  // die ganze Wahl ersetzen (auch Liste und Zeile der Mitteilung) – sonst rechnete der Filter mit dem alten Stand weiter,
  // z. B. mit Aufträgen aus der festen Liste einer zurückgeholten Übergabe (Codex #41, Runde 4)
  S.mt = { ...n, quelle: mt.quelle }; S.mtHinweise = [...n.hinweise];   // Hinweise mit dem neuen Stand (Codex #41, Runde 27)
  // gilt jetzt eine andere Nummer (Datei wieder da), auch im Formular – sonst speicherte BerichtKit unter der alten (Codex #41, Runde 26)
  if (n.nr !== mt.nr && S.form) { S.form.mitteilung = n.nr; meldung(`Diese Mitteilung ist als ${n.nr}. Mitteilung gespeichert – BerichtKit nimmt jetzt diese Nummer.`); }
  if (n.fest !== mt.fest) meldung(n.fest ? `Die ${mt.nr}. Mitteilung ist inzwischen beim Büro – hier nur noch „Entwurf herunterladen“.` : `Die ${mt.nr}. Mitteilung ist nicht mehr beim Büro – Speichern geht wieder.`);
  return true;
}
async function bueroLesen() {
  // Fehler beim Suchen des Büro-Ordners (Netzlaufwerk, Rechte) gehen weiter – nur ein sicher fehlender Ordner heißt „keine Aufgaben“;
  // sonst ginge beim Speichern still das Ersetzen einer übergebenen Mitteilung (Codex #41, Runde 28; bis 1.27.0 genauso abgefangen)
  const o = await SO.ort(S.dir, 'buero'), aufgaben = [], vermerke = [];
  if (!o.dir) return null;
  // Eine vorhandene Büro-Datei, die sich nicht lesen oder nicht als JSON lesen lässt, macht den Büro-Stand „nicht prüfbar“ (Fehler geht
  // weiter → beim Speichern kein „Ersetzen“, mit Mitteilungs-Ebene gar nicht) – nie still überspringen (Bastis Prüffall vor dem Merge, 29.11.2026).
  // Nur eine fehlende auftrag.json in einem Unterordner (dann ist es keine frühere Büroübergabe) bleibt ein stilles „nicht dabei“.
  const lies = async (d, n, fehltOk) => {
    let text;
    try { text = await (await (await d.getFileHandle(n)).getFile()).text(); }
    catch (e) { if (fehltOk && e && e.name === 'NotFoundError') return null; throw new Error(`Büro-Datei „${n}“ nicht lesbar`); }
    try { return JSON.parse(text); } catch (e) { throw new Error(`Büro-Datei „${n}“ nicht lesbar`); }
  };
  for await (const h of o.dir.values()) {
    if (h.kind !== 'directory') continue;
    if (h.name === 'aufgaben' || h.name === 'vermerke') {
      for await (const f of h.values()) {
        if (f.kind !== 'file' || !/\.json$/i.test(f.name)) continue;
        const x = await lies(h, f.name); if (!x || x.format !== 'spektron-buerokit' || x.version !== 1) continue;
        if (x.typ === 'aufgabe') aufgaben.push(x); else if (x.typ === 'vermerk') vermerke.push(x);
      }
    } else {   // frühere Büroübergaben der Projektzentrale (bis 1.27): <id>/auftrag.json + rueckmeldung-*.json (wie buero-aufgaben.js altLesen)
      const x = await lies(h, 'auftrag.json', true);
      if (!x || x.format !== 'spektron-buero' || !x.content) continue;
      const a = { id: x.id, art: 'gutachten', word: x.content.word, erstellt: x.created }, ev = [];
      for await (const f of h.values()) if (f.kind === 'file' && /^rueckmeldung-[0-9a-zA-Z-]+\.json$/.test(f.name)) {
        const e = await lies(h, f.name); if (e && e.format === 'spektron-buero' && e.orderId === x.id && e.payload) ev.push(e);
      }
      ev.sort((p, q) => String(p.at).localeCompare(String(q.at)) || String(p.id).localeCompare(String(q.id)));
      for (const e of ev) {
        if (e.type === 'revise' && e.payload.content && e.payload.content.word) a.word = e.payload.content.word;
        if (e.type === 'withdraw') vermerke.push({ id: String(e.id), aufgabe: x.id, schritt: 'geloescht', wert: true, zeit: e.at });
      }
      aufgaben.push(a);
    }
  }
  return { aufgaben, vermerke };
}
/** Nach dem Speichern: in der Projektzentrale „Ans Büro übergeben“ – Word-Datei und Prüfberichte dort vorbelegt. */
function uebergabeZeigen(datei, m) {
  S.gespeichert = datei && m ? berichtInhalt(m) : ''; S.geaendert = false;
  const a = $('btnUebergabe'); if (!a) return;
  a.hidden = !datei || !S.dir;
  // ab 1.28.0: mit gewählter Mitteilung zurück zu genau dieser (die Projektzentrale wählt sie dann vor)
  const mt = S.mt ? `&mitteilung=${encodeURIComponent(S.mt.id)}` : '';
  a.href = datei && S.dir ? `../Projektzentrale/#projekt=${encodeURIComponent(S.dir.name)}&uebergabe=${encodeURIComponent('Mitteilungen/' + datei)}${mt}` : '#';
  // D19 (Audit Lauf 4): gleich danach gegenlesen – LektorKit öffnet Projekt und Datei direkt (#projekt=…&datei=Mitteilungen/…)
  const l = $('btnLektor');
  if (l){ l.hidden = a.hidden; l.href = datei && S.dir ? `../lektorkit/#projekt=${encodeURIComponent(S.dir.name)}&datei=${encodeURIComponent('Mitteilungen/' + datei)}${mt}` : '#'; }
  aktionenZeigen();
}
/** „Ans Büro übergeben →“: im Fenster „projektzentrale“ (wie ⌂ in der Leiste) – die Leiste lädt dort neu, auch wenn nur #… anders ist */
function uebergabeKlick(ev) {
  const a = ev.currentTarget; if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey || a.hidden || !window.MosaikLeiste || !MosaikLeiste.oeffnen) return;
  ev.preventDefault(); MosaikLeiste.oeffnen(a.href, 'projektzentrale');
}
async function herunterladen() {
  fehlerErledigt(FEHLER_VERSUCH);
  try {
    if (await vorherNeuLesen('herunterladen')) return;
    const m0 = modell();
    if (!m0.brand && !m0.proben.length) { fehler('Nicht erstellt – im Asbestbericht ist keine Probe (keine Asbestergebnisse aus ResultKit).'); return; }   // m4
    if (!(await brandRueckfrage(m0, 'herunterladen'))) return;   // M2: auch vor dem Entwurf
    const { blob, m, fehlen } = await wordBlob(m0.sperren.length ? T.alsEntwurf(m0) : m0);
    const dateiname = BerichtLuecken.offene(m, fehlen).length ? T.entwurfName(m.dateiname) : m.dateiname;   // mit Lücken wie beim Speichern (1.38.0)
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = dateiname; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) { fehler('Erstellen fehlgeschlagen: ' + (e && e.message || e)); }
}

/* ---------- Einstellungen (Archivordner: _Spektron-BerichtKit.json) ---------- */
async function einstellungenOeffnen() {
  // Startseite (noch kein Projekt offen): Namen, Rollen und Labor des Büros erst lesen – sonst stünde das Fenster leer da
  if (!S.dir) { S.archivOk = !!S.archiv && await erlaubt(S.archiv, true); await archivLesen(); }
  const c = S.cfg || { personen: {} }, pers = c.personen || {};
  const liste = [...S.mitarbeiter.map(p => p.ordnerKuerzel), ...Object.keys(pers)].filter((k, i, a) => k && a.indexOf(k) === i);
  $('eLabor').value = c.labor || '';
  $('ePersonen').innerHTML = liste.length ? liste.map(k => {
    const p = pers[k] || {}, ma = S.mitarbeiter.find(x => x.ordnerKuerzel === k) || {};
    const vorschlag = T.person({ personen: { [k]: { ...p, satz: '' } } }, S.mitarbeiter, k);
    return `<tr data-k="${esc(k)}"><td>${esc(k)}</td>
      <td><input type="text" data-f="name" value="${esc(p.name || '')}" placeholder="${esc(ma.name || '')}" title="Leer = Name aus der Projektzentrale; z. B. mit akademischem Grad"></td>
      <td><select data-f="geschlecht"><option value="">${({ w: 'Frau (Standard)', m: 'Herr (Standard)' })[T.anredeStandard(p.name || ma.name || '')] || '–'}</option><option value="w" ${p.geschlecht === 'w' ? 'selected' : ''}>Frau</option><option value="m" ${p.geschlecht === 'm' ? 'selected' : ''}>Herr</option></select></td>
      <td><select data-f="rolle"><option value="">nicht festgelegt (gilt als SV)</option><option value="sv" ${p.rolle === 'sv' ? 'selected' : ''}>Sachverständige(r)</option><option value="mt" ${p.rolle === 'mt' ? 'selected' : ''}>Messtechniker(in)</option></select></td>
      <td><input type="text" data-f="satz" value="${esc(p.satz || '')}" placeholder="${esc(vorschlag ? vorschlag.satz : '')}" title="„… wurde durch ___ entnommen“ – leer = Vorschlag"></td>
      <td>${S.sig[sigKey(k)] ? '<span class="ok">✓ vorhanden</span>' : `<span class="klein">fehlt (${esc(k)}.png)</span>`}</td></tr>`;
  }).join('') : '<tr><td colspan="6" class="klein">Keine Namensliste – in der Projektzentrale unter Mitarbeiter anlegen.</td></tr>';
  $('eHinweis').textContent = S.cfgOrt === 'lokal' ? 'Archivordner nicht verbunden – Einstellungen werden nur in diesem Browser gespeichert. Öffnen Sie BerichtKit aus der Projektzentrale, damit sie für alle gelten.' : '';
  $('dlgEinstellungen').showModal();
}
async function einstellungenSpeichern() {
  const personen = {};
  for (const tr of $('ePersonen').querySelectorAll('tr[data-k]')) {
    const p = {}; for (const el of tr.querySelectorAll('[data-f]')) if (el.value.trim()) p[el.dataset.f] = el.value.trim();
    if (Object.keys(p).length) personen[tr.dataset.k] = p;   // Rolle wird auch als „sv“ gespeichert – sonst bliebe sie „nicht festgelegt“
  }
  const neu = { format: 'spektron-berichtkit', version: 1, hinweis: 'Einstellungen von BerichtKit (Spektron) – Namen, Rollen, Labor. Nicht von Hand bearbeiten.',
    labor: $('eLabor').value.trim(), personen, geaendert: new Date().toISOString(), geaendertMit: 'BerichtKit ' + APP_VERSION };
  const text = JSON.stringify(neu, null, 1);
  try {
    if (S.cfgOrt === 'archiv' && S.archiv) {
      if (!(await erlaubt(S.archiv, true))) throw new Error('Kein Schreibzugriff auf den Archivordner.');
      const jetzt = await leseJson(S.archiv, CFG_DATEI).catch(() => 'unlesbar');
      if (jetzt === 'unlesbar') {   // nie still überschreiben – die Namen und Rollen darin wären weg
        if (await frage({ titel: 'Einstellungen nicht lesbar',
          text: `Die Datei „${CFG_DATEI}“ im Archivordner lässt sich nicht lesen – vielleicht wird sie gerade geändert oder ist beschädigt. Beim Überschreiben gelten nur noch die Namen, Rollen und das Labor, die du hier siehst.`,
          knoepfe: [{ wert: 'ja', text: 'Überschreiben', klasse: 'warnung' }, { wert: '', text: 'Abbrechen', standard: true }] }) !== 'ja') return;
      } else if ((jetzt ? jetzt.text : null) !== S.cfgText && await frage({ titel: 'Einstellungen inzwischen geändert',
        text: 'Jemand anderes hat die Einstellungen in der Zwischenzeit geändert. Mit dieser Fassung überschreiben oder nichts speichern?',
        knoepfe: [{ wert: 'ja', text: 'Überschreiben', klasse: 'warnung' }, { wert: '', text: 'Abbrechen', standard: true }] }) !== 'ja') return;
      const fh = await S.archiv.getFileHandle(CFG_DATEI, { create: true }), w = await fh.createWritable(); await w.write(text); await w.close();
      const zurueck = await (await fh.getFile()).text(); if (zurueck !== text) throw new Error('Zurücklesen stimmt nicht.');
      S.cfgText = text;
    } else localStorage.setItem('berichtkit:cfg', text);
    const laborAlt = S.cfg.labor || '';
    S.cfg = neu; vorgabenNeu();   // Labor, Rollen → Vorgaben neu; ein eigenes Labor, das dem bisherigen Standard entsprach, folgt dem neuen
    $('dlgEinstellungen').close();
    if ('labor' in S.eigen && (!S.eigen.labor || S.eigen.labor === laborAlt)) eigenWeg('labor');
    render();
  } catch (e) { await melden('Einstellungen nicht gespeichert', String(e && e.message || e)); }
}

/* ---------- Eingaben ---------- */
function setze(k, v) { S.form[k] = v; formMerken(k); render(); }
function verbinden() {
  $('btnWaehlen').onclick = waehlen; $('btnAsbest').onclick = zumAsbestbericht; $('btnArtVorschau').onclick = zurVorschau; $('btnUebergabe').onclick = uebergabeKlick;
  $('btnMehr').onclick = mehrOeffnen; $('ueberZu').onclick = () => $('dlgUeber').close();
  $('eAbbrechen').onclick = () => $('dlgEinstellungen').close(); $('eSpeichern').onclick = einstellungenSpeichern;
  $('btnErstellen').onclick = speichern; $('btnLaden').onclick = herunterladen;
  $('lueckenZaehler').onclick = zurLuecke;
  $('fDatum').onchange = e => setze('datum', e.target.value);
  $('fMitteilung').onchange = e => { S.form.mitteilung = Math.max(1, Math.floor(+e.target.value) || 1); S.form.mitteilungAm = new Date().toISOString(); formMerken('mitteilung', 'mitteilungAm'); render(); };
  $('fEingang').onchange = e => setze('eingangsdatum', e.target.value);
  $('fAuftrag').onchange = e => setze('auftragsdatum', e.target.value);
  $('fAg').oninput = e => { S.form.agSatz = e.target.value; formMerken('agSatz'); const m = modell(); vorschau(m.sperren.length ? T.alsEntwurf(m) : m); geaendertZeigen(m);
    lueckenZeigen(BerichtLuecken.zuordnen(BerichtLuecken.offene(m, fotosFehlen()), T.berichtsart(S.form), m.lueckenFelder)); };
  $('fAg').onchange = () => render();
  $('fPn').onchange = e => { const k = e.target.value, mtAlt = S.form.mt; S.form.probenehmer = k; if (k && rolle(k) === 'mt') S.form.mt = k; else if (S.form.mt && S.form.mt !== k && rolle(S.form.mt) === 'mt') S.form.mt = '';
    S.form.pnQuelle = 'hand'; formMerken('probenehmer', 'pnQuelle', ...(S.form.mt !== mtAlt ? ['mt'] : [])); render(); };
  $('btnPnOk').onclick = () => bestaetigen('probenehmer');
  $('btnVersOk').onclick = () => bestaetigen('versicherer');
  $('btnSvOk').onclick = () => bestaetigen('sv');
  $('hinweise').addEventListener('click', e => {
    const ok = e.target.closest('[data-ok]'); if (ok) { bestaetigen(ok.dataset.ok); return; }
    const nein = e.target.closest('[data-nein]'); if (nein) { rolleAnnahme(nein.dataset.nein, 'keine'); return; }
    if (e.target.closest('[data-aktion="einstellungen"]')) einstellungenOeffnen();
    const art = e.target.closest('[data-aktion="zur-art"]'); if (art) { wahlArtKlick(art.dataset.art); return; }
    const zur = e.target.closest('[data-aktion="rolle-zurueck"]'); if (zur) rolleWaehlen(zur.dataset.l.split(','), '', null);
  });
  // Neue Person: „als …“ wieder nach den Einstellungen; gleiche Rolle wie in den Einstellungen = keine eigene Wahl
  $('fSv').onchange = e => { S.form.sv = e.target.value; S.form.svOk = e.target.value; S.form.rolle1 = ''; formMerken('sv', 'svOk', 'rolle1'); render(); };   // selbst gewählt = bestätigt
  $('fMt').onchange = e => { S.form.mt = e.target.value; S.form.rolle2 = ''; formMerken('mt', 'rolle2'); render(); };
  // Gleich wie in den Einstellungen = keine eigene Wahl – aber nur, wenn die Rolle dort festgelegt ist; sonst gilt die Wahl hier ausdrücklich
  const rolleWahl = (k, v) => v === rolle(k) && T.rolleFestgelegt(S.cfg, k) ? '' : v;
  $('fR1').onchange = e => setze('rolle1', rolleWahl(S.form.sv, e.target.value));
  $('fR2').onchange = e => setze('rolle2', rolleWahl(S.form.mt, e.target.value));
  document.querySelectorAll('input[name=deckblatt]').forEach(r => { r.onchange = () => setze('deckblatt', r.value); });
  $('btnDeckblattAuto').onclick = () => setze('deckblatt', '');
  $('fLabor').onchange = e => setze('labor', e.target.value.trim());
  $('fVers').onchange = e => setze('versicherer', e.target.value.trim());
  document.querySelectorAll('input[name=variante]').forEach(r => { r.onchange = () => setze('variante', r.value); });
  document.querySelectorAll('input[name=einbau]').forEach(r => { r.onchange = () => setze('einbau', r.value); });
  // Brand-Seite: je Feld eine eigene Angabe in form.brand (bleibt bei Änderungen der Kollegen an anderen Feldern erhalten)
  const setzeBrand = (werte) => { S.form.brand = { ...(S.form.brand || {}), ...werte }; formMerken(...Object.keys(werte).map(k => ['brand', k])); render(); };
  // Berichtswahl: Berichtsart (umschalten, ggf. mit Rückfrage) und Form (eigene Angabe unter form[art][feld])
  wahlBauen();
  $('wahlArt').addEventListener('click', e => { const b = e.target.closest('.sp-kachel'); if (b && !b.disabled) wahlArtKlick(b.dataset.art); });
  $('wahlForm').addEventListener('click', e => {
    const b = e.target.closest('.sp-kachel'), a = T.BERICHTSARTEN.find(x => x.art === S.art), fo = a && a.form;
    if (!b || !fo || S.laedt || S.artWechsel || b.getAttribute('aria-pressed') === 'true') return;
    S.form[S.art] = { ...(S.form[S.art] || {}), [fo.feld]: b.dataset.form }; formMerken([S.art, fo.feld]); render();
  });
  $('btnWahlJa').onclick = () => { const art = S.wahlFrage; if (art && !S.laedt && !S.artWechsel) wahlWechseln(art); };
  $('wahlMt').addEventListener('click', e => { const b = e.target.closest('[data-mt]'); if (b) mitteilungWaehlen(b.dataset.mt).catch(x => fehler('Mitteilung nicht gewechselt: ' + (x && x.message || x))); });
  $('btnWahlNein').onclick = wahlNein;
  $('wahlRueckfrage').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); wahlNein(); } });
  $('fbUmfang').addEventListener('change', e => { const k = e.target.dataset.umfang; if (k) setzeBrand({ umfang: { ...((S.form.brand || {}).umfang || {}), [k]: e.target.checked } }); });
  $('fbBrandort').onchange = e => setzeBrand({ brandort: e.target.value.trim() });
  document.querySelectorAll('input[name=brAnw]').forEach(r => { r.onchange = () => setzeBrand({ nurBuero: r.value === 'buero', teilnehmerliste: r.value === 'teilnehmer' }); });
  $('fbAnwesende').onchange = e => setzeBrand({ anwesende: e.target.value.trim() });
  $('fbPerson2').onchange = e => setzeBrand({ person2: e.target.value });
  $('fbTabellen').onchange = e => setzeBrand({ tabellen: e.target.checked });
  $('fbReferenz').onchange = e => setzeBrand({ referenz: e.target.value });
  $('fbReferenzGrund').onchange = e => setzeBrand({ referenzGrund: e.target.value.trim() });
  $('fbGb').onchange = e => setzeBrand({ gb: e.target.value });
  $('fbUebrige').onchange = e => setzeBrand({ uebrige: e.target.checked });
  $('fbBereich').onchange = e => setzeBrand({ bereich: e.target.value.trim() });
  $('fbBereich2').onchange = e => setzeBrand({ bereich2: e.target.value.trim() });
  $('fbGb2').onchange = e => setzeBrand({ gb2: e.target.value });
  // Freitextfelder: beim Tippen merken und die Vorschau nachziehen (ohne das Formular neu zu zeichnen – der Cursor bleibt), beim Verlassen alles neu
  const brandLive = (feld, v) => { S.form.brand = { ...(S.form.brand || {}), [feld]: v }; formMerken(['brand', feld]); const m = modell(); vorschau(m.sperren.length ? T.alsEntwurf(m) : m); geaendertZeigen(m);
    lueckenZeigen(BerichtLuecken.zuordnen(BerichtLuecken.offene(m, fotosFehlen()), T.berichtsart(S.form), m.lueckenFelder)); };
  for (const [id, feld] of BRAND_TEXTE) { $(id).oninput = e => brandLive(feld, e.target.value); $(id).onchange = () => render(); }
  document.querySelectorAll('select.foto-einfuegen').forEach(sel => { sel.onchange = () => {
    const datei = sel.value, ta = $(sel.dataset.fuer), feld = (BRAND_TEXTE.find(([id]) => id === sel.dataset.fuer) || [])[1];
    sel.value = ''; if (!datei || !ta || !feld) return;
    setzeBrand({ [feld]: abbEinfuegen(ta, datei) }); ta.focus();
  }; });
  // ab 1.30.0: Diktat aus ChatGPT – „Diktat einfügen …“ unter dem Feld holt die Zwischenablage (sonst Einfügefeld im Dialog).
  // Strg+V im Feld fügt ab 1.30.1 unverändert ein (vorher aufgeräumt – aus „> 100 µg/m²“ wurde unbemerkt „100 µg/m²“)
  document.querySelectorAll('button.diktat-knopf').forEach(b => { b.onclick = () => diktatEinfuegen(b.dataset.fuer, setzeBrand); });
  $('probenListe').addEventListener('change', e => {
    const el = e.target, art = el.dataset.art, l = el.dataset.l; if (!art) return;
    const map = S.form[art] = { ...(S.form[art] || {}) };
    if (art === 'aus') { if (el.checked) delete map[l]; else map[l] = false; }
    else if (art === 'kmf' || art === 'who') map[l] = el.checked;
    else map[l] = el.value.trim();
    formMerken([art, l]); render();
  });
  $('anlagenListe').addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.anl) { S.form.anlagen = { ...(S.form.anlagen || {}), [el.dataset.anl]: { an: el.checked, key: el.dataset.key } }; formMerken(['anlagen', el.dataset.anl]); render(); }
    else if (el.dataset.anlName !== undefined) { const x = [...(S.form.anlagenExtra || [])], i = +el.dataset.anlName; if (x[i]) { x[i] = { ...x[i], bezeichnung: el.value.trim() }; setze('anlagenExtra', x); } }
  });
  $('anlagenListe').addEventListener('click', e => {
    const b = e.target.closest('[data-anl-weg]'); if (!b) return;
    const x = [...(S.form.anlagenExtra || [])]; x.splice(+b.dataset.anlWeg, 1); setze('anlagenExtra', x);
  });
  $('btnAnlageDazu').onclick = anlageHinzufuegen;
  // Zurück aus ResultKit, LabelKit, Projektzentrale, FotoKit, PlanKit: geänderte Daten und neu erstellte Anlagen gleich sehen
  // Neu gezeichnet wird nur bei einer Änderung – sonst bliebe z. B. „Nicht gespeichert …“ nach einem Dialog nicht stehen
  window.addEventListener('focus', () => {
    if (!S.dir || S.laedt || S.speichert) return;
    const anl = () => V.stabil([S.anlagen, [...(S.anlagenVorhanden || [])], (S.fk && S.fk.bilder) || {}]), vorher = anl();
    // Anlagen nach dem Neu-Lesen der Quellen (bis 1.24.x hing der Stand der Brandgeruch-Anlage an der LabelKit-Prüfsumme; Reihenfolge beibehalten)
    void zweiOrteZeigen(S.dir);   // K1: Zeile auch beim Zurückkommen ins Fenster neu prüfen
    S.fokusLauf = quellenAuffrischen('fokus').then(g => mtBueroAuffrischen().then(b => b ? [...g, 'buero'] : g)).then(g => anlagenLesen().then(() => g)).then(g => { if (g.length || anl() !== vorher) render(); }).catch(() => {});
  });
  $('btnMeldungenWeg').onclick = () => { S.meldungen = []; meldungenZeigen(); };
  window.addEventListener('hashchange', () => {
    const n = PROJEKT_URL.lesen(), a = artAusAdresse();
    // Von „kommt bald“ zurück zu einer bereiten Berichtsart (Link aus der Projektzentrale, Zurück im Browser): Bericht wieder zeigen
    if (S.bald && a.zeigen && S.dir && (!n || n === S.dir.name) && a.art === S.art) { S.bald = ''; $('start').hidden = true; $('app').hidden = false; $('leisteAktionen').hidden = false; titelSetzen(); return; }
    if ((n && (!S.dir || n !== S.dir.name)) || !a.zeigen || S.bald || (S.dir && a.art !== S.art)) start();
    else if (S.dir && S.mt && MITTEILUNG_URL.lesen() && MITTEILUNG_URL.lesen() !== S.mt.id && !S.laedt) oeffnen(S.dir);   // ab 1.28.0: andere Mitteilung im Link
    else if (S.dir && !ART_URL.lesen()) ART_URL.setzen(S.art, true);   // Berichtsart steht immer in der Adresse
  });
}
verbinden();
start();
