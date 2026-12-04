import React, { useEffect, useMemo, useState } from 'react';
import { PageHead, Win, Pg, Page, N } from '../components/aero';
import { AnnualChallenge } from '../types';
import { generateId, parseTimeToSeconds } from '../lib/utils';

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

type ChallengeType = 'volume' | 'time' | 'variety' | 'quality';

const TYPE_META: Record<ChallengeType, { label: string; desc: string }> = {
  volume: { label: 'Volume', desc: 'Quantidade concluída no ano' },
  time: { label: 'Tempo e esforço', desc: 'Horas e páginas acumuladas' },
  variety: { label: 'Variedade', desc: 'Saia da zona de conforto' },
  quality: { label: 'Para os hardcore', desc: 'Qualidade e desafio' },
};

interface ChallengeDef {
  key: string; type: ChallengeType; emoji: string; label: string; unit: string;
  metric: string; def: number; scale: boolean; project: boolean; gauge?: boolean;
}

const CATALOG: ChallengeDef[] = [
  { key: 'vol_games', type: 'volume', emoji: '🎮', label: 'Zerar jogos', unit: 'jogos', metric: 'games', def: 12, scale: true, project: true },
  { key: 'vol_movies', type: 'volume', emoji: '🎬', label: 'Assistir filmes', unit: 'filmes', metric: 'movies', def: 12, scale: true, project: true },
  { key: 'vol_books', type: 'volume', emoji: '📚', label: 'Ler livros', unit: 'livros', metric: 'books', def: 6, scale: true, project: true },
  { key: 'vol_shows', type: 'volume', emoji: '📺', label: 'Concluir séries', unit: 'séries', metric: 'shows', def: 6, scale: true, project: true },
  { key: 'vol_anime', type: 'volume', emoji: '🍥', label: 'Concluir animes', unit: 'animes', metric: 'anime', def: 8, scale: true, project: true },
  { key: 'time_hours', type: 'time', emoji: '⏱️', label: 'Horas de jogo', unit: 'h', metric: 'hours', def: 200, scale: true, project: true },
  { key: 'time_pages', type: 'time', emoji: '📖', label: 'Páginas lidas', unit: 'págs', metric: 'pages', def: 2000, scale: true, project: true },
  { key: 'var_genres', type: 'variety', emoji: '🎨', label: 'Gêneros de jogos diferentes', unit: 'gêneros', metric: 'genres', def: 8, scale: false, project: false },
  { key: 'var_platforms', type: 'variety', emoji: '🕹️', label: 'Plataformas diferentes', unit: 'plat.', metric: 'platforms', def: 5, scale: false, project: false },
  { key: 'var_media', type: 'variety', emoji: '🧬', label: 'Mídias diferentes', unit: 'mídias', metric: 'mediaVariety', def: 6, scale: false, project: false },
  { key: 'qual_aaa', type: 'quality', emoji: '💀', label: 'Jogos AAA zerados', unit: 'jogos', metric: 'aaa', def: 5, scale: true, project: false },
  { key: 'qual_plat', type: 'quality', emoji: '🏆', label: 'Platinas / 100%', unit: 'platinas', metric: 'plat', def: 5, scale: true, project: false },
  { key: 'qual_marathon', type: 'quality', emoji: '🎞️', label: 'Séries/animes maratonados', unit: 'maratonas', metric: 'marathon', def: 5, scale: true, project: false },
  { key: 'qual_avg', type: 'quality', emoji: '⭐', label: 'Nota média dos jogos', unit: '/11', metric: 'avg', def: 8, scale: false, project: false, gauge: true },
];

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

type Metrics = Record<string, number>;

