import React, { useEffect, useMemo, useState } from 'react';
import { Tv, Play, BookOpen, Library } from 'lucide-react';
import { PageHead, Tabs, Win, Lcd, MiniCover, Pg, Empty, Page, N, pad2 } from '../components/aero';
import ActivityHeatmap from '../components/ActivityHeatmap';

interface TrackConfig {
  table: string;
  kind: string;
  emoji: string;
  icon: React.ReactNode;
  gradient: string;
  ring: string;
  progressField: string;
  totalField: string;
  unitLabel: string;
  unitShort: string;
  step: number;
  status: string;
}

const TRACKS: TrackConfig[] = [
  { table: 'tv_shows', kind: 'Séries', emoji: '📺', icon: <Tv size={14} />, gradient: 'from-pink-500 to-rose-400', ring: 'text-pink-400', progressField: 'episodes_watched', totalField: 'total_episodes', unitLabel: 'Episódios', unitShort: 'ep', step: 1, status: 'Assistindo' },
  { table: 'animes', kind: 'Animes', emoji: '🍥', icon: <Play size={14} />, gradient: 'from-purple-500 to-fuchsia-400', ring: 'text-purple-400', progressField: 'episodes_watched', totalField: 'total_episodes', unitLabel: 'Episódios', unitShort: 'ep', step: 1, status: 'Assistindo' },
  { table: 'manga', kind: 'Mangás', emoji: '📖', icon: <BookOpen size={14} />, gradient: 'from-blue-500 to-cyan-400', ring: 'text-blue-400', progressField: 'chapters_read', totalField: 'total_chapters', unitLabel: 'Capítulos', unitShort: 'cap', step: 1, status: 'Lendo' },
  { table: 'books', kind: 'Livros', emoji: '📚', icon: <Library size={14} />, gradient: 'from-green-500 to-emerald-400', ring: 'text-green-400', progressField: 'pages_read', totalField: 'total_pages', unitLabel: 'Páginas', unitShort: 'pág', step: 10, status: 'Lendo' },
];

interface ProgressItem {
  id: string;
  table: string;
  config: TrackConfig;
  title: string;
  cover_url: string;
  current: number;
  total: number;
  updated_at: string;
  pct: number;
}

const todayISO = () => new Date().toISOString().split('T')[0];

