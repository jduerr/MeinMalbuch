import { useEffect, useRef, useState } from 'react';

export function asset(path: string) {
  return new URL(path, new URL(import.meta.env.BASE_URL, document.baseURI)).href;
}

export function useOffline() {
  const registration = useRef<ServiceWorkerRegistration>(null);
  const requested = useRef(false);
  const replaced = useRef(false);
  const [ready, setReady] = useState(false);
  const [update, setUpdate] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let active = true;
    const worker = navigator.serviceWorker;
    let controlled = Boolean(worker.controller);
    function check() {
      if (!active) return;
      setUpdate(replaced.current || Boolean(registration.current?.waiting && worker.controller));
      if (!worker.controller) return;
      const channel = new MessageChannel();
      const timeout = window.setTimeout(() => channel.port1.close(), 3000);
      channel.port1.onmessage = event => {
        if (active) setReady(event.data === true);
        clearTimeout(timeout);
        channel.port1.close();
      };
      worker.controller.postMessage('status', [channel.port2]);
    }
    async function start() {
      const reg = await worker.register(asset('sw.js'), { updateViaCache: 'none' });
      if (!active) return;
      registration.current = reg;
      reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', check));
      reg.installing?.addEventListener('statechange', check);
      check();
    }
    function controllerChanged() {
      if (controlled && requested.current) {
        location.reload();
        return;
      }
      if (controlled) replaced.current = true;
      controlled = true;
      check();
    }
    function returnOnline() {
      registration.current?.update().catch(() => undefined);
      check();
    }
    worker.addEventListener('controllerchange', controllerChanged);
    window.addEventListener('online', returnOnline);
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
      document.removeEventListener('visibilitychange', deferredStart);
    };
  }, []);
  return { ready, update, activate: () => {
    if (replaced.current) location.reload();
    else {
      requested.current = true;
      registration.current?.waiting?.postMessage('activate');
    }
  } };
}
