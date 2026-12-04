import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import AppMark from './AppMark';
import { TileIcon } from './aero/Sprite';
import { version } from '../../package.json';
import { MediaSection } from '../types';

interface SidebarProps {
  activeSection: MediaSection;
  onSectionChange: (section: MediaSection) => void;
}

interface NavItem {
  id: MediaSection;
  label: string;
  icon: string;
  group: string;
  count?: string;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Painel', icon: 'i-panel', group: 'Geral' },
  { id: 'in-progress', label: 'Em andamento', icon: 'i-prog', group: 'Geral', count: 'progress' },
  { id: 'statistics', label: 'Estatísticas', icon: 'i-stats', group: 'Geral' },
  { id: 'radar', label: 'Radar de hábitos', icon: 'i-radar', group: 'Geral' },
  { id: 'games-completed', label: 'Zerados', icon: 'i-game', group: 'Jogos', count: 'completed_games' },
  { id: 'games-backlog', label: 'Backlog', icon: 'i-backlog', group: 'Jogos', count: 'game_backlog' },
  { id: 'games-series', label: 'Séries de jogos', icon: 'i-saga', group: 'Jogos', count: 'game_series' },
  { id: 'missions', label: 'Missões', icon: 'i-mission', group: 'Jogos', count: 'main_missions' },
  { id: 'movies', label: 'Filmes', icon: 'i-film', group: 'Mídia', count: 'movies' },
  { id: 'tv-shows', label: 'Séries', icon: 'i-tv', group: 'Mídia', count: 'tv_shows' },
  { id: 'anime', label: 'Animes', icon: 'i-play', group: 'Mídia', count: 'animes' },
  { id: 'manga', label: 'Mangás', icon: 'i-manga', group: 'Mídia', count: 'manga' },
  { id: 'books', label: 'Livros', icon: 'i-book', group: 'Mídia', count: 'books' },
  { id: 'challenge', label: 'Desafio anual', icon: 'i-challenge', group: 'Sistema' },
  { id: 'achievements', label: 'Conquistas', icon: 'i-trophy', group: 'Sistema', count: 'achievements' },
  { id: 'settings', label: 'Configurações', icon: 'i-gear', group: 'Sistema' },
];

const COUNT_SQL = `SELECT
  (SELECT COUNT(*) FROM completed_games) AS completed_games,
  (SELECT COUNT(*) FROM game_backlog) AS game_backlog,
  (SELECT COUNT(*) FROM game_series) AS game_series,
  (SELECT COUNT(*) FROM main_missions) AS main_missions,
  (SELECT COUNT(*) FROM movies) AS movies,
  (SELECT COUNT(*) FROM tv_shows) AS tv_shows,
  (SELECT COUNT(*) FROM animes) AS animes,
  (SELECT COUNT(*) FROM manga) AS manga,
  (SELECT COUNT(*) FROM books) AS books,
  (SELECT COUNT(*) FROM achievements WHERE unlocked_at IS NOT NULL) AS achievements,
  (SELECT COUNT(*) FROM game_backlog WHERE currently_playing = 1)
   + (SELECT COUNT(*) FROM tv_shows WHERE status = 'Assistindo')
   + (SELECT COUNT(*) FROM animes WHERE status = 'Assistindo')
   + (SELECT COUNT(*) FROM manga WHERE status = 'Lendo')
   + (SELECT COUNT(*) FROM books WHERE status = 'Lendo') AS progress`;

export default function Sidebar({ activeSection, onSectionChange }: SidebarProps) {
  const groups = [...new Set(navItems.map(i => i.group))];
  const asideRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const loadCounts = useCallback(() => {
    window.api.db.queryOne(COUNT_SQL).then((r: Record<string, number> | null) => r && setCounts(r)).catch(() => {});
  }, []);
  useEffect(() => {
    loadCounts();
    return window.api.db.onChange(loadCounts);
  }, [loadCounts]);

  // Uma pílula azul que desliza até o item escolhido (só se move quando a pessoa navega)
  useLayoutEffect(() => {
    const aside = asideRef.current;
    const el = aside?.querySelector<HTMLElement>(`[data-section="${activeSection}"]`);
    if (!aside || !el) return;
    const a = aside.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    setPill({ top: r.top - a.top + aside.scrollTop, height: r.height });
  }, [activeSection]);

  return (
    <aside ref={asideRef} className="aero-side w-[236px] shrink-0 overflow-y-auto">
      <div className={`pill ${pill ? 'ready' : ''}`} aria-hidden="true" style={pill ? { top: pill.top, height: pill.height } : undefined} />
      <div className="aero-brand">
        <span id="lk-mark"><AppMark size={38} /></span>
        <b>LoreKeeper</b>
      </div>
      <nav className="flex flex-col gap-4" aria-label="Seções">
        {groups.map(group => (
          <div className="grp" key={group}>
            <p>{group}</p>
            {navItems.filter(i => i.group === group).map(item => {
              const active = activeSection === item.id;
              const n = item.count ? counts[item.count] : undefined;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-section={item.id}
                  onClick={() => onSectionChange(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`ni ${active ? 'on' : ''}`}
                >
                  <span className="l"><TileIcon id={item.icon} />{item.label}</span>
                  {n !== undefined && n > 0 && <em>{String(n).padStart(2, '0')}</em>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="ver" style={{ marginTop: 'auto' }}><span>LoreKeeper</span><span className="dot">v{version}</span></div>
    </aside>
  );
}
