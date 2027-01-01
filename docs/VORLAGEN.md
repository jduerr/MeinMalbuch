# Ein neues Motiv hinzufügen

Lege ein gleichnamiges Paar aus SVG und JSON in `content/templates/`. Katalog, Themenfilter, Vorschaubild und Offline-Paket werden automatisch gebaut. Ein einfaches Ausmalbild braucht keine Nachzeichenschritte und keine Animationsdaten.

## Beispiel: Birne

`content/templates/birne.svg`

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 520">
  <path id="frucht" d="M320 163 C369 163 369 219 408 266 C475 344 439 441 320 441 C202 441 164 344 232 266 C272 219 271 163 320 163 Z"
        fill="#FFFFFF" stroke="#293958" stroke-width="10" stroke-linejoin="round"/>
  <path id="blatt" d="M333 143 Q360 70 447 80 Q420 142 333 143 Z"
        fill="#FFFFFF" stroke="#293958" stroke-width="10" stroke-linejoin="round"/>
  <path id="stiel" d="M319 162 Q329 119 306 88" fill="none" stroke="#915B3D" stroke-width="9" stroke-linecap="round"/>
</svg>
```

`content/templates/birne.json`

```json
{
  "schemaVersion": 1,
  "id": "birne",
  "revision": 1,
  "title": { "de": "Birne" },
  "category": { "id": "obst", "label": { "de": "Obst" } },
  "regions": [
    { "pathId": "frucht", "label": { "de": "Frucht" } },
    { "pathId": "blatt", "label": { "de": "Blatt" } }
  ]
}
```

Die Dateien stehen auch kopierfertig unter `tests/fixtures/`. `npm run templates:init -- birne frucht blatt` erzeugt zu einem vorbereiteten SVG ein JSON-Gerüst für diese Flächen. Ohne Pfadnamen bietet der Befehl an einem Terminal eine Nummernauswahl. Existierendes JSON bleibt erhalten. Titel und Kategorie anschließend im JSON einstellen.

## Inkscape

1. Eine Zeichenfläche mit Rand anlegen. Ein `viewBox` wie `0 0 640 520` ist ein guter Ausgangspunkt. Ordne breite, leicht erreichbare Malflächen an. Inkscape-Arbeitsdateien außerhalb von `content/templates/` behalten.
2. Formen über **Pfad → Objekt in Pfad umwandeln** konvertieren. Jede Malfläche als geschlossenen Pfad mit `Z` exportieren. Für ein eingebettetes Auge einen Ausschnitt per **Pfad → Differenz** bilden. Für zusammengesetzte Flächen die Gerade-Ungerade-Regel (`fill-rule="evenodd"`) verwenden. Nachbarflächen können eine Kante teilen; ihre Innenräume dürfen sich nicht überlagern.
3. Über die Objekteigenschaften stabile IDs vergeben. Für gemeinsam bewegte Elemente eine Gruppe mit eigener ID bilden. Konturen/Schmuck, die nicht in `regions` stehen, liegen geschützt vor der Farbe. Für Konturen einer Fläche mit Loch die Außenkontur als separaten Zeichenpfad anlegen, wie bei `fisch.svg`.
4. Als **Einfaches SVG** speichern und die Datei in einem Texteditor kontrollieren. Transformationen vor dem Export in Pfadkoordinaten auflösen. Am Wurzelelement `width`, `height`, zusätzliche Namensräume und Editor-Metadaten entfernen, `xmlns` und `viewBox` behalten. Angaben aus `style` an den jeweiligen Pfad schreiben.
5. `npm run templates:check` ausführen. In `npm run templates:preview` ein Motiv anwählen: Türkis markiert die Regionen samt Pfad-ID; **Nachzeichnen testen** öffnet die Hilfslinien; **Fertig** startet die Abschlussprobe.
6. `npm run build` ausführen und das vollständige `dist/` austauschen. Bei Änderungen eines Motivs dessen `revision` erhöhen. Die Formatnummer `schemaVersion` bleibt bei `1`; alte Bilder behalten auch bei geänderten oder entfernten Motiven ihre bisherige Vorlage.

## Format und häufige Fehler

- **Datei/ID fehlt:** Dateibasis und JSON-`id` müssen identisch sein, z. B. `birne`. Gruppen und Pfade brauchen eindeutige `id`s. `regions[*].pathId` sowie `tracing[*].pathId` verweisen auf Pfade. Die Zeichenfolge in der Diagnose zeigt Datei, Feld und betroffene ID.
- **Element oder Attribut nicht erlaubt:** Das Profil erlaubt `svg`, `g` und `path`. An `path` sind `d`, `id`, `fill`, `fill-rule`, `stroke`, `stroke-width`, `stroke-linecap` und `stroke-linejoin` erlaubt. Farben sind `#RRGGBB` oder `none`. `style`, `transform`, `<use>`, `<image>`, `<rect>`, Skripte und fremde Namensräume entfernen bzw. vorab in Pfade umwandeln. `<g>` enthält nur seine ID; Farben stehen an den Pfaden.
- **Flächenüberlappung:** Flächen geometrisch aneinander anschließen oder eine Aussparung anlegen. Bei identischen gekrümmten Grenzabschnitten auf beiden Seiten dieselben Pfadkoordinaten verwenden. Die Buildprüfung nutzt abgeflachte Kurven für die Topologieprüfung; im Editor maskiert die eigentliche `Path2D`-Geometrie.
- **Nachzeichenschritt ungültig:** Jeder Schritt braucht genau eine zusammenhängende Teilkontur. `tracing` bestimmt die Reihenfolge. Ein unsichtbarer separater Hilfspfad darf `fill="none"` und `stroke="none"` verwenden.
- **Endszene:** Optional `celebration` mit `preset` (`rock`, `bounce`, `sway`), `targetId` (Gruppe), `pivot` (`[x, y]` in SVG-Koordinaten), `durationMs` (500–4000) und `sound` (`water`, `chime`). Ohne Angaben bewegt sich das ganze Motiv sanft.
- **Kategorie widersprüchlich:** Eine Kategorie-ID hat genau eine deutsche Schreibweise über alle Dateien hinweg. `order` ist optional, Standard `100`, danach wird nach Titel und ID sortiert. `difficulty` kann optional `1`, `2` oder `3` sein.
- **Zu komplex:** Maximal 512 KiB SVG, 64 KiB JSON, 250 Pfade und 20.000 Pfadbefehle. Bei stark abgeflachten oder winzigen exportierten Segmenten behutsam vereinfachen.

Das versionierte Schema liegt in `schemas/template-v1.json`. Im Entwicklungsmodus bleiben gültige Vorlagen benutzbar. Ungültige Paare halten einen Produktionsbuild an.
