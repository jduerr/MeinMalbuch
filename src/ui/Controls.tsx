import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Material, Settings } from '../engine/document';
import { glitterTile } from '../engine/glitter';
import { colors, paletteInk } from '../engine/palette';
import { Icon, type IconName } from './Icon';

export function IconButton({ icon, label, onClick, pressed, disabled, dialog, className = '', children }: {
  icon: IconName; label: string; onClick: () => void; pressed?: boolean; disabled?: boolean;
  className?: string; children?: ReactNode; dialog?: boolean;
}) {
  return <button type="button" className={`icon-button ${className}`} aria-label={label} title={label}
    aria-pressed={pressed} aria-haspopup={dialog ? 'dialog' : undefined}
    disabled={disabled} onClick={onClick}><Icon name={icon} />{children}</button>;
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

export function ColorSample({ settings }: { settings: Settings }) {
  const material = settings.material;
  const index = settings[material];
  return <span aria-hidden="true" className={`swatch ${settings.rainbow ? 'rainbow-swatch' : ''}`}
    title={settings.rainbow ? 'Regenbogen' : colors[material][index][0]} style={swatchStyle(material, index)} />;
}

export function Palette({ settings, update, choose }: {
  settings: Settings; update: (settings: Settings) => void; choose: (settings: Settings) => void;
}) {
  const { material } = settings;
  return <section className="palette" aria-label="Farbkasten">
    <div className="palette-heading">
      <div className="material-tabs" aria-label="Material">
        <button type="button" aria-pressed={material === 'plain'} onClick={() => update({ ...settings, material: 'plain' })}>
          <Icon name="palette" size={22} /> Farben
        </button>
        <button type="button" aria-pressed={material === 'glitter'} onClick={() => update({ ...settings, material: 'glitter' })}>
          <Icon name="sparkles" size={22} /> Glitzer
        </button>
      </div>
    </div>
    <button type="button" className="action rainbow-choice" aria-pressed={Boolean(settings.rainbow)}
      onClick={() => choose({ ...settings, rainbow: true })}>
      <span className="swatch rainbow-swatch" /><span><strong>Regenbogen</strong><small>Die Farbe wechselt beim Malen</small></span>
      {settings.rainbow && <Icon name="check" />}
    </button>
    <div className="swatches">
        {colors[material].map(([name], item) => {
          const active = !settings.rainbow && item === settings[material];
          return <button type="button" key={name} className="paint-choice" aria-label={name} aria-pressed={active}
            title={name} onClick={() => choose({ ...settings, [material]: item, rainbow: false })}>
            <span className="swatch" style={swatchStyle(material, item)}>
              {active && <span className="swatch-check"><Icon name="check" size={16} /></span>}
            </span>
          </button>;
        })}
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

export function Modal({ title, children, close, large = false }: {
  title: string; children: ReactNode; close: () => void; large?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} aria-label={title} className={large ? 'editor-popover' : undefined}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) close();
    }}
    onCancel={event => { event.preventDefault(); close(); }}>
    <div className="dialog-heading"><h2>{title}</h2><IconButton icon="close" label="Schließen" onClick={close} /></div>
    {children}
  </dialog>;
}
