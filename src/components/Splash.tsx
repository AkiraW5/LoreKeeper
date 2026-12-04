import React, { useCallback, useEffect, useRef, useState } from 'react';
import AppMark from './AppMark';
import { isSplashEnabled, prefersReducedMotion } from '../lib/theme';

const CELLS = 16;
const SEEN_KEY = 'lk-splash';

function shouldShow() {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false;
  } catch { /* sem armazenamento */ }
  return isSplashEnabled();
}

/**
 * Tela de abertura: o ícone salta, o nome sobe letra a letra e um visor LCD enche
 * enquanto mostra o que há no arquivo. No fim, o ícone voa até a marca da barra lateral.
 * Aparece uma vez por sessão; clique, Enter ou Esc pulam.
 */
export default function Splash({ onDone }: { onDone?: () => void }) {
  const [visible, setVisible] = useState(shouldShow);
  const [filled, setFilled] = useState(0);
  const [status, setStatus] = useState('Abrindo o arquivo');
  const [leaving, setLeaving] = useState(false);
  const iconRef = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    timers.current.forEach(clearTimeout);
    setFilled(CELLS);
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch { /* sem armazenamento */ }
    const close = () => { setVisible(false); onDone?.(); };
    const icon = iconRef.current;
    const mark = document.getElementById('lk-mark');
    setLeaving(true);
    if (prefersReducedMotion() || !icon || !mark) { setTimeout(close, 200); return; }
    const a = icon.getBoundingClientRect();
    const b = mark.getBoundingClientRect();
    mark.style.visibility = 'hidden';
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    icon
      .animate(
        [{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${b.width / a.width})` }],
        { duration: 640, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' },
      )
      .finished.catch(() => undefined)
      .then(() => {
        mark.style.visibility = '';
        mark.animate([{ transform: 'scale(.7)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
        close();
      });
  }, [onDone]);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const msgs = ['Abrindo o arquivo'];
    const t = timers.current;
    // Contagens reais do arquivo para o visor
    Promise.all([
      window.api.db.query('SELECT COUNT(*) AS n FROM completed_games'),
      window.api.db.query('SELECT COUNT(*) AS n FROM movies'),
      window.api.db.query("SELECT COUNT(*) AS n FROM achievements WHERE unlocked_at IS NOT NULL"),
    ])
      .then(([g, m, a]) => {
        if (!alive) return;
        const n = (r: any[]) => Number(r?.[0]?.n) || 0;
        msgs.push(`${n(g)} jogos zerados`, `${n(m)} filmes`, `${n(a)} conquistas`);
      })
      .catch(() => undefined);
    const reduced = prefersReducedMotion();
    if (reduced) {
      t.push(setTimeout(finish, 700));
    } else {
      for (let i = 0; i < CELLS; i++) {
        t.push(setTimeout(() => {
          setFilled(i + 1);
          if (i % 4 === 3) setStatus(msgs[Math.min(msgs.length - 1, (i + 1) / 4)] ?? 'Tudo no lugar');
        }, 640 + i * 85));
      }
      t.push(setTimeout(() => setStatus('Tudo no lugar'), 640 + CELLS * 85));
      t.push(setTimeout(finish, 640 + CELLS * 85 + 320));
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); }
    };
    window.addEventListener('keydown', onKey);
    return () => { alive = false; window.removeEventListener('keydown', onKey); };
  }, [visible, finish]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Abrindo o LoreKeeper"
      onClick={finish}
      className={`lk-splash fixed inset-0 z-[100] grid place-items-center cursor-pointer ${leaving ? 'is-leaving' : ''}`}
    >
      <div className="relative flex flex-col items-center gap-3.5 text-center">
        <div ref={iconRef} className="lk-splash-icon relative w-[136px] h-[136px]">
          <AppMark size={136} />
        </div>
        <h2 className="lk-splash-name flex text-[42px] font-extrabold leading-none mt-1.5 text-[var(--lk-title)]" aria-label="LoreKeeper">
          {'LoreKeeper'.split('').map((c, i) => (
            <span key={i} aria-hidden="true" style={{ animationDelay: `${300 + i * 34}ms` }}>{c}</span>
          ))}
        </h2>
        <div className="lk-splash-fade lk-lcd grid gap-[3px] p-1" style={{ gridTemplateColumns: `repeat(${CELLS}, 11px)` }} aria-hidden="true">
          {Array.from({ length: CELLS }, (_, i) => (
            <i key={i} className={`h-3 rounded-[2px] ${i < filled ? 'bg-[var(--lk-lcd-ink)] shadow-[0_0_6px_var(--lk-lcd-ink)]' : 'bg-[var(--lk-lcd-ink)] opacity-10'}`} />
          ))}
        </div>
        <p className="lk-splash-fade font-dot text-[15px] text-accent-400 min-h-[1.5em]" aria-live="polite">{status}</p>
        <small className="lk-splash-fade text-xs text-dark-400">clique ou Esc para pular</small>
      </div>
    </div>
  );
}
