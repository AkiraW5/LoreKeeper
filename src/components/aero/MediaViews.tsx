import React, { useRef } from 'react';
import { hueOf } from './index';

/** Item mínimo que as estantes desenham. */
export interface ViewItem {
  id: string;
  title: string;
  cover?: string | null;
  status: string;
  sub?: string;
  meta?: string;
  size?: number;
  progress?: number;
  rating?: number | null;
  year?: number;
}

type CSSVars = React.CSSProperties & Record<`--${string}`, string | number>;

/* Tecidos de encadernação para lombadas sem capa. */
const CLOTH = ['#173a5e', '#7a2430', '#1f5a4c', '#a8772a', '#2e2c52', '#d9cdb0', '#2f6a8f', '#5b3b24', '#0f4c75', '#6f7682', '#3b5d2a', '#8a3d17'];
const LIGHT_CLOTH = new Set(['#d9cdb0']);

/* ---------- Estante de biblioteca: lombadas em prateleiras ---------- */
export function Bookcase({ items, onOpen, manga = false, activeStatus }: {
  items: ViewItem[];
  onOpen: (id: string) => void;
  manga?: boolean;
  activeStatus: string;
}) {
  return (
    <div className={`bookcase${manga ? ' manga' : ''}`}>
      {items.map((it, i) => {
        const h = hueOf(it.title);
        const pages = it.size || 0;
        const w = manga ? 30 : pages ? Math.round(Math.min(48, Math.max(18, 14 + pages / 22))) : 20 + (h % 16);
        const ht = manga ? 172 : 148 + (h % 44);
        const cloth = CLOTH[h % CLOTH.length];
        const light = !it.cover && LIGHT_CLOTH.has(cloth);
        const style: CSSVars = {
          '--w': `${w}px`,
          '--h': `${ht}px`,
          '--cloth': cloth,
          '--k': Math.min(i, 30),
          ...(it.cover ? { '--cov': `url("${it.cover}")` } : {}),
        };
        const reading = it.status === activeStatus;
        const cls = ['spine', it.cover ? 'has-cov' : '', light ? 'light' : '', reading ? 'reading' : '', it.status === 'Dropado' ? 'dropped' : '', it.status === 'Planejado' ? 'planned' : ''].filter(Boolean).join(' ');
        return (
          <div className="slot" key={it.id}>
            <button type="button" className={cls} style={style} onClick={() => onOpen(it.id)} aria-label={`${it.title}${it.sub ? `, ${it.sub}` : ''}, ${it.status.toLowerCase()}`} title={it.title}>
              <i className="band t" />
              <span className="st">{it.title}</span>
              {it.sub && !manga && <span className="sa">{it.sub}</span>}
              {manga && /^vol\. \d+/.test(it.meta || '') && <span className="sv">{/^vol\. (\d+)/.exec(it.meta!)![1]}</span>}
              <i className="band b" />
              {reading && it.progress !== undefined && <i className="sp-pg" style={{ height: `${Math.round(Math.max(0, Math.min(1, it.progress)) * 100)}%` }} />}
              {reading && <i className="ribbon" aria-hidden="true" />}
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Locadora: fileiras de estojos com etiqueta ---------- */
export function RentalCase({ it, onOpen, activeStatus }: { it: ViewItem; onOpen: (id: string) => void; activeStatus: string }) {
  const h = hueOf(it.title);
  const now = new Date().getFullYear();
  const art: React.CSSProperties = it.cover
    ? { backgroundImage: `url("${it.cover}")` }
    : { background: `radial-gradient(120% 90% at 30% 15%, hsl(${h} 65% 58%), hsl(${(h + 35) % 360} 60% 26%) 68%, hsl(${(h + 60) % 360} 55% 12%))` };
  const sticker = it.rating ? it.rating.toFixed(1).replace('.', ',').replace(',0', '') : it.year && it.year >= now - 1 ? 'NOVO' : '';
  const watching = it.status === activeStatus;
  return (
    <div className="rent">
      <button type="button" onClick={() => onOpen(it.id)} aria-label={`${it.title}, ${it.status.toLowerCase()}`}>
        <div className="rcase">
          <div className="rart" style={art}>{!it.cover && <span>{it.title}</span>}</div>
          <i className="rgloss" />
          <span className="rbar"><i className="bc" aria-hidden="true" /><b>{it.meta || it.status}</b></span>
          {sticker && <span className={`rstk${it.rating ? '' : ' new'}`}>{it.rating ? <><small>nota</small>{sticker}</> : sticker}</span>}
          {watching && it.progress !== undefined && <span className="rpg"><i style={{ width: `${Math.round(Math.max(0, Math.min(1, it.progress)) * 100)}%` }} /></span>}
        </div>
      </button>
      <div className="rlbl"><b>{it.title}</b>{it.sub && <span>{it.sub}</span>}</div>
    </div>
  );
}

export function RentalRow({ title, items, onOpen, activeStatus }: { title: string; items: ViewItem[]; onOpen: (id: string) => void; activeStatus: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <section className="rrow">
      <header>
        <h3>{title}</h3>
        <span className="dot">{String(items.length).padStart(2, '0')}</span>
        <span className="rnav">
          <button type="button" className="icon-btn" onClick={() => scroll(-1)} aria-label={`Rolar ${title} para trás`}>‹</button>
          <button type="button" className="icon-btn" onClick={() => scroll(1)} aria-label={`Rolar ${title} para frente`}>›</button>
        </span>
      </header>
      <div className="rtrack" ref={ref}>
        {items.map(it => <RentalCase key={it.id} it={it} onOpen={onOpen} activeStatus={activeStatus} />)}
      </div>
    </section>
  );
}
