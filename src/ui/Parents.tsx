import { useEffect, useMemo, useState } from 'react';
import type { Drawing } from '../engine/document';
import { png, renderImage } from '../engine/render';
import { Modal } from './Controls';
import { Icon } from './Icon';

function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) { setUrl(''); return; }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

export function Thumbnail({ drawing }: { drawing: Drawing }) {
  const blob = useMemo(() => drawing.thumbnail ? new Blob([drawing.thumbnail], { type: 'image/png' }) : undefined, [drawing.thumbnail]);
  const url = useObjectUrl(blob);
  const [fallback, setFallback] = useState('');
  useEffect(() => {
    if (!drawing.thumbnail) setFallback(renderImage(drawing, 288).toDataURL());
  }, [drawing]);
  return url || fallback ? <img src={url || fallback} alt="" draggable={false} /> : null;
}

export function Parents({ drawings, selected, close, remove, update, activate, fault }: {
  drawings: Drawing[]; selected?: Drawing; close: () => void; remove: (id: string) => Promise<boolean>;
  update: boolean; activate: () => Promise<boolean>; fault: string;
}) {
  const [preview, setPreview] = useState<{ drawing: Drawing; blob: Blob }>();
  const [confirmation, setConfirmation] = useState<Drawing>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const url = useObjectUrl(preview?.blob);
  async function exportImage(drawing: Drawing) {
    setBusy(true);
    setNotice('');
    try { setPreview({ drawing, blob: await png(drawing) }); }
    catch { setNotice('Die PNG-Datei konnte nicht erstellt werden.'); }
    finally { setBusy(false); }
  }
  async function confirmDelete() {
    if (!confirmation) return;
    setBusy(true);
    if (await remove(confirmation.id)) {
      if (preview?.drawing.id === confirmation.id) setPreview(undefined);
      setConfirmation(undefined);
    } else setNotice('Das Bild konnte nicht gelöscht werden.');
    setBusy(false);
  }
  const list = selected ? [selected, ...drawings.filter(drawing => drawing.id !== selected.id)] : drawings;
  return <Modal title="Elternbereich" close={close}>
    <p>Bilder bleiben in diesem Browser auf diesem Gerät. Werden Browserdaten gelöscht, gehen auch diese Bilder verloren. Mit PNG kannst du eine Kopie behalten.</p>
    {fault && <p className="notice" role="status">{fault}</p>}
    {update && <button className="action" disabled={busy} onClick={async () => {
      setBusy(true);
      if (!await activate()) setNotice('Das Update konnte nicht gestartet werden. Bitte später erneut versuchen.');
      setBusy(false);
    }}><Icon name="download" /> Neues Offline-Paket laden</button>}
    {notice && <p role="status">{notice}</p>}
    {confirmation ? <section className="confirm-delete" aria-label="Löschen bestätigen">
      <h3>„{confirmation.title}“ löschen?</h3>
      <div className="parent-preview"><Thumbnail drawing={confirmation} /></div>
      <div className="action-row">
        <button className="action" onClick={() => setConfirmation(undefined)}>Behalten</button>
        <button className="action danger" disabled={busy} onClick={() => { void confirmDelete(); }}>Bild löschen</button>
      </div>
    </section> : <>
      {preview && <section className="export-preview" aria-label="PNG-Vorschau">
        <h3>PNG-Vorschau · {preview.drawing.title}</h3>
        {url && <img className="parent-preview" src={url} alt={`PNG von ${preview.drawing.title}`} />}
        <div className="action-row">
          {url && <a className="action primary" href={url} download={`malatelier-${preview.drawing.template?.id ?? 'freies-blatt'}.png`}><Icon name="download" /> PNG herunterladen</a>}
          <button className="action" onClick={() => setPreview(undefined)}>Vorschau schließen</button>
        </div>
      </section>}
      {!list.length && <p>Hier erscheinen deine Bilder, sobald du gemalt hast.</p>}
      <div className="parent-images">{list.map(drawing => <div key={drawing.id} className="parent-image">
        <div className="parent-thumb"><Thumbnail drawing={drawing} /></div>
        <strong>{drawing.title}</strong>
        <button className="action" disabled={busy} onClick={() => void exportImage(drawing)}><Icon name="download" size={20} /> PNG</button>
        <button className="action" aria-label={`${drawing.title} löschen`} disabled={busy} onClick={() => setConfirmation(drawing)}><Icon name="trash" size={20} /></button>
      </div>)}</div>
    </>}
  </Modal>;
}
