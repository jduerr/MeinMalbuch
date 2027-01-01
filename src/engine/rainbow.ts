import { distance, lerp } from '../templates/geometry';
import type { Point, ViewBox } from '../templates/types';

export function rainbowColor(phase: number) {
  return `hsl(${(phase * 360) % 360} 85% 54%)`;
}

export function rainbowFill(ctx: CanvasRenderingContext2D, [x, y, w, h]: ViewBox) {
  const gradient = ctx.createLinearGradient(x, y, x + w, y + h * 0.3);
  for (let i = 0; i <= 12; i++) gradient.addColorStop(i / 12, rainbowColor(i / 12 * 0.88));
  return gradient;
}

// Keep the phase in document coordinates so resizing, zoom and replay agree.
export function rainbowStroke(ctx: CanvasRenderingContext2D, lines: Point[][], width: number, viewBox: ViewBox) {
  const cycle = Math.max(viewBox[2], viewBox[3]) * 0.35;
  let travelled = 0;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  for (const line of lines) {
    if (line.length === 1) {
      ctx.fillStyle = rainbowColor(travelled / cycle);
      ctx.beginPath();
      ctx.arc(line[0].x, line[0].y, width / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 1; i < line.length; i++) {
      const start = line[i - 1];
      const end = line[i];
      const length = distance(start, end);
      if (!length) continue;
      const pieces = Math.ceil(length / (cycle / 12));
      for (let j = 0; j < pieces; j++) {
        const a = lerp(start, end, j / pieces);
        const b = lerp(start, end, (j + 1) / pieces);
        const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        gradient.addColorStop(0, rainbowColor((travelled + length * j / pieces) / cycle));
        gradient.addColorStop(1, rainbowColor((travelled + length * (j + 1) / pieces) / cycle));
        ctx.strokeStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      travelled += length;
    }
  }
}
