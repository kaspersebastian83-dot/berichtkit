/* BerichtKit – Diktat einfügen (ab 1.30.0): Text aus ChatGPT (oder einer anderen Diktat-App) für die Freitextfelder des
   Brandberichts aufräumen – ohne Browserteile, in Node testbar (globalThis.Diktat).
   aufraeumen(): Markdown in die Schreibweise der Freitextfelder übersetzen – „# Titel“ und eine ganze fette Zeile → „## Titel“
   (kursiver Zwischentitel), „* “ / „• “ / „+ “ → „- “ (Aufzählung), *kursiv*, `code`, [Link](url), Trennlinien, Zitatzeichen und
   Emojis weg, ebenso **fett** im Fließtext (ChatGPT setzt Daten und Begriffe fett, im Gutachten nicht üblich); [Lücke] bleibt. Die Begrüßung am Anfang („Gerne! Hier ist der Text …:“), das Angebot am Ende („Wenn du
   möchtest, …“) und eine Überschrift, die nur den Abschnitt nennt („Brandlast und Schadenbild“), fallen weg. Jede Zeile bleibt ein Absatz.
   einsetzen(): Text ins Feld – leeres Feld oder nur die Vorbelegung („Der Brand ereignete sich “) wird ersetzt (beginnt das Diktat
   klein, z. B. „am 12.11. …“, geht es hinter der Vorbelegung weiter), sonst anhängen oder ersetzen. */
