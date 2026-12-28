/* BerichtKit – gemeinsame Bausteine aller Berichtsarten (ohne Browserteile, in Node testbar).
   Helfer, Personen, Proben aus LabelKit/ResultKit mit Asbest-/KMF-Befund, Projektsicht, Deckblatt mit/ohne Versicherung,
   Auftraggeber mit Artikel, Kopfzeilen, Unterschriften, Anlagen, Lücken. Die Berichtsarten (bericht-asbest.js,
   bericht-brand.js) setzen daraus ihr Modell zusammen; bericht-text.js wählt die Berichtsart.
   Regeln: Laborwerte und Probenbezeichnungen kommen unverändert aus ResultKit (_Ergebnisse.json) und LabelKit –
   hier wird nichts umgerechnet oder umformuliert. Fehlende Angaben werden als [Lücke] markiert (gelb im Bericht),
   nie erfunden. Materialnamen stehen nur im Nominativ (in Anführungszeichen oder hinter Doppelpunkt). */
(function (root) {
'use strict';
const ANL = root.BerichtAnlagen || (typeof require === 'function' ? require('./anlagen.js') : null);
// Ortstermine der Projektzentrale (byte-gleiche Kopie von projektzentrale/ortstermine.js, Gleich-Test tests/ortstermine-gleich.cjs):
// BerichtKit rechnet die Liste der Termine nicht selbst und vergibt nie Kennungen (O1, O13 in fotokit-ortstermine-entscheidungen.md)
const OT = root.Ortstermine || (typeof require === 'function' ? require('./ortstermine.js') : null);
if (!OT) throw new Error('BerichtKit: ortstermine.js nicht geladen (Reihenfolge der Skripte in index.html).');
// Laboraufträge aus der LabelKit-Datei (byte-gleiche Kopie der Projektzentrale) – ab 1.29.0 für das Labordatum der Proben aus dem Lager
const LA = root.Laborauftraege || (typeof require === 'function' ? require('./laborauftraege.js') : null);
if (!LA) throw new Error('BerichtKit: laborauftraege.js nicht geladen (Reihenfolge der Skripte in index.html).');

/* ---------- kleine Helfer ---------- */
const s = v => (v == null ? '' : String(v)).trim();
const ZAHLWORT = ['', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const zahlwort = n => (n >= 1 && n <= 12 ? ZAHLWORT[n] : String(n));
/** ISO JJJJ-MM-TT → TT.MM.JJJJ; schon deutsches Datum bleibt. */
function datumDE(v) {
  const t = s(v); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
  return m ? `${m[1].padStart(2, '0')}.${m[2].padStart(2, '0')}.${m[3]}` : t;
}
/** Aufzählung „A“, „A und B“, „A, B und C“ */
function liste(xs) { xs = xs.filter(Boolean); return xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' und ' + xs[xs.length - 1]; }
/** Lücke: Wert oder markierte Platzhalter-Lücke */
const L = (wert, name) => (s(wert) ? s(wert) : { gap: `[${name}]` });
/** Zeilen einer Adress-Zeichenkette „Name, Straße, PLZ Ort“ */
function zeilen(v) { return s(v).split(/\s*[\n;]\s*|,\s+/).map(x => x.trim()).filter(Boolean); }
/** Erste Zeile (Name) */
const nameVon = v => zeilen(v)[0] || '';
const PNR = v => { const m = /(\d+)\s*$/.exec(s(v)); return m ? +m[1] : null; };
/* Ab LabelKit 5.12.0 (Vertrag asbest-nummern/plan.md): steht oben in der LabelKit-Datei asbestNummern "A", haben Asbestproben einen
   eigenen Nummernkreis – Label „A5“ statt „P5“ (_nr bleibt eine Zahl). Ohne das Feld alles wie bisher. */
const lkVorsilbe = (lk, liste) => (liste === 'asbestProben' && lk && lk.asbestNummern === 'A' ? 'A' : 'P');
/** Label aus der Probenreferenz eines Prüfberichts: „Probe A5“ → 'A5', „Probe 5“ / „P5“ → 'P5', sonst '' */
const refLabel = v => { const t = s(v), a = /(?:^|[^A-Za-z])A0*(\d+)\s*$/.exec(t); if (a) return 'A' + +a[1]; const n = PNR(t); return n ? 'P' + n : ''; };
const gleicherName = (a, b) => !!a && a.toLowerCase().replace(/\s+/g, ' ') === s(b).toLowerCase().replace(/\s+/g, ' ');

/* ---------- Entnahmestelle: LabelKit ↔ Prüfbericht (Regel wie ResultKit src/ergebnisse.ts) ---------- */
const tidy = v => String(v == null ? '' : v).normalize('NFC').replace(/\s+/g, ' ').trim();
/** Probenbeschreibung vergleichbar machen. Eurofins übernimmt den Text der LabelKit-Laborübergabe wörtlich (geprüft an 15 echten
    Asbestproben, 30.10.2026 – sogar Tippfehler bleiben stehen); angeglichen werden nur Leerraum, Groß-/Kleinschreibung, Striche
    und Anführungszeichen. In ResultKit (src/ergebnisse.ts) gleich halten. */
const beschreibungKey = v => tidy(v).toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u201E\u201C\u201D\u201A\u2018\u2019\u00AB\u00BB"']/g, '"')
  // Wie ResultKit 2.2.0 (m6/o2): LabelKit übergibt die Felder ungetrimmt („EG Küche , Wand“) – Leerraum um die Kommas und leere
  // Abschnitte zählen nicht. Nur verglichen; angezeigt wird der Text unverändert.
  .split(',').map(x => x.trim()).filter(Boolean).join(', ');
/** Weicht die Beschreibung im Prüfbericht von der aus LabelKit ab? Nie bei fehlendem Text und bei Bohrkernen (andere Reihenfolge
    in der Übergabe); „Tiefe: …“ am Ende zählt nicht (LabelKit übergibt sie nur bei Bohrmehl). */
function beschreibungWeichtAb(auftrag, bericht, art = '') {
  if (!tidy(auftrag) || !tidy(bericht) || /bohrkern/i.test(art)) return false;
  const a = beschreibungKey(auftrag), b = beschreibungKey(bericht);
  return a !== b && a.replace(/, tiefe: [^,]*$/, '') !== b;
}
/** Abweichende Entnahmestelle sperrt das Speichern noch nicht – erst nach dem Gegentest mit echten Projekten auf true setzen.
    Gilt für jede Berichtsart, die Asbestproben aus probenSammeln() zeigt. */
const ABGLEICH_SPERRT = false;

/* ---------- Auftraggeber und Objekt im Fließtext ---------- */
/** Auftraggeber mit Artikel für „… durch <X> beauftragt / zugestellt“ (Akkusativ). Unbekannt → unverändert, artikel:false. */
const SCHON_MIT = /^(?:die|der|den|das|dem|des|Herrn|Frau|Firma|Fa\.|Familie|Eheleute)\s/i;
const DIE = /\b(?:g?GmbH|mbH|mbB|AG|eG|KG|KGaA|OHG|oHG|GbR|UG|SE|PartG\w*|Ltd\.?)(?=$|[\s,.&)])|(?:gesellschaft|genossenschaft|gemeinschaft|versicherung|verwaltung|stiftung|gemeinde|anstalt|kasse|bank|universität|hochschule)\b|^(?:Stadt|WEG)\b/i;
const DEN = /\b(?:e\.\s?V\.|Verein|Verband|Kreis|Landkreis|Zweckverband|Eigenbetrieb)(?=$|[\s,.)])/i;
const DAS = /^(?:Land|Bistum|Erzbistum|Amt|Unternehmen)\s/i;
function mitArtikel(name) {
  const n = s(name); if (!n) return { text: '', artikel: true };
  if (SCHON_MIT.test(n)) return { text: n, artikel: true };
  if (/^Herr\s/i.test(n)) return { text: n.replace(/^Herr\s/i, 'Herrn '), artikel: true };
  if (DAS.test(n)) return { text: 'das ' + n, artikel: true };
  if (DEN.test(n)) return { text: 'den ' + n, artikel: true };
  if (DIE.test(n)) return { text: 'die ' + n, artikel: true };
  return { text: n, artikel: false };
}
/** Objekt für den Fließtext: steht die Lage (z. B. „2. OG rechts“, „Wohnung …“) vor der Adresse, kommt sie in Klammern ans Ende. */
const LAGE = /^(?:Wohnung|Whg\.?|Etage|Einheit|Büro|Laden|Praxis)\b|\b(?:\d+\.\s*)?(?:OG|EG|DG|UG|KG|SB|Obergeschoss|Erdgeschoss|Dachgeschoss|Untergeschoss|Kellergeschoss|Souterrain|Hochparterre)\b/i;
const STRASSE = /\d+\s*[a-z]?(?:\s*[-–\/]\s*\d+\s*[a-z]?)?$|(?:str\.|straße|strasse|weg|platz|allee|ring|gasse|damm|ufer|chaussee)\b/i;
function objektImSatz(v) {
  const z = zeilen(v);
  if (z.length > 1 && LAGE.test(z[0]) && !STRASSE.test(z[0]) && !/^\d{5}\s/.test(z[0])) return `${z.slice(1).join(', ')} (${z[0]})`;
  return z.join(', ');
}

/* ---------- Asbest-Befund (Logik wie ResultKit asbestBefund, src/uebersicht.ts – Trenner im Bericht „, “) ---------- */
const ASBEST = /asbest|chrysotil|amosit|krokydolith|tremolit|aktinolith|anthophyllit/i;
const POSITIV = /nachgewiesen|positiv|enthalten|gefunden|^ja$|chrysotil|amosit|krokydolith|tremolit|aktinolith|anthophyllit/i;
const NEGATIV = /nicht|kein|negativ|n\.\s*n\.|^<|unter/i;
const GEHALT = /^asbestgehalt\b/i, ART = /^asbest(?:art)?\b/i;
const NULLGEHALT = /^0+(?:[.,]0+)?\s*%?$/;   // „0 %“ ist kein Nachweis (Dr. S, 28.12.2026); eine genannte Asbestart zählt weiter
const gehaltPositiv = w => GEHALT.test(s(w.p)) && /\d/.test(w.r) && !/^\s*</.test(w.r) && !NEGATIV.test(s(w.r)) && !NULLGEHALT.test(s(w.r));
function asbestBefund(werte) {
  const a = (werte || []).filter(w => ASBEST.test(w.p || '') && !/^[-–—]?$/.test(s(w.r)));
  if (!a.length) return null;
  const teil = w => GEHALT.test(s(w.p)) ? `${s(w.r)}${s(w.u) && /\d/.test(w.r) ? ` ${s(w.u)}` : ''}`
    : ART.test(s(w.p)) ? s(w.r) : `${s(w.p)}: ${s(w.r)}`;
  const sortiert = [...a.filter(w => !GEHALT.test(s(w.p))), ...a.filter(w => GEHALT.test(s(w.p)))];
  const text = [...new Set(sortiert.map(teil))].join(', ');
  const gefunden = a.some(w => (POSITIV.test(s(w.r)) && !NEGATIV.test(s(w.r))) || gehaltPositiv(w));
  const negativ = !gefunden && a.every(w => NEGATIV.test(s(w.r)) || (GEHALT.test(s(w.p)) && NULLGEHALT.test(s(w.r))) || /^[-–—]?$/.test(s(w.r)));
  return { text, gefunden, eindeutig: gefunden || negativ };
}
/** KMF-Angaben aus den Laborwerten (ResultKit liest sie als normale Werte) */
const KI = /\bKI\b|kanzerogenit/i, WHO = /WHO|mineralfaser|\bKMF\b/i;
function kmfWerte(werte) {
  const ki = (werte || []).find(w => KI.test(w.p || '') && s(w.r) && !/^[-–—]$/.test(s(w.r)));
  const who = (werte || []).find(w => WHO.test(w.p || '') && !KI.test(w.p || '') && s(w.r) && !/^[-–—]$/.test(s(w.r)));
  return { ki: ki ? s(ki.r) : '', who: who ? `${s(who.p)}: ${s(who.r)}${s(who.u) ? ' ' + s(who.u) : ''}` : '',
    whoPositiv: who ? (POSITIV.test(s(who.r)) || (/\d/.test(who.r) && !NEGATIV.test(s(who.r)))) && !NEGATIV.test(s(who.r)) : null };
}
const IST_KMF = /KMF|mineralwolle|glaswolle|steinwolle|dämm|daemm|mineralfaser/i;

/* ---------- Personen ---------- */
const TITEL = /^(?:Dr\.|Prof\.|Dipl\.-\S+|M\.\s?Sc\.|B\.\s?Sc\.|M\.|Sc\.)$/;
/** „Dr. Ricarda Pütt“ → {titel:'Dr.', nachname:'Pütt'}; „Lucas vom Dorp“ → nachname „vom Dorp“ */
function namensteile(name) {
  const w = s(name).split(/\s+/).filter(Boolean); const titel = [];
  while (w.length > 1 && TITEL.test(w[0])) titel.push(w.shift());
  const nachname = w.length > 1 ? w.slice(1).join(' ') : (w[0] || '');
  return { titel: titel.filter(t => /^(Dr\.|Prof\.)$/.test(t)).join(' '), nachname };
}
/* Frau/Herr ohne Eintrag in den Einstellungen: Büro-Standard nach Nachname (Basti, 30.10.2026).
   Ein Eintrag in den Einstellungen geht immer vor; Unbekannte bleiben leer (Hinweis „fehlt Frau/Herr“). */
const ANREDE_STANDARD = { 'pütt': 'w', 'jung': 'w', 'kasper': 'm', 'grund': 'm', 'cremer': 'm', 'vom dorp': 'm' };
/** 'w' | 'm' | '' für einen Namen laut Büro-Standard */
function anredeStandard(name) {
  const nn = s(namensteile(name).nachname).normalize('NFC').toLowerCase();
  return ANREDE_STANDARD[nn] || '';
}
/** Person für Bericht: {kuerzel, name, rolle:'sv'|'mt', geschlecht:'w'|'m'|'', satz} */
function person(cfg, mitarbeiter, kuerzel) {
  const k = s(kuerzel); if (!k) return null;
  const ma = (mitarbeiter || []).find(p => s(p.ordnerKuerzel).toLowerCase() === k.toLowerCase()) || {};
  const c = ((cfg && cfg.personen) || {})[k] || {};
  const name = s(c.name) || s(ma.name) || k;
  const g = c.geschlecht === 'w' || c.geschlecht === 'm' ? c.geschlecht : anredeStandard(name);
  const t = namensteile(name);
  const satz = s(c.satz) || (g ? `${g === 'w' ? 'Frau' : 'Herrn'} ${t.titel ? t.titel + ' ' : ''}${t.nachname}` : name);
  return { kuerzel: k, name, rolle: c.rolle === 'mt' ? 'mt' : 'sv', geschlecht: g, satz };
}
/** Rolle in den Einstellungen ausdrücklich festgelegt? (bis 1.7.0 wurde „Sachverständige(r)“ nie gespeichert – gilt als nicht festgelegt) */
function rolleFestgelegt(cfg, kuerzel) {
  const r = ((((cfg && cfg.personen) || {})[s(kuerzel)]) || {}).rolle;
  return r === 'sv' || r === 'mt';
}
/** Vorschlag für die erste Unterschrift: der Zuständige laut Ordner, wenn er Sachverständige(r) ist. Sonst (Zuständiger ist
    Messtechniker(in) oder fehlt) die erste Sachverständige der Mitarbeiterliste – das ist eine Annahme und wird angezeigt.
    → { kuerzel, angenommen, grund } */
function svVorschlag(cfg, mitarbeiter, zustaendig) {
  const rolle = k => ((((cfg && cfg.personen) || {})[k]) || {}).rolle === 'mt' ? 'mt' : 'sv', z = s(zustaendig);
  if (z && rolle(z) === 'sv') return { kuerzel: z, angenommen: false, grund: '' };
  const erste = (mitarbeiter || []).find(p => s(p.ordnerKuerzel) && rolle(s(p.ordnerKuerzel)) === 'sv');
  if (!erste) return { kuerzel: '', angenommen: false, grund: '' };
  const zp = z ? person(cfg, mitarbeiter, z) : null;
  return { kuerzel: s(erste.ordnerKuerzel), angenommen: true,
    grund: zp ? `zuständig laut Ordner ist ${zp.name}, ${zp.geschlecht === 'w' ? 'Messtechnikerin' : 'Messtechniker'}` : 'kein Zuständiger im Projekt' };
}
/** Person im Nominativ für „Bei dem Ortstermin war … anwesend“: „Herr Dr. Kasper“, „Frau Dr. Pütt“ – ohne Frau/Herr der Name.
    Ein eigener Satz aus den Einstellungen gilt nur, wenn er mit „Herrn“/„Frau“ beginnt („Herrn Dr. S. Kasper“ → „Herr Dr. S. Kasper“);
    andere eigene Sätze sind für „… durch ___ entnommen“ (Akkusativ) gedacht – dann wird der Name aus den Namensteilen gebaut. */
function nominativ(p) {
  if (!p) return '';
  if (/^(?:Herrn|Frau)\s/.test(s(p.satz))) return s(p.satz).replace(/^Herrn\s/, 'Herr ');
  if (p.geschlecht !== 'w' && p.geschlecht !== 'm') return p.name;
  const t = namensteile(p.name);
  return `${p.geschlecht === 'w' ? 'Frau' : 'Herr'} ${t.titel ? t.titel + ' ' : ''}${t.nachname}`;
}
function rollentext(p) {
  if (p.rolle === 'mt') return p.geschlecht === 'w' ? 'Die Messtechnikerin' : 'Der Messtechniker';
  return p.geschlecht === 'w' ? 'Die Sachverständige' : p.geschlecht === 'm' ? 'Der Sachverständige' : 'Sachverständige(r)';
}

/* ---------- Proben zusammenführen ---------- */
/* LabelKit-Matrix (Auswahl für die Nachweisgrenze nach VDI 3866-5) → Materialname für den Bericht (Einzahl, ohne Markennamen).
   Nur Ersatz, wenn „Bauteil / Material“ (z3) leer ist – die Matrix ist eine Laborgruppe, z3 das konkrete Material. */
const MATRIX_MATERIAL = {
  'Faserzementprodukte (z.B. Eternit)': 'Faserzement', 'Promabest (Leichtbauplatten)': 'Leichtbauplatte', 'Pappen': 'Pappe',
  'Schnüre': 'Schnur', 'Dichtungen': 'Dichtung', 'Cushion-Vinyl (Bodenbelag)': 'Cushion-Vinyl-Bodenbelag',
  'Fußbodenplatten (Flexplatten)': 'Fußbodenplatte (Flexplatte)', 'Rohrisolierungen (Diatomeen-Basis)': 'Rohrisolierung (Diatomeen-Basis)',
  'KMF-Deckenplatten': 'KMF-Deckenplatte', 'Bituminöse Proben / Kleber': 'bituminöses Material / Kleber', 'Kitte': 'Kitt',
  'Rohrisolierungen (Gips-Basis)': 'Rohrisolierung (Gips-Basis)', 'Farben': 'Farbe', 'Estriche': 'Estrich',
  'Ausgleichsmassen': 'Ausgleichsmasse', 'Putze / Spachtelmassen': 'Putz / Spachtelmasse',
};
const matrixMaterial = m => MATRIX_MATERIAL[s(m).normalize('NFC')] || '';
/* Raum-Kürzel aus LabelKit („SZ“, „WZ“) sind für den Auftraggeber nicht selbsterklärend (Testbericht 26.0512, 30.10.2026).
   Im Bericht (Tabelle 1, Abb.-Unterschriften) werden nur diese eindeutigen Kürzel ausgeschrieben – als ganzes Wort, genau so
   geschrieben. Geschosse (OG, EG …) bleiben. Nicht dabei: AZ (im Asbestbericht = Asbestzement, „AZ-Rohr“), EZ (mehrdeutig). Jede Ersetzung erscheint als Hinweis; LabelKit, Abgleich und Prüfbericht bleiben unberührt. */
const RAUM_KUERZEL = { SZ: 'Schlafzimmer', WZ: 'Wohnzimmer', KiZ: 'Kinderzimmer', GZ: 'Gästezimmer',
  HWR: 'Hauswirtschaftsraum', TRH: 'Treppenhaus' };
const RAUM_RE = new RegExp(`(?<![\\p{L}\\p{N}])(${Object.keys(RAUM_KUERZEL).join('|')})(?![\\p{L}\\p{N}])`, 'gu');
/* Kern-IDs (Bohrkerne, „EG-WZ-B-7-T2“) bleiben unberührt – auch alte mit KZ/TH (Audit Lauf 4, D14). Muster wie AidKit konventionen.js
   MUSTER, nur ohne ^/$: im Text gesucht, davor und danach kein Buchstabe, keine Ziffer, kein Bindestrich (also nur die ganze ID, nie ihr Anfang); tests/text.cjs vergleicht mit ../aidkit. */
const KERN_ID_RE = /(?<![\p{L}\p{N}-])(?:F-)?(?:REF-\d{1,2}|(?:KG|UG|EG|[1-9]OG|DG)-[A-Z]{2,3}[1-9]?-(?:[A-H]|BO|DE)-[1-9]\d?[a-z]?)(?:-T[1-9])?(?![\p{L}\p{N}-])/gu;
/** „Bodenaufbau SZ Unterseite“ → { text: „Bodenaufbau Schlafzimmer Unterseite“, ersetzt: ['SZ'] }; Kern-IDs bleiben, wie sie sind */
function raumAusschreiben(v) {
  const ersetzt = [], roh = s(v), teil = t => t.replace(RAUM_RE, k => { ersetzt.push(k); return RAUM_KUERZEL[k]; });
  let text = '', ab = 0;
  for (const m of roh.matchAll(KERN_ID_RE)) { text += teil(roh.slice(ab, m.index)) + m[0]; ab = m.index + m[0].length; }
  return { text: text + teil(roh.slice(ab)), ersetzt };
}
/** In LabelKit storniert (ab 4.49.0: storniert = {am, kuerzel, grund})? Jede Angabe zählt, auch ein einfaches true.
    Stornierte Proben sind keine Proben mehr: nicht anbieten, nicht zählen, nicht abgleichen – die Nummer bleibt aber vergeben,
    die übrigen Proben behalten ihre LabelKit-Nummer (keine Lücke schließen). */
const istStorniert = p => !!(p && p.storniert);
/** LabelKit-Asbestproben nach Label „P<n>“ (Nummer wie LabelKit: _nr, sonst id) → { aktiv, storniert } (je Map Label → Probe).
    Gäbe es eine Nummer aktiv und storniert zugleich, gilt die aktive. */
function labelkitAsbest(lk) {
  const aktiv = new Map(), storniert = new Map();
  for (const p of (lk && Array.isArray(lk.asbestProben) ? lk.asbestProben : [])) {
    if (!p) continue;
    const n = p._nr != null && p._nr !== '' ? +p._nr : +p.id; if (!n) continue;
    const label = lkVorsilbe(lk, 'asbestProben') + n;   // ab LabelKit 5.12.0 ggf. „A5“
    (istStorniert(p) ? storniert : aktiv).set(label, { nr: n, label, datum: s(p.datum), stelle: s(p.z2), material: s(p.z3), matrix: s(p.matrix) });
  }
  for (const k of aktiv.keys()) storniert.delete(k);
  return { aktiv, storniert };
}
/** Alle Proben mit Asbest- oder KMF-Ergebnis aus _Ergebnisse.json, angereichert mit LabelKit.
    abgleich: Beschreibung aus dem LabelKit-Auftrag (auftrag.proben[].desc, wie ResultKit ihn übernommen hat) gegen die aus dem
    Prüfbericht (berichte[].proben[].desc) – ok: true/false, null = nicht abgleichbar (kein Auftrag oder kein Text).
    offen: LabelKit-Asbestproben ohne Ergebnis (stornierte nie).
    storniert: Laborwerte zu Proben, die in LabelKit storniert sind – nicht im Bericht, nicht im Abgleich, nur als Hinweis. */
/** LabelKit-Auftrag aus _Ergebnisse.json (auftrag.proben[], wie ResultKit ihn übernommen hat): Label → Eintrag, null = kein Auftrag */
const auftragKarte = erg => (erg && erg.auftrag && Array.isArray(erg.auftrag.proben) ? new Map(erg.auftrag.proben.filter(a => a && a.label).map(a => [s(a.label), a])) : null);
/** Entnahmestelle-Abgleich einer Probe (p = Probe aus einem Prüfbericht: desc, art) – für Asbest/KMF und (ab 1.18.0) die
    Chlorid-/PAK-Wischproben im Brandbericht: { labelkit, bericht, auftrag, ok: true/false/null (nicht abgleichbar) } */
function abgleichVon(auftrag, label, p) {
  const a = auftrag && auftrag.get(label);
  const abgleich = { labelkit: a ? tidy(a.desc) : '', bericht: tidy(p && p.desc), auftrag: !!auftrag };
  abgleich.ok = abgleich.labelkit && abgleich.bericht ? !beschreibungWeichtAb(a.desc, p.desc, s(p.art)) : null;
  return abgleich;
}
function probenSammeln(erg, lk) {
  const { aktiv: lkm, storniert: lks } = labelkitAsbest(lk), out = [], storniert = [], gesehen = new Set();
  const berichte = erg && Array.isArray(erg.berichte) ? erg.berichte : [];
  const auftrag = auftragKarte(erg);
  for (const b of berichte) for (const p of (b.proben || [])) {
    const werte = p.werte || [];
    const befund = asbestBefund(werte), kmf = kmfWerte(werte);
    if (!(p.typ === 'Asbest' || befund || kmf.ki || kmf.who)) continue;
    const label = s(p.label) || refLabel(p.ref) || s(p.ref);
    if (gesehen.has(label + '|' + b.bericht)) continue; gesehen.add(label + '|' + b.bericht);
    if (lks.has(label)) { storniert.push({ label, nr: lks.get(label).nr, ref: s(p.ref), labNr: s(p.labNr), bericht: s(b.bericht || p.bericht) }); continue; }
    const l = lkm.get(label) || {}, abgleich = abgleichVon(auftrag, label, p);
    const nr = l.nr || PNR(p.ref) || PNR(label);
    // nrText nur bei eigenen Asbest-Nummern: „A5“ (sonst gilt nr)
    out.push({ label, nr, ...(/^A\d+$/.test(label) ? { nrText: label } : {}), ref: s(p.ref), labNr: s(p.labNr), bericht: s(b.bericht || p.bericht),
      stelle: l.stelle || s(p.raum) || '', material: l.material || matrixMaterial(l.matrix), materialAusMatrix: !l.material && !!matrixMaterial(l.matrix),
      matrix: l.matrix || s(p.art),
      datum: l.datum || s(p.datum), befund, kmf, vorlaeufig: !!b.vorlaeufig, abgleich });
  }
  out.sort((a, b) => (a.nr || 0) - (b.nr || 0));
  const offen = [...lkm].filter(([k]) => !out.some(p => p.label === k)).map(([label, l]) => ({ label, nr: l.nr, stelle: l.stelle, material: l.material }));
  storniert.sort((a, b) => (a.nr || 0) - (b.nr || 0));
  // nurStorniert: LabelKit hat Asbestproben, aber alle sind storniert (dann gibt es keinen Bericht – siehe bericht())
  const nurStorniert = !lkm.size && lks.size ? [...lks.values()].map(l => l.label).sort((a, b) => a.slice(1) - b.slice(1)) : [];
  return { proben: out, offen, storniert, nurStorniert };
}

/* ---------- Projektdaten ---------- */
/** Sieht der Name nach einer Versicherung aus? (Auftraggeber im Versicherungsfall ist meist die Versicherung selbst.) */
const VERSICHERER = /versicher|assekura|allianz|\baxa\b|\bergo\b|\bhuk\b|provinzial|gothaer|\bzurich\b|generali|signal iduna|\br\s*\+\s*v\b|\bdevk\b|\blvm\b|\bvhv\b|\bvgh\b|helvetia|basler|barmenia|continentale|alte leipziger|württembergische|nürnberger|concordia|debeka|mecklenburgische|uelzener|ammerländer/i;
const istVersicherer = name => VERSICHERER.test(s(name));
/** Deckblatt „mit Versicherung“ (VN · Risiko · Versicherer) oder „ohne“ (Auftraggeber · Schadenort), wenn im Bericht nichts gewählt ist:
    Versicherer in der Projektzentrale → mit; kein VN → ohne; VN da: mit, wenn der Auftraggeber eine Versicherung ist, sonst ohne
    (Hausverwaltung, Sanierer, Privatauftrag …). Im Bericht unter „Bericht & Auftrag“ umstellbar (form.deckblatt). */
function versicherungsfallAuto(vn, ag, versicherer) {
  if (versicherer) return { ja: true, grund: 'Versicherer in der Projektzentrale eingetragen' };
  if (!vn) return { ja: false, grund: 'kein VN in der Projektzentrale' };
  if (istVersicherer(nameVon(ag))) return { ja: true, grund: 'Auftraggeber ist eine Versicherung' };
  return { ja: false, grund: 'VN eingetragen, aber der Auftraggeber ist keine Versicherung' };
}
/* Projektnummer „26.0512“ aus einem Text. Das Feld „Projektnummer“ in LabelKit ist Freitext – ältere Projekte tragen dort
   oft die Adresse mit („26.0512 Stegerwaldstraße Leverkusen“). Gleiche Regel in ResultKit (labelkit.ts) und LabelKit. */
const projektNummer = v => (s(v).match(/(?<!\d)\d{2}\.\d{3,6}(?!\d)/) || [''])[0];
/* Gehören zwei Projektangaben zum selben Projekt? Haben beide eine Projektnummer, zählt nur die Nummer;
   sonst (z. B. „2025-047“, „PAK“) der ganze Text wie bisher. */
function gleichesProjekt(a, b) {
  const na = projektNummer(a), nb = projektNummer(b);
  return na && nb ? na === nb : s(a) === s(b);
}

function projektSicht(pj, ordner) {
  pj = pj || {};
  const vn = s(pj.versicherungsnehmer), ag = s(pj.auftraggeber), objekt = s(pj.objekt);
  const auto = versicherungsfallAuto(vn, ag, s(pj.versicherer));
  return { nr: s(pj.projektnummer) || s(ordner && ordner.nr), versicherungsfall: auto.ja, versicherungsfallGrund: auto.grund, vn, ag, objekt, versicherer: s(pj.versicherer),
    schadennummer: s(pj.schadennummer), auftragsdatum: s(pj.auftragsdatum), zustaendig: s(pj.zustaendig && pj.zustaendig.kuerzel) || s(ordner && ordner.kuerzel),
    sachverstaendiger: s(pj.sachverstaendiger),
    // Brandbericht (Projektzentrale PJ_FIELDS): schadendatum JJJJ-MM-TT oder „unbekannt“, ortstermin, nutzung, schadenereignis, brandgut
    schadendatum: s(pj.schadendatum), ortstermin: s(pj.ortstermin), nutzung: s(pj.nutzung), schadenereignis: s(pj.schadenereignis), brandgut: s(pj.brandgut),
    // 1.26.0: Daten aller Ortstermine (JJJJ-MM-TT) – Termin 1 („ortstermin“) und die weiteren aus „weitereOrtstermine“ (Ortstermine.liste);
    // nur gültige Daten, sortiert, ohne doppelte. „ortstermin“ oben bleibt, wie er ist (Text „Am … fand eine Besichtigung statt“ – Stufe 4).
    ortstermine: ortstermineVon(pj) };
}
function ortstermineVon(pj) {
  // Termin 1 wie im Satz „Am … fand“ gelesen (datumDE: auch TT.MM.JJJJ oder mit Uhrzeit), damit er nicht aus dem Vergleich fällt;
  // die weiteren Termine streng wie die Projektzentrale (Ortstermine.gueltig, JJJJ-MM-TT)
  const t1 = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(datumDE(pj.ortstermin));
  const daten = [t1 ? `${t1[3]}-${t1[2]}-${t1[1]}` : '', ...OT.liste(pj).map(e => s(e.datum))].filter(OT.gueltig);
  return [...new Set(daten)].sort();
}
/** Gelbe Zeile „Probenahmedatum in LabelKit …“ (Brandbericht 3., Asbestbericht „Probenahme durch uns“) – nur Hinweis, sperrt nichts.
    lkDaten: TT.MM.JJJJ, sortiert, ohne doppelte. Erfüllt, wenn jedes Datum zu einem der Ortstermine passt.
    Ein Termin (keine gültigen Daten über „ortstermin“ hinaus): Bedingung und Text genau wie bis 1.25.0 – alle Daten nennen, wenn eines abweicht.
    Mehrere Termine: nur die Daten nennen, die zu keinem Termin passen, dazu alle Termine. Leer = keine Zeile. */
/** Gibt es außer Termin 1 noch einen Ortstermin mit gültigem Datum? Sonst gilt alles wie mit einem Termin (bis 1.25.0). */
function mehrereOrtstermine(P) {
  const termine = (P.ortstermine || []).map(datumDE), ot = datumDE(P.ortstermin);
  return termine.length > 1 || (termine.length === 1 && termine[0] !== ot);
}
function probenahmeTerminHinweis(lkDaten, P) {
  const termine = (P.ortstermine || []).map(datumDE);
  const ot = datumDE(P.ortstermin);
  if (!mehrereOrtstermine(P)) return ot && lkDaten.some(d => d !== ot) ? `Probenahmedatum in LabelKit (${liste(lkDaten)}) weicht vom Ortstermin der Projektzentrale (${ot}) ab – bitte prüfen.` : '';
  const fremd = lkDaten.filter(d => !termine.includes(d));
  return fremd.length ? `Probenahmedatum in LabelKit (${liste(fremd)}) passt zu keinem Ortstermin der Projektzentrale (${termine.join(', ')}) – bitte prüfen.` : '';
}

/* ---------- Proben aus dem Lager (ab 1.29.0, LagerKit 0.3.0 L9; Plan berichtkit-lagerprobe-plan.md Abschnitt 3) ----------
   Eine Rückstellprobe, die LabelKit 5.6.0 aus LagerKit übernommen hat, trägt `ausLager: { id, probe: "R2", projekt: "26.0999" }`.
   Erkannt wird NUR an diesem Feld (nie an Texten – das Bohrkern-Segment „R“, „Rückstellprobe – nicht analysieren“, bleibt, wie es ist).
   Jede neue Regel in den Berichtsarten greift nur, wenn es eine solche Probe gibt – sonst laufen dieselben Zweige wie bis 1.28.0. */
const LAGER_LISTEN = [['proben', 'PAK'], ['chloridProben', 'Chlorid'], ['asbestProben', 'Asbest'], ['sonstigeProben', 'Sonstige']];
/** Herkunft „aus dem Lager“ einer LabelKit-Probe: gültig nur als Objekt mit `id` als nicht leerem Text → { id, probe, projekt }, sonst null */
function ausLager(p) {
  const a = p && p.ausLager;
  if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.id !== 'string' || !a.id.trim()) return null;
  return { id: a.id.trim(), probe: s(a.probe), projekt: s(a.projekt) };
}
/** Nummer einer LabelKit-Probe wie lkKarte/labelkitAsbest (_nr, sonst id); 0 = keine */
const lkNummer = p => { const n = p && p._nr != null && p._nr !== '' ? +p._nr : +(p && p.id); return Number.isFinite(n) && n > 0 ? n : 0; };
/** LabelKit-Proben (PAK, Chlorid, Asbest, Sonstige) mit gültigem ausLager → [{ p, liste, art, nr, label, lager, storniert }]; ohne mitStorno nur aktive */
function lagerKandidaten(lk, mitStorno) {
  const out = [];
  for (const [k, art] of LAGER_LISTEN) for (const p of (lk && Array.isArray(lk[k]) ? lk[k] : [])) {
    if (!p || (istStorniert(p) && !mitStorno)) continue;
    const lager = ausLager(p), nr = lkNummer(p);
    if (lager && nr) out.push({ p, liste: k, art, nr, label: lkVorsilbe(lk, k) + nr, lager, storniert: istStorniert(p) });
  }
  return out;
}
/** Proben aus dem Lager einer LabelKit-Datei bzw. Mitteilung (lk) – geprüft gegen das ganze Projekt (lkAlle, ohne Mitteilungs-Ebene = lk).
    Tragen zwei aktive Proben dieselbe ausLager.id (Kopie aus einem alten LabelKit-Fenster, R5 im LagerKit-Plan), gelten beide als normale
    Proben, dazu eine gelbe Zeile, wenn eine davon in diesem Bericht steht.
    → { eintraege: [{ p, liste, art, nr, label, lager, datum (TT.MM.JJJJ oder '') }] nach Nummer, objekte: Set der Proben-Objekte aus lk,
        objekteAlle: Set der Proben-Objekte aus lkAlle, labels / labelsAlle: Set der Labels „P<n>“, hinweise: [] } */
