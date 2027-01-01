import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { directory } from './catalog';
import { readSvg, validatePair } from '../src/templates/validate';

const [, , id, ...selected] = process.argv;
try {
  if (!id || !/^[a-z][a-z0-9-]{0,79}$/.test(id)) throw new Error('npm run templates:init -- birne [frucht blatt]');
  const svgPath = join(directory, `${id}.svg`);
  const jsonPath = join(directory, `${id}.json`);
  if (existsSync(jsonPath)) throw new Error(`${jsonPath} existiert bereits.`);
  const svg = readFileSync(svgPath, 'utf8');
  const { paths, parsed } = readSvg(id, svg);
  const candidates = paths.filter(path => parsed.get(path.id)?.every(part => part.closed));
  if (!candidates.length) throw new Error(`${basename(svgPath)} hat keine geschlossenen Farbflächen`);
  const label = (name: string) => name[0].toUpperCase() + name.slice(1).replace(/[-_]/g, ' ');
  let choice = selected;
  if (!choice.length && process.stdin.isTTY) {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    console.log(candidates.map((path, i) => `${i + 1}: ${path.id}`).join('\n'));
    try {
      const answer = (await input.question('Nummern mit Leerzeichen trennen (Eingabe = alle): ')).trim();
      if (answer) choice = answer.split(/\s+/).map(key => candidates[Number(key) - 1]?.id ?? key);
    } finally { input.close(); }
  }
  if (!choice.length) choice = candidates.map(path => path.id);
  const json = JSON.stringify({
    schemaVersion: 1, id, revision: 1, title: { de: label(id) },
    category: { id: 'eigene', label: { de: 'Eigene Motive' } },
    regions: choice.map(pathId => ({ pathId, label: { de: label(pathId) } })),
  }, null, 2) + '\n';
  validatePair(id, svg, json);
  writeFileSync(jsonPath, json, { flag: 'wx' });
  console.log(`${jsonPath} angelegt.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
