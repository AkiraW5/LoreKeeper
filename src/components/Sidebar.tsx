import React, { useLayoutEffect, useRef, useState } from 'react';
import AppMark from './AppMark';
import {
  LayoutDashboard,
  Activity,
  BarChart3,
  Radar,
  Gamepad2,
  ListTodo,
  Layers,
  Target,
  Trophy,
  Flag,
  Film,
  Tv,
  Play,
  BookOpen,
  Library,
  Settings,
} from 'lucide-react';
import { version } from '../../package.json';
import { MediaSection } from '../types';

interface SidebarProps {
  activeSection: MediaSection;
  onSectionChange: (section: MediaSection) => void;
}

interface NavItem {
  id: MediaSection;
  label: string;
  icon: React.ReactNode;
  group: string;
}

const navItems: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={15} strokeWidth={2.4} />, group: 'Geral' },
  { id: 'in-progress', label: 'Em Andamento', icon: <Activity size={15} strokeWidth={2.4} />, group: 'Geral' },
  { id: 'statistics', label: 'Estatísticas', icon: <BarChart3 size={15} strokeWidth={2.4} />, group: 'Geral' },
  { id: 'radar', label: 'Radar de Hábitos', icon: <Radar size={15} strokeWidth={2.4} />, group: 'Geral' },
  { id: 'games-completed', label: 'Jogos Zerados', icon: <Gamepad2 size={15} strokeWidth={2.4} />, group: 'Jogos' },
  { id: 'games-backlog', label: 'Backlog', icon: <ListTodo size={15} strokeWidth={2.4} />, group: 'Jogos' },
  { id: 'games-series', label: 'Séries de Jogos', icon: <Layers size={15} strokeWidth={2.4} />, group: 'Jogos' },
  { id: 'missions', label: 'Missões', icon: <Target size={15} strokeWidth={2.4} />, group: 'Jogos' },
  { id: 'movies', label: 'Filmes', icon: <Film size={15} strokeWidth={2.4} />, group: 'Mídia' },
  { id: 'tv-shows', label: 'Séries', icon: <Tv size={15} strokeWidth={2.4} />, group: 'Mídia' },
  { id: 'anime', label: 'Animes', icon: <Play size={15} strokeWidth={2.4} />, group: 'Mídia' },
  { id: 'manga', label: 'Mangás', icon: <BookOpen size={15} strokeWidth={2.4} />, group: 'Mídia' },
  { id: 'books', label: 'Livros', icon: <Library size={15} strokeWidth={2.4} />, group: 'Mídia' },
  { id: 'challenge', label: 'Desafio Anual', icon: <Flag size={15} strokeWidth={2.4} />, group: 'Sistema' },
  { id: 'achievements', label: 'Conquistas', icon: <Trophy size={15} strokeWidth={2.4} />, group: 'Sistema' },
  { id: 'settings', label: 'Configurações', icon: <Settings size={15} strokeWidth={2.4} />, group: 'Sistema' },
];

export default function Sidebar({ activeSection, onSectionChange }: SidebarProps) {
  const groups = [...new Set(navItems.map(i => i.group))];
  const navRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ top: number; height: number } | null>(null);

  // Pílula azul que desliza até o item escolhido (só se move quando a pessoa navega)
  useLayoutEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>(`[data-section="${activeSection}"]`);
    if (!nav || !el) return;
    setPill({ top: el.offsetTop, height: el.offsetHeight });
  }, [activeSection]);

  return (
    <aside className="w-60 bg-dark-900 border-r border-dark-600 flex flex-col shrink-0 day:bg-linear-to-b day:from-white day:to-[#eaf6ff]">
      {/* Marca */}
      <div className="px-4 pt-4 pb-3 mx-3 flex items-center gap-2.5 border-b border-dark-700">
        <span id="lk-mark" className="drop-shadow-[0_2px_3px_#0b62b355]"><AppMark size={36} /></span>
        <div>
          <h1 className="text-lg font-extrabold leading-none text-[var(--lk-title)]">LoreKeeper</h1>
          <p className="text-xs text-dark-400 mt-1">Seu arquivo de mídias</p>
        </div>
      </div>

      {/* Navegação */}
      <nav ref={navRef} className="relative flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        {pill && (
          <div
            aria-hidden="true"
            className="absolute left-3 right-3 rounded-[10px] border transition-[top,height] duration-[420ms] ease-[var(--ease-spring)] motion-reduce:transition-none"
            style={{
              top: pill.top,
              height: pill.height,
              background: 'var(--lk-gloss)',
              borderColor: 'var(--lk-gloss-edge)',
              boxShadow: 'inset 0 1px 0 #ffffffaa, 0 2px 6px #1683d855',
            }}
          />
        )}
        {groups.map(group => (
          <div key={group}>
            <p className="text-xs font-semibold text-dark-400 px-2 mb-1">{group}</p>
            <div className="space-y-0.5">
              {navItems
                .filter(i => i.group === group)
                .map(item => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      data-section={item.id}
                      onClick={() => onSectionChange(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`relative w-full flex items-center gap-2.5 px-2 py-[5px] rounded-[10px] text-[15px] border border-transparent transition-colors duration-150
                        ${active
                          ? 'text-white [text-shadow:0_1px_0_#0b62b3]'
                          : 'text-dark-300 hover:text-dark-100 hover:bg-dark-800 hover:border-dark-700'}`}
                    >
                      <span className="tile-icon">{item.icon}</span>
                      {item.label}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      {/* Rodapé */}
      <div className="px-4 py-3 mx-3 border-t border-dark-700 flex justify-between text-xs text-dark-400">
        <span>LoreKeeper</span>
        <span className="font-dot">v{version}</span>
      </div>
    </aside>
  );
}
