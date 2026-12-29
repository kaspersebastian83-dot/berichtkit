/* BerichtKit – Bericht je Mitteilung (ab 1.28.0, Stufe 4: claude/berichtkit-ortstermine-plan.md 4.2–4.5, B1–B6, B8–B13), ohne
   Browserteile (in Node testbar). Rechnet nur – liest und schreibt nichts, vergibt keine Kennung, schreibt _Projekt.json nie.
   Eine Mitteilungs-Ebene gibt es nur, wenn _Projekt.json gültige Einträge in „weitereMitteilungen“ hat (Projektzentrale ab 1.54.0);
   sonst liefert jede Funktion hier null bzw. nichts – das Projekt sieht genau aus wie bis 1.27.0.
   Die Wahl je Mitteilung rechnen die Bausteine der Projektzentrale (mitteilungen.js, laborauftraege.js – byte-gleich übernommen), damit beide
   Apps dieselbe Liste zeigen (B9). Schlüssel (Plan 4.3): Proben, Werte, Prüfberichte über den LABORAUFTRAG, Abschnitt 3 und Bilddoku/Plan/
   Anlage Probenahme über den ORTSTERMIN, die Berichtsart je PROJEKT (immer aus der ungefilterten LabelKit-Datei) – nie umgekehrt. */
