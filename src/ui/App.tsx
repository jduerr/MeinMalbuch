import { useCallback, useEffect, useRef, useState } from 'react';
import {
  append, currentWallpaper, isTracing, moveHistory, newDrawing, traceState, type Action, type Drawing, type Mode, type Settings,
} from '../engine/document';
import { selectedInk } from '../engine/palette';
import { asset, useOffline } from '../offline/client';
import type { Catalog, Entry, Template } from '../templates/types';
import { AtelierArt } from './Artwork';
import { ColorSample, HoldButton, IconButton, Modal, Palette } from './Controls';
import { DrawingCanvas } from './DrawingCanvas';
import { EditorTools, WallpaperPicker } from './EditorTools';
import { Icon, type IconName } from './Icon';
import { Parents, Thumbnail } from './Parents';
import { Result } from './Result';
import { useLibrary } from './useLibrary';

type Screen = 'home' | 'catalog' | 'editor' | 'gallery' | 'result';
type Panel = 'tools' | 'colors' | 'regions' | 'wallpaper';
const panelTitles: Record<Panel, string> = { tools: 'Werkzeuge', colors: 'Farbpalette', regions: 'Fläche füllen', wallpaper: 'Tapeten' };
const themes: Record<string, IconName> = { meer: 'wave', natur: 'leaf', verkehr: 'car', tiere: 'paw' };

function useCatalog() {
  const [catalog, setCatalog] = useState<Catalog>();
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const response = await fetch(asset('vorlagen/katalog.json'));
      if (!response.ok) throw new Error();
      setCatalog(await response.json() as Catalog);
      setError('');
    } catch { setError('Die Motive sind gerade nicht erreichbar.'); }
  }, []);
  useEffect(() => {
    void refresh();
    import.meta.hot?.on('malatelier:catalog', refresh);
    return () => import.meta.hot?.off('malatelier:catalog', refresh);
  }, [refresh]);
  return { catalog, error, refresh };
}

function initialMute() {
  try { return localStorage.getItem('malatelier:mute') === 'true'; }
  catch { return false; }
}

