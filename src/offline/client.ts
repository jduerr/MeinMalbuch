import { useEffect, useRef, useState } from 'react';

export function asset(path: string) {
  return new URL(path, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
}

function ask(worker: ServiceWorker, kind: 'status', timeout?: number): Promise<boolean | undefined>;
function ask(worker: ServiceWorker, kind: 'version', timeout?: number): Promise<string>;
function ask(worker: ServiceWorker, kind: 'status' | 'version', timeout = 3000): Promise<boolean | string | undefined> {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => { channel.port1.close(); resolve(undefined); }, timeout);
    channel.port1.onmessage = event => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(event.data);
    };
    worker.postMessage(kind, [channel.port2]);
  });
}

function waitForWaiting(reg: ServiceWorkerRegistration, ms: number) {
  return new Promise<ServiceWorker | null>(resolve => {
    const deadline = Date.now() + ms;
    const check = () => {
      if (reg.waiting) { resolve(reg.waiting); return; }
      if (Date.now() >= deadline) { resolve(null); return; }
      window.setTimeout(check, 400);
    };
    check();
  });
}

async function fetchServerVersion() {
  try {
    const response = await fetch(asset(`version.json?t=${Date.now()}`), { cache: 'no-store' });
    if (!response.ok) return '';
    return ((await response.json()) as { version?: string }).version ?? '';
  } catch { return ''; }
}

export function useOffline() {
  const registration = useRef<ServiceWorkerRegistration>(null);
  const requested = useRef(false);
  const replaced = useRef(false);
  const outdated = useRef('');
  const checkedAt = useRef(0);
  const [ready, setReady] = useState(false);
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let active = true;
    const worker = navigator.serviceWorker;
    let controlled = Boolean(worker.controller);
    function check() {
      if (!active) return;
      setUpdate(replaced.current || Boolean(outdated.current) || Boolean(registration.current?.waiting && worker.controller));
      if (!worker.controller) return;
      void ask(worker.controller, 'status').then(value => {
        if (active && value !== undefined) setReady(value);
      });
    }
    async function track(reg: ServiceWorkerRegistration) {
      if (!active) return;
      registration.current = reg;
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check));
      reg.installing?.addEventListener('statechange', check);
    }
    // Die Versionsdatei auf dem Server ist die Wahrheit: weicht sie von dem
    // Paket ab, das der aktive Service Worker meldet, erscheint der Hinweis
    // sofort. Die Registration nutzt dabei die hash-basierte Skript-URL
    // sw.js?v=<version> – unveränderlich und daher immun gegen veraltete
    // sw.js-Kopien im HTTP-Cache (fängt z. B. iOS Safari ab, dessen eigene
    // Update-Prüfung ohne dieses Verfahren hängen bleiben kann).
    async function checkVersion(force = false) {
      if (!active || (!force && Date.now() - checkedAt.current < 15000)) return;
      checkedAt.current = Date.now();
      const version = await fetchServerVersion();
      if (!active || !version) return;
      const current = worker.controller;
      if (!current) return;
      const installed = await ask(current, 'version');
      if (!active) return;
      if (installed === version) { outdated.current = ''; check(); return; }
      outdated.current = version;
      check();
      const reg = await worker.register(asset(`sw.js?v=${version}`), { updateViaCache: 'none' }).catch(() => null);
      if (reg && active) await track(reg);
    }
    async function start() {
      const version = await fetchServerVersion();
      if (!active) return;
      // Ist das aktive Paket bereits die Serverversion, wird nicht neu
      // registriert: Eine Registration mit anderer Skript-URL kann eine
      // zweite Installation desselben Pakets auslösen, deren Fehler-Cleanup
      // den Cache des aktiven Pakets löschen würde (Race beim Offline-Start).
      const existing = registration.current ?? await navigator.serviceWorker.getRegistration().catch(() => null);
      if (!active) return;
      if (existing && version) {
        const current = existing.active ?? worker.controller;
        if (current) {
          const installed = await ask(current, 'version');
          if (!active) return;
          if (installed === version) {
            registration.current = existing;
            await track(existing);
            check();
            return;
          }
        }
      }
      const reg = await worker
        .register(asset(version ? `sw.js?v=${version}` : 'sw.js'), { updateViaCache: 'none' })
        .catch(() => null);
      if (!active) return;
      if (reg) await track(reg);
      check();
      void checkVersion(true);
    }
    function controllerChanged() {
      if (controlled && requested.current) {
        location.reload();
        return;
      }
      if (controlled) replaced.current = true;
      controlled = true;
      check();
      void checkVersion();
    }
    function returnOnline() {
      void registration.current?.update().catch(() => undefined);
      checkedAt.current = 0;
      void checkVersion(true);
      check();
    }
    function returnVisible() {
      if (!document.hidden) void checkVersion();
    }
    worker.addEventListener('controllerchange', controllerChanged);
    window.addEventListener('online', returnOnline);
    document.addEventListener('visibilitychange', returnVisible);
    check();
    if (!document.hidden) void start().catch(() => undefined);
    else document.addEventListener('visibilitychange', deferredStart);
    function deferredStart() {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', deferredStart);
      void start().catch(() => undefined);
    }
    return () => {
      active = false;
      worker.removeEventListener('controllerchange', controllerChanged);
      window.removeEventListener('online', returnOnline);
      document.removeEventListener('visibilitychange', returnVisible);
      document.removeEventListener('visibilitychange', deferredStart);
    };
  }, []);
  return { ready, update, activate: async () => {
    if (replaced.current) { location.reload(); return true; }
    const reg = registration.current ?? await navigator.serviceWorker.getRegistration().catch(() => null);
    if (!reg) return false;
    registration.current = reg;
    requested.current = true;
    let waiting = reg.waiting;
    if (!waiting) {
      await reg.update().catch(() => undefined);
      waiting = await waitForWaiting(reg, 10000);
    }
    if (!waiting && outdated.current) {
      const fresh = await navigator.serviceWorker
        .register(asset(`sw.js?v=${outdated.current}`), { updateViaCache: 'none' })
        .catch(() => null);
      if (fresh) { registration.current = fresh; waiting = await waitForWaiting(fresh, 15000); }
    }
    if (!waiting) return false;
    waiting.postMessage('activate');
    return true;
  } };
}