import Ajv from 'ajv';
import { SaxesParser } from 'saxes';
import schema from '../../schemas/template-v1.json';
import { crossingAtY, edges, intersection, polygon, subpaths, type Edge } from './geometry';
import type { Metadata, Point, Shape, Template, ViewBox } from './types';

const checkMetadata = new Ajv({ allErrors: true }).compile<Metadata>(schema);
const svgNamespace = 'http://www.w3.org/2000/svg';
const validId = /^[A-Za-z_][A-Za-z0-9_.-]{0,79}$/;
const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
const color = /^(none|#[a-f0-9]{6})$/i;
const allowed = {
  svg: new Set(['xmlns', 'viewBox']),
  g: new Set(['id']),
  path: new Set(['id', 'd', 'fill', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']),
};

function bounded(value: string) {
  if (!number.test(value) || Math.abs(Number(value)) > 1e9) throw new Error(`ungültige Zahl „${value}“`);
  return Number(value);
}

function option<const T extends string>(value: string | undefined, values: readonly T[], fallback: T): T {
  if (value === undefined) return fallback;
  const found = values.find(item => item === value);
  if (!found) throw new Error(`ungültiges Attribut „${value}“`);
  return found;
}

function readShape(attrs: Record<string, string>, groups: string[]): Shape {
  const { id, d, fill = '#000000', stroke = 'none' } = attrs;
  if (!d || !color.test(fill) || !color.test(stroke)) throw new Error(`${id}: d oder Farbwert ungültig`);
  const strokeWidth = bounded(attrs['stroke-width'] ?? '1');
  if (strokeWidth < 0) throw new Error(`${id}: negative Konturbreite`);
  return {
    id, groups, d, fill, stroke, strokeWidth,
    fillRule: option(attrs['fill-rule'], ['evenodd', 'nonzero'], 'nonzero'),
    cap: option(attrs['stroke-linecap'], ['round', 'butt', 'square'], 'butt'),
    join: option(attrs['stroke-linejoin'], ['round', 'miter', 'bevel'], 'miter'),
  };
}

export function readSvg(base: string, svg: string) {
  try {
    if (new TextEncoder().encode(svg).length > 512 * 1024) throw new Error('maximal 512 KiB');
    let viewBox: ViewBox | undefined;
    const stack: { kind: string; id: string }[] = [];
    const ids = new Set<string>();
    const groups = new Set<string>();
    const paths: Shape[] = [];
    const parser = new SaxesParser({ xmlns: true });
    const forbidden = () => { throw new Error('DTD, Anweisungen und CDATA sind nicht erlaubt'); };
    parser.on('doctype', forbidden);
    parser.on('processinginstruction', forbidden);
    parser.on('cdata', forbidden);
    parser.on('text', text => { if (text.trim()) throw new Error('Textinhalt ist nicht erlaubt'); });
    parser.on('opentag', tag => {
      const { name } = tag;
      if (!Object.hasOwn(allowed, name) || tag.uri !== svgNamespace || tag.prefix) {
        throw new Error(`unerlaubtes Element <${name}> oder falscher Namensraum`);
      }
      if ((!stack.length && name !== 'svg') || (stack.length && name === 'svg') || stack.at(-1)?.kind === 'path') {
        throw new Error(`unerlaubte Verschachtelung <${name}>`);
      }
      const attrs: Record<string, string> = Object.create(null);
      for (const attr of Object.values(tag.attributes)) {
        if (!allowed[name as keyof typeof allowed].has(attr.name) || attr.prefix) {
          throw new Error(`unerlaubtes Attribut ${attr.name} in <${name}>`);
        }
        attrs[attr.name] = attr.value;
      }
      if (name === 'svg') {
        const values = attrs.viewBox?.trim().split(/[\s,]+/).map(bounded);
        if (!values || values.length !== 4 || !(values[2] > 0) || !(values[3] > 0)
          || Math.min(values[2], values[3]) < 1e-5
          || Math.max(values[2], values[3]) / Math.min(values[2], values[3]) > 1000) {
          throw new Error('viewBox benötigt vier Zahlen und positive, sinnvoll proportionierte Abmessungen');
        }
        viewBox = values as ViewBox;
      } else {
        if (!validId.test(attrs.id ?? '') || ids.has(attrs.id)) throw new Error(`fehlende, ungültige oder doppelte ID „${attrs.id ?? ''}“`);
        ids.add(attrs.id);
        if (ids.size > 500 || stack.length > 32) throw new Error('zu viele Elemente oder Gruppenebenen');
        if (name === 'g') groups.add(attrs.id);
        else paths.push(readShape(attrs, stack.filter(node => node.kind === 'g').map(node => node.id)));
      }
      stack.push({ kind: name, id: attrs.id });
    });
    parser.on('closetag', () => { stack.pop(); });
    parser.write(svg).close();
    if (!viewBox || !paths.length || paths.length > 250) throw new Error('1 bis 250 Pfade erforderlich');
    const parsed = new Map<string, ReturnType<typeof subpaths>>();
    let commands = 0;
    for (const path of paths) {
      try {
        const parts = subpaths(path.d);
        commands += parts.reduce((sum, part) => sum + part.commands.length, 0);
        if (commands > 20000 || parts.some(part => part.commands.length < 2)) throw new Error('zu viele Befehle oder leere Teilkontur');
        parsed.set(path.id, parts);
      } catch (error) {
        throw new Error(`${path.id} → ${message(error)}`);
      }
    }
    return { viewBox, paths, groups, parsed };
  } catch (error) {
    throw new Error(`${base}.svg → ${message(error)}`);
  }
}

export const message = (error: unknown) => error instanceof Error ? error.message : String(error);

function orderedEdges(segments: Edge[]) {
  return segments.map(edge => ({
    ...edge,
    left: Math.min(edge.a.x, edge.b.x), right: Math.max(edge.a.x, edge.b.x),
    top: Math.min(edge.a.y, edge.b.y), bottom: Math.max(edge.a.y, edge.b.y),
  })).sort((a, b) => a.left - b.left);
}

function isInterior(t: number) {
  return t > 1e-8 && t < 1 - 1e-8;
}

function scan(segments: Edge[], y: number) {
  return segments.flatMap(edge => crossingAtY(edge, y) ?? []).sort((a, b) => a - b);
}

function rejectIntersectingRings(segments: Edge[], epsilon: number) {
  const sorted = orderedEdges(segments);
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    for (let j = i + 1; j < sorted.length && sorted[j].left <= a.right + epsilon; j++) {
      const b = sorted[j];
      if (b.top > a.bottom + epsilon || a.top > b.bottom + epsilon) continue;
      const hit = intersection(a.a, a.b, b.a, b.b);
      if (hit && hit.t >= -1e-8 && hit.t <= 1 + 1e-8 && hit.s >= -1e-8 && hit.s <= 1 + 1e-8
        && (isInterior(hit.t) || isInterior(hit.s))) throw new Error('Kontur schneidet sich');
      if (!hit) {
        const dx = a.b.x - a.a.x;
        const dy = a.b.y - a.a.y;
        const length = Math.hypot(dx, dy);
        const offset = (point: Point) => ((point.x - a.a.x) * dx + (point.y - a.a.y) * dy) / length;
        const perpendicular = (point: Point) => Math.abs((point.x - a.a.x) * dy - (point.y - a.a.y) * dx) / length;
        const from = offset(b.a);
        const to = offset(b.b);
        if (perpendicular(b.a) <= epsilon && perpendicular(b.b) <= epsilon
          && Math.min(length, Math.max(from, to)) - Math.max(0, Math.min(from, to)) > epsilon) {
          throw new Error('Kontur hat eine doppelte Kante');
        }
      }
    }
  }
}

function overlap(a: Edge[], b: Edge[], epsilon: number) {
  const first = orderedEdges(a);
  const second = orderedEdges(b);
  const spans = (list: typeof first) => ({
    top: Math.min(...list.map(edge => edge.top)), bottom: Math.max(...list.map(edge => edge.bottom)),
    left: list[0].left, right: Math.max(...list.map(edge => edge.right)),
  });
  const aa = spans(first);
  const bb = spans(second);
  const top = Math.max(aa.top, bb.top);
  const bottom = Math.min(aa.bottom, bb.bottom);
  if (bottom - top <= epsilon || Math.min(aa.right, bb.right) - Math.max(aa.left, bb.left) <= epsilon) return false;
  for (const one of first) {
    for (const two of second) {
      if (two.left > one.right + epsilon) break;
      if (two.right < one.left || two.top > one.bottom || one.top > two.bottom) continue;
      const hit = intersection(one.a, one.b, two.a, two.b);
      if (hit && isInterior(hit.t) && isInterior(hit.s)) return true;
    }
  }
  // Between successive vertex heights the ordering of non-crossing edges is fixed.
  const levels = [...new Set([top, bottom, ...[...a, ...b].map(edge => edge.a.y)
    .filter(y => y > top && y < bottom)])].sort((x, y) => x - y);
  for (let row = 1; row < levels.length; row++) {
    const y = (levels[row - 1] + levels[row]) / 2;
    if (levels[row] - levels[row - 1] <= epsilon) continue;
    const xs = scan(a, y);
    const ys = scan(b, y);
    let i = 0;
    let j = 0;
    while (i + 1 < xs.length && j + 1 < ys.length) {
      if (Math.min(xs[i + 1], ys[j + 1]) - Math.max(xs[i], ys[j]) > epsilon) return true;
      if (xs[i + 1] < ys[j + 1]) i += 2;
      else j += 2;
    }
  }
  return false;
}

export function validatePair(base: string, svg: string, json: string): Template {
  let metadata: unknown;
  try {
    if (new TextEncoder().encode(json).length > 64 * 1024) throw new Error('maximal 64 KiB');
    metadata = JSON.parse(json);
  } catch (error) {
    throw new Error(`${base}.json → ${message(error)}`);
  }
  if (!checkMetadata(metadata)) {
    const issues = checkMetadata.errors?.map(error => {
      const path = error.instancePath.split('/').slice(1).map(key => /^\d+$/.test(key) ? `[${key}]` : `.${key}`).join('').replace(/^\./, '');
      return `${path || 'Metadaten'} ${error.message} (${Object.values(error.params).join(', ')})`;
    });
    throw new Error(`${base}.json → ${issues?.join('; ')}`);
  }
  if (metadata.id !== base) throw new Error(`${base}.json → id → muss dem Dateinamen entsprechen`);
  const { viewBox, paths, groups, parsed } = readSvg(base, svg);
  const size = Math.max(viewBox[2], viewBox[3]);
  const epsilon = size * 1e-8;
  let budget = 12000;
  const map = new Map(paths.map(path => [path.id, path]));
  const regionEdges = new Map<string, Edge[]>();
  const validatedTracing = new Set<string>();
  function checkReferences(items: Metadata['regions'] | NonNullable<Metadata['tracing']>, kind: 'regions' | 'tracing') {
    items.forEach(({ pathId }, index) => {
      try {
        const shape = map.get(pathId);
        const parts = parsed.get(pathId);
        if (!shape || !parts) throw new Error(`${pathId} fehlt in ${base}.svg`);
        if (kind === 'tracing') {
          if (validatedTracing.has(pathId)) throw new Error(`doppelter Nachzeichenschritt ${pathId}`);
          validatedTracing.add(pathId);
          if (parts.length !== 1 || polygon(parts[0].commands, size / 160).length < 2) {
            throw new Error(`${pathId} benötigt genau eine zusammenhängende, nicht leere Teilkontur`);
          }
          return;
        }
        if (regionEdges.has(pathId)) throw new Error(`doppelte Region ${pathId}`);
        if (parts.length > 1 && shape.fillRule !== 'evenodd') throw new Error(`${pathId} benötigt fill-rule="evenodd"`);
        const segments = parts.flatMap(part => {
          if (!part.closed) throw new Error(`${pathId} hat eine offene Teilkontur (Z fehlt)`);
          const points = polygon(part.commands, size / 400, budget);
          budget -= points.length;
          if (new Set(points.slice(0, -1).map(point => `${point.x},${point.y}`)).size !== points.length - 1) {
            throw new Error('Kontur berührt sich');
          }
          const ring = edges(points);
          const origin = points[0] ?? { x: 0, y: 0 };
          const area = ring.reduce((sum, { a, b }) => sum
            + (a.x - origin.x) * (b.y - origin.y) - (b.x - origin.x) * (a.y - origin.y), 0);
          if (points.length < 4 || Math.abs(area) <= epsilon * epsilon) throw new Error(`${pathId} hat eine leere Fläche`);
          return ring;
        });
        rejectIntersectingRings(segments, epsilon);
        for (const [other, previous] of regionEdges) {
          if (overlap(previous, segments, epsilon)) throw new Error(`${pathId} überlappt ${other}`);
        }
        regionEdges.set(pathId, segments);
      } catch (error) {
        throw new Error(`${base}.json → ${kind}[${index}].pathId → ${message(error)}`);
      }
    });
  }
  checkReferences(metadata.regions, 'regions');
  if (metadata.tracing) checkReferences(metadata.tracing, 'tracing');
  if (metadata.celebration && !groups.has(metadata.celebration.targetId)) {
    throw new Error(`${base}.json → celebration.targetId → Gruppe ${metadata.celebration.targetId} fehlt in ${base}.svg`);
  }
  return { ...metadata, viewBox, paths };
}