export function App() {
  const author = import.meta.env.DEV && new URLSearchParams(location.search).has('vorlagen');
  const [screen, setScreen] = useState<Screen>(author ? 'catalog' : 'home');
  const [mode, setMode] = useState<Mode>('paint');
  const [category, setCategory] = useState('');
  const [drawing, setDrawing] = useState<Drawing>();
  const current = useRef<Drawing>(undefined);
  const [parents, setParents] = useState(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [muted, setMuted] = useState(initialMute);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const messageTimer = useRef(0);
  const [loadError, setLoadError] = useState('');
  const [hint, setHint] = useState(0);
  const [replay, setReplay] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const { catalog, error, refresh } = useCatalog();
  const offline = useOffline();
  const library = useLibrary();
  const save = useRef(library.save);
  useEffect(() => { save.current = library.save; }, [library.save]);
  const home = useRef<HTMLElement>(null);

  useEffect(() => {
    const stop = () => {
      if (document.hidden) {
        audio.current?.pause();
        if (current.current) void save.current(current.current, true);
      }
    };
    const pagehide = () => { if (current.current) void save.current(current.current); };
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('pagehide', pagehide);
    return () => {
      clearTimeout(messageTimer.current);
      document.removeEventListener('visibilitychange', stop);
      window.removeEventListener('pagehide', pagehide);
    };
  }, []);

  useEffect(() => {
    if (screen !== 'result') audio.current?.pause();
    home.current?.focus({ preventScroll: true });
  }, [screen]);

  function announce(text: string) {
    clearTimeout(messageTimer.current);
    setMessage(text);
    messageTimer.current = window.setTimeout(() => setMessage(''), 1500);
  }

  function sound(value: Drawing) {
    audio.current?.pause();
    if (muted) return;
    const player = new Audio(asset(`sounds/${value.template?.celebration?.sound ?? 'chime'}.wav`));
    player.volume = 0.60;
    audio.current = player;
    void player.play().catch(() => undefined);
  }

  function mute() {
    if (!muted) audio.current?.pause();
    setMuted(!muted);
    try { localStorage.setItem('malatelier:mute', String(!muted)); } catch { /* Still applies for this session. */ }
  }

  function publish(value: Drawing, persist = true) {
    current.current = value;
    setDrawing(value);
    if (persist) void library.save(value);
  }

  function openDrawing(value: Drawing, persist = false) {
    publish(value, persist);
    setPanel(null);
    setScreen('editor');
  }

  function openCatalog(next: Mode) {
    setMode(next);
    setCategory('');
    setLoadError('');
    setScreen('catalog');
  }

  async function openTemplate(entry: Entry, next: Mode) {
    setBusy(true);
    setLoadError('');
    try {
      const response = await fetch(asset(entry.asset));
      if (!response.ok) throw new Error();
      const template = await response.json() as Template;
      openDrawing(newDrawing(next, template), true);
    } catch { setLoadError('Das Motiv konnte nicht geöffnet werden. Versuch es noch einmal.'); }
    finally { setBusy(false); }
  }

  function enter(next: Screen) {
    if (current.current) {
      void library.save(current.current, true);
      if (next !== 'result' && next !== 'editor') current.current = undefined;
    }
    setPanel(null);
    setScreen(next);
  }

  function commit(action: Action) {
    if (current.current) publish(append(current.current, action));
  }

  function stepHistory(direction: -1 | 1) {
    if (current.current) publish(moveHistory(current.current, direction));
  }

  function changeSettings(settings: Settings) {
    if (current.current) publish({ ...current.current, settings, updated: Date.now() });
  }

  function traceHelp(kind: 'help' | 'skip') {
    if (!current.current) return;
    const state = traceState(current.current);
    const path = current.current.template?.tracing?.[state.step]?.pathId;
    if (!path) return;
    commit({ kind, step: state.step, path, from: state.progress, to: 1, ink: selectedInk(current.current.settings) });
    if (kind === 'help') announce('Geschafft!');
  }

  function end() {
    if (!current.current) return;
    sound(current.current);
    enter('result');
  }

  async function update() {
    if (current.current && !await library.save(current.current, true)) return false;
    if (library.hasUnsaved()) return false;
    offline.activate();
    return true;
  }

  const tracing = drawing && isTracing(drawing);
  const last = library.images[0];
  const available = catalog?.entries.filter(entry => author || mode !== 'trace' || entry.tracing) ?? [];
  const categories = [...new Map(available.map(entry => [entry.category.id, entry.category])).values()];
  const eligible = available.filter(entry => !category || entry.category.id === category);
  const editing = screen === 'editor' && drawing;
  const headerTitle = screen === 'gallery' ? 'Meine Bilder'
    : screen === 'catalog' ? author ? 'Vorlagenstudio' : mode === 'trace' ? 'Nachzeichnen' : 'Ausmalen' : drawing?.title;
  return <div className={`app ${editing ? 'app-editor' : ''}`}>
    <header className="app-header">
      {screen === 'home' ? <div className="wordmark"><span><Icon name="palette" /></span> Mein Malatelier</div>
        : <><IconButton icon="back" label="Zurück" onClick={() => {
          if (screen === 'result') enter('editor');
          else if (screen === 'editor' && author) enter('catalog');
          else enter('home');
        }} /><strong className="header-title">{headerTitle}</strong></>}
      <div className="header-actions">
        {!editing && offline.ready && <span className="offline-badge"><Icon name="wifi" size={18} /> Offline bereit</span>}
        {editing && <button className="action primary done" aria-label="Fertig" onClick={end}><Icon name="check" /><span>Fertig</span></button>}
        <IconButton icon={muted ? 'mute' : 'sound'} label={muted ? 'Ton einschalten' : 'Stummschalten'} pressed={muted} onClick={mute} />
        {editing && <>
          <IconButton icon="tools" label="Werkzeuge öffnen" dialog onClick={() => setPanel('tools')} />
          <IconButton icon="palette" label="Farbpalette öffnen" dialog className="open-colors" onClick={() => setPanel('colors')}>
            <ColorSample settings={drawing.settings} />
          </IconButton>
        </>}
      </div>
    </header>
    {screen === 'home' && <main ref={home} tabIndex={-1} className="page home-page">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow"><Icon name="sparkles" size={19} /> Dein kreativer Lieblingsplatz</p>
          <h1>Die Welt ist <em>bunt!</em></h1>
          <p>Such dir ein Bild aus oder leg einfach los.</p>
        </div>
        <AtelierArt />
      </section>
      <div className="home-tiles">
        <button className="activity peach" onClick={() => openCatalog('paint')}><span><Icon name="palette" size={38} /></span><strong>Ausmalen</strong><small>Farbe für dein Lieblingsmotiv</small></button>
        <button className="activity lilac" onClick={() => openCatalog('trace')}><span><Icon name="trace" size={38} /></span><strong>Nachzeichnen</strong><small>Folge der Pünktchenlinie</small></button>
        <button className="activity mint" onClick={() => openDrawing(newDrawing('free', null), true)}><span><Icon name="blank" size={38} /></span><strong>Freies Blatt</strong><small>Hier gibt es keine Grenzen!</small></button>
        <button className="activity pink" onClick={() => enter('gallery')}><span><Icon name="pictures" size={38} /></span><strong>Meine Bilder</strong><small>Dein eigenes kleines Museum</small></button>
      </div>
      {last && <button className="resume" onClick={() => openDrawing(last)}>
        <span className="resume-art"><Thumbnail drawing={last} /></span>
        <span><strong>Weitermalen</strong><small>{last.title}</small></span><Icon name="next" />
      </button>}
      {(library.fault || offline.update) && <p className="notice" role="status">{library.fault || 'Ein neues Offline-Paket wartet im Elternbereich.'}</p>}
    </main>}
    {screen === 'catalog' && <main ref={home} tabIndex={-1} className="page catalog-page">
      <p className="eyebrow"><Icon name={mode === 'trace' ? 'trace' : 'palette'} size={19} /> {headerTitle}</p>
      <h1>Welches Bild magst du?</h1>
      <div className="theme-filters" aria-label="Themen">
        <button className="action" onClick={() => setCategory('')} aria-pressed={!category}><Icon name="star" /> Alle</button>
        {categories.map(theme => <button className="action" key={theme.id} aria-pressed={category === theme.id}
          onClick={() => setCategory(theme.id)}><Icon name={themes[theme.id] ?? 'star'} /> {theme.label.de}</button>)}
      </div>
      {author && catalog?.diagnostics.map(issue => <p role="status" className="notice" key={issue}>{issue}</p>)}
      {error && <button className="action" onClick={() => void refresh()}>{error} Neu laden</button>}
      {loadError && <p className="notice" role="status">{loadError}</p>}
      <div className="catalog-grid">{eligible.map((entry, index) => <article key={entry.id} className={`motif motif-${index % 4}`}>
        <button type="button" className="motif-open" disabled={busy} onClick={() => void openTemplate(entry, mode)}>
          <img src={asset(entry.preview)} alt="" draggable={false} /><strong>{entry.title.de}</strong>
        </button>
        {author && entry.tracing && <button className="action" disabled={busy} onClick={() => void openTemplate(entry, 'trace')}><Icon name="trace" /> Nachzeichnen testen</button>}
      </article>)}</div>
      {!catalog && !error && <p role="status">Die Motive werden geöffnet …</p>}
      {catalog && !eligible.length && <p>Hier gibt es gerade keine passenden Motive.</p>}
    </main>}
    {screen === 'gallery' && <main ref={home} tabIndex={-1} className="page catalog-page">
      <p className="eyebrow"><Icon name="pictures" size={19} /> Deine Bildermappe</p>
      <h1>Kleine Kunstwerke</h1>
      <button className="action primary gallery-new" onClick={() => openCatalog('paint')}><Icon name="plus" /> Neu anfangen</button>
      {!library.images.length && <p>Hier warten deine Bilder auf dich, sobald du etwas gemalt hast.</p>}
      {library.fault && <p className="notice" role="status">{library.fault}</p>}
      <div className="catalog-grid">{library.images.map((item, index) => <article key={item.id} className={`motif motif-${index % 4}`}>
        <button type="button" className="motif-open" onClick={() => openDrawing(item)}><Thumbnail drawing={item} /><strong>{item.title}</strong></button>
        <button className="action restart" onClick={() => openDrawing(newDrawing(item.startMode, item.template), true)} aria-label={`${item.title} neu anfangen`}>
          <Icon name="plus" size={20} /> Neu anfangen
        </button>
      </article>)}</div>
    </main>}
    {editing && <main ref={home} tabIndex={-1} className="editor">
      <section className="workarea" aria-label={tracing ? 'Nachzeichnen' : 'Malen'}>
        {(library.fault || message) && <p className={`canvas-message ${library.fault ? 'warning' : ''}`} role="status">{library.fault || message}</p>}
        <div className="sheet"><DrawingCanvas key={drawing.id} drawing={drawing} commit={commit} announce={announce}
          hint={hint} diagnose={author && !tracing} paused={Boolean(panel || parents)} /></div>
        {library.status && <span className="editor-status" role="status">{library.status}</span>}
      </section>
    </main>}
    {screen === 'result' && drawing && <Result drawing={drawing} replay={replay}
      again={() => { sound(drawing); setReplay(replay + 1); }} continueDrawing={() => enter('editor')} newPicture={() => enter('home')} />}
    {!editing && <footer className="app-footer"><span><Icon name="heart" size={19} /> Ein kleines Atelier für große Ideen.</span><HoldButton onOpen={() => setParents(true)} /></footer>}
    {editing && panel && <Modal key={panel} title={panelTitles[panel]} large close={() => setPanel(null)}>
      {panel === 'tools' && <EditorTools drawing={drawing} tracing={Boolean(tracing)} change={changeSettings} history={stepHistory}
        help={() => { traceHelp('help'); setPanel(null); }} skip={() => { traceHelp('skip'); setPanel(null); }}
        hint={() => { setHint(hint + 1); setPanel(null); }} regions={() => setPanel('regions')}
        wallpaper={() => setPanel('wallpaper')} parents={() => { setPanel(null); setParents(true); }} close={() => setPanel(null)} />}
      {panel === 'colors' && <Palette settings={drawing.settings} update={changeSettings}
        choose={settings => { changeSettings(settings); setPanel(null); }} />}
      {panel === 'wallpaper' && <WallpaperPicker drawing={drawing} choose={pattern => {
        if (pattern !== currentWallpaper(drawing)) commit({ kind: 'wallpaper', pattern });
        setPanel(null);
      }} />}
      {panel === 'regions' && <>
        <p>Wähle die Fläche, die du mit deiner Farbe füllen möchtest.</p>
        <div className="region-list">
        {(drawing.template?.regions ?? [{ pathId: null, label: { de: 'Ganzes Blatt' } }]).map(region =>
          <button key={region.pathId ?? 'free'} className="action" onClick={() => {
            commit({ kind: 'fill', region: region.pathId, ink: selectedInk(drawing.settings) });
            setPanel(null);
          }}><Icon name="fill" /> {region.label.de}</button>)}
        </div>
      </>}
    </Modal>}
    {parents && <Parents drawings={library.images} selected={current.current} close={() => setParents(false)}
      update={offline.update} activate={update} fault={library.fault} remove={async id => {
        const deleted = await library.remove(id);
        if (deleted && current.current?.id === id) {
          current.current = undefined;
          setDrawing(undefined);
          setParents(false);
          setScreen('gallery');
        }
        return deleted;
      }} />}
  </div>;
}
