import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Catalog, Template } from '../src/templates/types';
import { message, validatePair } from '../src/templates/validate';

export const directory = 'content/templates';
export const digest = (content: string | Buffer) => createHash('sha256').update(content).digest('hex');
const german = new Intl.Collator('de');
const previewColors = ['#FDC978', '#96DDE3', '#F3AFCB', '#BEE2A2', '#C7B5F1'];
const xmlAttribute = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export function preview(template: Template) {
  const sections = template.paths.map(path => {
    const index = template.regions.findIndex(region => region.pathId === path.id);
    const fill = index < 0 ? path.fill : previewColors[index % previewColors.length];
    return `<path d="${xmlAttribute(path.d)}" fill="${fill}" fill-rule="${path.fillRule}" stroke="${path.stroke}" stroke-width="${path.strokeWidth}" stroke-linecap="${path.cap}" stroke-linejoin="${path.join}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${template.viewBox.join(' ')}">${sections.join('')}</svg>`;
}

export function buildCatalog(folder = directory) {
  const names = new Set(readdirSync(folder).filter(file => /\.(svg|json)$/.test(file)));
  const bases = [...new Set([...names].map(name => name.replace(/\.(svg|json)$/, '')))].sort();
  const diagnostics: string[] = [];
  const categories = new Map<string, { label: string; base: string }>();
  const templates: Template[] = [];
  for (const base of bases) {
    try {
      for (const ext of ['svg', 'json']) {
        if (!names.has(`${base}.${ext}`)) throw new Error(`${base}.${ext} → Dateipartner fehlt`);
      }
      const read = (ext: string) => readFileSync(join(folder, `${base}.${ext}`), 'utf8');
      const template = validatePair(base, read('svg'), read('json'));
      const existing = categories.get(template.category.id);
      if (existing && existing.label !== template.category.label.de) {
        throw new Error(`${base}.json → category.label.de → widerspricht ${existing.base}.json („${existing.label}“)`);
      }
      categories.set(template.category.id, { label: template.category.label.de, base });
      templates.push(template);
    } catch (error) {
      diagnostics.push(message(error));
    }
  }
  templates.sort((a, b) => (a.order ?? 100) - (b.order ?? 100)
    || german.compare(a.title.de, b.title.de) || a.id.localeCompare(b.id));
  const assets = new Map<string, string>();
  const entries = templates.map(template => {
    const data = JSON.stringify(template);
    const art = preview(template);
    const asset = `vorlagen/${template.id}-${digest(data).slice(0, 16)}.json`;
    const thumbnail = `vorlagen/${template.id}-${digest(art).slice(0, 16)}.svg`;
    assets.set(asset, data);
    assets.set(thumbnail, art);
    const { id, title, revision, category, difficulty, tracing } = template;
    return { id, title, revision, category, difficulty, tracing: Boolean(tracing), asset, preview: thumbnail };
  });
  const catalog: Catalog = { version: digest(JSON.stringify(entries)).slice(0, 20), entries, diagnostics };
  assets.set('vorlagen/katalog.json', JSON.stringify(catalog));
  return { catalog, assets };
}
