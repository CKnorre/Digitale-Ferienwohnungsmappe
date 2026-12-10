/* Öffentliche Direktanfrage für Landglück. Kontaktdaten bleiben bis zum Versand im Formular. */
{
const EMPFAENGER = 'fewolandglueck@gmx.de';
const BETREFF = 'Direktanfrage FeWo Landglück';
const BERLIN = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
const isoTag = datum => datum.toISOString().slice(0, 10);
const utcDatum = (jahr, monat, tag = 1) => new Date(Date.UTC(jahr, monat, tag));
const text = (schluessel, werte) => esc(t('direkt.' + schluessel, werte));
const fussLink = (url, name) => /^https?:\/\//i.test(url || '') ? `<a href="${esc(url)}">${esc(t(name))}</a>` : '';

window.direktWorkerUrl = wert => {
  try {
    const url = new URL(String(wert || '').trim());
    if (url.protocol === 'https:' && url.hostname.endsWith('.workers.dev') && url.pathname === '/' &&
        !url.port && !url.search && !url.hash && !url.username && !url.password) return url.origin;
  } catch {}
  return '';
};

function formular() {
  const feld = (name, attribute, pflicht = true) => `<label class="fld"><span>${text(name)}</span><input name="${name}" ${attribute}${pflicht ? ' required' : ''}></label>`;
  return `<section class="panel direkt-panel" aria-labelledby="direkt-formtitel">
    <h2 id="direkt-formtitel">${text('formTitel')}</h2>
    <p><strong>${text('rabatt')}</strong></p>
    <p>${text('unverbindlich')}</p>
    <form class="direkt-form">
      <div class="direkt-felder">
        ${feld('anreise', 'type="date"')}${feld('abreise', 'type="date"')}
        ${feld('personen', 'type="number" min="1" max="99" inputmode="numeric"')}
        ${feld('name', 'autocomplete="name" maxlength="100"')}
      </div>
      ${feld('email', 'type="email" autocomplete="email" maxlength="254"')}
      ${feld('telefon', 'type="tel" autocomplete="tel" maxlength="40"', false)}
      <label class="fld"><span>${text('nachricht')}</span><textarea name="nachricht" rows="3" maxlength="1200"></textarea></label>
      <p class="muted small">${text('datennutzung')}</p>
      <div class="btns">
        <button class="btn" type="submit" value="auto">${icon('mail')}<span>${text('mailOeffnen')}</span></button>
        <button class="btn ghost" type="submit" value="mail" hidden>${text('mailOeffnen')}</button>
      </div>
      <p class="muted small direkt-formstatus" role="status"></p>
    </form>
  </section>`;
}

function kalenderBinden(box, heute) {
  const [jahr, monat] = heute.split('-').map(Number);
  let offset = 0, belegung = null;
  const [zurueck, weiter] = box.querySelectorAll('button');
  const gitter = box.querySelector('.direkt-kalendertage');
  const locale = S.texte[S.sprache]?._locale || S.sprache;
  const datumFormat = optionen => new Intl.DateTimeFormat(locale, { ...optionen, timeZone: 'UTC' });
  const wochentag = datumFormat({ weekday: 'short' });
  const monatFormat = datumFormat({ month: 'long', year: 'numeric' });
  const tagFormat = datumFormat({ dateStyle: 'full' });

  function zeichne() {
    const erster = utcDatum(jahr, monat - 1 + offset);
    const start = (erster.getUTCDay() + 6) % 7;
    const anzahl = utcDatum(jahr, monat + offset, 0).getUTCDate();
    zurueck.disabled = offset === 0;
    weiter.disabled = offset === 11;
    box.querySelector('h2').textContent = monatFormat.format(erster);
    const woche = Array.from({ length: 7 }, (_, i) =>
      `<span class="direkt-wochentag" aria-hidden="true">${esc(wochentag.format(utcDatum(2024, 0, i + 1)))}</span>`);
    const tage = Array.from({ length: anzahl }, (_, i) => {
      const datum = utcDatum(jahr, monat - 1 + offset, i + 1), tag = isoTag(datum);
      const zustand = tag < heute ? 'vergangen' : !belegung ? 'unbekannt' :
        belegung.some(({ von, bis }) => von <= tag && tag < bis) ? 'belegt' : 'frei';
      return `<time class="direkt-tag ${zustand}" datetime="${tag}" role="img" aria-label="${esc(tagFormat.format(datum))} · ${text(zustand)}">${i + 1}</time>`;
    });
    gitter.innerHTML = woche.join('') + '<span aria-hidden="true"></span>'.repeat(start) + tage.join('');
  }

  zurueck.onclick = () => { offset--; zeichne(); };
  weiter.onclick = () => { offset++; zeichne(); };
  zeichne();
  return daten => { belegung = daten; zeichne(); };
}

function mailLink(daten) {
  const zeilen = [
    'Direktanfrage FeWo Landglück', '',
    'Anreise: ' + daten.anreise, 'Abreise: ' + daten.abreise, 'Personen: ' + daten.personen,
    'Name: ' + daten.name, 'E-Mail: ' + daten.email,
    ...(daten.telefon ? ['Telefon: ' + daten.telefon] : []), '', daten.nachricht,
  ];
  return 'mailto:' + EMPFAENGER + '?subject=' + encodeURIComponent(BETREFF) + '&body=' + encodeURIComponent(zeilen.join('\r\n'));
}

window.direktAnsicht = (app, sprachenHtml, gastHash) => {
  const seitenLink = new URL(location.href);
  seitenLink.hash = 'direktanfrage';
  seitenLink.search = '';
  const worker = direktWorkerUrl(S.daten.einstellungen.direktWorkerUrl);
  const heute = BERLIN.format(new Date());
  app.innerHTML = `<header class="direkt-kopf">
    <a class="btn" href="${esc(gastHash)}">${icon('arrow-left')}<span>${text('zurMappe')}</span></a>
    ${sprachenHtml}
  </header>
  <main class="direkt-seite">
    <div class="direkt-einleitung">
      <p class="muted">FeWo Landglück</p><h1>${text('titel')}</h1>
      <div class="direkt-teilen">
        <button type="button" class="btn ghost">${icon(navigator.share ? 'share-2' : 'copy')}<span>${text(navigator.share ? 'teilen' : 'kopieren')}</span></button>
        <span class="muted small">${text('lesezeichen')}</span>
        <span class="muted small" role="status"></span>
        <input type="url" readonly hidden aria-label="${text('oeffentlicherLink')}" value="${esc(seitenLink.href)}">
      </div>
    </div>
    <div class="direkt-spalten">
      <section class="panel direkt-panel direkt-kalender" aria-label="${text('kalender')}">
        <div class="direkt-monat">
          <button type="button" class="icon-btn" aria-label="${text('vorher')}">${icon('chevron-left')}</button>
          <h2 aria-live="polite"></h2>
          <button type="button" class="icon-btn" aria-label="${text('nachher')}">${icon('chevron-right')}</button>
        </div>
        <div class="direkt-kalendertage"></div>
        <div class="direkt-legende" hidden>
          <span class="frei">${text('frei')}</span><span class="belegt">${text('belegt')}</span>
        </div>
        <p class="muted small direkt-kalenderstatus" role="status">${text(worker ? 'laden' : 'offline')}</p>
      </section>
      ${formular()}
    </div>
  </main>
  <footer class="foot">
    ${fussLink(S.daten.einstellungen.impressumUrl, 'gast.impressum')}
    ${fussLink(S.daten.einstellungen.datenschutzUrl, 'gast.datenschutz')}
  </footer>`;
  document.title = t('direkt.titel') + ' · FeWo Landglück';
  app.onclick = e => { const sprache = e.target.closest('[data-lang]'); if (sprache) setzeSprache(sprache.dataset.lang); };
  const teilen = app.querySelector('.direkt-teilen');
  teilen.querySelector('button').onclick = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: document.title, url: seitenLink.href });
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    try {
      await navigator.clipboard.writeText(seitenLink.href);
      teilen.querySelector('[role="status"]').textContent = t('direkt.kopiert');
    } catch {
      const feld = teilen.querySelector('input');
      feld.hidden = false;
      feld.select();
    }
  };
  const kalender = app.querySelector('.direkt-kalender'), form = app.querySelector('form');
  const zeichne = kalenderBinden(kalender, heute);
  const { anreise, abreise } = form.elements;
  const haupt = form.querySelector('button[value="auto"]'), alternative = form.querySelector('button[value="mail"]');
  const status = form.querySelector('.direkt-formstatus');
  let belegung = null, versand = false;
  anreise.min = abreise.min = heute;

  function pruefeZeitraum() {
    const von = anreise.value, bis = abreise.value;
    const fehler = von && bis && (bis <= von ? 'reihenfolge' :
      belegung?.some(s => von < s.bis && s.von < bis) ? 'zeitraumBelegt' : '');
    abreise.setCustomValidity(fehler ? t('direkt.' + fehler) : '');
  }

  form.oninput = pruefeZeitraum;
  form.onsubmit = async e => {
    e.preventDefault();
    pruefeZeitraum();
    if (!form.reportValidity() || haupt.disabled) return;
    const daten = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    if (!daten.name) { form.elements.name.focus(); status.textContent = t('direkt.nameFehlt'); return; }
    if (!versand || e.submitter === alternative) {
      location.href = mailLink(daten);
      status.textContent = t('direkt.mailHinweis');
      return;
    }

    haupt.disabled = alternative.disabled = true;
    status.textContent = t('direkt.sendet');
    try {
      const antwort = await fetch(worker + '/anfrage', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(daten), signal: AbortSignal.timeout(12000),
      });
      if (!antwort.ok) throw new Error();
      form.reset();
      alternative.hidden = true;
      status.textContent = t('direkt.gesendet');
    } catch {
      status.textContent = t('direkt.versandFehler');
      alternative.hidden = false;
    } finally {
      haupt.disabled = alternative.disabled = false;
    }
  };

  if (!worker) return;
  const kalenderstatus = kalender.querySelector('.direkt-kalenderstatus');
  fetch(worker + '/kalender', { signal: AbortSignal.timeout(8000) })
    .then(r => { if (!r.ok) throw new Error(); return r.json(); })
    .then(daten => {
      if (!kalender.isConnected) return;
      versand = daten.versand === true;
      haupt.querySelector('span').textContent = t('direkt.' + (versand ? 'senden' : 'mailOeffnen'));
      kalenderstatus.textContent = t('direkt.offline');
      if (!Array.isArray(daten.belegt) || !Number.isFinite(Date.parse(daten.geprueft))) return;
      belegung = daten.belegt;
      zeichne(belegung);
      pruefeZeitraum();
      kalender.querySelector('.direkt-legende').hidden = false;
      const zeit = new Intl.DateTimeFormat(S.texte[S.sprache]?._locale || S.sprache, {
        dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Berlin',
      }).format(new Date(daten.geprueft));
      kalenderstatus.textContent = t('direkt.stand', { zeit });
    })
    .catch(() => { kalenderstatus.textContent = t('direkt.offline'); });
};
}
