import type { Point, Shape, ViewBox } from '../templates/types';
import { fit } from './coordinates';
import { currentWallpaper, isTracing, traceState, type Action, type Drawing, type Stroke, type Trace } from './document';
import { inkStyle } from './glitter';
import { geometry, type TracePath } from './paths';
import { rainbowFill, rainbowStroke } from './rainbow';
import { drawWallpaper } from './wallpapers';

const isPaint = (action: Action) => action.kind === 'fill' || action.kind === 'stroke' || action.kind === 'erase';
type ShapeFilter = (shape?: Shape) => boolean;

export function paper(ctx: CanvasRenderingContext2D, [x, y, w, h]: ViewBox) {
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, w, h);
}

function applyMatrix(ctx: CanvasRenderingContext2D, box: ViewBox) {
  const { scale, tx, ty } = fit(box, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(scale, 0, 0, scale, tx, ty);
}

function clear(ctx: CanvasRenderingContext2D) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

function context(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d')!;
}

function strokePath(lines: Stroke['lines'], width: number) {
  const path = new Path2D();
  const dots = new Path2D();
  for (const line of lines) {
    const first = line[0];
    if (!first) continue;
    if (line.length === 1) {
      dots.moveTo(first.x + width / 2, first.y);
      dots.arc(first.x, first.y, width / 2, 0, Math.PI * 2);
      continue;
    }
    path.moveTo(first.x, first.y);
    for (let i = 1; i < line.length - 1; i++) {
      const current = line[i];
      const next = line[i + 1];
      path.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }
    const last = line[line.length - 1];
    path.lineTo(last.x, last.y);
  }
  return { path, dots };
}

export function applyPaint(ctx: CanvasRenderingContext2D, drawing: Drawing, action: Action) {
  if (action.kind !== 'fill' && action.kind !== 'erase' && action.kind !== 'stroke') return;
  const { template, viewBox } = drawing;
  const shape = template && action.region ? geometry(template).regions.get(action.region) : undefined;
  if (template && !shape) return;
  ctx.save();
  if (shape) ctx.clip(shape.path, shape.fillRule);
  else {
    ctx.beginPath();
    ctx.rect(...viewBox);
    ctx.clip();
  }
  if (action.kind === 'fill') {
    ctx.clearRect(...viewBox);
    ctx.fillStyle = action.ink.material === 'rainbow' ? rainbowFill(ctx, viewBox) : inkStyle(ctx, action.ink, viewBox);
    ctx.fillRect(...viewBox);
  } else if (action.kind === 'stroke' && action.ink.material === 'rainbow') {
    rainbowStroke(ctx, action.lines, action.width, viewBox);
  } else {
    const { path, dots } = strokePath(action.lines, action.width);
    if (action.kind === 'erase') ctx.globalCompositeOperation = 'destination-out';
    const style = action.kind === 'erase' ? '#000000' : inkStyle(ctx, action.ink, viewBox);
    ctx.strokeStyle = ctx.fillStyle = style;
    ctx.lineWidth = action.width;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke(path);
    ctx.fill(dots);
  }
  ctx.restore();
}

function tracePoints(path: TracePath, from: number, to: number) {
  const points = [path.pointAt(from)];
  for (let i = Math.floor(from * (path.points.length - 1)) + 1; i < to * (path.points.length - 1); i++) {
    points.push(path.points[i]);
  }
  points.push(path.pointAt(to));
  return points;
}

function traceLine(path: TracePath, from: number, to: number) {
  const line = new Path2D();
  const [first, ...rest] = tracePoints(path, from, to);
  line.moveTo(first.x, first.y);
  for (const point of rest) line.lineTo(point.x, point.y);
  return line;
}

function drawTrace(ctx: CanvasRenderingContext2D, drawing: Drawing, action: Trace, path: TracePath) {
  if (action.kind === 'skip' || action.to <= action.from) return;
  const width = Math.max(drawing.viewBox[2], drawing.viewBox[3]) / 60;
  if (action.ink.material === 'rainbow') {
    rainbowStroke(ctx, [tracePoints(path, action.from, action.to)], width, drawing.viewBox);
    return;
  }
  ctx.strokeStyle = inkStyle(ctx, action.ink, drawing.viewBox);
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.stroke(traceLine(path, action.from, action.to));
}

type Guides = { highlight?: string | null; hint?: number; diagnose?: boolean };

function renderLayers(ctx: CanvasRenderingContext2D, drawing: Drawing, plane: HTMLCanvasElement,
  active?: Action, guides?: Guides, filter: ShapeFilter = () => true, white = true) {
  clear(ctx);
  applyMatrix(ctx, drawing.viewBox);
  const wallpaper = currentWallpaper(drawing);
  if (white) {
    paper(ctx, drawing.viewBox);
    if (wallpaper) drawWallpaper(ctx, drawing.viewBox, wallpaper);
  }
  const { template } = drawing;
  const art = template ? geometry(template) : null;
  const state = traceState(drawing);
  const tracing = Boolean(guides && isTracing(drawing, state));
  const steps = template?.tracing ?? [];
  const relevant = art?.paths.filter(filter) ?? [];
  for (const shape of relevant) {
    if (!art?.regions.has(shape.id)) continue;
    if (shape.fill !== 'none' || wallpaper) {
      ctx.fillStyle = shape.fill === 'none' ? '#FFFFFF' : shape.fill;
      ctx.fill(shape.path, shape.fillRule);
    }
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(plane, 0, 0);
  ctx.restore();
  if (guides?.highlight && art?.regions.has(guides.highlight)) {
    const shape = art.regions.get(guides.highlight)!;
    ctx.fillStyle = '#42b7a220';
    ctx.fill(shape.path, shape.fillRule);
  }
  for (const shape of relevant) {
    if (!art?.regions.has(shape.id) && shape.fill !== 'none') {
      ctx.fillStyle = shape.fill;
      ctx.fill(shape.path, shape.fillRule);
    }
    if (shape.stroke === 'none' || shape.strokeWidth === 0) continue;
    if (tracing && steps.some(step => step.pathId === shape.id)) continue;
    ctx.strokeStyle = shape.stroke;
    ctx.lineCap = shape.cap;
    ctx.lineJoin = shape.join;
    ctx.lineWidth = shape.strokeWidth;
    ctx.stroke(shape.path);
  }
  if (!art) return;
  const unit = Math.max(drawing.viewBox[2], drawing.viewBox[3]) / 640;
  if (tracing) {
    for (let i = state.step + 1; i < steps.length; i++) {
      const path = art.traces.get(steps[i].pathId)!;
      ctx.lineWidth = 5 * unit;
      ctx.strokeStyle = '#d9dcdf';
      ctx.stroke(traceLine(path, 0, 1));
    }
  }
  const draw = (action: Action) => {
    if (action.kind !== 'trace' && action.kind !== 'help') return;
    const path = art.traces.get(action.path);
    if (path && relevant.some(shape => shape.id === action.path)) drawTrace(ctx, drawing, action, path);
  };
  for (let i = 0; i < drawing.cursor; i++) draw(drawing.actions[i]);
  if (active) draw(active);
  if (tracing) {
    const path = art.traces.get(steps[state.step].pathId)!;
    const progress = active?.kind === 'trace' ? active.to : state.progress;
    if (progress < 1) {
      ctx.save();
      ctx.strokeStyle = '#627291';
      ctx.lineCap = 'round';
      ctx.lineWidth = 5 * unit;
      ctx.setLineDash([1 * unit, 13 * unit]);
      ctx.stroke(traceLine(path, progress, 1));
      ctx.restore();
      if (!active) {
        const start = path.pointAt(progress);
        const end = path.pointAt(Math.min(1, progress + 30 * unit / path.length));
        drawGuide(ctx, start, end, unit);
        if (guides?.hint !== undefined) {
          const point = path.pointAt(Math.min(1, progress + guides.hint * 85 * unit / path.length));
          ctx.beginPath();
          ctx.arc(point.x, point.y, 13 * unit, 0, 2 * Math.PI);
          ctx.strokeStyle = '#ffc24c';
          ctx.lineWidth = 4 * unit;
          ctx.stroke();
        }
      }
    }
  }
  if (guides?.diagnose) {
    ctx.textAlign = 'center';
    ctx.font = `bold ${15 * unit}px sans-serif`;
    for (const [id, shape] of art.regions) {
      ctx.fillStyle = '#29baba44';
      ctx.fill(shape.path, shape.fillRule);
      const bounds = shape.edges.flatMap(edge => [edge.a, edge.b]);
      const xs = bounds.map(point => point.x);
      const ys = bounds.map(point => point.y);
      const x = (Math.min(...xs) + Math.max(...xs)) / 2;
      const y = (Math.min(...ys) + Math.max(...ys)) / 2;
      ctx.lineWidth = 4 * unit;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(id, x, y);
      ctx.fillStyle = '#182941';
      ctx.fillText(id, x, y);
    }
  }
}

function drawGuide(ctx: CanvasRenderingContext2D, start: Point, end: Point, unit: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(start.x, start.y, 10 * unit, 0, 2 * Math.PI);
  ctx.fillStyle = '#146c63';
  ctx.fill();
  ctx.lineWidth = 3 * unit;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.translate(end.x, end.y);
  ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x));
  ctx.beginPath();
  ctx.moveTo(6 * unit, 0);
  ctx.lineTo(-5 * unit, -6 * unit);
  ctx.lineTo(-5 * unit, 6 * unit);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class Surface {
  private ctx: CanvasRenderingContext2D;
  private plane = context(1, 1);
  private live = context(1, 1);
  private stable?: Drawing;
  private checkpoints: { format: 1; actions: Drawing['actions']; cursor: number; bitmap: HTMLCanvasElement }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  render(drawing: Drawing, active?: Action, guides?: Guides) {
    const { width, height } = this.ctx.canvas;
    if (this.plane.canvas.width !== width || this.plane.canvas.height !== height) {
      for (const buffer of [this.plane.canvas, this.live.canvas]) {
        buffer.width = width;
        buffer.height = height;
      }
      this.stable = undefined;
      this.checkpoints = [];
    }
    const old = this.stable;
    if (!old || old.id !== drawing.id) this.checkpoints = [];
    if (!old || old.actions !== drawing.actions || old.cursor !== drawing.cursor || old.id !== drawing.id) {
      const matches = (actions: Drawing['actions'], cursor: number) =>
        cursor <= drawing.cursor && (actions === drawing.actions
          || actions.slice(0, cursor).every((action, index) => action === drawing.actions[index]));
      let start = 0;
      if (old?.id === drawing.id && matches(old.actions, old.cursor)) {
        start = old.cursor;
      } else {
        clear(this.plane);
        const closest = [...this.checkpoints].reverse().find(item => matches(item.actions, item.cursor));
        if (closest) {
          start = closest.cursor;
          this.plane.drawImage(closest.bitmap, 0, 0);
        }
      }
      applyMatrix(this.plane, drawing.viewBox);
      for (let i = start; i < drawing.cursor; i++) applyPaint(this.plane, drawing, drawing.actions[i]);
      this.stable = drawing;
      if (drawing.cursor > start && drawing.cursor % 40 === 0) {
        const snapshot = context(width, height);
        snapshot.drawImage(this.plane.canvas, 0, 0);
        this.checkpoints = this.checkpoints.filter(item => item.cursor < drawing.cursor && matches(item.actions, item.cursor)).slice(-1);
        this.checkpoints.push({ format: 1, actions: drawing.actions, cursor: drawing.cursor, bitmap: snapshot.canvas });
      }
    }
    let plane = this.plane;
    if (active && isPaint(active)) {
      clear(this.live);
      this.live.drawImage(this.plane.canvas, 0, 0);
      applyMatrix(this.live, drawing.viewBox);
      applyPaint(this.live, drawing, active);
      plane = this.live;
    }
    renderLayers(this.ctx, drawing, plane.canvas, active, guides);
  }
}

function renderStill(drawing: Drawing, length: number) {
  const [, , w, h] = drawing.viewBox;
  const scale = length / Math.max(w, h);
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));
  const image = context(width, height);
  const plane = context(width, height);
  applyMatrix(plane, drawing.viewBox);
  for (let i = 0; i < drawing.cursor; i++) applyPaint(plane, drawing, drawing.actions[i]);
  renderLayers(image, drawing, plane.canvas);
  return { image, plane };
}

