/* Verwaltung: Unterkünfte, Widgets, Gäste-Links, Einstellungen, QR-Codes und Veröffentlichen */
{
const app = $('#app');
const A = { inhalt: null, wlanQr: false, edit: null, link: null, radius: 15 };
const clone = o => structuredClone(o);
const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '') || 'unterkunft';
const RESERVIERT = ['verwaltung', 'einstellungen', 'direktanfrage', 'umsatz'];
const uid = () => Math.random().toString(36).slice(2, 9);
const std = () => S.daten.einstellungen.standardSprache || 'de';
const tr = (v, l) => v && typeof v === 'object' ? (v[l] || '') : (l === std() ? (v || '') : '');
const istGeheim = w => sichtbar(w).link && !sichtbar(w).qr;
const getP = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
function setP(o, p, v, trans) {
  const ks = p.split('.'), last = ks.pop();
  const ziel = ks.reduce((a, k, i) => a[k] ??= (/^\d+$/.test(ks[i + 1] ?? last) ? [] : {}), o);
  if (trans) { let cur = ziel[last]; if (!cur || typeof cur !== 'object') cur = cur ? { [std()]: cur } : {}; if (v) cur[A.inhalt] = v; else delete cur[A.inhalt];
    if (A.inhalt !== std()) { const m = new Set(cur._m || []); v ? m.add(A.inhalt) : m.delete(A.inhalt); if (m.size) cur._m = [...m]; else delete cur._m; } /* von Hand übersetzt: nicht mehr automatisch überschreiben */
    ziel[last] = cur; }
  else ziel[last] = v;
}
const geaendert = () => { speichereEntwurf(); status(); };
const ghBereit = () => { const g = S.daten.einstellungen.github || {}; return g.owner && g.repo && ls.get('gm-gh-token'); };
const aktiveLinks = u => (u.links || []).filter(l => l.bis >= heute());
const datum = iso => new Date(iso + 'T12:00').toLocaleDateString(t('_locale'), { day: 'numeric', month: 'long', year: 'numeric' });

/* ---------- Automatische Übersetzung (kostenlose Web-Übersetzung, ohne Schlüssel) ---------- */
const UCACHE = new Map();
async function uebersetzeText(text, nach) {
  const von = std(), key = von + nach + text; if (UCACHE.has(key)) return UCACHE.get(key);
  let out = '';
  try { const j = await (await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${von}&tl=${nach}&dt=t&q=${encodeURIComponent(text)}`)).json(); out = j[0].map(x => x[0]).join(''); }
  catch { const j = await (await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${von}|${nach}`)).json(); out = j.responseData?.translatedText || ''; }
  if (!out) throw new Error('leer');
  UCACHE.set(key, out); return out;
}
async function uebersetzeHtml(html, nach) {
  const d = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html'), w = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT), nodes = [];
  while (w.nextNode()) if (w.currentNode.nodeValue.trim()) nodes.push(w.currentNode);
  for (const n of nodes) { const lead = n.nodeValue.match(/^\s*/)[0], trail = n.nodeValue.match(/\s*$/)[0]; n.nodeValue = lead + await uebersetzeText(n.nodeValue.trim(), nach) + trail; }
  return d.body.firstChild.innerHTML;
}
const istTr = o => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length && Object.keys(o).every(k => k[0] === '_' || /^[a-z]{2,3}(-[a-z]{2})?$/.test(k));
/* Geht alle übersetzbaren Texte durch und füllt fehlende oder veraltete Sprachen. Von Hand übersetzte Sprachen (_m) bleiben unberührt. */
window.autoUebersetzen = async (wurzel, fortschritt) => {
  if (S.daten.einstellungen.autoUebersetzen === false) return 0;
  const ziele = sprachen().filter(c => c !== std()), jobs = [], alle = [];
  const geh = o => { if (!o || typeof o !== 'object') return; if (istTr(o)) { const q = o[std()]; if (typeof q !== 'string' || !q.trim()) return; alle.push([o, q]);
      for (const c of ziele) if (!(o._m || []).includes(c) && (!o[c] || (o._q !== undefined && o._q !== q))) jobs.push([o, c, q]); return; }
    for (const v of Object.values(o)) geh(v); };
  geh(wurzel);
  let n = 0, fehler = 0;
  for (const [o, c, q] of jobs) {
    try { o[c] = /<[a-z][\s\S]*>/i.test(q) ? sauber(await uebersetzeHtml(q, c)) : await uebersetzeText(q, c); n++; } catch { fehler++; }
    fortschritt?.(n, jobs.length);
  }
  for (const [o, q] of alle) if (ziele.every(c => o[c])) o._q = q;
  if (fehler) toast(t('admin.uebersetzFehler', { n: fehler }));
  return n;
};

/* ---------- Kopf mit Veröffentlichen ---------- */
function kopf(titel, zurueck) {
  return `<header class="adm-head">
    <div class="adm-bar">
      ${zurueck ? `<a class="icon-btn" href="#verwaltung" aria-label="${t('admin.zurueck')}">${icon('arrow-left')}</a>` : `<span class="brand">${icon('house')}</span>`}
      <h1>${esc(titel)}</h1>
      <nav class="adm-nav"><a href="#verwaltung">${t('admin.unterkuenfte')}</a><a href="#umsatz">${t('admin.umsatz')}</a><a href="#einstellungen">${t('admin.einstellungen')}</a>
      ${sprachen().length > 1 ? `<select class="ui-lang" aria-label="${t('ui.sprache')}">${sprachen().map(c => `<option value="${c}"${c === S.sprache ? ' selected' : ''}>${esc(S.texte[c]._name)}</option>`).join('')}</select>` : ''}</nav>
    </div>
    <div class="pub">
      <span class="pill" id="status"></span>
      <button class="btn" data-a="publish">${icon('upload')}<span>${t('admin.veroeffentlichen')}</span></button>
      <details class="more"><summary class="btn ghost">${icon('save')}<span>${t('admin.datei')}</span></summary><div class="menu">
        <button data-a="download">${icon('download')}<span>${t('admin.herunterladen')}</span></button>
        <button data-a="kopieren">${icon('copy')}<span>${t('admin.jsonKopieren')}</span></button>
        <label>${icon('upload')}<span>${t('admin.importieren')}</span><input type="file" accept=".json,application/json" data-a="import" hidden></label>
        <button data-a="verwerfen">${icon('trash-2')}<span>${t('admin.verwerfen')}</span></button>
      </div></details>
    </div>
  </header>`;
}
function status() {
  const el = $('#status'); if (!el) return;
  el.className = 'pill ' + (S.entwurf ? 'warn' : 'ok');
  el.textContent = S.entwurf ? t('admin.entwurf') : t('admin.aktuell');
  el.title = S.entwurf ? t('admin.entwurfText') : '';
}

