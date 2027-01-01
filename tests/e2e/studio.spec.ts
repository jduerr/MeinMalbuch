import { expect, test } from '@playwright/test';
import { canvasImage, chooseColor, colorPanel, openMotif, pagePosition, parents, pixel, saved, stroke, tools, useTool } from './helpers';

test('Werkzeuge und Farben öffnen rechts oben, ohne die Zeichenfläche zu verkleinern', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  const canvas = page.getByLabel('Zeichenfläche');
  const before = await canvas.boundingBox();
  for (const [label, title] of [['Werkzeuge öffnen', 'Werkzeuge'], ['Farbpalette öffnen', 'Farbpalette']]) {
    const trigger = page.getByRole('button', { name: label });
    const box = (await trigger.boundingBox())!;
    expect(box.x).toBeGreaterThan(180);
    expect(box.y).toBeLessThan(75);
    await trigger.press('Enter');
    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
    expect(await canvas.boundingBox()).toEqual(before);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: title })).toHaveCount(0);
    await expect(trigger).toBeFocused();
  }
});

test('Regenbogen folgt einem Strich und bleibt bei Undo, Neustart und PNG erhalten', async ({ page }) => {
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  await chooseColor(page, 'Regenbogen');
  const panel = await colorPanel(page);
  await expect(panel.getByRole('button', { name: /Regenbogen/ })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Schließen' }).click();
  await stroke(page, [{ x: 118, y: 361 }, { x: 241, y: 378 }, { x: 384, y: 377 }, { x: 533, y: 349 }]);
  await expect.poll(async () => (await saved(page))[0].actions[0]).toMatchObject({ kind: 'stroke', ink: { material: 'rainbow' } });
  const samples = await Promise.all([{ x: 141, y: 364 }, { x: 186, y: 370 }, { x: 224, y: 376 }, { x: 268, y: 378 }].map(p => pixel(page, p)));
  expect(new Set(samples.map(sample => sample.join(','))).size).toBe(4);
  expect(samples.every(sample => Math.max(...sample.slice(0, 3)) - Math.min(...sample.slice(0, 3)) > 80)).toBe(true);
  expect(await pixel(page, { x: 221, y: 256 })).toEqual([255, 255, 255, 255]);
  const painted = await canvasImage(page);
  await useTool(page, 'Rückgängig');
  expect(await pixel(page, { x: 186, y: 370 })).toEqual([255, 255, 255, 255]);
  await useTool(page, 'Wiederholen');
  expect(await canvasImage(page)).toBe(painted);
  await expect.poll(async () => (await saved(page))[0].cursor).toBe(1);
  await page.reload();
  await page.getByRole('button', { name: /Weitermalen/ }).click();
  expect(await canvasImage(page)).toBe(painted);
  await parents(page);
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  const colors = await page.getByRole('img', { name: 'PNG von Segelboot' }).evaluate(async image => {
    const png = image as HTMLImageElement;
    await png.decode();
    const canvas = document.createElement('canvas');
    canvas.width = png.naturalWidth;
    canvas.height = png.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(png, 0, 0);
    const scale = canvas.width / 640;
    return [141, 186, 224].map((x, i) => [...ctx.getImageData(Math.round(x * scale), Math.round([364, 370, 376][i] * scale), 1, 1).data]);
  });
  expect(new Set(colors.map(color => color.join(','))).size).toBe(3);
  expect(colors.every(color => Math.max(...color.slice(0, 3)) - Math.min(...color.slice(0, 3)) > 80)).toBe(true);
});

test('Tapeten sind eine eigene Hintergrundebene und lassen sich wechseln und entfernen', async ({ page }) => {
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  await stroke(page, [{ x: 216, y: 253 }]);
  const blank = await canvasImage(page);
  async function wallpaper(name: string) {
    await (await tools(page)).getByRole('button', { name: 'Tapeten' }).click();
    const dialog = page.getByRole('dialog', { name: 'Tapeten' });
    await expect(dialog.getByRole('button')).toHaveCount(8);
    await dialog.getByRole('button', { name, exact: true }).click();
  }
  await wallpaper('Ballons');
  const balloons = await canvasImage(page);
  expect(balloons).not.toBe(blank);
  expect(await pixel(page, { x: 216, y: 253 })).toEqual([239, 64, 84, 255]);
  expect(await pixel(page, { x: 405, y: 252 })).toEqual([255, 255, 255, 255]);
  await wallpaper('Wald');
  const forest = await canvasImage(page);
  expect(forest).not.toBe(balloons);
  await useTool(page, 'Rückgängig');
  expect(await canvasImage(page)).toBe(balloons);
  await useTool(page, 'Wiederholen');
  expect(await canvasImage(page)).toBe(forest);
  await expect.poll(async () => (await saved(page))[0].cursor).toBe(3);
  await page.reload();
  await page.getByRole('button', { name: /Weitermalen/ }).click();
  expect(await canvasImage(page)).toBe(forest);
  await wallpaper('Ohne Tapete');
  expect(await canvasImage(page)).toBe(blank);
  await useTool(page, 'Rückgängig');
  await parents(page);
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  const exported = await page.getByRole('img', { name: 'PNG von Segelboot' }).evaluate(async image => {
    const png = image as HTMLImageElement;
    await png.decode();
    const canvas = document.createElement('canvas');
    canvas.width = png.naturalWidth;
    canvas.height = png.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(png, 0, 0);
    const scale = canvas.width / 640;
    return [[45, 48], [216, 253], [405, 252]].map(([x, y]) =>
      [...ctx.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data]);
  });
  expect(exported[0]).not.toEqual([255, 255, 255, 255]);
  expect(exported.slice(1)).toEqual([[239, 64, 84, 255], [255, 255, 255, 255]]);
});

test('Mal-Funken sind vorübergehend und beachten reduzierte Bewegung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.getByRole('button', { name: /^Freies Blatt/ }).click();
  const position = await pagePosition(page, { x: 322, y: 255 });
  await page.mouse.move(position.x, position.y);
  await page.mouse.down();
  const magic = await canvasImage(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await canvasImage(page);
  expect(magic).not.toBe(still);
  await page.mouse.up();
  expect(await canvasImage(page)).toBe(still);
  await expect.poll(async () => (await saved(page))[0].actions).toMatchObject([{ kind: 'stroke' }]);
});