export function renderImage(drawing: Drawing, length = 2048) {
  return renderStill(drawing, length).image.canvas;
}

export async function png(drawing: Drawing, length = 2048) {
  const { image, plane } = renderStill(drawing, length);
  const canvas = image.canvas;
  try {
    // Flush deferred drawing before asking the browser to encode the image.
    const center = image.getImageData(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1);
    if (!center.data[3]) throw new Error('Das PNG hatte keine deckende Zeichenfläche.');
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG konnte nicht erstellt werden.')), 'image/png');
    });
  } finally {
    // Keep both sources alive through encoding, then release their backing stores.
    for (const buffer of [canvas, plane.canvas]) buffer.width = buffer.height = 1;
  }
}

export function celebrationFrames(canvas: HTMLCanvasElement, drawing: Drawing) {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const preset = drawing.template?.celebration;
  const [x, y, w, h] = drawing.viewBox;
  const [pivotX, pivotY] = preset?.pivot ?? [x + w / 2, y + h / 2];
  const moving: ShapeFilter = shape => !preset || Boolean(shape?.groups.includes(preset.targetId));
  const fixed: ShapeFilter = shape => !moving(shape);
  function part(filter: ShapeFilter) {
    const output = context(width, height);
    const plane = context(width, height);
    applyMatrix(plane, drawing.viewBox);
    const shapes = drawing.template ? geometry(drawing.template).regions : null;
    for (let i = 0; i < drawing.cursor; i++) {
      const action = drawing.actions[i];
      if ('region' in action && filter(action.region ? shapes?.get(action.region) : undefined)) applyPaint(plane, drawing, action);
    }
    renderLayers(output, drawing, plane.canvas, undefined, undefined, filter, false);
    return output.canvas;
  }
  const back = part(fixed);
  const front = part(moving);
  const { scale, tx, ty } = fit(drawing.viewBox, width, height);
  const wallpaper = currentWallpaper(drawing);
  return (progress: number) => {
    clear(ctx);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    if (wallpaper) {
      ctx.save();
      applyMatrix(ctx, drawing.viewBox);
      drawWallpaper(ctx, drawing.viewBox, wallpaper);
      ctx.restore();
    }
    ctx.drawImage(back, 0, 0);
    const motion = Math.sin(progress * Math.PI * 4) * Math.sin(progress * Math.PI);
    ctx.save();
    const px = pivotX * scale + tx;
    const py = pivotY * scale + ty;
    ctx.translate(px, py);
    if (preset?.preset === 'bounce') ctx.translate(0, -Math.abs(motion) * h * scale * 0.066);
    else ctx.rotate(motion * (preset?.preset === 'rock' ? 0.10 : 0.052));
    ctx.translate(-px, -py);
    ctx.drawImage(front, 0, 0);
    ctx.restore();
  };
}
