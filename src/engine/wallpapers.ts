import type { ViewBox } from '../templates/types';
import type { WallpaperId } from './document';

type Stamp = [shape: string, color: string];
type Tile = { name: string; base: string; accent: string; ink: string; stamps: Stamp[][] };

export const wallpapers: Record<WallpaperId, Tile> = {
  ballons: { name: 'Ballons', base: '#ffeadf', accent: '#e48b93', ink: '#803c61', stamps: [
    [['M0 10Q-13 6-13-5A13 13 0 0 1 13-5Q13 6 0 10ZM0 10l-3 4h6Z', '#ff887d'], ['M0 14q-7 6 0 14', 'none']],
    [['M0 10Q-12 6-12-5A12 12 0 0 1 12-5Q12 6 0 10ZM0 10l-3 4h6Z', '#ac98f0'], ['M0 14q7 6 0 14', 'none']],
  ] },
  meer: { name: 'Unterwasserwelt', base: '#def7fb', accent: '#6ccddd', ink: '#2c6579', stamps: [
    [['M-15 0Q-3-15 10-4L18-10V10L10 4Q-3 15-15 0Z', '#f7af8c'], ['M-7 0h0.5', 'none']],
    [['M0 15q-16-2-9-13t1-14m8 27q12-7 8-16t4-12M0 15q5-11-2-21', 'none']],
  ] },
  werkstatt: { name: 'Werkstatt', base: '#fff1cb', accent: '#d59b60', ink: '#78613b', stamps: [
    [['M-3 15V-5h-9v-9H8l6 7H3v22Z', '#f39b66']],
    [['M-13 7 3-9l-2-5 5-2 2 6 6 2 2 5-7 1-17 17Z', '#b6d2e5']],
  ] },
  garten: { name: 'Garten', base: '#f5efdc', accent: '#b7b76b', ink: '#6d6c44', stamps: [
    [['M0 15V-4m0 12q-10 1-10-6 7-1 10 6m0 3q11 0 11-7-8 0-11 7', 'none'],
      ['M0-5q-15 1-10-8 3-6 9-2 7-7 11 0 5 8-10 10Z', '#ef92b5']],
    [['M0 0Q7-13 18-9 10 5 0 0Q-10 5-18-9-7-13 0 0ZM0 0q5 5 0 9-5-4 0-9Z', '#e4aaeb']],
  ] },
  wald: { name: 'Wald', base: '#e7f2da', accent: '#85b484', ink: '#56794d', stamps: [
    [['M-2 16V9H-14l7-9h-5l12-15 12 15H7l7 9H2v7Z', '#92c796']],
    [['M-2 15V3h4v12Z', '#d2a27c'], ['M-14 3a14 14 0 0 1 28 0Z', '#eea394'], ['M-4-5h0.1M3-6h0.1M8-1h0.1', 'none']],
  ] },
  sterne: { name: 'Sternenhimmel', base: '#eae5fc', accent: '#9a99dc', ink: '#72648e', stamps: [
    [['M0-15 4-5 15-4 7 3 10 14 0 8-10 14-7 3-15-4-4-5Z', '#ffcf75']],
    [['M11-12A14 14 0 1 0 15 9 13 13 0 0 1 11-12Z', '#f6bc89']],
  ] },
};

const tiles = new Map<WallpaperId, HTMLCanvasElement>();

export function wallpaperTile(id: WallpaperId) {
  const prior = tiles.get(id);
  if (prior) return prior;
  const tile = wallpapers[id];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.fillStyle = tile.base;
  ctx.fillRect(0, 0, 96, 96);
  ctx.fillStyle = tile.accent;
  for (const [x, y, r] of [[11, 58, 2], [48, 15, 2.7], [74, 15, 1.6], [40, 83, 2], [84, 87, 2.4], [85, 34, 3], [40, 50, 1.7]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  tile.stamps.forEach((stamp, i) => {
    ctx.save();
    ctx.translate(i ? 68 : 25, i ? 64 : 27);
    ctx.rotate(i ? 0.12 : -0.19);
    ctx.strokeStyle = tile.ink;
    ctx.lineWidth = 1.35;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [d, color] of stamp) {
      const shape = new Path2D(d);
      if (color !== 'none') {
        ctx.fillStyle = color;
        ctx.fill(shape);
      }
      ctx.stroke(shape);
    }
    ctx.restore();
  });
  tiles.set(id, canvas);
  return canvas;
}

const patterns = new WeakMap<CanvasRenderingContext2D, { key: string; pattern: CanvasPattern }>();

export function drawWallpaper(ctx: CanvasRenderingContext2D, box: ViewBox, id: WallpaperId) {
  const key = `${id}:${box.join(':')}`;
  let entry = patterns.get(ctx);
  if (entry?.key !== key) {
    const pattern = ctx.createPattern(wallpaperTile(id), 'repeat');
    if (!pattern) return;
    const scale = Math.max(box[2], box[3]) / 1450;
    pattern.setTransform(new DOMMatrix([scale, 0, 0, scale, box[0], box[1]]));
    entry = { key, pattern };
    patterns.set(ctx, entry);
  }
  ctx.fillStyle = entry.pattern;
  ctx.fillRect(...box);
}
