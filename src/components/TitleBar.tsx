import React, { useEffect, useState } from 'react';
import { Minus, Square, X, Sun, Moon } from 'lucide-react';
import AppMark from './AppMark';
import { getTheme, onThemeChange, setTheme, ThemeMode } from '../lib/theme';

export default function TitleBar() {
  const [mode, setMode] = useState<ThemeMode>(getTheme());
  useEffect(() => onThemeChange(setMode), []);

  return (
    <div className="titlebar-drag h-9 bg-dark-900 border-b border-dark-600 flex items-center justify-between pl-3 pr-2 select-none shrink-0 day:bg-linear-to-b day:from-white day:to-[#e8f5ff]">
      <div className="flex items-center gap-2">
        <AppMark size={18} />
        <span className="font-display font-extrabold text-[13px] text-[var(--lk-title)]">LoreKeeper</span>
      </div>
      <div className="titlebar-no-drag flex items-center gap-2">
        <div role="group" aria-label="Modo" className="flex rounded-full border border-dark-600 bg-dark-800 p-0.5">
          {([['day', 'Dia', Sun], ['night', 'Noite', Moon]] as const).map(([m, label, Icon]) => (
            <button
              key={m}
              onClick={() => setTheme(m)}
              aria-pressed={mode === m}
              title={`Modo ${label}`}
              className={`flex items-center gap-1 px-2 h-6 rounded-full text-xs font-display font-extrabold transition-colors
                ${mode === m ? 'text-white [background:var(--lk-gloss)] shadow-[inset_0_1px_0_#ffffffaa]' : 'text-dark-400 hover:text-dark-100'}`}
            >
              <Icon size={12} strokeWidth={2.6} />
              {label}
            </button>
          ))}
        </div>
        <button
          onClick={() => window.api.minimize()}
          aria-label="Minimizar"
          className="w-8 h-7 flex items-center justify-center rounded-md hover:bg-dark-700 transition-colors"
        >
          <Minus size={14} className="text-dark-300" />
        </button>
        <button
          onClick={() => window.api.maximize()}
          aria-label="Maximizar"
          className="w-8 h-7 flex items-center justify-center rounded-md hover:bg-dark-700 transition-colors"
        >
          <Square size={11} className="text-dark-300" />
        </button>
        <button
          onClick={() => window.api.close()}
          aria-label="Fechar"
          className="group w-8 h-7 flex items-center justify-center rounded-md hover:bg-red-600 transition-colors"
        >
          <X size={14} className="text-dark-300 group-hover:text-white" />
        </button>
      </div>
    </div>
  );
}
