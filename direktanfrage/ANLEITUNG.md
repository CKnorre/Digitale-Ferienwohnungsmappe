# Direktanfrage für FeWo Landglück

Die öffentliche Seite `#direktanfrage` ist über die Gästemappe erreichbar und lässt sich über **Link teilen** weitergeben. Auf Geräten ohne Teilen-Menü kopiert **Link kopieren** die öffentliche Adresse. Als Lesezeichen lässt sich der Link über das Browsermenü speichern. Die Anfrage ist unverbindlich. Vor einer Zusage den Zeitraum im Booking.com-Extranet prüfen und dort sperren.

## Booking-Kalender verbinden

1. Melde dich bei Cloudflare an und öffne **Workers & Pages → Create application → Create Worker**. Erstelle einen separaten Worker, zum Beispiel `landglueck-direktanfrage`. Der Statistik-Worker kann weiterlaufen.
2. Öffne beim neuen Worker **Edit code**, ersetze den Beispielcode durch den Inhalt von [worker.js](worker.js) und klicke **Deploy**.
3. Öffne **Settings → Variables and Secrets → Add**. Wähle **Secret**, nenne es `BOOKING_ICAL_URL` und füge dort den privaten Booking-Exportlink ein. Wenn Booking.com die Auswahl anbietet, exportiere gebuchte **und** geschlossene Zeiträume. [Cloudflare-Anleitung für Secrets](https://developers.cloudflare.com/workers/configuration/secrets/#via-the-dashboard)
4. Öffne die öffentliche Worker-Adresse mit `/kalender` am Ende. Du solltest `belegt`, `geprueft` und `versand` sehen. Bei `belegt: []` wurden keine aktuellen Sperren gefunden. Fehlt `belegt` ganz, hat der Abruf nicht funktioniert. In diesem Fall den Export und die Schreibweise von `BOOKING_ICAL_URL` prüfen.
5. Kopiere die öffentliche Worker-Adresse **ohne** `/kalender` in **Gästemappe → Verwaltung → Einstellungen → Öffentliche Adresse für Direktanfragen**. Gehe zurück zur Übersicht und klicke **Veröffentlichen**.
6. Öffne die Direktanfrage, prüfe einen gebuchten Termin und teste eine manuelle Sperre. Der Worker verwendet einen erfolgreichen Abruf für bis zu fünf Minuten erneut. Auch Booking.com kann mit Verzögerung liefern. Prüfe deshalb vor jeder Zusage das Extranet.

Der Booking-Link gehört ausschließlich in das geschützte Feld bei Cloudflare. Die öffentliche Schnittstelle liefert nur die Belegungszeiträume und den Abrufzeitpunkt. Für die Verfügbarkeit sind die Anreise und die folgenden Nächte belegt. Der Abreisetag am Ende einer Belegung kann wieder ein Anreisetag sein. Die Seite kennzeichnet freie Nächte als vorläufige Auskunft. Bei Ausfall des Exports bleibt das Anfrageformular verfügbar.

## E-Mail-Versand

Standardmäßig öffnet das Formular einen vorbereiteten Entwurf an `fewolandglueck@gmx.de`. Der Gast sendet ihn aus seinem E-Mail-Programm ab.

Für den Versand direkt aus der Seite brauchst du eine eigene Absenderdomain in **Cloudflare Email Service**. Richte eine Absenderadresse dieser Domain ein und bestätige `fewolandglueck@gmx.de` als Empfänger. Die E-Mail kommt an diese GMX-Adresse. Beim Antworten ist die E-Mail-Adresse des Gasts eingetragen. [Cloudflare Email Service einrichten](https://developers.cloudflare.com/email-service/get-started/send-emails/)

Der Worker braucht `MAIL_VON` (Absenderadresse), `MAIL` (E-Mail-Bindung für das GMX-Ziel) und `ANFRAGE_LIMIT` (Versandbegrenzung). Die Versandbegrenzung kannst du mit Wrangler beim Veröffentlichen einrichten. Lege die folgende `wrangler.toml` in einen separaten lokalen Ordner neben eine Kopie von `worker.js`. Ersetze den Worker-Namen und die Beispiel-Absenderadresse. Verwende eine freie numerische `namespace_id` in deinem Cloudflare-Konto. Die Konfiguration enthält keine privaten Links oder Zugangsdaten.

```toml
name = "landglueck-direktanfrage"
main = "worker.js"
compatibility_date = "2026-12-10"
workers_dev = true
keep_vars = true

[vars]
MAIL_VON = "anfragen@deine-domain.de"

[[send_email]]
name = "MAIL"
destination_address = "fewolandglueck@gmx.de"

[[ratelimits]]
name = "ANFRAGE_LIMIT"
namespace_id = "14501"
simple = { limit = 3, period = 60 }
```

Mit `npx wrangler@latest login` meldest du dich im Browser an und mit `npx wrangler@latest deploy` veröffentlichst du die Konfiguration. Prüfe danach, dass `/kalender` den Wert `versand: true` meldet, und schicke über die veröffentlichte Gästemappe eine Testanfrage. [E-Mail-Bindung](https://developers.cloudflare.com/email-service/configuration/send-bindings/) · [Versandbegrenzung](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Der Worker legt keine Anfrage-Datenbank an. Anfragen werden nur für den Versand verarbeitet. Angaben zum Kontaktformular und zum gewählten Versandweg kannst du in deiner Datenschutzerklärung ergänzen.
