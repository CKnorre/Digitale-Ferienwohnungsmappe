/* Kern: Daten laden, Sprachen, Verschlüsselung, Navigation und die Gästeansicht */
{
const S = window.S = { daten: null, veroeffentlicht: null, entwurf: false, sprache: 'de', texte: {} };
const ls = window.ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
const $ = window.$ = (s, r = document) => r.querySelector(s);
const app = $('#app');

/* ---------- Sprachen ---------- */
window.t = (k, vars) => {
  let s = S.texte[S.sprache]?.[k] ?? S.texte[S.daten?.einstellungen?.standardSprache || 'de']?.[k] ?? S.texte.de?.[k] ?? k;
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.replaceAll('{' + a + '}', b);
  return s;
};
window.tx = v => {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  const std = S.daten?.einstellungen?.standardSprache || 'de';
  return v[S.sprache] || v[std] || Object.entries(v).find(([k, x]) => k[0] !== '_' && x)?.[1] || '';
};
/* Frisch hochgeladene Bilder sofort zeigen, bis GitHub Pages sie ausliefert */
window.bildUrl = p => (window.S?.vorschau || {})[p] || p;
window.sprachen = () => (S.daten?.einstellungen?.sprachen || ['de']).filter(c => S.texte[c]);
window.ladeSprachen = async codes => {
  await Promise.all([...new Set(['de', ...codes])].filter(c => !S.texte[c]).map(async c => {
    try { const r = await fetch(`i18n/${c}.json`, { cache: 'no-cache' }); if (r.ok) S.texte[c] = await r.json(); } catch {}
  }));
};
function waehleSprache() {
  const ok = sprachen(), gemerkt = ls.get('gm-sprache');
  const browser = (navigator.languages || [navigator.language || '']).map(l => l.slice(0, 2).toLowerCase());
  S.sprache = ok.includes(gemerkt) ? gemerkt : browser.find(l => ok.includes(l)) || S.daten.einstellungen.standardSprache || ok[0] || 'de';
  document.documentElement.lang = S.sprache;
}
window.setzeSprache = c => { S.sprache = c; ls.set('gm-sprache', c); document.documentElement.lang = c; render(); };

/* ---------- Sicherer Link: Inhalte mit AES-GCM verschlüsselt ---------- */
const b64e = by => { let s = ''; for (let i = 0; i < by.length; i += 0x8000) s += String.fromCharCode(...by.subarray(i, i + 0x8000)); return btoa(s); };
const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const schluessel = async tok => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tok)), 'AES-GCM', false, ['encrypt', 'decrypt']);
window.verschluesseln = async (tok, obj) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await schluessel(tok), new TextEncoder().encode(JSON.stringify(obj)));
  return { iv: b64e(iv), ct: b64e(new Uint8Array(ct)) };
};
window.entschluesseln = async (tok, g) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(g.iv) }, await schluessel(tok), b64d(g.ct))));
window.neuesToken = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
window.tokens = () => { try { return JSON.parse(ls.get('gm-tokens')) || {}; } catch { return {}; } };
window.setzeToken = (id, tok) => { const m = tokens(); if (tok) m[id] = tok; else delete m[id]; ls.set('gm-tokens', JSON.stringify(m)); };
window.heute = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/* Ein Gast-Link enthält einen eigenen Schlüssel, der den Hauptschlüssel der Unterkunft entschlüsselt (u.links). */
window.linkSchluessel = async (u, tok) => { for (const l of u.links || []) { try { return { mk: await entschluesseln(tok, l.k), bis: l.bis }; } catch {} } return null; };
/* Ersetzt gesperrte Platzhalter einer Unterkunft durch die entschlüsselten Widgets. Gibt true zurück, wenn es geklappt hat. */
window.oeffneGeheim = async (u, tok) => {
  if (!u.geheim || !tok) return false;
  try {
    const ws = await entschluesseln(tok, u.geheim), m = Object.fromEntries(ws.map(w => [w.id, w]));
    u.widgets = u.widgets.map(w => w.gesperrt && m[w.id] ? m[w.id] : w);
    delete u.geheim; return true;
  } catch { return false; }
};

