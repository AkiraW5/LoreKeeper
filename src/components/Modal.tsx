import React, { useEffect } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  width?: string;
}

/* Janela de diálogo Aero: título em aba, botão vermelho de fechar. */
export default function Modal({ isOpen, onClose, title, children, width = 'max-w-2xl' }: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="dlg open" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`card hot dlg-wide ${width} w-full`} onClick={e => e.stopPropagation()}>
        <div className="ct">
          <h2>{title}</h2>
          <button type="button" className="xbtn" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <div className="pad dlg-body">{children}</div>
      </div>
    </div>
  );
}
