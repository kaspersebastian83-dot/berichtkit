/* BerichtKit – Word-Datei aus dem Berichtsmodell (bericht-text.js, jede Berichtsart) mit docx (MIT, vendor/docx.iife.js).
   Format wie die Berichte des Büros (Spezifikation „bericht-format-spec“): A4, Arial 12, Zeilenabstand 1,5, Blocksatz,
   Deckblatt mit großem Logo und Adressblock, Folgeseiten mit kleinem Logo, „Seite X von Y“ und vier Kopfzeilen (9 pt),
   Überschriften nummeriert und unterstrichen, Bildunterschrift „Abb. n“ (11 pt kursiv), Lücken gelb markiert – und je Lücke ein
   Word-Kommentar am Rand („Noch ausfüllen: …“, Autor „BerichtKit“), an jeder Stelle im Deckblatt, Text, in Tabellen, Unterschriften
   und Anlagen (nicht in der Kopfzeile der Folgeseiten – siehe dort). In Word geht
   man mit Überprüfen › Nächster Kommentar von Lücke zu Lücke. Text und Markierung der Lücke bleiben wie vorher, damit die
   Projektzentrale (word-luecken.js: gelb oder [Großbuchstabe …]) jede Lücke weiterhin findet.
   Alle Texte kommen aus dem Modell – auch der Titel (deckblatt.titel, kopf[0]); hier steht nur das Layout.
   deckblatt.betreff: Runs unter der Projektnummer; ein Lauf '\t' setzt den Tab wie bei „Projektnummer:“ (Brand: „Schaden vom:⇥…“).
   Blöcke in abschnitte[].inhalt: { t:'p', runs } Absatz · { t:'h2', runs } Unterüberschrift (kursiv, nicht unterstrichen, z. B. „5.1 …“;
   mit stufe: 2 Zwischentitel ohne Nummer aus dem Freitext, „## Titel“) · { t:'li', runs } Aufzählungspunkt (Freitext „- “)
   · { t:'fig', label, datei, caption } Foto (caption Text oder Runs) · { t:'tab', caption, kopf[], zeilen[][], ausrichtung[], spalten[] } Tabelle
   (spalten = Breiten in twips, zusammen 9070; fehlen sie, gleich breit; ohneUmbruch = Spalten, deren Text nicht am Bindestrich
   umbrechen darf, z. B. die Labor-Nr.; ab 1.35.0 hervor = [[Zeile, Spalte]] Zellen fett auf grauem Grund, legende = Zeile unter der
   Tabelle, 9 pt). Runs: Text · { gap } Lücke · { b } fett (z. B. „Badezimmer:“ in der Zusammenfassung).
   bilder = { logoSvg:Uint8Array, logoPng:Uint8Array, sig:{<Kürzel>:{data,w,h}}, fotos:{<Label>:{data,w,h}} }
   optionen = { kommentare: false } – Lücken ohne Kommentar (nur für Tests: Vergleich mit dem Stand vor den Kommentaren)
   optionen = { din: false } – Word wie vor 1.31.0 (nur für Tests: Vergleich mit älteren Ständen) */