/* ---------- Daten ---------- */
window.speichereEntwurf = () => {
  S.entwurf = JSON.stringify(S.daten) !== JSON.stringify(S.veroeffentlicht);
  ls.set('gm-entwurf', S.entwurf ? JSON.stringify(S.daten) : null);
};
async function ladeDaten() {
  let pub = null;
  try { const r = await fetch('data/daten.json', { cache: 'no-cache' }); if (r.ok) pub = await r.json(); } catch {}
  let ent = null; try { ent = JSON.parse(ls.get('gm-entwurf')); } catch {}
  if (!pub && !ent) throw new Error('keine Daten');
  if (pub) { const tk = tokens(); for (const u of pub.unterkuenfte || []) await oeffneGeheim(u, tk[u.id]); }
  S.veroeffentlicht = pub || ent;
  S.daten = structuredClone(ent || pub);
  S.daten.einstellungen ||= {}; S.daten.unterkuenfte ||= [];
  if (ent && pub) { const e = S.daten.einstellungen, l = e.sprachen ||= []; for (const c of pub.einstellungen?.sprachen || []) if (!l.includes(c)) l.push(c); } /* neue Sprachen aus der veröffentlichten Fassung übernehmen */
  S.entwurf = !!ent && JSON.stringify(S.daten) !== JSON.stringify(pub);
}

