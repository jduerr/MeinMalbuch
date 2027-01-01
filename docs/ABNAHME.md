# Abnahme und Geräteprotokoll

## Automatisierte Abdeckung

`npm ci`, Vorlagenprüfung, Typprüfung, Lint, Vitest und Produktionsbuild liefen erfolgreich. Die Browserabnahme umfasst **31 erfolgreiche Playwright-Läufe**: Chromium 148, Firefox 150.0.2 und WebKit 26.4 unter Linux. Der gezielte Update-Test A-09/A-11 ist in Firefox und WebKit bewusst übersprungen; der Offline-Neustart A-10 läuft in allen drei Browsern mit einem tatsächlich nicht antwortenden Test-Host. Für WebKit wurde auf Ubuntu 26.04 der Playwright-Debian-13-Build mit lokalen Kompatibilitätsbibliotheken verwendet.

| Prüfung | Automatisierter Ablauf |
|---|---|
| A-01/A-02 | Vergleich der transparenten Malebene mit unabhängig berechneter Polygonmaske: angrenzende Fläche, Spitze, konkaver Spalt, Loch, Wiedereintritt, Start außerhalb und auf einer Kontur. Vier Puffergrößen beziehungsweise DPR 1/2/3. |
| A-03 | Türkis, Pink und Gold im selben Segel; Radieren, Füllen, Undo/Redo mit pixelidentischem Zwischenstand. Benanntes Nachbarsegel per Tastatur füllen. |
| A-04/A-05 | Falscher Beginn und geschlossene Kontur ohne Bewegung, rote Teilstrecke, silberne Fortsetzung, Hilfe, freies Nachfahren aller Bootsschritte und Moduswechsel mit Undo/Redo. |
| A-06 | Erster Browser-Pointer mit Capture, synthetischer Zweitkontakt und Abbruch, Neuansetzen nach Größenwechsel. |
| A-07 | Alle 24 Farben, aktive Markierung, statische Glitzerprobe und erreichbare Malfläche bei 360×800, 800×360, 768×1024, 1024×768 und 1440×900 CSS-Pixeln. |
| A-08 | Teilstrecke speichern und nach Schließen des Tabs öffnen; PNG 2048×1664 mit Glitzer, Download und ohne temporäre Hilfen. |
| A-09 | Nur aus einem Dateipaar entstehende Birne, Prüfung fehlender und doppelter IDs und unzulässiger Elemente. |
| A-10 | Produktionsbuild offline nach Tab-Neustart, Halbfertiges öffnen, unbekanntes Motiv auswählen, nachzeichnen, malen, abschließen und wieder öffnen. |
| A-11 | Am Test-Host unter `/atelier/` Paketdatei verfälschen; alter Build bleibt konsistent. Anschließend vollständiges Update, Revision 2 und Birne auch offline; alter Entwurf verwendet weiter Revision 1. Dieser Test läuft einmal in Chromium. |
| A-12 | Stumm mit reduzierter Bewegung, Wiederholen/Weitermalen/Neues Bild, Elternschutz mit Löschvorschau, keine Drittanfragen. |
| A-13 | Update trotz fest gecachter veralteter `sw.js` über `version.json` und hash-basierte Skript-URL; kein zweites Paket im Hintergrund. Einmal in Chromium. |
| Zusätzlich | Fehlgeschlagene Speichertransaktion mit erhaltener RAM-Zeichnung und PNG-Vorschau; goldbemalter schaukelnder Rumpf bei pixelidentischer Wasserlinie; 14 Unit-Tests für Schema, Koordinaten, Fortschritt, Verlauf und Datenmigration. |

Der Assistent `templates:init` wurde mit der Birne auf korrekte Pfadauswahl und Schutz existierender Metadaten geprüft. Im laufenden Vorlagenstudio wurde die Birne durch Hinzufügen des Dateipaars sichtbar, nach Entfernung eines Partners ausgeblendet und die unvollständige Vorlage diagnostiziert.

## Erweiterung: Popover, Regenbogen und Tapeten

