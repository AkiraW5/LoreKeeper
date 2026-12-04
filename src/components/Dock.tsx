import React, { useEffect, useState } from 'react';
import { version } from '../../package.json';
import { getTheme, onThemeChange, setTheme, ThemeMode } from '../lib/theme';
import { SOUND_KEY } from './AchievementToast';

const TOTAL_SQL = `SELECT
  (SELECT COUNT(*) FROM completed_games) + (SELECT COUNT(*) FROM movies) + (SELECT COUNT(*) FROM tv_shows)
  + (SELECT COUNT(*) FROM animes) + (SELECT COUNT(*) FROM manga) + (SELECT COUNT(*) FROM books) AS total,
  (SELECT MAX(updated_at) FROM (
    SELECT updated_at FROM completed_games UNION ALL SELECT updated_at FROM movies UNION ALL SELECT updated_at FROM tv_shows
    UNION ALL SELECT updated_at FROM animes UNION ALL SELECT updated_at FROM manga UNION ALL SELECT updated_at FROM books
  )) AS last`;

function fmtStamp(s?: string | null) {
  if (!s) return '—';
  const d = new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z'));
  if (isNaN(d.getTime())) return '—';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* Barra de status no pé da janela: listras, dados reais, som e modo Dia/Noite. */
export default function Dock() {
  const [mode, setMode] = useState<ThemeMode>(getTheme());
  const [sound, setSound] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const [info, setInfo] = useState<{ total: number; last: string | null }>({ total: 0, last: null });

  useEffect(() => onThemeChange(setMode), []);
  useEffect(() => {
    const load = () => window.api.db.queryOne(TOTAL_SQL).then((r: any) => r && setInfo(r)).catch(() => {});
    load();
    return window.api.db.onChange(load);
  }, []);
  useEffect(() => {
    const onStorage = () => setSound(localStorage.getItem(SOUND_KEY) !== 'off');
    window.addEventListener('lk-sound', onStorage);
    return () => window.removeEventListener('lk-sound', onStorage);
  }, []);

  function toggleSound() {
    const next = !sound;
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    setSound(next);
    window.dispatchEvent(new Event('lk-sound'));
  }

  return (
    <div className="dock shrink-0">
      <div className="stripes" />
      <span>Atualizado <b className="dot">{fmtStamp(info.last)}</b></span>
      <span><b className="dot">{info.total}</b> itens no arquivo</span>
      <span>Banco local, 100% offline</span>
      <span style={{ border: 0, marginLeft: 'auto' }}>LoreKeeper <b className="dot">v{version}</b></span>
      <button className="snd" type="button" aria-pressed={sound} onClick={toggleSound}>Som <b className="dot">{sound ? 'ON' : 'OFF'}</b></button>
      <div className="mode" role="group" aria-label="Tema">
        <button type="button" className={mode === 'day' ? 'on' : ''} aria-pressed={mode === 'day'} onClick={() => setTheme('day')}>Dia</button>
        <button type="button" className={mode === 'night' ? 'on' : ''} aria-pressed={mode === 'night'} onClick={() => setTheme('night')}>Noite</button>
      </div>
    </div>
  );
}