/* ---------- Hilfen ---------- */
window.toast = msg => {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; el.setAttribute('role', 'status');
  document.body.append(el); setTimeout(() => el.remove(), 3600);
};
window.kopiere = async text => {
  try { await navigator.clipboard.writeText(text); toast(t('ui.kopiert')); }
  catch { const ta = document.createElement('textarea'); ta.value = text; document.body.append(ta); ta.select(); try { document.execCommand('copy'); toast(t('ui.kopiert')); } catch {} ta.remove(); }
};
window.basisUrl = () => (S.daten.einstellungen.basisUrl || location.href.split('#')[0].replace(/index\.html$/, '')).replace(/\/?$/, '/');
window.gastUrl = (u, extra = '', qr = false) => basisUrl() + (qr ? '?src=qr' : '') + '#' + u.id + extra;
/* Aufrufstatistik (optional, Cloudflare Worker – siehe statistik/ANLEITUNG.md). Ohne Cookies; zählt nicht im Browser des Gastgebers. */
window.statUrl = p => { let b = (S.daten?.einstellungen?.statistikUrl || '').trim(); if (!b) return ''; if (!/^https?:\/\//i.test(b)) b = 'https://' + b; return b.replace(/\/?$/, '/') + p; };
window.zaehle = (u, art, w) => {
  const url = statUrl('hit'); if (!url || S.entwurf || ls.get('gm-gh-token')) return;
  try { fetch(url, { method: 'POST', body: JSON.stringify({ u: u.id, art, w }), keepalive: true }).catch(() => {}); } catch {}
};
document.addEventListener('click', e => { const c = e.target.closest('[data-copy]'); if (c) kopiere(c.dataset.copy); });

/* ---------- Gästeansicht ---------- */
const sprachWahl = () => sprachen().length > 1 ? `<nav class="langs" aria-label="${t('ui.sprache')}">${sprachen().map(c =>
  `<button class="lang${c === S.sprache ? ' on' : ''}" data-lang="${c}" aria-pressed="${c === S.sprache}" title="${esc(S.texte[c]._name)}" aria-label="${esc(S.texte[c]._name)}">${flagge(c)}<span>${c.toUpperCase()}</span></button>`).join('')}</nav>` : '';
window.flagge = c => { const f = S.texte[c]?._flagge; return f ? `<svg class="flag" viewBox="${f.vb || '0 0 3 2'}" preserveAspectRatio="none" aria-hidden="true">${f.svg}</svg>` : ''; };

async function gast(u0, tok, wid) {
  const u = structuredClone(u0);
  let sicher = false, ungueltig = '';
  if (tok) {
    const r = await linkSchluessel(u, tok);
    if (!r) ungueltig = 'gast.linkUngueltig';
    else if (r.bis < heute()) ungueltig = 'gast.linkAbgelaufen';
    else sicher = u.geheim ? await oeffneGeheim(u, r.mk) : true;
  }
  const ws = (u.widgets || []).filter(w => TYP[w.typ] && !w.gesperrt && (sicher ? sichtbar(w).link : sichtbar(w).qr));
  { const art = tok ? 'link' : /[?&]src=qr\b/.test(location.search) ? 'qr' : 'direkt', k = 'gm-z-' + u.id + '-' + art; /* einmal je Besuch zählen */
    try { if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); zaehle(u, art); } } catch {} }
  const wl = ws.find(w => w.typ === 'wlan'), ci = ws.find(w => w.typ === 'checkin'), we = ws.find(w => w.typ === 'wetter');
  const glance = [
    wl && wl.daten?.netz ? `<button class="glance-card" data-w="${wl.id}">${icon('wifi')}<span>${t('gast.netz')}</span><b>${esc(wl.daten.netz)}</b>${wl.daten.passwort ? `<small class="mono">${esc(wl.daten.passwort)}</small>` : ''}</button>` : '',
    ci && ci.daten?.checkout ? `<button class="glance-card" data-w="${ci.id}">${icon('log-out')}<span>${t('gast.checkout')}</span><b>${esc(t('gast.bis', { zeit: ci.daten.checkout }))}</b>${ci.daten.checkinVon ? `<small>${t('gast.checkin')} ${esc(t('gast.ab', { zeit: ci.daten.checkinVon }))}</small>` : ''}</button>` : '',
    we ? `<button class="glance-card" data-w="${we.id}" id="mini-wetter">${icon('cloud-sun')}<span>${esc(widgetTitel(we))}</span><b>…</b></button>` : '',
  ].filter(Boolean).join('');
  const e = S.daten.einstellungen;
  app.innerHTML = `
  ${S.entwurf ? `<div class="banner">${icon('info')}<span>${t('gast.entwurf')}</span><a href="#verwaltung">${t('gast.zurVerwaltung')}</a></div>` : ''}
  ${ungueltig ? `<div class="banner warn">${icon('lock')}<span>${t(ungueltig)}</span></div>` : ''}
  <header class="hero">
    ${u.bild ? `<img class="hero-img" src="${esc(bildUrl(u.bild))}" alt="">` : ''}
    <div class="hero-top">${sicher && tok ? `<span class="badge">${icon('lock')}${t('gast.sicher')}</span>` : ''}${sprachWahl()}</div>
    <div class="hero-txt">
      <p class="eyebrow">${t('gast.willkommen')}</p>
      <h1>${esc(u.name)}</h1>
      <p class="addr">${icon('map-pin')}<span>${esc(u.adresse)}</span></p>
    </div>
  </header>
  <main class="guest">
    ${tx(u.begruessung) ? `<section class="greet">${par(tx(u.begruessung))}${u.gastgeber ? `<p class="sig">${esc(u.gastgeber)}</p>` : ''}</section>` : ''}
    ${glance ? `<section><h2>${t('gast.aufEinenBlick')}</h2><div class="glance">${glance}</div></section>` : ''}
    <section><h2>${t('gast.alleInfos')}</h2>
      ${ws.length ? '' : `<p class="muted">${t('gast.leer')}</p>`}
      <div class="tiles">
        <a class="tile direkt-link" href="#direktanfrage">${icon('calendar-days')}<span>${esc(t('direkt.titel'))}</span></a>
        ${ws.map(w => `<button class="tile" data-w="${w.id}"${w.daten?.farbe && w.typ === 'pdf' ? ` style="--ic:${esc(w.daten.farbe)}"` : ''}>${icon(widgetIcon(w))}<span>${esc(widgetTitel(w))}</span></button>`).join('')}
      </div>
    </section>
  </main>
  <footer class="foot">
    ${e.impressumUrl ? `<a href="${esc(e.impressumUrl)}" target="_blank" rel="noopener">${t('gast.impressum')}</a>` : ''}
    ${e.datenschutzUrl ? `<a href="${esc(e.datenschutzUrl)}" target="_blank" rel="noopener">${t('gast.datenschutz')}</a>` : ''}
    <span>${esc(u.name)} · ${t('app.titel')}</span>
  </footer>
  <dialog class="sheet" id="sheet"><div class="sheet-in"><header><span class="sheet-ic"></span><h2></h2><button class="icon-btn" data-close aria-label="${t('ui.schliessen')}">${icon('x')}</button></header><div class="sheet-body"></div></div></dialog>`;
  document.title = `${u.name} · ${t('app.titel')}`;
  app.onclick = ev => {
    const l = ev.target.closest('[data-lang]'); if (l) return setzeSprache(l.dataset.lang);
    const b = ev.target.closest('[data-w]'); if (b) oeffne(u, ws.find(w => w.id === b.dataset.w));
    const um = ev.target.closest('[data-umfrage]');
    if (um) { const body = $('#sheet .sheet-body'); body.querySelector('.umfrage').hidden = true; body.querySelector('.u-' + um.dataset.umfrage).hidden = false; }
    if (ev.target.closest('[data-close]') || ev.target.id === 'sheet') $('#sheet').close();
  };
  const mini = $('#mini-wetter');
  if (mini) { const tmp = document.createElement('div'); tmp.dataset.lat = u.lat || ''; tmp.dataset.lon = u.lon || '';
    ladeWetter(tmp).then(r => { if (!mini.isConnected) return; mini.querySelector('b').textContent = r ? `${r.temp}° · ${r.text}` : '–'; if (r) mini.querySelector('svg').outerHTML = icon(r.icon); }); }
  const direkt = wid && ws.find(w => w.id === wid); if (direkt) oeffne(u, direkt);
}
function oeffne(u, w) {
  if (!w) return;
  const d = $('#sheet');
  d.querySelector('h2').textContent = widgetTitel(w);
  d.querySelector('.sheet-ic').innerHTML = icon(widgetIcon(w));
  d.querySelector('.sheet-body').innerHTML = widgetInhalt(w, u);
  zaehle(u, 'widget', w.id);
  d.showModal(); document.activeElement?.blur(); d.querySelector('.sheet-body').scrollTop = 0;
  const we = d.querySelector('.wetter'); if (we) ladeWetter(we);
}

