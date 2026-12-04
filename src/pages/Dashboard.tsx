import React, { useEffect, useMemo, useState } from 'react';
import { parseTimeToSeconds } from '../lib/utils';
import {
  PageHead, Tabs, Win, Lcd, VBars, Box3D, Shelf, MiniCover, Pg, Empty, Loading, Page, N, pad2, fmt,
} from '../components/aero';

type DashboardTab = 'games' | 'media' | 'general';

type ShelfItem = { id: string; title: string; cover_url?: string; tag: string; date: string; platform?: string };
type ProgressRow = { id: string; title: string; cover_url?: string; tag: string; kind: string; current: number; total: number; unit: string };

interface DashboardStats {
  totalGames: number;
  totalHours: number;
  firstYear: number | null;
  thisYearGames: number;
  totalMovies: number;
  totalShows: number;
  totalAnime: number;
  totalManga: number;
  totalBooks: number;
  thisYearMovies: number;
  thisYearBooks: number;
  showsWatching: number;
  animeWatching: number;
  mediaHeroHours: number;
  gamesPerYear: Map<string, number>;
  mediaPerYear: Map<string, number>;
  facts: [string, string, string][];
  recentGames: ShelfItem[];
  recentMedia: ShelfItem[];
  progress: ProgressRow[];
}

function parseDateSafe(raw: string): Date | null {
  if (!raw) return null;
  const direct = new Date(raw);
  if (!Number.isNaN(direct.getTime())) return direct;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (br) {
    const [, dd, mm, yyyy] = br;
    const fromBr = new Date(`${yyyy}-${mm}-${dd}`);
    if (!Number.isNaN(fromBr.getTime())) return fromBr;
  }
  return null;
}

function normalizeDateValue(raw: unknown): number {
  return parseDateSafe(String(raw || ''))?.getTime() || 0;
}

function yearOf(raw: unknown): string | null {
  const d = parseDateSafe(String(raw || ''));
  return d ? String(d.getFullYear()) : null;
}

