import { svgPathProperties } from 'svg-path-properties';
import { distance, edges, intersection, lerp, polygon, subpaths, type Edge } from '../templates/geometry';
import type { Point, Shape, Template } from '../templates/types';
import { inView } from './coordinates';

export type TracePath = {
  length: number;
  points: Point[];
  spacing: number;
  pointAt: (progress: number) => Point;
};
type CachedShape = Shape & { path: Path2D; edges: Edge[] };
type Geometry = {
  paths: CachedShape[];
  regions: Map<string, CachedShape>;
  traces: Map<string, TracePath>;
};
const cache = new WeakMap<Template, Geometry>();
let hitContext: CanvasRenderingContext2D;

export function geometry(template: Template): Geometry {
  const cached = cache.get(template);
  if (cached) return cached;
  const regionIds = new Set(template.regions.map(region => region.pathId));
  const size = Math.max(template.viewBox[2], template.viewBox[3]);
  const paths = template.paths.map(shape => ({
    ...shape, path: new Path2D(shape.d),
    edges: regionIds.has(shape.id) ? subpaths(shape.d).flatMap(part => edges(polygon(part.commands, size / 400))) : [],
  }));
  const regions = new Map(paths.filter(shape => regionIds.has(shape.id)).map(shape => [shape.id, shape]));
  const traces = new Map((template.tracing ?? []).map(({ pathId }) => {
    const shape = paths.find(path => path.id === pathId)!;
    const data = new svgPathProperties(shape.d);
    const length = data.getTotalLength();
    const count = Math.min(8000, Math.max(1, Math.ceil(length / (size / 700))));
    const points = Array.from({ length: count + 1 }, (_, index) => data.getPointAtLength(length * index / count));
    const pointAt = (progress: number) => {
      const position = Math.min(1, Math.max(0, progress)) * count;
      const index = Math.min(count - 1, Math.floor(position));
      return lerp(points[index], points[index + 1], position - index);
    };
    return [pathId, { length, points, pointAt, spacing: length / count }];
  }));
  const result = { paths, regions, traces };
  cache.set(template, result);
  return result;
}

export function inside(shape: CachedShape, point: Point) {
  hitContext ??= document.createElement('canvas').getContext('2d')!;
  return hitContext.isPointInPath(shape.path, point.x, point.y, shape.fillRule);
}

function onStroke(shape: CachedShape, point: Point) {
  if (shape.stroke === 'none' || shape.strokeWidth <= 0) return false;
  hitContext ??= document.createElement('canvas').getContext('2d')!;
  hitContext.lineWidth = shape.strokeWidth;
  hitContext.lineCap = shape.cap;
  hitContext.lineJoin = shape.join;
  return hitContext.isPointInStroke(shape.path, point.x, point.y);
}

export function pickRegion(template: Template, point: Point) {
  if (!inView(point, template.viewBox)) return;
  const { paths, regions } = geometry(template);
  for (const shape of paths) {
    if (onStroke(shape, point) || (!regions.has(shape.id) && shape.fill !== 'none' && inside(shape, point))) return;
  }
  for (const [id, shape] of regions) {
    if (inside(shape, point)) return id;
  }
}

export type StrokeCursor = { previous: Point; tail: Point[] | null };

export function channelStroke(template: Template | null, region: string | null, lines: Point[][],
  cursor: StrokeCursor, next: Point, viewBox: import('../templates/types').ViewBox) {
  const from = cursor.previous;
  cursor.previous = next;
  if (distance(from, next) < Math.max(viewBox[2], viewBox[3]) * 0.00015) {
    cursor.previous = from;
    return;
  }
  if (!template || !region) {
    if (cursor.tail) cursor.tail.push(next);
    return;
  }
  const shape = geometry(template).regions.get(region);
  if (!shape) return;
  const cuts = [0, 1];
  const minX = Math.min(from.x, next.x);
  const maxX = Math.max(from.x, next.x);
  const minY = Math.min(from.y, next.y);
  const maxY = Math.max(from.y, next.y);
  for (const { a, b } of shape.edges) {
    if (Math.max(a.x, b.x) < minX || Math.min(a.x, b.x) > maxX
      || Math.max(a.y, b.y) < minY || Math.min(a.y, b.y) > maxY) continue;
    const hit = intersection(from, next, a, b);
    if (hit && hit.t > 1e-8 && hit.t < 1 - 1e-8 && hit.s >= -1e-8 && hit.s <= 1 + 1e-8) cuts.push(hit.t);
  }
  // Exact canvas tests complement the flattened boundary around small curved segments.
  const count = Math.min(2000, Math.ceil(distance(from, next) / (Math.max(viewBox[2], viewBox[3]) / 300)));
  for (let i = 1; i < count; i++) cuts.push(i / count);
  cuts.sort((a, b) => a - b);
  let start = 0;
  let wasInside = cursor.tail !== null;
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1];
    const b = cuts[i];
    if (b - a < 1e-8) continue;
    const present = inside(shape, lerp(from, next, (a + b) / 2));
    if (present !== wasInside) {
      if (cursor.tail && wasInside && a > start) cursor.tail.push(lerp(from, next, a));
      cursor.tail = present ? [lerp(from, next, a)] : null;
      if (cursor.tail) lines.push(cursor.tail);
      start = a;
      wasInside = present;
    }
  }
  if (cursor.tail) cursor.tail.push(next);
}