function computeMetrics(year: number, data: any): Metrics {
  const g = data.games.filter((x: any) => yearOf(x.completion_date) === year);
  const mv = data.movies.filter((x: any) => yearOf(x.watch_date) === year);
  const sh = data.shows.filter((x: any) => x.status === 'Concluído' && yearOf(x.end_date) === year);
  const an = data.anime.filter((x: any) => x.status === 'Concluído' && yearOf(x.end_date) === year);
  const mg = data.manga.filter((x: any) => x.status === 'Concluído' && yearOf(x.end_date) === year);
  const bk = data.books.filter((x: any) => x.status === 'Concluído' && yearOf(x.end_date) === year);
  const hours = g.reduce((s: number, x: any) => s + parseTimeToSeconds(x.play_time), 0) / 3600;
  const pages = bk.reduce((s: number, x: any) => s + (Number(x.total_pages) || 0), 0);
  const ratings = g.map((x: any) => Number(x.rating) || 0).filter((n: number) => n > 0);
  const avg = ratings.length ? ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length : 0;
  return {
    games: g.length, movies: mv.length, shows: sh.length, anime: an.length, manga: mg.length, books: bk.length,
    hours: Math.round(hours), pages,
    aaa: g.filter((x: any) => String(x.difficulty || '').toUpperCase() === 'AAA').length,
    plat: g.filter((x: any) => !!x.is_gold).length,
    avg: Math.round(avg * 10) / 10,
    genres: new Set(g.map((x: any) => String(x.genre || '').trim()).filter(Boolean)).size,
    platforms: new Set(g.map((x: any) => String(x.console || '').trim()).filter(Boolean)).size,
    marathon: sh.length + an.length,
    mediaVariety: [g.length, mv.length, sh.length, an.length, mg.length, bk.length].filter((n: number) => n >= 1).length,
  };
}