(function (root) {
'use strict';
const lade = (name, datei) => root[name] || (typeof require === 'function' ? require(datei) : null);
const M = lade('Mitteilungen', './mitteilungen.js'), LA = lade('Laborauftraege', './laborauftraege.js');
const s = v => (v == null ? '' : String(v)).trim();
const gross = v => s(v).toUpperCase();
const de = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '';
const listeText = xs => xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' und ' + xs[xs.length - 1];

/* ---------- Eingaben je Mitteilung (B5) ----------
   In _BerichtKit.json stehen die eigenen Angaben der 1. Mitteilung (und jedes Projekts ohne Mitteilungs-Ebene) wie bisher direkt in „form“.
   Die jeder weiteren Mitteilung stehen unter form.jeMitteilung.<Kennung> – nur diese Felder; alles andere gilt fürs ganze Projekt
   (Labor, Versicherer und Bestätigung, Deckblatt, Auftraggeber im Satz, Unterschriften und Rollen, Umfang, Brandort, Hintergrundreferenz,
   Angaben je Probe wie KMF/KI/Foto). Die Nummer einer Mitteilung kommt aus ihrem Eintrag (M13), nie aus dem Formular. */
const JE = ['datum', 'probenahmedatum', 'aus', 'anlagen', 'anlagenExtra', 'probenehmer', 'pnQuelle'];
const JE_BRAND = ['titel', 'schadenbild', 'chloridBohrmehl', 'pakMaterial', 'sanGebaeude', 'sanTechnik', 'sanWaren', 'schlussfolgerungen', 'zusammenfassung', 'zusatz',
  'anwesende', 'nurBuero', 'teilnehmerliste', 'person2', 'gb', 'gb2', 'bereich', 'bereich2', 'uebrige'];
const NUMMER = ['mitteilung', 'mitteilungAm'];
const JE_KEY = 'jeMitteilung';
/** Ort einer Formular-Angabe in _BerichtKit.json „form“. pfad: ['brand', 'schadenbild'] o. ä.; mt: Mitteilung (bestimmen) oder null. */
function dateiPfad(pfad, mt) {
  if (!mt || mt.erste) return pfad;
  const [k, sub] = pfad;
  const je = JE.includes(k) || NUMMER.includes(k) || (k === 'brand' && sub !== undefined && JE_BRAND.includes(sub));
  return je ? [JE_KEY, mt.id, ...pfad] : pfad;
}
/** Sicht des Formulars auf die eigenen Angaben (ohne Vorgaben): ohne Ebene genau die Datei (ohne jeMitteilung); 1. Mitteilung: die Datei
    ohne Nummer; weitere Mitteilung: projektweite Angaben + ihre eigenen (erbt nichts von der 1.). */
function sicht(eigen, mt) {
  const e = eigen && typeof eigen === 'object' ? eigen : {};
  const ohne = (o, keys) => { const r = { ...o }; for (const k of keys) delete r[k]; return r; };
  if (!mt) return ohne(e, [JE_KEY]);
  if (mt.erste) return ohne(e, [JE_KEY, ...NUMMER]);
  const je = e[JE_KEY] && typeof e[JE_KEY] === 'object' && e[JE_KEY][mt.id] && typeof e[JE_KEY][mt.id] === 'object' ? e[JE_KEY][mt.id] : {};
  const r = ohne(e, [JE_KEY, ...NUMMER, ...JE]);
  for (const k of JE) if (k in je) r[k] = je[k];
  const brand = e.brand && typeof e.brand === 'object' ? ohne(e.brand, JE_BRAND) : null, jb = je.brand && typeof je.brand === 'object' ? je.brand : {};
  const b = { ...(brand || {}) }; for (const k of JE_BRAND) if (k in jb) b[k] = jb[k];
  if (brand || Object.keys(b).length) r.brand = b;
  return r;
}

/* ---------- Mitteilung bestimmen (4.2; B1, B11) ---------- */
const ebene = pj => !!(M && M.eintraege(pj).length);
/** Büroaufgaben (BUEROKIT-AUFGABEN v1, wie BerichtKit sie für beimBuero liest) → Aufgaben, wie mitteilungen.js liste() sie braucht.
    Kleiner Adapter, keine Kopie von buero-aufgaben.js: „zurückgezogen“ = neuester Vermerk „geloescht“ (wie bericht-vorgaben.js beimBuero);
    „versandt“ braucht BerichtKit nicht (beim Büro oder versandt – beides heißt: nur Entwurf). */
function aufgabenFuerListe(aufgaben, vermerke) {
  const zurueck = id => { const v = (vermerke || []).filter(x => x && x.aufgabe === id && x.schritt === 'geloescht')
    .sort((a, b) => String(a.zeit).localeCompare(String(b.zeit)) || String(a.id).localeCompare(String(b.id))).pop(); return !!(v && v.wert !== false); };
  return (aufgaben || []).filter(a => a && a.art === 'gutachten').map(a => ({ id: a.id, art: 'gutachten', word: s(a.word), erstellt: s(a.erstellt),
    anlagen: Array.isArray(a.anlagen) ? a.anlagen.map(String) : [], geloescht: zurueck(a.id), erledigt: false, erledigtAm: '' }));
}
/** Frühere Versandangabe aus _Projekt.json (wie Projektzentrale pjFakten) */
const versandt = pj => Object.values(pj && pj.verteiler && typeof pj.verteiler === 'object' ? pj.verteiler : {})
  .map(v => v && v.an && /^\d{4}-\d{2}-\d{2}$/.test(v.versandt || '') ? v.versandt : '').filter(Boolean).sort().pop() || '';
/** Welche Mitteilung? o: { pj, link (Kennung aus #…&mitteilung= – nur für das Projekt aus dem Link), gemerkt (im Browser je Projekt),
    word: [{ name, t }] in „Mitteilungen“, aufgaben (aufgabenFuerListe), berichte (_BerichtKit.json) }
    → null ohne Ebene; sonst { l, m, id, nr, eintrag, erste, quelle: 'link'|'gemerkt'|'vorwahl', fest, hinweise, kacheln } */
function bestimmen(o) {
  o = o || {};
  if (!ebene(o.pj)) return null;
  const word = (o.word || []).map(w => ({ name: w.name, rel: 'Mitteilungen/' + w.name, t: w.t }));
  let l = M.liste(o.pj, word, o.aufgaben || [], { versandt: versandt(o.pj) });
  const hinweise = [], nrVon = new Map(), konflikt = new Map();
  // Nummer aus dem Eintrag (M13). Hat BerichtKit eine Mitteilung unter einer anderen Nummer gespeichert und liegt die Datei noch da, gilt der
  // Dateiname – für jede Mitteilung vorab, damit Vorwahl, Kacheln, Büro-Stand, Filter und Anlagen dieselbe Zeile sehen: die Zeile der Datei
  // geht in der Mitteilung auf (Datei, Zustand, Büro-Stand; Codex #41, Runden 3 und 6–9)
  // nur Einträge, deren Datei noch in „Mitteilungen“ liegt – davon der neueste (Codex #41, Runde 10)
  const da = d => word.some(w => w.name.normalize('NFC').toLowerCase() === s(d).normalize('NFC').toLowerCase());
  const anspruch = l.mitteilungen.filter(y => y.eintrag).map(x => {
    const b = (o.berichte || []).filter(y => y && y.mitteilungId === x.id && y.datei && da(y.datei)).sort((a, c) => s(a.am).localeCompare(s(c.am))).pop();
    return { x, b, nrB: b ? M.nrAusName(b.datei) : 0 };
  }).filter(a => a.nrB && a.nrB !== a.x.eintrag.nr);
  // Widersprüche zuerst, über alle Mitteilungen: eine Datei-Nummer, die mehrere beanspruchen oder die laut Projektzentrale schon eine andere
  // Mitteilung trägt, gehört keiner – alle Beteiligten nur Entwurf, ihre Datei, Büro-Stand und feste Liste neutral, bis es in der
  // Projektzentrale geklärt ist (Codex #41, Runden 11, 12, 17–19; nie still zuordnen)
  const strittig = new Set(anspruch.filter(a => anspruch.some(c => c !== a && c.nrB === a.nrB) || l.mitteilungen.some(y => y.eintrag && y !== a.x && y.nr === a.nrB)).map(a => a.nrB));
  const beteiligt = new Map();
  for (const a of anspruch) if (strittig.has(a.nrB)) beteiligt.set(a.x.id, `Die Nummer ${a.nrB} ist doppelt belegt: „${s(a.b.datei)}“ wurde für die ${a.x.eintrag.nr}. Mitteilung gespeichert, die Nummer gehört aber auch einer anderen Mitteilung – bitte in der Projektzentrale klären; bis dahin nur Entwurf.`);
  for (const y of l.mitteilungen) if (y.eintrag && strittig.has(y.nr) && !beteiligt.has(y.id)) beteiligt.set(y.id, `Die Nummer ${y.nr} ist doppelt belegt: eine gespeicherte Datei dieser Nummer gehört laut den gespeicherten Angaben zu einer anderen Mitteilung – bitte in der Projektzentrale klären; bis dahin nur Entwurf.`);
  for (const [id, t] of beteiligt) konflikt.set(id, t);
  // auch die Zeile, die die Liste nur nach der Nummer der Datei führt (ohne Eintrag) – sonst zählte ihre feste Liste als „andere Mitteilung“ (Runde 20)
  const neutral = y => ({ ...y, datei: '', fest: false, aufgabe: null, jeUebergeben: false, zustand: 'arbeit' });
  // … auch die Ziel-Nummer jedes Beteiligten, dessen Umzug unterbleibt (Codex #41, Runde 26)
  const ohneZeile = new Set([...strittig, ...anspruch.filter(a => beteiligt.has(a.x.id)).map(a => a.nrB)]);
  if (beteiligt.size) l = { ...l, mitteilungen: l.mitteilungen.filter(y => y.eintrag || !ohneZeile.has(y.nr)).map(y => y.eintrag && beteiligt.has(y.id) ? neutral(y) : y) };
  for (const { x: x0, b, nrB } of anspruch) {
    if (beteiligt.has(x0.id) || strittig.has(nrB)) continue;
    const x = l.mitteilungen.find(y => y.eintrag && y.id === x0.id);
    const r = l.mitteilungen.find(y => y !== x && !y.eintrag && y.nr === nrB);
    const neu = { ...x, datei: r ? r.datei : x.datei, zustand: r ? r.zustand : x.zustand, versandtAm: r ? r.versandtAm : x.versandtAm,
      jeUebergeben: !!(r && r.jeUebergeben), fest: !!(r && r.fest), aufgabe: r && r.fest ? r.aufgabe : null };
    l = { ...l, mitteilungen: l.mitteilungen.filter(y => y !== r).map(y => y === x ? neu : y) };
    nrVon.set(x.id, { nrB, alt: x.eintrag.nr, datei: s(b.datei) });
  }
  const mit = l.mitteilungen.filter(x => x.eintrag), per = id => mit.find(x => x.id === id);
  let m = null, quelle = 'vorwahl';
  if (s(o.link)) { m = per(s(o.link)) || null; if (m) quelle = 'link'; else hinweise.push(`Die Mitteilung „${s(o.link)}“ aus dem Link gibt es in der Projektzentrale nicht (mehr) – BerichtKit hat eine andere gewählt, bitte oben prüfen.`); }
  if (!m && s(o.gemerkt) && per(s(o.gemerkt))) { m = per(s(o.gemerkt)); quelle = 'gemerkt'; }
  if (!m) m = mit.filter(x => !x.datei && !x.jeUebergeben).sort((a, b) => a.nr - b.nr)[0] || mit.filter(x => !x.fest).sort((a, b) => a.nr - b.nr).pop() || mit[mit.length - 1] || null;
  if (!m) return null;
  let nr = m.eintrag.nr;
  const v = nrVon.get(m.id);
  if (v) {
    hinweise.push(`Die ${v.alt}. Mitteilung (laut Projektzentrale) ist als „${v.datei}“ gespeichert – BerichtKit nimmt die Nummer aus dem Dateinamen (${v.nrB}). Bitte in der Projektzentrale prüfen.`);
    nr = v.nrB;
  }
  const fest = !!m.fest, aufgabe = m.aufgabe;
  const erste = Math.min(...mit.map(x => x.eintrag.nr)) === m.eintrag.nr;
  const kacheln = mit.map(x => ({ id: x.id, nr: nrVon.has(x.id) ? nrVon.get(x.id).nrB : x.nr, zustand: M.zustandText(x), fest: x.fest, gewaehlt: x === m,
    bezug: (Array.isArray(x.eintrag.termine) ? x.eintrag.termine : []).map(id => M.terminText(M.termine(o.pj).find(t => t.id === id) || { id, entfernt: true }, true)).join(' · ') }));
  return { l, m, id: m.id, nr, eintrag: m.eintrag, erste, quelle, fest, aufgabe, hinweise, kacheln, sperren: konflikt.has(m.id) ? [konflikt.get(m.id)] : [] };
}
/** Projekt ohne Ebene, aber mehrere Mitteilungs-Dateien („Bestand“) → gelbe Zeile; sonst '' */
function bestandHinweis(pj, word) {
  if (ebene(pj)) return '';
  const nrn = new Set((word || []).map(w => M.nrAusName(w.name)).filter(Boolean));
  return nrn.size > 1 ? `Im Ordner „Mitteilungen“ liegen ${nrn.size} Mitteilungen, aber in der Projektzentrale ist keiner ihr Bezug (Ortstermine, Laboraufträge) zugeordnet – BerichtKit nimmt wie bisher alle Proben. Bitte in der Projektzentrale zuordnen.` : '';
}

/* ---------- Termine der Mitteilung ---------- */
/** Gültige Daten (JJJJ-MM-TT) der Ortstermine einer Mitteilung, sortiert, ohne doppelte */
function termineDaten(mt, pj) {
  if (!mt) return [];
  const t = M.termine(pj), ids = Array.isArray(mt.eintrag.termine) ? mt.eintrag.termine.map(String) : [];
  return [...new Set(ids.map(id => (t.find(x => x.id === id) || {}).datum).filter(Boolean))].sort();
}
/** Zeile oben: „2. Mitteilung · Bezug: Termin 20.08. (Nachbeprobung) · Auftrag 2 (P14–P21)“ */
function bezugText(mt, pj, lkL) {
  if (!mt) return '';
  const t = M.termine(pj), ids = Array.isArray(mt.eintrag.termine) ? mt.eintrag.termine.map(String) : [];
  const termine = ids.map(id => { const x = t.find(y => y.id === id); return x ? `Termin ${M.terminText(x, true)}` : `Termin ${id} (entfernt)`; });
  const auf = lkL && lkL.mehrere ? (Array.isArray(mt.eintrag.auftraege) ? mt.eintrag.auftraege.map(String) : []).map(id => {
    const a = lkL.auftraege.find(x => x.id === id); return a ? `Auftrag ${a.nr}${a.proben.length ? ` (${LA.nrListeText(a.proben)})` : ''}` : `Auftrag „${id}“ (gibt es in LabelKit nicht)`;
  }) : [];
  return [`${mt.nr}. Mitteilung`, termine.length ? 'Bezug: ' + termine.join(' · ') : 'Bezug: kein Ortstermin zugeordnet', ...auf].join(' · ');
}

/* ---------- Proben und Prüfberichte der Mitteilung (4.3; B2–B4, B8, B13) ---------- */
const NUMMERIERT = ['proben', 'chloridProben', 'asbestProben', 'sonstigeProben'];
/** Label „P5“ – ab LabelKit 5.12.0 mit eigenen Asbest-Nummern „A5“ (k = Liste, lk = LabelKit-Datei) */
const labelVon = (p, k, lk) => { for (const v of [p && p._nr, p && p.chloridNr, p && p.id]) { const n = Number(v); if (Number.isSafeInteger(n) && n > 0) return (k === 'asbestProben' && lk && lk.asbestNummern === 'A' ? 'A' : 'P') + n; } return ''; };
/** Lage der Laboraufträge wie in der Projektzentrale (lageVon): lkL = Laborauftraege.lesen(LabelKit), erg = _Ergebnisse.json, ergStand
    (bericht-gemeinsam.js ergebnisStand: geänderte Prüfberichte oder LabelKit-Datei seit der Übernahme = veraltet). */
function lageVon(lkL, erg, ergStand) {
  if (!lkL || !lkL.mehrere) return null;
  if (!erg) return M.auftragsLage(lkL, null);
  const veraltet = !ergStand || !!(ergStand.unbekannt || ergStand.laborAnders || ergStand.labelkitAnders || ergStand.fremd);
  return M.auftragsLage(lkL, { ...M.ergebnisAuszug(erg), veraltet });
}
/** Filter für die gewählte Mitteilung. o: { pj, lk, erg, ergStand, mt (bestimmen) } → null (kein Filter: keine Ebene oder ein Auftrag –
    dieselben Objekte wie bis 1.27.0) oder { lk, erg (gefilterte Kopien), lkL, lage, ids, sperren, hinweise, brandgeruch }. */
function filter(o) {
  o = o || {};
  const mt = o.mt; if (!mt) return null;
  const sperren = [], hinweise = [];
  const lkL = o.lk ? LA.lesen(o.lk) : null;
  // LabelKit nicht lesbar: weiß BerichtKit trotzdem, dass es mehrere Aufträge gibt (Kennung im Eintrag oder in der Übernahme), wird gesperrt (B4)
  if (!lkL) {
    const kennungen = [...(Array.isArray(mt.eintrag.auftraege) ? mt.eintrag.auftraege : []),   // nur eine Liste zählt (Codex #41, Runde 21)
      ...((o.erg && o.erg.auftrag && Array.isArray(o.erg.auftrag.proben) ? o.erg.auftrag.proben : []).map(p => p && p.auftrag))].filter(Boolean);
    // ebenso eine weitere Mitteilung, sobald es Laborergebnisse gibt: ohne LabelKit lässt sich nicht prüfen, ob sie zu ihr gehören (Codex #41, Runde 5)
    // … und jede Mitteilung, der ausdrücklich kein Laborauftrag zugeordnet ist (auch die erste; Codex #41, Runde 7)
    const weitereMt = !mt.erste && mt.l.mitteilungen.filter(x => x.eintrag).length > 1;
    // fehlt, keine Liste oder keine gültige Kennung („a1“, „a2“ …) = keiner (Codex #41, Runden 22 und 23)
    const ohneAuftrag = !(Array.isArray(mt.eintrag.auftraege) && mt.eintrag.auftraege.some(x => LA.auftragNr(s(x)) >= 1));
    const werte = !!(o.erg && Array.isArray(o.erg.berichte) && o.erg.berichte.some(b => b && Array.isArray(b.proben) && b.proben.length));
    if (kennungen.some(k => LA.auftragNr(k) >= 2) || ((weitereMt || ohneAuftrag) && werte)) return { lk: o.lk, erg: o.erg, lkL: null, lage: null, ids: null, sperren: [`Laboraufträge gerade nicht zuzuordnen: ${M.GRUND.labelkit} – nur Entwurf.`], hinweise, brandgeruch: true };
    return null;
  }
  // B8 auch ohne Filter über den Auftrag: Brandgeruch nur in der Mitteilung mit Termin 1
  // Gehört Termin 1 zu mehreren Mitteilungen, nur zur ersten davon (Codex #41) – sonst stünde dieselbe Prüfung in mehreren Berichten
  const mitT1 = mt.l.mitteilungen.filter(x => x.eintrag && Array.isArray(x.eintrag.termine) && x.eintrag.termine.includes('t1')).sort((a, b) => a.eintrag.nr - b.eintrag.nr)[0];
  const brandgeruch = !!mitT1 && mitT1.eintrag.id === mt.id;
  const ohneBrandgeruch = lk => {
    if (brandgeruch || !Array.isArray(lk.brandgeruchProben) || !lk.brandgeruchProben.some(p => p && !p.storniert)) return lk;
    // Keiner Mitteilung ist Termin 1 zugeordnet: die Prüfung stünde in keinem Bericht – nur Entwurf, bis eine ihn hat (Codex #41)
    if (!mitT1) { sperren.push('Die Brandgeruch-Prüfung gehört zur Mitteilung mit dem ersten Ortstermin, aber keiner Mitteilung ist Termin 1 zugeordnet – in der Projektzentrale zuordnen; bis dahin nur Entwurf.'); return { ...lk, brandgeruchProben: [] }; }
    hinweise.push(`Brandgeruch-Prüfung gehört zur ${mitT1.nr}. Mitteilung – hier nicht im Bericht.`);
    return { ...lk, brandgeruchProben: [] };
  };
  const proben = NUMMERIERT.some(k => Array.isArray(o.lk[k]) && o.lk[k].some(p => p && typeof p === 'object' && !p.storniert));
  const weitere = mt.l.mitteilungen.filter(x => x.eintrag).length > 1;
  // ab 1.33.0: Prüfbericht in ResultKit von Hand einer Mitteilung zugeordnet (berichte[].mitteilung) – eigener Weg; ohne jede Wahl alles wie bis 1.32
  const hand = handLage(o.erg, mt);
  if (hand.aktiv) return mitHand({ o, mt, lkL, hand, sperren, hinweise, brandgeruch, ohneBrandgeruch });
  for (const [b, w] of hand.ungueltig) hinweise.push(handUngueltigText(b, w));
  if (!lkL.mehrere) {
    // ein Auftrag (keine Kennung in LabelKit): Proben lassen sich nicht nach Mitteilungen trennen – nie still alle in eine weitere Mitteilung
    // (unabhängiges Review, Befund 1). Die erste Mitteilung bekommt wie bisher alle, mit Zeile; jede weitere nur Entwurf.
    if (!weitere || !proben) return brandgeruch ? null : { lk: ohneBrandgeruch(o.lk), erg: o.erg, lkL, lage: null, ids: null, sperren, hinweise, brandgeruch };
    if (mt.erste) hinweise.push(`In LabelKit gibt es nur einen Laborauftrag – alle Proben stehen in dieser ${mt.nr}. Mitteilung. Gehören Proben zu einer anderen Mitteilung, in LabelKit einen Nachauftrag anlegen.`);
    else sperren.push(`In LabelKit gibt es nur einen Laborauftrag – BerichtKit weiß nicht, welche Proben zur ${mt.nr}. Mitteilung gehören; nur Entwurf. In LabelKit einen Nachauftrag anlegen und in der Projektzentrale zuordnen.`);
    return { lk: ohneBrandgeruch(o.lk), erg: o.erg, lkL, lage: null, ids: null, sperren, hinweise, brandgeruch };
  }
  const lage = lageVon(lkL, o.erg, o.ergStand);
  const v = M.auftraegeVon(mt.m, lage), ids = v ? v.ids : new Set();
  // Mitteilung ohne (bekannten) Laborauftrag bei mehreren Aufträgen: nur Entwurf – sonst kämen still alle Proben oder gar keine Werte hinein
  // (Review Befund 3, Codex #41)
  for (const id of (v ? v.unbekannt : [])) sperren.push(`${lage.name(id)} ist der ${mt.nr}. Mitteilung zugeordnet, gibt es in LabelKit aber nicht (mehr) – in der Projektzentrale prüfen; bis dahin nur Entwurf.`);
  if (!ids.size) {
    sperren.push(`Die ${mt.nr}. Mitteilung ist keinem Laborauftrag zugeordnet – in der Projektzentrale zuordnen; bis dahin nur Entwurf.`);
    return { lk: ohneBrandgeruch(o.lk), erg: o.erg, lkL, lage, ids: null, sperren, hinweise, brandgeruch };
  }
  // B4: Zuordnung nicht sicher (Übernahme veraltet, Kennungen ≠, Ergebnisdatei nicht lesbar) → nur Entwurf. Ohne Übernahme gibt es keine
  // Werte, die falsch zugeordnet werden könnten – dann nur LabelKit (Entscheidung im Bau).
  if (!lage.ok && lage.grundArt !== 'keine') sperren.push(`Laboraufträge gerade nicht sicher zuzuordnen: ${lage.grund} – nur Entwurf.`);
  const eigen = (p, k) => ids.has(lkL.von(p, k));   // k: Liste (Kopie der Datei, eigene Asbest-Nummern)
  const lk = ohneBrandgeruch(JSON.parse(JSON.stringify(o.lk)));
  const weg = [];
  for (const k of NUMMERIERT) if (Array.isArray(lk[k])) lk[k] = lk[k].filter(p => { const ja = !!p && typeof p === 'object' && eigen(p, k); if (!ja && p && !p.storniert) weg.push(p); return ja; });
  // B3: neue Proben (noch in keinem Laborauftrag) stehen in keiner Mitteilung – sagen, nie still weglassen
  if (lkL.neu.length) hinweise.push(`Noch keinem Laborauftrag zugeordnet, darum in keiner Mitteilung: ${LA.nrListeText(lkL.neu)} – erst mit dem nächsten Laborauftrag in LabelKit.`);
  // Aufträge, die zu keiner Mitteilung gehören, nennen (in der Projektzentrale „zuordnen …“)
  const frei = M.frei(mt.l, lage, o.pj);
  for (const a of (frei && frei.auftraege) || []) hinweise.push(`Laborauftrag ${a.nr}${a.proben.length ? ` (${LA.nrListeText(a.proben)})` : ''} gehört zu keiner Mitteilung – nicht in diesem Bericht; in der Projektzentrale zuordnen.`);
  // B8 (Brandgeruch nur in der Mitteilung mit Termin 1) steht oben in ohneBrandgeruch – LabelKit kennt eine Runde je Projekt, ohne Auftrag
  // Prüfberichte: nur die eigenen Proben; ein Bericht ohne eigene Probe fällt weg, einer mit gemischten Proben bleibt mit den eigenen Werten
  let erg = o.erg;
  if (erg) {
    erg = JSON.parse(JSON.stringify(o.erg));
    // Kennung je Probe nach LabelKits Regel für alle Proben der Datei – auch stornierte und Rückstellproben (die zählt kennungJe nicht;
    // sonst stünden sie in der Zeile als „ohne Laborauftrag“, Review Befund 6)
    const vonJe = new Map();
    for (const k of NUMMERIERT) for (const p of (Array.isArray(o.lk[k]) ? o.lk[k] : [])) { const l = labelVon(p, k, o.lk); if (l && !vonJe.has(l)) vonJe.set(l, lkL.von(p, k) || ''); }
    const kenn = l => lkL.kennungJe[gross(l)] || vonJe.get(gross(l)) || '';
    erg.berichte = (erg.berichte || []).filter(b => b && typeof b === 'object').map(b => {
      const alle = Array.isArray(b.proben) ? b.proben : [], mein = alle.filter(p => p && ids.has(kenn(p.label)));
      const andere = alle.filter(p => p && !ids.has(kenn(p.label)));
      if (mein.length && andere.length) {
        const je = new Map(); for (const p of andere) { const id = kenn(p.label); if (!je.has(id)) je.set(id, []); je.get(id).push(+(gross(p.label).slice(1)) || 0); }
        const teile = [...je].map(([id, nrs]) => id ? `${lage.name(id)} (${LA.nrListeText(nrs.filter(Boolean))})` : `Proben ohne Laborauftrag (${andere.filter(p => !kenn(p.label)).map(p => s(p.label) || s(p.ref) || '?').join(', ')})`);
        // K13: liegt derselbe Prüfbericht auch einer anderen Mitteilung bei (deren Auftrag), sagen – wie „auch in der 1. Mitteilung“ in der Projektzentrale
        const auch = mt.l.mitteilungen.filter(x => x.eintrag && x.eintrag.id !== mt.id && Array.isArray(x.eintrag.auftraege) && x.eintrag.auftraege.some(id => je.has(String(id)))).map(x => `${x.nr}. Mitteilung`);
        hinweise.push(`Prüfbericht ${s(b.bericht) || s(b.sources && b.sources.pdf)} enthält auch Proben aus ${listeText(teile)} – nicht in diesem Bericht${auch.length ? `; der Prüfbericht liegt auch der ${listeText(auch)} bei` : ''}.`);
      }
      return { ...b, proben: mein };
    }).filter(b => b.proben.length);
    if (Array.isArray(erg.offen)) erg.offen = erg.offen.filter(l => ids.has(kenn(l)));
    if (erg.auftrag && Array.isArray(erg.auftrag.proben)) erg.auftrag = { ...erg.auftrag, proben: erg.auftrag.proben.filter(p => p && ids.has(kenn(p.label))) };
    if (erg.vollstaendig === false) erg.vollstaendig = !(erg.offen || []).length;
    // „noch nicht alle Ergebnisse da“ je Mitteilung nur für ihre Aufträge
    const offen = lage.ok ? [...ids].map(id => ({ a: lkL.auftraege.find(x => x.id === id), n: lage.offen(id) })).filter(x => x.a && x.n) : [];
    if (offen.length) hinweise.push(`Noch nicht alle Ergebnisse da: ${offen.map(x => `Auftrag ${x.a.nr}: ${x.n} von ${x.a.proben.length} offen`).join(' · ')}.`);
  }
  void weg;
  return { lk, erg, lkL, lage, ids, sperren, hinweise, brandgeruch };
}
/* ---------- Prüfbericht von Hand einer Mitteilung zugeordnet (ab 1.33.0, ResultKit 2.8.0) ----------
   ===== MITTEILUNG-JE-BERICHT v1 – gleiche Regel in ResultKit (src/mitteilung.ts, zuordnen) und Projektzentrale (mitteilungen.js,
   pruefberichteFuer); ResultKit tests/mitteilung-berichtkit.mjs vergleicht ResultKit mit diesem Code =====
   Bericht mit Wahl (berichte[].mitteilung = Kennung einer Mitteilung, die es gibt) → ganz in diese Mitteilung, mit allen seinen Proben, in
   keine andere. Bericht ohne Wahl → wie bis 1.32 (nach dem Laborauftrag; ohne Aufträge alles in die 1. Mitteilung). Probe aus LabelKit →
   in die Mitteilungen ihres Auftrags (ohne Aufträge: die 1.), außer jeder Prüfbericht, der sie nennt, ist von Hand einer anderen Mitteilung
   zugeordnet; dazu in jede Mitteilung, der ein Prüfbericht mit ihr von Hand zugeordnet ist. Eine Wahl, deren Mitteilung es nicht gibt, zählt nicht. */
/** → { aktiv (mindestens eine gültige Wahl), von(b) → Kennung | '', ungueltig: [[Bericht, Kennung]], jeLabel: Map LABEL → [Kennung | ''] } */
function handLage(erg, mt) {
  const ids = new Set(mt.l.mitteilungen.filter(x => x.eintrag).map(x => x.id));
  const berichte = erg && Array.isArray(erg.berichte) ? erg.berichte.filter(b => b && typeof b === 'object') : [];
  const von = b => { const w = s(b && b.mitteilung); return w && ids.has(w) ? w : ''; };
  const jeLabel = new Map(), ungueltig = [];
  for (const b of berichte) {
    if (s(b.mitteilung) && !von(b)) ungueltig.push([b, s(b.mitteilung)]);
    for (const p of Array.isArray(b.proben) ? b.proben : []) { const l = gross(p && p.label); if (!l) continue; if (!jeLabel.has(l)) jeLabel.set(l, []); jeLabel.get(l).push(von(b)); }
  }
  return { aktiv: berichte.some(b => von(b)), von, ungueltig, jeLabel };
}
const handUngueltigText = (b, w) => `Prüfbericht ${s(b.bericht) || s(b.sources && b.sources.pdf) || '?'} ist in ResultKit der Mitteilung „${w}“ zugeordnet, die es nicht (mehr) gibt – zählt wie ohne Wahl; in ResultKit neu zuordnen.`;
/** Filter einer Mitteilung, wenn mindestens ein Prüfbericht von Hand zugeordnet ist (Regel oben). Gleiche Rückgabe wie filter(). */
function mitHand({ o, mt, lkL, hand, sperren, hinweise, brandgeruch, ohneBrandgeruch }) {
  const name = id => { const x = mt.l.mitteilungen.find(y => y.id === id); return x ? `${x.nr}. Mitteilung` : `Mitteilung „${id}“`; };
  const berName = b => s(b.bericht) || s(b.sources && b.sources.pdf) || '?';
  const mehrere = !!lkL.mehrere;
  const lage = mehrere ? lageVon(lkL, o.erg, o.ergStand) : null;
  const v = mehrere ? M.auftraegeVon(mt.m, lage) : null, ids = v ? v.ids : new Set();
  const kenn = l => lkL.kennungJe[gross(l)] || '';
  const vonJe = new Map();
  for (const k of NUMMERIERT) for (const p of (Array.isArray(o.lk[k]) ? o.lk[k] : [])) { const l = labelVon(p, k, o.lk); if (l && !vonJe.has(l)) vonJe.set(l, lkL.von(p, k) || ''); }
  const kennAlle = l => kenn(l) || vonJe.get(gross(l)) || '';
  const basis = l => mehrere ? ids.has(kennAlle(l)) : !!mt.erste;
  const handHier = l => (hand.jeLabel.get(gross(l)) || []).includes(mt.id);
  const weg = l => { const w = hand.jeLabel.get(gross(l)) || []; return w.length > 0 && w.every(x => x && x !== mt.id); };
  const gehoert = l => (basis(l) && !weg(l)) || handHier(l);
  const eigeneHand = (o.erg.berichte || []).filter(b => b && hand.von(b) === mt.id);
  for (const [b, w] of hand.ungueltig) hinweise.push(handUngueltigText(b, w));
  if (mehrere) {
    for (const id of (v ? v.unbekannt : [])) sperren.push(`${lage.name(id)} ist der ${mt.nr}. Mitteilung zugeordnet, gibt es in LabelKit aber nicht (mehr) – in der Projektzentrale prüfen; bis dahin nur Entwurf.`);
    if (!ids.size && !eigeneHand.length) sperren.push(`Die ${mt.nr}. Mitteilung ist keinem Laborauftrag zugeordnet – in der Projektzentrale zuordnen; bis dahin nur Entwurf.`);
    if (!lage.ok && lage.grundArt !== 'keine') sperren.push(`Laboraufträge gerade nicht sicher zuzuordnen: ${lage.grund} – nur Entwurf.`);
    if (lkL.neu.length) hinweise.push(`Noch keinem Laborauftrag zugeordnet, darum in keiner Mitteilung: ${LA.nrListeText(lkL.neu)} – erst mit dem nächsten Laborauftrag in LabelKit.`);
    const frei = M.frei(mt.l, lage, o.pj);
    for (const a of (frei && frei.auftraege) || []) hinweise.push(`Laborauftrag ${a.nr}${a.proben.length ? ` (${LA.nrListeText(a.proben)})` : ''} gehört zu keiner Mitteilung – nicht in diesem Bericht; in der Projektzentrale zuordnen.`);
  } else if (!mt.erste && !eigeneHand.length) {
    sperren.push(`In LabelKit gibt es nur einen Laborauftrag – BerichtKit weiß nicht, welche Proben zur ${mt.nr}. Mitteilung gehören; nur Entwurf. In ResultKit die Prüfberichte dieser Mitteilung zuordnen oder in LabelKit einen Nachauftrag anlegen.`);
  }
  // Proben aus LabelKit
  const lk = ohneBrandgeruch(JSON.parse(JSON.stringify(o.lk)));
  for (const k of NUMMERIERT) if (Array.isArray(lk[k])) lk[k] = lk[k].filter(p => !!p && typeof p === 'object' && !!labelVon(p, k, lk) && gehoert(labelVon(p, k, lk)));
  // Prüfberichte
  let erg = JSON.parse(JSON.stringify(o.erg));
  erg.berichte = (erg.berichte || []).filter(b => b && typeof b === 'object').map(b => {
    const w = hand.von(b), alle = Array.isArray(b.proben) ? b.proben : [];
    if (w) {
      if (w !== mt.id) { if (alle.some(p => p && basis(p.label))) hinweise.push(`Prüfbericht ${berName(b)} ist in ResultKit der ${name(w)} zugeordnet – nicht in diesem Bericht.`); return { ...b, proben: [] }; }
      if (alle.some(p => p && !basis(p.label))) hinweise.push(`Prüfbericht ${berName(b)} ist in ResultKit dieser ${mt.nr}. Mitteilung zugeordnet – mit allen seinen Proben (${listeText([...new Set(alle.map(p => s(p && p.label)).filter(Boolean))])}).`);
      return b;
    }
    const mein = alle.filter(p => p && basis(p.label)), andere = alle.filter(p => p && !basis(p.label));
    if (mein.length && andere.length && mehrere) hinweise.push(`Prüfbericht ${berName(b)} enthält auch Proben, die nicht zu dieser Mitteilung gehören (${listeText(andere.map(p => s(p.label) || s(p.ref) || '?'))}) – nicht in diesem Bericht.`);
    return { ...b, proben: mein };
  }).filter(b => b.proben.length);
  if (Array.isArray(erg.offen)) erg.offen = erg.offen.filter(l => gehoert(l));
  if (erg.auftrag && Array.isArray(erg.auftrag.proben)) erg.auftrag = { ...erg.auftrag, proben: erg.auftrag.proben.filter(p => p && gehoert(p.label)) };
  if (erg.vollstaendig === false) erg.vollstaendig = !(erg.offen || []).length;
  if (!mehrere && mt.erste) hinweise.push(`In LabelKit gibt es nur einen Laborauftrag – in dieser ${mt.nr}. Mitteilung stehen alle Proben außer den Prüfberichten, die in ResultKit einer anderen Mitteilung zugeordnet sind.`);
  if (mehrere && lage.ok) {
    const offen = [...ids].map(id => ({ a: lkL.auftraege.find(x => x.id === id), n: lage.offen(id) })).filter(x => x.a && x.n);
    if (offen.length) hinweise.push(`Noch nicht alle Ergebnisse da: ${offen.map(x => `Auftrag ${x.a.nr}: ${x.n} von ${x.a.proben.length} offen`).join(' · ')}.`);
  }
  return { lk, erg, lkL, lage, ids: mehrere ? ids : null, sperren, hinweise, brandgeruch, hand: true };
}
/** B13: zwei (oder mehr) Laboraufträge, aber keine Mitteilungs-Ebene → alle Proben wie bisher und eine gelbe Zeile. '' sonst. */
function einAuftragHinweis(pj, lk, word) {
  if (ebene(pj) || !lk) return '';
  const lkL = LA.lesen(lk); if (!lkL.mehrere || lkL.auftraege.length < 2) return '';
  const n = new Set((word || []).map(w => M.nrAusName(w.name)).filter(Boolean)).size;
  const a = lkL.auftraege[lkL.auftraege.length - 1];
  return `${lkL.auftraege.length} Laboraufträge, ${n > 1 ? n + ' Mitteilungen ohne Zuordnung' : '1 Mitteilung'} – gehört Auftrag ${a.nr}${a.proben.length ? ` (${LA.nrListeText(a.proben)})` : ''} hierher? Sonst in der Projektzentrale eine weitere Mitteilung anlegen.`;
}

/* ---------- Anlagen der Mitteilung (4.4; B9, B10, B14) ---------- */
/** Mit den Bausteinen der Projektzentrale: Bilddoku je Termin, Plan und Ergebniskarte je Tag, Anlage Probenahme je Tag. e wie bei
    mitteilungen.js anlagenListen (pj, fotos, plaene, labor, fk, bk, plan, ordnerName, projektNr, lage, mitteilungen, protokoll); A = anlagen.js.
    → { wahl: für anlagen.js erkennen (je Art ein Fund oder null; fehlt eine Art, sucht erkennen wie bisher), hinweise } */
function anlagenWahl(mt, e, A) {
  const wahl = {}, hinweise = [];
  if (!mt || !A || !M.bilddokuJeMitteilung) return { wahl: null, hinweise };
  const funde = zeilen => A.zusammenlegen(zeilen.filter(z => z.dateien.length && z.fund).map(z => z.fund));
  const sagen = (zeilen, titel, app) => { for (const z of zeilen) {
    if (z.fehlt && z.grund) hinweise.push(/gibt es nicht mehr$/.test(z.grund) ? `${titel}: ${z.grund} (Ortstermin in der Projektzentrale entfernt).`
      : /^fehlt für/.test(z.grund) ? `${titel} ${z.grund} – nicht im Bericht. In ${app} für diesen Termin erstellen.` : /übergeben$/.test(z.grund) ? `${titel}: ${z.grund}.` : `${titel}: ${z.grund} – nicht im Bericht.`);
    if (z.warnung) hinweise.push(`${titel}: ${z.warnung}.`); } };
  // Ohne Ortstermin keine Anlage je Termin – ausdrücklich null, sonst suchte erkennen() wie bis 1.27.0 die neueste eines beliebigen Termins (Codex #41)
  if (!Array.isArray(mt.eintrag.termine) || !mt.eintrag.termine.length) {
    for (const art of ['bilddoku', 'probenplan', 'ergebniskarte', 'probenahme']) wahl[art] = null;
    hinweise.push(`Die ${mt.nr}. Mitteilung ist keinem Ortstermin zugeordnet – Bilddokumentation, Probenplan und Anlage Probenahme werden nicht vorgeschlagen. In der Projektzentrale zuordnen.`);
    return { wahl, hinweise };
  }
  const b = M.bilddokuJeMitteilung(mt.m, mt.l, e, A, { fund: true });
  wahl.bilddoku = funde(b);
  sagen(b, 'Bilddokumentation', 'FotoKit');
  // immer je Tag (o.immer): auch ohne Datei mit Termin im Namen – ohne Zusatz gilt als Termin 1, für einen anderen Tag „fehlt“ (Review K10)
  for (const art of ['probenplan', 'ergebniskarte']) {
    const z = M.planJeMitteilung(mt.m, mt.l, e, A, { art, fund: true, immer: true }) || [];
    wahl[art] = funde(z);
    // fehlt ist nur beim Probenplan (feste Anlage) einen Hinweis wert; die Ergebniskarte ist optional
    if (art === 'probenplan') sagen(z, 'Probenplan', 'PlanKit'); else sagen(z.filter(x => !x.fehlt || x.schonUebergeben), 'Ergebniskarte', 'PlanKit');
  }
  const w = M.wordJeMitteilung(mt.m, mt.l, e, A, { fund: true, immer: true }) || [];
  wahl.probenahme = funde(w);
  // Anlage Probenahme ist optional – sagen nur, wenn es eine gibt, aber keine für diese Mitteilung (nie still die eines anderen Termins)
  if (!wahl.probenahme && A.wordFinden('probenahme', e.mitteilungen || [], e.protokoll || null, e.plan || null))
    for (const x of w.filter(x => x.fehlt && x.planFuer)) hinweise.push(`Anlage Probenahme für ${x.planFuer === 'alle Termine' ? 'alle Termine' : 'den ' + x.planFuer} fehlt – die vorhandene gehört zu einem anderen Termin und kommt nicht in den Bericht.`);
  // K11 (PlanKit P11): eine Datei ohne Termin im Namen gilt als Termin 1 – ist sie jünger als ein späterer Ortstermin, kam sie vielleicht aus
  // einem noch offenen älteren PlanKit-Fenster (bis 2.6.3) und zeigt den falschen Tag. Nur Hinweis, sperrt nichts.
  const spaeter = M.termine(e.pj).slice(1).map(t => t.datum).filter(Boolean).sort().shift();
  const ab = spaeter ? new Date(spaeter + 'T00:00:00').getTime() : 0;
  for (const [art, k, ohneTeil] of [['Probenplan', wahl.probenplan, x => x.termin === ''], ['Anlage Probenahme', wahl.probenahme, () => true]]) {
    const ohne = k && ab ? k.dateien.filter(p => ohneTeil(k) && (art === 'Probenplan' || A.wordTermin(p) === '')) : [];
    if (ohne.length && k.t > ab) hinweise.push(`${art}: „${ohne.map(p => p.split('/').pop()).join('“, „')}“ hat keinen Termin im Namen, ist aber nach dem ${de(spaeter)} entstanden – vielleicht aus einer älteren PlanKit-Fassung. Bitte prüfen, ob sie den ${de(M.termine(e.pj)[0].datum) || 'ersten Ortstermin'} zeigt.`);
  }
  return { wahl, hinweise };
}

const API = { VERSION: 1, JE, JE_BRAND, JE_KEY, dateiPfad, sicht, ebene, aufgabenFuerListe, versandt, bestimmen, bestandHinweis, termineDaten, bezugText,
  lageVon, filter, einAuftragHinweis, anlagenWahl, labelVon };
if (typeof module === 'object' && module.exports) module.exports = API;
root.BerichtMitteilung = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
