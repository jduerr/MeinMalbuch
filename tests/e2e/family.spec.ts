import { expect, test } from '@playwright/test';
import { boatPaths, canvasImage, openMotif, pagePosition, parents, pixel, saved, stroke, tracePath } from './helpers';

test('A-03: Türkis, Pink und Gold bleiben beim Radieren/Füllen und Undo erhalten', async ({ page }) => {
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  await page.getByRole('button', { name: 'Türkis', exact: true }).click();
  await stroke(page, [{ x: 236, y: 180 }, { x: 236, y: 290 }]);
  await page.getByRole('button', { name: 'Zweite Farbseite' }).click();
  await page.getByRole('button', { name: 'Pink', exact: true }).click();
  await stroke(page, [{ x: 194, y: 217 }, { x: 194, y: 290 }]);
  await page.getByRole('button', { name: 'Glitzer', exact: true }).click();
  await page.getByRole('button', { name: 'Gold', exact: true }).click();
  await stroke(page, [{ x: 148, y: 270 }, { x: 148, y: 294 }]);
  await expect(page.getByRole('status', { name: '' }).filter({ hasText: 'Gespeichert' })).toBeVisible();
  const colorful = await canvasImage(page);
  expect(await pixel(page, { x: 236, y: 250 })).toEqual([22, 189, 180, 255]);
  expect(await pixel(page, { x: 194, y: 260 })).toEqual([245, 75, 154, 255]);
  expect(await pixel(page, { x: 148, y: 282 })).not.toEqual([255, 255, 255, 255]);
  expect(await pixel(page, { x: 390, y: 250 })).toEqual([255, 255, 255, 255]);
  await page.getByRole('button', { name: 'Weitere Werkzeuge' }).click();
  await page.getByRole('button', { name: 'Radierer', exact: true }).click();
  await page.getByRole('button', { name: 'Werkzeuge einklappen' }).click();
  await stroke(page, [{ x: 236, y: 210 }]);
  expect(await canvasImage(page)).not.toBe(colorful);
  await page.getByRole('button', { name: 'Weitere Werkzeuge' }).click();
  await page.getByRole('button', { name: 'Farbeimer', exact: true }).click();
  await page.getByRole('button', { name: 'Werkzeuge einklappen' }).click();
  await stroke(page, [{ x: 200, y: 250 }]);
  const filled = await canvasImage(page);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  expect(await canvasImage(page)).toBe(colorful);
  await page.getByRole('button', { name: 'Wiederholen' }).click();
  await page.getByRole('button', { name: 'Wiederholen' }).click();
  expect(await canvasImage(page)).toBe(filled);
  await page.getByRole('button', { name: 'Weitere Werkzeuge' }).click();
  await page.getByRole('button', { name: 'Fläche füllen', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Großes Segel', exact: true }).press('Enter');
  await expect.poll(async () => (await saved(page))[0].actions.at(-1)).toMatchObject({ kind: 'fill', region: 'segel-rechts' });
});

test('A-04/A-05: Rot und Silber auf einer Kontur; drei Schritte, Hilfe und Modus-Undo', async ({ page }) => {
  await page.goto('/');
  await openMotif(page, 'Nachzeichnen');
  await stroke(page, [{ x: 270, y: 114 }]);
  await stroke(page, [{ x: 97, y: 302 }]);
  expect((await saved(page))[0].actions).toHaveLength(0);
  await tracePath(page, boatPaths[0], 0, 0.46);
  await expect.poll(async () => (await saved(page))[0].cursor).toBe(1);
  const partial = (await saved(page))[0].trace!.progress;
  expect(partial).toBeGreaterThan(0.38);
  expect(partial).toBeLessThan(0.54);
  await page.getByRole('button', { name: 'Glitzer', exact: true }).click();
  await page.getByRole('button', { name: 'Silber', exact: true }).click();
  await stroke(page, [{ x: 400, y: 260 }, { x: 508, y: 300 }]);
  expect((await saved(page))[0].cursor).toBe(1);
  await tracePath(page, boatPaths[0], partial, 1);
  await expect.poll(async () => (await saved(page))[0].trace?.step).toBe(1);
  expect((await saved(page))[0].actions.slice(0, 2)).toMatchObject([
    { kind: 'trace', ink: { color: '#EF4054', material: 'plain' } },
    { kind: 'trace', ink: { color: '#A7B4CA', material: 'glitter' }, to: 1 },
  ]);
  expect(await pixel(page, { x: 270, y: 156 })).toEqual([239, 64, 84, 255]);
  expect(await pixel(page, { x: 133, y: 304 })).not.toEqual([239, 64, 84, 255]);
  await tracePath(page, boatPaths[1], 0, 0.56);
  await page.getByRole('button', { name: 'Helfen' }).click();
  await expect.poll(async () => (await saved(page))[0].trace?.step).toBe(2);
  await tracePath(page, boatPaths[2], 0, 1);
  await expect(page.getByRole('button', { name: 'Pinsel', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(page.getByRole('button', { name: 'Helfen' })).toBeVisible();
  await page.getByRole('button', { name: 'Wiederholen' }).click();
  await expect(page.getByRole('button', { name: 'Pinsel', exact: true })).toBeVisible();
  expect(await pixel(page, { x: 270, y: 156 })).toEqual([239, 64, 84, 255]);
});

test('A-06: zwei Pointer, Browserabbruch und Größenwechsel erzeugen keine Geisterlinie', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  const canvas = page.getByLabel('Zeichenfläche');
  const first = await pagePosition(page, { x: 231, y: 246 });
  const other = await pagePosition(page, { x: 415, y: 266 });
  await canvas.evaluate(element => element.addEventListener('pointerdown', event => {
    element.setAttribute('data-pointer', String((event as PointerEvent).pointerId));
  }, { once: true }));
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  // Inject the second contact; the first remains a genuine captured browser pointer.
  await canvas.dispatchEvent('pointerdown', { pointerId: 99, pointerType: 'touch', clientX: other.x, clientY: other.y, button: 0 });
  await canvas.dispatchEvent('pointermove', { pointerId: 99, pointerType: 'touch', clientX: other.x + 10, clientY: other.y });
  await canvas.dispatchEvent('pointerup', { pointerId: 99, pointerType: 'touch', clientX: other.x, clientY: other.y });
  const pointerId = Number(await canvas.getAttribute('data-pointer'));
  await canvas.dispatchEvent('pointercancel', { pointerId, pointerType: 'mouse' });
  await page.mouse.up();
  await expect.poll(async () => (await saved(page))[0].cursor).toBe(0);
  expect(await pixel(page, { x: 231, y: 246 })).toEqual([255, 255, 255, 255]);
  await page.setViewportSize({ width: 800, height: 360 });
  await stroke(page, [{ x: 415, y: 266 }]);
  await expect.poll(async () => (await saved(page))[0].actions).toMatchObject([{ region: 'segel-rechts' }]);
  expect(await pixel(page, { x: 415, y: 266 })).toEqual([239, 64, 84, 255]);
});

test('A-07: kompletter Farbkasten in der Bildschirmmatrix', async ({ page }) => {
  const normal = ['Erdbeere', 'Orange', 'Sonnengelb', 'Limette', 'Grasgrün', 'Türkis', 'Himmelblau', 'Ozean',
    'Violett', 'Pink', 'Rosa', 'Pfirsich', 'Braun', 'Grau', 'Schwarz', 'Weiß'];
  const glitter = ['Gold', 'Roségold', 'Rubin', 'Feenpink', 'Amethyst', 'Saphir', 'Lagune', 'Silber'];
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  for (const [width, height] of [[360, 800], [800, 360], [768, 1024], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await page.getByRole('button', { name: 'Farben', exact: true }).click();
    const first = page.getByRole('button', { name: 'Erste Farbseite' });
    if (await first.isEnabled()) await first.click();
    for (const label of normal) {
      if (label === 'Violett') await page.getByRole('button', { name: 'Zweite Farbseite' }).click();
      const swatch = page.getByRole('button', { name: label, exact: true });
      await swatch.click();
      await expect(swatch).toHaveAttribute('aria-pressed', 'true');
      const box = (await swatch.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(56);
      expect(box.height).toBeGreaterThanOrEqual(56);
    }
    await page.getByRole('button', { name: 'Glitzer', exact: true }).click();
    for (const label of glitter) {
      const swatch = page.getByRole('button', { name: label, exact: true });
      await swatch.click();
      await expect(swatch).toHaveAttribute('aria-pressed', 'true');
      await expect(swatch.locator('.swatch')).toHaveCSS('background-image', /data:image\/png/);
    }
    await expect(page.getByLabel('Zeichenfläche')).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Fertig', exact: true })).toBeInViewport();
  }
});

test('A-08: nach Teilstrecke wieder öffnen und PNG ohne Hilfen exportieren', async ({ page, context }) => {
  await page.goto('/');
  await openMotif(page, 'Nachzeichnen');
  await page.getByRole('button', { name: 'Glitzer', exact: true }).click();
  await page.getByRole('button', { name: 'Gold', exact: true }).click();
  await tracePath(page, boatPaths[0], 0, 0.31);
  await expect.poll(async () => (await saved(page))[0].cursor).toBe(1);
  const work = (await saved(page))[0];
  await page.close();
  const again = await context.newPage();
  await again.goto('/');
  await again.getByRole('button', { name: /Weitermalen/ }).click();
  const restored = (await saved(again))[0];
  expect(restored.trace).toEqual(work.trace);
  expect(restored.actions).toEqual(work.actions);
  await parents(again);
  await again.getByRole('button', { name: 'PNG', exact: true }).click();
  const preview = again.getByRole('img', { name: 'PNG von Segelboot' });
  const details = await preview.evaluate(async image => {
    const picture = image as HTMLImageElement;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = picture.naturalWidth;
    canvas.height = picture.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(picture, 0, 0);
    const scale = canvas.width / 640;
    const section = ctx.getImageData(Math.round(268 * scale), Math.round(130 * scale), 12, 160).data;
    const shades = new Set<number>();
    for (let i = 0; i < section.length; i += 4) {
      if (section[i] > 170 && section[i + 2] < 200) shades.add(section[i] * 65536 + section[i + 1] * 256 + section[i + 2]);
    }
    return {
      width: canvas.width, height: canvas.height, shades: shades.size,
      hintCenter: [...ctx.getImageData(Math.round(322 * scale), Math.round(105 * scale), 1, 1).data],
    };
  });
  expect(details).toMatchObject({ width: 2048, height: 1664, hintCenter: [41, 57, 88, 255] });
  expect(details.shades).toBeGreaterThan(12);
  const download = again.waitForEvent('download');
  await again.getByRole('link', { name: 'PNG herunterladen' }).click();
  expect((await download).suggestedFilename()).toBe('malatelier-segelboot.png');
});

test('A-12: leise, reduzierte Bewegung, Elternschutz und kein Drittverkehr', async ({ page }) => {
  const thirdParty: string[] = [];
  page.on('request', request => {
    if (request.url().startsWith('http') && new URL(request.url()).origin !== 'http://localhost:4173') thirdParty.push(request.url());
  });
  await page.addInitScript(() => {
    Object.assign(window, { soundsPlayed: 0 });
    HTMLMediaElement.prototype.play = () => {
      const probe = window as unknown as { soundsPlayed: number };
      probe.soundsPlayed++;
      return Promise.resolve();
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Elternbereich öffnen' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stummschalten' }).click();
  await page.getByRole('button', { name: /^Freies Blatt/ }).click();
  await stroke(page, [{ x: 320, y: 245 }]);
  await page.getByRole('button', { name: 'Fertig', exact: true }).click();
  const still = await canvasImage(page, 'Dein fertiges Bild');
  await page.getByRole('button', { name: 'Noch mal ansehen' }).click();
  expect(await canvasImage(page, 'Dein fertiges Bild')).toBe(still);
  await page.getByRole('button', { name: 'Weitermalen' }).click();
  await expect(page.getByLabel('Zeichenfläche')).toBeVisible();
  await page.getByRole('button', { name: 'Fertig', exact: true }).click();
  await page.getByRole('button', { name: 'Neues Bild' }).click();
  await expect(page.getByRole('button', { name: /Weitermalen/ })).toBeVisible();
  await parents(page);
  await page.getByRole('button', { name: 'Freies Blatt löschen' }).click();
  await expect(page.getByRole('region', { name: 'Löschen bestätigen' }).locator('img')).toBeVisible();
  await page.getByRole('button', { name: 'Behalten' }).click();
  await expect(page.getByRole('button', { name: 'Freies Blatt löschen' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { soundsPlayed: number }).soundsPlayed)).toBe(0);
  expect(thirdParty).toEqual([]);
});

test('Speicherfehler behalten den Entwurf und lassen eine PNG-Vorschau zu', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => { throw new DOMException('Testquota', 'QuotaExceededError'); };
  });
  await page.goto('/');
  await openMotif(page, 'Ausmalen');
  await stroke(page, [{ x: 218, y: 258 }]);
  await expect(page.getByText('Nur in diesem Fenster')).toBeVisible();
  expect(await pixel(page, { x: 218, y: 258 })).toEqual([239, 64, 84, 255]);
  await parents(page);
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  await expect(page.getByRole('img', { name: 'PNG von Segelboot' })).toBeVisible();
});