/* ---------- Übersicht ---------- */
/* Statistik der letzten 30 Tage nachladen (nach dem Rendern der Übersicht) */
async function ladeStatistik() {
  for (const el of document.querySelectorAll('.ustat[data-stat]')) {
    const u = S.daten.unterkuenfte.find(x => x.id === el.dataset.stat), url = statUrl('stats'); if (!u || !url || !el.querySelector('.ustat-z')) continue;
    try {
      const r = await fetch(url + '?tage=30&u=' + encodeURIComponent(u.id), { cache: 'no-store' }); if (!r.ok) throw 0;
      const d = await r.json(), b = el.querySelectorAll('.ustat-z b');
      b[0].textContent = d.summe.qr; b[1].textContent = d.summe.link; b[2].textContent = d.summe.widget;
      const top = Object.entries(d.widgets).sort((a, c) => c[1] - a[1]).slice(0, 3).map(([id, n]) => { const w = u.widgets.find(x => x.id === id); return w ? `${widgetTitel(w)} (${n})` : ''; }).filter(Boolean);
      el.querySelector('.ustat-top').textContent = [t('admin.statDirekt', { n: d.summe.direkt }), top.length ? t('admin.statTop', { liste: top.join(', ') }) : ''].filter(Boolean).join(' · ');
    } catch { el.querySelector('.ustat-top').textContent = t('admin.statFehler'); }
  }
}
function uebersicht() {
  setTimeout(ladeStatistik);
  const us = S.daten.unterkuenfte;
  const aktiv = us.reduce((n, u) => n + (u.widgets || []).filter(w => sichtbar(w).qr || sichtbar(w).link).length, 0);
  const links = us.reduce((n, u) => n + aktiveLinks(u).length, 0);
  return `${kopf(t('admin.titel'))}<main class="adm">
    <div class="stats">
      <div class="stat">${icon('house')}<span>${t('admin.unterkuenfte')}</span><b>${us.length}</b></div>
      <div class="stat">${icon('layout-grid')}<span>${t('admin.widgetsAktiv')}</span><b>${aktiv}</b></div>
      <div class="stat">${icon('shield')}<span>${t('admin.sichereLinks')}</span><b>${links}</b></div>
      <div class="stat">${icon('languages')}<span>${t('admin.sprachen')}</span><b>${sprachen().map(c => c.toUpperCase()).join(' · ')}</b></div>
    </div>
    <div class="cards">${us.map(u => `<article class="ucard">
      <div class="ucard-img">${u.bild ? `<img src="${esc(bildUrl(u.bild))}" alt="">` : icon('house', 'xl')}
        <a class="icon-btn on-img" href="#bearbeiten-${esc(u.id)}" aria-label="${t('admin.einstellungen')}">${icon('settings')}</a>
        <div><h2>${esc(u.name)}</h2><p>${icon('map-pin')}${esc(u.adresse)}</p></div></div>
      <p class="${tx(u.beschreibung) ? '' : 'muted'}">${esc(tx(u.beschreibung) || t('admin.keineBeschreibung'))}</p>
      <div class="ubtns">
        <a class="sq" href="#${esc(u.id)}">${icon('eye')}<span>${t('admin.ansehen')}</span></a>
        <a class="sq" href="#qr-${esc(u.id)}">${icon('qr-code')}<span>${t('admin.qr')}</span></a>
        <button class="sq" data-a="links" data-u="${esc(u.id)}">${icon('link')}<span>${t('admin.linkKurz')}</span></button>
      </div>
      <div class="ustat" data-stat="${esc(u.id)}"><p class="lbl">${t('admin.stat30')}</p>${S.daten.einstellungen.statistikUrl
        ? `<div class="ustat-z"><div><b>–</b><span>${t('admin.statQr')}</span></div><div><b>–</b><span>${t('admin.statLink')}</span></div><div><b>–</b><span>${t('admin.statWidget')}</span></div></div><p class="ustat-top muted"></p>`
        : `<a class="muted" href="#einstellungen">${t('admin.statEinrichten')}</a>`}</div>
      <a class="btn wide" href="#bearbeiten-${esc(u.id)}">${icon('layout-grid')}<span>${t('admin.widgets')}</span></a>
    </article>`).join('')}
    <button class="ucard add" data-a="neu"><span class="plus">${icon('plus')}</span><b>${t('admin.neueUnterkunft')}</b><span class="muted">${t('admin.neueUnterkunftText')}</span></button></div>
    <dialog class="sheet" id="ldlg"><div class="sheet-in"></div></dialog>
  </main>`;
}

/* ---------- Gäste-Links (öffentlich + sicher mit Ablaufdatum) ---------- */
function linksInhalt() {
  const u = S.daten.unterkuenfte.find(x => x.id === A.link.id), pub = gastUrl(u), L = A.link;
  const share = url => `<div class="share">
    <a class="sq" href="https://wa.me/?text=${encodeURIComponent(u.name + ': ' + url)}" target="_blank" rel="noopener">${icon('message-circle')}<span>WhatsApp</span></a>
    <a class="sq" href="mailto:?subject=${encodeURIComponent(u.name)}&body=${encodeURIComponent(url)}">${icon('mail')}<span>${t('feld.email')}</span></a>
    <button class="sq" data-copy="${esc(url)}">${icon('copy')}<span>${t('ui.kopieren')}</span></button></div>`;
  const akt = aktiveLinks(u)[0];
  return `<header><span class="sheet-ic">${icon('lock')}</span><h2>${t('admin.linksTitel')}</h2><button class="icon-btn" data-a="dlg-zu" aria-label="${t('ui.schliessen')}">${icon('x')}</button></header>
  <div class="sheet-body">
    <section class="box blue"><h3>${icon('link')} ${t('admin.linkOeffentlich')}</h3><p class="small muted">${t('admin.linkOeffentlichText')}</p>${share(pub)}</section>
    ${L.neu ? `<section class="box green"><h3>${icon('shield')} ${t('admin.linkNeu', { datum: datum(L.bis) })}</h3><p class="mono small url">${esc(L.neu)}</p>${share(L.neu)}<p class="small muted">${t(L.veroeffentlicht ? 'admin.linkAktiv' : 'admin.linkErstNachVeroeff')}</p></section>`
      : akt ? `<section class="box"><p class="small">${icon('shield')} ${t('admin.linkBesteht', { datum: datum(akt.bis) })}</p></section>` : ''}
    <section class="box grey"><h3>${icon('info')} ${t('admin.sicherWas')}</h3><p class="small">${t('admin.sicherWasText')}</p></section>
    <span class="lbl">${t('admin.gueltigkeit')}</span>
    <div class="days-pick">${[3, 7, 14].map(n => `<button class="pick${L.tage === n ? ' on' : ''}" data-a="tage" data-n="${n}"><b>${n}</b><small>${t('admin.tage', { n })}</small></button>`).join('')}</div>
    <input type="number" min="1" max="30" value="${L.tage}" data-a="tage-x" aria-label="${t('admin.gueltigkeit')}"><small class="muted">${t('admin.max30')}</small>
  </div>
  <footer class="sheet-foot"><button class="btn ghost" data-a="dlg-zu">${t('admin.abbrechen')}</button><button class="btn" data-a="link-neu">${icon('plus')}<span>${t('admin.linkErzeugen')}</span></button></footer>`;
}
const zeigeLinks = () => { const d = $('#ldlg'); d.querySelector('.sheet-in').innerHTML = linksInhalt(); if (!d.open) d.showModal(); };
async function linkErzeugen() {
  const u = S.daten.unterkuenfte.find(x => x.id === A.link.id);
  let mk = tokens()[u.id]; if (!mk) { mk = neuesToken(); setzeToken(u.id, mk); }
  const lt = neuesToken(), bis = heute(Math.min(30, Math.max(1, A.link.tage)));
  u.links = [{ id: uid(), bis, k: await verschluesseln(lt, mk) }]; /* ein neuer Link ersetzt den vorherigen */
  geaendert();
  A.link.neu = gastUrl(u, '--k' + lt); A.link.bis = bis; A.link.veroeffentlicht = false;
  if (ghBereit()) A.link.veroeffentlicht = await veroeffentlichen(true);
  zeigeLinks();
}

