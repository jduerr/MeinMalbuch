import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { boatPaths, canvasImage, chooseColor, openMotif, parents, pixel, saved, stroke, tools, tracePath, useTool } from './helpers';

const mimes: Record<string, string> = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wav': 'audio/wav',
};

async function staticHost(path: string, options: { stickySw?: boolean } = {}) {
  const host = { release: resolve('dist'), disconnected: false, tamper: false, refused: 0 };
  const sticky = new Map<string, Uint8Array>();
  const server = createServer((request, response) => {
    if (host.disconnected) {
      request.socket.destroy();
      return;
    }
    const url = new URL(request.url ?? '/', 'http://localhost');
    const relative = url.pathname.slice(path.length) || 'index.html';
    try {
      if (host.tamper && relative === 'vorlagen/katalog.json') {
        host.refused++;
        response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end('{"teilweise":true}');
        return;
      }
      if (!url.pathname.startsWith(path) || relative.split('/').includes('..')) throw new Error();
      let body: Uint8Array = readFileSync(join(host.release, relative));
      // Optional: die erste sw.js-Antwort bleibt für immer stehen – eine veraltete
      // Kopie im HTTP-Cache, die die eigene Update-Prüfung des Browsers täuscht.
      if (options.stickySw && relative === 'sw.js') {
        const key = url.pathname + url.search;
        body = sticky.get(key) ?? body;
        sticky.set(key, body);
      }
      response.writeHead(200, { 'Content-Type': mimes[extname(relative)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { response.writeHead(404).end(); }
  });
  await new Promise<void>((ready, reject) => {
    server.once('error', reject);
    server.listen(0, 'localhost', ready);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test-Host nicht verfügbar');
  return {
    host, url: `http://localhost:${address.port}${path}`,
    close() { server.closeAllConnections(); server.close(); },
  };
}

test('A-10: Offline-Neustart, Boot fortsetzen und zuvor ungeöffneten Fisch bearbeiten', async ({ context, page }) => {
  const server = await staticHost('/');
  try {
    await page.goto(server.url);
    await expect(page.getByText('Offline bereit', { exact: true })).toBeVisible();
    await openMotif(page, 'Nachzeichnen');
    await tracePath(page, boatPaths[0], 0, 0.39);
    await expect.poll(async () => (await saved(page))[0].cursor).toBe(1);
    const progress = (await saved(page))[0].trace!.progress;
    await page.close();
    server.host.disconnected = true;
    const offline = await context.newPage();
    await offline.goto(server.url);
    await expect(offline.getByText('Offline bereit', { exact: true })).toBeVisible();
    await offline.getByRole('button', { name: /Weitermalen/ }).click();
    expect((await saved(offline))[0].trace?.progress).toBe(progress);
    await chooseColor(offline, 'Gold', 'Glitzer');
    await tracePath(offline, boatPaths[0], progress, 1);
    await expect.poll(async () => (await saved(offline))[0].trace?.step).toBe(1);
    await useTool(offline, 'Weiter zum Ausmalen');
    await (await tools(offline)).getByRole('button', { name: 'Tapeten' }).click();
    await offline.getByRole('button', { name: 'Unterwasserwelt' }).click();
    expect(await pixel(offline, { x: 45, y: 48 })).not.toEqual([255, 255, 255, 255]);
    await stroke(offline, [{ x: 213, y: 240 }, { x: 485, y: 302 }]);
    expect(await pixel(offline, { x: 409, y: 260 })).toEqual([255, 255, 255, 255]);
    await offline.getByRole('button', { name: 'Fertig', exact: true }).click();
    await expect(offline.getByLabel('Dein fertiges Bild')).toBeVisible();
    await offline.getByRole('button', { name: 'Neues Bild' }).click();
    await openMotif(offline, 'Nachzeichnen', 'Fisch');
    await useTool(offline, 'Helfen');
    await useTool(offline, 'Weiter zum Ausmalen');
    await stroke(offline, [{ x: 386, y: 265 }]);
    await expect.poll(async () => (await saved(offline))[0].cursor).toBe(3);
    await offline.getByRole('button', { name: 'Fertig', exact: true }).click();
    await offline.getByRole('button', { name: 'Neues Bild' }).click();
    await offline.getByRole('button', { name: /^Meine Bilder/ }).click();
    await offline.getByRole('button', { name: 'Fisch', exact: true }).click();
    expect(await pixel(offline, { x: 386, y: 265 })).toEqual([239, 64, 84, 255]);
  } finally { server.close(); }
});

test('A-09/A-11: Birne per Dateipaar, beschädigtes Update, konsistenter Wechsel unter Unterpfad', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Paketwechsel mit lokalem Fehler-Host wird einmal in Chromium geprüft.');
  const scratch = mkdtempSync(join(process.env.MALATELIER_TMP ?? tmpdir(), 'atelier-update-'));
  const content = join(scratch, 'vorlagen');
  const second = join(scratch, 'v2');
  const server = await staticHost('/atelier/');
  try {
    cpSync('content/templates', content, { recursive: true });
    for (const ext of ['svg', 'json']) cpSync(`tests/fixtures/birne.${ext}`, join(content, `birne.${ext}`));
    const bootJson = join(content, 'segelboot.json');
    const metadata = readFileSync(bootJson, 'utf8');
    writeFileSync(bootJson, metadata.replace('"revision": 1', '"revision": 2'));
    const bootSvg = join(content, 'segelboot.svg');
    writeFileSync(bootSvg, readFileSync(bootSvg, 'utf8').replace('M270 114', 'M270 135'));
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', second], {
      env: { ...process.env, MALATELIER_CONTENT_DIR: content }, stdio: 'pipe',
    });
    await page.goto(server.url);
    await expect(page.getByText('Offline bereit', { exact: true })).toBeVisible();
    await openMotif(page, 'Ausmalen');
    await stroke(page, [{ x: 228, y: 241 }, { x: 236, y: 278 }]);
    await expect.poll(async () => (await saved(page))[0].cursor).toBe(1);
    const old = (await saved(page))[0];
    const imageV1 = await canvasImage(page);
    await page.getByRole('button', { name: 'Zurück' }).click();
    server.host.release = second;
    server.host.tamper = true;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
      const worker = registration.installing;
      if (!worker || worker.state === 'redundant') return;
      await new Promise<void>(resolve => {
        worker.addEventListener('statechange', () => { if (worker.state === 'redundant') resolve(); });
      });
    });
    expect(server.host.refused).toBeGreaterThan(0);
    expect(await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting))).toBe(false);
    await page.getByRole('button', { name: /^Ausmalen/ }).click();
    await expect(page.getByRole('button', { name: 'Birne', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Zurück' }).click();
    server.host.tamper = false;
    await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); });
    await expect(page.getByText('Ein neues Offline-Paket wartet im Elternbereich.')).toBeVisible();
    await parents(page);
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Neues Offline-Paket laden' }).click(),
    ]);
    await expect(page.getByText('Offline bereit', { exact: true })).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await page.getByRole('button', { name: /Weitermalen/ }).click();
    expect(await canvasImage(page)).toBe(imageV1);
    expect((await saved(page)).find(item => item.id === old.id)?.template?.revision).toBe(1);
    await page.getByRole('button', { name: 'Zurück' }).click();
    await openMotif(page, 'Ausmalen');
    await expect.poll(async () => (await saved(page))[0].template?.revision).toBe(2);
    await page.getByRole('button', { name: 'Zurück' }).click();
    await openMotif(page, 'Ausmalen', 'Birne');
    await expect((await tools(page)).getByRole('button', { name: 'Pinsel', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Schließen' }).click();
    await page.getByRole('button', { name: 'Zurück' }).click();
    await page.getByRole('button', { name: /^Nachzeichnen/ }).click();
    await expect(page.getByRole('button', { name: 'Birne', exact: true })).toHaveCount(0);
  } finally {
    server.close();
    rmSync(scratch, { recursive: true });
  }
});

