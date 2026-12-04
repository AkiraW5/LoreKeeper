import React, { useState } from 'react';
import { PageHead, Tabs, Win, Lcd, Box3D, Shelf, Empty, Mini, N, pad2 } from './index';
import DetailDialog from './DetailDialog';
import type { OpenerMedia } from './MediaOpener';
import { Bookcase, RentalRow, RentalCase } from './MediaViews';

export interface ShelfEntry<T> {
  id: string;
  title: string;
  cover?: string | null;
  status: string;
  /** data de conclusão (ou de quando assistiu) */
  date?: string | null;
  rating?: number | null;
  rows: [string, React.ReactNode][];
  raw: T;
  sub?: string;
  meta?: string;
  size?: number;
  progress?: number;
  year?: number;
}

const OPENER_BY_TAG: Record<string, OpenerMedia> = { filme: 'vhs', série: 'vhs', anime: 'disc', livro: 'book', mangá: 'manga' };

const ROW_TITLES: Record<string, string> = {
  Concluído: 'Já vistos',
  Planejado: 'Para pegar depois',
  Pausado: 'Pausados',
  Dropado: 'Devolvidos sem terminar',
};

const MONTHS = ['jan', '', '', 'abr', '', '', 'jul', '', '', 'out', '', 'dez'];

function parseDate(raw?: string | null): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) return d;
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(raw.trim());
  if (br) { const d2 = new Date(`${br[3]}-${br[2]}-${br[1]}`); if (!Number.isNaN(d2.getTime())) return d2; }
  return null;
}

function ddmm(raw?: string | null) {
  const d = parseDate(raw);
  return d ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}` : '';
}

/* Página de mídia no formato da prévia: estante de caixas + janela "Este ano". */
export default function MediaShelf<T>({
  display = 'boxes', title, tag, doneLabel, activeStatus, statusList, entries, search, onSearch, status, onStatus, onAdd, onEdit, onDelete, extraActions,
}: {
  display?: 'boxes' | 'books' | 'rental';
  title: string;
  tag: string;
  doneLabel: string;
  activeStatus: string;
  statusList: string[];
  entries: ShelfEntry<T>[];
  search: string;
  onSearch: (s: string) => void;
  status: string;
  onStatus: (s: string) => void;
  onAdd: () => void;
  onEdit: (raw: T) => void;
  onDelete: (raw: T) => void;
  extraActions?: React.ReactNode;
}) {
  const [detail, setDetail] = useState<ShelfEntry<T> | null>(null);
  const year = new Date().getFullYear();
  const all = entries;
  const shown = all.filter(e => (!status || e.status === status) && e.title.toLowerCase().includes(search.toLowerCase()));
  const doneThisYear = all.filter(e => e.status === 'Concluído' && parseDate(e.date)?.getFullYear() === year);
  const perMonth = Array.from({ length: 12 }, (_, m) => doneThisYear.filter(e => parseDate(e.date)?.getMonth() === m).length);
  const rated = all.filter(e => (e.rating ?? 0) > 0);
  const avg = rated.length ? rated.reduce((a, e) => a + (e.rating || 0), 0) / rated.length : 0;
  const activeNow = all.filter(e => e.status === activeStatus).length;

  return (
    <>
      <PageHead
        title={title}
        meta={[
          <><N>{all.length}</N> no arquivo</>,
          <><N>{pad2(activeNow)}</N> {activeStatus.toLowerCase()} agora</>,
        ]}
        tabs={
          <Tabs
            label="Status"
            value={status}
            onChange={onStatus}
            items={[{ key: '', label: 'Todos' }, ...statusList.map(s => ({ key: s, label: s }))]}
          />
        }
        actions={<>{extraActions}<button onClick={onAdd} className="btn">Adicionar</button></>}
      />

      <div className="cols" style={{ marginTop: 22 }}>
        <Win title={display === 'rental' ? 'Locadora' : 'Estante'} meta={`${shown.length} de ${all.length}`} i={0}>
          <div className="tool"><input className="inp" type="search" value={search} onChange={e => onSearch(e.target.value)} placeholder={`Buscar em ${title.toLowerCase()}...`} aria-label={`Buscar em ${title}`} style={{ maxWidth: 320 }} /></div>
          {shown.length ? (
            display === 'books' ? (
              <Bookcase items={shown} manga={tag.toLowerCase() === 'mangá'} activeStatus={activeStatus} onOpen={id => setDetail(shown.find(e => e.id === id) || null)} />
            ) : display === 'rental' ? (
              status ? (
                <div className="rgrid">{shown.map(e => <RentalCase key={e.id} it={e} activeStatus={activeStatus} onOpen={() => setDetail(e)} />)}</div>
              ) : (
                <div className="rrows">
                  {[activeStatus, ...statusList.filter(s => s !== activeStatus)].map(st => {
                    const row = shown.filter(e => e.status === st);
                    if (!row.length) return null;
                    const t = st === activeStatus ? `Continuar ${activeStatus === 'Lendo' ? 'lendo' : 'assistindo'}` : ROW_TITLES[st] || st;
                    return <RentalRow key={st} title={t} items={row} activeStatus={activeStatus} onOpen={id => setDetail(row.find(e => e.id === id) || null)} />;
                  })}
                </div>
              )
            ) : (
            <Shelf>
              {shown.map((e, c) => (
                <Box3D
                  key={e.id}
                  c={Math.min(c, 12)}
                  title={e.title}
                  cover={e.cover}
                  tag={tag}
                  label={e.title}
                  sub={e.status === 'Concluído' ? ddmm(e.date) || 'concluído' : e.status.toLowerCase()}
                  onClick={() => setDetail(e)}
                />
              ))}
            </Shelf>
            )
          ) : (
            <Empty
              title={all.length ? 'Nada aqui' : 'Sua estante ainda está vazia'}
              text={all.length ? 'Nenhum item com esse status ou nome.' : `Adicione o primeiro item e ele aparece aqui como uma caixa.`}
              action={!all.length && <button className="btn" onClick={onAdd}>Adicionar</button>}
            />
          )}
        </Win>
        <Win title="Este ano" meta={String(year)} i={1}>
          <Lcd
            className="mini3"
            items={[
              { value: doneThisYear.length, label: doneLabel },
              { value: avg ? avg.toFixed(1).replace('.', ',') : '—', label: 'nota média' },
            ]}
          />
          <p className="note">Concluídos por mês</p>
          <Mini values={perMonth} hi={new Date().getMonth()} />
          <div className="xl">{MONTHS.map((m, i) => <span key={i}>{m}</span>)}</div>
        </Win>
      </div>

      <DetailDialog
        open={!!detail}
        kind={tag}
        media={OPENER_BY_TAG[tag.toLowerCase()] ?? 'book'}
        extra={detail?.status}
        title={detail?.title || ''}
        cover={detail?.cover}
        rows={detail?.rows || []}
        onClose={() => setDetail(null)}
        onEdit={() => { const d = detail!; setDetail(null); onEdit(d.raw); }}
        onDelete={() => { const d = detail!; setDetail(null); onDelete(d.raw); }}
      />
    </>
  );
}