/* ---------- Formularfelder ---------- */
/* Fotos (mehrere) für ein Widget oder einen Listeneintrag; p = Pfad im Widget, z. B. daten.fotos oder daten.orte.2.fotos */
function fotoFeld(p, arr, lbl, hinweis) {
  return `<div class="fld full"><span class="lbl">${esc(lbl)}</span><div class="fotos-adm">${(arr || []).map((f, i) => `<figure><img src="${esc(bildUrl(f))}" alt=""><button type="button" class="icon-btn sm" data-a="foto-weg" data-k="${p}" data-n="${i}" aria-label="${t('admin.loeschen')}" title="${t('admin.loeschen')}">${icon('x')}</button></figure>`).join('')}<label class="foto-neu">${icon('image-up')}<span>${t('admin.fotosHinzu')}</span><input type="file" accept="image/*" multiple data-a="fotos" data-k="${p}" hidden></label></div>${hinweis ? `<small class="muted">${esc(hinweis)}</small>` : ''}</div>`;
}
function feld(f, basis, wert, ph = '', lblX) {
  const p = (basis ? basis + '.' : '') + f.n, lbl = (lblX || t('feld.' + f.n)) + (f.pflicht ? ' *' : ''), id = 'f-' + p.replace(/\./g, '-');
  const trans = ['ttext', 'tarea', 'rich'].includes(f.t);
  const v = trans ? tr(wert, A.inhalt) : (wert ?? '');
  const phStd = t('ph.' + f.n); const phTr = (trans && A.inhalt !== std() ? tr(wert, std()) : '') || ph || (phStd.startsWith('ph.') ? '' : phStd);
  const lab = `<label for="${id}">${esc(lbl)}${trans && sprachen().length > 1 ? ` <small class="lc">${A.inhalt.toUpperCase()}</small>` : ''}</label>`;
  const max = f.max ? ` maxlength="${f.max}"` : '';
  switch (f.t) {
    case 'hint': return feldHinweis(f.n);
    case 'fotos': return fotoFeld(p, wert, lbl);
    case 'tarea': return `<div class="fld full">${lab}<textarea id="${id}" rows="3" data-k="${p}" data-tr="1"${max} placeholder="${esc(phTr)}">${esc(v)}</textarea>${f.max ? `<small class="muted">${t('admin.maxZeichen', { n: f.max })}</small>` : ''}</div>`;
    case 'select': return `<div class="fld">${lab}<select id="${id}" data-k="${p}">${f.optionen.map(o => `<option value="${o}"${o === v ? ' selected' : ''}>${esc(f.roh ? o : t('opt.' + f.n + '.' + (o || 'leer')))}</option>`).join('')}</select></div>`;
    case 'check': { const h = t('chk.' + f.n); return `<div class="fld full"><label class="chk"><input type="checkbox" data-k="${p}"${v ? ' checked' : ''}><span><b>${esc(lbl)}</b>${h.startsWith('chk.') ? '' : `<small>${esc(h)}</small>`}</span></label></div>`; }
    case 'hex': return `<div class="fld">${lab}<div class="inline"><input type="color" id="${id}" data-k="${p}" value="${esc(v || '#888888')}"><input data-k="${p}" value="${esc(v)}" aria-label="${esc(lbl)}" maxlength="7"></div></div>`;
    case 'icon': return `<div class="fld full"><span class="lbl">${esc(lbl)}</span><div class="icons-box">${f.std ? `<p class="ig">${t('admin.iconStandard')}</p><div class="icons"><label class="ico${!v ? ' on' : ''}" title="${t('admin.iconStandard')}"><input type="radio" name="${id}" value="" data-k="${p}"${!v ? ' checked' : ''}>${icon(f.std)}</label></div>` : ''}${Object.entries(ICON_GRUPPEN).map(([g, l]) => `<p class="ig ig-${g}">${t('icons.' + g)}</p><div class="icons ig-${g}">${l.map(o => {
      const key = 'icon.' + o, name = t(key), title = esc(name === key ? o : name);
      return `<label class="ico${o === v ? ' on' : ''}" title="${title}"><input type="radio" name="${id}" value="${o}" data-k="${p}" aria-label="${title}"${o === v ? ' checked' : ''}>${icon(o)}</label>`;
    }).join('')}</div>`).join('')}</div></div>`;
    case 'rich': return `<div class="fld full">${lab}<div class="rt-bar" role="toolbar">
      <select data-a="rt-block" aria-label="${t('rt.format')}"><option value="p">${t('rt.normal')}</option><option value="h3">${t('rt.titel')}</option><option value="h4">${t('rt.untertitel')}</option></select>
      ${[['bold', 'bold'], ['italic', 'italic'], ['underline', 'underline'], ['strikeThrough', 'strikethrough'], ['insertOrderedList', 'list-ordered'], ['insertUnorderedList', 'list'], ['removeFormat', 'remove-formatting']].map(([c, i]) => `<button type="button" class="icon-btn sm" data-a="rt" data-cmd="${c}" aria-label="${t('rt.' + c)}" title="${t('rt.' + c)}">${icon(i)}</button>`).join('')}
      <label class="icon-btn sm" title="${t('rt.farbe')}">${icon('palette')}<input type="color" data-a="rt-farbe" class="hidden-color" aria-label="${t('rt.farbe')}"></label>
      <span class="rt-link"><input type="url" placeholder="https://…" aria-label="${t('rt.link')}"><button type="button" class="icon-btn sm" data-a="rt-link" aria-label="${t('rt.link')}" title="${t('rt.link')}">${icon('link')}</button></span></div>
      <div class="rt" id="${id}" contenteditable="true" data-k="${p}" data-rich="1" data-ph="${esc(phTr || t('ph.inhalt'))}">${sauber(v)}</div><small class="muted">${t('rt.hinweis')}</small></div>`;
    case 'file': { const daten = String(v).startsWith('data:'); return `<div class="fld full">${lab}<div class="file">${v && f.accept?.startsWith('image') ? `<img src="${esc(bildUrl(v))}" alt="">` : ''}
      <input id="${id}" data-k="${p}" value="${esc(daten ? '' : v)}" placeholder="${esc(daten ? t('admin.dateiEingebettet') : 'dateien/…')}">
      <label class="btn ghost sm">${icon('upload')}<span>${t('admin.hochladen')}</span><input type="file" accept="${f.accept}" data-a="upload" data-k="${p}" hidden></label>
      ${v ? `<button class="icon-btn" data-a="file-weg" data-k="${p}" aria-label="${t('admin.loeschen')}">${icon('x')}</button>` : ''}</div><small class="muted">${ghBereit() ? t('admin.uploadGh') : t('admin.uploadLokal')}</small></div>`; }
    case 'geo': { const o = getP(A.edit?.w || {}, basis) || {};
      return `<div class="fld"><label for="${id}-lat">${t('feld.lat')}</label><input id="${id}-lat" data-k="${basis}.lat" inputmode="decimal" value="${esc(o.lat ?? '')}"></div>
      <div class="fld"><label for="${id}-lon">${t('feld.lon')}</label><input id="${id}-lon" data-k="${basis}.lon" inputmode="decimal" value="${esc(o.lon ?? '')}"></div>
      <div class="full row-btns"><button class="btn ghost sm" data-a="geo">${icon('map-pin')}<span>${t('admin.ausAdresse')}</span></button><small class="muted">${t('admin.geoHinweis')}</small></div>`; }
    case 'group': return `<details class="fld full grp"${leer(wert) ? '' : ' open'}><summary>${esc(lbl)}</summary><div class="grid">${f.felder.map(sf => feld(sf, p, wert?.[sf.n])).join('')}</div></details>`;
    case 'rules': return regelFeld(p, wert || []);
    case 'list': {
      const arr = wert || [];
      return `<div class="fld full list"><span class="lbl">${esc(lbl)}</span>${arr.map((it, i) => `<div class="li">
        <div class="li-f">${f.felder.map(sf => feld(sf, p + '.' + i, it[sf.n])).join('')}</div>
        <div class="li-a"><button class="icon-btn" data-a="li-hoch" data-k="${p}" data-i="${i}" aria-label="${t('admin.hoch')}"${i ? '' : ' disabled'}>${icon('chevron-up')}</button>
        <button class="icon-btn" data-a="li-del" data-k="${p}" data-i="${i}" aria-label="${t('admin.loeschen')}">${icon('trash-2')}</button></div></div>`).join('')}
        <button class="btn ghost sm" data-a="li-add" data-k="${p}">${icon('plus')}<span>${t('admin.eintragHinzufuegen')}</span></button></div>`;
    }
    default: {
      const typ = { url: 'url', tel: 'tel', email: 'email', time: 'time' }[f.t] || 'text';
      return `<div class="fld">${lab}<input id="${id}" type="${typ}" data-k="${p}"${trans ? ' data-tr="1"' : ''}${max} value="${esc(v)}" placeholder="${esc(phTr)}"${f.t === 'url' ? ' inputmode="url"' : ''}></div>`;
    }
  }
}
const leer = o => !o || !Object.values(o).some(v => v && (typeof v !== 'object' || Object.values(v).some(Boolean)));
function feldHinweis(n) {
  if (n === 'suche') return `<div class="fld full hint blue">${icon('map-pin')}<span>${t('admin.sucheRadius')}</span><span class="inline"><input type="number" min="1" max="50" value="${A.radius}" data-a="radius" class="mini" aria-label="km"> km</span><button class="btn sm" data-a="notfall-suche">${icon('refresh-cw')}<span>${t('admin.autoAusfuellen')}</span></button></div>`;
  if (n === 'geraetQr') { const u = aktU(), w = A.edit?.w, da = u?.widgets.some(x => x.id === w?.id);
    return `<div class="fld full hint">${icon('qr-code')}<span>${t(da ? 'hinweis.geraetQrDa' : 'hinweis.geraetQr')}</span>${da ? `<a class="btn ghost sm" href="#qr-${esc(u.id)}--w-${esc(w.id)}">${t('admin.qr')}</a>` : ''}</div>`; }
  if (n === 'messenger') return `<h3 class="full sub">${t('hinweis.messenger')}</h3>`;
  return `<div class="fld full hint${n === 'geraet' ? ' warn' : ''}">${icon('info')}<span>${t('hinweis.' + n)}</span></div>`;
}
function regelFeld(p, regeln) {
  const kat = A.regelKat || Object.keys(REGELN)[0];
  return `<div class="fld full"><label for="r-kat">${t('admin.kategorie')}</label><select id="r-kat" data-a="regel-kat">${Object.entries(REGELN).map(([k, v]) => `<option value="${k}"${k === kat ? ' selected' : ''}>${esc(v[S.sprache] || v.de)}</option>`).join('')}</select></div>
    <div class="fld full"><label for="r-vor">${t('admin.regelVorlage')}</label><div class="inline"><select id="r-vor"><option value="">${t('admin.regelWaehlen')}</option>${REGELN[kat].r.map((r, i) => `<option value="${i}"${regeln.some(x => x?.de === r.de) ? ' disabled' : ''}>${esc(r[S.sprache] || r.de)}</option>`).join('')}</select><button class="btn sm" data-a="regel-add" data-k="${p}">${icon('plus')}<span>${t('admin.hinzufuegen')}</span></button></div></div>
    <div class="fld full"><label for="r-eigen">${t('admin.regelEigen')}</label><div class="inline"><input id="r-eigen" placeholder="${esc(t('ph.regel'))}"><button class="btn sm" data-a="regel-eigen" data-k="${p}">${icon('plus')}<span>${t('admin.hinzufuegen')}</span></button></div></div>
    <div class="fld full list"><span class="lbl">${t('admin.regelnGewaehlt', { n: regeln.length })}</span>${regeln.length ? regeln.map((r, i) => `<div class="li"><div class="li-f">${feld({ n: String(i), t: 'ttext' }, p, r, '', ' ').replace(/<label[^>]*>.*?<\/label>/, '')}</div>
      <div class="li-a row"><button class="icon-btn" data-a="li-hoch" data-k="${p}" data-i="${i}" aria-label="${t('admin.hoch')}"${i ? '' : ' disabled'}>${icon('chevron-up')}</button><button class="icon-btn" data-a="li-del" data-k="${p}" data-i="${i}" aria-label="${t('admin.loeschen')}">${icon('trash-2')}</button></div></div>`).join('') : `<p class="empty">${icon('file-text')}<span>${t('admin.keineRegeln')}</span></p>`}</div>`;
}
const sprachTabs = () => sprachen().length > 1 ? `<div class="ctab"><span>${t('admin.inhaltSprache')}</span>${sprachen().map(c => `<button class="lang${c === A.inhalt ? ' on' : ''}" data-a="inhalt" data-l="${c}">${c.toUpperCase()}</button>`).join('')}<small class="muted">${t('admin.inhaltSpracheHinweis')}</small></div>` : '';