function lagerProben(lk, lkAlle) {
  // doppelt: auch eine stornierte Probe zählt (wie LabelKit „schon übernommen“) – sonst würde eine Kopie aus einem alten Fenster nach dem
  // Stornieren des Originals still zur Probe aus dem Lager (unabhängiges Review)
  const alle = lagerKandidaten(lkAlle || lk), je = new Map();
  for (const x of lagerKandidaten(lkAlle || lk, true)) { if (!je.has(x.lager.id)) je.set(x.lager.id, []); je.get(x.lager.id).push(x); }
  const doppelt = new Set([...je].filter(([, xs]) => xs.length > 1).map(([id]) => id));
  // Datum nur, wenn es ein echtes Datum ist (sonst Lücke + gelbe Zeile, nie den Text unverändert)
  const tag = v => { const d = datumDE(v), m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(d); return m && gueltigerTag(`${m[3]}-${m[2]}-${m[1]}`) ? d : ''; };
  const eintraege = lagerKandidaten(lk).filter(x => !doppelt.has(x.lager.id)).map(x => ({ ...x, datum: tag(x.p.datum) })).sort((a, b) => a.nr - b.nr);
  const hier = new Set(lagerKandidaten(lk).map(x => x.lager.id)), hinweise = [];
  for (const id of doppelt) if (hier.has(id)) {
    const xs = je.get(id).sort((a, b) => a.nr - b.nr), r = [...new Set(xs.map(x => x.lager.probe).filter(Boolean))];
    hinweise.push(`${liste(xs.map(x => x.label + (x.storniert ? ' (storniert)' : '')))} tragen dieselbe Herkunft aus dem Lager${r.length ? ` (${r.join(', ')})` : ''} – in LabelKit prüfen.`);
  }
  const gueltigAlle = alle.filter(x => !doppelt.has(x.lager.id));
  return { eintraege, objekte: new Set(eintraege.map(x => x.p)), objekteAlle: new Set(gueltigAlle.map(x => x.p)),
    labels: new Set(eintraege.map(x => x.label)), labelsAlle: new Set(gueltigAlle.map(x => x.label)), hinweise };
}
/** Probennummern im Satz wie nrText im Brandbericht: „14“, „14 und 15“, „14 bis 16“ (Test: gleich wie BerichtBrand.nrText) */
function nummernText(nrs) {
  // 1.34.0: eigene Asbest-Nummern „A5“ (LabelKit 5.12.0) stehen getrennt hinter den Zahlen: „4, 5 und A1 bis A3“
  const istA = k => typeof k === 'string' && /^A\d+$/.test(k), teile = [];
  for (const a of [false, true]) {
    const n = [...new Set(nrs.filter(k => istA(k) === a).map(k => a ? +k.slice(1) : k))].sort((x, y) => x - y), v = a ? 'A' : '';
    for (let i = 0; i < n.length;) {
      let j = i; while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
      if (j - i >= 2) teile.push(`${v}${n[i]} bis ${v}${n[j]}`); else for (let k = i; k <= j; k++) teile.push(v + String(n[k]));
      i = j + 1;
    }
  }
  return liste(teile);
}
/** Kennung einer Lagerprobe im Satz: Zahl, bei eigenen Asbest-Nummern „A5“ */
const lagerKennung = x => /^A\d+$/.test(x.label || '') ? x.label : x.nr;
/** Der Satz – ein Baustein an einer Stelle (Basti, 29.11.2026: ein Satz mit Labordatum; die Zwei-Satz-Fassung wäre nur hier zu ändern).
    datum / labordatum: Text oder Lücke */
