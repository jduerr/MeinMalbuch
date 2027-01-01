import { distance, lerp } from '../templates/geometry';
import type { Point } from '../templates/types';
import type { TracePath } from './paths';

export const tracingRules = { startPixels: 24, corridorPixels: 20, completion: 0.95 };

export function canStart(path: TracePath, progress: number, point: Point, scale: number) {
  return distance(path.pointAt(progress), point) <= tracingRules.startPixels / scale;
}

function projection(point: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
}

export type TraceCursor = { previous: Point; progress: number; engaged: boolean };

export function advanceTrace(path: TracePath, state: TraceCursor, destination: Point, cssScale: number) {
  const start = state.previous;
  state.previous = destination;
  const tolerance = tracingRules.corridorPixels / cssScale;
  const travel = distance(start, destination);
  if (!travel || state.progress >= 1) return;
  const subdivisions = Math.min(3000, Math.ceil(travel / Math.max(path.spacing * 1.5, 1 / cssScale)));
  const stride = travel / subdivisions;
  for (let i = 1; i <= subdivisions; i++) {
    const point = lerp(start, destination, i / subdivisions);
    const previous = lerp(start, destination, (i - 1) / subdivisions);
    if (!state.engaged) {
      state.engaged = distance(point, path.pointAt(state.progress)) <= tolerance * 0.55;
      continue;
    }
    const arc = state.progress * path.length;
    const first = Math.max(0, Math.floor((arc - Math.min(tolerance * 0.5, path.length * 0.05)) / path.spacing));
    // At sharp corners a real finger rounds the vertex. Look just past the
    // vertex, but still cap how much arc each input sample can contribute.
    const ceiling = Math.min(path.length, arc + stride * 1.8 + Math.min(tolerance * 0.6, path.length * 0.045));
    const last = Math.min(path.points.length - 2, Math.floor(ceiling / path.spacing));
    let best = distance(point, path.pointAt(state.progress));
    let next = arc;
    let aligned = false;
    for (let sample = first; sample <= last; sample++) {
      const a = path.points[sample];
      const b = path.points[sample + 1];
      const t = Math.min(projection(point, a, b), (ceiling / path.spacing) - sample);
      const gap = distance(point, lerp(a, b, t));
      if (gap < best - 1e-7) {
        best = gap;
        next = (sample + t) * path.spacing;
        aligned = (point.x - previous.x) * (b.x - a.x) + (point.y - previous.y) * (b.y - a.y) > 0;
      }
    }
    if (best > tolerance) {
      state.engaged = false;
      continue;
    }
    if (next <= arc || !aligned) continue;
    state.progress = Math.min(next, arc + stride * 1.8) / path.length;
    if (state.progress >= tracingRules.completion) {
      state.progress = 1;
      break;
    }
  }
}
