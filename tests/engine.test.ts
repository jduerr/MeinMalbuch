import { describe, expect, it } from 'vitest';
import { bufferSize, fit, toDrawing } from '../src/engine/coordinates';
import { append, initialSettings, isTracing, moveHistory, newDrawing, traceState, type Action } from '../src/engine/document';
import { paletteInk } from '../src/engine/palette';
import type { TracePath } from '../src/engine/paths';
import { advanceTrace, canStart, type TraceCursor } from '../src/engine/tracing';
import { migrateDrawing } from '../src/storage/migration';
import { validatePair } from '../src/templates/validate';
import { readFileSync } from 'node:fs';

function line() {
  const points = Array.from({ length: 301 }, (_, x) => ({ x, y: 0 }));
  const path: TracePath = { points, pointAt: fraction => ({ x: fraction * 300, y: 0 }), spacing: 1, length: 300 };
  return path;
}

describe('Koordinaten, Fortschritt, Verlauf und Migration', () => {
  it('invertiert eine zentrierte Darstellung mit versetztem Ursprung', () => {
    const matrix = fit([-80, 20, 640, 320], 320, 600);
    expect(matrix.scale).toBe(0.5);
    expect(toDrawing({ x: 0, y: 220 }, matrix)).toEqual({ x: -80, y: 20 });
    expect(toDrawing({ x: 320, y: 380 }, matrix)).toEqual({ x: 560, y: 340 });
    expect(bufferSize(320, 600, 2)).toEqual([640, 1200]);
    expect(bufferSize(2000, 1000, 3)).toEqual([2048, 1024]);
  });
  it('pausiert außerhalb der Bahn, ignoriert Ende und Rückwärtsbewegung', () => {
    const path = line();
    expect(canStart(path, 0, { x: 300, y: 0 }, 1)).toBe(false);
    const cursor: TraceCursor = { previous: { x: 0, y: 0 }, progress: 0, engaged: true };
    advanceTrace(path, cursor, { x: 100, y: 0 }, 1);
    expect(cursor.progress).toBeCloseTo(1 / 3);
    advanceTrace(path, cursor, { x: 5, y: 0 }, 1);
    advanceTrace(path, cursor, { x: 5, y: 100 }, 1);
    advanceTrace(path, cursor, { x: 300, y: 100 }, 1);
    advanceTrace(path, cursor, { x: 300, y: 0 }, 1);
    expect(cursor.progress).toBeCloseTo(1 / 3);
    const resumed = { previous: { x: 100, y: 0 }, progress: cursor.progress, engaged: true };
    advanceTrace(path, resumed, { x: 286, y: 0 }, 1);
    expect(resumed.progress).toBe(1);
  });
  it('macht Hilfe und Moduswechsel rückgängig und verwirft den Redo-Zweig', () => {
    const read = (ext: string) => readFileSync(`content/templates/segelboot.${ext}`, 'utf8');
    const template = validatePair('segelboot', read('svg'), read('json'));
    let drawing = newDrawing('trace', template);
    const ink = paletteInk('glitter', 0);
    const trace = (step: number, from: number, to: number): Action =>
      ({ kind: 'trace', step, from, to, ink, path: template.tracing![step].pathId });
    drawing = append(drawing, trace(0, 0, 0.4));
    drawing = append(drawing, { ...trace(0, 0.4, 1), kind: 'help' } as Action);
    drawing = append(drawing, trace(1, 0, 1));
    drawing = append(drawing, trace(2, 0, 1));
    expect(isTracing(drawing)).toBe(false);
    drawing = moveHistory(JSON.parse(JSON.stringify(drawing)), -1);
    expect(traceState(drawing)).toMatchObject({ step: 2, progress: 0 });
    expect(isTracing(drawing)).toBe(true);
    expect(isTracing(moveHistory(drawing, 1))).toBe(false);
    drawing = append(drawing, trace(2, 0, 0.42));
    expect(moveHistory(drawing, 1)).toBe(drawing);
    expect(traceState(drawing)).toMatchObject({ step: 2, progress: 0.42 });
  });
  it('migriert alte Dokumente ohne Vorlage aus dem Katalog nachzuladen und hält mindestens 30 Rücknahmen', async () => {
    const drawing = newDrawing('free', null);
    const { trace: _trace, ...record } = drawing;
    expect(_trace?.checkpointVersion).toBe(1);
    const thumbnail = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
    let restored = await migrateDrawing({ ...record, formatVersion: 0, settings: { size: 2 }, thumbnail });
    expect(restored.settings).toEqual({ ...initialSettings, size: 2 });
    expect(new Uint8Array(restored.thumbnail!)).toEqual(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    const action: Action = { kind: 'fill', region: null, ink: paletteInk('plain', 0) };
    for (let i = 0; i < 80; i++) restored = append(restored, action);
    restored = await migrateDrawing(JSON.parse(JSON.stringify(restored)));
    for (let i = 0; i < 35; i++) restored = moveHistory(restored, -1);
    expect(restored.cursor).toBe(45);
    expect(restored.actions).toHaveLength(80);
    await expect(migrateDrawing({ ...restored, formatVersion: 9 })).rejects.toThrow('neueren Atelier-Version');
  });
});
