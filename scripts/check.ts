import { buildCatalog } from './catalog';

const { catalog } = buildCatalog();
for (const issue of catalog.diagnostics) console.error(issue);
for (const entry of catalog.entries) {
  console.log(`${entry.id} · ${entry.category.label.de} · Revision ${entry.revision}${entry.tracing ? ' · Nachzeichnen' : ''}`);
}
console.log(`${catalog.entries.length} gültige Vorlagen, ${catalog.diagnostics.length} Fehler · ${catalog.version}`);
if (catalog.diagnostics.length || !catalog.entries.length) process.exitCode = 1;