/* ---------- Unterkunft bearbeiten ---------- */
function bearbeiten(u) {
  const ws = u.widgets ||= [];
  return `${kopf(u.name, true)}<main class="adm narrow" data-u="${esc(u.id)}">
    <div class="row-btns"><a class="btn ghost" href="#${esc(u.id)}">${icon('eye')}<span>${t('admin.ansehen')}</span></a><a class="btn ghost" href="#qr-${esc(u.id)}">${icon('qr-code')}<span>${t('admin.qr')}</span></a><button class="btn ghost" data-a="links" data-u="${esc(u.id)}">${icon('link')}<span>${t('admin.linksTitel')}</span></button></div>
    ${sprachTabs()}
    <section class="panel"><div class="panel-h"><h2>Widgets</h2><button class="btn" data-a="w-neu">${icon('plus')}<span>${t('admin.widgetHinzufuegen')}</span></button></div>
      <p class="muted small legend"><span class="vis q">${icon('qr-code')}</span>${t('admin.legQr')}<span class="vis l">${icon('shield')}</span>${t('admin.legLink')}</p>
      <div class="wgrid">${ws.map((w, i) => { const s = sichtbar(w); return `<div class="wt${!s.qr && !s.link ? ' off' : ''}">
        <button class="wt-main" data-a="${w.gesperrt ? 'gesperrt' : 'w-edit'}" data-i="${i}">${icon(w.gesperrt ? 'lock' : widgetIcon(w))}<span>${esc(w.gesperrt ? t('typ.' + w.typ) : widgetTitel(w))}</span></button>
        <div class="wt-vis">${s.qr ? `<span class="vis q" title="${t('admin.visQr')}">${icon('qr-code')}</span>` : ''}${s.link ? `<span class="vis l" title="${t('admin.visLink')}">${icon('shield')}</span>` : ''}</div>
        <div class="wt-a"><button class="icon-btn" data-a="w-hoch" data-i="${i}" aria-label="${t('admin.hoch')}"${i ? '' : ' disabled'}>${icon('chevron-left')}</button><button class="icon-btn" data-a="w-runter" data-i="${i}" aria-label="${t('admin.runter')}"${i < ws.length - 1 ? '' : ' disabled'}>${icon('chevron-right')}</button><button class="icon-btn del" data-a="w-del" data-i="${i}" aria-label="${t('admin.loeschen')}"><span hidden></span>${icon('trash-2')}</button></div>
      </div>`; }).join('')}
      <button class="wt add" data-a="w-neu"><span class="plus sm">${icon('plus')}</span><span>${t('admin.weitereWidgets')}</span></button></div>
    </section>
    <section class="panel"><h2>${t('admin.unterkunft')}</h2><div class="grid">
      <div class="fld"><label for="u-name">${t('admin.name')}</label><input id="u-name" data-k="name" value="${esc(u.name)}"></div>
      <div class="fld"><label for="u-id">${t('admin.kennung')}</label><input id="u-id" data-a="kennung" value="${esc(u.id)}"></div>
      <div class="fld full"><label for="u-adr">${t('admin.adresse')}</label><input id="u-adr" data-k="adresse" value="${esc(u.adresse)}"></div>
      <div class="fld"><label for="u-gg">${t('admin.gastgeber')}</label><input id="u-gg" data-k="gastgeber" value="${esc(u.gastgeber)}"></div>
      ${feld({ n: 'beschreibung', t: 'tarea' }, '', u.beschreibung, '', t('admin.beschreibung'))}
      ${feld({ n: 'begruessung', t: 'tarea' }, '', u.begruessung, '', t('admin.begruessung'))}
      <div class="fld full"><span class="lbl">${t('admin.bild')}</span><div class="file">${u.bild ? `<img src="${esc(bildUrl(u.bild))}" alt="">` : ''}
        <label class="btn ghost sm">${icon('image-up')}<span>${t('admin.bildHochladen')}</span><input type="file" accept="image/*" data-a="upload" data-k="bild" hidden></label></div></div>
      <div class="fld"><label for="u-lat">${t('admin.lat')}</label><input id="u-lat" data-k="lat" inputmode="decimal" value="${esc(u.lat)}"></div>
      <div class="fld"><label for="u-lon">${t('admin.lon')}</label><input id="u-lon" data-k="lon" inputmode="decimal" value="${esc(u.lon)}"></div>
      <div class="full row-btns"><button class="btn ghost sm" data-a="geo-u">${icon('map-pin')}<span>${t('admin.ausAdresse')}</span></button>${u.lat ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${esc(u.lat)}&mlon=${esc(u.lon)}#map=17/${esc(u.lat)}/${esc(u.lon)}">${icon('external-link')}<span>${t('admin.aufKarte')}</span></a>` : ''}</div>
    </div></section>
    <section class="panel"><h2>${t('admin.hauptschluessel')}</h2><p class="muted small">${t('admin.hauptschluesselText')}</p><div class="grid">
      <div class="fld full"><label for="u-tok">${t('admin.schluessel')}</label><input id="u-tok" class="mono" data-a="token-u" value="${esc(tokens()[u.id] || '')}" placeholder="${t('admin.keinSchluessel')}" autocomplete="off"></div>
      <div class="full row-btns"><button class="btn ghost sm danger" data-a="token-neu"><span>${t('admin.alleLinksUngueltig')}</span></button></div>
    </div></section>
    <div class="row-btns end"><button class="btn ghost danger" data-a="u-del">${icon('trash-2')}<span>${t('admin.unterkunftLoeschen')}</span></button></div>
    <dialog class="sheet wide" id="picker"><div class="sheet-in"><header><div><h2>${t('admin.widgetHinzufuegen')}</h2><p class="muted small">${t('admin.widgetWaehlen')}</p></div><button class="icon-btn" data-a="dlg-zu" aria-label="${t('ui.schliessen')}">${icon('x')}</button></header>
      <div class="sheet-body"><div class="tiles picker">${TYPEN.map(d => `<button class="tile" data-a="w-add" data-typ="${d.typ}">${icon(d.icon)}<span>${t('typ.' + d.typ)}</span></button>`).join('')}</div></div></div></dialog>
    <dialog class="sheet wide" id="wdlg"><div class="sheet-in"></div></dialog>
    <dialog class="sheet" id="ldlg"><div class="sheet-in"></div></dialog>
  </main>`;
}
function dialogInhalt() {
  const w = A.edit.w, def = TYP[w.typ], s = sichtbar(w), u = aktU();
  const titelPflicht = w.typ === 'pdf' || w.typ === 'geraete' || w.typ === 'eigenes';
  return `<header><span class="sheet-ic">${icon(widgetIcon(w))}</span><h2>${esc(t('typ.' + w.typ))}</h2><button class="icon-btn" data-a="dlg-zu" aria-label="${t('ui.schliessen')}">${icon('x')}</button></header>
    <div class="sheet-body">${sprachTabs()}<div class="grid">
      ${feld({ n: 'titel', t: 'ttext', pflicht: titelPflicht }, '', w.titel, titelPflicht ? t('ph.titel_' + w.typ) : t('typ.' + w.typ), w.typ === 'geraete' ? t('feld.geraetName') : titelPflicht ? t('feld.titel') : t('admin.eigenerTitel'))}
      ${def.felder.map(f => feld(f, 'daten', w.daten?.[f.n], f.n === 'adresse' ? u.adresse : '')).join('')}
      ${fotoFeld('daten.fotos', w.daten?.fotos, t('admin.fotos'), t('admin.fotosText'))}
      ${def.felder.some(f => f.t === 'icon') ? '' : `<details class="full ico-wahl"${A.icoOffen ? ' open' : ''}><summary>${icon(widgetIcon(w))}<span>${t('admin.iconAendern')}</span></summary>${feld({ n: 'icon', t: 'icon', std: def.icon }, 'daten', w.daten?.icon)}</details>`}
      <fieldset class="full vis-box"><legend>${t('admin.sichtbarkeit')}</legend>
        <label class="chk"><input type="checkbox" data-a="vis" value="qr"${s.qr ? ' checked' : ''}><span><b>${t('admin.visQr')}</b><small>${t('admin.visQrText')}</small></span></label>
        <label class="chk"><input type="checkbox" data-a="vis" value="link"${s.link ? ' checked' : ''}><span><b>${t('admin.visLink')}</b><small>${t('admin.visLinkText')}</small></span></label>
      </fieldset></div></div>
    <footer class="sheet-foot"><button class="btn ghost" data-a="dlg-zu">${t('admin.abbrechen')}</button><button class="btn" data-a="w-speichern">${icon('check')}<span>${t('admin.speichern')}</span></button></footer>`;
}
function zeigeDialog(halten) {
  const d = $('#wdlg'), y = d.querySelector('.sheet-body')?.scrollTop || 0;
  d.querySelector('.sheet-in').innerHTML = dialogInhalt();
  if (!d.open) d.showModal();
  if (halten) d.querySelector('.sheet-body').scrollTop = y;
}

/* ---------- Einstellungen ---------- */
function einstellungen() {
  const e = S.daten.einstellungen, gh = e.github ||= {};
  return `${kopf(t('admin.einstellungen'), true)}<main class="adm narrow">
    <section class="panel"><h2>${t('admin.allgemein')}</h2><div class="grid">
      <div class="fld full"><label for="s-url">${t('admin.basisUrl')}</label><input id="s-url" type="url" data-s="basisUrl" value="${esc(e.basisUrl)}" placeholder="https://${esc((gh.owner || 'name').toLowerCase())}.github.io/${esc(gh.repo || 'gaestemappe')}/"><small class="muted">${t('admin.basisUrlHinweis')}</small></div>
      <div class="fld"><label for="s-imp">${t('admin.impressumUrl')}</label><input id="s-imp" type="url" data-s="impressumUrl" value="${esc(e.impressumUrl)}"></div>
      <div class="fld"><label for="s-ds">${t('admin.datenschutzUrl')}</label><input id="s-ds" type="url" data-s="datenschutzUrl" value="${esc(e.datenschutzUrl)}"></div>
      <div class="fld full"><label for="s-stat">${t('admin.statistikUrl')}</label><input id="s-stat" type="url" data-s="statistikUrl" value="${esc(e.statistikUrl)}" placeholder="https://gaestemappe-statistik.NAME.workers.dev/"><small class="muted">${t('admin.statistikHinweis')} <a href="https://github.com/${esc(gh.owner || 'CKnorre')}/${esc(gh.repo || 'Digitale-Ferienwohnungsmappe')}/blob/main/statistik/ANLEITUNG.md" target="_blank" rel="noopener">${t('admin.anleitung')}</a></small></div>
      <div class="fld full">
        <label for="s-direkt">${t('direkt.workerTitel')}</label>
        <input id="s-direkt" type="url" data-a="direkt-worker" value="${esc(direktWorkerUrl(e.direktWorkerUrl))}" placeholder="https://landglueck-direktanfrage.NAME.workers.dev">
        <small class="muted">${t('direkt.workerHinweis')} <a href="https://github.com/CKnorre/Digitale-Ferienwohnungsmappe/blob/main/direktanfrage/ANLEITUNG.md" target="_blank" rel="noopener">${t('admin.anleitung')}</a></small>
      </div>
    </div></section>
    <section class="panel"><h2>${t('admin.sprachen')}</h2><div class="grid">
      <div class="fld"><label for="s-std">${t('admin.standardSprache')}</label><select id="s-std" data-s="standardSprache">${sprachen().map(c => `<option value="${c}"${c === std() ? ' selected' : ''}>${esc(S.texte[c]._name)}</option>`).join('')}</select></div>
      <div class="fld"><span class="lbl">${t('admin.spracheAktiv')}</span><div class="checks">${Object.keys(S.texte).map(c => `<label><input type="checkbox" data-a="lang-an" value="${c}"${(e.sprachen || []).includes(c) ? ' checked' : ''}${c === std() ? ' disabled' : ''}> ${esc(S.texte[c]._name)} (${c})</label>`).join('')}</div></div>
      <div class="fld"><label for="s-neu">${t('admin.weitereSprache')}</label><div class="inline"><input id="s-neu" maxlength="5" placeholder="nl"><button class="btn ghost sm" data-a="lang-neu" aria-label="${t('admin.hinzufuegen')}">${icon('plus')}</button></div></div>
      <div class="fld full"><label class="chk"><input type="checkbox" data-a="auto-an"${S.daten.einstellungen.autoUebersetzen !== false ? ' checked' : ''}><span><b>${t('admin.autoUeb')}</b><small>${t('admin.autoUebText')}</small></span></label></div>
      <div class="full row-btns"><button class="btn ghost sm" data-a="alles-uebersetzen">${icon('languages')}<span>${t('admin.allesUebersetzen')}</span></button></div>
      <p class="muted small full">${t('admin.sprachHinweis')}</p>
    </div></section>
    <section class="panel"><h2>${t('admin.github')}</h2><p class="muted small">${t('admin.githubHinweis')}</p><div class="grid">
      <div class="fld"><label for="g-o">${t('admin.ghOwner')}</label><input id="g-o" data-g="owner" value="${esc(gh.owner)}" autocomplete="off"></div>
      <div class="fld"><label for="g-r">${t('admin.ghRepo')}</label><input id="g-r" data-g="repo" value="${esc(gh.repo)}" autocomplete="off"></div>
      <div class="fld"><label for="g-b">${t('admin.ghBranch')}</label><input id="g-b" data-g="branch" value="${esc(gh.branch || 'main')}"></div>
      <div class="fld full"><label for="g-t">${t('admin.ghToken')}</label><input id="g-t" type="password" data-a="token" value="${esc(ls.get('gm-gh-token') || '')}" autocomplete="off"></div>
    </div></section>
  </main>`;
}

/* ---------- QR-Codes ---------- */
function qrSeite(u, wid) {
  const ger = wid && u.widgets.find(w => w.id === wid);
  const wl = !ger && (u.widgets || []).find(w => w.typ === 'wlan' && w.daten?.netz);
  const url = ger ? gastUrl(u, '--w-' + ger.id, true) : gastUrl(u, '', true);
  const texte = sprachen().map(c => `<p lang="${c}">${esc(S.texte[c][ger ? 'admin.qrTextGeraet' : 'admin.qrText'] || '')}</p>`).join('');
  return `${kopf(t('admin.qrTitel'), true)}<main class="adm narrow">
    <div class="row-btns no-print">
      <button class="btn" data-a="drucken">${icon('printer')}<span>${t('admin.drucken')}</span></button>
      <button class="btn ghost" data-a="png">${icon('download')}<span>${t('admin.png')}</span></button>
      <button class="btn ghost" data-a="svg">${icon('download')}<span>${t('admin.svg')}</span></button>
      <button class="btn ghost" data-copy="${esc(url)}">${icon('link')}<span>${t('admin.link')}</span></button>
      ${wl ? `<label class="chk"><input type="checkbox" data-a="wlanqr"${A.wlanQr ? ' checked' : ''}> ${t('admin.qrWlan')}</label>` : ''}
    </div>
    ${S.daten.einstellungen.basisUrl ? '' : `<p class="hint warn no-print">${icon('info')}<span>${t('admin.qrBasisFehlt')}</span></p>`}
    <article class="print-card${ger ? ' small' : ''}" data-name="${esc(u.id + (ger ? '-' + slug(widgetTitel(ger)) : ''))}">
      <p class="pc-eyebrow">${esc(ger ? u.name : t('app.titel'))}</p>
      <h2>${esc(ger ? widgetTitel(ger) : u.name)}</h2>
      <div class="pc-qr" id="haupt-qr">${qrSvg(url)}</div>
      <div class="pc-txt">${texte}</div>
      <p class="pc-url">${esc(url.replace(/^https?:\/\//, ''))}</p>
      ${wl && A.wlanQr ? `<div class="pc-wifi">${qrSvg(wlanString(wl.daten))}<div><b>${icon('wifi')} WLAN</b><span>${esc(wl.daten.netz)}</span><span class="mono">${esc(wl.daten.passwort)}</span></div></div>` : ''}
    </article>
  </main>`;
}
function speichern(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function qrPng(svg, name) {
  const img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1200; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, 1200, 1200); c.toBlob(b => speichern(name, b)); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
}

/* ---------- Veröffentlichen ---------- */
async function fuerVeroeffentlichung() {
  const d = clone(S.daten);
  for (const u of d.unterkuenfte) {
    u.links = (u.links || []).filter(l => l.bis >= heute()); /* abgelaufene Links verschwinden endgültig */
    if (!u.links.length) delete u.links;
    const ws = u.widgets || [], geheim = ws.filter(w => !w.gesperrt && istGeheim(w));
    if (ws.some(w => w.gesperrt)) { if (geheim.length) throw new Error(t('admin.schluesselFehlt', { name: u.name })); continue; }
    delete u.geheim;
    if (!geheim.length) continue;
    let mk = tokens()[u.id]; if (!mk) { mk = neuesToken(); setzeToken(u.id, mk); }
    u.geheim = await verschluesseln(mk, geheim);
    u.widgets = ws.map(w => istGeheim(w) ? { id: w.id, typ: w.typ, sichtbar: w.sichtbar, gesperrt: true } : w);
  }
  return JSON.stringify(d, null, 2) + '\n';
}
const ghApi = pfad => { const g = S.daten.einstellungen.github; return `https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}/contents/${pfad.split('/').map(encodeURIComponent).join('/')}`; };
async function ghSchreiben(pfad, inhaltB64, nachricht) {
  const g = S.daten.einstellungen.github, br = g.branch || 'main';
  const h = { Authorization: 'Bearer ' + ls.get('gm-gh-token'), Accept: 'application/vnd.github+json' };
  const alt = await fetch(ghApi(pfad) + '?ref=' + encodeURIComponent(br), { headers: h, cache: 'no-store' });
  const sha = alt.ok ? (await alt.json()).sha : undefined;
  const r = await fetch(ghApi(pfad), { method: 'PUT', headers: h, body: JSON.stringify({ message: nachricht, content: inhaltB64, sha, branch: br }) });
  if (!r.ok) throw new Error(r.status + ' ' + ((await r.json().catch(() => ({}))).message || ''));
}
window.ghSchreiben = ghSchreiben; window.ghApi = ghApi; window.ghBereit = ghBereit;
const b64 = s => { const by = typeof s === 'string' ? new TextEncoder().encode(s) : s; let bin = ''; for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode(...by.subarray(i, i + 0x8000)); return btoa(bin); };
async function veroeffentlichen(leise) {
  if (!ghBereit()) { toast(t('admin.ghFehlt')); if (!leise) location.hash = 'einstellungen'; return false; }
  await autoUebersetzen(S.daten, (n, g) => toast(t('admin.uebersetze', { n, g })));
  toast(t('admin.veroeffentlichenLaeuft'));
  try {
    await ghSchreiben('data/daten.json', b64(await fuerVeroeffentlichung()), 'Gästemappe aktualisiert');
    S.veroeffentlicht = clone(S.daten); geaendert(); toast(t('admin.gespeichert')); return true;
  } catch (e) { toast(t('admin.ghFehler', { fehler: e.message })); return false; }
}
async function hochladen(file) {
  const bildTyp = file.type.startsWith('image/');
  if (bildTyp) file = await verkleinern(file);
  if (ghBereit()) {
    const name = `dateien/${Date.now().toString(36)}-${slug(file.name.replace(/\.[^.]+$/, ''))}.${bildTyp ? 'jpg' : (file.name.split('.').pop() || 'pdf').toLowerCase()}`;
    toast(t('admin.uploadLaeuft'));
    await ghSchreiben(name, b64(new Uint8Array(await file.arrayBuffer())), 'Datei hochgeladen: ' + name);
    (S.vorschau ||= {})[name] = URL.createObjectURL(file);
    return name;
  }
  if (file.size > 1.5e6) throw new Error(t('admin.zuGross'));
  return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
}
function verkleinern(file) {
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => {
    const sc = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
    c.toBlob(b => res(new File([b], file.name, { type: 'image/jpeg' })), 'image/jpeg', 0.8);
  }; img.onerror = () => { URL.revokeObjectURL(img.src); rej(new Error(t('admin.bildFormat'))); }; img.src = URL.createObjectURL(file); });
}
async function geocode(adresse) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(adresse));
  const j = await r.json(); if (!j[0]) throw 0; return { lat: (+j[0].lat).toFixed(5), lon: (+j[0].lon).toFixed(5) };
}
async function notfallSuche(u, w) {
  if (!u.lat || !u.lon) return toast(t('admin.erstKoordinaten'));
  const r = A.radius * 1000, ll = `${u.lat},${u.lon}`;
  const q = `[out:json][timeout:25];(nwr["amenity"="hospital"](around:${r},${ll});nwr["amenity"="pharmacy"](around:${r},${ll});nwr["healthcare:speciality"~"paediatrics"](around:${r},${ll}););out center tags;`;
  toast(t('admin.sucheLaeuft'));
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    const els = (await res.json()).elements || [];
    const dist = e => { const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon; return (la - u.lat) ** 2 + ((lo - u.lon) * Math.cos(u.lat * Math.PI / 180)) ** 2; };
    const best = f => els.filter(e => e.tags?.name && f(e.tags)).sort((a, b) => dist(a) - dist(b))[0];
    const eintrag = e => ({ name: e.tags.name, adresse: [[e.tags['addr:street'], e.tags['addr:housenumber']].filter(Boolean).join(' '), [e.tags['addr:postcode'], e.tags['addr:city']].filter(Boolean).join(' ')].filter(Boolean).join(', '), telefon: e.tags.phone || e.tags['contact:phone'] || '' });
    const fund = { krankenhaus: best(g => g.amenity === 'hospital'), apotheke: best(g => g.amenity === 'pharmacy'), kinderarzt: best(g => /paediatrics/.test(g['healthcare:speciality'] || '')) };
    let n = 0; for (const [k, e] of Object.entries(fund)) if (e) { w.daten[k] = eintrag(e); n++; }
    toast(t('admin.sucheFertig', { n })); zeigeDialog(true);
  } catch { toast(t('admin.sucheFehler')); }
}

/* ---------- Ereignisse ---------- */
function aktU() { const id = $('main[data-u]')?.dataset.u; return S.daten.unterkuenfte.find(u => u.id === id); }
function neuWidget(typ) { const d = TYP[typ]; return { id: uid(), typ, sichtbar: clone(d.sichtbar || { qr: true, link: true }), daten: clone(d.vorlage || {}) }; }
function scharf(b, f) {
  if (b.dataset.armed) return f();
  b.dataset.armed = 1; b.classList.add('armed');
  const sp = b.querySelector('span'), alt = sp?.textContent; if (sp) { sp.hidden = false; sp.textContent = t('admin.sicher'); }
  setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.classList.remove('armed'); if (sp) { sp.textContent = alt; sp.hidden = b.classList.contains('del'); } } }, 4000);
}
const ziel = el => el.closest('#wdlg') ? A.edit?.w : aktU();

function binden() {
  app.oninput = e => {
    const el = e.target;
    if (el.dataset.rich) { setP(ziel(el), el.dataset.k, el.textContent.trim() ? sauber(el.innerHTML) : '', true); return; }
    if (el.dataset.k && !['radio', 'file', 'checkbox'].includes(el.type)) {
      const o = ziel(el); if (!o) return;
      setP(o, el.dataset.k, el.value, !!el.dataset.tr);
      if (o === aktU()) { geaendert(); if (el.dataset.k === 'name') $('.adm-bar h1').textContent = el.value; }
      if (el.type === 'color') el.nextElementSibling.value = el.value;
    }
    if (el.dataset.a === 'direkt-worker') {
      const url = direktWorkerUrl(el.value);
      if (el.value.trim() && !url) {
        el.setCustomValidity(t('direkt.workerUngueltig'));
        return;
      }
      el.setCustomValidity('');
      S.daten.einstellungen.direktWorkerUrl = url;
      geaendert();
    }
    if (el.dataset.s) { S.daten.einstellungen[el.dataset.s] = el.value.trim(); geaendert(); }
    if (el.dataset.g) { S.daten.einstellungen.github[el.dataset.g] = el.value.trim(); geaendert(); }
    if (el.dataset.a === 'token') ls.set('gm-gh-token', el.value.trim() || null);
    if (el.dataset.a === 'radius') A.radius = Math.min(50, +el.value || 15);
    if (el.dataset.a === 'tage-x') { A.link.tage = Math.min(30, Math.max(1, +el.value || 3)); $('#ldlg .days-pick').querySelectorAll('.pick').forEach(p => p.classList.toggle('on', +p.dataset.n === A.link.tage)); }
  };
  app.onchange = async e => {
    const el = e.target, a = el.dataset.a, u = aktU();
    if (a === 'direkt-worker') {
      if (!el.reportValidity()) return;
      el.value = direktWorkerUrl(el.value);
      return;
    }
    if (el.dataset.k && el.type === 'radio') { setP(ziel(el), el.dataset.k, el.value); A.icoOffen = !!el.closest('.ico-wahl'); return zeigeDialog(true); }
    if (el.dataset.k && el.type === 'checkbox') { setP(ziel(el), el.dataset.k, el.checked); return; }
    if (a === 'vis') { const w = A.edit.w; w.sichtbar = { ...sichtbar(w), [el.value]: el.checked }; delete w.aktiv; }
    if (a === 'rt-block' || a === 'rt-farbe') { const ed = el.closest('.fld').querySelector('.rt'); _zurSel(ed); document.execCommand(a === 'rt-block' ? 'formatBlock' : 'foreColor', false, a === 'rt-block' ? el.value : el.value); ed.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (a === 'regel-kat') { A.regelKat = el.value; zeigeDialog(true); }
    if (a === 'kennung') {
      const neu = slug(el.value);
      if (S.daten.unterkuenfte.some(x => x !== u && x.id === neu) || RESERVIERT.includes(neu)) { el.value = u.id; return; }
      const mk = tokens()[u.id]; if (mk) { setzeToken(u.id, null); setzeToken(neu, mk); }
      u.id = neu; geaendert(); location.replace('#bearbeiten-' + neu);
    }
    if (a === 'token-u') { const v = el.value.trim().toLowerCase(); setzeToken(u.id, v || null); if (v && u.geheim && await oeffneGeheim(u, v)) { geaendert(); toast(t('admin.entsperrt')); render(); } }
    if (a === 'fotos' && el.files.length && A.edit) {
      const w = A.edit.w, fs = [...el.files]; el.value = '';
      for (const f of fs) {
        try { const pfad = await hochladen(f), k = el.dataset.k || 'daten.fotos'; setP(w, k, [...(getP(w, k) || []), pfad]); if (A.edit?.w === w) zeigeDialog(true); }
        catch (err) { console.error(err); toast(t('admin.uploadFehler', { fehler: err.message || '' })); }
      }
      return;
    }
    if (a === 'upload' && el.files[0]) {
      const o = ziel(el);
      try { const pfad = await hochladen(el.files[0]); setP(o, el.dataset.k, pfad); if (o === u) { geaendert(); render(); } else zeigeDialog(true); }
      catch (err) { console.error(err); toast(t('admin.uploadFehler', { fehler: err.message || '' })); }
      finally { el.value = ''; }
    }
    if (a === 'import' && el.files[0]) {
      try { const d = JSON.parse(await el.files[0].text()); if (!Array.isArray(d.unterkuenfte)) throw 0; d.einstellungen ||= {};
        for (const x of d.unterkuenfte) await oeffneGeheim(x, tokens()[x.id]);
        S.daten = d; await ladeSprachen(d.einstellungen.sprachen || []); geaendert(); toast(t('admin.importiert')); render(); }
      catch { toast(t('admin.importFehler')); }
    }
    if (a === 'lang-an') { const l = S.daten.einstellungen.sprachen ||= [std()]; el.checked ? l.push(el.value) : l.splice(l.indexOf(el.value), 1); geaendert(); render(); }
    if (el.dataset.s === 'standardSprache') { const l = S.daten.einstellungen.sprachen ||= []; if (!l.includes(el.value)) l.unshift(el.value); geaendert(); render(); }
    if (el.dataset.tr && !el.closest('#wdlg') && A.inhalt === std() && u) { if (await autoUebersetzen(u)) geaendert(); }
    if (a === 'auto-an') { S.daten.einstellungen.autoUebersetzen = el.checked; geaendert(); }
    if (a === 'wlanqr') { A.wlanQr = el.checked; render(); }
    if (el.classList.contains('ui-lang')) setzeSprache(el.value);
  };
  document.onselectionchange = () => { const sel = getSelection(); if (sel.rangeCount && sel.anchorNode?.parentElement?.closest('.rt')) A.range = sel.getRangeAt(0).cloneRange(); };
  const zurSel = ed => { ed.focus(); if (A.range && ed.contains(A.range.startContainer)) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(A.range); } };
  window._zurSel = zurSel;
  app.onmousedown = e => { if (e.target.closest('.rt-bar button')) e.preventDefault(); };
  app.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b || ['INPUT', 'SELECT', 'LABEL'].includes(b.tagName)) return;
    const a = b.dataset.a, u = aktU(), w = A.edit?.w;
    const re = () => { geaendert(); render(); };
    const liste = k => getP(w, k) || (setP(w, k, []), getP(w, k));
    switch (a) {
      case 'publish': return veroeffentlichen();
      case 'download': try { return speichern('daten.json', new Blob([await fuerVeroeffentlichung()], { type: 'application/json' })); } catch (err) { return toast(err.message); }
      case 'kopieren': try { return kopiere(await fuerVeroeffentlichung()); } catch (err) { return toast(err.message); }
      case 'verwerfen': return scharf(b, () => { S.daten = clone(S.veroeffentlicht); re(); toast(t('admin.verworfen')); });
      case 'links': A.link = { id: b.dataset.u, tage: 3 }; return zeigeLinks();
      case 'tage': A.link.tage = +b.dataset.n; return zeigeLinks();
      case 'link-neu': return linkErzeugen();
      case 'token-neu': return scharf(b, () => { setzeToken(u.id, neuesToken()); delete u.links; geaendert(); render(); toast(t('admin.neuerSchluesselOk')); });
      case 'gesperrt': return toast(t('admin.gesperrtText'));
      case 'foto-weg': if (A.edit) getP(A.edit.w, b.dataset.k || 'daten.fotos')?.splice(+b.dataset.n, 1); return zeigeDialog(true);
      case 'neu': {
        let id = slug(t('admin.neuName')), n = 2; while (S.daten.unterkuenfte.some(x => x.id === id)) id = slug(t('admin.neuName')) + '-' + n++;
        S.daten.unterkuenfte.push({ id, name: t('admin.neuName'), adresse: '', bild: '', lat: '', lon: '', widgets: ['wlan', 'checkin', 'anreise', 'wetter', 'kontakt', 'hausregeln', 'notfall'].map(neuWidget) });
        geaendert(); location.hash = 'bearbeiten-' + id; return;
      }
      case 'inhalt': A.inhalt = b.dataset.l; return b.closest('#wdlg') ? zeigeDialog(true) : render();
      case 'w-neu': return $('#picker').showModal();
      case 'dlg-zu': return b.closest('dialog').close();
      case 'w-add': $('#picker').close(); A.edit = { i: -1, w: neuWidget(b.dataset.typ) }; return zeigeDialog();
      case 'w-edit': { A.edit = { i: +b.dataset.i, w: clone(u.widgets[+b.dataset.i]) };
        const d = A.edit.w.daten; if (A.edit.w.typ === 'oepnv' && d?.url) { (d.links ||= []).unshift({ name: '', url: d.url }); delete d.url; } /* altes Einzel-Link-Feld übernehmen */
        return zeigeDialog(); }
      case 'w-speichern': {
        const fehlt = TYP[w.typ].felder.filter(f => f.pflicht && !tx(w.daten?.[f.n])).map(f => t('feld.' + f.n));
        if (['pdf', 'geraete', 'eigenes'].includes(w.typ) && !tx(w.titel)) fehlt.unshift(t('feld.titel'));
        if (fehlt.length) return toast(t('admin.pflichtFehlt', { felder: fehlt.join(', ') }));
        if (A.edit.i < 0) u.widgets.push(w); else u.widgets[A.edit.i] = w;
        $('#wdlg').close(); re();
        if (await autoUebersetzen(w, (n, g) => toast(t('admin.uebersetze', { n, g })))) { re(); toast(t('admin.uebersetzt')); }
        return;
      }
      case 'w-hoch': case 'w-runter': { const i = +b.dataset.i, j = a === 'w-hoch' ? i - 1 : i + 1; [u.widgets[i], u.widgets[j]] = [u.widgets[j], u.widgets[i]]; return re(); }
      case 'w-del': return scharf(b, () => { u.widgets.splice(+b.dataset.i, 1); re(); });
      case 'u-del': return scharf(b, () => { S.daten.unterkuenfte = S.daten.unterkuenfte.filter(x => x !== u); geaendert(); location.hash = 'verwaltung'; });
      case 'li-add': liste(b.dataset.k).push({}); return zeigeDialog(true);
      case 'li-del': getP(w, b.dataset.k).splice(+b.dataset.i, 1); return zeigeDialog(true);
      case 'li-hoch': { const arr = getP(w, b.dataset.k), i = +b.dataset.i; if (i) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; return zeigeDialog(true); }
      case 'regel-add': { const i = $('#r-vor').value; if (i === '') return; liste(b.dataset.k).push({ ...REGELN[A.regelKat || Object.keys(REGELN)[0]].r[+i] }); return zeigeDialog(true); }
      case 'regel-eigen': { const v = $('#r-eigen').value.trim(); if (!v) return; liste(b.dataset.k).push({ [A.inhalt]: v }); return zeigeDialog(true); }
      case 'file-weg': setP(ziel(b), b.dataset.k, ''); return b.closest('#wdlg') ? zeigeDialog(true) : re();
      case 'geo': case 'geo-u': {
        const o = a === 'geo' ? (w.daten ||= {}) : u, adr = (a === 'geo' && w.daten.adresse) || u.adresse;
        if (!adr) return toast(t('admin.erstAdresse'));
        try { const g = await geocode(adr); o.lat = g.lat; o.lon = g.lon; toast(t('admin.geoOk', g)); if (a === 'geo') zeigeDialog(true); else re(); }
        catch { toast(t('admin.geoFehler')); }
        return;
      }
      case 'rt': case 'rt-link': { const fl = b.closest('.fld'), ed = fl.querySelector('.rt'); _zurSel(ed);
        if (a === 'rt') document.execCommand(b.dataset.cmd);
        else { const url = fl.querySelector('.rt-link input').value.trim(); if (!/^(https?:|mailto:|tel:)/.test(url)) return toast(t('rt.linkHinweis')); document.execCommand('createLink', false, url); }
        ed.dispatchEvent(new Event('input', { bubbles: true })); return; }
      case 'alles-uebersetzen': { const n = await autoUebersetzen(S.daten, (n, g) => toast(t('admin.uebersetze', { n, g }))); geaendert(); return toast(t('admin.uebersetztN', { n })); }
      case 'notfall-suche': return notfallSuche(u, w);
      case 'lang-neu': {
        const c = $('#s-neu').value.trim().toLowerCase(); if (!/^[a-z]{2,3}(-[a-z]{2})?$/.test(c)) return;
        await ladeSprachen([c]); if (!S.texte[c]) return toast(t('admin.sprachdateiFehlt', { code: c }));
        const l = S.daten.einstellungen.sprachen ||= [std()]; if (!l.includes(c)) l.push(c); return re();
      }
      case 'drucken': try { window.print(); } catch {} return;
      case 'png': return qrPng($('#haupt-qr svg'), `qr-${$('.print-card').dataset.name}.png`);
      case 'svg': return speichern(`qr-${$('.print-card').dataset.name}.svg`, new Blob([new XMLSerializer().serializeToString($('#haupt-qr svg'))], { type: 'image/svg+xml' }));
    }
  };
}

window.exportDaten = fuerVeroeffentlichung;
window.admin = h => {
  A.inhalt = sprachen().includes(A.inhalt) ? A.inhalt : std();
  const { id, wid } = teileHash(h.replace(/^(bearbeiten|qr)-/, '')), u = S.daten.unterkuenfte.find(x => x.id === id);
  document.title = t('admin.titel') + ' · ' + t('app.titel');
  if (h === 'einstellungen') app.innerHTML = einstellungen();
  else if (h === 'umsatz') { document.title = t('admin.umsatz') + ' · ' + t('app.titel'); app.innerHTML = kopf(t('admin.umsatz'), true) + umsatzSeite(); }
  else if (h.startsWith('bearbeiten-') && u) app.innerHTML = bearbeiten(u);
  else if (h.startsWith('qr-') && u) app.innerHTML = qrSeite(u, wid);
  else app.innerHTML = uebersicht();
  status(); binden();
  if (h === 'umsatz') umsatzStart();
  app.querySelector('.more')?.addEventListener('click', e => { if (e.target.closest('.menu button')) e.currentTarget.open = false; });
  $('#wdlg')?.addEventListener('close', () => { A.edit = null; A.icoOffen = false; });
};
}
