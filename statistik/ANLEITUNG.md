# Aufrufstatistik einrichten (kostenlos, ca. 10 Minuten)

Die Gästemappe ist eine reine Webseite und kann selbst nichts zählen. Ein kleiner, kostenloser
**Cloudflare Worker** übernimmt das. Er speichert nur Tageszahlen je Unterkunft:
QR-Scans, Aufrufe über sichere Links, direkte Aufrufe und geöffnete Widgets.
Keine Cookies, keine IP-Adressen, keine Geräte-Kennungen. Die Zahlen werden nach 60 Tagen automatisch gelöscht.
Dein eigener Browser (mit GitHub-Verbindung) und die Entwurfsvorschau werden nicht mitgezählt.

Kostenloser Rahmen bei Cloudflare: 100.000 Aufrufe und 1.000 Zählungen pro Tag – für eine Ferienwohnung mehr als genug.

## 1. Konto anlegen
1. https://dash.cloudflare.com/sign-up öffnen, mit E-Mail und Passwort registrieren, E-Mail bestätigen.
2. Eine Domain oder Zahlungsdaten brauchst du **nicht**.

## 2. Speicher anlegen (KV)
1. Links im Menü **Storage & Databases → Workers KV** (je nach Ansicht auch „KV“) öffnen.
2. **Create instance / Create namespace** klicken, Name: `gaestemappe-statistik`, speichern.

## 3. Worker anlegen
1. Links **Compute → Workers & Pages** öffnen, **Create** klicken.
2. **Start with Hello World!** wählen, Name: `gaestemappe-statistik`, **Deploy** klicken.
3. **Edit code** klicken, den gesamten Beispielcode löschen und den Inhalt der Datei
   [`statistik/worker.js`](worker.js) aus diesem Repository einfügen. Oben rechts **Deploy** klicken.

## 4. Speicher mit dem Worker verbinden
1. Im Worker auf **Settings → Bindings → Add binding** (oder „Add“) gehen.
2. **KV namespace** wählen.
3. Variable name: `ZAEHLER` (genau so, in Großbuchstaben). Namespace: `gaestemappe-statistik`. Speichern bzw. **Deploy**.

## 5. Adresse in der Gästemappe eintragen
1. Die Adresse des Workers kopieren, sie steht auf der Worker-Übersicht und sieht so aus:
   `https://gaestemappe-statistik.DEINNAME.workers.dev`
2. In der Gästemappe **Verwaltung → Einstellungen → Statistik-Adresse** einfügen.
3. **Veröffentlichen** klicken.

Danach zeigt jede Unterkunftskarte in der Verwaltung die Zahlen der letzten 30 Tage.

## Wichtig: QR-Codes neu drucken
Nur QR-Codes, die ab jetzt aus der Verwaltung erzeugt werden, enthalten die Markierung `?src=qr`.
Ältere, bereits gedruckte QR-Codes zählen als „direkter Aufruf“. Für saubere Zahlen den QR-Code neu drucken.

## Eigene Domain?
Läuft die Gästemappe später unter einer anderen Adresse als `https://cknorre.github.io`, diese oben in
`worker.js` bei `ERLAUBT` ergänzen und den Worker neu bereitstellen.

## Textbaustein für die Datenschutzerklärung
> **Reichweitenmessung der digitalen Gästemappe**
> Um zu erfahren, wie oft unsere digitale Gästemappe genutzt wird, zählen wir Seitenaufrufe und das Öffnen einzelner
> Informationsbereiche. Dazu sendet Ihr Browser beim Aufruf eine Nachricht an einen Dienst der Cloudflare, Inc.
> (101 Townsend St, San Francisco, CA 94107, USA), die wir als Auftragsverarbeiter einsetzen. Gespeichert werden
> ausschließlich Tageszahlen (z. B. „12 Aufrufe über QR-Code am 07.12.“), keine IP-Adressen, keine Cookies und keine
> Kennungen Ihres Geräts; ein Rückschluss auf Ihre Person ist uns nicht möglich. Die Zahlen werden nach 60 Tagen gelöscht.
> Für die technische Übermittlung verarbeitet Cloudflare kurzzeitig Ihre IP-Adresse. Cloudflare ist unter dem
> EU-US Data Privacy Framework zertifiziert. Rechtsgrundlage ist unser berechtigtes Interesse an der Verbesserung
> unseres Gästeangebots (Art. 6 Abs. 1 lit. f DSGVO). Da keine Informationen auf Ihrem Gerät gespeichert oder
> ausgelesen werden, die nicht für den Dienst erforderlich sind, ist keine Einwilligung nach § 25 TDDDG nötig.

Hinweis: Dies ist ein Formulierungsvorschlag, keine Rechtsberatung.