Im erweiterten Stand bestanden **43 Browserläufe** in Chromium, Firefox und WebKit, darunter vier neue Abläufe je Browser. Bei 360 × 800 CSS-Pixeln war die Zeichenfläche 342 × 728 Pixel groß und blieb beim Öffnen beider Dialoge unverändert. Escape gibt den Fokus an den auslösenden Button zurück. Regenbogenfarbe wurde mit Pixelproben nach Undo/Redo, Neustart und PNG geprüft. Tapeten blieben hinter dem Motiv, überstanden Neustart und PNG und ließen sich im Offline-Test auftragen. Die Malfunken verschwanden bei aktivierter Bewegungsreduktion und änderten das gespeicherte Bild nicht. Der Update-Test läuft weiterhin nur in Chromium.

## Emulierter 30-Sekunden-Maltest

- Linux-Desktop, Ubuntu 26.04, Intel Core i9-14900K, Chromium 148.0.7778.96 (Playwright headless), emuliert 1024 × 768 CSS-Pixel bei DPR 2.
- Produktionsbuild, breitester Goldpinsel auf dem Bootsrumpf. 30,4 s, 65 Gesten und 1.755 beobachtete Pointerbewegungen.
- Pointer-Handler bis zum `requestAnimationFrame`-Callback nach dem Zeichenhandler: Median **3,3 ms**, 95. Perzentil **4,4 ms**, Maximum **7,5 ms** in diesem Lauf. Das ist keine Messung der tatsächlichen Bildschirmausgabe. Die Formbegrenzung wurde unabhängig davon per Pixeltest geprüft.

## Erweiterung: Zuverlässige Updates installierter Apps

Installierte Apps fanden neue Pakete nicht zuverlässig, wenn der Browser beim Update-Check eine veraltete `sw.js`-Kopie aus dem eigenen HTTP-Cache bediente. Der Client vergleicht deshalb bei jedem Start, bei Rückkehr ins sichtbare Fenster und bei Wiederverbindung die Paketversion aus `version.json` mit der des aktiven Service Workers. Weicht sie ab, erscheint der Hinweis sofort und das neue Paket wird über eine hash-basierte Skript-URL (`sw.js?v=<version>`) erzwungen installiert – unveränderliche URL, damit keine veraltete Cache-Kopie die Prüfung täuschen kann. Ist das aktive Paket bereits aktuell, wird nicht erneut registriert; dadurch entfällt eine zweite Installation desselben Pakets, deren Fehler-Cleanup beim Laden den Cache des aktiven Pakets gelöscht hätte (in wiederholten Läufen als Race beim Offline-Neustart beobachtet und behoben).

Neu ist Test **A-13**: Der Test-Host liefert die erste `sw.js`-Antwort fest cached aus (vergifteter Browser-Cache). Mit einem alten Build blieb die App hängen, mit der Versionsdatei erscheint der Hinweis und das Update schließt vollständig ab, ohne im Hintergrund ein zweites Paket zu installieren. Gelaufen in Chromium wie die anderen Paketwechsel-Tests; der Mechanismus nutzt ausschließlich standardisierte Schnittstellen. Die Suite lief in Chromium und Firefox; WebKit fehlten in dieser Umgebung die Kompatibilitätsbibliotheken.

## Noch auf echten Geräten offen

- iPhone/Safari: Installation, echtes Drehen, Absetzen und Wiederaufsetzen, Offline-Wiederstart aus dem Home-Bildschirm.
- iPad/Safari: Bildschirmrand und Finger/Stift, schnelles Glitzermalen quer, PNG über die Vorschau sichern.
- Android/Chrome: Installation, zweiter Finger und Abbruch durch Systemgeste, 30 Sekunden Glitzer mit beobachteter Anzeigeverzögerung, Offline-Wiederstart aus der installierten App.

## Herkunft der Ressourcen

- Segelboot: SVG und Metadaten aus dem gelieferten Implementierungsauftrag.
- Fisch, Schnecke, Dinosaurier, Auto und Blume: für dieses Projekt neu gezeichnete Vektorpfade, mit Radiance vorbereitet, am SVG/JSON-Vertrag geprüft und für geschützte Details nachbearbeitet.
- App-Icon, Atelier-Illustration und Bedienelemente: projektinterne SVG-Zeichnungen (`public/icon.svg`, `src/ui/Artwork.tsx`, `src/ui/Icon.tsx`).
- Wasser und Glöckchen: kurze, lokal erzeugte Klangeffekte in `scripts/resources.ts`. Kein aufgezeichnetes Fremdmaterial. Glitzer: deterministisch erzeugte Bildtextur in `src/engine/glitter.ts`.
- Ausschließlich lokale Systemschrift; keine Ressourcenabfragen bei Drittanbietern.
