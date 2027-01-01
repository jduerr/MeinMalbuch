import svg from './fixtures/grenzen.svg?raw';
import json from './fixtures/grenzen.json?raw';
import boatSvg from '../content/templates/segelboot.svg?raw';
import boatJson from '../content/templates/segelboot.json?raw';
import { bufferSize, fit } from '../src/engine/coordinates';
import { append, newDrawing } from '../src/engine/document';
import { paletteInk } from '../src/engine/palette';
import { channelStroke, pickRegion } from '../src/engine/paths';
import { applyPaint, celebrationFrames } from '../src/engine/render';
import type { Point } from '../src/templates/types';
import { validatePair } from '../src/templates/validate';

const fixture = validatePair('grenzen', svg, json);

function polygonContains(vertices: number[][], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [ax, ay] = vertices[i];
    const [bx, by] = vertices[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

const outer = [[75, 50], [365, 50], [365, 405], [75, 405], [75, 295], [220, 295], [220, 240], [75, 240], [25, 140]];
const hole = [[160, 100], [260, 100], [260, 195], [160, 195]];

function expected(x: number, y: number) {
  return polygonContains(outer, x, y) && !polygonContains(hole, x, y);
}

function measure(width: number, height: number, dpr: number, gesture: Point[]) {
  const drawing = newDrawing('paint', fixture);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = bufferSize(width, height, dpr);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const pixelsBefore = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const matrix = fit(fixture.viewBox, canvas.width, canvas.height);
  ctx.setTransform(matrix.scale, 0, 0, matrix.scale, matrix.tx, matrix.ty);
  const hit = pickRegion(fixture, gesture[0]);
  const lines = [[gesture[0]]];
  if (hit) {
    const cursor = { previous: gesture[0], tail: lines[0] };
    for (const point of gesture.slice(1)) channelStroke(fixture, hit, lines, cursor, point, fixture.viewBox);
    applyPaint(ctx, drawing, { kind: 'stroke', region: hit, width: 72, lines, ink: paletteInk('glitter', 0) });
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let leaks = 0;
  let painted = 0;
  const shades = new Set<number>();
  const margin = 1.5 / matrix.scale;
  for (let row = 0; row < canvas.height; row++) {
    for (let col = 0; col < canvas.width; col++) {
      const offset = (row * canvas.width + col) * 4;
      if (pixels[offset + 3] === pixelsBefore[offset + 3]) continue;
      const x = (col + 0.5 - matrix.tx) / matrix.scale;
      const y = (row + 0.5 - matrix.ty) / matrix.scale;
      if (expected(x, y)) {
        painted++;
        shades.add(pixels[offset] * 65536 + pixels[offset + 1] * 256 + pixels[offset + 2]);
      } else {
        const edge = [-margin, 0, margin].some(dx => [-margin, 0, margin].some(dy => expected(x + dx, y + dy)));
        if (!edge) leaks++;
      }
    }
  }
  return { leaks, painted, shades: shades.size, parts: hit ? lines.length : 0 };
}

export function maskChecks() {
  const sizes = [[360, 610, 1], [800, 360, 2], [768, 1024, 3], [1440, 900, 1]];
  return sizes.map(([width, height, dpr]) => ({
    boundary: measure(width, height, dpr, [{ x: 100, y: 145 }, { x: 630, y: 145 }]),
    reentry: measure(width, height, dpr, [{ x: 125, y: 215 }, { x: 125, y: 355 }]),
    tip: measure(width, height, dpr, [{ x: 47, y: 142 }, { x: 8, y: 145 }]),
    outside: measure(width, height, dpr, [{ x: 55, y: 267 }, { x: 270, y: 265 }]),
    contour: measure(width, height, dpr, [{ x: 365, y: 190 }, { x: 250, y: 205 }]),
  }));
}

export function animationCheck() {
  const boat = validatePair('segelboot', boatSvg, boatJson);
  const drawing = append(newDrawing('paint', boat), { kind: 'fill', region: 'rumpf', ink: paletteInk('glitter', 0) });
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [640, 520];
  const ctx = canvas.getContext('2d')!;
  const frame = celebrationFrames(canvas, drawing);
  frame(0);
  const original = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  frame(0.375);
  const moving = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const isGold = (data: Uint8ClampedArray, index: number) => data[index] > 170
    && data[index + 1] > 100 && data[index + 2] < 145;
  let goldMoved = 0;
  let waterChanged = 0;
  for (let i = 0; i < original.length; i += 4) {
    if (i / 4 / 640 >= 442) {
      if (original[i] !== moving[i] || original[i + 1] !== moving[i + 1] || original[i + 2] !== moving[i + 2]) waterChanged++;
    } else if (isGold(original, i) !== isGold(moving, i)) goldMoved++;
  }
  return { waterChanged, goldMoved };
}

Object.assign(window, { maskChecks, animationCheck });