export default function ChallengePage() {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<any | null>(null);
  const [overrides, setOverrides] = useState<Record<string, AnnualChallenge>>({});
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<string, number>>({});

  useEffect(() => { loadData(); }, [year]);

  async function loadData() {
    const db = window.api.db;
    const [games, movies, shows, anime, manga, books, challenges] = await Promise.all([
      db.query('SELECT completion_date, play_time, rating, console, genre, difficulty, is_gold FROM completed_games'),
      db.query('SELECT watch_date FROM movies'),
      db.query('SELECT status, end_date FROM tv_shows'),
      db.query('SELECT status, end_date FROM animes'),
      db.query('SELECT status, end_date FROM manga'),
      db.query('SELECT status, end_date, total_pages FROM books'),
      db.query('SELECT * FROM annual_challenges WHERE year = ?', [year]),
    ]);
    const ov: Record<string, AnnualChallenge> = {};
    for (const ch of challenges as AnnualChallenge[]) ov[ch.category] = ch;
    setData({ games, movies, shows, anime, manga, books });
    setOverrides(ov);
  }

  const metrics = useMemo(() => data ? computeMetrics(year, data) : null, [data, year]);
  const prevMetrics = useMemo(() => data ? computeMetrics(year - 1, data) : null, [data, year]);

  function autoTarget(ch: ChallengeDef): number {
    if (ch.gauge) return ch.def;
    const prev = prevMetrics?.[ch.metric] || 0;
    if (ch.scale && prev > 0) {
      const round = (ch.metric === 'pages' || ch.metric === 'hours') ? 10 : 1;
      return Math.max(ch.def, Math.ceil((prev * 1.1) / round) * round);
    }
    return ch.def;
  }
  function effectiveTarget(ch: ChallengeDef): number {
    const ov = overrides[ch.key];
    return ov ? ov.target : autoTarget(ch);
  }

  function startEdit() {
    const d: Record<string, number> = {};
    for (const ch of CATALOG) d[ch.key] = effectiveTarget(ch);
    setDraft(d); setEditing(true);
  }
  async function saveTargets() {
    const now = new Date().toISOString();
    for (const ch of CATALOG) {
      const value = Math.max(0, Math.floor(draft[ch.key] || 0));
      const ex = overrides[ch.key];
      if (ex) await window.api.db.update('annual_challenges', ex.id, { target: value, updated_at: now });
      else await window.api.db.insert('annual_challenges', { id: generateId(), year, category: ch.key, target: value, created_at: now, updated_at: now });
    }
    setEditing(false); loadData();
  }

  function paceLabel(ch: ChallengeDef, current: number, target: number) {
    if (target <= 0) return { text: 'sem meta', cls: 'nohave' };
    if (current >= target) return { text: 'concluído', cls: 'have' };
    if (year < currentYear) return { text: `faltaram ${Math.round(target - current)}`, cls: 'nohave' };
    if (year > currentYear) return { text: 'meta futura', cls: 'nohave' };
    const start = new Date(year, 0, 1).getTime();
    const now = Date.now();
    const daysElapsed = Math.max(1, Math.floor((now - start) / 86400000));
    if (ch.project && current > 0) {
      const daysNeeded = target / (current / daysElapsed);
      const daysInYear = ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
      if (daysNeeded <= daysInYear) {
        const d = new Date(start + daysNeeded * 86400000);
        return { text: `no ritmo: fecha em ${MONTHS_SHORT[d.getMonth()]}`, cls: 'have' };
      }
      return { text: 'fora do ritmo', cls: 'warn' };
    }
    const frac = (now - start) / (new Date(year + 1, 0, 1).getTime() - start);
    const diff = current - target * frac;
    if (diff >= 0.5) return { text: 'à frente', cls: 'have' };
    if (diff <= -0.5) return { text: 'atrás do ritmo', cls: 'warn' };
    return { text: 'no ritmo', cls: 'have' };
  }

  const years = Array.from({ length: 6 }, (_, i) => currentYear - i);

  const summary = useMemo(() => {
    if (!metrics) return { done: 0, total: 0, pct: 0 };
    let done = 0, total = 0;
    for (const ch of CATALOG) {
      const t = effectiveTarget(ch);
      if (t <= 0) continue;
      total++;
      if ((metrics[ch.metric] || 0) >= t) done++;
    }
    return { done, total, pct: total > 0 ? (done / total) * 100 : 0 };
  }, [metrics, overrides, prevMetrics]);

  const daysLeft = Math.max(0, Math.ceil((new Date(currentYear, 11, 31).getTime() - Date.now()) / 864e5));
  const fmtN = (v: number, gauge?: boolean) => (gauge ? v.toFixed(1).replace('.', ',') : Math.round(v).toLocaleString('pt-BR'));

  return (
    <Page>
      <PageHead
        title="Desafio anual"
        meta={[
          <><N>{summary.done}</N> de <N>{summary.total}</N> desafios concluídos</>,
          year === currentYear ? <>faltam <N>{daysLeft}</N> dias para {currentYear + 1}</> : <>ano de <N>{year}</N></>,
        ]}
        actions={<>
          <select value={year} onChange={e => setYear(parseInt(e.target.value))} className="inp" style={{ width: 'auto' }} aria-label="Ano">
            {years.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          {editing
            ? <button onClick={saveTargets} className="btn">Salvar metas</button>
            : <button onClick={startEdit} className="btn ghost" aria-pressed={false}>Ajustar metas</button>}
        </>}
      />

      <div style={{ marginTop: 22 }}>
        <Win title={`Quadro de ${year}`} meta={`${Math.round(summary.pct)}%`} className={editing ? 'editing' : ''}>
          <p className="note">Metas automáticas pelo seu histórico. Use “Ajustar metas” para mudar.</p>
          {(Object.keys(TYPE_META) as ChallengeType[]).map(type => {
            const meta = TYPE_META[type];
            const list = CATALOG.filter(c => c.type === type);
            return (
              <div className="dg" key={type}>
                <h3>{meta.label} <span>{meta.desc}</span></h3>
                <div className="dts">
                  {list.map(ch => {
                    const current = metrics?.[ch.metric] ?? 0;
                    const target = effectiveTarget(ch);
                    const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
                    const done = target > 0 && current >= target;
                    const pace = paceLabel(ch, current, target);
                    return (
                      <div key={ch.key} className={`dt ${done ? 'ok' : ''}`}>
                        <span className="dl">{ch.label}</span>
                        {editing ? (
                          <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
                            <b className="dot" style={{ fontSize: 20, color: 'var(--acc-d)' }}>{fmtN(current, ch.gauge)}</b>
                            <span className="note" style={{ margin: 0 }}>/</span>
                            <input type="number" min={0} value={draft[ch.key] ?? 0}
                              onChange={e => setDraft(d => ({ ...d, [ch.key]: parseInt(e.target.value) || 0 }))}
                              className="inp" style={{ width: 90, padding: '4px 10px' }} aria-label={`Meta de ${ch.label}`} />
                            <span className="note" style={{ margin: 0 }}>{ch.unit}</span>
                          </div>
                        ) : (
                          <b className="dot">{fmtN(current, ch.gauge)}<small>/{target ? fmtN(target, ch.gauge) : '—'} {ch.unit}</small></b>
                        )}
                        <Pg value={pct} />
                        <span className={`pace ${pace.cls}`}>{pace.text}</span>
                        {done && !editing && <span className="stamp">✱ feito</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </Win>
      </div>
    </Page>
  );
}