function ddmm(raw: unknown) {
  const d = parseDateSafe(String(raw || ''));
  return d ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}` : '';
}

const DIFF_ORDER = ['C', 'B', 'A', 'AA', 'AAA'];

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>('games');

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    try {
      const db = window.api.db;
      const [games, movies, shows, animes, manga, books, playing, screenTotals] = await Promise.all([
        db.query('SELECT id, name, console, genre, completion_date, play_time, rating, difficulty, cover_url FROM completed_games'),
        db.query('SELECT id, title, cover_url, status, watch_date, updated_at FROM movies'),
        db.query('SELECT id, title, cover_url, status, end_date, updated_at, episodes_watched, total_episodes FROM tv_shows'),
        db.query('SELECT id, title, cover_url, status, end_date, updated_at, episodes_watched, total_episodes FROM animes'),
        db.query('SELECT id, title, cover_url, status, end_date, updated_at, chapters_read, total_chapters FROM manga'),
        db.query('SELECT id, title, cover_url, status, end_date, updated_at, pages_read, total_pages FROM books'),
        db.query('SELECT id, name, cover_url, platform, expected_hours FROM game_backlog WHERE currently_playing = 1 ORDER BY updated_at DESC'),
        // Totais de tela sobre o catálogo inteiro
        db.query(`SELECT
          (SELECT COALESCE(SUM(duration_min), 0) FROM movies) AS movie_minutes,
          (SELECT COALESCE(SUM(episodes_watched), 0) FROM tv_shows) AS show_episodes,
          (SELECT COALESCE(SUM(episodes_watched), 0) FROM animes) AS anime_episodes`),
      ]);

      const thisYear = String(new Date().getFullYear());
      const totalSeconds = games.reduce((acc: number, g: any) => acc + parseTimeToSeconds(g.play_time), 0);

      // Jogos por ano
      const gamesPerYear = new Map<string, number>();
      games.forEach((g: any) => {
        const y = yearOf(g.completion_date);
        if (y) gamesPerYear.set(y, (gamesPerYear.get(y) || 0) + 1);
      });

      // Mídias concluídas por ano
      const mediaPerYear = new Map<string, number>();
      const addMedia = (raw: unknown) => {
        const y = yearOf(raw);
        if (y) mediaPerYear.set(y, (mediaPerYear.get(y) || 0) + 1);
      };
      movies.filter((m: any) => m.status === 'Concluído').forEach((m: any) => addMedia(m.watch_date));
      [shows, animes, manga, books].forEach(list => list.filter((r: any) => r.status === 'Concluído').forEach((r: any) => addMedia(r.end_date)));

      const years = [...gamesPerYear.keys(), ...mediaPerYear.keys()].map(Number).filter(Number.isFinite);
      const firstYear = years.length ? Math.min(...years) : null;

      // Destaques
      const byDate = [...games].sort((a: any, b: any) => normalizeDateValue(b.completion_date) - normalizeDateValue(a.completion_date));
      const longest = [...games].sort((a: any, b: any) => parseTimeToSeconds(b.play_time) - parseTimeToSeconds(a.play_time))[0];
      const rated = games.filter((g: any) => Number(g.rating) > 0);
      const avgRating = rated.length ? rated.reduce((s: number, g: any) => s + Number(g.rating), 0) / rated.length : 0;
      const consoleMap = new Map<string, number>();
      games.forEach((g: any) => {
        const key = String(g.console || '').trim();
        if (key) consoleMap.set(key, (consoleMap.get(key) || 0) + 1);
      });
      const topConsole = [...consoleMap.entries()].sort((a, b) => b[1] - a[1])[0];
      const hardest = [...games]
        .filter((g: any) => DIFF_ORDER.includes(String(g.difficulty || '').toUpperCase()))
        .sort((a: any, b: any) => DIFF_ORDER.indexOf(String(b.difficulty).toUpperCase()) - DIFF_ORDER.indexOf(String(a.difficulty).toUpperCase()) || normalizeDateValue(b.completion_date) - normalizeDateValue(a.completion_date))[0];
      const last = byDate[0];

      const facts: [string, string, string][] = [];
      if (longest) facts.push(['Mais longo', longest.name, `${Math.round(parseTimeToSeconds(longest.play_time) / 3600)} h`]);
      if (avgRating) facts.push(['Nota média', '', avgRating.toFixed(1).replace('.', ',')]);
      if (topConsole) facts.push(['Plataforma principal', topConsole[0], `${topConsole[1]} jogos`]);
      if (hardest) facts.push(['Mais difícil', hardest.name, String(hardest.difficulty).toUpperCase()]);
      if (last) facts.push(['Último zerado', last.name, ddmm(last.completion_date)]);

      const recentGames: ShelfItem[] = byDate.slice(0, 6).map((g: any) => ({ id: `g-${g.id}`, title: g.name, cover_url: g.cover_url, tag: 'Game', platform: g.console, date: g.completion_date }));
      const recentMedia: ShelfItem[] = [
        ...movies.filter((m: any) => m.status === 'Concluído').map((m: any) => ({ id: `m-${m.id}`, title: m.title, cover_url: m.cover_url, tag: 'Filme', date: m.watch_date })),
        ...shows.filter((r: any) => r.status === 'Concluído').map((r: any) => ({ id: `s-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Série', date: r.end_date })),
        ...animes.filter((r: any) => r.status === 'Concluído').map((r: any) => ({ id: `a-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Anime', date: r.end_date })),
        ...manga.filter((r: any) => r.status === 'Concluído').map((r: any) => ({ id: `mg-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Mangá', date: r.end_date })),
        ...books.filter((r: any) => r.status === 'Concluído').map((r: any) => ({ id: `b-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Livro', date: r.end_date })),
      ].sort((a, b) => normalizeDateValue(b.date) - normalizeDateValue(a.date)).slice(0, 6);

      const progress: ProgressRow[] = [
        ...playing.map((g: any) => ({ id: `p-${g.id}`, title: g.name, cover_url: g.cover_url, tag: 'Game', kind: 'Jogo', current: 0, total: 0, unit: g.platform || '' })),
        ...shows.filter((r: any) => r.status === 'Assistindo').map((r: any) => ({ id: `s-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Série', kind: 'Série', current: Number(r.episodes_watched) || 0, total: Number(r.total_episodes) || 0, unit: 'episódios' })),
        ...animes.filter((r: any) => r.status === 'Assistindo').map((r: any) => ({ id: `a-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Anime', kind: 'Anime', current: Number(r.episodes_watched) || 0, total: Number(r.total_episodes) || 0, unit: 'episódios' })),
        ...manga.filter((r: any) => r.status === 'Lendo').map((r: any) => ({ id: `mg-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Mangá', kind: 'Mangá', current: Number(r.chapters_read) || 0, total: Number(r.total_chapters) || 0, unit: 'capítulos' })),
        ...books.filter((r: any) => r.status === 'Lendo').map((r: any) => ({ id: `b-${r.id}`, title: r.title, cover_url: r.cover_url, tag: 'Livro', kind: 'Livro', current: Number(r.pages_read) || 0, total: Number(r.total_pages) || 0, unit: 'páginas' })),
      ];

      const totals = screenTotals[0] || {};
      const moviesMinutes = Number(totals.movie_minutes) || 0;
      const showsMinutes = (Number(totals.show_episodes) || 0) * 45;
      const animeMinutes = (Number(totals.anime_episodes) || 0) * 24;

      const doneThisYear = (list: any[], field: string) => list.filter((r: any) => r.status === 'Concluído' && yearOf(r[field]) === thisYear).length;

      setStats({
        totalGames: games.length,
        totalHours: Math.round(totalSeconds / 3600),
        firstYear,
        thisYearGames: gamesPerYear.get(thisYear) || 0,
        totalMovies: movies.length,
        totalShows: shows.length,
        totalAnime: animes.length,
        totalManga: manga.length,
        totalBooks: books.length,
        thisYearMovies: doneThisYear(movies, 'watch_date'),
        thisYearBooks: doneThisYear(books, 'end_date'),
        showsWatching: shows.filter((r: any) => r.status === 'Assistindo').length,
        animeWatching: animes.filter((r: any) => r.status === 'Assistindo').length,
        mediaHeroHours: Math.round((moviesMinutes + showsMinutes + animeMinutes) / 60),
        gamesPerYear,
        mediaPerYear,
        facts,
        recentGames,
        recentMedia,
        progress,
      });
    } catch (err) {
      console.error('Erro ao carregar stats:', err);
    } finally {
      setLoading(false);
    }
  }

  const chart = useMemo(() => {
    if (!stats) return null;
    const source = activeTab === 'games' ? [stats.gamesPerYear] : activeTab === 'media' ? [stats.mediaPerYear] : [stats.gamesPerYear, stats.mediaPerYear];
    const merged = new Map<string, number>();
    source.forEach(m => m.forEach((v, k) => merged.set(k, (merged.get(k) || 0) + v)));
    const data = [...merged.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-10).map(([label, value]) => ({ label, value }));
    const top = data.reduce<{ label: string; value: number } | null>((b, d) => (!b || d.value > b.value ? d : b), null);
    const unit = activeTab === 'games' ? 'jogos zerados' : activeTab === 'media' ? 'títulos' : 'itens';
    const title = !top
      ? 'Sua linha do tempo começa no primeiro item concluído'
      : activeTab === 'games'
        ? `${top.label} foi seu ano mais cheio: ${top.value} ${unit}`
        : activeTab === 'media'
          ? `${top.label} foi o pico fora dos jogos: ${top.value} ${unit}`
          : `${top.label} teve mais conclusões no total: ${top.value}`;
    const note = activeTab === 'games' ? 'Jogos zerados por ano' : activeTab === 'media' ? 'Filmes, séries, animes, mangás e livros concluídos por ano' : 'Tudo o que você concluiu por ano';
    const range = data.length ? `${data[0].label}–${data[data.length - 1].label}` : '';
    return { data, title, note, range };
  }, [stats, activeTab]);

  if (loading) return <Page><Loading /></Page>;
  if (!stats || !chart) return null;

  const shelf = activeTab === 'games' ? stats.recentGames : activeTab === 'media' ? stats.recentMedia : [...stats.recentGames, ...stats.recentMedia].sort((a, b) => normalizeDateValue(b.date) - normalizeDateValue(a.date)).slice(0, 6);
  const thisYear = new Date().getFullYear();

  return (
    <Page>
      <PageHead
        title="Painel"
        meta={[
          <><N>{fmt(stats.totalHours)}</N> horas jogadas</>,
          <><N>{stats.totalGames}</N> jogos zerados</>,
          stats.firstYear ? <>arquivo desde <N>{stats.firstYear}</N></> : null,
        ]}
        tabs={
          <Tabs
            label="Recorte do painel"
            value={activeTab}
            onChange={setActiveTab}
            items={[{ key: 'games', label: 'Jogos' }, { key: 'media', label: 'Mídias' }, { key: 'general', label: 'Geral' }]}
          />
        }
      />

      <Lcd
        items={[
          { value: stats.totalGames, label: 'Jogos zerados', hint: `${stats.thisYearGames} em ${thisYear}` },
          { value: fmt(stats.totalHours), unit: 'h', label: 'Horas de jogo', hint: stats.totalGames ? `média de ${Math.round(stats.totalHours / stats.totalGames)} h` : '—' },
          { value: stats.totalMovies, label: 'Filmes', hint: `${stats.thisYearMovies} em ${thisYear}` },
          { value: stats.totalShows, label: 'Séries', hint: `${stats.showsWatching} em andamento` },
          { value: stats.totalAnime, label: 'Animes', hint: `${stats.animeWatching} em andamento` },
          { value: stats.totalBooks, label: 'Livros', hint: `${stats.thisYearBooks} em ${thisYear}` },
        ]}
      />

      <div className="cols">
        <Win hot title={chart.title} meta={chart.range} i={0}>
          <p className="note">{chart.note}</p>
          <VBars key={activeTab} data={chart.data} />
        </Win>
        <Win paper tilt title="Destaques" meta={activeTab === 'media' ? `${fmt(stats.mediaHeroHours)} h de tela` : String(thisYear)} i={1}>
          {activeTab === 'media' ? (
            <table><tbody>
              <tr><td style={{ color: 'var(--mute)' }}>Horas de tela</td><td>filmes, séries e animes</td><td className="n dot">{fmt(stats.mediaHeroHours)} h</td></tr>
              <tr><td style={{ color: 'var(--mute)' }}>Filmes</td><td /><td className="n dot">{stats.totalMovies}</td></tr>
              <tr><td style={{ color: 'var(--mute)' }}>Séries e animes</td><td /><td className="n dot">{stats.totalShows + stats.totalAnime}</td></tr>
              <tr><td style={{ color: 'var(--mute)' }}>Mangás e livros</td><td /><td className="n dot">{stats.totalManga + stats.totalBooks}</td></tr>
            </tbody></table>
          ) : stats.facts.length ? (
            <table><tbody>
              {stats.facts.map(f => (
                <tr key={f[0]}><td style={{ color: 'var(--mute)' }}>{f[0]}</td><td className="truncate max-w-[12rem]" title={f[1]}>{f[1]}</td><td className="n dot">{f[2]}</td></tr>
              ))}
            </tbody></table>
          ) : (
            <Empty title="Sem destaques ainda" text="Zere o primeiro jogo e os recordes aparecem aqui." />
          )}
        </Win>
      </div>

      <div className="cols">
        <Win title="Concluídos recentemente" meta={`${pad2(shelf.length)} itens`} i={2}>
          {shelf.length ? (
            <Shelf>
              {shelf.map((it, c) => (
                <Box3D key={it.id} c={c} title={it.title} cover={it.cover_url} tag={it.tag} platform={it.platform} label={it.title} sub={ddmm(it.date)} />
              ))}
            </Shelf>
          ) : (
            <Empty title="Sua estante ainda está vazia" text="O que você concluir aparece aqui como uma caixa." />
          )}
        </Win>
        <Win title="Em andamento" meta={pad2(stats.progress.length)} i={3}>
          {stats.progress.length ? stats.progress.slice(0, 5).map(p => {
            const pct = p.total > 0 ? Math.min(100, Math.round((p.current / p.total) * 100)) : 0;
            return (
              <div className="pr" key={p.id} style={{ gridTemplateColumns: '38px minmax(0,1fr) auto' }}>
                <MiniCover cover={p.cover_url} tag={p.tag} />
                <div className="pi">
                  <b title={p.title}>{p.title}</b>
                  <span>{p.kind}{p.total > 0 ? ` · ${pct}%` : p.unit ? ` · ${p.unit}` : ''}</span>
                  {p.total > 0 && <Pg value={pct} />}
                </div>
                <div className="cnt">{p.total > 0 ? <><b>{p.current}/{p.total}</b><small>{p.unit}</small></> : <small>jogando</small>}</div>
              </div>
            );
          }) : (
            <Empty title="Nada em andamento" text="Marque uma série, anime, mangá, livro ou jogo como em andamento." />
          )}
        </Win>
      </div>
    </Page>
  );
}
