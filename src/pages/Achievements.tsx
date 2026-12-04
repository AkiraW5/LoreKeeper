import React, { useEffect, useRef, useState } from 'react';
import { Achievement, UserProfile } from '../types';
import { checkAchievements as runAchievementCheck, getLevelFromXp, getAchievementRarity } from '../lib/achievements';
import { PageHead, Tabs, Win, Pg, Page, fmt, N } from '../components/aero';
import { ACH_META, AchCat } from '../components/aero/achMeta';

type Tier = 'b' | 's' | 'g';
type Cat = 'todas' | AchCat;

const TIER_NAME: Record<Tier, string> = { b: 'Bronze', s: 'Prata', g: 'Ouro' };
const TIER_LINE: Record<Tier, string> = { b: '#7a3f17', s: '#6f8497', g: '#a86a04' };
const CAT_TITLE: Record<Cat, string> = {
  todas: 'Todas as conquistas',
  jogos: 'Jogos',
  tempo: 'Tempo de jogo e constância',
  midia: 'Filmes, séries, animes, mangás e livros',
  colecao: 'Séries, missões e backlog',
};
const TABS: { key: Cat; label: string }[] = [
  { key: 'todas', label: 'Todas' },
  { key: 'jogos', label: 'Jogos' },
  { key: 'tempo', label: 'Tempo' },
  { key: 'midia', label: 'Mídia' },
  { key: 'colecao', label: 'Coleção' },
];

const PLATINUM_ID = '__platinum__';

function tierOf(a: Achievement): Tier {
  const r = getAchievementRarity(a);
  return r === 'gold' ? 'g' : r === 'silver' ? 's' : 'b';
}

function metaOf(a: Achievement): [string, string, AchCat] {
  if (a.id === PLATINUM_ID) return ['gem', 'MAX', 'colecao'];
  return ACH_META[a.key] ?? ['medal', '', 'jogos'];
}

/** Medalha: aro de metal pela raridade, disco azul, glifo branco e placa em matriz de pontos. */
function Badge({ a }: { a: Achievement }) {
  const t = a.id === PLATINUM_ID ? 'g' : tierOf(a);
  const [glyph, plate] = metaOf(a);
  const w = Math.max(20, plate.length * 7.2 + 10);
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="29" r="27" fill={`url(#m-${t})`} stroke={TIER_LINE[t]} />
      <circle cx="32" cy="29" r="23.5" fill="none" stroke="#fff" strokeOpacity=".55" />
      <circle cx="32" cy="29" r="20" fill="url(#gl)" stroke="#08487f" />
      <ellipse cx="32" cy="19.5" rx="14" ry="7" fill="#fff" opacity=".32" />
      <use href={`#a-${glyph}`} x="18" y="15" width="28" height="28" />
      {plate && (
        <>
          <rect x={32 - w / 2} y="48" width={w} height="13" rx="6.5" fill="#0d2a45" stroke={`url(#m-${t})`} strokeWidth="1.5" />
          <text x="32" y="57.6" textAnchor="middle" fontFamily="Doto,monospace" fontWeight="900" fontSize="10" fill="#e4f1ff">{plate}</text>
        </>
      )}
    </svg>
  );
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR');
}

