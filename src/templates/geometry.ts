import { SVGPathData } from 'svg-pathdata';
import { svgPathProperties } from 'svg-path-properties';
import type { Point } from './types';

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a: Point, b: Point, t: number): Point =>
  ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export function subpaths(d: string) {
  const paths: { commands: SVGPathData['commands']; closed: boolean }[] = [];
  for (const command of new SVGPathData(d).toAbs().commands) {
    if (Object.values(command).some(value => typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > 1e9))) {
      throw new Error('Pfadkoordinate außerhalb des unterstützten Bereichs');
    }
    if (command.type === SVGPathData.MOVE_TO) paths.push({ commands: [], closed: false });
    const path = paths.at(-1);
    if (!path || path.closed) throw new Error('Kontur muss mit M beginnen; nach Z folgt eine neue Teilkontur');
    path.commands.push(command);
    path.closed = command.type === SVGPathData.CLOSE_PATH;
  }
  if (!paths.length) throw new Error('leerer Pfad');
  return paths;
}

export function polygon(commands: SVGPathData['commands'], resolution: number, limit = 12000) {
  const points: Point[] = [];
  const geometry = new svgPathProperties(SVGPathData.encode(commands));
  for (const part of geometry.getParts()) {
    if (!points.length) points.push(part.start);
    const curved = ['C', 'Q', 'A'].includes(part.details[0]);
    const count = curved ? Math.max(2, Math.ceil(part.length / resolution)) : 1;
    if (points.length + count > limit) throw new Error('zu komplexe Kurvengeometrie');
    for (let i = 1; i <= count; i++) {
      const point = i === count ? part.end : part.getPointAtLength(part.length * i / count);
      if (distance(points[points.length - 1], point) > resolution * 1e-8) points.push(point);
    }
  }
  return points;
}

export type Edge = { a: Point; b: Point };
export function edges(points: Point[]): Edge[] {
  return points.slice(1).map((b, index) => ({ a: points[index], b }));
}

export function intersection(a: Point, b: Point, c: Point, d: Point) {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const u = d.x - c.x;
  const v = d.y - c.y;
  const determinant = x * v - y * u;
  if (Math.abs(determinant) <= 1e-12 * Math.hypot(x, y) * Math.hypot(u, v)) return;
  return {
    t: ((c.x - a.x) * v - (c.y - a.y) * u) / determinant,
    s: ((c.x - a.x) * y - (c.y - a.y) * x) / determinant,
  };
}

export function crossingAtY(edge: Edge, y: number) {
  const { a, b } = edge;
  if ((a.y > y) === (b.y > y)) return;
  return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y);
}