function timeAgo(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  const mins = Math.max(1, Math.floor((Date.now() - d.getTime()) / 60000));
  if (mins < 60) return `há ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `há ${h}h`;
  const days = Math.floor(h / 24);
  if (days < 30) return `há ${days}d`;
  const mo = Math.floor(days / 30);
  return `há ${mo} mês${mo > 1 ? 'es' : ''}`;
}

export default function InProgressPage() {
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [playingGames, setPlayingGames] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<'all' | 'games' | 'tv_shows' | 'animes' | 'manga' | 'books'>('all');

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    const [tracked, backlog] = await Promise.all([
      Promise.all(TRACKS.map(async (cfg) => {
        const rows = await window.api.db.getAll(cfg.table, 'updated_at DESC');
        return rows.filter((r: any) => r.status === cfg.status).map((r: any): ProgressItem => {
          const current = Number(r[cfg.progressField]) || 0;
          const total = Number(r[cfg.totalField]) || 0;
          return {
            id: r.id, table: cfg.table, config: cfg, title: r.title, cover_url: r.cover_url || '',
            current, total, updated_at: r.updated_at || '',
            pct: total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0,
          };
        });
      })),
      window.api.db.getAll('game_backlog', 'updated_at DESC'),
    ]);
    setItems(tracked.flat());
    setPlayingGames(backlog.filter((g: any) => !!g.currently_playing));
    setLoading(false);
  }

  async function bump(item: ProgressItem) {
    const next = item.current + item.config.step;
    const reachedEnd = item.total > 0 && next >= item.total;
    const patch: Record<string, any> = {
      [item.config.progressField]: reachedEnd ? item.total : next,
      updated_at: new Date().toISOString(),
    };
    if (reachedEnd) { patch.status = 'Concluído'; patch.end_date = todayISO(); }
    await window.api.db.update(item.table, item.id, patch);
    loadAll();
  }

  const totalInProgress = items.length + playingGames.length;

  // Destaque: item com barra mais avançada (mas não terminado)
  const highlight = useMemo(() => {
    const candidates = items.filter(i => i.total > 0 && i.pct > 0 && i.pct < 100);
    if (candidates.length === 0) return null;
    return candidates.sort((a, b) => b.pct - a.pct)[0];
  }, [items]);


  const TAG: Record<string, string> = { tv_shows: 'Série', animes: 'Anime', manga: 'Mangá', books: 'Livro' };
  const KIND: Record<string, string> = { tv_shows: 'Série', animes: 'Anime', manga: 'Mangá', books: 'Livro' };
  const latest = [...items.map(i => i.updated_at), ...playingGames.map(g => g.updated_at)].filter(Boolean).sort().pop();
  const showGames = kind === 'all' || kind === 'games';
  const list = items.filter(i => kind === 'all' || i.table === kind);
  const shown = (showGames ? playingGames.length : 0) + list.length;

  return (
    <Page>
      <PageHead
        title="Em andamento"
        meta={[
          <><N>{pad2(totalInProgress)}</N> itens abertos</>,
          latest ? <>sessão mais recente {timeAgo(latest)}</> : null,
        ]}
        tabs={
          <Tabs
            label="Tipo"
            value={kind}
            onChange={setKind}
            items={[
              { key: 'all', label: 'Todos' }, { key: 'games', label: 'Jogos' }, { key: 'tv_shows', label: 'Séries' },
              { key: 'animes', label: 'Animes' }, { key: 'manga', label: 'Mangás' }, { key: 'books', label: 'Livros' },
            ]}
          />
        }
      />

      <div className="cols" style={{ marginTop: 22 }}>
        <Win title="Lista" meta={pad2(shown)} i={0}>
          {!loading && shown === 0 && (
            <Empty title="Nada em andamento" text="Marque jogos como jogando e séries, animes, mangás ou livros como assistindo ou lendo." />
          )}
          {showGames && playingGames.map(g => (
            <div className="pr2" key={`g-${g.id}`}>
              <MiniCover cover={g.cover_url} tag="game" />
              <div className="pi">
                <b title={g.name}>{g.name}</b>
                <span>Jogo · {g.platform || 'PC'}{g.updated_at ? ` · última sessão ${timeAgo(g.updated_at)}` : ''}</span>
              </div>
              <div className="cnt">{g.expected_hours ? <><b>~{g.expected_hours}h</b><small>estimadas</small></> : <small>jogando</small>}</div>
              <span className="stamp">✱ jogando</span>
            </div>
          ))}
          {list.map(item => (
            <div className="pr2" key={`${item.table}-${item.id}`}>
              <MiniCover cover={item.cover_url} tag={TAG[item.table]} />
              <div className="pi">
                <b title={item.title}>{item.title}</b>
                <span>{KIND[item.table]}{item.updated_at ? ` · última sessão ${timeAgo(item.updated_at)}` : ''}</span>
                <Pg value={item.pct} />
              </div>
              <div className="cnt"><b className="tick" key={item.current}>{item.current}/{item.total || '?'}</b><small>{item.config.unitLabel.toLowerCase()}</small></div>
              <button type="button" className="btn ghost" onClick={() => bump(item)}>+{item.config.step} {item.config.unitShort}</button>
            </div>
          ))}
        </Win>
        <Win hot title="Mais perto do fim" i={1}>
          {highlight ? (
            <>
              <Lcd className="one" items={[{ value: highlight.pct, unit: '%', label: highlight.title, hint: `faltam ${highlight.total - highlight.current} ${highlight.config.unitLabel.toLowerCase()}` }]} />
              <p className="note">Mais perto do fim entre os {items.length} itens com progresso.</p>
              <button type="button" className="btn" onClick={() => bump(highlight)}>+{highlight.config.step} {highlight.config.unitShort}</button>
            </>
          ) : (
            <p className="note">Quando algo tiver progresso registrado, o mais perto do fim aparece aqui.</p>
          )}
        </Win>
      </div>

      <ActivityHeatmap />
    </Page>
  );
}
