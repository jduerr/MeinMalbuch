import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Material, Settings } from '../engine/document';
import { glitterTile } from '../engine/glitter';
import { colors, paletteInk } from '../engine/palette';
import { Icon, type IconName } from './Icon';

export function IconButton({ icon, label, onClick, pressed, disabled, className = '', children }: {
  icon: IconName; label: string; onClick: () => void; pressed?: boolean; disabled?: boolean;
  className?: string; children?: ReactNode;
}) {
  return <button type="button" className={`icon-button ${className}`} aria-label={label} title={label}
    aria-pressed={pressed} disabled={disabled} onClick={onClick}><Icon name={icon} />{children}</button>;
}

const samples = new Map<number, string>();

function swatchStyle(material: Material, index: number) {
  const ink = paletteInk(material, index);
  if (material === 'glitter' && !samples.has(index)) samples.set(index, glitterTile(ink).toDataURL());
  return {
    '--ink': ink.color,
    '--texture': material === 'glitter' ? `url("${samples.get(index)}")` : 'none',
  } as CSSProperties;
}

export function Palette({ settings, update }: { settings: Settings; update: (settings: Settings) => void }) {
  const material = settings.material;
  const index = settings[material];
  const page = material === 'glitter' ? 0 : settings.page;
  const catalog = colors[material];
  function chooseTab(next: Material) {
    update({ ...settings, material: next });
  }
  const selectedName = catalog[index][0];
  return <section className="palette" aria-label="Farbkasten">
    <div className="palette-heading">
      <div className="material-tabs" aria-label="Material">
        <button type="button" aria-pressed={material === 'plain'} onClick={() => chooseTab('plain')}>
          <Icon name="palette" size={22} /> Farben
        </button>
        <button type="button" aria-pressed={material === 'glitter'} onClick={() => chooseTab('glitter')}>
          <Icon name="sparkles" size={22} /> Glitzer
        </button>
      </div>
      <div className="active-swatch" title={selectedName} aria-label={`Aktive Farbe: ${selectedName}`}>
        <span className="swatch" style={swatchStyle(material, index)} /><Icon name="pen" size={21} />
      </div>
    </div>
    <div className="palette-body">
      <div className="swatches">
        {catalog.slice(page * 8, page * 8 + 8).map(([name], offset) => {
          const item = page * 8 + offset;
          return <button type="button" key={name} className="paint-choice" aria-label={name} aria-pressed={item === index}
            title={name} onClick={() => update({ ...settings, [material]: item })}>
            <span className="swatch" style={swatchStyle(material, item)}>
              {item === index && <span className="swatch-check"><Icon name="check" size={16} /></span>}
            </span>
          </button>;
        })}
      </div>
      {material === 'plain' && <div className="palette-pages">
        <IconButton icon="up" label="Erste Farbseite" disabled={page === 0} onClick={() => update({ ...settings, page: 0 })} />
        <IconButton icon="expand" label="Zweite Farbseite" disabled={page === 1} onClick={() => update({ ...settings, page: 1 })} />
      </div>}
    </div>
  </section>;
}

export function HoldButton({ onOpen }: { onOpen: () => void }) {
  const timeout = useRef(0);
  const [holding, setHolding] = useState(false);
  function stop() {
    clearTimeout(timeout.current);
    setHolding(false);
  }
  useEffect(() => () => clearTimeout(timeout.current), []);
  return <button type="button" className={`parent-button ${holding ? 'holding' : ''}`}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setHolding(true);
      timeout.current = window.setTimeout(() => { stop(); onOpen(); }, 2000);
    }}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
    onPointerMove={event => {
      if (!holding) return;
      const rect = event.currentTarget.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) stop();
    }}
    onContextMenu={event => event.preventDefault()} onClick={event => { if (event.detail === 0) onOpen(); }}
    aria-label="Elternbereich öffnen" aria-describedby="parent-hold">
    <Icon name="lock" size={20} /> <span>Eltern</span><span id="parent-hold" className="sr-only">Zwei Sekunden halten oder Eingabetaste drücken.</span>
  </button>;
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-label={title} onCancel={event => { event.preventDefault(); close(); }}>
    <div className="dialog-heading"><h2>{title}</h2><IconButton icon="close" label="Schließen" onClick={close} /></div>
    {children}
  </dialog>;
}
