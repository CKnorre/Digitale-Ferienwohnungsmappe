/* Umsatz: Buchungen erfassen oder aus dem Booking-Export einlesen, Auswertung nach Monaten und Gesamt.
   Nur für Peter (Verwaltung). Daten liegen im Browser (localStorage gm-umsatz) und werden mit einem eigenen
   Passwort verschlüsselt (PBKDF2 + AES-GCM) als data/umsatz.json im Repo gesichert. Im Klartext landet nichts im Repo. */
{
const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MONATE_LANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const KANAL = { booking: 'Booking.com', direkt: 'Direkt', sonstig: 'Sonstige' };
const DATEI = 'data/umsatz.json';
const Z = { jahr: new Date().getFullYear(), monat: null, edit: null, sync: 'aus', remote: null, geladen: false, timer: 0 };

/* ---------- Daten ---------- */
const leer = () => ({ v: 1, prozent: 12, gebuehrProzent: 1.4, bezug: 'abreise', buchungen: [], stand: '', gesichert: '' });
let D = (() => { try { return { ...leer(), ...JSON.parse(ls.get('gm-umsatz')) }; } catch { return leer(); } })();
const passwort = () => ls.get('gm-umsatz-pw') || '';
const r2 = n => Math.round((+n || 0) * 100) / 100;
const eur = n => (+n || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const eur0 = n => (+n || 0).toLocaleString('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const tag = iso => iso ? new Date(iso + 'T12:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const naechte = b => b.anreise && b.abreise ? Math.max(0, Math.round((new Date(b.abreise + 'T12:00') - new Date(b.anreise + 'T12:00')) / 864e5)) : 0;
const abzug = b => r2((+b.kommission || 0) + (+b.gebuehr || 0));
const netto = b => r2(b.brutto - abzug(b));
const MONATSKURZ = { jan: 1, feb: 2, mär: 3, mae: 3, mar: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
const bezugDatum = b => (D.bezug === 'anreise' ? b.anreise : b.abreise) || b.anreise || b.abreise || '';
const uid = () => Math.random().toString(36).slice(2, 9);

function sichern(ohneSync) {
  D.stand = new Date().toISOString();
  ls.set('gm-umsatz', JSON.stringify(D));
  if (!ohneSync) planeSync();
}
function summe(liste) {
  const s = { brutto: 0, kommission: 0, gebuehr: 0, netto: 0, naechte: 0, n: 0 };
  for (const b of liste) {
    if (b.storniert) continue;
    s.brutto += +b.brutto || 0; s.kommission += +b.kommission || 0; s.gebuehr += +b.gebuehr || 0; s.naechte += naechte(b); s.n++;
  }
  s.brutto = r2(s.brutto); s.kommission = r2(s.kommission); s.gebuehr = r2(s.gebuehr); s.abzug = r2(s.kommission + s.gebuehr); s.netto = r2(s.brutto - s.abzug);
  return s;
}
const imJahr = j => D.buchungen.filter(b => bezugDatum(b).startsWith(j + '-'));
const imMonat = (j, m) => D.buchungen.filter(b => bezugDatum(b).startsWith(`${j}-${String(m + 1).padStart(2, '0')}`));

/* ---------- Verschlüsselte Sicherung im Repo ---------- */
const b64e = by => { let s = ''; for (let i = 0; i < by.length; i += 0x8000) s += String.fromCharCode(...by.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pwSchluessel(pw, salt, iter) {
  const roh = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, roh, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function verpacken(pw, obj) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 250000;
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await pwSchluessel(pw, salt, iter), new TextEncoder().encode(JSON.stringify(obj)));
  return JSON.stringify({ format: 'gaestemappe-umsatz', v: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64e(salt), iv: b64e(iv), ct: b64e(new Uint8Array(ct)) }, null, 1) + '\n';
}
async function auspacken(pw, f) {
  const k = await pwSchluessel(pw, b64d(f.salt), f.iter || 250000);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(f.iv) }, k, b64d(f.ct))));
}
async function holeRemote() {
  try {
    if (ghBereit()) {
      const r = await fetch(ghApi(DATEI) + '?ref=' + encodeURIComponent(S.daten.einstellungen.github.branch || 'main'), { headers: { Authorization: 'Bearer ' + ls.get('gm-gh-token'), Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
      return r.ok ? await r.json() : null;
    }
    const r = await fetch(DATEI + '?t=' + Date.now(), { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
/* Gesicherte Fassung übernehmen, wenn sie neuer ist als die im Browser */
async function uebernehmeRemote(f) {
  const pw = passwort(); if (!f || !pw) return false;
  try {
    const R = await auspacken(pw, f);
    Z.remote = null;
    if ((R.stand || '') > (D.stand || '')) { D = { ...leer(), ...R, gesichert: R.stand }; ls.set('gm-umsatz', JSON.stringify(D)); }
    else if (R.stand === D.stand) { D.gesichert = D.stand; ls.set('gm-umsatz', JSON.stringify(D)); }
    return true;
  } catch { Z.remote = f; return false; }
}
async function ladeOnline() {
  Z.geladen = true; Z.sync = 'laedt'; zeichne();
  const f = await holeRemote();
  if (f && !(await uebernehmeRemote(f))) Z.remote = f;
  Z.sync = ''; zeichne();
  if (D.stand && D.stand !== D.gesichert) planeSync();
}
function planeSync() { clearTimeout(Z.timer); Z.timer = setTimeout(syncJetzt, 2500); }
async function syncJetzt(manuell) {
  clearTimeout(Z.timer);
  if (!ghBereit() || !passwort()) { if (manuell) toast(!passwort() ? 'Bitte zuerst ein Passwort für die Sicherung festlegen.' : 'Für die Online-Sicherung fehlt der GitHub-Zugang (Einstellungen).'); zeichneStatus(); return; }
  if (Z.remote) { if (manuell) toast('Die vorhandene Sicherung ließ sich mit diesem Passwort nicht öffnen. Bitte das richtige Passwort eingeben.'); zeichneStatus(); return; }
  Z.sync = 'laeuft'; zeichneStatus();
  try {
    const stand = D.stand;
    await ghSchreiben(DATEI, b64e(new TextEncoder().encode(await verpacken(passwort(), { ...D, gesichert: undefined }))), 'Umsatz gesichert (verschlüsselt)');
    D.gesichert = stand; ls.set('gm-umsatz', JSON.stringify(D)); Z.sync = '';
    if (manuell) toast('Umsätze verschlüsselt gesichert.');
  } catch (e) { Z.sync = 'fehler'; toast(/^40[13]/.test(e.message) ? 'Sicherung fehlgeschlagen: Der GitHub-Token in den Einstellungen darf nicht schreiben. Bitte einen Token mit „Contents: Read and write“ für dieses Repo eintragen. Deine Umsätze bleiben auf diesem Gerät gespeichert.' : 'Sicherung fehlgeschlagen: ' + e.message); }
  zeichneStatus();
}
function statusText() {
  if (Z.sync === 'laedt') return ['', 'Sicherung wird geladen …'];
  if (Z.sync === 'laeuft') return ['', 'Wird gesichert …'];
  if (Z.sync === 'fehler') return ['warn', 'Sicherung fehlgeschlagen'];
  if (Z.remote) return ['warn', 'Passwort für die Sicherung eingeben'];
  if (!ghBereit()) return ['warn', 'Nur auf diesem Gerät gespeichert'];
  if (!passwort()) return ['warn', 'Noch nicht online gesichert'];
  if (D.stand && D.stand !== D.gesichert) return ['warn', 'Nicht gesichert'];
  return ['ok', 'Verschlüsselt gesichert'];
}
function zeichneStatus() { const el = $('#z-status'); if (!el) return; const [k, txt] = statusText(); el.className = 'z-status ' + k; el.textContent = txt; }

/* ---------- Booking-Export einlesen (CSV, XLSX oder HTML-„XLS“) ---------- */
async function entpackeZip(buf) {
  const v = new DataView(buf), dateien = {};
  let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('keine Excel-Datei');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let i = 0; i < n; i++) {
    const art = v.getUint16(p + 10, true), gr = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), kl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
    dateien[name] = { art, gr, lo }; p += 46 + nl + xl + kl;
  }
  return async name => {
    const d = dateien[name]; if (!d) return null;
    const start = d.lo + 30 + v.getUint16(d.lo + 26, true) + v.getUint16(d.lo + 28, true), roh = new Uint8Array(buf, start, d.gr);
    if (d.art === 0) return new TextDecoder().decode(roh);
    return new Response(new Blob([roh]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  };
}
async function xlsxZeilen(buf) {
  const lies = await entpackeZip(buf), xml = s => new DOMParser().parseFromString(s, 'application/xml');
  const ss = await lies('xl/sharedStrings.xml'), texte = ss ? [...xml(ss).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(x => x.textContent).join('')) : [];
  const blatt = await lies('xl/worksheets/sheet1.xml'); if (!blatt) throw new Error('Tabelle nicht gefunden');
  const spalte = r => { let n = 0; for (const c of r.replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  return [...xml(blatt).getElementsByTagName('row')].map(row => {
    const z = [];
    for (const c of row.getElementsByTagName('c')) {
      const typ = c.getAttribute('t'), w = c.getElementsByTagName('v')[0]?.textContent ?? '';
      z[spalte(c.getAttribute('r'))] = typ === 's' ? texte[+w] ?? '' : typ === 'inlineStr' ? [...c.getElementsByTagName('t')].map(x => x.textContent).join('') : w;
    }
    return Array.from(z, x => x ?? '');
  });
}
function csvZeilen(text) {
  text = text.replace(/^﻿/, '');
  const kopf = text.split(/\r?\n/)[0], trenner = [';', '\t', ','].sort((a, b) => kopf.split(b).length - kopf.split(a).length)[0];
  const zeilen = []; let z = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === trenner) { z.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; z.push(f); zeilen.push(z); z = []; f = ''; }
    else f += c;
  }
  if (f || z.length) { z.push(f); zeilen.push(z); }
  return zeilen;
}
const htmlZeilen = text => [...new DOMParser().parseFromString(text, 'text/html').querySelectorAll('tr')].map(tr => [...tr.cells].map(c => c.textContent.trim()));
async function dateiZeilen(file) {
  const buf = await file.arrayBuffer(), by = new Uint8Array(buf, 0, Math.min(8, buf.byteLength));
  if (by[0] === 0x50 && by[1] === 0x4b) return xlsxZeilen(buf);
  if (by[0] === 0xd0 && by[1] === 0xcf) throw new Error('Diese alte Excel-Datei (.xls) kann ich nicht lesen. Bitte in Excel „Speichern unter → CSV“ oder als .xlsx speichern.');
  const text = new TextDecoder().decode(buf);
  return /^\s*</.test(text) ? htmlZeilen(text) : csvZeilen(text);
}
function zahl(v) {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[^\d,.\-]/g, ''); if (!s) return 0;
  const k = s.lastIndexOf(','), p = s.lastIndexOf('.');
  if (k > -1 && p > -1) s = k > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (k > -1) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return +s || 0;
}
function isoDatum(v) {
  const s = String(v || '').trim(); let m;
  if (!s) return '';
  if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 864e5); return d.toISOString().slice(0, 10); } /* Excel-Seriennummer */
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})/))) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})\.?\s+([A-Za-zÄÖÜäöü]+)\.?\s+(\d{4})/)) && MONATSKURZ[m[2].slice(0, 3).toLowerCase()]) return `${m[3]}-${String(MONATSKURZ[m[2].slice(0, 3).toLowerCase()]).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(s); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const SPALTEN = {
  nr: ['buchungsnummer', 'reservierungsnummer', 'book number', 'booking number', 'reservation number', 'bestätigungsnummer'],
  anreise: ['anreise', 'check-in', 'check in', 'arrival'],
  abreise: ['abreise', 'checkout', 'check-out', 'check out', 'departure'],
  gast: ['name des gastes', 'gastname', 'guest name', 'gast', 'gebucht von', 'booked by'],
  preis: ['preis', 'price', 'gesamtpreis', 'total price', 'betrag'],
  kommission: ['provisionsbetrag', 'kommissionsbetrag', 'commission amount', 'provision', 'kommission', 'commission'],
  prozent: ['provision %', 'kommission %', 'commission %', 'provisionssatz'],
  gebuehr: ['servicegebühr', 'payments service fee', 'payment service fee', 'payment charge', 'zahlungsgebühr'],
  art: ['art', 'type'],
  status: ['buchungsstatus', 'reservation status', 'status']
};
function ordneSpalten(kopf) {
  const k = kopf.map(x => String(x).trim().toLowerCase()), m = {};
  for (const [feld, namen] of Object.entries(SPALTEN)) {
    let i = -1;
    for (const n of namen) { i = k.findIndex((x, j) => (x === n || x.startsWith(n)) && !Object.values(m).includes(j) && !(feld === 'kommission' && x.includes('%')) && !(feld === 'preis' && /provision|kommission|commission/.test(x))); if (i > -1) break; }
    if (i > -1) m[feld] = i;
  }
  return m;
}
// Fehlende oder unlesbare Beträge sind keine bestätigte Null.
function importBetrag(wert) {
  const s = String(wert ?? '').trim();
  return /^-?\s*(?:€|EUR)?\s*-?\s*\d+(?:(?:[.,\s]\d+))*\s*(?:€|EUR)?$/i.test(s)
    ? r2(zahl(s)) : null;
}
async function importiere(file) {
  const zeilen = (await dateiZeilen(file)).filter(z => z.some(x => String(x).trim()));
  const ki = zeilen.findIndex(z => { const m = ordneSpalten(z); return m.anreise != null && m.preis != null; });
  if (ki < 0) throw new Error('In der Datei habe ich keine Spalten „Anreise“ und „Preis“ gefunden.');
  const m = ordneSpalten(zeilen[ki]), wert = (z, f) => m[f] != null ? z[m[f]] : '';
  let neu = 0, akt = 0, storno = 0, stornoOffen = 0, andere = 0;
  for (const z of zeilen.slice(ki + 1)) {
    const anreise = isoDatum(wert(z, 'anreise')), abreise = isoDatum(wert(z, 'abreise'));
    const nr = String(wert(z, 'nr') ?? '').trim(), gast = String(wert(z, 'gast') ?? '').trim();
    const status = String(wert(z, 'status') ?? '').trim();
    const istStorno = /^(storniert|storno|stornierung|cancelled|canceled|cancellation)(?:$|[\s:(\-])/i.test(status);
    const kandidaten = D.buchungen.filter(x => x.kanal === 'booking' && (nr ? x.nr === nr : anreise && gast && x.anreise === anreise && x.gast === gast));
    const da = kandidaten.length === 1 ? kandidaten[0] : null;
    if (istStorno) {
      if (da) { da.storniert = true; storno++; }
      else if (nr && kandidaten.length === 0) {
        // Auch vor dem ersten Reservierungsimport merken, sonst reaktiviert eine ältere Datei die Buchung.
        D.buchungen.push({ id: uid(), nr, anreise, abreise, gast, kanal: 'booking', storniert: true });
        storno++;
      } else stornoOffen++;
      continue;
    }
    if (m.art != null && wert(z, 'art') && !/^(buchung|reservation|booking)/i.test(wert(z, 'art'))) { andere++; continue; }
    if (!anreise || kandidaten.length > 1) { andere++; continue; }
    const b = { ...(da || { id: uid(), kanal: 'booking' }), anreise };
    if (nr) b.nr = nr;
    if (gast) b.gast = gast;
    if (abreise) b.abreise = abreise;
    const preis = importBetrag(wert(z, 'preis'));
    const kommission = importBetrag(wert(z, 'kommission')), gebuehr = importBetrag(wert(z, 'gebuehr'));
    if (preis !== null) b.brutto = preis;
    if (kommission !== null) {
      b.kommission = Math.abs(kommission); b.kommissionGeschaetzt = false;
    } else if (b.kommission == null || b.kommissionGeschaetzt) {
      const prozent = String(wert(z, 'prozent') ?? '').trim();
      const satz = importBetrag(prozent.replace(/%$/, ''));
      b.kommission = r2((b.brutto ?? 0) * (satz ?? D.prozent) / 100);
      b.kommissionGeschaetzt = true;
    }
    if (gebuehr !== null) b.gebuehr = Math.abs(gebuehr);
    if (da) { Object.assign(da, b); akt++; } else { D.buchungen.push(b); neu++; }
  }
  sichern();
  const jahre = D.buchungen.map(b => +bezugDatum(b).slice(0, 4)).filter(Boolean);
  if (neu && !jahre.includes(Z.jahr)) Z.jahr = Math.max(...jahre);
  return { neu, akt, storno, stornoOffen, andere };
}

/* ---------- Export ---------- */
function csvExport() {
  const z = [['Anreise', 'Abreise', 'Nächte', 'Gast', 'Kanal', 'Buchungsnummer', 'Brutto', 'Kommission', 'Servicegebühr', 'Netto', 'Notiz']];
  const zf = n => (+n || 0).toFixed(2).replace('.', ',');
  for (const b of D.buchungen.filter(b => !b.storniert).sort((a, c) => a.anreise.localeCompare(c.anreise)))
    z.push([tag(b.anreise), tag(b.abreise), naechte(b), b.gast || '', KANAL[b.kanal] || b.kanal, b.nr || '', zf(b.brutto), zf(b.kommission), zf(b.gebuehr), zf(netto(b)), b.notiz || '']);
  const text = '﻿' + z.map(r => r.map(x => /[;"\n]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : x).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = `umsatz-${heute()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ---------- Darstellung ---------- */
function diagramm(j) {
  const ms = MONATE.map((_, m) => summe(imMonat(j, m))), max = Math.max(100, ...ms.map(s => s.brutto));
  const schritt = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find(s => max / s <= 5) || 20000, oben = Math.ceil(max / schritt) * schritt;
  const W = innerWidth < 600 ? Math.max(320, innerWidth - 40) : 720, H = 260, L = 56, R = 8, T = 12, B = 28, bw = (W - L - R) / 12, y = v => T + (H - T - B) * (1 - v / oben);
  let g = '';
  for (let v = 0; v <= oben; v += schritt) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="z-grid"/><text x="${L - 8}" y="${y(v) + 4}" class="z-ax" text-anchor="end">${eur0(v)}</text>`;
  const balken = ms.map((s, m) => {
    const x = L + m * bw + bw * 0.18, w = bw * 0.64, yn = y(s.netto), yb = y(s.brutto), y0 = y(0), sel = Z.monat === m ? ' on' : '';
    const titel = `${MONATE_LANG[m]} ${j}: Brutto ${eur(s.brutto)}, Kommission ${eur(s.kommission)}, Servicegebühr ${eur(s.gebuehr)}, Netto ${eur(s.netto)}`;
    return `<g class="z-bar${sel}" data-z="monat" data-m="${m}" tabindex="0" role="button" aria-label="${esc(titel)}"><title>${esc(titel)}</title>
      <rect x="${L + m * bw}" y="${T}" width="${bw}" height="${H - T - B}" class="z-hit"/>
      ${s.netto > 0 ? `<path d="M${x},${y0} V${yn + 4} q0,-4 4,-4 h${w - 8} q4,0 4,4 V${y0} Z" class="z-netto"/>` : ''}
      ${s.abzug > 0 ? `<rect x="${x}" y="${yb}" width="${w}" height="${Math.max(0, yn - yb - 2)}" rx="3" class="z-kom"/>` : ''}
      <text x="${L + m * bw + bw / 2}" y="${H - 8}" class="z-ax${sel}" text-anchor="middle">${W < 500 ? MONATE[m][0] : MONATE[m]}</text></g>`;
  }).join('');
  return `<svg class="z-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Umsatz ${j} nach Monaten">${g}${balken}</svg>`;
}
function liste() {
  const bs = (Z.monat == null ? imJahr(Z.jahr) : imMonat(Z.jahr, Z.monat)).sort((a, b) => bezugDatum(a).localeCompare(bezugDatum(b)));
  if (!bs.length) return `<p class="muted">Keine Buchungen ${Z.monat == null ? 'in ' + Z.jahr : 'im ' + MONATE_LANG[Z.monat] + ' ' + Z.jahr}.</p>`;
  return `<div class="z-liste">${bs.map(b => `<div class="z-b">
    <div><b>${esc(b.gast || 'Ohne Namen')}</b><span class="muted small">${tag(b.anreise)} – ${tag(b.abreise)} · ${naechte(b)} ${naechte(b) === 1 ? 'Nacht' : 'Nächte'} · ${esc(KANAL[b.kanal] || b.kanal)}${b.notiz ? ' · ' + esc(b.notiz) : ''}</span></div>
    <div class="z-b-zahl">${b.storniert
      ? '<b>Storniert</b><span class="muted small">Nicht im Umsatz. Gebühren und Erstattungen laut Abrechnung prüfen.</span>'
      : `<b>${eur(netto(b))}</b><span class="muted small">${eur(b.brutto)}${b.kommission ? ' − ' + eur(b.kommission) : ''}${b.gebuehr ? ' − ' + eur(b.gebuehr) : ''}</span>`}</div>
    <button class="icon-btn" data-z="edit" data-id="${esc(b.id)}" aria-label="Bearbeiten">${icon('pencil')}</button>
  </div>`).join('')}</div>`;
}
function seite() {
  const j = Z.jahr, sj = summe(imJahr(j)), alle = summe(D.buchungen);
  const jahre = [...new Set([new Date().getFullYear(), j, ...D.buchungen.map(b => +bezugDatum(b).slice(0, 4)).filter(Boolean)])].sort();
  const tage = (j % 4 === 0 && (j % 100 !== 0 || j % 400 === 0)) ? 366 : 365;
  const zeilen = MONATE_LANG.map((n, m) => { const s = summe(imMonat(j, m)); return `<tr class="${Z.monat === m ? 'on' : ''}${s.n ? '' : ' leer'}" data-z="monat" data-m="${m}"><th scope="row">${n}</th><td>${eur(s.brutto)}</td><td>${eur(s.kommission)}</td><td>${eur(s.gebuehr)}</td><td><b>${eur(s.netto)}</b></td><td>${s.naechte}</td><td>${s.n}</td></tr>`; }).join('');
  return `<main class="adm umsatz" id="umsatz">
    <div class="z-kopf">
      <div class="z-jahr"><button class="icon-btn" data-z="jahr" data-d="-1" aria-label="Vorheriges Jahr"${j <= jahre[0] ? ' disabled' : ''}>${icon('chevron-left')}</button>
        <select data-z="jahr-wahl" aria-label="Jahr">${jahre.map(x => `<option${x === j ? ' selected' : ''}>${x}</option>`).join('')}</select>
        <button class="icon-btn" data-z="jahr" data-d="1" aria-label="Nächstes Jahr"${j >= jahre.at(-1) ? ' disabled' : ''}>${icon('chevron-right')}</button></div>
      <span id="z-status" class="z-status"></span>
    </div>
    <div class="stats">
      <div class="stat">${icon('banknote')}<span>Bruttoumsatz ${j}</span><b>${eur(sj.brutto)}</b></div>
      <div class="stat">${icon('percent')}<span>Kommission ${j}</span><b>${eur(sj.kommission)}</b></div>
      <div class="stat">${icon('credit-card')}<span>Servicegebühr ${j}</span><b>${eur(sj.gebuehr)}</b></div>
      <div class="stat z-hl">${icon('wallet')}<span>Nettoumsatz ${j}</span><b>${eur(sj.netto)}</b></div>
      <div class="stat">${icon('moon')}<span>Übernachtungen · Auslastung</span><b>${sj.naechte} · ${Math.round(sj.naechte / tage * 100)} %</b></div>
    </div>
    <section class="panel">
      <div class="panel-h"><h2>Umsatz ${j} nach Monaten</h2>
        <div class="z-leg"><span><i class="z-netto"></i>Netto</span><span><i class="z-kom"></i>Kommission + Servicegebühr</span><span class="muted small">Brutto = ganze Säule</span></div></div>
      ${diagramm(j)}
      <div class="z-tab"><table>
        <thead><tr><th scope="col">Monat</th><th scope="col">Brutto</th><th scope="col">Kommission</th><th scope="col">Servicegebühr</th><th scope="col">Netto</th><th scope="col">Nächte</th><th scope="col">Buchungen</th></tr></thead>
        <tbody>${zeilen}</tbody>
        <tfoot><tr><th scope="row">Summe ${j}</th><td>${eur(sj.brutto)}</td><td>${eur(sj.kommission)}</td><td>${eur(sj.gebuehr)}</td><td><b>${eur(sj.netto)}</b></td><td>${sj.naechte}</td><td>${sj.n}</td></tr>
        <tr class="z-ges"><th scope="row">Gesamt (alle Jahre)</th><td>${eur(alle.brutto)}</td><td>${eur(alle.kommission)}</td><td>${eur(alle.gebuehr)}</td><td><b>${eur(alle.netto)}</b></td><td>${alle.naechte}</td><td>${alle.n}</td></tr></tfoot>
      </table></div>
      <p class="muted small">Eine Buchung zählt im Monat der <label class="z-inl"><select data-z="bezug"><option value="abreise"${D.bezug !== 'anreise' ? ' selected' : ''}>Abreise</option><option value="anreise"${D.bezug === 'anreise' ? ' selected' : ''}>Anreise</option></select></label>. Auf einen Monat tippen, um nur dessen Buchungen zu sehen.</p>
    </section>
    <section class="panel">
      <div class="panel-h"><h2>Buchungen ${Z.monat == null ? j : MONATE_LANG[Z.monat] + ' ' + j}</h2>${Z.monat != null ? `<button class="btn ghost sm" data-z="alle">Ganzes Jahr zeigen</button>` : ''}</div>
      <div class="row-btns">
        <button class="btn sm" data-z="neu">${icon('plus')}<span>Buchung hinzufügen</span></button>
        <label class="btn ghost sm">${icon('upload')}<span>Booking-Export einlesen</span><input type="file" accept=".csv,.xlsx,.xls,.txt,text/csv" data-z="import" hidden></label>
        <button class="btn ghost sm" data-z="csv">${icon('download')}<span>Als Tabelle (CSV) herunterladen</span></button>
      </div>
      ${liste()}
      <details class="z-hilfe"><summary>So bekomme ich den Booking-Export</summary>
        <p>Im Booking.com-Extranet unter <b>Finanzen → Auszahlungen</b> die Monatsübersicht als CSV herunterladen (oder unter <b>Reservierungen</b> die Liste). Die Datei hier über „Booking-Export einlesen“ auswählen. Bekannte Buchungsnummern werden aktualisiert. Stornos bleiben in der Liste, zählen aber nicht zum Umsatz und fehlen im Umsatz-CSV. Fehlen Gebühren in der Datei, bleiben bereits erfasste Beträge erhalten. Stornogebühren und Erstattungen bitte mit der Booking-Abrechnung prüfen.</p>
      </details>
    </section>
    <section class="panel">
      <h2>Einstellungen & Sicherung</h2>
      <div class="grid">
        <div class="fld"><label for="z-proz">Booking-Kommission in %</label><input id="z-proz" type="number" step="0.1" min="0" max="50" inputmode="decimal" data-z="prozent" value="${esc(D.prozent)}"><small class="muted">Vorschlag für neue Booking-Buchungen ohne eigenen Betrag.</small></div>
        <div class="fld"><label for="z-gproz">Servicegebühr für Zahlungen in %</label><input id="z-gproz" type="number" step="0.1" min="0" max="10" inputmode="decimal" data-z="gprozent" value="${esc(D.gebuehrProzent ?? 1.4)}"><small class="muted">Booking berechnet sie, wenn Gäste über Booking bezahlen (bei dir etwa 1,4 %).</small></div>
        <div class="fld"><label for="z-pw">Passwort für die Sicherung</label><input id="z-pw" type="password" data-z="pw" value="${esc(passwort())}" autocomplete="new-password"><small class="muted">Die Umsätze werden damit verschlüsselt im GitHub-Repo gesichert. So siehst du sie auf jedem Gerät, auf dem du dasselbe Passwort einträgst. Gut merken: Ohne Passwort lässt sich die Sicherung nicht öffnen.</small></div>
      </div>
      <div class="row-btns end"><button class="btn ghost sm" data-z="sync">${icon('refresh-cw')}<span>Jetzt sichern</span></button></div>
    </section>
    <dialog class="sheet" id="zdlg"><div class="sheet-in"></div></dialog>
  </main>`;
}
function dialog() {
  const b = Z.edit, n = naechte(b);
  return `<header><h2>${b.id ? 'Buchung bearbeiten' : 'Neue Buchung'}</h2><button class="icon-btn" data-z="zu" aria-label="Schließen">${icon('x')}</button></header>
  <div class="sheet-body"><div class="grid">
    <div class="fld"><label for="zb-an">Anreise</label><input id="zb-an" type="date" data-b="anreise" value="${esc(b.anreise)}"></div>
    <div class="fld"><label for="zb-ab">Abreise</label><input id="zb-ab" type="date" data-b="abreise" value="${esc(b.abreise)}"><small class="muted" id="zb-n">${n ? n + (n === 1 ? ' Nacht' : ' Nächte') : ''}</small></div>
    <div class="fld"><label for="zb-g">Gast</label><input id="zb-g" data-b="gast" value="${esc(b.gast)}" autocomplete="off"></div>
    <div class="fld"><label for="zb-k">Kanal</label><select id="zb-k" data-b="kanal">${Object.entries(KANAL).map(([k, v]) => `<option value="${k}"${b.kanal === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="fld"><label for="zb-br">Bruttobetrag (€)</label><input id="zb-br" type="number" step="0.01" min="0" inputmode="decimal" data-b="brutto" value="${b.brutto || ''}"></div>
    <div class="fld"><label for="zb-ko">Kommission (€)</label><input id="zb-ko" type="number" step="0.01" min="0" inputmode="decimal" data-b="kommission" value="${b.kommission || ''}"></div>
    <div class="fld"><label for="zb-ge">Servicegebühr für Zahlungen (€)</label><input id="zb-ge" type="number" step="0.01" min="0" inputmode="decimal" data-b="gebuehr" value="${b.gebuehr || ''}"><small class="muted" id="zb-net">Netto: ${eur(netto(b))}</small></div>
    <div class="fld full"><label for="zb-no">Notiz</label><input id="zb-no" data-b="notiz" value="${esc(b.notiz)}" placeholder="z. B. Buchungsnummer, Endreinigung …"></div>
  </div>
  <div class="row-btns end">${b.id ? `<button class="btn ghost sm danger" data-z="del">${icon('trash-2')}<span>Löschen</span></button>` : ''}<button class="btn" data-z="ok">${icon('check')}<span>Speichern</span></button></div></div>`;
}
function zeichne() {
  const alt = $('#umsatz'); if (!alt) return;
  const offen = $('#zdlg[open]') ? true : false, y = scrollY;
  alt.outerHTML = seite(); binde(); zeichneStatus();
  if (offen && Z.edit) { $('#zdlg .sheet-in').innerHTML = dialog(); $('#zdlg').showModal(); }
  scrollTo(0, y);
}
function oeffneDialog(b) {
  Z.edit = b; Z.kommAuto = !b.id || (b.kanal === 'booking' && r2(b.brutto * D.prozent / 100) === r2(b.kommission) && r2(b.brutto * D.gebuehrProzent / 100) === r2(b.gebuehr || 0));
  $('#zdlg .sheet-in').innerHTML = dialog(); $('#zdlg').showModal();
}

/* ---------- Bedienung ---------- */
function binde() {
  const m = $('#umsatz'), dlg = $('#zdlg');
  dlg.addEventListener('close', () => { Z.edit = null; });
  m.addEventListener('click', async e => {
    const b = e.target.closest('[data-z]'); if (!b || ['INPUT', 'SELECT', 'LABEL', 'OPTION'].includes(b.tagName)) return;
    switch (b.dataset.z) {
      case 'jahr': Z.jahr += +b.dataset.d; Z.monat = null; return zeichne();
      case 'monat': Z.monat = Z.monat === +b.dataset.m ? null : +b.dataset.m; zeichne(); return $('.z-liste, #umsatz .panel:nth-of-type(2) .muted')?.closest('.panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      case 'alle': Z.monat = null; return zeichne();
      case 'neu': { const an = Z.monat != null ? `${Z.jahr}-${String(Z.monat + 1).padStart(2, '0')}-01` : heute(); return oeffneDialog({ anreise: an, abreise: '', gast: '', kanal: 'booking', brutto: 0, kommission: 0, gebuehr: 0, notiz: '' }); }
      case 'edit': return oeffneDialog(structuredClone(D.buchungen.find(x => x.id === b.dataset.id)));
      case 'zu': return dlg.close();
      case 'ok': {
        const x = Z.edit; if (!x.anreise) return toast('Bitte das Anreisedatum eintragen.');
        if (x.abreise && x.abreise < x.anreise) return toast('Die Abreise liegt vor der Anreise.');
        x.brutto = r2(x.brutto); x.kommission = r2(x.kommission); x.gebuehr = r2(x.gebuehr);
        if (x.id) Object.assign(D.buchungen.find(y => y.id === x.id), x); else D.buchungen.push({ ...x, id: uid() });
        const j = +bezugDatum(x).slice(0, 4); if (j && j !== Z.jahr) { Z.jahr = j; Z.monat = null; }
        dlg.close(); sichern(); return zeichne();
      }
      case 'del': if (!b.classList.contains('armed')) { b.classList.add('armed'); b.querySelector('span').textContent = 'Wirklich löschen?'; return; }
        D.buchungen = D.buchungen.filter(y => y.id !== Z.edit.id); dlg.close(); sichern(); return zeichne();
      case 'csv': return csvExport();
      case 'sync': return syncJetzt(true);
    }
  });
  m.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('g[data-z=monat]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
  m.addEventListener('input', e => {
    const el = e.target, f = el.dataset.b;
    if (f && Z.edit) {
      const x = Z.edit;
      x[f] = el.type === 'number' ? +el.value || 0 : el.value;
      if (f === 'kommission' || f === 'gebuehr') Z.kommAuto = false;
      if (f === 'kommission') x.kommissionGeschaetzt = false;
      if ((f === 'brutto' || f === 'kanal') && Z.kommAuto) { const bk = x.kanal === 'booking'; x.kommission = bk ? r2(x.brutto * D.prozent / 100) : 0; x.gebuehr = bk ? r2(x.brutto * D.gebuehrProzent / 100) : 0; $('#zb-ko').value = x.kommission || ''; $('#zb-ge').value = x.gebuehr || ''; }
      const n = naechte(x); $('#zb-n').textContent = n ? n + (n === 1 ? ' Nacht' : ' Nächte') : ''; $('#zb-net').textContent = 'Netto: ' + eur(netto(x));
    }
    if (el.dataset.z === 'prozent') { D.prozent = Math.max(0, Math.min(50, zahl(el.value))); sichern(); }
    if (el.dataset.z === 'gprozent') { D.gebuehrProzent = Math.max(0, Math.min(10, zahl(el.value))); sichern(); }
  });
  m.addEventListener('change', async e => {
    const el = e.target, z = el.dataset.z;
    if (z === 'jahr-wahl') { Z.jahr = +el.value; Z.monat = null; return zeichne(); }
    if (z === 'bezug') { D.bezug = el.value; sichern(); return zeichne(); }
    if (z === 'pw') {
      const pw = el.value; ls.set('gm-umsatz-pw', pw || null);
      if (Z.remote && pw) { if (await uebernehmeRemote(Z.remote)) { toast('Sicherung geöffnet.'); zeichne(); planeSync(); } else toast('Mit diesem Passwort lässt sich die Sicherung nicht öffnen.'); }
      else if (pw) { if (!Z.geladen) await ladeOnline(); planeSync(); }
      return zeichneStatus();
    }
    if (z === 'import' && el.files[0]) {
      try { const r = await importiere(el.files[0]); Z.monat = null; zeichne(); toast(`${r.neu} neu, ${r.akt} aktualisiert${r.storno ? `, ${r.storno} als storniert erfasst` : ''}${r.stornoOffen ? `, ${r.stornoOffen} Stornos bitte manuell zuordnen` : ''}${r.andere ? `, ${r.andere} sonstige Zeilen übersprungen` : ''}.`); }
      catch (err) { console.error(err); toast(err.message || 'Die Datei ließ sich nicht lesen.'); }
      finally { el.value = ''; }
    }
  });
}

window.umsatzSeite = () => seite();
window.umsatzStart = () => { binde(); zeichneStatus(); if (!Z.geladen) ladeOnline(); };
/* Für Tests ohne Oberfläche */
window._umsatz = { csvZeilen, zahl, isoDatum, ordneSpalten, summe, importiere, verpacken, auspacken, daten: () => D };
}