test('A-13: Update trotz veralteter sw.js-Kopie im HTTP-Cache über die Versionsdatei', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Paketwechsel mit lokalem Fehler-Host wird einmal in Chromium geprüft.');
  const scratch = mkdtempSync(join(process.env.MALATELIER_TMP ?? tmpdir(), 'atelier-nudge-'));
  const content = join(scratch, 'vorlagen');
  const second = join(scratch, 'v2');
  const server = await staticHost('/', { stickySw: true });
  try {
    cpSync('content/templates', content, { recursive: true });
    const bootJson = join(content, 'segelboot.json');
    writeFileSync(bootJson, readFileSync(bootJson, 'utf8').replace('"revision": 1', '"revision": 2'));
    const bootSvg = join(content, 'segelboot.svg');
    writeFileSync(bootSvg, readFileSync(bootSvg, 'utf8').replace('M270 114', 'M270 135'));
    execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', second], {
      env: { ...process.env, MALATELIER_CONTENT_DIR: content }, stdio: 'pipe',
    });
    await page.goto(server.url);
    await expect(page.getByText('Offline bereit', { exact: true })).toBeVisible();
    server.host.release = second;
    // Neustart wie die installierte App: die Browser-Prüfung bekommt die
    // vergiftete sw.js-Kopie; nur die Versionsdatei zeigt das neue Paket.
    await page.reload();
    await expect(page.getByText('Ein neues Offline-Paket wartet im Elternbereich.')).toBeVisible({ timeout: 30_000 });
    await parents(page);
    await Promise.all([
      page.waitForEvent('load'),
      page.getByRole('button', { name: 'Neues Offline-Paket laden' }).click(),
    ]);
    await expect(page.getByText('Offline bereit', { exact: true })).toBeVisible();
    // Das aktualisierte Paket darf nicht parallel noch einmal installiert werden.
    await page.waitForTimeout(500);
    expect(await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return Boolean(registration?.waiting || registration?.installing);
    })).toBe(false);
    const expected = await page.evaluate(async () => ((await (await fetch('./version.json', { cache: 'no-store' })).json()) as { version: string }).version);
    const installed = await page.evaluate(() => new Promise<string | null>(resolve => {
      const channel = new MessageChannel();
      const timer = window.setTimeout(() => resolve(null), 3000);
      channel.port1.onmessage = event => { window.clearTimeout(timer); resolve(event.data); };
      navigator.serviceWorker.controller?.postMessage('version', [channel.port2]);
    }));
    expect(installed).toBe(expected);
    const svg = readdirSync(join(second, 'vorlagen')).find(name => name.startsWith('segelboot-') && name.endsWith('.svg')) ?? '';
    expect(svg).not.toBe('');
    expect(await page.evaluate(async name => {
      const response = await fetch(`./vorlagen/${name}`);
      return response.ok && (await response.text()).includes('M270 135');
    }, svg)).toBe(true);
  } finally {
    server.close();
    rmSync(scratch, { recursive: true });
  }
});
