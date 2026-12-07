/* Zähler für die Digitale Gästemappe – Cloudflare Worker mit KV-Namespace „ZAEHLER“.
   Speichert nur Tageszähler je Unterkunft (keine IP-Adressen, keine Cookies, keine Geräte-Kennungen).
   POST /hit   Body (Text/JSON): {"u":"unterkunft","art":"qr|link|direkt|widget","w":"widget-id"}
   GET  /stats?u=unterkunft&tage=30  → {"summe":{qr,link,direkt,widget},"widgets":{id:n},"tage":{"2026-12-07":{…}}} */
const ERLAUBT = ['https://cknorre.github.io'];   // Herkunft der Gästemappe; bei eigener Domain ergänzen
const ARTEN = ['qr', 'link', 'direkt', 'widget'];
const ok = /^[a-z0-9-]{1,40}$/;

const cors = origin => ({
  'Access-Control-Allow-Origin': ERLAUBT.includes(origin) ? origin : ERLAUBT[0],
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Vary': 'Origin',
});
const antwort = (daten, origin, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(origin) } });
const tag = (minus = 0) => new Date(Date.now() - minus * 864e5).toISOString().slice(0, 10);

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(origin) });

    if (url.pathname === '/hit' && req.method === 'POST') {
      if (!ERLAUBT.includes(origin)) return antwort({ fehler: 'herkunft' }, origin, 403);
      let b; try { b = JSON.parse(await req.text()); } catch { return antwort({ fehler: 'json' }, origin, 400); }
      if (!ok.test(b.u || '') || !ARTEN.includes(b.art)) return antwort({ fehler: 'daten' }, origin, 400);
      const key = `s:${b.u}:${tag()}`;
      const d = (await env.ZAEHLER.get(key, 'json')) || { qr: 0, link: 0, direkt: 0, widget: 0, w: {} };
      d[b.art]++;
      if (b.art === 'widget' && ok.test(b.w || '')) d.w[b.w] = (d.w[b.w] || 0) + 1;
      await env.ZAEHLER.put(key, JSON.stringify(d), { expirationTtl: 60 * 864e2 }); // nach 60 Tagen automatisch gelöscht
      return antwort({ ok: true }, origin);
    }

    if (url.pathname === '/stats' && req.method === 'GET') {
      const u = url.searchParams.get('u') || '', n = Math.min(60, Math.max(1, +url.searchParams.get('tage') || 30));
      if (!ok.test(u)) return antwort({ fehler: 'daten' }, origin, 400);
      const tage = {}, summe = { qr: 0, link: 0, direkt: 0, widget: 0 }, widgets = {};
      const liste = await Promise.all([...Array(n)].map((_, i) => tag(i)).map(async t => [t, await env.ZAEHLER.get(`s:${u}:${t}`, 'json')]));
      for (const [t, d] of liste) {
        if (!d) continue;
        tage[t] = d;
        for (const a of ARTEN) summe[a] += d[a] || 0;
        for (const [id, c] of Object.entries(d.w || {})) widgets[id] = (widgets[id] || 0) + c;
      }
      return antwort({ summe, widgets, tage }, origin);
    }
    return antwort({ fehler: 'unbekannt' }, origin, 404);
  },
};
