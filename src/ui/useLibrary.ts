import { useEffect, useRef, useState } from 'react';
import type { Drawing } from '../engine/document';
import { png } from '../engine/render';
import { deleteDrawing, readLibrary, storeDrawing } from '../storage/library';

function withDrawing(current: Drawing[], drawing: Drawing) {
  return [drawing, ...current.filter(item => item.id !== drawing.id)].sort((a, b) => b.updated - a.updated);
}

export function useLibrary() {
  const [images, setImages] = useState<Drawing[]>([]);
  const [fault, setFault] = useState('');
  const [status, setStatus] = useState('');
  const drafts = useRef(new Map<string, Drawing>());
  const failed = useRef(new Set<string>());
  const sequence = useRef(0);
  const thumbnailTimer = useRef(0);
  useEffect(() => {
    let active = true;
    void readLibrary().then(({ drawings, unreadable }) => {
      if (!active) return;
      setImages(current => {
        const joined = [...drawings.filter(drawing => !current.some(item => item.id === drawing.id)), ...current];
        return joined.sort((a, b) => b.updated - a.updated);
      });
      if (unreadable) setFault(`${unreadable} gespeicherte Bilder konnten nicht gelesen werden.`);
    }).catch(() => {
      if (active) setFault('Der Bildspeicher ist nicht verfügbar. Du kannst dein Bild im Elternbereich als PNG sichern.');
    });
    return () => { active = false; clearTimeout(thumbnailTimer.current); };
  }, []);

  async function save(drawing: Drawing, thumbnail = false) {
    const token = ++sequence.current;
    const previous = drafts.current.get(drawing.id);
    const current = previous?.thumbnail ? { ...drawing, thumbnail: previous.thumbnail } : drawing;
    drafts.current.set(current.id, current);
    setImages(images => withDrawing(images, current));
    setStatus('Speichert …');
    let success = false;
    try {
      await storeDrawing(current);
      failed.current.delete(current.id);
      success = true;
      if (sequence.current === token) setStatus('Gespeichert');
      if (!failed.current.size) setFault('');
    } catch {
      failed.current.add(current.id);
      if (sequence.current === token) setStatus('Nur in diesem Fenster');
      setFault('Das Bild konnte nicht gespeichert werden. Es bleibt in diesem Fenster. Im Elternbereich kannst du es als PNG sichern.');
    }
    async function updateThumbnail() {
      try {
        const bytes = await (await png(current, 320)).arrayBuffer();
        if (drafts.current.get(current.id) !== current) return;
        const previewed = { ...current, thumbnail: bytes };
        drafts.current.set(current.id, previewed);
        setImages(images => withDrawing(images, previewed));
        if (success) await storeDrawing(previewed);
      } catch {
        // The already committed drawing remains editable if writing its preview fails.
      }
    }
    if (thumbnail) await updateThumbnail();
    else if (drafts.current.get(current.id) === current && sequence.current === token) {
      clearTimeout(thumbnailTimer.current);
      thumbnailTimer.current = window.setTimeout(() => { void updateThumbnail(); }, 420);
    }
    return success;
  }

  async function remove(id: string) {
    const draft = drafts.current.get(id);
    drafts.current.delete(id);
    try {
      await deleteDrawing(id);
      failed.current.delete(id);
      if (!failed.current.size) setFault('');
      setImages(images => images.filter(image => image.id !== id));
      return true;
    } catch {
      if (draft) drafts.current.set(id, draft);
      setFault('Das Bild konnte nicht gelöscht werden.');
      return false;
    }
  }
  return { images, fault, status, save, remove, hasUnsaved: () => failed.current.size > 0 };
}