const LAGER_SATZ = (n, nummern, datum, labordatum) => [`${n === 1 ? 'Probe' : 'Proben'} ${nummern} ${n === 1 ? 'wurde' : 'wurden'} am `, datum,
  ` entnommen und als ${n === 1 ? 'Rückstellprobe' : 'Rückstellproben'} aufbewahrt und am `, labordatum, ' zur Untersuchung an das Labor gegeben.'];
/** Laborübergabe-Datei von Auftrag 1 im Ordner „Laboraufträge“: „<Nr>_<Art>_<T.M.JJJJ>_Laborübergabe.xls“ – ohne „_Auftrag-n_“ (die haben
    Nachaufträge), auch „Laboruebergabe“. Art wie LabelKit benennt (Sonstige mit Haken „Chlorid-Bohrmehl“: „Chlorid_Bohrmehl“). */
const UEBERGABE_NAME = /^(.+?)_(PAK|Chlorid_Bohrmehl|Chlorid|Asbest|Sonstige)_(\d{1,2})\.(\d{1,2})\.(\d{4})_Labor(?:ü|ue)bergabe(?: \(\d+\))?\.xlsx?$/i;   // wie LabelKit auftragDateienLesen
const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/;
const gueltigerTag = iso => { if (!ISO_TAG.test(iso)) return false; const d = new Date(iso + 'T12:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso; };
const ortsTag = v => { if (v == null || v === '' || typeof v === 'boolean') return ''; const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Tage (JJJJ-MM-TT) der Laborübergaben von Auftrag 1 je Art: { PAK: Set, … } – Sonstige und Chlorid_Bohrmehl zusammen (eine Liste in LabelKit).
    namen: Dateinamen in „Laboraufträge“ (null = Ordner nicht lesbar); nur Dateien dieses Projekts (Nummer im Namen). */
function uebergabeTage(namen, projektNr) {
  const out = { PAK: new Set(), Chlorid: new Set(), Asbest: new Set(), Sonstige: new Set(), projektNr: s(projektNr) };
  for (const roh of namen || []) {
    const m = UEBERGABE_NAME.exec(String(roh == null ? '' : roh).normalize('NFC')); if (!m) continue;
    if (!out.projektNr || !gleichesProjekt(m[1], out.projektNr)) continue;
    const iso = `${m[5]}-${m[4].padStart(2, '0')}-${m[3].padStart(2, '0')}`; if (!gueltigerTag(iso)) continue;
    const art = /^chlorid_bohrmehl$/i.test(m[2]) || /^sonstige$/i.test(m[2]) ? 'Sonstige' : /^pak$/i.test(m[2]) ? 'PAK' : /^chlorid$/i.test(m[2]) ? 'Chlorid' : 'Asbest';
    out[art].add(iso);
  }
  return out;
}
/** Labordatum einer Probe aus dem Lager (S2) → { datum: 'TT.MM.JJJJ' | '', grund }.
    Nachauftrag (Kennung a2, a3 … in LabelKit): Tag des Auftrags. Auftrag 1 oder kein Merkmal: genau ein Tag der Laborübergabe-Dateien dieser Art
    (nur Dateien von dem Tag an, an dem die Nummer der Probe fest wurde – eine ältere Datei kann sie nicht enthalten). Sonst nie raten: Grund. */
function lagerLabordatum(x, lkL, tage) {
  const k = lkL ? lkL.von(x.p, x.liste) : null, n = LA.auftragNr(k);
  if (n >= 2) {
    const a = lkL.auftraege.find(y => y.id === k);
    // nur ein echtes Kalenderdatum (Codex #42: „2026-02-31“ hat die Form, ist aber kein Tag)
    return a && gueltigerTag(a.am) ? { datum: datumDE(a.am), grund: '' } : { datum: '', grund: `Laborauftrag ${n} hat in LabelKit kein gültiges Datum` };
  }
  if (!k && lkL && lkL.mehrere) return { datum: '', grund: 'in LabelKit noch keinem Laborauftrag zugeordnet' };
  if (!x.p.nrFest) return { datum: '', grund: 'Probennummer in LabelKit noch nicht fest – noch nicht beim Labor?' };
  if (!tage) return { datum: '', grund: 'Ordner „Laboraufträge“ nicht lesbar' };
  if (!tage.projektNr) return { datum: '', grund: 'Projektnummer unbekannt – Laborübergaben nicht zuzuordnen' };
  const ab = ortsTag(x.p.nrFest && x.p.nrFest.am);
  if (!ab) return { datum: '', grund: 'in LabelKit fehlt, wann die Probennummer fest wurde' };
  const t = [...tage[x.art]].filter(d => d >= ab).sort();
  if (t.length === 1) return { datum: datumDE(t[0]), grund: '' };
  return { datum: '', grund: t.length ? `mehrere Laborübergaben ${x.art} in „Laboraufträge“ (${liste(t.map(datumDE))})` : `keine Laborübergabe ${x.art} in „Laboraufträge“` };
}
/** Sätze für Proben aus dem Lager (S1, S3, S7, S8): ein Satz je Gruppe gleicher Angaben (Probenahmedatum + Labordatum), nach Datum sortiert;
    keine Projekt- und keine R-Nummer im Satz. Fehlt eine Angabe: Lücke und gelbe Zeile, nie geraten.
    eintraege: aus lagerProben(); o: { lkAlle, laboruebergaben (Namen in „Laboraufträge“ | null), projektNr } → { runs: [...], hinweise: [] } */
function lagerSaetze(eintraege, o = {}) {
  if (!eintraege.length) return { runs: [], hinweise: [] };
  const lkL = o.lkAlle ? LA.lesen(o.lkAlle) : null, hinweise = [];
  const brauchtTage = eintraege.some(x => LA.auftragNr(lkL ? lkL.von(x.p, x.liste) : null) < 2);
  const tage = brauchtTage && Array.isArray(o.laboruebergaben) ? uebergabeTage(o.laboruebergaben, o.projektNr) : null;
  const mit = eintraege.map(x => ({ ...x, labor: lagerLabordatum(x, lkL, tage) }));
  const ohneDatum = mit.filter(x => !x.datum);
  if (ohneDatum.length) hinweise.push(ohneDatum.length === 1
    ? `Probe ${lagerKennung(ohneDatum[0])} kommt aus dem Lager, hat in LabelKit aber kein Probenahmedatum – in LabelKit eintragen.`
    : `Proben ${nummernText(ohneDatum.map(lagerKennung))} kommen aus dem Lager, haben in LabelKit aber kein Probenahmedatum – in LabelKit eintragen.`);
  const gruende = new Map();
  for (const x of mit.filter(y => !y.labor.datum)) { if (!gruende.has(x.labor.grund)) gruende.set(x.labor.grund, []); gruende.get(x.labor.grund).push(lagerKennung(x)); }
  for (const [grund, nrs] of gruende) hinweise.push(`${nrs.length === 1 ? `Probe ${nrs[0]} kommt` : `Proben ${nummernText(nrs)} kommen`} aus dem Lager – der Tag, an dem sie ans Labor ${nrs.length === 1 ? 'ging' : 'gingen'}, ist nicht sicher (${grund}); im Satz steht „[Datum Laborauftrag]“.`);
  const iso = d => d ? d.split('.').reverse().join('-') : '9999';
  const gruppen = new Map();
  for (const x of mit) { const key = x.datum + '|' + x.labor.datum; if (!gruppen.has(key)) gruppen.set(key, []); gruppen.get(key).push(x); }
  const runs = [];
  [...gruppen.values()].sort((a, b) => iso(a[0].datum).localeCompare(iso(b[0].datum)) || iso(a[0].labor.datum).localeCompare(iso(b[0].labor.datum)) || a[0].nr - b[0].nr)
    .forEach((xs, i) => {
      if (i) runs.push(' ');
      runs.push(...LAGER_SATZ(xs.length, nummernText(xs.map(lagerKennung)), xs[0].datum || { gap: '[Probenahmedatum]' }, xs[0].labor.datum || { gap: '[Datum Laborauftrag]' }));
    });
  return { runs, hinweise };
}

/* ---------- Bausteine, die jede Berichtsart braucht ----------
   Reihenfolge der Aufrufe in einer Berichtsart = Reihenfolge der Hinweise in der Liste (sie werden hier nur angehängt). */

/** LabelKit-Datei eines anderen Projekts: nichts daraus darf in den Bericht → Sperre */
function labelkitProjektPruefen(e, P, sperren, hinweise) {
  const lkNr = s(e.lk && e.lk.projekt && e.lk.projekt.nr), nr = s(e.ordner && e.ordner.nr) || P.nr;
  if (lkNr && nr && !gleichesProjekt(lkNr, nr)) sperren.push(`Die LabelKit-Datei gehört zu Projekt ${lkNr}, nicht zu ${nr} – in LabelKit/ResultKit prüfen.`);
  // Ohne Projektnummer (ältere Datei, LabelKit vor 5.0) – wie ResultKit: nur ein Hinweis, die Datei liegt im Projektordner
  else if (e.lk && !lkNr && hinweise) hinweise.push(`Die LabelKit-Datei enthält keine Projektnummer (ältere Datei) – ob sie zu ${nr ? 'Projekt ' + nr : 'diesem Projekt'} gehört, kann BerichtKit nicht prüfen. Bitte in LabelKit nachsehen.`);
}

/** Bericht je Mitteilung (ab 1.28.0, Stufe 4): Sperren und Hinweise der gewählten Mitteilung (bericht-mitteilung.js, app.js) übernehmen.
    Ohne e.mitteilung (keine Mitteilungs-Ebene) geschieht nichts – Reihenfolge und Inhalt der Hinweise wie bis 1.27.0. */
function mitteilungUebernehmen(e, sperren, hinweise) {
  const mt = e && e.mitteilung; if (!mt) return;
  for (const x of mt.sperren || []) sperren.push(x);
  for (const x of mt.hinweise || []) hinweise.push(x);
}

/* ---------- B2 (Audit Lauf 2, Entscheidung 20.11.2026): passt die ResultKit-Übernahme noch zum Ordner? ----------
   Wie ResultKit seinen Stand bildet (src/main.ts einlesen, standKennung): die Dateien *.xml/*.pdf direkt in „Laborergebnisse“ (Name|Größe|Zeit)
   und die LabelKit-Datei dieses Projekts als „Laboraufträge/<Name>“. Beide Teile getrennt: geänderte Prüfberichte sperren das Speichern
   unter dem Endnamen, eine nur geänderte LabelKit-Datei nicht (gelbe Zeile). Eine Übernahme aus einem anderen Projekt sperrt immer. */
const LK_PFAD = 'Laboraufträge/';
/** erg: _Ergebnisse.json · labor: [{ name, size, t }] jetzt in „Laborergebnisse“ · lk: { name, size, t } | null (Wahl wie ResultKit) ·
    projektNr: aus dem Ordnernamen → null ohne Übernahme, sonst { fremd, labor: { neu, fehlt, geaendert }, laborAnders, labelkitAnders, uebernommen[, unbekannt] } */
function ergebnisStand(erg, labor, lk, projektNr) {
  if (!erg || typeof erg !== 'object') return null;
  const ep = s(erg.projekt), fremd = ep && s(projektNr) && ep !== s(projektNr) ? ep : '';
  // ohne „dateien“ und „stand“ (Übernahme aus einer alten ResultKit-Fassung) ist der Stand unbekannt: gelbe Zeile, keine Sperre
  // (Nachtrag Audit Lauf 2, gebaut in Lauf 5). Ein fremdes Projekt sperrt weiter.
  if (!Array.isArray(erg.dateien) && !s(erg.stand)) return { unbekannt: true, fremd, labor: { neu: [], fehlt: [], geaendert: [] }, laborAnders: false, labelkitAnders: false,
    uebernommen: /^\d{4}-\d{2}-\d{2}/.test(s(erg.uebernommen)) ? s(erg.uebernommen).slice(0, 10) : '' };
  const eintrag = d => (d && typeof d.name === 'string' ? { name: d.name, k: `${Number(d.size)}|${Number(d.t)}` } : null);
  // dateien (ab ResultKit 1.x immer dabei); sonst die Zeilen von stand („Name|Größe|Zeit“)
  const alt = (Array.isArray(erg.dateien) ? erg.dateien.map(eintrag)
    : String(erg.stand || '').split('\n').map(z => { const m = /^(.*)\|(\d+)\|(\d+)$/.exec(z); return m ? { name: m[1], k: `${m[2]}|${m[3]}` } : null; })).filter(Boolean);
  const altLabor = new Map(alt.filter(d => !d.name.startsWith(LK_PFAD)).map(d => [d.name, d.k]));
  const altLk = alt.filter(d => d.name.startsWith(LK_PFAD)).map(d => d.name + '|' + d.k).sort().join('\n');
  const jetzt = new Map((labor || []).map(eintrag).filter(Boolean).map(d => [d.name, d.k]));
  const neu = [...jetzt.keys()].filter(n => !altLabor.has(n)).sort(), fehlt = [...altLabor.keys()].filter(n => !jetzt.has(n)).sort();
  const geaendert = [...jetzt.keys()].filter(n => altLabor.has(n) && altLabor.get(n) !== jetzt.get(n)).sort();
  const l = eintrag(lk), lkJetzt = l ? LK_PFAD + l.name + '|' + l.k : '';
  return { fremd, labor: { neu, fehlt, geaendert }, laborAnders: !!(neu.length || fehlt.length || geaendert.length), labelkitAnders: lkJetzt !== altLk,
    uebernommen: /^\d{4}-\d{2}-\d{2}/.test(s(erg.uebernommen)) ? s(erg.uebernommen).slice(0, 10) : '' };
}
/** Satz zum Stand (gelbe Zeile und Sperre): was sich seit der Übernahme in „Laborergebnisse“ geändert hat */
function ergebnisStandText(st) {
  const namen = xs => xs.slice(0, 3).map(n => `„${n}“`).join(', ') + (xs.length > 3 ? ` und ${xs.length - 3} weitere` : '');
  const teile = [st.labor.neu.length ? 'neu: ' + namen(st.labor.neu) : '', st.labor.geaendert.length ? 'geändert: ' + namen(st.labor.geaendert) : '',
    st.labor.fehlt.length ? 'nicht mehr da: ' + namen(st.labor.fehlt) : ''].filter(Boolean).join('; ');
  const am = st.uebernommen ? ` (übernommen am ${datumDE(st.uebernommen)})` : '';
  return { am, teile };
}
/** Sperren aus dem Stand (Modell): fremdes Projekt immer, geänderte Prüfberichte; die nur geänderte LabelKit-Datei zeigt app.js als gelbe Zeile */
function ergebnisStandPruefen(e, P, sperren) {
  const st = e.ergStand; if (!st) return;
  const nr = s(e.ordner && e.ordner.nr) || P.nr, { am, teile } = ergebnisStandText(st);
  if (st.fremd) sperren.push(`Die Laborergebnisse aus ResultKit („_Ergebnisse.json“) gehören zu Projekt ${st.fremd}, nicht zu ${nr} – in ResultKit in diesem Projekt erneut übernehmen.`);
  if (st.laborAnders) sperren.push(`Die Prüfberichte in „Laborergebnisse“ haben sich seit der Übernahme in ResultKit${am} geändert (${teile}) – erst in ResultKit erneut übernehmen. „Entwurf herunterladen“ geht.`);
}

/** Deckblatt-Feldblock „mit Versicherung“ (VN · Risiko · Versicherer) oder „ohne“ (Auftraggeber · Schadenort), dazu Schaden-Nr.
    → { vfall, felder, versicherer, versichererQuelle } */
function deckblattFelder(P, f, hinweise) {
  const felder = [];
  // Versicherer: Eingabe, dann Feld „Versicherer“ der Projektzentrale, sonst angenommen: Auftraggeber (der Arbeitszettel-Import
  // schreibt im Versicherungsfall die Versicherung dorthin) – aber nicht, wenn der Auftraggeber der VN selbst ist (→ Lücke).
  const vfall = f.deckblatt === 'versicherung' ? true : f.deckblatt === 'direkt' ? false : P.versicherungsfall;
  if (!f.deckblatt && !vfall && P.vn) hinweise.push(`Deckblatt ohne Versicherung (${P.versicherungsfallGrund}) – ist doch eine Versicherung beteiligt, unter „Bericht & Auftrag“ umstellen.`);
  const agIstVn = vfall && gleicherName(nameVon(P.ag), nameVon(P.vn));
  const versicherer = s(f.versicherer) || nameVon(P.versicherer) || (agIstVn ? '' : nameVon(P.ag));
  // Annahme „Auftraggeber = Versicherer“: eine Meldung (versichererQuelle), mit „✓ stimmt“ bestätigt (versOk = bestätigter Name –
  // ändert sich der Auftraggeber, gilt die Bestätigung nicht mehr)
  let versichererQuelle = null;
  if (vfall && !s(f.versicherer) && !P.versicherer) {
    if (agIstVn) hinweise.push('Auftraggeber und VN sind gleich – trag den Versicherer unter „Versicherer“ ein.');
    else if (versicherer) versichererQuelle = gleicherName(s(f.versOk), versicherer)
      ? { angenommen: false, wert: versicherer, text: 'Auftraggeber = Versicherer (bestätigt)' }
      : { angenommen: true, wert: versicherer, text: `Versicherer angenommen: Auftraggeber „${versicherer}“ – bitte prüfen. Stimmt das nicht, trag den Versicherer unter „Versicherer“ ein (oder in der Projektzentrale).` };
  }
  if (vfall) {
    felder.push(['VN:', zeilen(P.vn)], ['Risiko:', zeilen(P.objekt)], ['Versicherer:', [versicherer].filter(Boolean)]);
  } else {
    felder.push(['Auftraggeber:', zeilen(P.ag)], ['Schadenort:', zeilen(P.objekt)]);
  }
  if (P.schadennummer) felder.push(['Schaden-Nr.:', [P.schadennummer]]);
  felder.forEach(([k, v]) => { if (!v.length) v.push({ gap: `[${k.replace(':', '')}]` }); });
  return { vfall, felder, versicherer, versichererQuelle };
}

/** Kopf der Folgeseiten (4 Zeilen, 9 pt): Titel, Betreff, VN bzw. AG, Risiko bzw. Schadenort. Lücken hier bekommen in Word
    keinen Kommentar (bericht-docx.js) – jede muss mit gleichem Namen auch auf dem Deckblatt oder im Text stehen. */
function kopfZeilen(titel, betreff, P, vfall) {
  return [titel, betreff,
    vfall ? ['VN: ', L(zeilen(P.vn).join(', '), 'VN')] : ['AG: ', L(zeilen(P.ag).join(', '), 'Auftraggeber')],
    [vfall ? 'Risiko: ' : 'Schadenort: ', L(zeilen(P.objekt).join(', '), 'Objekt')]];
}

/** Auftraggeber im Satz („… durch <X> beauftragt“): eigene Eingabe bleibt, wie sie ist; der unveränderte Name aus der
    Projektzentrale bekommt den Artikel. → Run (Text oder Lücke) */
function auftraggeberImSatz(f, P, hinweise) {
  const agEingabe = s(f.agSatz), agName = nameVon(P.ag);
  const agArt = !agEingabe || agEingabe === agName ? mitArtikel(agName) : { text: agEingabe, artikel: true };
  if (agArt.text && !agArt.artikel) hinweise.push(`Auftraggeber im Satz: „durch ${agArt.text} beauftragt“ – Artikel prüfen (z. B. „die …“, „Herrn …“).`);
  return L(agArt.text, 'Auftraggeber');
}

/** PDF eines Prüfberichts im Projektordner („Laborergebnisse/…pdf“), sonst '' */
function pruefberichtPdf(erg, nr) {
  const ergBerichte = erg && Array.isArray(erg.berichte) ? erg.berichte : [];
  const b = ergBerichte.find(x => s(x.bericht) === nr), pdf = b && b.sources && s(b.sources.pdf);
  return pdf ? 'Laborergebnisse/' + pdf : '';
}

/** Hinweise und Sprünge (FotoKit/PlanKit) aus BerichtAnlagen.zusammenstellen übernehmen */
function anlagenUebernehmen(A, hinweise, hinweisAktionen) {
  hinweise.push(...A.hinweise);
  for (const [h, a] of Object.entries(A.aktionen || {})) { const art = ANL.ARTEN[a.art]; hinweisAktionen[h] = { app: art.app, link: art.link, ziel: art.ziel, was: a.was }; }
}

/** Anlagen für den Bericht: „Anlage n:“ | Prüfbericht Nr. … / (Labor) – zweizeilig mit hängendem Einzug, die übrigen einzeilig;
    anlagen = als Fließtext; anlagenDateien = Pfade aller Anlagen für die Übergabe ans Büro („Laborergebnisse/…pdf“, „Fotos/…pdf“). */
function anlagenAusgabe(A) {
  const anlagenTeile = A.liste.map(a => ({ label: `Anlage ${a.nr}:`, zeilen: a.zeilen }));
  const anlagen = anlagenTeile.map(a => [a.label + ' ', ...a.zeilen.flatMap((z, i) => i ? [' ', ...z] : z)]);
  const anlagenDateien = A.liste.flatMap(a => a.dateien);
  const anlagenListe = A.liste.map(a => ({ nr: a.nr, art: a.art, titel: a.titel, dateien: a.dateien }));
  return { anlagenTeile, anlagen, anlagenDateien, anlagenListe, anlagenVerzeichnis: anlagenVerzeichnis(A.liste) };
}
/** Anlagenverzeichnis ab 1.31.0 (Wunsch Dr. S 10.12.2026): unter „Anlagen“ je Zeile „Benennung:“ ⇥ Dateiname (ohne Ordner und Endung),
    Prüfberichte als „Prüfbericht, Nr.:“ ⇥ Nr. ⇥ (Labor) – mehrere untereinander, die Benennung nur einmal; ebenso mehrere Dateien einer
    Anlage (Bilddokumentation Teil 1 und 2). Keine Nummern – die Reihenfolge bleibt die der Anlagen (Prüfberichte zuerst).
    → [{ art, label, zeilen: [Runs] }]; '\t' ist ein Tab (Word: Spalten), Lücken bleiben Lücken. anlagenListe (mit nr) bleibt für BüroKit. */
function anlagenVerzeichnis(liste) {
  const datei = p => s(p).split(/[\\/]/).pop().replace(/\.[A-Za-z0-9]{2,5}$/, '');
  const out = [];
  for (const a of liste) {
    const pb = a.art === 'pruefbericht';
    const label = pb ? 'Prüfbericht, Nr.:' : `${s(a.titel)}:`;
    const zeilen = pb ? [[...a.zeilen[0].slice(1), '\t', ...(a.zeilen[1] || [])]]
      : (a.dateien || []).length ? a.dateien.map(d => [datei(d)]) : [['–']];
    const vorher = out[out.length - 1];
    if (vorher && vorher.art === a.art && vorher.label === label) vorher.zeilen.push(...zeilen);
    else out.push({ art: a.art, label, zeilen });
  }
  return out;
}

/** Unterschriften: je Unterschrift Person und Rolle („als Sachverständige(r)“ / „als Messtechniker(in)“); ohne Wahl gilt die Rolle
    aus den Einstellungen. Hinweise: Rolle nicht festgelegt, Frau/Herr fehlt; svQuelle: Unterschrift nur vorgeschlagen.
    personen = { sv, pn, mt } (aus person()), zugestellt: Proben nicht selbst genommen → { unterschriften, svQuelle } */
function unterschriftenBlock(e, f, personen, zugestellt, hinweise, hinweisAktionen) {
  const { sv, pn, mt } = personen;
  const unterschriften = [], alsRolle = (p, r) => p && (r === 'sv' || r === 'mt') ? { ...p, rolle: r } : p;
  const u1 = alsRolle(sv, f.rolle1), u2 = alsRolle(mt, f.rolle2);
  if (u1) unterschriften.push({ kuerzel: u1.kuerzel, rolle: rollentext(u1), name: u1.name });
  else unterschriften.push({ kuerzel: '', rolle: 'Sachverständige(r)', name: { gap: '[Sachverständige(r)]' } });
  if (u2 && (!u1 || u2.kuerzel !== u1.kuerzel)) unterschriften.push({ kuerzel: u2.kuerzel, rolle: rollentext(u2), name: u2.name });
  // Hängt an der Rolle, nicht am Eintrag: Ein Eintrag nur mit Frau/Herr oder Namen legt die Rolle nicht fest
  if (sv && pn && sv.kuerzel === pn.kuerzel && !f.rolle1 && !rolleFestgelegt(e.cfg, sv.kuerzel) && !zugestellt) {
    const h = `${sv.name} hat die Proben genommen und unterschreibt als Sachverständige(r) – die Rolle ist in den Einstellungen noch nicht festgelegt. Leg sie dort einmal fest (Sachverständige(r) oder Messtechniker(in)).`;
    hinweise.push(h); hinweisAktionen[h] = { einstellungen: true };
  }
  // Unterschrift nur vorgeschlagen (Zuständiger ist Messtechniker(in) oder fehlt): Annahme mit „✓ stimmt“ (svOk = bestätigtes Kürzel)
  const svV = f.svVorschlag;
  const svQuelle = sv && svV && svV.angenommen && s(svV.kuerzel) === sv.kuerzel
    ? (s(f.svOk) === sv.kuerzel ? { angenommen: false, text: 'bestätigt' }
      : { angenommen: true, text: `Unterschrift: ${sv.name} angenommen (${svV.grund}) – bitte prüfen.` })
    : null;
  [sv, pn, mt].filter((p, i, xs) => p && xs.findIndex(q => q && q.kuerzel === p.kuerzel) === i).forEach(p => { if (!p.geschlecht) hinweise.push(`${p.name}: in den Einstellungen fehlt Frau/Herr.`); });
  // B6 (Audit Lauf 2): Unterschrift-PNG fehlt – nur, wenn app.js weiß, welche es gibt (e.unterschriftDa); keine Sperre
  if (typeof e.unterschriftDa === 'function') for (const u of unterschriften) if (u.kuerzel && !e.unterschriftDa(u.kuerzel)) {
    const h = `Für ${typeof u.name === 'string' ? u.name : u.kuerzel} ist keine Unterschrift hinterlegt („_Spektron-Unterschriften/${u.kuerzel}.png“ im Archivordner) – das Word hat dort nur die leere Linie.`;
    hinweise.push(h); hinweisAktionen[h] = { einstellungen: true };
  }
  return { unterschriften, svQuelle };
}

/** Kennzeile „Vorläufig“ (Kopf), wenn ein Prüfbericht vorläufig ist */
const kennzeilenVorlaeufig = vorlaeufig => vorlaeufig ? [{ art: 'vorlaeufig', text: 'Vorläufig – beruht auf einem vorläufigen Prüfbericht' }] : [];
/** Kennzeile „ÜBUNG“ (1.29.2, Spektron-Tour): nur wenn _Projekt.json genau `uebung: true` trägt – das setzt allein die Projektzentrale
    beim Übungsprojekt im Übungsordner (_Spektron-Uebung). Steht vor allen anderen Kennzeilen (auch vor „ENTWURF“, siehe alsEntwurf).
    Ohne das Feld (jedes echte Projekt) bleibt alles wie bis 1.29.1 – Dateiname, Lücken, Sperren, Speichern, Übergabe unberührt. */
const kennzeilenUebung = pj => pj && pj.uebung === true ? [{ art: 'uebung', text: 'ÜBUNG – kein echtes Gutachten' }] : [];

/** Annahmen, die mit „✓ stimmt“ bestätigt werden: je eine Meldung (Hinweisliste, am Feld nur „angenommen – bitte prüfen“).
    quellen = [[id, quelle|null], …] */
const annahmenAus = quellen => quellen.filter(([, q]) => q && q.angenommen).map(([id, q]) => ({ id, text: q.text, wert: q.wert }));

/** Probenehmer: Es zählt nur ein genauer Treffer aus dem Feldbogen (LabelKit schlägt die Namen der Mitarbeiterliste vor) oder die
    eigene Auswahl. Alles andere – meist der Zuständige laut Ordnername – ist eine Annahme und wird angezeigt. */
function pnQuelle(f, fb, zugestellt, pn, zustaendig) {
  if (zugestellt || !pn) return null;
  const text = s(fb && fb.text), k = s(fb && fb.kuerzel), gewaehlt = s(f.probenehmer);
  if (k && k === gewaehlt) return { angenommen: false, text: `aus dem Feldbogen (LabelKit): „${text}“` };
  if (f.pnQuelle === 'hand') return { angenommen: false, text: 'eigene Auswahl' + (text ? ` – Feldbogen: „${text}“` : '') };
  const grund = k ? `Feldbogen nennt „${text}“` : text ? `Feldbogen „${text}“ passt zu keinem Namen der Mitarbeiterliste`
    : 'kein Probenehmer im Feldbogen';
  return { angenommen: true, text: `Probenehmer ${pn.name} angenommen (${gewaehlt === zustaendig ? 'zuständig laut Ordner' : 'nicht aus dem Feldbogen'}; ${grund}) – bitte prüfen.` };
}
/** „…_ENTWURF.docx“ – Dateiname, solange der Bericht nicht fertig ist: gesperrt (alsEntwurf) oder ab 1.38.0 mit Lücken (app.js speichern). */
const entwurfName = name => /_ENTWURF\.docx$/i.test(name) ? name : name.replace(/\.docx$/i, '_ENTWURF.docx');
/** Fassung zum Herunterladen, wenn das Speichern gesperrt ist: Kopfzeile „ENTWURF“ und „_ENTWURF“ im Dateinamen. */
function alsEntwurf(m) {
  // „ÜBUNG“ bleibt vorn (1.29.2); ohne Übung genau wie bis 1.29.1: ENTWURF vor allen anderen
  const kz = m.kennzeilen || [], ueb = kz.filter(k => k.art === 'uebung');
  return { ...m, dateiname: entwurfName(m.dateiname), kennzeilen: [...ueb, { art: 'entwurf', text: 'ENTWURF – nicht versenden' }, ...kz.filter(k => k.art !== 'uebung')] };
}
/** Alle offenen Lücken im Modell (für die Hinweisliste) */
function luecken(m) {
  const out = new Set();
  const lauf = x => { if (!x) return; if (Array.isArray(x)) x.forEach(lauf); else if (typeof x === 'object') { if (x.gap) out.add(x.gap); else Object.values(x).forEach(lauf); } };
  lauf([m.deckblatt, m.kopf, m.abschnitte, m.unterschriften, m.anlagen]);
  return [...out];
}
/** Runs → reiner Text (Lücken in eckigen Klammern, Fettes ohne Auszeichnung) */
const text = runs => (Array.isArray(runs) ? runs : [runs]).map(r => (r && typeof r === 'object' ? (r.gap != null ? r.gap : String(r.b == null ? '' : r.b)) : String(r == null ? '' : r))).join('');

/* ---------- Freitext (Formularfelder, ab 1.14.0) ----------
   Schreibweise im Feld, je Zeile:
     Text            → Absatz (Zeilenumbruch = neuer Absatz, Leerzeilen zählen nicht)
     - Text          → Aufzählungspunkt (auch „– “, „• “, „* “)
     ## Titel        → kursiver Zwischentitel ohne Nummer (z. B. ein Raum)
     [Abb: Datei]    → Foto mit „Abb. n: …“ (Bildunterschrift = Beschreibung aus FotoKit); [Abb: Datei | Text] = eigene Bildunterschrift
   Im Text: **fett**; [Großbuchstabe …] wird eine Lücke (gelb + Kommentar) – genau das Muster, das die Projektzentrale findet.
   o.label (8. Zusammenfassung): jede Zeile ein Aufzählungspunkt, „Bereich: Maßnahme“ → fettes „Bereich:“.
   o.abb = { n } zählt die Abbildungen über den ganzen Bericht; o.fotoKit = FotoKit-Bilder ({ Datei: { beschreibung, aussortiert } })
   nur für Bildunterschrift und Hinweise. Leeres Feld → [] (der Aufrufer setzt seine Lücke mit Anweisung).
   Blöcke: p, li (Aufzählung), h2 mit stufe 2 (Zwischentitel), fig { label: 'foto:'+Datei, datei, caption (Text oder Runs) }. */
const ABB_ZEILE = /^\[\s*Abb\.?\s*:\s*([^\]|]+?)\s*(?:\|\s*([^\]]*?)\s*)?\]$/i;
const LUECKE_IM_TEXT = /(\[[A-ZÄÖÜ][^\]\n]*\])/;
/** Text mit **fett** und [Lücke] → Runs; eine Lücke im Fetten wird eine fette Lücke ({ gap, b: true }) – sonst stünde sie
    in Word ohne Gelb und Kommentar, die Projektzentrale fände sie trotzdem */
