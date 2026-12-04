import React, { useEffect, useState } from 'react';
import { PageHead, Win, Empty, Loading, Page, N } from '../components/aero';
import { GAME_GENRES } from '../types';
import { parseTimeToSeconds } from '../lib/utils';

function parseDateSafe(raw: any): Date | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) return d;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (br) { const d2 = new Date(`${br[3]}-${br[2]}-${br[1]}`); if (!Number.isNaN(d2.getTime())) return d2; }
  return null;
}

interface Card {
  title: string;
  value?: string;
  message: string;
}

interface RadarData {
  axes: [string, number][];
  type: string;
  typeText: string;
  total: number;
  profile: Card[];
  suggestions: Card[];
  facts: Card[];
  hasGames: boolean;
}

function build(games: any[], backlog: any[]): RadarData {
  const now = Date.now();
  const monthsAgo = (t: number) => Math.floor((now - t) / (30 * 86400000));
  const total = games.length;

  const genreStat = new Map<string, { count: number; last: number }>();
  const platStat = new Map<string, { count: number; last: number; ratingSum: number; ratingN: number }>();
  const recentGenre = new Map<string, number>();
  const months = new Set<string>();
  const yearCount = new Map<number, number>();
  let aaaCount = 0, ratingSum = 0, ratingN = 0, maxRating = 0, totalSeconds = 0;
  let longest: { name: string; sec: number } | null = null;
  let fastest: { name: string; sec: number } | null = null;

  for (const g of games) {
    const d = parseDateSafe(g.completion_date);
    const t = d ? d.getTime() : 0;
    const ge = String(g.genre || '').trim();
    const pl = String(g.console || '').trim();
    const rating = Number(g.rating) || 0;
    const sec = parseTimeToSeconds(g.play_time);
    totalSeconds += sec;

    if (ge) {
      const s = genreStat.get(ge) || { count: 0, last: 0 };
      s.count++; s.last = Math.max(s.last, t); genreStat.set(ge, s);
      if (t && now - t < 90 * 86400000) recentGenre.set(ge, (recentGenre.get(ge) || 0) + 1);
    }
    if (pl) {
      const s = platStat.get(pl) || { count: 0, last: 0, ratingSum: 0, ratingN: 0 };
      s.count++; s.last = Math.max(s.last, t);
      if (rating > 0) { s.ratingSum += rating; s.ratingN++; }
      platStat.set(pl, s);
    }
    if (d) { months.add(`${d.getFullYear()}-${d.getMonth()}`); yearCount.set(d.getFullYear(), (yearCount.get(d.getFullYear()) || 0) + 1); }
    if (String(g.difficulty || '').toUpperCase() === 'AAA' || String(g.difficulty || '').toUpperCase() === 'AA') aaaCount++;
    if (rating > 0) { ratingSum += rating; ratingN++; maxRating = Math.max(maxRating, rating); }
    if (sec > 0) {
      if (!longest || sec > longest.sec) longest = { name: g.name, sec };
      if (!fastest || sec < fastest.sec) fastest = { name: g.name, sec };
    }
  }

  const favG = [...genreStat.entries()].sort((a, b) => b[1].count - a[1].count)[0];
  const favP = [...platStat.entries()].sort((a, b) => b[1].count - a[1].count)[0];
  const avgRating = ratingN ? ratingSum / ratingN : 0;
  const totalHours = totalSeconds / 3600;
  const avgHours = total ? totalHours / total : 0;
  const pace = months.size ? total / months.size : 0;
  const aaaPct = total ? Math.round((aaaCount / total) * 100) : 0;
  const hours11 = games.filter((g: any) => Number(g.rating) === 11).length;

  const fmtH = (sec: number) => `${Math.round(sec / 3600)}h`;

  // ---------- PERFIL ----------
  const profile: Card[] = [];
  if (favG) profile.push({ title: 'Gênero favorito', value: favG[0], message: `${favG[1].count} jogos (${Math.round(favG[1].count / total * 100)}% do total).` });
  if (favP) profile.push({ title: 'Plataforma da casa', value: favP[0], message: `${favP[1].count} jogos zerados aqui.` });
  if (total > 0) profile.push({ title: 'Perfil de dificuldade', value: `${aaaPct}%`, message: aaaPct >= 40 ? 'Você vive no hard mode — AA/AAA dominam.' : aaaPct >= 15 ? 'Curte um desafio na medida certa.' : 'Prefere uma jornada mais tranquila.' });
  if (ratingN > 0) profile.push({ title: 'Como você avalia', value: avgRating.toFixed(1), message: avgRating >= 8.5 ? 'Coração mole: você é generoso com as notas.' : avgRating >= 6.5 ? 'Crítico equilibrado.' : 'Exigente — difícil te impressionar.' });
  if (total > 0) profile.push({ title: 'Seu ritmo', value: `${pace.toFixed(1)}/mês`, message: `Cerca de ${pace.toFixed(1)} jogos por mês ativo.` });
  if (total > 0) profile.push({ title: 'Tipo de jogador', value: avgHours >= 40 ? 'Maratonista' : avgHours >= 15 ? 'Equilibrado' : 'Direto ao ponto', message: `Média de ${avgHours.toFixed(0)}h por jogo.` });

  // ---------- SUGESTÕES ----------
  const suggestions: Card[] = [];
  const neglP = [...platStat.entries()].filter(([, s]) => s.count >= 2 && s.last > 0).sort((a, b) => a[1].last - b[1].last)[0];
  if (neglP && monthsAgo(neglP[1].last) >= 3) suggestions.push({ title: 'Bate uma saudade?', message: `Faz ${monthsAgo(neglP[1].last)} meses que você não zera nada no ${neglP[0]}. Que tal voltar?` });

  const neglG = [...genreStat.entries()].filter(([, s]) => s.count >= 2 && s.last > 0).sort((a, b) => a[1].last - b[1].last)[0];
  if (neglG && monthsAgo(neglG[1].last) >= 4 && (!favG || neglG[0] !== favG[0])) suggestions.push({ title: 'Resgate um gênero', message: `Seu último ${neglG[0]} foi há ${monthsAgo(neglG[1].last)} meses. Bora revisitar?` });

  const hot = [...recentGenre.entries()].sort((a, b) => b[1] - a[1])[0];
  if (hot && hot[1] >= 2) suggestions.push({ title: 'Sua fase atual', message: `Você tá numa vibe ${hot[0]}: ${hot[1]} zerados nos últimos 3 meses. Aproveite o embalo!` });

  const unexplored = GAME_GENRES.filter(g => !genreStat.has(g));
  if (unexplored.length) suggestions.push({ title: 'Território inexplorado', message: `Você nunca zerou um jogo de ${unexplored[0]}${unexplored[1] ? ` ou ${unexplored[1]}` : ''}. Topa o desafio?` });

  const comeback = [...backlog].filter((b: any) => !b.currently_playing).sort((a: any, b: any) => (Number(b.desire_level) || 0) - (Number(a.desire_level) || 0))[0];
  if (comeback) suggestions.push({ title: 'Tá te esperando', message: `"${comeback.name}" tá no backlog com vontade ${comeback.desire_level || '?'}/5. Hora de começar?` });

  // ---------- CURIOSIDADES ----------
  const facts: Card[] = [];
  if (longest) facts.push({ title: 'Sua maratona', value: fmtH(longest.sec), message: `${longest.name} foi seu jogo mais longo.` });
  if (fastest && (!longest || fastest.name !== longest.name)) facts.push({ title: 'Rapidinho', value: fmtH(fastest.sec), message: `${fastest.name} foi o mais curto que você zerou.` });
  const bestYear = [...yearCount.entries()].sort((a, b) => b[1] - a[1])[0];
  if (bestYear) facts.push({ title: 'Seu melhor ano', value: String(bestYear[0]), message: `${bestYear[1]} jogos zerados — seu recorde anual.` });
  if (hours11 > 0) facts.push({ title: 'Jogos da vida', value: String(hours11), message: `${hours11} ${hours11 === 1 ? 'jogo recebeu' : 'jogos receberam'} sua nota máxima (11).` });
  const bestPlat = [...platStat.entries()].filter(([, s]) => s.ratingN >= 3).map(([k, s]) => ({ k, avg: s.ratingSum / s.ratingN })).sort((a, b) => b.avg - a.avg)[0];
  if (bestPlat) facts.push({ title: 'Plataforma mais querida', value: bestPlat.k, message: `Maior nota média: ${bestPlat.avg.toFixed(1)}/11.` });
  if (totalHours > 24) facts.push({ title: 'Tempo de vida investido', value: `${Math.round(totalHours)}h`, message: `Equivale a cerca de ${Math.round(totalHours / 24)} dias inteiros de jogo.` });

  // ---------- RADAR ----------
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const times = games.map((g: any) => parseDateSafe(g.completion_date)?.getTime() || 0).filter(Boolean);
  const spanMonths = times.length ? Math.max(1, Math.round((Math.max(...times) - Math.min(...times)) / (30 * 86400000)) + 1) : 1;
  const axes: [string, number][] = [
    ['Duração', clamp(avgHours / 50)],
    ['Dificuldade', clamp((aaaPct / 100) * 1.6)],
    ['Variedade', clamp(genreStat.size / Math.max(6, Math.min(GAME_GENRES.length, 14)))],
    ['Constância', clamp(months.size / spanMonths)],
    ['Nota', clamp(avgRating / 11)],
    ['Backlog', clamp(total / Math.max(1, total + backlog.length))],
  ];
  const longGames = avgHours >= 40;
  const type = !total ? 'Jogador em formação' : `${longGames ? 'Maratonista' : avgHours >= 15 ? 'Explorador' : 'Caçador de finais'}${favG ? ` de ${favG[0]}` : ''}`;
  const strong = [...axes].sort((a, b) => b[1] - a[1])[0];
  const weak = [...axes].sort((a, b) => a[1] - b[1])[0];
  const typeText = total
    ? `Média de ${avgHours.toFixed(0)}h por jogo, ${pace.toFixed(1)} jogos por mês ativo. Ponto forte: ${strong[0].toLowerCase()}. Ponto fraco: ${weak[0].toLowerCase()}.`
    : 'Registre alguns jogos e o radar começa a te conhecer.';

  return { axes, type, typeText, total, profile, suggestions, facts, hasGames: total > 0 };
}