(function (root) {
'use strict';

/* ---------- Schreibweise nach DIN 5008 (ab 1.31.0) ----------
   Nur in der Word-Datei, nur im Text (Absätze, Aufzählungen, Bild- und Tabellenunterschriften, Tabellenzellen, Ort/Datum,
   Unterschriften, Anlagen) – nicht im Kopf der Folgeseiten und nicht auf dem Deckblatt (Kennzeilen, die BüroKit und die
   Projektzentrale lesen), nicht in Lücken (die Projektzentrale sucht genau ihren Text) und nicht in Spalten ohne Umbruch
   (Labor-Nr.). Das Modell (Vorschau, _BerichtKit.json, Golden-Tests) bleibt unverändert.
   NBSP = geschütztes Leerzeichen: Word bricht dort nicht um (DIN 5008:2020, Abschnitt „Geschütztes Leerzeichen“). */
const NBSP = '\u00A0';
// mehrteilige Abkürzungen: „z. B.“ bleibt in einer Zeile
const ABK = ['z. B.', 'd. h.', 'u. a.', 'u. Ä.', 'o. Ä.', 'e. V.', 'i. d. R.', 'z. T.', 'u. U.', 'v. a.', 's. o.', 's. u.', 'o. g.', 'i. A.', 'i. V.', 'z. Hd.', 'm. E.', 'u. v. m.', 'u. a. m.'];
const ABK_RE = new RegExp('(^|[^A-Za-zÄÖÜäöüß])(' + ABK.map(a => a.replace(/\./g, '\\.')).join('|') + ')', 'g');
// Einheiten hinter einer Zahl („12,3 µg/cm²“, „50 °C“, „5 %“)
const EINHEIT = '(?:%|‰|°C|°|[µmnk]?g(?:/(?:cm²|m²|m³|kg|l))?\\b|µg|mg|ng|kg|m²|m³|cm²|cm|mm|km|m\\b|ml\\b|Std\\.|Uhr\\b|min\\b|€|EUR\\b|Euro\\b|ppm\\b|Masse-%|Vol\\.-%|Stück\\b|Stk\\.|Fasern\\b|KBE\\b)';
const ZAHL_EINHEIT = new RegExp('(\\d) (?=' + EINHEIT + ')', 'g');
// Bezeichnung vor einer Nummer („Abb. 1“, „Probe 9“, „Anlage 3“, „VDI 3866“, „§ 5“, „ca. 10“)
const VOR_ZAHL = /(^|[^A-Za-zÄÖÜäöüß])(Abb\.|Abbildung|Tabelle|Tab\.|Anlage|Anhang|Probe|Nr\.|Abschnitt|Kapitel|Seite|S\.|Blatt|§|ca\.|VDI|VdS|TRGS|DIN|EN|ISO|DGUV|GB) (?=\d)/g;
/** Text nach DIN 5008 setzen: Bis-Strich „5 – 20 %“ (statt „5 - 20“ oder „5–20“), Gedankenstrich „ – “ (statt „ - “),
    deutsche Anführungszeichen „…“, geschützte Leerzeichen in Abkürzungen, zwischen Zahl und Einheit und nach „Abb.“ usw.,
    doppelte Leerzeichen im Satz einfach. Leerzeichen am Anfang und Ende bleiben (Text ist in Läufe geteilt). */
function dinText(roh) {
  let x = String(roh);
  const vorn = /^\s*/.exec(x)[0], hinten = x.length > vorn.length ? /\s*$/.exec(x)[0] : '';
  x = x.slice(vorn.length, x.length - hinten.length);
  x = x.replace(/ {2,}/g, ' ');
  x = x.replace(/(\d)(?: [-–] ?|–)(?=\d)/g, '$1' + NBSP + '– ');   // Bis-Strich; „2014-06“ und Labor-Nr. (Bindestrich ohne Leerzeichen) bleiben
  x = x.replace(/(\S) - (?=\S)/g, '$1' + NBSP + '– ');                                                                     // Gedankenstrich
  x = x.replace(/"([^"\n]+)"/g, '„$1“').replace(/“([^“”„\n]+)”/g, '„$1“');                                                // Anführungszeichen
  x = x.replace(ABK_RE, (g, a, abk) => a + abk.replace(/ /g, NBSP));
  x = x.replace(VOR_ZAHL, '$1$2' + NBSP);
  x = x.replace(ZAHL_EINHEIT, '$1' + NBSP);
  x = x.replace(/([<>≤≥±]) (?=\d)/g, '$1' + NBSP);
  return vorn + x + hinten;
}

function erstellen(D, m, bilder, optionen = {}) {
  const { Document, Paragraph, TextRun, ImageRun, Header, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType,
    TabStopType, PageNumber, ShadingType, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType,
    SectionType, VerticalAlign, UnderlineType, NoBreakHyphen, CommentRangeStart, CommentRangeEnd, CommentReference, Tab } = D;
  const FONT = 'Arial';
  const cmPx = cm => cm / 2.54 * 96, cmEmu = cm => Math.round(cm * 360000);
  const LINE15 = { line: 360, lineRule: 'auto' }, LINE1 = { line: 240, lineRule: 'auto' };
  const B = 9070;                                   // Textbreite in twips (21 cm − 2 × 2,5 cm)

  /* Lücke: gelber Text „[…]“ zwischen Kommentaranfang und -ende, dahinter der Verweis auf den Kommentar (eigener Lauf ohne
     Text – trennt zwei gelbe Läufe nicht, word-luecken.js zählt nur Text). Jede Stelle bekommt ihren eigenen Kommentar. */
  const kommentare = [], mitKommentaren = optionen.kommentare !== false;   // false nur für den Vergleich im Test (Stand bis 1.10.0)
  const KOMMENTAR = { author: 'BerichtKit', initials: 'BK' };
  /* Zeit des Kommentars: Word liest w:date als Ortszeit (und schreibt selbst Ortszeit mit „Z“), die docx-Bibliothek schreibt
     date.toISOString() – also die Ortszeit ohne Millisekunden übergeben, sonst zeigt Word die Zeit 1–2 h zu früh. */
  const d0 = new Date(), zwei = n => String(n).padStart(2, '0');
  const ortszeit = `${d0.getFullYear()}-${zwei(d0.getMonth() + 1)}-${zwei(d0.getDate())}T${zwei(d0.getHours())}:${zwei(d0.getMinutes())}:${zwei(d0.getSeconds())}Z`;
  const jetzt = { toISOString: () => ortszeit };
  const luecke = (text, o = {}, mitKommentar = true) => {
    if (!mitKommentar || !mitKommentaren) return [new TextRun({ text, font: FONT, highlight: 'yellow', ...o })];
    const id = kommentare.length;
    kommentare.push({ id, ...KOMMENTAR, date: jetzt,   // Kommentartext 10 pt wie Words Formatvorlage „Kommentartext“
      children: [new Paragraph({ children: [new TextRun({ text: 'Noch ausfüllen: ' + String(text).replace(/^\[\s*|\s*\]$/g, ''), size: 20 })] })] });
    return [new CommentRangeStart(id), new TextRun({ text, font: FONT, highlight: 'yellow', ...o }), new CommentRangeEnd(id),
      new TextRun({ font: FONT, children: [new CommentReference(id)] })];
  };
  /* Runs: Text, { gap } (gelb + Kommentar; mitKommentar = false nur für die Kopfzeilen) oder { b } (fett); ein Lauf '\t' wird ein
     echter Tab (w:tab) */
  /* din = false: Text unverändert (Kopf der Folgeseiten, Deckblatt) – sonst Schreibweise nach DIN 5008 (dinText). optionen.din = false
     schreibt die Word-Datei wie vor 1.31.0 (ohne DIN-Schreibweise, Sprache, Silbentrennung; Zwischentitel in der Navigation) – nur für Tests */
  const DIN = optionen.din !== false, din = x => (DIN ? dinText(x) : String(x));
  const runs = (xs, o = {}, mitKommentar = true, mitDin = true) => (Array.isArray(xs) ? xs : [xs]).filter(x => x !== '' && x != null).flatMap(x =>
    x && typeof x === 'object' ? (x.gap != null ? luecke(x.gap, x.b ? { ...o, bold: true } : o, mitKommentar) : [new TextRun({ text: mitDin ? din(x.b == null ? '' : x.b) : String(x.b == null ? '' : x.b), font: FONT, ...o, bold: true })])
      : x === '\t' ? [new TextRun({ font: FONT, ...o, children: [new Tab()] })]
      : [new TextRun({ text: mitDin ? din(x) : String(x), font: FONT, ...o })]);
  const t = (text, o = {}) => new TextRun({ text, font: FONT, ...o });
  const td = (text, o = {}) => t(din(text), o);   // Text im Bericht (DIN 5008)
  const einfach = (children, o = {}) => new Paragraph({ children, spacing: { ...LINE1, after: 0 }, ...o });

  /* Logo: SVG mit PNG-Ersatz (ältere Word-Versionen) */
  const LOGO_RATIO = 103 / 393;
  const logo = (wCm, xCm, yCm) => new ImageRun({
    type: 'svg', data: bilder.logoSvg, fallback: { type: 'png', data: bilder.logoPng },
    transformation: { width: cmPx(wCm), height: cmPx(wCm * LOGO_RATIO) },
    floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.COLUMN, offset: cmEmu(xCm) },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: cmEmu(yCm) },
      wrap: { type: TextWrappingType.NONE }, allowOverlap: true },
    altText: { title: 'Logo', description: 'Dr. Heinz Schiffers & Partner', name: 'Logo' },
  });

  /* Kopf Deckblatt – Telefon ab 1.31.0 nach DIN 5008: Vorwahl mit Leerzeichen, Bindestrich vor der Durchwahl (Entscheidung Dr. S 10.12.2026) */
  const ADR = 6381;
  const adr = text => einfach([text ? t(text, { size: 16 }) : t('')], { indent: { left: ADR } });
  const kopfDeckblatt = new Header({ children: [
    new Paragraph({ children: [logo(11.6, -0.94, 0.33), t('Dr. Schiffers & Partner', { size: 16 })], indent: { left: ADR }, spacing: { ...LINE1, after: 0 } }),
    adr('Gouleystr. 59'), adr('52146 Würselen'), adr('E-Mail: Dr.Schiffers@t-online.de'), adr(DIN ? 'Tel: 02405 41848-0' : 'Tel: 02405-418 480'), adr('https://dr-schiffers.de'),
    adr(''), adr('Sachverständige für'), adr('die chemische Untersuchung von'), adr('Brandfolgeschäden'),
    adr(''), adr('Sachverständige'), adr('für Schimmelpilzschäden in Innenräumen'),
  ] });

  /* Kennzeilen „ÜBUNG – kein echtes Gutachten“ (rot, ab 1.29.2 nur bei _Projekt.json uebung: true) / „ENTWURF – nicht versenden“ (rot)
     / „Vorläufig …“: auf dem Deckblatt über dem Titel, auf den Folgeseiten in einer eigenen Zeile zwischen der Leerzeile unter dem Logo
     und den vier Kopfzeilen (ab 1.38.1; ohne Kennzeile steht dort nur die eine Leerzeile) – die Seitenaufteilung
     bleibt gleich (alle drei zusammen brechen im Kopf in eine zweite Zeile um; der Kopf endet trotzdem weit über dem Textbeginn). */
  const kennRuns = (o = {}) => (m.kennzeilen || []).flatMap((k, i) => [...(i ? [t('  ·  ', o)] : []),
    t(k.text, { bold: true, ...(k.art === 'entwurf' || k.art === 'uebung' ? { color: 'C00000' } : {}), ...o })]);

  /* Kopf Folgeseiten – Lücken hier ohne Kommentar: Einen Kommentar-Verweis in der Kopfzeile kann LibreOffice nicht laden
     („source file could not be loaded“), und Word bietet Kommentare im Kopf gar nicht an. Jede Lücke des Kopfes (Titel, Betreff,
     VN/AG, Risiko/Schadenort) steht auch auf dem Deckblatt bzw. im Text und hat dort ihren Kommentar; gelb bleibt sie trotzdem.
     Das hängt an den Berichtstexten (gleiche Lücken-Namen, [Objekt] auch im Text) – tests/luecken-kommentare.cjs prüft es für
     alle Kombinationen der Projektdaten; eine neue Berichtsart muss dort mitlaufen. */
  const k9 = r => einfach(runs(r, { size: 18 }, false, false));
  const kopfFolge = new Header({ children: [
    new Paragraph({ children: [logo(3.97, -0.26, -0.44), t('\t'), new TextRun({ font: FONT, children: ['Seite ', PageNumber.CURRENT, ' von ', PageNumber.TOTAL_PAGES] })],
      tabStops: [{ type: TabStopType.RIGHT, position: B }], spacing: { ...LINE1, after: 0 } }),
    einfach([t('')]), ...((m.kennzeilen || []).length ? [einfach(kennRuns({ size: 18 }))] : []),
    ...m.kopf.map(k9),
  ] });

  /* Deckblatt */
  const TAB = 3960, d = m.deckblatt;
  const kenn = (m.kennzeilen || []).length;
  const deckblatt = [
    ...(kenn ? [einfach(kennRuns(), { spacing: { ...LINE1, before: 2760 - 480, after: 240 } })] : []),
    new Paragraph({ children: [t(d.titel, { bold: true, italics: true, size: 28 })], spacing: { ...LINE15, before: kenn ? 0 : 2760, after: 0 } }),
    new Paragraph({ children: [t(`(${d.mitteilung})`, { bold: true, italics: true })], spacing: { ...LINE15, after: 600 } }),
    einfach([t('Projektnummer:'), t('\t'), ...runs(d.projektnummer || { gap: '[Projektnummer]' }, {}, true, false)], { tabStops: [{ type: TabStopType.LEFT, position: TAB }], spacing: { ...LINE1, after: 360 } }),
    // Betreff (Asbest) bzw. „Schaden vom:⇥Datum“ / „Brandschaden“ (Brand): mit Tab bündig wie die Projektnummer
    einfach(runs(d.betreff, {}, true, false), { ...((Array.isArray(d.betreff) ? d.betreff : [d.betreff]).includes('\t') ? { tabStops: [{ type: TabStopType.LEFT, position: TAB }] } : {}),
      spacing: { ...LINE1, after: 720 } }),
  ];
  d.felder.forEach(([label, zeilen], i) => zeilen.forEach((z, j) => deckblatt.push(einfach([t(j === 0 ? label : ''), t('\t'), ...runs(z, {}, true, false)], {
    tabStops: [{ type: TabStopType.LEFT, position: TAB }],
    spacing: { ...LINE1, after: j === zeilen.length - 1 && !(label === 'Versicherer:' && i < d.felder.length - 1) ? 360 : 0 },
  }))));

  /* Abschnitte */
  const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, duenn = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
  /* Abstände: 1 Leerzeile = 12 pt. Über jeder Überschrift 2 Leerzeilen (24 pt), darunter 1; die erste Überschrift
     („1. Veranlassung“) beginnt ohne Abstand. Der Abstand steht nur an der Überschrift – der Absatz davor bekommt 0,
     damit Word und LibreOffice gleich aussehen (sie verrechnen „nach“ + „vor“ unterschiedlich). */
  const LEER = 240;
  const ueberschrift = (text, erste) => new Paragraph({ children: [t(text, { underline: { type: UnderlineType.SINGLE } })],
    spacing: { ...LINE15, before: erste ? 0 : 2 * LEER, after: LEER }, keepNext: true, outlineLevel: 0 });
  const absatz = (r, nach = LEER) => new Paragraph({ children: runs(r), alignment: AlignmentType.JUSTIFIED, spacing: { ...LINE15, after: nach } });
  /* Unterüberschrift („5.1 Chlorid“): kursiv, nicht unterstrichen; der Block davor bringt die Leerzeile mit, darunter eine */
  /* Zwischentitel aus dem Freitext („## Küche (Brandraum)“, stufe 2) ab 1.31.0 ohne Gliederungsebene: Word zeigte jeden Raum im
     Navigationsbereich als eigenen Abschnitt neben „5.1 …“. Aussehen unverändert (kursiv), nur nicht mehr in der Navigation. */
  const unterueberschrift = (r, nach = LEER, stufe = 1) => new Paragraph({ children: runs(r, { italics: true }), spacing: { ...LINE15, before: 0, after: nach },
    keepNext: true, ...(DIN && stufe === 2 ? {} : { outlineLevel: stufe }) });
  /* Aufzählungspunkt (Freitext „- “): Word-Liste mit Punkt; zwischen zwei Punkten kein Abstand, nach dem letzten eine Leerzeile */
  const punkt = (r, nach) => new Paragraph({ children: runs(r), bullet: { level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { ...LINE15, after: nach } });
  /* Bildunterschrift: Text (Asbest) oder Runs mit Lücke (Freitext ohne Beschreibung in FotoKit) */
  const unterschrift = c => (Array.isArray(c) ? runs(c, { italics: true, size: 22 }) : [td(c, { italics: true, size: 22 })]);
  /* Spaltenbreiten je Tabelle (tab.spalten, zusammen B); ohne Angabe gleich breit, der Rest auf die letzte Spalte.
     Falsche Angaben im Modell sind ein Programmfehler – lieber laut als eine verschobene Tabelle im Bericht. */
  const spaltenVon = x => {
    const n = x.kopf.length;
    if (x.zeilen.some(z => z.length !== n)) throw new Error(`${x.caption}: Zeile mit anderer Spaltenzahl als der Kopf (${n}).`);
    if (x.spalten == null) { const w = Math.floor(B / n); return x.kopf.map((_, i) => (i === n - 1 ? B - w * (n - 1) : w)); }
    if (!Array.isArray(x.spalten) || x.spalten.length !== n || x.spalten.reduce((a, b) => a + b, 0) !== B)
      throw new Error(`${x.caption}: spalten müssen ${n} Breiten mit zusammen ${B} twips sein.`);
    return x.spalten;
  };
  /* Spalten in tab.ohneUmbruch (z. B. Labor-Nr.): geschützte Bindestriche, damit Word die Nummer nicht am Bindestrich umbricht */
  const ohneUmbruch = (text, o) => [new TextRun({ font: FONT, ...o, children: String(text).split('-').flatMap((x, i) => (i ? [new NoBreakHyphen(), x] : [x])).filter(x => x !== '') })];
  const zelle = (inhalt, w, kopf, fest, ausr, hervor, bleib) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders: { top: duenn, bottom: duenn, left: duenn, right: duenn },
    shading: kopf || hervor ? { type: ShadingType.CLEAR, fill: kopf ? 'EDEDED' : 'D9D9D9', color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 90, right: 90 }, verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({ spacing: { ...LINE1, after: 0 }, ...(bleib ? { keepNext: true } : {}), alignment: ausr === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT, children: fest && typeof inhalt === 'string' && inhalt.includes('-') ? ohneUmbruch(inhalt, { size: 20 })
      : runs(inhalt === '' || inhalt == null ? '–' : inhalt, { size: 20, bold: !!(kopf || hervor) }) })],
  });
  const kinder = [];
  m.abschnitte.forEach((a, ai) => {
    kinder.push(ueberschrift(a.titel, ai === 0));
    a.inhalt.forEach((x, xi) => {
      const nach = xi === a.inhalt.length - 1 && ai < m.abschnitte.length - 1 ? 0 : LEER;   // vor der nächsten Überschrift
      if (x.t === 'p') kinder.push(absatz(x.runs, nach));
      else if (x.t === 'h2') kinder.push(unterueberschrift(x.runs, nach, x.stufe === 2 ? 2 : 1));
      else if (x.t === 'li') kinder.push(punkt(x.runs, (a.inhalt[xi + 1] || {}).t === 'li' ? 0 : nach));
      else if (x.t === 'fig') {
        const b = bilder.fotos && bilder.fotos[x.label];
        const capText = Array.isArray(x.caption) ? x.caption.map(r => (r && typeof r === 'object' ? (r.gap != null ? r.gap : r.b) : r)).join('') : x.caption;
        if (b) {
          const w = b.w >= b.h ? 10 : 6.5, h = w * b.h / b.w;
          kinder.push(new Paragraph({ children: [new ImageRun({ type: 'jpg', data: b.data, transformation: { width: cmPx(w), height: cmPx(h) },
            altText: { title: capText, description: capText, name: x.label } })], alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 } }));
        } else kinder.push(new Paragraph({ children: luecke(`[Foto fehlt: ${x.datei}]`), alignment: AlignmentType.CENTER, keepNext: true }));
        kinder.push(new Paragraph({ children: unterschrift(x.caption), alignment: AlignmentType.CENTER, spacing: { ...LINE15, after: nach } }));
      } else if (x.t === 'tab') {
        kinder.push(new Paragraph({ children: [td(x.caption, { italics: true, size: 22 })], keepNext: true, spacing: { ...LINE1, after: 120 } }));
        const sp = spaltenVon(x);
        kinder.push(new Table({ width: { size: B, type: WidthType.DXA }, columnWidths: sp,
          rows: [new TableRow({ tableHeader: true, children: x.kopf.map((k, i) => zelle(k, sp[i], true, false, (x.ausrichtung || [])[i])) }),
            ...x.zeilen.map((z, zi) => new TableRow({ cantSplit: true, children: z.map((c, i) => zelle(c, sp[i], false, (x.ohneUmbruch || []).includes(i), (x.ausrichtung || [])[i],
              (x.hervor || []).some(([a, b]) => a === zi && b === i), !!x.legende && zi === x.zeilen.length - 1)) }))] }));   // letzte Zeile bleibt bei der Legende
        if (x.legende) kinder.push(new Paragraph({ children: [td(x.legende, { size: 18 })], spacing: { ...LINE1, before: 80, after: nach } }));
        else kinder.push(new Paragraph({ children: [], spacing: { ...LINE1, after: nach } }));
      }
    });
  });

  /* Ort/Datum, Unterschriften, Anlagen */
  kinder.push(new Paragraph({ children: [td(m.ortDatum)], spacing: { ...LINE15, before: 240, after: 480 }, keepNext: true }));
  const SIG_H = 1.74;   // einheitliche Bildhöhe → Unterschriftslinien auf gleicher Höhe
  const sigZelle = u => {
    const b = u.kuerzel && bilder.sig && bilder.sig[u.kuerzel];
    const bild = b ? [new ImageRun({ type: 'png', data: b.data, transformation: { width: cmPx(Math.min(5, SIG_H * b.w / b.h)), height: cmPx(Math.min(5, SIG_H * b.w / b.h) * b.h / b.w) } })] : [];
    return new TableCell({ width: { size: B / 2, type: WidthType.DXA }, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE }, verticalAlign: VerticalAlign.BOTTOM,
      margins: { left: 0, right: 0 },   // Unterschriftslinie und Text bündig mit dem Textrand
      children: [
        new Paragraph({ children: bild, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 1 } }, indent: { right: 900 },
          spacing: b ? { ...LINE1, after: 60 } : { before: Math.round(SIG_H / 2.54 * 1440), after: 60 } }),
        einfach(runs(u.rolle, { size: 22 })), einfach(runs(u.name, { size: 22 })),
      ] });
  };
  const sig = m.unterschriften.map(sigZelle);
  if (sig.length === 1) sig.push(new TableCell({ width: { size: B / 2, type: WidthType.DXA }, borders: { top: NONE, bottom: NONE, left: NONE, right: NONE }, children: [new Paragraph('')] }));
  kinder.push(new Table({ width: { size: B, type: WidthType.DXA }, columnWidths: [B / 2, B / 2],
    borders: { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
    rows: [new TableRow({ cantSplit: true, children: sig })] }));
  /* Anlagen: „Anlage 1:“ ⇥ Prüfbericht Nr. …  ↵  (Labor) – Folgezeile bündig unter dem Text (hängender Einzug),
     jede Anlage bleibt zusammen, alle Anlagen bleiben beieinander */
  const ANL = 1276;                                 // 2,25 cm – reicht auch für „Anlage 10:“
  const anlagen = m.anlagenTeile || m.anlagen.map(a => ({ label: '', zeilen: [a] }));
  /* ab 1.31.0: Verzeichnis „Anlagen“ ohne Nummern (m.anlagenVerzeichnis) – „Benennung:“ ⇥ Dateiname, Prüfberichte „Prüfbericht, Nr.:“
     ⇥ Nr. ⇥ (Labor), weitere Zeilen derselben Benennung nur ⇥ … darunter. Dateinamen und Nummern genau so, wie sie sind (ohne DIN-Satz). */
  const VZ = 2552, VZ_LABOR = 5500;                 // 4,5 cm hinter dem Rand die Dateinamen/Nummern, 9,7 cm das Labor
  const verz = DIN && m.anlagenVerzeichnis;
  if (verz) {
    const zeilen = verz.flatMap(a => a.zeilen.map((z, j) => ({ label: j ? '' : a.label, z, pb: a.art === 'pruefbericht' })));
    kinder.push(new Paragraph({ children: [t('Anlagen')], keepNext: true, spacing: { ...LINE1, before: 960, after: 120 } }));
    zeilen.forEach((x, i) => kinder.push(new Paragraph({
      children: [...(x.label ? [t(x.label)] : []), t('\t'), ...runs(x.z, {}, true, false)],
      // ein langer Laborname bricht unter dem Labor um, ein langer Dateiname unter dem Dateinamen
      tabStops: [{ type: TabStopType.LEFT, position: VZ }, { type: TabStopType.LEFT, position: VZ_LABOR }], indent: x.pb ? { left: VZ_LABOR, hanging: VZ_LABOR } : { left: VZ, hanging: VZ },
      keepLines: true, keepNext: i < zeilen.length - 1, spacing: { ...LINE1, after: i < zeilen.length - 1 ? 120 : 0 },
    })));
  } else anlagen.forEach((a, i) => kinder.push(new Paragraph({
    children: [...(a.label ? [t(a.label), t('\t')] : []), ...runs(a.zeilen[0]),
      ...a.zeilen.slice(1).flatMap(z => [new TextRun({ font: FONT, break: 1 }), ...runs(z)])],
    tabStops: [{ type: TabStopType.LEFT, position: ANL }], indent: a.label ? { left: ANL, hanging: ANL } : undefined,
    keepLines: true, keepNext: i < anlagen.length - 1,
    spacing: { ...LINE1, before: i ? 0 : 960, after: i < anlagen.length - 1 ? 200 : 0 },
  })));

  const seite = top => ({ size: { width: 11906, height: 16838 }, margin: { top, right: 1418, bottom: 1134, left: 1418, header: 720, footer: 720 } });
  return new Document({
    comments: { children: kommentare },   // erst hier vollständig: Kopfzeilen, Deckblatt und Text haben ihre Lücken angemeldet
    creator: 'Dr. Schiffers & Partner · BerichtKit', title: `${d.titel} (${d.mitteilung}) ${d.projektnummer || ''}`.trim(),
    /* ab 1.31.0: Sprache Deutsch (Rechtschreibprüfung und Silbentrennung in Word) und automatische Silbentrennung –
       im Blocksatz sonst große Lücken zwischen den Wörtern; höchstens zwei Trennstriche untereinander */
    styles: { default: { document: { run: { font: FONT, size: 24, ...(DIN ? { language: { value: 'de-DE' } } : {}) }, paragraph: { spacing: { after: 0 } } } } },
    ...(DIN ? { hyphenation: { autoHyphenation: true, consecutiveHyphenLimit: 2 } } : {}),
    sections: [
      { properties: { page: seite(2943), titlePage: true }, headers: { first: kopfDeckblatt, default: kopfFolge }, children: deckblatt },
      { properties: { type: SectionType.NEXT_PAGE, page: seite(3594) }, headers: { default: kopfFolge }, children: kinder },
    ],
  });
}

const API = { erstellen, dinText };
if (typeof module === 'object' && module.exports) module.exports = API;
root.BerichtDocx = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
