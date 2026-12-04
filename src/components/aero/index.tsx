import React, { useRef } from 'react';

/* Componentes da identidade Aero, com a mesma marcação da prévia (classes em src/aero.css). */

type CSSVars = React.CSSProperties & Record<`--${string}`, string | number>;

export function pad2(n: number) {
  return String(Math.max(0, Math.round(n))).padStart(2, '0');
}

export function fmt(n: number) {
  return Math.round(n).toLocaleString('pt-BR');
}

/* ---------- Cabeçalho da página ---------- */
export function PageHead({ title, meta, tabs, actions }: {
  title: React.ReactNode;
  meta?: React.ReactNode[];
  tabs?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="head">
      <div>
        <h1>{title}</h1>
        {meta && meta.length > 0 && (
          <div className="meta">{meta.filter(Boolean).map((m, i) => <span key={i}>{m}</span>)}</div>
        )}
        {tabs}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Número em matriz de pontos (Doto). */
export function N({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <b className={`dot ${className}`}>{children}</b>;
}

/* ---------- Abas chanfradas ---------- */
export function Tabs<T extends string>({ items, value, onChange, label, className = '' }: {
  items: { key: T; label: React.ReactNode }[];
  value: T;
  onChange: (k: T) => void;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  function onKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    onChange(items[n].key);
    ref.current?.querySelectorAll<HTMLButtonElement>('[role=tab]')[n]?.focus();
  }
  return (
    <div ref={ref} className={`tabs ${className}`} role="tablist" aria-label={label}>
      {items.map((t, i) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          tabIndex={value === t.key ? 0 : -1}
          className={`tab ${value === t.key ? 'on' : ''}`}
          onClick={() => onChange(t.key)}
          onKeyDown={e => onKey(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Janela ---------- */
export function Win({ title, meta, hot, paper, tilt, children, className = '', i = 0, pad = true, extra, style }: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  hot?: boolean;
  paper?: boolean;
  tilt?: boolean;
  children?: React.ReactNode;
  className?: string;
  i?: number;
  pad?: boolean;
  extra?: React.ReactNode;
  style?: React.CSSProperties;
}) {
  const cls = ['card', hot && 'hot', paper && 'paper', tilt && 'tilt', className].filter(Boolean).join(' ');
  return (
    <section className={cls} style={{ '--i': i, ...style } as CSSVars}>
      <div className="ct">
        <h2>{title}</h2>
        {meta !== undefined && meta !== null && meta !== '' && <span className="dot">{meta}</span>}
        {extra}
        <div className="wb" aria-hidden="true"><i /><i /><i /></div>
      </div>
      {pad ? <div className="pad">{children}</div> : children}
    </section>
  );
}

/* ---------- Visor LCD ---------- */
export interface LcdItem { value: React.ReactNode; unit?: React.ReactNode; label: React.ReactNode; hint?: React.ReactNode }
export function Lcd({ items, className = '' }: { items: LcdItem[]; className?: string }) {
  return (
    <div className={`lcd ${className}`}>
      {items.map((k, j) => (
        <div className="k" key={j} style={{ '--j': j } as CSSVars}>
          <b>{k.value}{k.unit && <small>{k.unit}</small>}</b>
          <span>{k.label}</span>
          {k.hint && <i>{k.hint}</i>}
        </div>
      ))}
    </div>
  );
}

/* ---------- Barras verticais vazadas (a maior vira cilindro azul) ---------- */
export function VBars({ data, hi, height }: { data: { label: string; value: number }[]; hi?: number; height?: number }) {
  if (!data.length) return <Empty title="Nada por aqui ainda" />;
  const max = Math.max(1, ...data.map(d => d.value));
  const top = hi ?? data.reduce((b, d, i) => (d.value > data[b].value ? i : b), 0);
  return (
    <>
      <div className="vbars" style={height ? { height } : undefined}>
        {data.map((d, b) => (
          <div className={`vb ${b === top ? 'hi' : ''}`} key={d.label} style={{ '--b': b } as CSSVars} title={`${d.label}: ${d.value}`}>
            <em>{d.value}</em>
            <div className={b === top ? '' : 'hatch'} style={{ height: `${(d.value / max) * 82}%` }} />
          </div>
        ))}
      </div>
      <div className="ticks">{data.map(d => <i key={d.label} />)}</div>
      <div className="xl">{data.map(d => <span key={d.label}>{d.label}</span>)}</div>
    </>
  );
}

/* ---------- Barras horizontais ---------- */
export function HBars({ rows, hi = 0 }: { rows: { label: string; value: number; display?: React.ReactNode }[]; hi?: number | null }) {
  if (!rows.length) return <Empty title="Nada por aqui ainda" />;
  const max = Math.max(1, ...rows.map(r => r.value));
  return (
    <div>
      {rows.map((r, b) => (
        <div className={`hb ${b === hi ? 'hi' : ''}`} key={r.label + b} style={{ '--b': b } as CSSVars}>
          <span title={r.label}>{r.label}</span>
          <i className={b === hi ? '' : 'hatch'} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          <b>{r.display ?? r.value}</b>
        </div>
      ))}
    </div>
  );
}

/* ---------- Mini gráficos (pequenos múltiplos) ---------- */
export function Mini({ values, hi }: { values: number[]; hi?: number }) {
  const max = Math.max(1, ...values);
  const top = hi ?? values.length - 1;
  return (
    <div className="mini">
      {values.map((v, b) => (
        <i key={b} className={b === top ? 'last' : 'hatch'} style={{ height: `${Math.max(3, (v / max) * 100)}%`, '--b': b } as CSSVars} />
      ))}
    </div>
  );
}

/* ---------- Caixa 3D de capa (frente, lombada, topo e verso, como um render de box art) ---------- */
const TAG_COLORS: Record<string, [string, string]> = {
  game: ['#1683d8', '#0b62b3'],
  filme: ['#0d2a45', '#08203a'],
  série: ['#1e95e6', '#0b62b3'],
  anime: ['#ffb42e', '#c76f0a'],
  mangá: ['#0b62b3', '#08487f'],
  livro: ['#5cc4f7', '#1683d8'],
};

/** Família da plataforma: cor da faixa, cor do estojo e rótulo curto. Só texto, sem logotipos. */
export interface CaseStyle { band: string; body: string; ink: string; label: string }
export function platformStyle(platform?: string | null): CaseStyle {
  const p = (platform || '').toLowerCase();
  const short = (platform || '').replace(/playstation\s*/i, 'PS').replace(/nintendo\s*/i, '').trim();
  if (/ps\s*5|playstation\s*5/.test(p)) return { band: '#1f4fd1', body: '#0b1f4d', ink: '#fff', label: 'PS5' };
  if (/ps\s*4|playstation\s*4/.test(p)) return { band: '#0b3fa8', body: '#0a1a3f', ink: '#fff', label: 'PS4' };
  if (/ps|playstation|vita|psp/.test(p)) return { band: '#14389a', body: '#0a1736', ink: '#fff', label: short.toUpperCase() || 'PS' };
  if (/switch/.test(p)) return { band: '#e4141f', body: '#a30d16', ink: '#fff', label: 'SWITCH' };
  if (/nintendo|wii|3ds|ds\b|gamecube|n64|snes|nes/.test(p)) return { band: '#d8222a', body: '#8f1218', ink: '#fff', label: short.toUpperCase() || 'NINTENDO' };
  if (/xbox/.test(p)) return { band: '#138a13', body: '#0b4d0b', ink: '#fff', label: short.toUpperCase() || 'XBOX' };
  if (/pc|steam|windows|epic|gog|linux|mac/.test(p)) return { band: '#1b2838', body: '#0e161f', ink: '#c9e4ff', label: 'PC' };
  if (/mobile|android|ios/.test(p)) return { band: '#5cc4f7', body: '#1683d8', ink: '#fff', label: 'MOBILE' };
  return { band: '#1683d8', body: '#0b62b3', ink: '#fff', label: (short || 'GAME').toUpperCase().slice(0, 10) };
}

/** Cor estável a partir do título, para capas sem imagem. */
export function hueOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

export function Box3D({ title, cover, tag = 'game', platform, label, sub, onClick, c = 0 }: {
  title: string;
  cover?: string | null;
  tag?: string;
  platform?: string | null;
  label?: React.ReactNode;
  sub?: React.ReactNode;
  onClick?: () => void;
  c?: number;
}) {
  const isGame = tag.toLowerCase() === 'game';
  const st: CaseStyle = isGame
    ? platformStyle(platform)
    : (() => { const [a, b] = TAG_COLORS[tag.toLowerCase()] ?? TAG_COLORS.game; return { band: a, body: b, ink: '#fff', label: tag.toUpperCase() }; })();
  const h = hueOf(title);
  const art: React.CSSProperties = cover
    ? { backgroundImage: `url("${cover}")` }
    : { background: `radial-gradient(120% 80% at 30% 20%, hsl(${h} 70% 62%), hsl(${(h + 40) % 360} 65% 30%) 70%, hsl(${(h + 60) % 360} 60% 16%))` };
  return (
    <div className="box gcase" style={{ '--c': c, '--band': st.band, '--body': st.body, '--bink': st.ink } as CSSVars}>
      <button type="button" onClick={onClick} aria-label={title} disabled={!onClick}>
        <div className="g3">
          <div className="gf">
            <div className="gband"><b>{st.label}</b></div>
            <div className="gart" style={art}>{!cover && <span>{title}</span>}</div>
            <i className="gwrap" />
          </div>
          <div className="gsp">
            <b>{st.label}</b>
            <span>{title}</span>
          </div>
          <div className="gtop" />
          <div className="gback" style={cover ? { backgroundImage: `url("${cover}")` } : undefined} />
        </div>
      </button>
      <div className="flr" />
      {(label || sub) && (
        <div className="lbl"><span className="truncate">{label}</span>{sub && <span className="dot">{sub}</span>}</div>
      )}
    </div>
  );
}

export function Shelf({ children }: { children: React.ReactNode }) {
  return <div className="shelf">{children}</div>;
}

/* ---------- Capa miniatura (linhas) ---------- */
export function MiniCover({ cover, tag = 'game' }: { cover?: string | null; tag?: string }) {
  const [a, b] = TAG_COLORS[tag.toLowerCase()] ?? TAG_COLORS.game;
  return (
    <div className="mb">
      <div className="mbf" style={cover ? { backgroundImage: `url("${cover}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: `linear-gradient(160deg, ${a}, ${b})` }} />
    </div>
  );
}

/* ---------- Barra de progresso ---------- */
export function Pg({ value, className = '' }: { value: number; className?: string }) {
  return <div className={`pg ${className}`}><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

/* ---------- Estado vazio ---------- */
export function Empty({ title, text, action }: { title: React.ReactNode; text?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="eb">+</div>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="pad" aria-busy="true" aria-label="Carregando" style={{ maxWidth: 520, paddingTop: 40 }}>
      <div className="sk" style={{ width: '70%' }} /><div className="sk" /><div className="sk" style={{ width: '85%' }} /><div className="sk" style={{ width: '55%' }} />
    </div>
  );
}

/* ---------- Chave e segmentado ---------- */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="sw2" onClick={() => onChange(!on)} />;
}

export function Seg<T extends string>({ items, value, onChange, label }: {
  items: { key: T; label: React.ReactNode }[];
  value: T;
  onChange: (k: T) => void;
  label: string;
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {items.map(t => (
        <button key={t.key} type="button" role="radio" aria-checked={value === t.key} className={value === t.key ? 'on' : ''} onClick={() => onChange(t.key)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Página: conteúdo rolável com o respiro da prévia. */
export function Page({ children }: { children: React.ReactNode }) {
  return <div className="aero-page h-full overflow-y-auto"><div className="aero-inner">{children}</div></div>;
}