function textRuns(t) {
  const out = [];
  String(t).split(/\*\*(.+?)\*\*/).forEach((teil, i) => {
    if (!teil) return;
    teil.split(LUECKE_IM_TEXT).forEach((x, j) => { if (x) out.push(j % 2 ? (i % 2 ? { gap: x, b: true } : { gap: x }) : (i % 2 ? { b: x } : x)); });
  });
  return out;
}
/** „Bereich: Maßnahme“ → [{ b: 'Bereich:' }, ' Maßnahme'] – nur bei kurzem Bereich vor dem ersten Doppelpunkt, ohne Satzende darin */
function labelRuns(t) {
  if (/^\*\*/.test(t)) return textRuns(t);
  const m = /^([^:]{1,60}?):\s+(\S.*)$/.exec(t);
  // kein Bereich, wenn vor dem Doppelpunkt ein ganzer Satz steht (Satzende + Großbuchstabe, mehr als vier Wörter) –
  // Abkürzungen wie „Whg. 2:“, „Küche (ca. 12 m²):“ oder „z. B. Flur:“ bleiben ein Bereich
  if (!m || (/[.!?]\s+[A-ZÄÖÜ]/.test(m[1]) && m[1].trim().split(/\s+/).length > 4) || LUECKE_IM_TEXT.test(m[1])) return textRuns(t);
  return [{ b: m[1].trim() + ':' }, ' ', ...textRuns(m[2])];
}
function freitext(roh, o = {}) {
  const abb = o.abb || { n: 0 }, hinweise = o.hinweise || [], fk = o.fotoKit && typeof o.fotoKit === 'object' ? o.fotoKit : null;
  const wo = o.feld ? ` (${o.feld})` : '', out = [];
  for (const zeile of String(roh == null ? '' : roh).split(/\r?\n/)) {
    const z = zeile.trim(); if (!z) continue;
    let m = /^#{2,}\s*(.*)$/.exec(z);
    if (m) { if (s(m[1])) out.push({ t: 'h2', stufe: 2, runs: textRuns(s(m[1])) }); continue; }
    if ((m = ABB_ZEILE.exec(z))) {
      const datei = m[1], eigen = s(m[2]), info = fk ? fk[datei] : null, beschr = eigen || s(info && info.beschreibung), n = ++abb.n;
      if (fk && !info) hinweise.push(`Foto „${datei}“${wo} ist in FotoKit nicht bekannt – Dateinamen prüfen.`);
      else if (info && info.aussortiert) hinweise.push(`Foto „${datei}“${wo} ist in FotoKit aussortiert – trotzdem im Bericht.`);
      if (!beschr) hinweise.push(`Foto „${datei}“${wo}: keine Beschreibung in FotoKit – dort ergänzen oder im Feld „[Abb: ${datei} | Bildunterschrift]“ schreiben.`);
      // Bildunterschrift wie Text gelesen: „[Brandraum]“ in einer FotoKit-Beschreibung ist sonst eine Lücke ohne Gelb und Kommentar
      const cr = beschr ? textRuns(beschr) : [];
      out.push({ t: 'fig', label: 'foto:' + datei, datei,
        caption: !beschr ? [`Abb. ${n}: `, { gap: '[Bildunterschrift ergänzen]' }] : cr.every(r => typeof r === 'string') ? `Abb. ${n}: ${beschr}` : [`Abb. ${n}: `, ...cr] });
      continue;
    }
    if (/^[-–•*]$/.test(z)) continue;   // leerer Aufzählungspunkt
    const li = /^[-–•*]\s+(.*)$/.exec(z);
    if (li || o.label) { const t = li ? s(li[1]) : z; if (t) out.push({ t: 'li', runs: o.label ? labelRuns(t) : textRuns(t) }); continue; }
    out.push({ t: 'p', runs: textRuns(z) });
  }
  // Lücken, die jemand selbst ins Feld geschrieben hat: o.lueckenFelder[Lücke] = Formularfeld (Zähler springt dorthin, nicht „in Word“)
  if (o.lueckenFelder && o.feldId) {
    const lauf = x => { if (Array.isArray(x)) x.forEach(lauf); else if (x && typeof x === 'object') { if (x.gap != null) { if (x.gap !== '[Bildunterschrift ergänzen]' && !(x.gap in o.lueckenFelder)) o.lueckenFelder[x.gap] = { feld: o.feldId, wo: o.feld }; } else Object.values(x).forEach(lauf); } };
    out.forEach(b => lauf(b.runs || b.caption));
  }
  return out;
}

