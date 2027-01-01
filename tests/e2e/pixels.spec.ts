import { expect, test } from '@playwright/test';
import type { animationCheck, maskChecks } from '../pixels';

test('A-01/A-02: unabhängige Referenzmaske, Loch, Spitze, gemeinsame Kante und Wiedereintritt', async ({ page }) => {
  await page.goto('http://localhost:4174/tests/pixels.html');
  await page.waitForFunction(() => 'maskChecks' in window);
  const sizes = await page.evaluate(() => (window as unknown as { maskChecks: typeof maskChecks }).maskChecks());
  for (const { boundary, reentry, tip, outside, contour } of sizes) {
    expect(boundary).toMatchObject({ leaks: 0, parts: 2 });
    expect(boundary.painted).toBeGreaterThan(300);
    expect(boundary.shades).toBeGreaterThan(8);
    expect(reentry).toMatchObject({ leaks: 0, parts: 2 });
    expect(reentry.painted).toBeGreaterThan(300);
    expect(tip.leaks).toBe(0);
    expect(tip.painted).toBeGreaterThan(80);
    expect(outside).toMatchObject({ painted: 0, leaks: 0, parts: 0 });
    expect(contour).toMatchObject({ painted: 0, leaks: 0, parts: 0 });
  }
});

test('Das bemalte Boot schaukelt, die Wasserlinie bleibt pixelidentisch', async ({ page }) => {
  await page.goto('http://localhost:4174/tests/pixels.html');
  await page.waitForFunction(() => 'animationCheck' in window);
  const result = await page.evaluate(() => (window as unknown as { animationCheck: typeof animationCheck }).animationCheck());
  expect(result.goldMoved).toBeGreaterThan(800);
  expect(result.waterChanged).toBe(0);
});