(function (root) {
'use strict';
/** Erste Zeile einer Antwort, die nur begrüßt („Gerne! Hier ist …:“) – nur mit „:“ oder „!“ am Ende und kurz */
const VORNE = /^(gerne|gern|klar|natürlich|selbstverständlich|okay|ok|super|alles klar|sehr gern|hier (ist|sind|kommt|kommen|der|die|das|dein|deine|ihr|ihre|nun|jetzt))\b/i;
/** Letzter Absatz einer Antwort, der nur etwas anbietet („Wenn du möchtest, …“, „Soll ich …?“) – nur mit „du“/„Sie“ (groß) und einem
    Wunsch-Verb; „Wenn sie trocken sind, …“ (sie = die Flächen) bleibt */
const HINTEN = /^(?:(?:[Ww]enn|[Ff]alls) (?:du|Sie) (?:möchtest|möchten|willst|wollen|magst|mögen|es (?:wünschst|wünschen)|noch|weitere)|(?:[Ww]enn|[Ff]alls) gewünscht|[Mm]öchtest du|[Mm]öchten Sie|[Ww]illst du|[Ss]oll ich|[Ss]ollen wir|[Ss]ag(?: mir)?(?: gern| gerne)? Bescheid|[Gg]ib(?: mir)? Bescheid|[Ll]ass mich wissen|[Ll]assen Sie mich wissen|[Ii]ch kann (?:dir|Ihnen) |[Bb]rauchst du|[Bb]enötigst du|[Bb]enötigen Sie)/;
/** Überschrift, die nur den Abschnitt (oder das Diktat) nennt – das Feld hat seinen Titel schon. Nur der ganze Titel: „Schadenbild im
    Obergeschoss“ bleibt (Ortsangabe) */
const ABSCHNITT = /^(?:\d+(?:\.\d+)*\.?\s*)?(?:brandlast und schadenbild|brandlast und schadensbild|schadenbild|schadensbild|brandlast|schadenbeschreibung|beschreibung des schadens|sanierungsmaßnahmen|sanierungsvorschlag|sanierung|schlussfolgerungen?|zusammenfassung(?: (?:der )?sanierungsmaßnahmen)?|zusatz|arbeitsschutz(?:maßnahmen)?|befund|diktat|gutachtentext|berichtstext|text)$/i;
const ZEICHEN_WEG = /[\u200B-\u200D\u2060\uFEFF\uFE0F]/g;
const EMOJI = /\p{Extended_Pictographic}/gu;

/** Zeichen innerhalb einer Zeile: Links, Code, Kursiv, __fett__ → **fett**, Emojis */
function inline(t) {
  return String(t)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')                       // Bild
    .replace(/\[([^\]]+)\]\((https?:[^)\s]*|mailto:[^)\s]*|#[^)\s]*)\)/g, '$1')   // [Text](Link) → Text
    .replace(/`+([^`]+)`+/g, '$1')
    .replace(/\*\*\*(.+?)\*\*\*/g, '**$1**')
    .replace(/(^|[^\w])__(?!\s)(.+?)(?<!\s)__(?!\w)/g, '$1**$2**')
    .replace(/(^|[^\p{L}\p{N}*])\*(?![\s*])([^*\n]+?)(?<![\s*])\*(?![\p{L}\p{N}*])/gu, '$1$2')     // *kursiv* (nicht 5*3*2)
    .replace(/(^|[\s(„"'])_(?![\s_])([^_\n]+?)(?<![\s_])_(?=$|[\s).,;:!?“"'])/g, '$1$2')   // _kursiv_
    .replace(EMOJI, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
const ohneFett = t => t.replace(/\*\*/g, '').trim();

/** Eine Zeile → { art: 'leer' | 'weg' | 'titel' | 'li' | 'p', text, roh } */
function zeile(roh) {
  let t = roh.replace(/\t/g, ' ').trim();
  if (!t) return { art: 'leer' };
  if (/^([-*_=]\s*){3,}$/.test(t) || /^(```|~~~)/.test(t)) return { art: 'weg', roh };   // Trennlinie, Code-Zaun
  t = t.replace(/^(>\s?)+/, '').trim();                                                 // Zitat
  if (!t) return { art: 'leer' };
  let m = /^#{1,6}\s*(.*?)\s*#*$/.exec(t);
  if (m) { const x = ohneFett(inline(m[1])).replace(/\s*:$/, ''); return x ? { art: 'titel', text: x, roh } : { art: 'weg', roh }; }
  // Aufzählung (auch eingerückt, auch Aufgabenhaken „- [ ] “) – Bindestrich/Gedankenstrich/Punkte, nicht „**fett**“
  m = /^(?:[-–+•·▪◦●○■□➤►→]|\*(?!\*))\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(t);
  if (m) { const x = ohneFett(inline(m[1])); return x ? { art: 'li', text: x, roh } : { art: 'weg', roh }; }
  // ganze Zeile fett („**Küche**“, „**Küche:**“, „__Küche__“) → Zwischentitel, aber nur kurz und ohne Satzende
  m = /^(?:\*\*|__)(.+?)(?:\*\*|__)\s*:?\s*$/.exec(t);
  if (m && !/\*\*|__/.test(m[1]) && m[1].length <= 80 && !/[.!?]$/.test(m[1].trim())) {
    const x = inline(m[1]).replace(/\s*:$/, ''); if (x) return { art: 'titel', text: x, roh };
  }
  const x = ohneFett(inline(t));
  return x ? { art: 'p', text: x, roh } : { art: 'weg', roh };
}
const kurz = t => (t.length > 70 ? t.slice(0, 67) + '…' : t);

/** Sieht ein eingefügter Text nach ChatGPT aus? (Markdown, das die Freitextfelder anders oder gar nicht kennen, oder Begrüßung/Angebot)
    – nur dann räumt das Einfügen mit Strg+V auf; ein Text aus einem anderen BerichtKit-Feld (mit „## “, „- “, **fett**) bleibt, wie er ist */
