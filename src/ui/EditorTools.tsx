import { currentWallpaper, type Drawing, type Settings, type WallpaperId } from '../engine/document';
import { wallpapers, wallpaperTile } from '../engine/wallpapers';
import { HoldButton, IconButton } from './Controls';
import { Icon } from './Icon';

const brushSizes = ['Dünn', 'Mittel', 'Breit'];
const patterns = new Map<WallpaperId, string>();

function wallpaperPreview(id: WallpaperId) {
  let url = patterns.get(id);
  if (!url) {
    url = wallpaperTile(id).toDataURL();
    patterns.set(id, url);
  }
  return url;
}

export function WallpaperPicker({ drawing, choose }: { drawing: Drawing; choose: (pattern: WallpaperId | null) => void }) {
  const active = currentWallpaper(drawing);
  return <>
    <p>Wähle ein Muster für den Hintergrund. Was du gemalt hast, bleibt davor.</p>
    <div className="wallpaper-grid">
      <button type="button" className="wallpaper-choice" aria-pressed={active === null} onClick={() => choose(null)}>
        <span className="wallpaper-preview" /><strong>Ohne Tapete</strong>
      </button>
      {(Object.keys(wallpapers) as WallpaperId[]).map(id => {
        const { name } = wallpapers[id];
        return <button type="button" className="wallpaper-choice" key={id} aria-pressed={active === id} onClick={() => choose(id)}>
          <span className="wallpaper-preview" style={{ backgroundImage: `url("${wallpaperPreview(id)}")` }} />
          <strong>{name}</strong>
        </button>;
      })}
    </div>
  </>;
}

export function EditorTools({ drawing, tracing, change, history, help, skip, hint, regions, wallpaper, parents, close }: {
  drawing: Drawing; tracing: boolean; change: (settings: Settings) => void;
  history: (direction: -1 | 1) => void; help: () => void; skip: () => void; hint: () => void;
  regions: () => void; wallpaper: () => void; parents: () => void; close: () => void;
}) {
  const settings = drawing.settings;
  return <div className="tools-panel">
    <section className="tool-choices" aria-label="Zeichenwerkzeuge">
      {tracing ? <>
        <button className="action" onClick={help}><Icon name="help" /> Helfen</button>
        <button className="action" onClick={hint}><Icon name="play" /> Richtung zeigen</button>
        <button className="action" onClick={skip}><Icon name="next" /> Weiter zum Ausmalen</button>
      </> : <>
        {([['brush', 'Pinsel'], ['pen', 'Stift'], ['fill', 'Farbeimer'], ['eraser', 'Radierer']] as const).map(([tool, title]) =>
          <button key={tool} className="action" aria-pressed={settings.tool === tool} onClick={() => change({ ...settings, tool })}>
            <Icon name={tool} /> {title}
          </button>)}
        <button className="action" onClick={regions}><Icon name="list" /> Fläche füllen</button>
      </>}
      <button className="action" onClick={wallpaper}><Icon name="wallpaper" /> Tapeten</button>
    </section>
    {!tracing && <fieldset className="tool-sizes">
      <legend>Strichbreite</legend>
      {([0, 1, 2] as const).map(size =>
        <button key={size} type="button" className="action" aria-pressed={settings.size === size} onClick={() => change({ ...settings, size })}>
          <span className={`brush-size size-${size}`} /> {brushSizes[size]}
        </button>)}
    </fieldset>}
    <div className="tool-footer">
      <IconButton icon="undo" label="Rückgängig" disabled={!drawing.cursor} onClick={() => history(-1)} />
      <IconButton icon="redo" label="Wiederholen" disabled={drawing.cursor >= drawing.actions.length} onClick={() => history(1)} />
      <HoldButton onOpen={parents} />
      <button className="action primary" onClick={close}><Icon name="check" /> Weitermalen</button>
    </div>
  </div>;
}
