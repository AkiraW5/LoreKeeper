import React from 'react';
import AppMark from './AppMark';

/* Barra de título da janela, no plástico Aero: botões redondos como os das janelas da prévia. */
export default function TitleBar() {
  return (
    <div className="aero-titlebar titlebar-drag select-none shrink-0">
      <div className="flex items-center gap-2">
        <AppMark size={18} />
        <span className="font-display font-extrabold text-[13px]">LoreKeeper</span>
      </div>
      <div className="titlebar-no-drag flex items-center gap-2">
        <button onClick={() => window.api.minimize()} aria-label="Minimizar" title="Minimizar" className="tb-btn tb-min" />
        <button onClick={() => window.api.maximize()} aria-label="Maximizar" title="Maximizar" className="tb-btn tb-max" />
        <button onClick={() => window.api.close()} aria-label="Fechar" title="Fechar" className="tb-btn tb-close" />
      </div>
    </div>
  );
}
