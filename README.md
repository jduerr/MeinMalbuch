# MeinMalbuch · Mein Malatelier

Eine deutschsprachige Mal-App für Finger, Stift und Maus. Sie enthält sechs Motive zum Ausmalen und Nachzeichnen, ein freies Blatt und eine lokale Bildermappe. Farben und Glitzer bleiben auch in der Abschlussanimation und im PNG erhalten. Die Familienversion ist **Stufe A**.

**[MeinMalbuch im Browser öffnen](https://jduerr.github.io/MeinMalbuch/)**

Auf iPhone oder iPad in Safari **Teilen → Zum Home-Bildschirm** wählen. Auf Android in Chrome im Menü **App installieren** oder **Zum Startbildschirm hinzufügen** wählen. Sobald die App **Offline bereit** anzeigt, funktioniert Malen auch ohne Verbindung.

## Lokal starten

Node.js 22.16+ oder 24 und npm verwenden (entwickelt mit Node 24.20 und npm 11.19).

```bash
npm ci
npm run dev
```

Vite zeigt die lokale Adresse an, standardmäßig `http://localhost:5173`. Für Handy oder Tablet im selben WLAN kann die angezeigte Netzwerkadresse zum **normalen Malen** verwendet werden. Für Service Worker, Offline-Betrieb und Installation braucht der Browser auf dem jeweiligen Gerät einen vertrauenswürdigen HTTPS-Ursprung oder `localhost` auf genau diesem Gerät. Die Rechner-IP über HTTP reicht dafür nicht.

## Einmal am Segelboot ausprobieren

1. **Nachzeichnen → Segelboot**. Am grünen Punkt mit Erdbeere beginnen, ein Stück nachfahren und abheben. **Glitzer → Silber** wählen und ab dem neuen Startpunkt weiterfahren. Bei Bedarf ergänzt **Helfen** den Rest der aktuellen Linie. **Weiter** führt direkt zum Ausmalen.
2. Oben rechts die **Farbpalette** öffnen, **Türkis** und danach **Glitzer → Gold** wählen und zwei Striche im gleichen Segel malen. Über die Kante ziehen: Nur das Segel, in dem der Strich begonnen hat, bekommt Farbe. Im Popover **Werkzeuge** stehen Farbeimer, Radierer, Strichgrößen und der Verlauf.
3. **Fertig** zeigt das schaukelnde Boot. **Weitermalen** führt zurück. Der Lautsprecher schaltet den Ton dauerhaft stumm. „Bewegung reduzieren“ im Betriebssystem zeigt stattdessen ein Standbild.
4. Im Produktionsbuild warten, bis **Offline bereit** erscheint. Netzwerk abschalten, die App schließen und denselben Link oder die installierte App wieder öffnen. Das Bild liegt unter **Weitermalen** und in **Meine Bilder**.
5. Für PNG oder Löschen **Eltern** zwei Sekunden halten (im Editor unter **Werkzeuge**); per Tastatur fokussieren und Eingabe drücken. **PNG** öffnet eine Vorschau mit Download. Löschen zeigt das zu löschende Bild und verlangt eine Bestätigung.

Mit **Farbpalette → Regenbogen** wechselt der Farbton mit der Länge eines Strichs. **Werkzeuge → Tapeten** füllt die Hintergrundebene mit einem Muster; das Motiv und deine Striche bleiben davor. Tapeten und Regenbogenstriche bleiben beim Wiederöffnen und im PNG erhalten. Die kurzen Malfunken sind eine Vorschau beim Malen: Sie werden nicht gespeichert und entfallen bei reduzierter Bewegung.

Die Bilder bleiben im Browserprofil auf diesem Gerät. Ein PNG ist eine Sicherung des fertigen Bildes, kein wieder importierbarer Malverlauf. Gelöschte Browserdaten oder ein anderer Browser, Host oder App-Unterpfad haben keinen Zugriff auf die bisherigen Bilder.

## Befehle

| Befehl | Ergebnis |
|---|---|
| `npm run dev` | Entwicklungsserver, mit automatischer Erkennung neuer/geänderter Vorlagen |
| `npm run templates:check` | SVG/JSON-Paare und Katalog prüfen |
| `npm run templates:preview` | Vorlagenstudio mit Pfadnamen, Nachzeichen- und Abschlussprobe |
| `npm run templates:init -- birne` | JSON-Gerüst zu `content/templates/birne.svg` erzeugen |
| `npm run typecheck` / `npm run lint` | TypeScript und ESLint |
| `npm test` | Vitest |
| `npm run build` | Geprüftes, statisch auslieferbares Paket in `dist/` |
| `npm run test:e2e` | Playwright in Chromium, Firefox und WebKit, inklusive Produktionsbuild |
| `npm run preview` | Vorhandenen Produktionsbuild lokal starten, standardmäßig `http://localhost:4173` |

Für Playwright zuerst `npx playwright install chromium firefox webkit` ausführen. Auf unterstützten Linux-Systemen installiert `npx playwright install --with-deps chromium firefox webkit` zusätzlich Systembibliotheken. Mit `PLAYWRIGHT_ENGINES=chromium,firefox npm run test:e2e` lässt sich ein Teil der Matrix ausführen.

## Statisch bereitstellen und offline installieren

GitHub Actions prüft und veröffentlicht jeden Push auf `main` über [GitHub Pages](https://jduerr.github.io/MeinMalbuch/). Der [Pages-Workflow](.github/workflows/pages.yml) kann auch manuell gestartet werden.

1. `npm run build` ausführen und das **gesamte** `dist/` als zusammenhängende Version auf einen statischen HTTPS-Host kopieren. Der Build ist auch unter einem Unterpfad wie `https://beispiel.de/malatelier/` nutzbar. Die Adresse sollte mit `/` enden; vom Unterpfad ohne `/` dorthin umleiten.
2. `index.html` muss der Verzeichnisindex sein. `sw.js` mit JavaScript-MIME-Typ und ohne langlebigen HTTP-Cache ausliefern; auch `index.html` und `vorlagen/katalog.json` revalidieren. Fingerabdruck-Dateien dürfen lange gecacht werden. Neben `sw.js` liegt `version.json` bereit; sie muss aktuell ausgeliefert werden, damit installierte Apps ein Update auch dann bemerken, wenn der Browser eine veraltete `sw.js` aus seinem Cache bedient. Die App prüft beim ersten Start alle Dateien des Offline-Pakets.
3. Auf dem Zielgerät die Adresse öffnen und **Offline bereit** abwarten. Die Installation ist optional: bei Safari auf iPhone/iPad im Teilen-Menü **Zum Home-Bildschirm**, bei Android-Chrome über **App installieren** oder **Zum Startbildschirm hinzufügen**. Die genaue Bezeichnung hängt vom Browser ab.
4. Ein Update wird erst nach vollständiger Paketprüfung angeboten. Im **Elternbereich** auswählen, sobald das aktuelle Bild gesichert ist. Andere geöffnete Atelier-Fenster können ihren Stand vor dem eigenen Neuladen speichern.
5. Für einen Rollback das archivierte, vollständige `dist/` der letzten funktionierenden Version unter **derselben Adresse** wieder bereitstellen. Updates und Rollbacks innerhalb desselben Speicherformats löschen keine Bilder. Service Worker und Browserdaten beim Rollback nicht manuell löschen.

Neue Motive: siehe [Vorlagenanleitung](docs/VORLAGEN.md). Testergebnisse und Geräteprüfungen stehen in [Abnahme](docs/ABNAHME.md).

## Lizenz und Namensnennung

Der eigene Projektcode, die Originalmotive, Symbole, Klänge und die Projektdokumentation stehen unter [Creative Commons Namensnennung – Nicht-kommerziell 4.0 International (CC BY-NC 4.0)](LICENSE). Nicht-kommerzielles Kopieren, Weitergeben und Bearbeiten ist mit Namensnennung, Quellen- und Lizenzlink sowie einem Hinweis auf Änderungen erlaubt. Die Lizenz schränkt keine Rechte ein, die du bereits anderweitig hast.

Vorschlag für die Namensnennung: **„MeinMalbuch – Johannes Dürr ([Projekt](https://github.com/jduerr/MeinMalbuch)), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.de).“**

Bibliotheken behalten ihre jeweiligen Lizenzen. Der Web-Build enthält die Lizenztexte der eingebundenen Bibliotheken in `Drittanbieter-Lizenzen.txt` sowie `LIZENZ.txt` mit der Projektlizenz und Namensnennung.