function RadarSVG({ axes }: { axes: [string, number][] }) {
  const W = 320, H = 300, cx = 160, cy = 150, R = 104;
  const pt = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / axes.length;
    return [cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r];
  };
  const ring = (r: number) => axes.map((_, i) => pt(i, r).join(',')).join(' ');
  return (
    <svg className="radar" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Radar: ${axes.map(a => `${a[0]} ${Math.round(a[1] * 100)}`).join(', ')}`}>
      {[0.33, 0.66, 1].map(r => <polygon key={r} points={ring(r)} className="rg" />)}
      {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className="rg" />; })}
      <g className="rp" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <polygon points={axes.map((a, i) => pt(i, Math.max(0.04, a[1])).join(',')).join(' ')} className="rf" />
        {axes.map((a, i) => { const [x, y] = pt(i, Math.max(0.04, a[1])); return <circle key={i} cx={x} cy={y} r={4} className="rd" />; })}
      </g>
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1.2);
        return <text key={a[0]} x={x} y={y + 4} textAnchor={Math.abs(x - cx) < 8 ? 'middle' : x < cx ? 'end' : 'start'} className="rl">{a[0]}</text>;
      })}
    </svg>
  );
}

export default function RadarPage() {
  const [data, setData] = useState<RadarData | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    const [games, backlog] = await Promise.all([
      window.api.db.query('SELECT name, completion_date, play_time, rating, console, genre, difficulty, is_gold FROM completed_games'),
      window.api.db.getAll('game_backlog', 'created_at DESC'),
    ]);
    setData(build(games, backlog));
  }

  if (!data) return <Page><Loading /></Page>;
  const ficha = [...data.profile, ...data.facts];

  return (
    <Page>
      <PageHead title="Radar de hábitos" meta={[<>o que seus <N>{data.total}</N> jogos dizem sobre você</>]} />
      {!data.hasGames ? (
        <div style={{ marginTop: 22 }}>
          <Win title="Quem você é" hot>
            <Empty title="Ainda não há jogos zerados para analisar" text="Registre alguns jogos e o radar começa a te conhecer." />
          </Win>
        </div>
      ) : (
        <>
          <div className="cols" style={{ marginTop: 22 }}>
            <Win title="Quem você é" hot i={0}>
              <div className="who">
                <div>
                  <p className="note">Tipo de jogador</p>
                  <h3 className="who-t">{data.type}</h3>
                  <p className="note">{data.typeText}</p>
                </div>
                <RadarSVG axes={data.axes} />
              </div>
            </Win>
            <Win title="Ficha" meta={String(ficha.length).padStart(2, '0')} i={1}>
              <table><tbody>
                {ficha.map(f => (
                  <tr key={f.title} title={f.message}>
                    <td style={{ color: 'var(--faint)' }}>{f.title}</td>
                    <td className={`n ${f.value && /\d/.test(f.value) ? 'dot' : ''}`}>{f.value}</td>
                  </tr>
                ))}
              </tbody></table>
            </Win>
          </div>
          {data.suggestions.length > 0 && (
            <Win title="Sugestões" meta={String(data.suggestions.length).padStart(2, '0')} i={2} className="sec">
              <div className="sug">
                {data.suggestions.map(sg => (
                  <div className="sg" key={sg.title}><b>{sg.title}</b><p>{sg.message}</p></div>
                ))}
              </div>
            </Win>
          )}
        </>
      )}
    </Page>
  );
}
