import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import MediaOpener, { OpenerMedia } from './MediaOpener';

const loadCase3D = () => import('./GameCase3D');
const GameCase3D = lazy(loadCase3D);
// carrega o 3D em segundo plano para a primeira abertura não esperar
if (typeof window !== 'undefined') {
  const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500));
  idle(() => { loadCase3D().catch(() => {}); });
}
let glOk: boolean | null = null;
function hasWebGL() {
  if (glOk === null) {
    try { const c = document.createElement('canvas'); glOk = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { glOk = false; }
  }
  return glOk;
}

/* Janela de detalhes que abre ao clicar numa caixa da estante (como na prévia). */
export default function DetailDialog({ open, kind, title, cover, rows, extra, onClose, onEdit, onDelete, children, media, platform }: {
  open: boolean;
  kind: string;
  title: string;
  cover?: string | null;
  rows: [string, React.ReactNode][];
  extra?: React.ReactNode;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  children?: React.ReactNode;
  /** Objeto 3D que abre no lugar da capa (estojo, disco, fita, livro). */
  media?: OpenerMedia;
  platform?: string | null;
}) {
  const [closing, setClosing] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => { if (open) setClosing(false); }, [open, title]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  /** Fecha tocando a animação inversa: o objeto se fecha e depois a janela some. */
  function requestClose() {
    if (closing) return;
    if (!media || reduce) { onClose(); return; }
    setClosing(true);
    timers.current.push(window.setTimeout(onClose, 640));
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, closing, media]);
  if (!open) return null;
  return (
    <div className={`dlg open${closing ? ' closing late' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dlg-t" onClick={requestClose}>
      <div className={`card hot${media === 'game' && hasWebGL() ? ' dlg-media3' : media ? ' dlg-media' : ''}`} onClick={e => e.stopPropagation()}>
        <div className="ct">
          <h2>{kind}</h2>
          {extra && <span className="dot">{extra}</span>}
          <button type="button" className="xbtn" onClick={requestClose} aria-label="Fechar">×</button>
        </div>
        <div className="pad">
          <div className={`body${media === 'game' && hasWebGL() ? ' has-mo3' : media ? ' has-mo' : ''}`}>
            {media === 'game' && hasWebGL() ? (
              <Suspense fallback={<div className="mo3" />}><GameCase3D key={title} title={title} cover={cover} platform={platform} closing={closing} /></Suspense>
            ) : media ? <MediaOpener key={title} media={media} title={title} cover={cover} platform={platform} closing={closing} /> : <div className="mini-box" style={cover ? { backgroundImage: `url("${cover}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: 'linear-gradient(160deg,#5cc4f7,#0b62b3)' }}>
              {!cover && title}
            </div>}
            <div>
              <h3 id="dlg-t">{title}</h3>
              <dl>
                {rows.filter(r => r[1] !== '' && r[1] !== null && r[1] !== undefined).map(([k, v]) => (
                  <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>
                ))}
              </dl>
              {children}
            </div>
          </div>
          <div className="acts">
            {onDelete && <button type="button" className="btn ghost" onClick={onDelete}>Excluir</button>}
            <button type="button" className="btn ghost" onClick={requestClose}>Fechar</button>
            {onEdit && <button type="button" className="btn" onClick={onEdit}>Editar</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
