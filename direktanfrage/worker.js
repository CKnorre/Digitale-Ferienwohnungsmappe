/* Separater Cloudflare Worker für Landglück · Einrichtung in ANLEITUNG.md. */
const ORIGIN = 'https://cknorre.github.io';
const EMPFAENGER = 'fewolandglueck@gmx.de';
const BETREFF = 'Direktanfrage FeWo Landglück';
const BERLIN = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
const HEADERS = {
  'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store',
};
let kalenderCache, laufenderAbruf;

const antwort = (daten, status = 200) => Response.json(daten, { status, headers: HEADERS });
const datumGueltig = wert => typeof wert === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(wert) &&
  Number.isFinite(Date.parse(wert)) && new Date(wert).toISOString().slice(0, 10) === wert;
const iso = wert => wert.slice(0, 4) + '-' + wert.slice(4, 6) + '-' + wert.slice(6, 8);

async function begrenztLesen(body, max) {
  if (!body) return '';
  const leser = body.getReader(), dekoder = new TextDecoder('utf-8', { fatal: true });
  let text = '', bytes = 0;
  try {
    for (;;) {
      const { done, value } = await leser.read();
      if (done) return text + dekoder.decode();
      bytes += value.byteLength;
      if (bytes > max) throw new Error('Daten zu groß');
      text += dekoder.decode(value, { stream: true });
    }
  } catch (fehler) {
    await leser.cancel().catch(() => {});
    throw fehler;
  } finally { leser.releaseLock(); }
}

function belegteZeitraeume(text) {
  const zeilen = text.replace(/\r?\n[ \t]/g, '').trim().split(/\r?\n/);
  if (zeilen.shift()?.toUpperCase() !== 'BEGIN:VCALENDAR' || zeilen.pop()?.toUpperCase() !== 'END:VCALENDAR') throw new Error();
  const bereiche = [];
  let ereignis = null, alarm = false;
  for (const zeile of zeilen) {
    const [kopf, ...rest] = zeile.split(':');
    const feld = kopf.split(';', 1)[0].toUpperCase(), wert = rest.join(':');
    const marker = zeile.toUpperCase();
    if (marker === 'BEGIN:VEVENT') {
      if (ereignis) throw new Error();
      ereignis = {};
    } else if (marker === 'END:VEVENT') {
      if (!ereignis || alarm) throw new Error();
      if (ereignis.STATUS !== 'CANCELLED') {
        // Booking exportiert Aufenthalte als ganze Tage. Das Ende ist der Abreisetag.
        if (ereignis.wiederholung || !/^\d{8}$/.test(ereignis.DTSTART || '') ||
            !/^\d{8}$/.test(ereignis.DTEND || '')) throw new Error();
        const von = iso(ereignis.DTSTART), bis = iso(ereignis.DTEND);
        if (!datumGueltig(von) || !datumGueltig(bis) || von >= bis) throw new Error();
        bereiche.push({ von, bis });
      }
      ereignis = null;
    } else if (ereignis && marker === 'BEGIN:VALARM') alarm = true;
    else if (ereignis && marker === 'END:VALARM') alarm = false;
    else if (ereignis && !alarm) {
      if (feld === 'RRULE' || feld === 'RDATE' || feld === 'RECURRENCE-ID') ereignis.wiederholung = true;
      if (['DTSTART', 'DTEND', 'STATUS'].includes(feld)) ereignis[feld] = wert.toUpperCase();
    }
  }
  if (ereignis) throw new Error();
  const heute = BERLIN.format(new Date());
  return bereiche.filter(({ bis }) => bis > heute).map(({ von, bis }) => ({ von: von < heute ? heute : von, bis }));
}

async function kalenderHolen(env) {
  if (!env.BOOKING_ICAL_URL) return null;
  if (kalenderCache?.ablauf > Date.now()) return kalenderCache.daten;
  laufenderAbruf ||= (async () => {
    try {
      const quelle = new URL(env.BOOKING_ICAL_URL);
      if (quelle.protocol !== 'https:' || !quelle.hostname.endsWith('.booking.com') ||
          quelle.username || quelle.password || quelle.port) return null;
      const r = await fetch(quelle, { redirect: 'error', signal: AbortSignal.timeout(6000) });
      if (!r.ok) return null;
      const belegt = belegteZeitraeume(await begrenztLesen(r.body, 1024 * 1024));
      const daten = { belegt, geprueft: new Date().toISOString() };
      kalenderCache = { daten, ablauf: Date.now() + 300000 };
      return daten;
    } catch { return null; }
  })();
  try { return await laufenderAbruf; }
  finally { laufenderAbruf = null; }
}

const emailGueltig = wert => wert.length <= 254 && /^[^\s<>(),:;"\\@]+@[^\s<>(),:;"\\@]+\.[^\s<>(),:;"\\@]+$/u.test(wert);
const versandBereit = env => !!(env.MAIL && env.MAIL_VON && env.ANFRAGE_LIMIT);

async function anfrageSenden(req, env) {
  if (!versandBereit(env)) return antwort({ ok: false }, 503);
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type') || '')) return antwort({ ok: false }, 415);
  try {
    const ip = req.headers.get('CF-Connecting-IP') || 'unbekannt';
    const ergebnis = await env.ANFRAGE_LIMIT.limit({ key: 'anfrage:' + ip });
    if (!ergebnis.success) return antwort({ ok: false }, 429);
  } catch { return antwort({ ok: false }, 503); }

  let anfrage;
  try { anfrage = JSON.parse(await begrenztLesen(req.body, 8192)); }
  catch { return antwort({ ok: false }, 400); }
  if (!anfrage || typeof anfrage !== 'object') return antwort({ ok: false }, 400);
  const { anreise, abreise, personen, name, email, telefon = '', nachricht } = anfrage;
  if (!datumGueltig(anreise) || !datumGueltig(abreise) || anreise < BERLIN.format(new Date()) || anreise >= abreise ||
      typeof personen !== 'string' || !/^[1-9]\d?$/.test(personen) ||
      typeof name !== 'string' || !name.trim() || name.length > 100 || /[\r\n]/.test(name) ||
      typeof telefon !== 'string' || telefon.length > 40 || /[\r\n]/.test(telefon) ||
      typeof email !== 'string' || !emailGueltig(email) || typeof nachricht !== 'string' || nachricht.length > 1200) {
    return antwort({ ok: false }, 400);
  }

  try {
    await env.MAIL.send({
      from: env.MAIL_VON, to: EMPFAENGER, replyTo: email, subject: BETREFF,
      text: ['Anreise: ' + anreise, 'Abreise: ' + abreise, 'Personen: ' + personen,
        'Name: ' + name, 'E-Mail: ' + email,
        ...(telefon ? ['Telefon: ' + telefon] : []), '', nachricht].join('\n'),
    });
    return antwort({ ok: true });
  } catch { return antwort({ ok: false }, 502); }
}

export default {
  async fetch(req, env) {
    const pfad = new URL(req.url).pathname;
    const origin = req.headers.get('Origin');
    if (req.method === 'OPTIONS' && origin === ORIGIN && (pfad === '/kalender' || pfad === '/anfrage')) {
      return new Response(null, { status: 204, headers: HEADERS });
    }
    if (pfad === '/kalender' && req.method === 'GET') {
      return antwort({ ...(await kalenderHolen(env)), versand: versandBereit(env) });
    }
    if (pfad === '/anfrage' && req.method === 'POST') {
      if (origin !== ORIGIN) return antwort({ ok: false }, 403);
      return anfrageSenden(req, env);
    }
    return antwort({ ok: false }, 404);
  },
};
