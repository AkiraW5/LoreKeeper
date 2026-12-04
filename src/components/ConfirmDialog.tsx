import React from 'react';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
}

export default function ConfirmDialog({ isOpen, onClose, onConfirm, title, message }: ConfirmDialogProps) {
  if (!isOpen) return null;

  return (
    <div className="dlg open" role="alertdialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="card hot" style={{ width: 'min(400px,100%)' }} onClick={e => e.stopPropagation()}>
        <div className="ct">
          <h2>{title}</h2>
          <button type="button" className="xbtn" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <div className="pad">
          <p style={{ margin: '0 0 16px', color: 'var(--mute)' }}>{message}</p>
          <div className="acts">
            <button onClick={onClose} className="btn ghost">Cancelar</button>
            <button onClick={onConfirm} className="btn-danger">Confirmar</button>
          </div>
        </div>
      </div>
    </div>
  );
}
