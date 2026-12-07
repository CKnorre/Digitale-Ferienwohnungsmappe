# Digitale Gästemappe

Eine rein browserbasierte Gästemappe für Ferienwohnungen. Kein Server, keine Datenbank: alles läuft als statische Webseite, z. B. kostenlos auf GitHub Pages.

## Aufbau

| Datei / Ordner | Inhalt |
|---|---|
| `index.html` | Einstieg für Gäste und Verwaltung |
| `data/daten.json` | **Alle Inhalte** (Unterkünfte, Widgets, Einstellungen) |
| `i18n/de.json`, `i18n/en.json` | Alle Oberflächentexte je Sprache |
| `js/` | Programmcode (Gästeansicht, Verwaltung, Widgets, Hausregel-Vorlagen) |
| `css/app.css` | Gestaltung |
| `img/`, `dateien/` | Bilder und hochgeladene PDFs |

## Adressen

- Gästeansicht: `https://cknorre.github.io/Digitale-Ferienwohnungsmappe/` (oder `…/#landglueck`)
- Verwaltung: `…/#verwaltung`
- Sicherer Link: `…/#landglueck--k<schlüssel>` (wird in der Verwaltung erzeugt)
- Gerät direkt öffnen: `…/#landglueck--w-<widget>` (für Geräte-QR-Codes)

## Einrichtung auf GitHub Pages (einmalig, ca. 10 Minuten)

1. Auf github.com ein neues Repository `Digitale-Ferienwohnungsmappe` anlegen, Sichtbarkeit **Public** (GitHub Pages ist im kostenlosen Tarif nur für öffentliche Repositories verfügbar).
2. Alle Dateien dieses Ordners hochladen („Add file → Upload files“).
3. Im Repository: *Settings → Pages → Source: Deploy from a branch → main / (root)* → Save. Nach 1–2 Minuten ist die Seite unter `https://cknorre.github.io/Digitale-Ferienwohnungsmappe/` erreichbar.
4. Zugangsschlüssel für den „Veröffentlichen“-Knopf: *GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*. Nur das Repository `Digitale-Ferienwohnungsmappe` auswählen, Berechtigung **Contents: Read and write**. Token kopieren.
5. Gästemappe öffnen → `#verwaltung` → Einstellungen: GitHub-Benutzer, Repository, Token und die Internetadresse eintragen.

## Inhalte pflegen

1. `…/#verwaltung` öffnen, Unterkunft und Widgets bearbeiten. Änderungen werden sofort im Browser als Entwurf gespeichert („Ungespeicherte Änderungen“).
2. **Veröffentlichen** klicken: Die Daten werden als `data/daten.json` ins Repository geschrieben. Gäste sehen die Änderung nach 1–2 Minuten.
3. Ohne GitHub-Token geht es auch: *Datei → daten.json herunterladen* und die Datei im Repository bzw. per FTP auf dem eigenen Webspace ersetzen.

## Sichtbarkeit und sichere Links

Jedes Widget hat zwei Schalter:

- **Im QR-Code anzeigen**: öffentlich, für alle mit der Adresse.
- **Im sicheren Link anzeigen**: zusätzlich für Gäste mit dem sicheren Link.

Widgets, die *nur* im sicheren Link sichtbar sind (z. B. Schlüsseltresor), werden beim Veröffentlichen mit AES-256 verschlüsselt. In `daten.json` steht dann nur Geheimtext. Den Hauptschlüssel kennt nur der Browser des Vermieters (Bereich „Hauptschlüssel“ in der Unterkunft, bitte sicher notieren).

Ein sicherer Link gilt 1–30 Tage. Ein neuer Link ersetzt den alten. Abgelaufene Links werden beim nächsten Veröffentlichen endgültig entfernt. Wichtig: Wer den Link einmal geöffnet hat, konnte die Inhalte sehen. Den Tresor-Code daher zwischen Gästen ändern.

## Neue Sprache hinzufügen

1. `i18n/en.json` kopieren, z. B. als `i18n/nl.json`, `_name` und `_locale` anpassen und alle Texte übersetzen.
2. In der Verwaltung unter Einstellungen → Sprachen den Kürzel `nl` hinzufügen.
3. Die Inhalte (Texte der Widgets) in der Verwaltung über „Inhalte bearbeiten auf: NL“ übersetzen. Leere Felder zeigen automatisch die Standardsprache.

Hausregel-Vorlagen liegen in `js/regeln.js` und bekommen je Regel einen weiteren Sprachschlüssel.

## Externe Dienste

- Wetter: Open-Meteo (ohne Konto, ohne Cookies). Die IP-Adresse des Gastes wird dabei an open-meteo.com übertragen. In der Datenschutzerklärung erwähnen.
- Koordinaten und Notfall-Suche (nur in der Verwaltung): OpenStreetMap Nominatim und Overpass.
- Keine Google Fonts, keine Tracker.

## Lizenzen

Icons: Lucide (ISC). QR-Code: qrcode-generator von Kazuhiko Arase (MIT).
