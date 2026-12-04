import React, { useEffect, useState } from 'react';
import { PageHead, Tabs, Win, Lcd, VBars, HBars, Mini, Empty, Loading, Page, N, pad2, fmt } from '../components/aero';
import { parseTimeToSeconds } from '../lib/utils';

const DIFF_COLORS: Record<string, string> = { C: '#bfeaff', B: '#7fd6ff', A: '#48c6f0', AA: '#1683d8', AAA: '#0b62b3' };
const MEDIA_LABEL: Record<string, string> = { games: 'Jogos', movies: 'Filmes', shows: 'Séries', anime: 'Animes', manga: 'Mangás', books: 'Livros' };

function parseDateSafe(raw: any): Date | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (br) { const d2 = new Date(`${br[3]}-${br[2]}-${br[1]}`); if (!Number.isNaN(d2.getTime())) return d2; }
  return null;
}
const yearOf = (raw: any): number | null => parseDateSafe(raw)?.getFullYear() ?? null;


interface Stats {
  kpis: { games: number; hours: number; platinums: number; avgRating: number; totalMedia: number; activeYears: number };
  byYear: any[];
  hoursByYear: { year: string; horas: number }[];
  ratingDist: { nota: string; jogos: number }[];
  genreTop: { name: string; value: number }[];
  platTop: { name: string; value: number }[];
  difficulty: { name: string; value: number }[];
  mediaComparison: { name: string; value: number; key: string }[];
  genreTable: { name: string; games: number; hours: number; rating: number }[];
}

