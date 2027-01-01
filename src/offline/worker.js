/* global self, caches, fetch, Request, Response, crypto, URL */

// Replaced by the production build with the exact bytes expected for each file.
const files = /* PACKAGE_FILES */ [];
const version = /* PACKAGE_VERSION */ '';
const scope = self.registration.scope;
const prefix = `malatelier:${scope}:`;
const name = `${prefix}${version}`;
const urls = new Set(files.map(([path]) => new URL(path, scope).href));
const absolute = path => new URL(path, scope).href;
const workerUrl = absolute('sw.js');
const workerPath = new URL(workerUrl).pathname;

async function checksum(response) {
  const bytes = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('');
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(name);
    try {
      for (const [path, expected] of files) {
        const url = absolute(path);
        const response = await fetch(new Request(url, { cache: 'reload', mode: 'same-origin', redirect: 'error' }));
        if (!response.ok || await checksum(response.clone()) !== expected) throw new Error(`Ungültige Paketdatei: ${path}`);
        await cache.put(url, response);
      }
    } catch (error) {
      await caches.delete(name);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const older = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== name);
    // Keep the preceding package for tabs still running that version.
    await Promise.all(older.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting());
  if (event.data === 'version') event.ports[0]?.postMessage(version);
  if (event.data === 'status') {
    event.waitUntil((async () => {
      const current = await caches.open(name);
      const keys = new Set((await current.keys()).map(request => request.url));
      event.ports[0]?.postMessage(files.length > 0 && [...urls].every(url => keys.has(url)));
    })());
  }
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(scope) || url.pathname === workerPath) return;
  if (request.mode === 'navigate') {
    if (url.pathname !== new URL(scope).pathname && url.pathname !== new URL('index.html', scope).pathname) return;
    event.respondWith(caches.open(name).then(cache => cache.match(absolute('index.html'))).then(response => response ?? fetch(request)));
    return;
  }
  event.respondWith((async () => {
    const current = await caches.open(name);
    const stored = await current.match(url.href);
    if (stored) {
      // Some engines request audio with Range; serve a valid partial response from the verified file.
      const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
      if (!range) return stored;
      const data = await stored.arrayBuffer();
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : data.byteLength - 1, data.byteLength - 1);
      if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${data.byteLength}` } });
      return new Response(data.slice(start, end + 1), { status: 206, headers: {
        'Content-Range': `bytes ${start}-${end}/${data.byteLength}`,
        'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes',
        'Content-Type': stored.headers.get('content-type') ?? 'application/octet-stream',
      } });
    }
    // Fingerprinted assets of an earlier open tab remain addressable during activation.
    if (!urls.has(url.href)) {
      const older = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== name);
      for (const key of older.reverse()) {
        const response = await (await caches.open(key)).match(url.href);
        if (response) return response;
      }
    }
    return fetch(request);
  })());
});
