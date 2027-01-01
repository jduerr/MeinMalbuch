import { useLayoutEffect, useRef } from 'react';
import { bufferSize, fit, inView, toDrawing } from '../engine/coordinates';
import { isTracing, traceState, type Action, type Drawing, type Stroke, type Trace } from '../engine/document';
import { selectedInk } from '../engine/palette';
import { channelStroke, geometry, inside, pickRegion, type StrokeCursor, type TracePath } from '../engine/paths';
import { Surface } from '../engine/render';
import { Sparks } from '../engine/sparks';
import { advanceTrace, canStart, type TraceCursor } from '../engine/tracing';
import type { Point } from '../templates/types';

type Props = {
  drawing: Drawing;
  commit: (action: Action) => void;
  announce: (message: string) => void;
  hint: number;
  diagnose?: boolean;
  paused?: boolean;
};
type Gesture = {
  id: number;
  action?: Action;
  stroke?: { action: Stroke; cursor: StrokeCursor };
  trace?: { action: Trace; cursor: TraceCursor; path: TracePath };
};

export function DrawingCanvas(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const controller = useRef<{ redraw: () => void; hint: (immediate?: boolean) => void; suspend: () => void }>(null);
  const actions = props.drawing.actions;
  const cursor = props.drawing.cursor;
  useLayoutEffect(() => {
    latest.current = props;
    if (props.paused) controller.current?.suspend();
    controller.current?.redraw();
  });
  useLayoutEffect(() => {
    controller.current?.hint();
  }, [actions, cursor]);
  useLayoutEffect(() => {
    if (props.hint) controller.current?.hint(true);
  }, [props.hint]);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const surface = new Surface(canvas);
    const sparks = new Sparks();
    let gesture: Gesture | undefined;
    let frame = 0;
    let hintStart = -Infinity;
    let hintTimer = 0;
    let selected: string | null = null;
    let selectedUntil = 0;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');

    function render(now: number) {
      frame = 0;
      const { drawing, diagnose, paused } = latest.current;
      const age = now - hintStart;
      const hasHint = !paused && !reduced.matches && !gesture && age >= 0 && age < 740 && isTracing(drawing);
      surface.render(drawing, gesture?.action, {
        diagnose,
        highlight: now < selectedUntil ? selected : null,
        hint: hasHint ? age / 740 : undefined,
      });
      const hasSparks = !reduced.matches && sparks.draw(canvas.getContext('2d')!, drawing, now);
      if (hasHint || hasSparks) redraw();
    }
    function redraw() {
      if (!frame) frame = requestAnimationFrame(render);
    }
    function hint(immediate = false) {
      clearTimeout(hintTimer);
      hintTimer = window.setTimeout(() => {
        hintStart = performance.now();
        redraw();
      }, immediate ? 0 : 1800);
    }
    controller.current = { redraw, hint, suspend: () => { sparks.clear(); finish(); } };
    function finish(event?: PointerEvent, save = false) {
      if (!gesture || (event && gesture.id !== event.pointerId)) return;
      const { action, id } = gesture;
      gesture = undefined;
      selected = null;
      if (!save) sparks.clear();
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      if (save && action) {
        if (action.kind !== 'trace' || action.to > action.from + 1e-5) {
          latest.current.commit(action);
          if (action.kind === 'trace' && action.to === 1) latest.current.announce('Geschafft!');
        }
      }
      hint();
      redraw();
    }
    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const [width, height] = bufferSize(rect.width, rect.height, devicePixelRatio || 1);
      if (canvas.width !== width || canvas.height !== height) {
        finish();
        sparks.clear();
        canvas.width = width;
        canvas.height = height;
      }
      redraw();
    }
    function pointOf(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      const matrix = fit(latest.current.drawing.viewBox, rect.width, rect.height);
      return {
        point: toDrawing({ x: event.clientX - rect.x, y: event.clientY - rect.y }, matrix),
        scale: matrix.scale,
      };
    }
    function down(event: PointerEvent) {
      if (latest.current.paused || gesture || event.button !== 0) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      gesture = { id: event.pointerId };
      sparks.begin();
      const { drawing } = latest.current;
      const { point, scale } = pointOf(event);
      const ink = selectedInk(drawing.settings);
      const unit = Math.max(drawing.viewBox[2], drawing.viewBox[3]) / 640;
      const trace = traceState(drawing);
      selected = null;
      if (drawing.template && isTracing(drawing, trace)) {
        const pathId = drawing.template.tracing![trace.step].pathId;
        const path = geometry(drawing.template).traces.get(pathId)!;
        if (canStart(path, trace.progress, point, scale)) {
          const action: Trace = {
            kind: 'trace', step: trace.step, path: pathId, from: trace.progress, to: trace.progress, ink,
          };
          gesture.action = action;
          gesture.trace = { action, cursor: { previous: point, progress: trace.progress, engaged: true }, path };
        }
      } else {
        const hit = drawing.template ? pickRegion(drawing.template, point) : null;
        if (hit === undefined || !inView(point, drawing.viewBox)) return;
        selected = hit;
        selectedUntil = performance.now() + 210;
        if (hit) window.setTimeout(redraw, 215);
        const tool = drawing.settings.tool;
        if (tool === 'fill') gesture.action = { kind: 'fill', region: hit, ink };
        else {
          const widths = tool === 'pen' ? [4, 8, 13] : [15, 33, 72];
          const width = widths[drawing.settings.size] * Math.max(drawing.viewBox[2], drawing.viewBox[3]) / 640;
          const line: Point[] = [point];
          const action: Stroke = { kind: tool === 'eraser' ? 'erase' : 'stroke', region: hit, width, lines: [line], ink };
          gesture.action = action;
          gesture.stroke = { action, cursor: { previous: point, tail: line } };
        }
        if (!reduced.matches && tool !== 'eraser') sparks.emit(point, hit, ink, unit);
      }
      redraw();
    }
    function move(event: PointerEvent) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const { drawing } = latest.current;
      const unit = Math.max(drawing.viewBox[2], drawing.viewBox[3]) / 640;
      const samples = event.getCoalescedEvents?.();
      for (const sample of samples?.length ? samples : [event]) {
        const { point, scale } = pointOf(sample);
        const { stroke, trace } = gesture;
        if (stroke) {
          channelStroke(drawing.template, stroke.action.region, stroke.action.lines, stroke.cursor, point, drawing.viewBox);
          if (!reduced.matches && stroke.action.kind === 'stroke' && inView(point, drawing.viewBox)) {
            const id = stroke.action.region;
            const shape = drawing.template && id ? geometry(drawing.template).regions.get(id) : undefined;
            if (!shape || inside(shape, point)) sparks.emit(point, id, stroke.action.ink, unit);
          }
        }
        if (trace) {
          const previous = trace.action.to;
          advanceTrace(trace.path, trace.cursor, point, scale);
          trace.action.to = trace.cursor.progress;
          if (!reduced.matches && trace.action.to > previous) {
            sparks.emit(trace.path.pointAt(trace.action.to), null, trace.action.ink, unit);
          }
        }
      }
      redraw();
    }
    function up(event: PointerEvent) {
      move(event);
      finish(event, true);
    }
    function cancel(event: PointerEvent) { finish(event); }
    function background() {
      if (!document.hidden) return;
      sparks.clear();
      finish();
    }
    function motion() {
      sparks.clear();
      redraw();
    }
    function resolution() { resize(); }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener('resize', resolution);
    document.addEventListener('visibilitychange', background);
    reduced.addEventListener('change', motion);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('lostpointercapture', cancel);
    resize();
    hint();
    return () => {
      controller.current = null;
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(hintTimer);
      window.removeEventListener('resize', resolution);
      document.removeEventListener('visibilitychange', background);
      reduced.removeEventListener('change', motion);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('lostpointercapture', cancel);
    };
  }, [props.drawing.id]);
  return <canvas ref={ref} className="drawing-canvas" aria-label="Zeichenfläche" />;
}
