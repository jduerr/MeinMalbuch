import { distance } from '../templates/geometry';
import type { Point } from '../templates/types';
import type { Drawing, Ink } from './document';
import { geometry } from './paths';

type Spark = { point: Point; color: string; region: string | null; born: number; angle: number; reach: number };
const lifetime = 370;

export class Sparks {
  private items: Spark[] = [];
  private last?: { time: number; point: Point };

  begin() { this.last = undefined; }
  clear() { this.items.length = 0; this.begin(); }

  emit(point: Point, region: string | null, ink: Ink, unit: number) {
    const now = performance.now();
    if (this.last && (now - this.last.time < 42 || distance(this.last.point, point) < 8 * unit)) return;
    this.last = { time: now, point };
    const origin = Math.random() * Math.PI * 2;
    for (let i = 0; i < 3; i++) {
      this.items.push({ point, region, born: now, angle: origin + i * 2.094,
        reach: unit * (13 + Math.random() * 12), color: i === 1 ? '#fff1aa' : ink.color });
    }
    if (this.items.length > 30) this.items.splice(0, this.items.length - 30);
  }

  draw(ctx: CanvasRenderingContext2D, drawing: Drawing, now: number) {
    this.items = this.items.filter(dot => now - dot.born < lifetime);
    if (!this.items.length) return false;
    const { template, viewBox } = drawing;
    const unit = Math.max(viewBox[2], viewBox[3]) / 640;
    ctx.save();
    ctx.beginPath();
    ctx.rect(...viewBox);
    ctx.clip();
    for (const dot of this.items) {
      const age = Math.max(0, (now - dot.born) / lifetime);
      const t = 1 - (1 - age) ** 2;
      const x = dot.point.x + Math.cos(dot.angle) * dot.reach * t;
      const y = dot.point.y + Math.sin(dot.angle) * dot.reach * t - t * unit * 5;
      const radius = (4 + 2 * t) * (1 - age) * unit;
      const shape = dot.region && template ? geometry(template).regions.get(dot.region) : undefined;
      ctx.save();
      if (shape) ctx.clip(shape.path, shape.fillRule);
      ctx.globalAlpha = (1 - age) * 0.85;
      ctx.fillStyle = dot.color;
      ctx.strokeStyle = '#fffdf5';
      ctx.lineWidth = unit * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius * 0.24, y - radius * 0.24);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x + radius * 0.24, y + radius * 0.24);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius * 0.24, y + radius * 0.24);
      ctx.lineTo(x - radius, y);
      ctx.lineTo(x - radius * 0.24, y - radius * 0.24);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return true;
  }
}
