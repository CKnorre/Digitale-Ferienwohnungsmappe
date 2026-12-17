const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const source = fs.readFileSync(process.env.UMSATZ_JS || path.join(__dirname, '../js/umsatz.js'), 'utf8');
const future = '2027-01-03';
const arrival = '2027-01-01';
const key = 'gm-umsatz';
const head = 'Buchungsnummer;Anreise;Abreise;Gast;Preis';
const full = head + ';Provision;Zahlungsgebühr';
const status = head + ';Status';
const booking = '4711;' + arrival + ';' + future + ';Testgast;240,00';
const file = (header, row) => new Blob([header + '\n' + row + '\n']);
function app(old = []) {
  const values = new Map([[key, JSON.stringify({ buchungen: old })]]);
  let csv;
  const sandbox = { window: {}, Blob, TextDecoder, Uint8Array, setTimeout: () => 0, clearTimeout() {}, heute: () => "2026-12-17",
    ls: { get: k => values.get(k), set: (k, v) => values.set(k, v) },
    document: { createElement: () => ({ click() {} }) },
    URL: { createObjectURL(blob) { csv = blob; return 'blob:local-test'; }, revokeObjectURL() {} }
  };
  vm.runInNewContext(source.replace('daten: () => D', 'daten: () => D, csvExport'), sandbox);
  const api = sandbox.window._umsatz;
  return { ...api, rows: () => api.daten().buchungen, exported: async () => { api.csvExport(); return csv.text(); } };
}
test('Storno unter derselben Nummer bleibt als Datensatz, aber ohne Umsatz und Nächte', async () => {
  const a = app();
  await a.importiere(file(full, booking + ';28,80;3,36'));
  a.rows()[0].notiz = 'Testnotiz';
  const reply = await a.importiere(file(status, '4711;;;;;Storniert'));
  assert.equal(reply.storno, 1);
  assert.equal(a.rows()[0].notiz, 'Testnotiz');
  assert.equal(a.rows()[0].gebuehr, 3.36);
  assert.equal(a.summe(a.rows()).netto, 0);
  assert.equal(a.summe(a.rows()).naechte, 0);
  assert.equal(a.summe(a.rows()).n, 0);
  assert.doesNotMatch(await a.exported(), /Testgast/);
});
test('Storno vor Original: alter Export reaktiviert ihn nicht', async () => {
  const a = app();
  await a.importiere(file(status, booking + ';Cancelled by guest'));
  await a.importiere(file(status, booking + ';Confirmed'));
  assert.equal(a.rows().length, 1);
  assert.equal(a.rows()[0].storniert, true);
  assert.equal(a.summe(a.rows()).netto, 0);
});
test('Importreihenfolge ändert bekannte Provision und Gebühr nicht', async () => {
  for (const order of [[true, false], [false, true]]) {
    const a = app();
    for (const detailed of order) await a.importiere(detailed ? file(full, booking + ';31,00;3,36') : file(head, booking));
    assert.equal(a.rows().length, 1);
    assert.equal(a.rows()[0].kommission, 31);
    assert.equal(a.rows()[0].gebuehr, 3.36);
    assert.equal(a.summe(a.rows()).netto, 205.64);
  }
});
test('Leere und unlesbare Beträge überschreiben nichts; eine explizite Null schon', async () => {
  const a = app();
  await a.importiere(file(full, booking + ';31;3,36'));
  await a.importiere(file(full, booking + ';;—'));
  assert.equal(a.rows()[0].kommission, 31);
  assert.equal(a.rows()[0].gebuehr, 3.36);
  await a.importiere(file(full, booking + ';0,00;0,00'));
  assert.equal(a.rows()[0].kommission, 0);
  assert.equal(a.rows()[0].gebuehr, 0);
});
test('Nicht zuordenbares Storno ohne Nummer verändert keine Buchung', async () => {
  const a = app();
  await a.importiere(file(head, booking));
  const result = await a.importiere(file(status, ';' + arrival + ';' + future + ';;240;Storniert'));
  assert.equal(result.stornoOffen, 1);
  assert.equal(a.rows().length, 1);
  assert.equal(a.summe(a.rows()).n, 1);
});
test('Altbestand ohne Metadaten bleibt nach unvollständigem Import intakt', async () => {
  const a = app([{id:'alt', nr:'4711', kanal:'booking', anreise:arrival, abreise:future,
    gast:'Testgast', brutto:240, kommission:31, gebuehr:3.36, notiz:'Behalten'}]);
  await a.importiere(file(head, booking));
  assert.equal(a.rows()[0].id, 'alt');
  assert.equal(a.rows()[0].notiz, 'Behalten');
  assert.equal(a.summe(a.rows()).netto, 205.64);
  assert.match(await a.exported(), /205,64/);
});
