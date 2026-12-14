/* Widget-Typen: Felder, Vorlagen und Darstellung für Gäste.
   Feldtypen: text (einsprachig), ttext / tarea (übersetzbar), url, tel, email, time, hex (Farbe), icon, select,
   check, file (Upload), geo (Koordinaten), group (Unterfelder), list (Einträge), rules (Hausregeln), hint (Hinweistext) */
{
const F = (n, t, extra = {}) => ({ n, t, ...extra });
const ORT = [F('name', 'text'), F('beschreibung', 'tarea'), F('adresse', 'text'), F('entfernung', 'text'), F('telefon', 'tel'), F('url', 'url'), F('fotos', 'fotos')];
const PRAXIS = [F('name', 'text'), F('adresse', 'text'), F('telefon', 'tel')];

window.ICON_GRUPPEN = {
  allgemein: ['file-text', 'info', 'circle-help', 'triangle-alert', 'circle-check', 'thumbs-up', 'message-square', 'megaphone', 'bell', 'star', 'bookmark', 'calendar', 'calendar-days', 'clock', 'alarm-clock', 'map-pin', 'house', 'building', 'coffee', 'utensils', 'gift', 'key-round', 'lock', 'unlock', 'settings', 'wrench', 'hammer', 'lightbulb', 'flame', 'droplet', 'wind', 'cloud', 'moon', 'zap', 'phone', 'smartphone', 'wifi', 'globe', 'link', 'qr-code', 'plug', 'thermometer', 'concierge-bell', 'scroll-text', 'book-open', 'image', 'headphones', 'shield', 'shield-check'],
  haus: ['bed', 'bed-double', 'bed-single', 'bath', 'shower-head', 'toilet', 'sofa', 'armchair', 'lamp', 'lamp-desk', 'door-open', 'door-closed', 'key', 'key-round', 'refrigerator', 'microwave', 'cooking-pot', 'chef-hat', 'utensils', 'utensils-crossed', 'coffee', 'tv', 'air-vent', 'heater', 'fan', 'thermometer', 'trash-2', 'recycle', 'washing-machine', 'shirt', 'blinds', 'fence', 'sun', 'umbrella', 'cigarette-off', 'cigarette', 'plug', 'battery-charging', 'lightbulb', 'fire-extinguisher', 'alarm-smoke', 'briefcase-medical', 'siren', 'house', 'house-plus', 'building', 'warehouse'],
  reise: ['car', 'car-front', 'car-taxi-front', 'bus', 'bus-front', 'train-front', 'tram-front', 'plane', 'plane-landing', 'bike', 'ship', 'sailboat', 'square-parking', 'parking-meter', 'fuel', 'route', 'navigation', 'map', 'map-pin', 'map-pinned', 'compass', 'signpost', 'luggage', 'ticket', 'footprints'],
  natur: ['trees', 'tree-pine', 'tree-deciduous', 'tree-palm', 'mountain', 'mountain-snow', 'sun', 'sunrise', 'sunset', 'rainbow', 'leaf', 'sprout', 'flower', 'flower-2', 'bird', 'cloud-sun', 'shell', 'squirrel', 'rabbit', 'cat', 'horse-head', 'bug', 'apple', 'cherry', 'grape'],
  sport: ['bike', 'footprints', 'dumbbell', 'waves', 'sailboat', 'ship', 'snowflake', 'volleyball', 'trophy', 'medal', 'tent', 'tent-tree', 'fish', 'fishing-hook', 'flag', 'goal', 'target', 'mountain', 'mountain-snow'],
  freizeit: ['wine', 'beer', 'martini', 'music', 'guitar', 'piano', 'drama', 'clapperboard', 'popcorn', 'camera', 'palette', 'book', 'book-open', 'library', 'castle', 'church', 'landmark', 'binoculars', 'party-popper', 'tv', 'gamepad-2', 'dice-5', 'ferris-wheel', 'ticket'],
  familie: ['baby', 'puzzle', 'toy-brick', 'dog', 'paw-print', 'heart', 'users', 'user', 'smile', 'cake', 'ice-cream-cone', 'candy'],
  services: ['shopping-cart', 'shopping-basket', 'store', 'shopping-bag', 'cross', 'pill', 'hospital', 'stethoscope', 'banknote', 'euro', 'credit-card', 'fuel', 'plug-zap', 'washing-machine', 'brush', 'spray-can', 'scissors', 'mail', 'package', 'truck', 'printer'],
};
/* Erlaubtes HTML aus dem Text-Editor (alles andere wird entfernt) */
window.sauber = html => {
  const doc = new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html');
  const OK = { P: 1, H3: 1, H4: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, UL: 1, OL: 1, LI: 1, A: 1, BR: 1, SPAN: 1, FONT: 1, DIV: 1 };
  const geh = n => { for (const c of [...n.childNodes]) {
    if (c.nodeType === 3) continue;
    if (c.nodeType !== 1 || !OK[c.tagName]) { if (c.nodeType === 1 && !/^(SCRIPT|STYLE|IFRAME|OBJECT)$/.test(c.tagName)) { geh(c); c.replaceWith(...c.childNodes); } else c.remove(); continue; }
    const farbe = c.style?.color || c.getAttribute('color'), href = c.getAttribute('href');
    for (const at of [...c.attributes]) c.removeAttribute(at.name);
    if (c.tagName === 'A' && href && /^(https?:|mailto:|tel:)/i.test(href)) { c.setAttribute('href', href); c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); }
    if ((c.tagName === 'SPAN' || c.tagName === 'FONT') && farbe && /^(#[0-9a-f]{3,6}|rgb\([\d,\s]+\))$/i.test(farbe)) c.setAttribute('style', 'color:' + farbe);
    geh(c);
  } };
  geh(doc.body.firstChild); return doc.body.firstChild.innerHTML;
};
window.EIGENE_ICONS = Object.values(ICON_GRUPPEN).flat();
const tonne = (de, en, farbe) => ({ name: { de, en }, farbe, methode: '' });

window.TYPEN = [
  { typ: 'wlan', icon: 'wifi', felder: [F('netz', 'text', { pflicht: 1 }), F('passwort', 'text', { pflicht: 1 }), F('verschluesselung', 'select', { optionen: ['WPA', 'WEP', 'nopass'], roh: 1 }), F('hinweis', 'tarea')], vorlage: { verschluesselung: 'WPA' } },
  { typ: 'checkin', icon: 'arrow-left-right', felder: [F('checkinVon', 'time', { pflicht: 1 }), F('checkinBis', 'time'), F('checkout', 'time', { pflicht: 1 }), F('hinweis', 'tarea', { max: 270 })], vorlage: { checkinVon: '16:00', checkout: '10:00' } },
  { typ: 'anreise', icon: 'map-pin', felder: [F('adresse', 'text'), F('geo', 'geo'), F('beschreibung', 'tarea')] },
  { typ: 'wetter', icon: 'cloud-sun', felder: [F('wetter', 'hint')] },
  { typ: 'website', icon: 'globe', felder: [F('url', 'url', { pflicht: 1 }), F('beschreibung', 'tarea')] },
  { typ: 'pdf', icon: 'file-text', felder: [F('icon', 'icon'), F('farbe', 'hex'), F('datei', 'file', { accept: 'application/pdf', pflicht: 1 }), F('beschreibung', 'tarea')], vorlage: { icon: 'file-text', farbe: '#2f6fc4' } },
  { typ: 'geraete', icon: 'plug', felder: [F('icon', 'icon'), F('anleitung', 'tarea', { max: 2000 }), F('geraet', 'hint'), F('bild', 'file', { accept: 'image/*' }), F('datei', 'file', { accept: 'application/pdf' }), F('geraetQr', 'hint')], vorlage: { icon: 'plug' } },
  { typ: 'oepnv', icon: 'bus', felder: [F('haltestelle', 'text'), F('entfernung', 'ttext'), F('beschreibung', 'tarea'), F('links', 'list', { felder: [F('name', 'ttext'), F('url', 'url')] })] },
  { typ: 'essen', icon: 'utensils', felder: [F('zeiten', 'list', { felder: [F('mahlzeit', 'ttext'), F('zeit', 'text')] }), F('hinweis', 'tarea')] },
  { typ: 'kontakt', icon: 'phone', felder: [F('name', 'text'), F('telefon', 'tel'), F('email', 'email'), F('messenger', 'hint'), F('whatsapp', 'tel'), F('facebook', 'url'), F('signal', 'tel'), F('telegram', 'text'), F('erreichbarVon', 'time'), F('erreichbarBis', 'time'), F('hinweis', 'tarea')] },
  { typ: 'hausregeln', icon: 'scroll-text', felder: [F('regeln', 'rules')] },
  { typ: 'notfall', icon: 'siren', felder: [F('notruf', 'tel'), F('rettung', 'tel'), F('feuerwehr', 'tel'), F('polizei', 'tel'), F('suche', 'hint'),
      F('krankenhaus', 'group', { felder: PRAXIS }), F('apotheke', 'group', { felder: PRAXIS }), F('kinderarzt', 'group', { felder: PRAXIS }),
      F('weitere', 'list', { felder: [F('name', 'ttext'), F('nummer', 'tel')] })],
    vorlage: { notruf: '112', rettung: '112', feuerwehr: '112', polizei: '110', weitere: [
      { name: { de: 'Ärztlicher Bereitschaftsdienst', en: 'Out-of-hours doctor' }, nummer: '116117' },
      { name: { de: 'Giftnotruf NRW', en: 'Poison control (NRW)' }, nummer: '0228 19240' }] } },
  { typ: 'muell', icon: 'recycle', felder: [F('tonnen', 'list', { felder: [F('name', 'ttext'), F('farbe', 'hex'), F('methode', 'select', { optionen: ['', 'tonne', 'sack', 'container', 'wertstoffhof', 'keine'] }), F('inhalt', 'tarea')] }), F('abholung', 'tarea')],
    vorlage: { tonnen: [tonne('Restmüll', 'General waste', '#2b2b2b'), tonne('Papier & Karton', 'Paper & cardboard', '#2f55d4'), tonne('Plastik & Verpackungen', 'Plastic & packaging', '#f2d22e'),
      tonne('Glas', 'Glass', '#3bab4a'), tonne('Biomüll', 'Organic waste', '#7a4a22'), tonne('Metall & Dosen', 'Metal & cans', '#b5b5b5'), tonne('Altkleider', 'Old clothes', '#c0392b')] } },
  { typ: 'parken', icon: 'circle-parking', felder: [F('beschreibung', 'tarea', { max: 250 }), F('datei', 'file', { accept: 'application/pdf,image/*' })] },
  { typ: 'taxi', icon: 'car', felder: [F('telefon', 'tel', { pflicht: 1 }), F('name', 'text'), F('hinweis', 'tarea')] },
  { typ: 'verleih', icon: 'bike', felder: [F('art', 'select', { optionen: ['ebike', 'fahrrad', 'kinderrad', 'kanu', 'sup', 'bollerwagen', 'grill', 'sonstiges'] }), F('anbieter', 'select', { optionen: ['eigen', 'extern'] }),
      F('bild', 'file', { accept: 'image/*' }), F('beschreibung', 'tarea'), F('telefon', 'tel'), F('email', 'email'), F('preise', 'ttext'), F('verfuegbarkeit', 'ttext'), F('reservierung', 'check')], vorlage: { art: 'ebike', anbieter: 'eigen' } },
  { typ: 'social', icon: 'share-2', felder: [F('kanaele', 'list', { felder: [F('plattform', 'select', { optionen: ['instagram', 'facebook', 'tiktok', 'youtube', 'website', 'sonstiges'] }), F('url', 'url')] })] },
  { typ: 'bewertungen', icon: 'star', felder: [F('bewertungInfo', 'hint'), F('text', 'tarea'), F('google', 'url'), F('tripadvisor', 'url'), F('weitere', 'list', { felder: [F('name', 'text'), F('url', 'url')] }), F('umfrage', 'check')] },
  { typ: 'restaurants', icon: 'utensils-crossed', felder: [F('beschreibung', 'tarea'), F('orte', 'list', { felder: ORT })] },
  { typ: 'sehenswuerdigkeiten', icon: 'landmark', felder: [F('beschreibung', 'tarea'), F('orte', 'list', { felder: ORT })] },
  { typ: 'shopping', icon: 'shopping-cart', felder: [F('beschreibung', 'tarea'), F('orte', 'list', { felder: ORT })] },
  { typ: 'events', icon: 'calendar', felder: [F('beschreibung', 'tarea'), F('termine', 'list', { felder: [F('titel', 'ttext'), F('datum', 'text'), F('ort', 'text'), F('beschreibung', 'tarea'), F('url', 'url'), F('fotos', 'fotos')] })] },
  { typ: 'tresor', icon: 'key-round', felder: [F('ort', 'tarea'), F('code', 'text'), F('anleitung', 'tarea'),
    F('anleitungslinks', 'list', { felder: [F('titel', 'ttext'), F('url', 'url'), F('beschreibung', 'tarea')] })], sichtbar: { qr: false, link: true } },
  { typ: 'rauchverbot', icon: 'cigarette-off', felder: [F('text', 'tarea')] },
  { typ: 'eigenes', icon: 'user', felder: [F('icon', 'icon'), F('inhalt', 'rich', { pflicht: 1 }), F('bild', 'file', { accept: 'image/*' }), F('url', 'url')], vorlage: { icon: 'file-text' } },
  { typ: 'link', icon: 'link', felder: [F('url', 'url', { pflicht: 1 }), F('beschreibung', 'tarea')] },
  { typ: 'extras', icon: 'concierge-bell', felder: [F('beschreibung', 'tarea'), F('angebote', 'list', { felder: [F('name', 'ttext'), F('beschreibung', 'tarea'), F('preis', 'text'), F('fotos', 'fotos')] })] },
  { typ: 'navigation', icon: 'navigation', felder: [F('beschreibung', 'tarea'), F('ziele', 'list', { felder: [F('name', 'ttext'), F('adresse', 'text')] })] },
];
window.TYP = Object.fromEntries(TYPEN.map(d => [d.typ, d]));
window.sichtbar = w => w.sichtbar || { qr: w.aktiv !== false, link: w.aktiv !== false };

/* ---------- Hilfen ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const par = s => s ? esc(s).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('') : '';
const safeUrl = u => /^\s*javascript:/i.test(u || '') ? '#' : (u || '#');
const telHref = n => 'tel:' + String(n).replace(/[^\d+]/g, '');
const intl = n => { let d = String(n).replace(/[^\d+]/g, ''); if (d.startsWith('+')) return d.slice(1); if (d.startsWith('00')) return d.slice(2); return '49' + d.replace(/^0/, ''); };
const btn = (href, ic, label, cls = '') => `<a class="btn ${cls}" href="${esc(safeUrl(href))}"${/^(tel|mailto|sms):/.test(href) ? '' : ' target="_blank" rel="noopener"'}>${icon(ic)}<span>${esc(label)}</span></a>`;
const mapsG = a => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(a);
const mapsA = a => 'https://maps.apple.com/?daddr=' + encodeURIComponent(a);
const kartenBtns = a => a ? `<div class="btns">${btn(mapsG(a), 'navigation', t('gast.googleMaps'))}${btn(mapsA(a), 'map-pin', t('gast.appleMaps'), 'ghost')}</div>` : '';
const nummerZeile = (label, n) => n ? `<a class="callrow" href="${telHref(n)}"><span>${esc(label)}</span><b>${esc(n)}</b>${icon('phone')}</a>` : '';
const datei = (url, label) => url ? `<div class="btns">${btn(url, /\.pdf($|\?)/i.test(url) || url.startsWith('data:application/pdf') ? 'file-text' : 'external-link', label || t('ui.oeffnen'))}</div>` : '';
const bild = url => url ? `<img class="wimg" src="${esc(bildUrl(url))}" alt="" loading="lazy">` : '';
const txt = v => { const s = tx(v); return s ? `<div class="txt">${par(s)}</div>` : ''; };
window.wlanString = d => `WIFI:T:${d.verschluesselung || 'WPA'};S:${String(d.netz || '').replace(/([\\;,:"])/g, '\\$1')};P:${String(d.passwort || '').replace(/([\\;,:"])/g, '\\$1')};;`;
qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
window.qrSvg = (text, cls = 'qr') => {
  const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make();
  const n = q.getModuleCount(), m = 2; let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" role="img" aria-label="QR-Code"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#111"/></svg>`;
};

/* ---------- Allgemeine Darstellung ---------- */
function feldWert(f, v) {
  const val = (f.t === 'ttext' || f.t === 'tarea') ? tx(v) : v;
  if (val == null || val === '' || val === false) return '';
  switch (f.t) {
    case 'tarea': return `<div class="txt">${par(val)}</div>`;
    case 'url': return `<div class="btns">${btn(val, 'external-link', t('ui.oeffnen'))}</div>`;
    case 'file': return f.accept?.startsWith('image') ? bild(val) : datei(val);
    case 'tel': return nummerZeile(t('feld.' + f.n), val);
    case 'email': return `<div class="btns">${btn('mailto:' + val, 'mail', val, 'ghost')}</div>`;
    case 'time': return `<div class="kv"><span>${esc(t('feld.' + f.n))}</span><b>${esc(t('ui.uhr', { zeit: val }))}</b></div>`;
    case 'select': return f.roh ? '' : `<div class="kv"><span>${esc(t('feld.' + f.n))}</span><b>${esc(t('opt.' + f.n + '.' + val))}</b></div>`;
    case 'text': case 'ttext': return `<div class="kv"><span>${esc(t('feld.' + f.n))}</span><b>${esc(val)}</b></div>`;
    default: return '';
  }
}
const galerie = l => { l = (l || []).filter(Boolean); return l.length ? `<div class="galerie${l.length === 1 ? ' eins' : ''}">${l.map(f => `<a href="${esc(bildUrl(f))}" target="_blank" rel="noopener"><img src="${esc(bildUrl(f))}" alt="" loading="lazy"></a>`).join('')}</div>` : ''; };
function eintrag(felder, it) {
  const kopf = felder.find(f => ['text', 'ttext', 'tarea'].includes(f.t));
  const tags = ['preis', 'entfernung', 'datum', 'zeit'].filter(k => it[k]).map(k => `<span class="tag">${esc(it[k])}</span>`).join('');
  let h = `<div class="item"><div class="item-h">${it.farbe ? `<i class="dot" style="background:${esc(it.farbe)}"></i>` : ''}<b>${esc(tx(it[kopf.n]))}</b>${tags}</div>`;
  for (const f of felder) {
    if (f === kopf || ['preis', 'entfernung', 'datum', 'zeit', 'farbe'].includes(f.n) || !it[f.n]) continue;
    if (f.t === 'fotos') h += galerie(it[f.n]);
    else if (f.n === 'adresse') h += `<div class="muted">${esc(it.adresse)}</div>${kartenBtns(it.adresse)}`;
    else if (f.t === 'tel') h += `<div class="btns">${btn(telHref(it[f.n]), 'phone', it[f.n])}</div>`;
    else if (f.t === 'text') h += `<div class="muted">${esc(it[f.n])}</div>`;
    else if (f.t === 'select') h += `<div class="muted">${esc(t('opt.' + f.n + '.' + it[f.n]))}</div>`;
    else h += feldWert(f, it[f.n]);
  }
  return h + '</div>';
}
const leerItem = it => !Object.values(it || {}).some(v => v && (typeof v !== 'object' || Object.values(v).some(Boolean)));
function generisch(def, d) {
  return def.felder.map(f => {
    if (f.t === 'list') { const l = (d[f.n] || []).filter(it => !leerItem(it)); return l.length ? `<div class="items">${l.map(it => eintrag(f.felder, it)).join('')}</div>` : ''; }
    if (f.t === 'group') return leerItem(d[f.n]) ? '' : `<h3 class="sub">${esc(t('feld.' + f.n))}</h3><div class="items">${eintrag(f.felder, d[f.n])}</div>`;
    if (f.n === 'icon' || f.t === 'hex' || f.t === 'hint' || f.t === 'geo') return '';
    return feldWert(f, d[f.n]);
  }).join('');
}

/* ---------- Besondere Widgets ---------- */
const SPEZIAL = {
  oepnv: d => { const l = [...(d.url ? [{ url: d.url }] : []), ...(d.links || [])].filter(x => x?.url);
    return `${d.haltestelle ? `<div class="kv big"><span>${t('feld.haltestelle')}</span><b>${esc(d.haltestelle)}</b></div>` : ''}${tx(d.entfernung) ? `<div class="kv"><span>${t('feld.entfernung')}</span><b>${esc(tx(d.entfernung))}</b></div>` : ''}${txt(d.beschreibung)}
    ${l.length ? `<div class="btns col">${l.map(x => btn(x.url, 'external-link', tx(x.name) || t('gast.fahrplan'))).join('')}</div>` : ''}`; },
  wlan: d => `<div class="wifi"><div class="kv big"><span>${t('gast.netz')}</span><b>${esc(d.netz)}</b></div>
    <div class="kv big"><span>${t('gast.passwort')}</span><b class="mono">${esc(d.passwort)}</b></div>
    ${d.passwort ? `<button class="btn" data-copy="${esc(d.passwort)}">${icon('copy')}<span>${t('ui.kopieren')}</span></button>` : ''}
    ${d.netz ? `<figure class="wifi-qr">${qrSvg(wlanString(d))}<figcaption>${t('gast.wlanQr')}</figcaption></figure>` : ''}</div>${txt(d.hinweis)}`,
  checkin: d => `<div class="times"><div><span>${t('gast.checkin')}</span><b>${d.checkinVon ? esc(d.checkinBis ? t('gast.zwischen', { von: d.checkinVon, bis: d.checkinBis }) : t('gast.ab', { zeit: d.checkinVon })) : '–'}</b></div>
    <div><span>${t('gast.checkout')}</span><b>${d.checkout ? esc(t('gast.bis', { zeit: d.checkout })) : '–'}</b></div></div>${txt(d.hinweis)}`,
  anreise: (d, u) => { const a = d.adresse || u.adresse, ziel = d.lat && d.lon ? `${d.lat},${d.lon}` : a;
    return `<div class="kv big"><span>${t('feld.adresse')}</span><b>${esc(a)}</b></div>${kartenBtns(ziel)}${txt(d.beschreibung)}`; },
  wetter: (d, u) => `<div class="wetter" data-lat="${esc(u.lat)}" data-lon="${esc(u.lon)}">${t('wetter.laden')}</div>`,
  pdf: d => `${txt(d.beschreibung)}${datei(d.datei, t('gast.pdfOeffnen'))}`,
  geraete: d => `${bild(d.bild)}${txt(d.anleitung)}${datei(d.datei, t('gast.anleitungPdf'))}`,
  kontakt: d => {
    const k = [d.telefon && btn(telHref(d.telefon), 'phone', t('ui.anrufen')), d.whatsapp && btn('https://wa.me/' + intl(d.whatsapp), 'message-circle', 'WhatsApp', 'ghost'),
      d.email && btn('mailto:' + d.email, 'mail', t('ui.mail'), 'ghost'), d.signal && btn('https://signal.me/#p/+' + intl(d.signal), 'message-circle', 'Signal', 'ghost'),
      d.telegram && btn('https://t.me/' + String(d.telegram).replace(/^@/, '').replace(/^\+/, '+'), 'send', 'Telegram', 'ghost'), d.facebook && btn(d.facebook, 'message-circle', 'Messenger', 'ghost')].filter(Boolean).join('');
    return `${d.name ? `<div class="kv big"><span>${t('feld.name')}</span><b>${esc(d.name)}</b></div>` : ''}
      ${d.telefon || d.email ? `<div class="kv"><span>${esc(d.telefon || '')}</span><b>${esc(d.email || '')}</b></div>` : ''}
      ${k ? `<div class="btns">${k}</div>` : ''}
      ${d.erreichbarVon ? `<div class="kv"><span>${t('feld.erreichbar')}</span><b>${esc(t('gast.zwischen', { von: d.erreichbarVon, bis: d.erreichbarBis || '–' }))}</b></div>` : ''}${txt(d.hinweis)}`;
  },
  hausregeln: d => (d.regeln || []).length ? `<ul class="rules">${d.regeln.map(r => `<li>${icon('check')}<span>${esc(tx(r))}</span></li>`).join('')}</ul>` : '',
  notfall: (d, u) => `<div class="callout">${icon('map-pin')}<div><span>${t('gast.adresseNotruf')}</span><b>${esc(u.adresse)}</b></div></div>
    <div class="calls">${nummerZeile(t('feld.notruf'), d.notruf)}${nummerZeile(t('feld.rettung'), d.rettung !== d.notruf ? d.rettung : '')}${nummerZeile(t('feld.feuerwehr'), d.feuerwehr !== d.notruf ? d.feuerwehr : '')}${nummerZeile(t('feld.polizei'), d.polizei)}
    ${(d.weitere || []).filter(x => x.nummer).map(x => nummerZeile(tx(x.name), x.nummer)).join('')}</div>
    ${['krankenhaus', 'apotheke', 'kinderarzt'].map(g => leerItem(d[g]) ? '' : `<h3 class="sub">${t('feld.' + g)}</h3><div class="items">${eintrag(TYP.notfall.felder.find(f => f.n === g).felder, d[g])}</div>`).join('')}`,
  muell: d => `<div class="items">${(d.tonnen || []).filter(x => x.methode && x.methode !== 'keine' || tx(x.inhalt)).map(x => `<div class="item"><div class="item-h"><i class="dot" style="background:${esc(x.farbe || '#999')}"></i><b>${esc(tx(x.name))}</b>${x.methode ? `<span class="tag">${esc(t('opt.methode.' + x.methode))}</span>` : ''}</div>${txt(x.inhalt)}</div>`).join('')}</div>${txt(d.abholung)}`,
  parken: d => `${txt(d.beschreibung)}${d.datei && /^data:image|\.(jpe?g|png|webp|gif)$/i.test(d.datei) ? bild(d.datei) : datei(d.datei, t('gast.parkausweis'))}`,
  taxi: d => `${d.name ? `<div class="kv big"><span>${t('feld.name')}</span><b>${esc(d.name)}</b></div>` : ''}${nummerZeile(t('typ.taxi'), d.telefon)}${txt(d.hinweis)}`,
  verleih: d => `${bild(d.bild)}<div class="btns tags"><span class="tag">${esc(t('opt.art.' + (d.art || 'sonstiges')))}</span><span class="tag">${esc(t('opt.anbieter.' + (d.anbieter || 'eigen')))}</span>${d.reservierung ? `<span class="tag warn">${t('gast.reservierung')}</span>` : ''}</div>
    ${txt(d.beschreibung)}${tx(d.preise) ? `<div class="kv"><span>${t('feld.preise')}</span><b>${esc(tx(d.preise))}</b></div>` : ''}${tx(d.verfuegbarkeit) ? `<div class="kv"><span>${t('feld.verfuegbarkeit')}</span><b>${esc(tx(d.verfuegbarkeit))}</b></div>` : ''}
    <div class="btns">${d.telefon ? btn(telHref(d.telefon), 'phone', t('ui.anrufen')) : ''}${d.email ? btn('mailto:' + d.email, 'mail', t('ui.mail'), 'ghost') : ''}</div>`,
  social: d => `<div class="btns">${(d.kanaele || []).filter(k => k.url).map(k => btn(k.url, k.plattform === 'website' ? 'globe' : 'share-2', t('opt.plattform.' + (k.plattform || 'sonstiges')), 'ghost')).join('')}</div>`,
  bewertungen: d => {
    const links = [d.google && btn(d.google, 'star', 'Google'), d.tripadvisor && btn(d.tripadvisor, 'star', 'Tripadvisor', 'ghost'), ...(d.weitere || []).filter(x => x.url).map(x => btn(x.url, 'star', x.name || t('ui.oeffnen'), 'ghost'))].filter(Boolean).join('');
    const linksHtml = `${txt(d.text) || `<p>${t('gast.bewertenText')}</p>`}<div class="btns">${links}</div>`;
    if (!d.umfrage) return linksHtml;
    const feedbackLink = 'mailto:fewolandglueck@gmx.de?subject=' + encodeURIComponent('Anregungen / Verbesserungsvorschläge FeWo Landglück');
    return `<div class="umfrage"><p class="frage">${t('gast.wieWars')}</p><div class="btns"><button class="btn" data-umfrage="gut">${icon('thumbs-up')}<span>${t('gast.gut')}</span></button>${btn(feedbackLink, 'message-square', t('gast.anregungen'), 'ghost')}</div></div>
      <div class="u-gut" hidden>${linksHtml}</div>`;
  },
  tresor: d => {
    const links = (d.anleitungslinks || []).filter(l => /^https?:\/\/[^\s]+$/i.test(l?.url?.trim() || ''));
    return `${txt(d.ort)}${d.code ? `<details class="code"><summary>${icon('lock')}<span>${t('gast.codeZeigen')}</span></summary><b class="mono">${esc(d.code)}</b></details>` : ''}${txt(d.anleitung)}
      ${links.length ? `<div class="items tresor-links">${links.map(l => `<div class="item">
        ${btn(l.url.trim(), 'external-link', tx(l.titel) || t('gast.videoAnsehen'))}${txt(l.beschreibung)}
      </div>`).join('')}</div>` : ''}`;
  },
  eigenes: d => `${bild(d.bild)}${tx(d.inhalt) ? `<div class="rich">${sauber(tx(d.inhalt))}</div>` : txt(d.text)}${d.url ? `<div class="btns">${btn(d.url, 'external-link', t('ui.oeffnen'))}</div>` : ''}`,
};
window.widgetTitel = w => tx(w.titel) || t('typ.' + w.typ);
window.widgetIcon = w => w.daten?.icon || TYP[w.typ]?.icon || 'info';
window.widgetInhalt = (w, u) => {
  const def = TYP[w.typ]; if (!def) return '';
  const h = (SPEZIAL[w.typ] || (d => generisch(def, d)))(w.daten || {}, u).replace(/<div class="(btns|items)"><\/div>/g, '').trim();
  const fo = (w.daten?.fotos || []).filter(Boolean);
  const gal = galerie(fo);
  return (h + gal) || `<p class="muted">${t('gast.keineInhalte')}</p>`;
};

/* ---------- Wetter (Open-Meteo, ohne Schlüssel) ---------- */
const WMO = c => c === 0 ? [0, 'sun'] : c <= 2 ? [1, 'cloud-sun'] : c === 3 ? [2, 'cloud'] : c <= 48 ? [3, 'cloud-fog'] : c <= 57 ? [4, 'cloud-drizzle'] : c <= 67 ? [5, 'cloud-rain'] : c <= 77 ? [6, 'cloud-snow'] : c <= 82 ? [7, 'cloud-rain'] : c <= 86 ? [6, 'cloud-snow'] : [8, 'cloud-lightning'];
window.ladeWetter = async el => {
  const { lat, lon } = el.dataset;
  try {
    if (!lat || !lon) throw 0;
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FBerlin&forecast_days=4`);
    if (!r.ok) throw 0;
    const w = await r.json(), [ci, cic] = WMO(w.current.weather_code);
    const tag = (s, i) => i === 0 ? t('wetter.heute') : i === 1 ? t('wetter.morgen') : new Date(s + 'T12:00').toLocaleDateString(t('_locale'), { weekday: 'long' });
    el.innerHTML = `<div class="now">${icon(cic, 'xl')}<div><b class="temp">${Math.round(w.current.temperature_2m)}°</b><span>${t('wetter.c' + ci)} · ${t('wetter.wind', { wert: Math.round(w.current.wind_speed_10m) })}</span></div></div>
      <div class="days">${w.daily.time.map((s, i) => { const [, dic] = WMO(w.daily.weather_code[i]); return `<div class="day"><span>${esc(tag(s, i))}</span>${icon(dic)}<b>${Math.round(w.daily.temperature_2m_max[i])}° <small>${Math.round(w.daily.temperature_2m_min[i])}°</small></b><small>${t('wetter.regen', { wert: w.daily.precipitation_probability_max[i] ?? 0 })}</small></div>`; }).join('')}</div>
      <p class="muted small">${t('wetter.quelle')}</p>`;
    return { temp: Math.round(w.current.temperature_2m), icon: cic, text: t('wetter.c' + ci) };
  } catch { el.innerHTML = `<p class="muted">${t('wetter.fehler')}</p>`; }
};
window.esc = esc; window.par = par;
}
