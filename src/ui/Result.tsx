import { useLayoutEffect, useRef } from 'react';
import { bufferSize } from '../engine/coordinates';
import type { Drawing } from '../engine/document';
import { celebrationFrames, renderImage } from '../engine/render';
import { Icon } from './Icon';

export function Result({ drawing, replay, again, continueDrawing, newPicture }: {
  drawing: Drawing; replay: number; again: () => void; continueDrawing: () => void; newPicture: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    let request = 0;
    let animation: ((progress: number) => void) | undefined;
    let start = 0;
    const duration = drawing.template?.celebration?.durationMs ?? 1600;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let still: HTMLCanvasElement | undefined;
    function rest() {
      cancelAnimationFrame(request);
      animation = undefined;
      const ctx = canvas.getContext('2d')!;
      still ??= renderImage(drawing, 1024);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / still.width, canvas.height / still.height);
      const w = still.width * scale;
      const h = still.height * scale;
      ctx.drawImage(still, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    }
    function frame(now: number) {
      const progress = Math.min(1, (now - start) / duration);
      if (progress === 1 || document.hidden || motion.matches) rest();
      else {
        animation?.(progress);
        request = requestAnimationFrame(frame);
      }
    }
    function resize() {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const sizes = bufferSize(width, height, devicePixelRatio);
      canvas.width = sizes[0];
      canvas.height = sizes[1];
      if (animation) animation = celebrationFrames(canvas, drawing);
      else rest();
    }
    function visibility() { if (document.hidden || motion.matches) rest(); }
    resize();
    if (!motion.matches && !document.hidden) {
      animation = celebrationFrames(canvas, drawing);
      start = performance.now();
      request = requestAnimationFrame(frame);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', visibility);
    return () => {
      cancelAnimationFrame(request);
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', visibility);
    };
  }, [drawing, replay]);
  return <section className="result-page">
    <div><p className="eyebrow"><Icon name="star" size={18} /> Ganz allein gestaltet</p><h1>Schau, dein Bild!</h1></div>
    <div className="result-sheet"><canvas ref={ref} aria-label="Dein fertiges Bild" /></div>
    <div className="result-actions">
      <button className="action" onClick={again}><Icon name="play" /> Noch mal ansehen</button>
      <button className="action primary" onClick={continueDrawing}><Icon name="brush" /> Weitermalen</button>
      <button className="action" onClick={newPicture}><Icon name="plus" /> Neues Bild</button>
    </div>
  </section>;
}