/** Ab 1.36.0 (Entscheidung Dr. S 22.12.2026): Zweck des Probenplans im Bericht – direkt hinter dem Verweis auf den Probenplan, nur wenn
    er als Anlage dabei ist; in beiden Berichtsarten gleich. Auf dem Plan selbst steht der Hinweis ab PlanKit 2.14.0 (PLAN_HINWEIS).
    Steht hier und nicht in anlagen.js: die muss byte-gleich in der Projektzentrale liegen. */
const planZweck = eine => `Der Probenplan dient ausschließlich der Dokumentation der ${eine ? 'Entnahmestelle und -fläche' : 'Entnahmestellen und -flächen'}. Flächen und Mengen sind vom ausführenden Unternehmen vor Ort zu ermitteln.`;
const mitPlanZweck = (verweis, nr, eine) => (verweis && nr && nr.probenplan ? `${verweis} ${planZweck(eine)}` : verweis);

const API = { VERSION: 1, ABGLEICH_SPERRT, mitPlanZweck, mitteilungUebernehmen,
  // Helfer
  s, L, datumDE, liste, zahlwort, zeilen, nameVon, PNR, gleicherName, text, luecken, alsEntwurf, entwurfName, freitext, textRuns,
  // Proben und Befund
  tidy, beschreibungKey, beschreibungWeichtAb, asbestBefund, kmfWerte, IST_KMF, matrixMaterial, RAUM_KUERZEL, KERN_ID_RE, raumAusschreiben,
  istStorniert, labelkitAsbest, probenSammeln, lkVorsilbe, refLabel,
  // Proben aus dem Lager (ab 1.29.0)
  ausLager, lagerProben, lagerSaetze, lagerLabordatum, uebergabeTage, nummernText, LAGER_SATZ,
  // Personen
  namensteile, anredeStandard, person, nominativ, rolleFestgelegt, svVorschlag, rollentext, pnQuelle,
  // Projekt, Deckblatt, Kopf, Auftraggeber
  istVersicherer, versicherungsfallAuto, projektNummer, gleichesProjekt, projektSicht, mehrereOrtstermine, probenahmeTerminHinweis, mitArtikel, objektImSatz,
  labelkitProjektPruefen, ergebnisStand, ergebnisStandText, ergebnisStandPruefen, deckblattFelder, kopfZeilen, auftraggeberImSatz,
  // Unterschriften, Anlagen, Kennzeilen, Annahmen
  auftragKarte, abgleichVon, unterschriftenBlock, pruefberichtPdf, anlagenUebernehmen, anlagenAusgabe, kennzeilenVorlaeufig, kennzeilenUebung, annahmenAus };
if (typeof module === 'object' && module.exports) module.exports = API;
root.BerichtGemeinsam = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
