import type { Point, ViewBox } from '../templates/types';

export function fit(viewBox: ViewBox, width: number, height: number) {
  const [x, y, w, h] = viewBox;
  const scale = Math.min(width / w, height / h);
  return {
    scale,
    tx: (width - w * scale) / 2 - x * scale,
    ty: (height - h * scale) / 2 - y * scale,
  };
}

export function toDrawing(point: Point, matrix: ReturnType<typeof fit>) {
  return { x: (point.x - matrix.tx) / matrix.scale, y: (point.y - matrix.ty) / matrix.scale };
}

export function inView(point: Point, [x, y, width, height]: ViewBox) {
  return point.x >= x && point.y >= y && point.x <= x + width && point.y <= y + height;
}

export function bufferSize(width: number, height: number, dpr: number) {
  const ratio = Math.min(dpr, 2048 / Math.max(width, height), Math.sqrt(2700000 / (width * height)));
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))] as const;
}
