import React, { useEffect } from 'react';

/* Janela de detalhes que abre ao clicar numa caixa da estante (como na prévia). */
export default function DetailDialog({ open, kind, title, cover, rows, extra, onClose, onEdit, onDelete, children }: {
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
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="dlg open" role="dialog" aria-modal="true" aria-labelledby="dlg-t" onClick={onClose}>
      <div className="card hot" onClick={e => e.stopPropagation()}>
        <div className="ct">
          <h2>{kind}</h2>
          {extra && <span className="dot">{extra}</span>}
          <button type="button" className="xbtn" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <div className="pad">
          <div className="body">
            <div className="mini-box" style={cover ? { backgroundImage: `url("${cover}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: 'linear-gradient(160deg,#5cc4f7,#0b62b3)' }}>
              {!cover && title}
            </div>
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
            <button type="button" className="btn ghost" onClick={onClose}>Fechar</button>
            {onEdit && <button type="button" className="btn" onClick={onEdit}>Editar</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
