import type { ReactNode } from 'react';

const icons = {
  wallpaper: <><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 8h.01m5 4h.01m5-4h.01M7 16h.01m10 0h.01" strokeWidth="3.3"/></>,
  rainbow: <><path d="M2 17v-2a10 10 0 0 1 20 0v2M6 17v-2a6 6 0 1 1 12 0v2M10 17v-2a2 2 0 1 1 4 0v2"/></>,
  tools: <><path d="m3 20 3-7L17 2.8l4.2 4.4-11 11L3 20Zm3-7 4 5m4.5-12.6 4.3 4.3M3 4l4 4m9 9 4 4"/></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.3-3.1 1.6 1.6 0 0 1 1.1-2.7h2A3.5 3.5 0 0 0 21 12a9 9 0 0 0-9-9Z"/><path d="M7.5 11h.01M10.5 7.5h.01M15 7.5h.01M17.5 11h.01" strokeWidth="3"/></>,
  brush: <><path d="M11 14 19 4c1.2-1.6 3.6.1 2.5 1.7L15 16"/><path d="M14.8 17.5c-1.2 4.1-5.8 4.9-10.7 3.4 1.7-.8 2.4-1.8 2.5-3.3.4-4.9 6.7-5.5 8.2-.1Z"/></>,
  pen: <><path d="m4 20 1.5-6L17 2.8l4.2 4.4L10 18.5 4 20Z"/><path d="m14.5 5.4 4.3 4.3M5.5 14 10 18.5"/></>,
  trace: <><path d="M3 19C3 9 8 6 13 9s3 8-1 6c-4-2 0-9 5-11" strokeDasharray="1 3.5"/><path d="m16 2 4 1-1 4M3 20h.01" strokeWidth="2.6"/></>,
  blank: <><path d="M5 3h10l4 4v14H5Z"/><path d="M15 3v5h4M8 16l2.5-4 3 2 3-4"/></>,
  pictures: <><rect x="4" y="3" width="17" height="15" rx="3"/><path d="M2 7v12a3 3 0 0 0 3 3h12M5 15l4.5-5 3.5 3.5 2-2 5 4"/><circle cx="15.8" cy="7.5" r="1.2"/></>,
  heart: <path d="M12 20 4 12a4.7 4.7 0 0 1 8-4 4.7 4.7 0 0 1 8 4Z"/>,
  star: <path d="M12 2c1 6 3 8 9 10-6 2-8 4-9 10-1-6-3-8-9-10 6-2 8-4 9-10Z"/>,
  sparkles: <><path d="M10 5c1 5 2 6 7 7-5 1-6 2-7 7-1-5-2-6-7-7 5-1 6-2 7-7ZM19 2v6m-3-3h6m-2 11v5m-2.5-2.5h5"/></>,
  sound: <><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
  mute: <><path d="M3 9h4l5-4v14l-5-4H3Z"/><path d="m16 9 6 6m0-6-6 6"/></>,
  back: <path d="m10 5-7 7 7 7M3 12h18"/>,
  next: <path d="m14 5 7 7-7 7M3 12h18"/>,
  undo: <path d="M9 5 4 10l5 5m-5-5h10a5 5 0 0 1 0 10h-3"/>,
  redo: <path d="m15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10h3"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  expand: <path d="m6 9 6 6 6-6"/>,
  up: <path d="m6 15 6-6 6 6"/>,
  fill: <><path d="m3 13 8-8 7 7-7 7a2 2 0 0 1-3 0Zm1-1h12M7 3l7 7"/><path d="M20 14c-2 3-3 4-3 5.5a3 3 0 0 0 6 0c0-1.5-1-2.5-3-5.5Z"/></>,
  eraser: <><path d="m7 19-4-4a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-6 6Zm-1-9 9 9m-4 0h11"/></>,
  wave: <path d="M2 9c2-3 4-3 6 0s4 3 6 0 4-3 8 0M2 16c2-3 4-3 6 0s4 3 6 0 4-3 8 0"/>,
  leaf: <><path d="M4 20c4-7 7-10 14-14m2-3c-6 0-14 3-15 9-1 5 5 7 9 5 5-2 7-9 6-14Z"/></>,
  car: <><path d="m4 10 3-5h10l3 5m-17 0h18v8H3Zm0 4h3m12 0h3m-16 4v2m14-2v2"/></>,
  paw: <><path d="M6 17c0-2 4-6 6-6s6 4 6 6-2 3-4 2l-2-.7-2 .7c-2 1-4 0-4-2Z"/><path d="M4 10h.01M8 6h.01m8 0h.01m4 4h.01" strokeWidth="4"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  help: <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.3 2.4c-.5.2-.8.6-.8 1.6m0 3.2h.01" strokeWidth="2.2"/></>,
  play: <path d="m8 5 12 7-12 7Z"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>,
  trash: <path d="M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15M10 10v7m4-7v7"/>,
  list: <path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>,
  wifi: <><path d="M3 9a14 14 0 0 1 18 0m-15 3a9 9 0 0 1 12 0m-9 3a4.5 4.5 0 0 1 6 0m-3 3h.01"/></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof icons;

export function Icon({ name, size = 25 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}