const MARKDOWN = /^[ \t]*(#\s|#{3,6}\s|[*•+]\s|>\s?\S|([-*_]\s*){3,}$|```)|\*\*\*|__\S|\]\(https?:/m;
function vonChatGPT(roh) {
  const t = String(roh == null ? '' : roh);
  if (MARKDOWN.test(t)) return true;
  const r = aufraeumen(t); return r.entfernt.length > 0;
}

/** Diktat-Text aufräumen → { text, entfernt: [Beschreibung …], geaendert } */
function aufraeumen(roh) {
  const ein = String(roh == null ? '' : roh).replace(ZEICHEN_WEG, '').replace(/\u00A0/g, ' ').replace(/\r\n?|\u2028|\u2029/g, '\n');
  let z = ein.split('\n').map(zeile).filter(x => x.art !== 'weg');
  const entfernt = [];
  const inhalt = () => z.filter(x => x.art !== 'leer');
  // Begrüßung: erste Zeile, kurz, endet mit „:“ oder „!“ (nicht: ein Satz des Gutachtens wie „Natürlich belüftete Räume …“)
  let e = inhalt()[0];
  if (e && e.art === 'p' && e.text.length <= 160 && VORNE.test(e.text) && /[:!]$/.test(e.text)) { entfernt.push(`Einleitung „${kurz(e.text)}“`); z.splice(z.indexOf(e), 1); }
  // Überschrift, die nur den Abschnitt nennt (auch „Brandlast und Schadenbild:“ als eigene Zeile)
  e = inhalt()[0];
  if (e && (e.art === 'titel' || (e.art === 'p' && /:$/.test(e.text) && e.text.length <= 60)) && ABSCHNITT.test(ohneFett(e.text).replace(/\s*:$/, '').trim())) {
    entfernt.push(`Überschrift „${kurz(ohneFett(e.text).replace(/:$/, ''))}“`); z.splice(z.indexOf(e), 1);
  }
  // Angebot am Ende: letzter Absatz (bis zur Leerzeile davor), wenn seine erste Zeile so beginnt
  const letzte = inhalt().at(-1);
  if (letzte) {
    let i = z.lastIndexOf(letzte); while (i > 0 && z[i - 1].art !== 'leer') i--;
    const erste = z[i];
    if (erste && erste.art === 'p' && HINTEN.test(erste.text) && i > 0 && inhalt().length > 1) { entfernt.push(`Angebot am Ende „${kurz(erste.text)}“`); z = z.slice(0, i); }
  }
  const text = z.filter(x => x.art !== 'leer').map(x => (x.art === 'titel' ? '## ' : x.art === 'li' ? '- ' : '') + x.text).join('\n');
  const vorher = ein.split('\n').map(x => x.trim()).filter(Boolean).join('\n');
  return { text, entfernt, geaendert: text !== vorher };
}

/** Steht im Feld nichts Eigenes? (leer oder nur die Vorbelegung) */
const nurVorbelegung = (alt, vorbelegung) => { const a = String(alt == null ? '' : alt).replace(/\s+/g, ' ').trim(); return !a || (!!vorbelegung && a === String(vorbelegung).trim()); };

/** Neuen Feldinhalt bilden. modus: 'anhaengen' (Standard) | 'ersetzen'; vorbelegung: z. B. „Der Brand ereignete sich “ */
function einsetzen(alt, neu, o = {}) {
  const a = String(alt == null ? '' : alt), n = String(neu == null ? '' : neu).trim();
  if (!n) return a;
  if (nurVorbelegung(a, o.vorbelegung)) {
    const vb = String(o.vorbelegung || '').trim();
    // „am 12.11.2026 in der Küche …“ – klein und ohne eigenen Satzanfang: hinter der Vorbelegung weiter
    if (vb && a.trim() && /^[a-zäöüß0-9]/.test(n)) return vb + ' ' + n;
    return n;
  }
  if (o.modus === 'ersetzen') return n;
  return a.replace(/\s+$/, '') + '\n' + n;
}

const API = { VERSION: 1, aufraeumen, einsetzen, nurVorbelegung, vonChatGPT };
if (typeof module === 'object' && module.exports) module.exports = API;
root.Diktat = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
