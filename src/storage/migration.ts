import { initialSettings, type Drawing } from '../engine/document';

type OldDrawing = Omit<Drawing, 'formatVersion' | 'settings' | 'trace'> & {
  formatVersion?: 0; settings?: Partial<Drawing['settings']>;
};

export async function migrateDrawing(input: unknown): Promise<Drawing> {
  if (!input || typeof input !== 'object') throw new Error('Das gespeicherte Bild ist ungültig.');
  const record = input as Drawing | OldDrawing;
  if (record.formatVersion !== undefined && record.formatVersion !== 0 && record.formatVersion !== 1) {
    throw new Error('Dieses Bild stammt aus einer neueren Atelier-Version.');
  }
  if (typeof record.id !== 'string' || !Array.isArray(record.actions) || !Array.isArray(record.viewBox)
    || !Number.isInteger(record.cursor) || record.cursor < 0 || record.cursor > record.actions.length) {
    throw new Error('Der gespeicherte Verlauf ist ungültig.');
  }
  // Early records used Blob. Persisting plain bytes also works in IndexedDB
  // implementations that cannot write a thumbnail Blob again after reading it.
  const image: unknown = record.thumbnail;
  const thumbnail = image instanceof Blob ? await image.arrayBuffer().catch(() => undefined)
    : image instanceof ArrayBuffer ? image : undefined;
  if (record.formatVersion === 1) return { ...record, thumbnail };
  return { ...record, thumbnail, formatVersion: 1, settings: { ...initialSettings, ...record.settings } };
}
