import type { ViewBox } from '../templates/types';
import type { Ink } from './document';

const tiles = new Map<string, HTMLCanvasElement>();

function randomSeed(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function glitterTile(ink: Ink) {
  const key = `${ink.color}:${ink.seed}`;
  const cached = tiles.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  const size = 160;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = ink.color;
  ctx.fillRect(0, 0, size, size);
  const random = randomSeed(ink.seed);
  for (let i = 0; i < 260; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 0.6 + random() * 2.2;
    const opacity = 0.24 + random() * 0.66;
    ctx.fillStyle = i % 4 === 0 ? `rgba(59,25,61,${opacity * 0.55})` : `rgba(255,251,225,${opacity})`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = '#fffdf0';
  for (const [x, y, radius] of [[22, 32, 7], [113, 56, 10], [66, 122, 8], [145, 137, 5]]) {
    ctx.beginPath();
    ctx.moveTo(x, y - radius);
    ctx.quadraticCurveTo(x + 1, y - 1, x + radius * 0.7, y);
    ctx.quadraticCurveTo(x + 1, y + 1, x, y + radius);
    ctx.quadraticCurveTo(x - 1, y + 1, x - radius * 0.7, y);
    ctx.quadraticCurveTo(x - 1, y - 1, x, y - radius);
    ctx.fill();
  }
  if (tiles.size >= 32) tiles.delete(tiles.keys().next().value!);
  tiles.set(key, canvas);
  return canvas;
}

const patterns = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern>>();

export function inkStyle(ctx: CanvasRenderingContext2D, ink: Ink, viewBox: ViewBox) {
  if (ink.material === 'plain') return ink.color;
  const key = `${ink.color}:${ink.seed}:${viewBox.join(':')}`;
  let contextPatterns = patterns.get(ctx);
  if (!contextPatterns) patterns.set(ctx, contextPatterns = new Map());
  const cached = contextPatterns.get(key);
  if (cached) return cached;
  const tile = glitterTile(ink);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return ink.color;
  const scale = Math.max(viewBox[2], viewBox[3]) / 1050;
  pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, viewBox[0], viewBox[1]]));
  if (contextPatterns.size >= 32) contextPatterns.delete(contextPatterns.keys().next().value!);
  contextPatterns.set(key, pattern);
  return pattern;
}
