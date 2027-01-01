import { expect, type Page } from '@playwright/test';
import type { Drawing } from '../../src/engine/document';
import type { Point } from '../../src/templates/types';

export async function openMotif(page: Page, mode: 'Ausmalen' | 'Nachzeichnen', name = 'Segelboot') {
  await page.getByRole('button', { name: new RegExp(`^${mode}`) }).click();
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByLabel('Zeichenfläche')).toBeVisible();
}

export async function pagePosition(page: Page, point: Point, size = [640, 520]) {
  const box = (await page.getByLabel('Zeichenfläche').boundingBox())!;
  const scale = Math.min(box.width / size[0], box.height / size[1]);
  return {
    x: box.x + (box.width - size[0] * scale) / 2 + point.x * scale,
    y: box.y + (box.height - size[1] * scale) / 2 + point.y * scale,
  };
}

export async function stroke(page: Page, points: Point[]) {
  const positions = await Promise.all(points.map(point => pagePosition(page, point)));
  await page.mouse.move(positions[0].x, positions[0].y);
  await page.mouse.down();
  for (const point of positions.slice(1)) await page.mouse.move(point.x, point.y);
  await page.mouse.up();
}

export async function tracePath(page: Page, d: string, from = 0, to = 1) {
  const points = await page.evaluate(({ d, from, to }) => {
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    shape.setAttribute('d', d);
    const length = shape.getTotalLength();
    const segments = Math.max(1, Math.ceil(length * (to - from) / 12));
    return Array.from({ length: segments + 1 }, (_, i) => {
      const { x, y } = shape.getPointAtLength(length * (from + (to - from) * i / segments));
      return { x, y };
    });
  }, { d, from, to });
  await stroke(page, points);
}

export async function canvasImage(page: Page, name = 'Zeichenfläche') {
  await page.waitForFunction(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
  return page.getByLabel(name).evaluate(element => (element as HTMLCanvasElement).toDataURL());
}

export async function pixel(page: Page, point: Point) {
  return page.getByLabel('Zeichenfläche').evaluate(async (element, p) => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const canvas = element as HTMLCanvasElement;
    const scale = Math.min(canvas.width / 640, canvas.height / 520);
    const x = Math.round((canvas.width - 640 * scale) / 2 + p.x * scale);
    const y = Math.round((canvas.height - 520 * scale) / 2 + p.y * scale);
    return Array.from(canvas.getContext('2d')!.getImageData(x, y, 1, 1).data);
  }, point);
}

export async function saved(page: Page) {
  return page.evaluate(async () => {
    const connection = indexedDB.open(`mein-malatelier:${new URL('.', document.baseURI).pathname}`, 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      connection.onsuccess = () => resolve(connection.result);
      connection.onerror = () => reject(connection.error);
    });
    try {
      if (!db.objectStoreNames.contains('bilder')) return [];
      const result = await new Promise<Drawing[]>((resolve, reject) => {
        const request = db.transaction('bilder').objectStore('bilder').getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      return result.sort((a, b) => b.updated - a.updated).map(({ thumbnail: _thumbnail, ...record }) => {
        return { ...record, hasThumbnail: Boolean(_thumbnail) };
      });
    } finally { db.close(); }
  });
}

export const boatPaths = [
  'M270 114 L270 304 L96 304 Z',
  'M322 82 Q456 154 522 304 L322 304 Z',
  'M80 340 L560 340 Q520 420 450 420 L190 420 Q120 420 80 340 Z',
];

export async function tools(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Werkzeuge', exact: true });
  if (!await dialog.isVisible()) await page.getByRole('button', { name: 'Werkzeuge öffnen' }).click();
  return dialog;
}

export async function useTool(page: Page, name: string, count = 1) {
  const dialog = await tools(page);
  for (let i = 0; i < count; i++) await dialog.getByRole('button', { name, exact: true }).click();
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Schließen' }).click();
}

export async function colorPanel(page: Page, material?: 'Farben' | 'Glitzer') {
  await page.getByRole('button', { name: 'Farbpalette öffnen' }).click();
  const dialog = page.getByRole('dialog', { name: 'Farbpalette' });
  if (material) await dialog.getByRole('button', { name: material, exact: true }).click();
  return dialog;
}

export async function chooseColor(page: Page, name: string, material?: 'Farben' | 'Glitzer') {
  const dialog = await colorPanel(page, material);
  await dialog.getByRole('button', { name, exact: name !== 'Regenbogen' }).click();
}

export async function parents(page: Page) {
  if (await page.getByRole('button', { name: 'Werkzeuge öffnen' }).isVisible()) await tools(page);
  const button = page.getByRole('button', { name: 'Elternbereich öffnen' });
  await button.focus();
  await button.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Elternbereich' })).toBeVisible();
}
