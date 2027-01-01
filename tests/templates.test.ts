import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from '../scripts/catalog';
import { validatePair } from '../src/templates/validate';

const read = (file: string) => readFileSync(file, 'utf8');
const boot = read('content/templates/segelboot.svg');
const metadata = read('content/templates/segelboot.json');
const boundaries = read('tests/fixtures/grenzen.svg');
const regions = read('tests/fixtures/grenzen.json');

describe('Vorlagenvertrag A1/A9', () => {
  it('findet die sechs Originale deterministisch und baut die Vorschauen', () => {
    const first = buildCatalog();
    expect(first.catalog.diagnostics).toEqual([]);
    expect(first.catalog.entries).toHaveLength(6);
    expect(first.catalog.entries[0]).toMatchObject({ id: 'segelboot', tracing: true });
    expect(first.catalog.entries.every(entry => entry.tracing && first.assets.get(entry.preview)?.startsWith('<svg'))).toBe(true);
    expect(buildCatalog().catalog).toEqual(first.catalog);
  });

  it('übernimmt die Birne durch zwei Dateien, meldet Paare und widersprüchliche Kategorien', () => {
    const folder = mkdtempSync(join(process.env.MALATELIER_TMP ?? tmpdir(), 'atelier-catalog-'));
    try {
      for (const ext of ['svg', 'json']) cpSync(`tests/fixtures/birne.${ext}`, join(folder, `birne.${ext}`));
      expect(buildCatalog(folder).catalog.entries[0]).toMatchObject({ id: 'birne', tracing: false });
      writeFileSync(join(folder, 'fehlend.svg'), boot);
      writeFileSync(join(folder, 'segelboot.svg'), boot);
      writeFileSync(join(folder, 'segelboot.json'), metadata.replace('"meer"', '"obst"'));
      const { catalog } = buildCatalog(folder);
      expect(catalog.entries).toHaveLength(1);
      expect(catalog.diagnostics).toEqual(expect.arrayContaining([
        expect.stringContaining('fehlend.json → Dateipartner fehlt'),
        expect.stringContaining('category.label.de → widerspricht birne.json'),
      ]));
    } finally { rmSync(folder, { recursive: true }); }
  });

  it('nennt Dateiname und Feld bei fehlenden Referenzen und falscher Version', () => {
    expect(() => validatePair('segelboot', boot, metadata.replace('"segel-rechts"', '"fehlendes-segel"')))
      .toThrow('segelboot.json → regions[1].pathId → fehlendes-segel fehlt in segelboot.svg');
    expect(() => validatePair('segelboot', boot, metadata.replace('"schemaVersion": 1', '"schemaVersion": 2')))
      .toThrow('segelboot.json → schemaVersion');
    expect(() => validatePair('segelboot', boot, metadata.replace('"boot"', '"mast"')))
      .toThrow('celebration.targetId → Gruppe mast fehlt');
  });

  it.each([
    ['doppelte ID', boot.replace('id="mast"', 'id="rumpf"')],
    ['unerlaubtes Element', boot.replace('</svg>', '<script/></svg>')],
    ['unerlaubtes Attribut', boot.replace('id="mast"', 'id="mast" onclick="return false"')],
    ['DTD', '<!DOCTYPE svg [<!ENTITY art "nichts">]>' + boot],
    ['viewBox', boot.replace('640 520', '0 520')],
    ['ungültige Zahl', boot.replace('stroke-width="12"', 'stroke-width="1e999"')],
  ])('stoppt %s', (reason, source) => {
    expect(() => validatePair('segelboot', source, metadata)).toThrow(reason);
  });

  it('erlaubt angrenzende Grenzen mit Loch und verweigert echte Überlappungen', () => {
    expect(validatePair('grenzen', boundaries, regions).regions).toHaveLength(2);
    expect(() => validatePair('grenzen', boundaries.replace('L365 405 Z', 'L355 405 Z'), regions))
      .toThrow('b überlappt a');
    expect(() => validatePair('grenzen', boundaries.replace('H160 Z', 'H160'), regions)).toThrow('Z fehlt');
    const bow = boundaries.replace(/d="M75[^"]+"/, 'd="M80 80 L300 300 L80 300 L300 80 Z"');
    expect(() => validatePair('grenzen', bow, regions)).toThrow(/leere Fläche|schneidet sich/);
    const withinHole = boundaries.replace(/d="M365 50[^"]+"/, 'd="M162 102 H258 V193 H162 Z"');
    expect(validatePair('grenzen', withinHole, regions).regions).toHaveLength(2);
    expect(() => validatePair('grenzen', withinHole.replace('H258', 'H262'), regions)).toThrow('überlappt');
  });
});
