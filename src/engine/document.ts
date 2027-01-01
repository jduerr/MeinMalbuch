import type { Point, Template, ViewBox } from '../templates/types';

export type Mode = 'paint' | 'trace' | 'free';
export type Tool = 'brush' | 'pen' | 'fill' | 'eraser';
export type Material = 'plain' | 'glitter';
export type Ink = { color: string; material: Material | 'rainbow'; seed: number };
export type WallpaperId = 'ballons' | 'meer' | 'werkstatt' | 'garten' | 'wald' | 'sterne';
export type Settings = {
  tool: Tool; size: 0 | 1 | 2; material: Material; plain: number; glitter: number; rainbow?: boolean;
};
export const initialSettings: Settings = { tool: 'brush', size: 1, material: 'plain', plain: 0, glitter: 0 };
export type Stroke = { kind: 'stroke' | 'erase'; region: string | null; width: number; lines: Point[][]; ink: Ink };
export type Fill = { kind: 'fill'; region: string | null; ink: Ink };
export type Trace = { kind: 'trace' | 'help' | 'skip'; step: number; path: string; from: number; to: number; ink: Ink };
export type Wallpaper = { kind: 'wallpaper'; pattern: WallpaperId | null };
export type Action = Stroke | Fill | Trace | Wallpaper;
export type TraceState = { step: number; progress: number; skipped?: boolean };
export type SavedTrace = TraceState & { checkpointVersion: 1; cursor: number };
export type Drawing = {
  formatVersion: 1; id: string; title: string; template: Template | null; viewBox: ViewBox;
  startMode: Mode; settings: Settings; actions: Action[]; cursor: number; updated: number;
  thumbnail?: ArrayBuffer; trace?: SavedTrace;
};

export function newDrawing(mode: Mode, template: Template | null): Drawing {
  return {
    formatVersion: 1, id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: template?.title.de ?? 'Freies Blatt', template, viewBox: template?.viewBox ?? [0, 0, 640, 520],
    startMode: mode, settings: { ...initialSettings }, actions: [], cursor: 0, updated: Date.now(),
    trace: { checkpointVersion: 1, cursor: 0, step: 0, progress: 0 },
  };
}

export function followTrace(state: TraceState, action: Action): TraceState {
  if (action.kind === 'skip') return { ...state, skipped: true };
  if (action.kind !== 'trace' && action.kind !== 'help') return state;
  if (action.step !== state.step) return state;
  return action.to >= 1 ? { step: state.step + 1, progress: 0 } : { step: state.step, progress: action.to };
}

export function traceState(drawing: Drawing): TraceState {
  if (drawing.trace?.checkpointVersion === 1 && drawing.trace.cursor === drawing.cursor) return drawing.trace;
  let state: TraceState = { step: 0, progress: 0 };
  for (let i = 0; i < drawing.cursor; i++) state = followTrace(state, drawing.actions[i]);
  return state;
}

export function isTracing(drawing: Drawing, state = traceState(drawing)) {
  return drawing.startMode === 'trace' && !state.skipped && state.step < (drawing.template?.tracing?.length ?? 0);
}

export function currentWallpaper(drawing: Drawing) {
  for (let n = drawing.cursor - 1; n >= 0; n--) {
    const action = drawing.actions[n];
    if (action.kind === 'wallpaper') return action.pattern;
  }
  return null;
}

function checkpoint(drawing: Drawing, state: TraceState): Drawing {
  return {
    ...drawing, trace: { ...state, checkpointVersion: 1, cursor: drawing.cursor }, updated: Date.now(),
  };
}

export function append(drawing: Drawing, action: Action) {
  const actions = drawing.actions.slice(0, drawing.cursor);
  actions.push(action);
  return checkpoint({ ...drawing, actions, cursor: actions.length }, followTrace(traceState(drawing), action));
}

export function moveHistory(drawing: Drawing, direction: -1 | 1) {
  const cursor = Math.max(0, Math.min(drawing.actions.length, drawing.cursor + direction));
  if (cursor === drawing.cursor) return drawing;
  const next = { ...drawing, cursor };
  return checkpoint(next, traceState(next));
}
