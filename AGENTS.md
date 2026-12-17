# AGENTS.md – Übergabe für KI-Assistenten (Codex, Claude & Co.)

Diese Datei ist die Arbeitsgrundlage für jeden Coding-Agenten. Lies sie zuerst ganz.
**Pflicht:** Nach jeder Änderung den Abschnitt „Stand“ und „Offene Punkte“ aktualisieren und mit committen.
Antworte Peter auf Deutsch, kurz und ohne Fachjargon.

## Projekt
Digitale Gästemappe für die Ferienwohnung „Landglück“ (Westenborkener Straße 24, 46325 Borken) von Peter (Familie Knorre).
Ein QR-Code in der Wohnung ersetzt die Papiermappe. Funktional angelehnt an gastinfo.eu, aber **kein** Branding, Design oder Text von dort übernehmen.

- Live: https://cknorre.github.io/Digitale-Ferienwohnungsmappe/
- Verwaltung: https://cknorre.github.io/Digitale-Ferienwohnungsmappe/#verwaltung
- Repo: github.com/CKnorre/Digitale-Ferienwohnungsmappe, Branch `main`, GitHub Pages aus Root.
- Kostenlos, rein browserbasiert, keine Build-Tools, kein Server, kein npm im Projekt.

## Dateien
| Datei | Inhalt |
|---|---|
| `index.html` | lädt `lib/qrcode.js`, `js/icons.js`, `js/regeln.js`, `js/widgets.js`, `js/direkt.js`, `js/app.js`, `js/admin.js`, `js/umsatz.js` (Reihenfolge wichtig) |
| `js/umsatz.js` | Umsatzauswertung `#umsatz` (nur Verwaltung): Buchungen, Booking-Import (CSV/XLSX/HTML-XLS), Monate/Jahr/Gesamt, CSV-Export, verschlüsselte Sicherung `data/umsatz.json` |
| `js/direkt.js`, `direktanfrage/worker.js`, `direktanfrage/ANLEITUNG.md` | Öffentliche Direktanfrage, Monatskalender und separater Cloudflare Worker für Booking-iCal und optionalen Mailversand |
| `js/app.js` | Kern: Zustand `S`, Routing per Hash, Gästeansicht, i18n (`t`, `tx`), Verschlüsselung, Sprachwahl mit Flaggen (`flagge`), `bildUrl` |
| `js/widgets.js` | `TYPEN`/`TYP` (28 Widget-Typen mit Feldern), `ICON_GRUPPEN`, HTML-Sanitizer `sauber`, Renderer `SPEZIAL`, `widgetIcon/-Titel/-Inhalt`, Wetter |
| `js/admin.js` | Verwaltung: Dashboard, Unterkunft bearbeiten, Widget-Dialog `#wdlg`, Links-Dialog, Einstellungen, QR-Seite, Upload, Veröffentlichen, Auto-Übersetzung |
| `js/regeln.js` | Katalog vorgefertigter Hausregeln |
| `js/icons.js` | Lucide-Icons (ISC) als `window.ICONS` (nur SVG-Inhalt). Neue Icons aus dem npm-Paket `lucide-static` (`icons/<name>.svg`, Inhalt zwischen `<svg>` und `</svg>`) einfügen |
| `css/app.css` | eigenes Design (Grün #1f3d2c, Ziegelrot #b0472f, Weizen #e6b84a), Systemschriften (DSGVO) |
| `i18n/<code>.json` | UI-Texte je Sprache: de, en, pl, ru, uk, lt, nl; Metadaten `_name`, `_locale`, `_flagge {vb, svg}` |
| `data/daten.json` | **Alle Inhalte.** Wird von Peter über die Verwaltung geschrieben |
| `statistik/worker.js`, `statistik/ANLEITUNG.md` | optionaler Cloudflare Worker (KV-Binding `ZAEHLER`) für die Aufrufstatistik + Einrichtungsanleitung und Datenschutz-Textbaustein für Peter |
| `dateien/` | hochgeladene Bilder/PDFs (per GitHub-API) |

## Routen (Hash)
`#direktanfrage` (öffentlich, ohne Gast-Link) · `#<id>` Gästeansicht · `#<id>--k<token>` sicherer Link · `#<id>--w-<widgetId>` direkt ein Widget (Geräte-QR) ·
`#verwaltung` · `#umsatz` · `#einstellungen` · `#bearbeiten-<id>` · `#qr-<id>[--w-<wid>]`. Aktuelle Unterkunft-ID: `unterkunft`.

## Konventionen
- **Sprachen:** Inhaltstexte sind Objekte `{de, en, pl, ...}`. `_m` = Liste von Hand geänderter Sprachen (nie überschreiben), `_q` = deutscher Quelltext zum Zeitpunkt der Übersetzung (weicht er ab → neu übersetzen). Deutsch ist Quelle.
- **Auto-Übersetzung** (`autoUebersetzen` in admin.js): läuft im Browser nach Widget-Speichern, beim Veröffentlichen, bei Feldänderung auf Deutsch, Button „Alles übersetzen“. Dienst: `translate.googleapis.com/translate_a/single?client=gtx` (inoffiziell, kostenlos), Fallback MyMemory. DeepL scheitert an CORS. Abschaltbar über `einstellungen.autoUebersetzen === false`.
- **Neue UI-Sprache:** `i18n/en.json` kopieren, übersetzen (Platzhalter wie `{zeit}` exakt behalten), `_name/_locale/_flagge` setzen, Code in `daten.json → einstellungen.sprachen`.
- **Neue UI-Texte:** Schlüssel in **allen** sieben i18n-Dateien ergänzen.
- **Widgets:** Feldtypen text, ttext, tarea, rich (übersetzbar: ttext/tarea/rich), url, tel, email, time, hex, icon, select, check, file, geo, group, list, rules, hint. Symbol pro Widget: `w.daten.icon` (leer = Standard des Typs).
- **Sichtbarkeit:** `w.sichtbar {qr, link}`. Nur-Link-Widgets werden beim Veröffentlichen AES-GCM-verschlüsselt (`u.geheim`), im JSON stehen Platzhalter `{id, typ, sichtbar, gesperrt:true}`. Hauptschlüssel nur in Peters Browser (`localStorage gm-tokens`). Gast-Links `u.links [{id, bis, k}]`, 1–30 Tage, neuer Link ersetzt alten, abgelaufene fliegen beim Veröffentlichen raus. Ablauf wird nur clientseitig geprüft.
- **Veröffentlichen:** Entwurf in `localStorage gm-entwurf`; `ghSchreiben` schreibt per GitHub Contents API (PUT mit sha) mit Peters Fine-grained-Token (`localStorage gm-gh-token`). **Niemals einen Token erfragen, speichern oder committen.**
- **Fotos je Listeneintrag:** Feldtyp `fotos` (Array von Pfaden), z. B. in Restaurants/Sehenswürdigkeiten/Shopping (`ORT`), Events und Extras; Admin `fotoFeld(p, …)` mit `data-k`-Pfad, Gast `galerie()` in `eintrag`.
- **Fotos je Widget:** `w.daten.fotos = [pfad, ...]`, Upload mehrerer Bilder im Widget-Dialog, Galerie unter dem Widget-Inhalt (`widgetInhalt`). Bei Nur-Link-Widgets werden die Pfade mitverschlüsselt, die Bilddateien selbst liegen aber öffentlich (zufälliger Name).
- **Uploads:** Bilder werden auf max. 1600 px (längste Seite) als JPG 80 % verkleinert (~200–400 KB; GitHub Pages: Repo max. 1 GB), HEIC wird mit Meldung abgelehnt; Sofortvorschau über `S.vorschau`/`bildUrl`.
- **Statistik:** `einstellungen.statistikUrl` (Worker-Adresse). Gästeansicht zählt einmal je Besuch (sessionStorage) als `qr` (URL hat `?src=qr`, nur in QR-Codes aus der Verwaltung), `link` (sicherer Link) oder `direkt`, dazu jede Widget-Öffnung (`zaehle` in app.js). Nicht gezählt: Entwurfsvorschau und Browser mit GitHub-Token. Anzeige: Unterkunftskarte in der Übersicht (`ladeStatistik`, letzte 30 Tage). Worker erlaubt nur Origin `https://cknorre.github.io`.
- **Umsatz:** Daten in `localStorage gm-umsatz` `{prozent, bezug: 'abreise'|'anreise', gebuehrProzent, buchungen:[{id, anreise, abreise, gast, kanal: booking|direkt|sonstig, brutto, kommission, gebuehr, nr, notiz}], stand, gesichert}`. Netto = Brutto − Kommission − Servicegebühr für Zahlungen. Monat einer Buchung nach Abreise (umschaltbar; so rechnet auch Bookings Monatsbericht). Getestet mit Peters Booking-Auszahlungs-CSV (Finanzen → Auszahlungen, `month_payouts-JJJJ-MM.csv`: Art, Buchungsnummer, Check-in/Checkout als „15. Nov. 2026“, Betrag, Kommission und Servicegebühr negativ, Netto); Zeilen mit Art ≠ Buchung werden übersprungen. Sicherung: Passwort (`localStorage gm-umsatz-pw`) → PBKDF2-SHA256 250 000 Runden → AES-GCM, Datei `data/umsatz.json` per `ghSchreiben` (automatisch 2,5 s nach Änderung, Commit „Umsatz gesichert (verschlüsselt)“); neuere Sicherung wird beim Öffnen übernommen. **Nie Umsätze im Klartext ins Repo** (Repo ist öffentlich). Texte der Umsatzseite nur auf Deutsch direkt in `umsatz.js` (reine Verwaltungsseite), nur der Menüpunkt `admin.umsatz` steht in allen i18n-Dateien. Booking-Spalten werden über `SPALTEN` erkannt (de/en); Gleiche Buchungsnummer aktualisiert; Stornos bleiben gespeichert, aber ohne Umsatz, Nächte und Umsatz-CSV. Fehlende Gebühren überschreiben keine vorhandenen Beträge.
- Externe Dienste: Open-Meteo (Wetter), Nominatim (Geokodierung), Overpass (Notfall-Suche).
- Code-Stil: kompaktes Vanilla-JS, deutsche Bezeichner, keine Frameworks.

## Arbeitsregeln für Agenten
1. Vor jedem Push `git pull --rebase origin main`: Peter committet `data/daten.json` und `dateien/` selbst über die Verwaltung („Gästemappe aktualisiert“). `daten.json` nie mit einer alten Fassung überschreiben.
2. Vor dem Commit: `node --check js/*.js`; lokal testen mit `python3 -m http.server` und Browser (Handy-Breite 390 px).
3. Echte Zugangsdaten (WLAN, Tresorcode) gehören Peter; nicht in Commits/Antworten wiederholen.
4. Nach jeder Änderung diese Datei aktualisieren (Stand/Offene Punkte) und mit committen.

## Stand (17.12.2026)
- Booking-Import: Stornos bleiben nachvollziehbar und aus den Summen ausgeschlossen; tatsächliche Gebühren bleiben bei unvollständigen Importen erhalten. Regressionstest: `node --test tests/booking-import.test.cjs`.
- Alle 28 Widget-Typen, Gästeansicht, Verwaltung, QR-Codes (PNG/SVG), sichere Links mit Ablauf, Verschlüsselung: fertig und live.
- Sprachen de, en, pl, ru, uk, lt und nl mit Flaggen; Inhalte werden automatisch aus dem Deutschen übersetzt.
- Bild-Upload repariert (Sofortvorschau, HEIC-Meldung, max. 1600 px). Symbol je Widget änderbar, ~220 Icons in 8 Gruppen.
- Fotos: mehrere je Widget (`daten.fotos`) und je Listeneintrag (Feldtyp `fotos` in Restaurants, Sehenswürdigkeiten, Shopping, Events, Extras).
- Bus & Bahn (`oepnv`): beliebig viele Fahrplan-Links `daten.links [{name, url}]`; altes `daten.url` wird beim Öffnen im Dialog übernommen.
- Aufrufstatistik live: Peters Worker `gaestemappe-statistik.knorre34.workers.dev` (KV `ZAEHLER`) ist eingerichtet und in den Einstellungen eingetragen; `statUrl` ergänzt fehlendes `https://`.
- Schlüsseltresor: mehrere Anleitungsvideos als Weblinks mit übersetzbarem Titel und optionaler Beschreibung (`daten.anleitungslinks`).
- Bewertungen: „Anregungen / Verbesserungsvorschläge“ öffnet direkt eine E-Mail mit Empfänger und Betreff.
- Pferdekopf aus Lucide Lab unter „Natur & Umgebung“, mit Namen in allen sieben Sprachen.
- Direktanfrage als erste, grün hervorgehobene Kachel unter „Alles für Ihren Aufenthalt“, mit Monatskalender, teilbarem öffentlichem Link, sieben Sprachen und E-Mail an Landglück. Das Formular nennt 5 % Rabatt gegenüber demselben Aufenthalt auf Booking.com und fragt optional nach der Telefonnummer. Bei aktivem E-Mail-Versand im Worker sendet das Formular im Browser, sonst öffnet es einen Entwurf.
- Umsatzauswertung unter „Umsatz“ in der Verwaltung: Brutto, Kommission, Netto je Monat, Jahr und gesamt, Diagramm, Buchungsliste, Booking-Export einlesen, CSV-Download, verschlüsselte Sicherung mit eigenem Passwort.
- Cloudflare-Worker für Direktanfragen eingerichtet und öffentliche Adresse über die Verwaltung veröffentlicht. Das Anfrageformular öffnet derzeit einen E-Mail-Entwurf.

## Offene Punkte / Ideen
- Umsatz: Tatsächliche Stornogebühren und Erstattungen anhand der Booking-Abrechnung prüfen. Bei Altimporten die Abrechnung und Stornos nach Bedarf erneut einlesen; keine automatische Migration.
- Peter trägt die passenden Videolinks im Schlüsseltresor-Widget ein.
- Umsatz: Optional: Endreinigung/Kurtaxe getrennt, Vorjahresvergleich.
- Für vorhandene deutsche Unterkunftsinhalte bei Bedarf die niederländischen Übersetzungen in der Verwaltung erzeugen und veröffentlichen.
- Der Booking-Kalender liefert noch keine Belegung. Sobald der Export aktiv ist, über die erste Kachel der Gästeansicht den Kalenderabruf und eine manuelle Sperre kontrollieren. Vor der Aktivierung des Versands direkt im Browser den aktuellen Worker mit Unterstützung für das optionale Telefonfeld übernehmen. Anleitung: `direktanfrage/ANLEITUNG.md`.
- Bei einer neuen E-Mail-Adresse der Ferienwohnung den Empfänger für Anregungen in `js/widgets.js` aktualisieren.
- Deutscher Beschreibungstext der Unterkunft fehlt (nur `en` vorhanden) – Peter soll ihn auf DE eintragen.
- Restaurants: Peters zwei Fotos hängen noch am Widget statt am Eintrag – er verschiebt sie selbst.
- QR-Code neu drucken, damit Scans als `qr` zählen (alte ohne `?src=qr` zählen als direkt).
- Optional: echter serverseitiger Link-Ablauf im selben Cloudflare Worker – Peter entscheidet.
- Optional: Symbolsuche über alle acht Gruppen; Fotos sortieren; Lightbox statt Öffnen im neuen Tab; Fallback-Übersetzung nach DE, wenn nur andere Sprachen vorhanden sind.

## Peters Wünsche (dauerhaft)
- Pflege nur auf Deutsch, alle anderen Sprachen immer automatisch übersetzen.
- Einfach bedienbar am Handy; kostenlos; eigenes Design.
- Jederzeit zwischen Claude und Codex wechseln können → diese Datei immer aktuell halten.