export default function StatisticsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const db = window.api.db;
    const [games, movies, shows, anime, manga, books] = await Promise.all([
      db.query('SELECT completion_date, play_time, rating, console, genre, difficulty, is_gold FROM completed_games'),
      db.query('SELECT watch_date FROM movies'),
      db.query("SELECT end_date FROM tv_shows WHERE status = 'Concluído'"),
      db.query("SELECT end_date FROM animes WHERE status = 'Concluído'"),
      db.query("SELECT end_date FROM manga WHERE status = 'Concluído'"),
      db.query("SELECT end_date FROM books WHERE status = 'Concluído'"),
    ]);

    // Conclusões por ano (todas as mídias)
    const yearMap = new Map<number, any>();
    const add = (y: number | null, key: string) => {
      if (!y) return;
      const e = yearMap.get(y) || { year: y, games: 0, movies: 0, shows: 0, anime: 0, manga: 0, books: 0 };
      e[key]++; yearMap.set(y, e);
    };
    games.forEach((g: any) => add(yearOf(g.completion_date), 'games'));
    movies.forEach((m: any) => add(yearOf(m.watch_date), 'movies'));
    shows.forEach((s: any) => add(yearOf(s.end_date), 'shows'));
    anime.forEach((a: any) => add(yearOf(a.end_date), 'anime'));
    manga.forEach((m: any) => add(yearOf(m.end_date), 'manga'));
    books.forEach((b: any) => add(yearOf(b.end_date), 'books'));
    const byYear = [...yearMap.values()].map(e => ({ ...e, year: String(e.year) })).sort((a, b) => Number(a.year) - Number(b.year));

    // Horas por ano
    const hoursMap = new Map<number, number>();
    let totalSeconds = 0;
    games.forEach((g: any) => {
      const y = yearOf(g.completion_date);
      const sec = parseTimeToSeconds(g.play_time);
      totalSeconds += sec;
      if (y) hoursMap.set(y, (hoursMap.get(y) || 0) + sec);
    });
    const hoursByYear = [...hoursMap.entries()].sort((a, b) => a[0] - b[0]).map(([y, sec]) => ({ year: String(y), horas: Math.round(sec / 3600) }));

    // Distribuição de notas
    const ratingMap = new Map<number, number>();
    games.forEach((g: any) => { const r = Number(g.rating) || 0; if (r > 0) ratingMap.set(r, (ratingMap.get(r) || 0) + 1); });
    const ratingDist = Array.from({ length: 11 }, (_, i) => ({ nota: String(i + 1), jogos: ratingMap.get(i + 1) || 0 }));

    // Top gêneros / plataformas
    const tally = (field: string) => {
      const m = new Map<string, number>();
      games.forEach((g: any) => { const k = String(g[field] || '').trim(); if (k) m.set(k, (m.get(k) || 0) + 1); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, value]) => ({ name, value }));
    };
    const genreTop = tally('genre');
    const gmap = new Map<string, { games: number; sec: number; rsum: number; rn: number }>();
    games.forEach((g: any) => {
      const k = String(g.genre || '').trim(); if (!k) return;
      const e = gmap.get(k) || { games: 0, sec: 0, rsum: 0, rn: 0 };
      e.games++; e.sec += parseTimeToSeconds(g.play_time);
      const r = Number(g.rating) || 0; if (r > 0) { e.rsum += r; e.rn++; }
      gmap.set(k, e);
    });
    const genreTable = [...gmap.entries()].sort((a, b) => b[1].games - a[1].games).slice(0, 5)
      .map(([name, e]) => ({ name, games: e.games, hours: Math.round(e.sec / 3600), rating: e.rn ? e.rsum / e.rn : 0 }));
    const platTop = tally('console');

    // Dificuldade
    const diffMap = new Map<string, number>();
    games.forEach((g: any) => { const k = String(g.difficulty || '').toUpperCase(); if (DIFF_COLORS[k]) diffMap.set(k, (diffMap.get(k) || 0) + 1); });
    const difficulty = ['C', 'B', 'A', 'AA', 'AAA'].map(name => ({ name, value: diffMap.get(name) || 0 })).filter(d => d.value > 0);

    // Comparativo de mídias
    const mediaComparison = [
      { name: 'Jogos', value: games.length, key: 'games' },
      { name: 'Filmes', value: movies.length, key: 'movies' },
      { name: 'Séries', value: shows.length, key: 'shows' },
      { name: 'Animes', value: anime.length, key: 'anime' },
      { name: 'Mangás', value: manga.length, key: 'manga' },
      { name: 'Livros', value: books.length, key: 'books' },
    ].filter(m => m.value > 0);

    const ratings = games.map((g: any) => Number(g.rating) || 0).filter((n: number) => n > 0);
    const avgRating = ratings.length ? ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length : 0;
    const activeYears = new Set<number>();
    [...yearMap.keys()].forEach(y => activeYears.add(y));

    setStats({
      kpis: {
        games: games.length,
        hours: Math.round(totalSeconds / 3600),
        platinums: games.filter((g: any) => !!g.is_gold).length,
        avgRating: Math.round(avgRating * 10) / 10,
        totalMedia: games.length + movies.length + shows.length + anime.length + manga.length + books.length,
        activeYears: activeYears.size,
      },
      byYear, hoursByYear, ratingDist, genreTop, platTop, difficulty, mediaComparison, genreTable,
    });
    setLoading(false);
  }

  const [filter, setFilter] = useState<'all' | 'games' | 'media'>('all');

  if (loading) return <Page><Loading /></Page>;
  if (!stats) return null;

  const years = stats.byYear.map(y => y.year);
  const keys = (['games', 'movies', 'shows', 'anime', 'manga', 'books'] as const)
    .filter(k => (filter === 'all' || (filter === 'games' ? k === 'games' : k !== 'games')) && stats.byYear.some(y => y[k] > 0));
  const series = keys.map(k => ({ k, values: stats.byYear.map(y => y[k] as number) }));
  const total = (vals: number[]) => vals.reduce((a, b) => a + b, 0);
  const leader = [...series].sort((a, b) => total(b.values) - total(a.values))[0];
  const multTitle = !leader
    ? 'Seus números aparecem aqui conforme você concluir coisas'
    : series.length === 1
      ? `${MEDIA_LABEL[leader.k]}: ${total(leader.values)} concluídos de ${years[0]} a ${years[years.length - 1]}`
      : `${MEDIA_LABEL[leader.k]} puxam o volume: ${total(leader.values)} concluídos`;
  const rated = stats.ratingDist.filter(r => r.jogos > 0).reverse();
  const topRating = rated.reduce((b, r, i) => (r.jogos > rated[b].jogos ? i : b), 0);
  const topDiff = stats.difficulty.reduce((b, r, i) => (r.value > stats.difficulty[b].value ? i : b), 0);
  const media = [...stats.mediaComparison].sort((a, b) => b.value - a.value);
  const done = stats.mediaComparison.reduce((a, m) => a + m.value, 0);

  return (
    <Page>
      <PageHead
        title="Estatísticas"
        meta={[
          <><N>{fmt(done)}</N> itens concluídos</>,
          years.length ? <>de <N>{years[0]}</N> a <N>{years[years.length - 1]}</N></> : null,
        ]}
        tabs={<Tabs label="Filtrar estatísticas" value={filter} onChange={setFilter} items={[{ key: 'all', label: 'Tudo' }, { key: 'games', label: 'Jogos' }, { key: 'media', label: 'Mídias' }]} />}
      />

      <Lcd
        items={[
          { value: stats.kpis.games, label: 'Jogos zerados' },
          { value: fmt(stats.kpis.hours), unit: 'h', label: 'Horas de jogo' },
          { value: pad2(stats.kpis.platinums), label: 'Platinas / 100%' },
          { value: stats.kpis.avgRating ? String(stats.kpis.avgRating).replace('.', ',') : '—', label: 'Nota média' },
          { value: stats.kpis.totalMedia, label: 'Total de mídias' },
          { value: pad2(stats.kpis.activeYears), label: 'Anos ativos' },
        ]}
      />

      <Win hot title={multTitle} meta={years.length ? `${years[0]}–${years[years.length - 1]}` : ''} className="sec" i={0}>
        <p className="note">Itens concluídos por ano, cada mídia na própria escala</p>
        {series.length ? (
          <div className="sm swap" key={filter}>
            {series.map(sr => (
              <div key={sr.k}>
                <h3>{MEDIA_LABEL[sr.k]}<b>{total(sr.values)}</b></h3>
                <Mini values={sr.values} />
              </div>
            ))}
          </div>
        ) : <Empty title="Nada concluído ainda" />}
      </Win>

      <div className="cols3">
        <Win title="Notas" meta={stats.kpis.games} i={1}>
          <HBars rows={rated.map(r => ({ label: `Nota ${r.nota}`, value: r.jogos }))} hi={topRating} />
        </Win>
        <Win title="Dificuldade" meta={stats.difficulty.reduce((a, d) => a + d.value, 0)} i={2}>
          <p className="note">Do céu claro (fácil) ao azul profundo (AAA)</p>
          <HBars rows={stats.difficulty.map(d => ({ label: d.name, value: d.value }))} hi={topDiff} />
        </Win>
        <Win paper title="Mídias concluídas" meta={done} i={3}>
          <HBars rows={media.map(m => ({ label: m.name, value: m.value }))} hi={0} />
        </Win>
      </div>

      <div className="cols">
        <Win title="Gêneros mais jogados" meta={`top ${stats.genreTable.length}`} i={4}>
          {stats.genreTable.length ? (
            <table>
              <thead><tr><th>Gênero</th><th className="n">Jogos</th><th className="n">Horas</th><th className="n">Nota média</th></tr></thead>
              <tbody>
                {stats.genreTable.map(g => (
                  <tr key={g.name}><td>{g.name}</td><td className="n dot">{g.games}</td><td className="n dot">{fmt(g.hours)}</td><td className="n dot">{g.rating ? g.rating.toFixed(1).replace('.', ',') : '—'}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <Empty title="Sem gêneros ainda" />}
        </Win>
        <Win title="Plataformas" meta={pad2(stats.platTop.length)} i={5}>
          <HBars rows={stats.platTop.map(p => ({ label: p.name, value: p.value }))} hi={0} />
        </Win>
      </div>

      <Win title="Horas de jogo por ano" meta={`${fmt(stats.kpis.hours)} h`} className="sec" i={6}>
        <VBars data={stats.hoursByYear.map(h => ({ label: h.year, value: h.horas }))} />
      </Win>
    </Page>
  );
}