/* ---------- Navigation: #unterkunft, #unterkunft--k<token>, #unterkunft--w-<widget>, #verwaltung … ---------- */
window.teileHash = h => { const [id, ...rest] = h.split('--'); return { id, tok: rest.find(p => p[0] === 'k')?.slice(1), wid: rest.find(p => p.startsWith('w-'))?.slice(2) }; };
window.render = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  const us = S.daten.unterkuenfte;
  if (!$('#sheet[open]') && !$('dialog[open]')) window.scrollTo(0, 0);
  document.body.className = '';
  if (h === 'direktanfrage') return direktAnsicht(app, sprachWahl(), us[0] ? '#' + encodeURIComponent(us[0].id) : '#');
  if (h === 'verwaltung' || h === 'einstellungen' || h === 'umsatz' || h.startsWith('bearbeiten-') || h.startsWith('qr-')) { document.body.className = 'is-admin'; return admin(h); }
  const { id, tok, wid } = teileHash(h);
  const u = us.find(x => x.id === id) || (!h || us.length === 1 ? us[0] : null);
  if (!u) { app.innerHTML = `<div class="msg"><p>${t('gast.nichtGefunden')}</p></div>`; return; }
  gast(u, tok, wid);
};
addEventListener('hashchange', render);

(async () => {
  try {
    await ladeDaten();
    await ladeSprachen(S.daten.einstellungen.sprachen || ['de']);
    waehleSprache();
    render();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="msg"><p>Die Gästemappe konnte nicht geladen werden. / The guest book could not be loaded.</p></div>`;
  }
})();
}