export default function AchievementsPage() {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [checking, setChecking] = useState(false);
  const [recent, setRecent] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<Record<string, { current: number; target: number }>>({});
  const [cat, setCat] = useState<Cat>('todas');
  const [sel, setSel] = useState<string | null>(null);
  const [pop, setPop] = useState(0);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadData();
      if (!cancelled) checkAchievements();
    })();
    return () => { cancelled = true; };
  }, []);

  async function loadData() {
    const [achs, prof] = await Promise.all([
      window.api.db.getAll('achievements', 'name ASC'),
      window.api.db.queryOne('SELECT * FROM user_profile WHERE id = 1'),
    ]);
    setAchievements(achs);
    setProfile(prof);
  }

  async function checkAchievements() {
    if (checking) return;
    setChecking(true);
    try {
      const { unlocked, progress } = await runAchievementCheck();
      setProgress(progress);
      await loadData();
      if (unlocked.length > 0) {
        setRecent(new Set(unlocked.map(a => a.id)));
        setSel(unlocked[0].id);
        setTimeout(() => setRecent(new Set()), 1200);
      }
    } catch (error) {
      console.error('Erro ao verificar conquistas:', error);
      await loadData();
    } finally {
      setChecking(false);
    }
  }

  const unlockedCount = achievements.filter(a => a.unlocked_at).length;
  const platinumOn = achievements.length > 0 && unlockedCount === achievements.length;
  const platinum: Achievement = {
    id: PLATINUM_ID, key: PLATINUM_ID, name: 'Platina do LoreKeeper',
    description: 'Desbloquear todas as outras conquistas', icon: '', xp: 0,
    unlocked_at: platinumOn ? achievements.reduce((m, a) => (a.unlocked_at && a.unlocked_at > m ? a.unlocked_at : m), '') : null,
    created_at: '',
  };

  // Ordem da prévia: a sequência do catálogo, agrupada por categoria.
  const order = Object.keys(ACH_META);
  const all = [...achievements].sort((a, b) => {
    const ia = order.indexOf(a.key), ib = order.indexOf(b.key);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.name.localeCompare(b.name);
  });
  const list = [...all.filter(a => cat === 'todas' || metaOf(a)[2] === cat), ...(cat === 'todas' || cat === 'colecao' ? [platinum] : [])];
  const listOn = list.filter(a => a.unlocked_at).length;

  const progOf = (a: Achievement) => {
    if (a.id === PLATINUM_ID) return { current: unlockedCount, target: achievements.length || 1 };
    return progress[a.key];
  };

  const selected = list.find(a => a.id === sel) ?? all.find(a => a.id === sel) ?? list[0];

  const levelInfo = profile ? getLevelFromXp(profile.total_xp) : { level: 1, currentXp: 0, nextLevelXp: 100 };
  const levelPct = Math.round((levelInfo.currentXp / Math.max(1, levelInfo.nextLevelXp)) * 100);

  function pick(a: Achievement) {
    setSel(a.id);
    setPop(p => p + 1);
  }

  function onGridKey(e: React.KeyboardEvent) {
    const btns = Array.from(gridRef.current?.querySelectorAll<HTMLButtonElement>('.ac') ?? []);
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0 || !gridRef.current) return;
    const cols = Math.round(gridRef.current.clientWidth / btns[0].offsetWidth) || 1;
    const m = ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols } as Record<string, number>)[e.key];
    if (!m) return;
    e.preventDefault();
    const n = btns[Math.max(0, Math.min(btns.length - 1, i + m))];
    n.focus();
    n.click();
  }

  const det = selected;
  const detOn = !!det?.unlocked_at;
  const detProg = det ? progOf(det) : undefined;
  const detTier: Tier = det ? (det.id === PLATINUM_ID ? 'g' : tierOf(det)) : 'b';

  return (
    <Page>
      <PageHead
        title="Conquistas"
        meta={[
          <><N>{unlockedCount}</N> de <N>{achievements.length}</N> desbloqueadas</>,
          <>nível <N>{levelInfo.level}</N></>,
        ]}
        tabs={<Tabs items={TABS} value={cat} onChange={setCat} label="Categoria de conquista" />}
        actions={
          <div className="flex flex-col items-end gap-2">
            <div className="legend"><span><i className="lg b" />Bronze</span><span><i className="lg s" />Prata</span><span><i className="lg g" />Ouro</span></div>
            <button className="btn-secondary" onClick={checkAchievements} disabled={checking}>
              {checking ? 'Verificando…' : 'Verificar conquistas'}
            </button>
          </div>
        }
      />

      <div className="lcd lvl">
        <div className="k" style={{ '--j': 0 } as React.CSSProperties}><b>{levelInfo.level}</b><span>Nível</span></div>
        <div className="k" style={{ '--j': 1 } as React.CSSProperties}>
          <b>{fmt(levelInfo.currentXp)}<small>/{fmt(levelInfo.nextLevelXp)}</small></b>
          <span>XP até o próximo nível</span>
          <span className="xpbar"><u style={{ width: `${levelPct}%` }} /></span>
        </div>
        <div className="k" style={{ '--j': 2 } as React.CSSProperties}>
          <b>{unlockedCount}<small>/{achievements.length}</small></b>
          <span>Conquistas desbloqueadas</span>
        </div>
      </div>

      <div className="cols ach-cols">
        <Win title={CAT_TITLE[cat]} meta={`${listOn}/${list.length}`}>
          <div className="ach" role="listbox" aria-label="Conquistas" ref={gridRef} onKeyDown={onGridKey}>
            {list.map((a, ix) => {
              const on = !!a.unlocked_at;
              const p = progOf(a);
              const pct = p && p.target > 0 ? (Math.min(p.current, p.target) / p.target) * 100 : 0;
              return (
                <button
                  key={a.id}
                  className={`ac${on ? '' : ' lock'}${recent.has(a.id) ? ' unl' : ''}`}
                  role="option"
                  aria-selected={det?.id === a.id}
                  style={{ '--k': ix } as React.CSSProperties}
                  aria-label={`${a.name}, ${on ? 'desbloqueada' : p ? `bloqueada, ${Math.min(p.current, p.target)} de ${p.target}` : 'bloqueada'}`}
                  onClick={() => pick(a)}
                >
                  <span className="bd"><Badge a={a} /></span>
                  <b>{a.name}</b>
                  {!on && p && <Pg value={pct} />}
                </button>
              );
            })}
          </div>
        </Win>

        {det && (
          <Win title="Selecionada" meta={det.id === PLATINUM_ID ? 'MAX' : `+${det.xp} XP`} hot className="det-card" i={1}>
            <div key={`${det.id}-${pop}`} className={`det${detOn ? '' : ' lock'}${pop ? ' pop' : ''}${recent.has(det.id) ? ' unl' : ''}`} aria-live="polite">
              <Badge a={det} />
              <h3>{det.name}</h3>
              <p>{det.description}</p>
              <dl>
                <dt>Raridade</dt><dd>{det.id === PLATINUM_ID ? 'Platina' : TIER_NAME[detTier]}</dd>
                {det.id !== PLATINUM_ID && <><dt>Recompensa</dt><dd><N>{det.xp}</N> XP</dd></>}
                <dt>{detOn ? 'Desbloqueada' : 'Progresso'}</dt>
                <dd>
                  {detOn
                    ? <N>{formatDate(det.unlocked_at!)}</N>
                    : detProg
                      ? <N>{fmt(Math.min(detProg.current, detProg.target))}/{fmt(detProg.target)}</N>
                      : '—'}
                </dd>
              </dl>
              {!detOn && detProg && detProg.target > 0 && (
                <Pg value={(Math.min(detProg.current, detProg.target) / detProg.target) * 100} />
              )}
            </div>
          </Win>
        )}
      </div>
    </Page>
  );
}
