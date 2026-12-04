import React, { useEffect, useState } from 'react';
import { PageHead, Tabs, Win, Box3D, Empty, Page, N, fmt, Pg } from '../components/aero';
import DetailDialog from '../components/aero/DetailDialog';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ApiSearchBox from '../components/ApiSearchBox';
import { GameBacklog, GAME_GENRES, CONSOLES } from '../types';
import { generateId } from '../lib/utils';

const defaultBacklog: Omit<GameBacklog, 'id' | 'created_at' | 'updated_at'> = {
  name: '',
  genre: 'Ação',
  expected_hours: 10,
  desire_level: 3,
  mission_complete: false,
  owned: false,
  currently_playing: false,
  platform: 'PC',
  notes: '',
  cover_url: '',
  description: '',
};

const GAME_GENRE_MAP: Record<string, string> = {
  'Action': 'Ação', 'RPG': 'RPG', 'Platformer': 'Plataforma', 'Shooter': 'Shooter',
  'Strategy': 'Estratégia', 'Adventure': 'Adventure', 'Puzzle': 'Puzzle',
  'Racing': 'Corrida', 'Fighting': 'Luta', 'Sports': 'Esporte', 'Simulation': 'Simulação',
  'Indie': 'Ação', 'Casual': 'Outro', 'Arcade': 'Ação', 'Board Games': 'Mesa',
  'Card': 'Card Game', 'Massively Multiplayer': 'RPG',
};

const desireLabels: Record<number, string> = {
  1: 'pouca', 2: 'alguma', 3: 'boa', 4: 'muita', 5: 'máxima',
};

type SortKey = 'queue' | 'name' | 'platform' | 'hours' | 'desire';

export default function GameBacklogPage() {
  const [items, setItems] = useState<GameBacklog[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GameBacklog | null>(null);
  const [formData, setFormData] = useState(defaultBacklog);
  const [deleteTarget, setDeleteTarget] = useState<GameBacklog | null>(null);
  const [filterPlaying, setFilterPlaying] = useState(false);
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const [rouletteResult, setRouletteResult] = useState<GameBacklog | null>(null);
  const [rouletteSpinning, setRouletteSpinning] = useState(false);
  const [rouletteGenre, setRouletteGenre] = useState('');
  const [rouletteMaxHours, setRouletteMaxHours] = useState(0);
  const [rouletteMinDesire, setRouletteMinDesire] = useState(1);
  const [rouletteOwnedOnly, setRouletteOwnedOnly] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('queue');
  const [sortDir, setSortDir] = useState(1);
  const [detail, setDetail] = useState<GameBacklog | null>(null);

  useEffect(() => {
    loadItems();
  }, []);

  async function loadItems() {
    const data = await window.api.db.getAll('game_backlog', 'desire_level DESC, name ASC');
    setItems(data);
  }

  function openAdd() {
    setEditing(null);
    setFormData({ ...defaultBacklog });
    setModalOpen(true);
  }

  function openEdit(item: GameBacklog) {
    setEditing(item);
    setFormData({
      name: item.name,
      genre: item.genre,
      expected_hours: item.expected_hours,
      desire_level: item.desire_level,
      mission_complete: !!item.mission_complete,
      owned: !!item.owned,
      currently_playing: !!item.currently_playing,
      platform: item.platform,
      notes: item.notes,
      cover_url: item.cover_url || '',
      description: item.description || '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!formData.name.trim()) return;

    const data = {
      ...formData,
      mission_complete: formData.mission_complete ? 1 : 0,
      owned: formData.owned ? 1 : 0,
      currently_playing: formData.currently_playing ? 1 : 0,
      updated_at: new Date().toISOString(),
    };

    if (editing) {
      await window.api.db.update('game_backlog', editing.id, data);
    } else {
      await window.api.db.insert('game_backlog', {
        id: generateId(),
        ...data,
        created_at: new Date().toISOString(),
      });
    }

    setModalOpen(false);
    loadItems();
  }

  async function deleteItem() {
    if (!deleteTarget) return;
    await window.api.db.delete('game_backlog', deleteTarget.id);
    setDeleteTarget(null);
    loadItems();
  }

  function spinRoulette() {
    let pool = items.filter(i => !i.currently_playing);
    if (rouletteGenre) pool = pool.filter(i => i.genre === rouletteGenre);
    if (rouletteMaxHours > 0) pool = pool.filter(i => i.expected_hours <= rouletteMaxHours);
    if (rouletteMinDesire > 1) pool = pool.filter(i => i.desire_level >= rouletteMinDesire);
    if (rouletteOwnedOnly) pool = pool.filter(i => i.owned);

    if (pool.length === 0) {
      setRouletteResult(null);
      return;
    }

    setRouletteSpinning(true);
    setRouletteResult(null);
    let count = 0;
    const maxTicks = 15;
    const interval = setInterval(() => {
      const rand = pool[Math.floor(Math.random() * pool.length)];
      setRouletteResult(rand);
      count++;
      if (count >= maxTicks) {
        clearInterval(interval);
        setRouletteSpinning(false);
        const final = pool[Math.floor(Math.random() * pool.length)];
        setRouletteResult(final);
      }
    }, 120);
  }

  const filtered = items.filter(i => {
    const matchSearch = i.name.toLowerCase().includes(search.toLowerCase());
    const matchPlaying = !filterPlaying || i.currently_playing;
    return matchSearch && matchPlaying;
  });

  const queueCandidates = filtered.filter(i => !i.currently_playing);
  const nextToPlay = [...queueCandidates]
    .sort((a, b) => {
      if (b.desire_level !== a.desire_level) return b.desire_level - a.desire_level;
      if (a.owned !== b.owned) return (b.owned ? 1 : 0) - (a.owned ? 1 : 0);
      if (a.expected_hours !== b.expected_hours) return a.expected_hours - b.expected_hours;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 5);


  const queueRank = new Map([...queueCandidates].sort((a, b) => {
    if (b.desire_level !== a.desire_level) return b.desire_level - a.desire_level;
    if (a.owned !== b.owned) return (b.owned ? 1 : 0) - (a.owned ? 1 : 0);
    if (a.expected_hours !== b.expected_hours) return a.expected_hours - b.expected_hours;
    return a.name.localeCompare(b.name);
  }).map((g, i) => [g.id, i]));
  const sortVal: Record<SortKey, (g: GameBacklog) => string | number> = {
    queue: g => (g.currently_playing ? -1 : queueRank.get(g.id) ?? 9999),
    name: g => g.name.toLowerCase(),
    platform: g => g.platform,
    hours: g => g.expected_hours,
    desire: g => -g.desire_level,
  };
  const rows = [...filtered].sort((a, b) => {
    const ka = sortVal[sortKey](a), kb = sortVal[sortKey](b);
    return (ka < kb ? -1 : ka > kb ? 1 : 0) * sortDir;
  });
  const sortBtn = (k: SortKey, label: string) => (
    <button type="button" aria-sort={sortKey === k ? (sortDir > 0 ? 'ascending' : 'descending') : 'none'} onClick={() => { if (sortKey === k) setSortDir(d => -d); else { setSortKey(k); setSortDir(1); } }}>{label}</button>
  );
  const next = nextToPlay[0];

  return (
    <Page>
      <PageHead
        title="Backlog"
        meta={[
          <><N>{items.length}</N> jogos</>,
          <><N>{fmt(items.reduce((s, i) => s + i.expected_hours, 0))}</N> horas estimadas</>,
          <><N>{items.filter(i => i.owned).length}</N> que você já tem</>,
        ]}
        tabs={<Tabs label="Filtro" value={filterPlaying ? 'playing' : 'all'} onChange={k => setFilterPlaying(k === 'playing')} items={[{ key: 'all', label: 'Todos' }, { key: 'playing', label: 'Jogando agora' }]} />}
        actions={<>
          <button onClick={() => { setRouletteResult(null); setRouletteOpen(true); }} className="btn ghost">O que jogar?</button>
          <button onClick={openAdd} className="btn">Adicionar</button>
        </>}
      />

      <div className="cols" style={{ marginTop: 22 }}>
        <Win title="Fila" meta={String(filtered.length)} i={0}>
          <div className="tool"><input className="inp" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar jogo..." aria-label="Buscar no backlog" /></div>
          {rows.length === 0 ? (
            <Empty title={search ? `Nada com “${search}”` : 'Nenhum jogo no backlog'} text={search ? 'Tente outro nome ou limpe a busca.' : 'Adicione o que você quer jogar e monte sua fila.'} />
          ) : (
            <div className="scroll">
              <table>
                <thead><tr>
                  <th>{sortBtn('name', 'Jogo')}</th><th>{sortBtn('platform', 'Plataforma')}</th><th>Gênero</th>
                  <th className="n">{sortBtn('hours', 'Horas')}</th><th className="n">{sortBtn('desire', 'Vontade')}</th><th className="n">Tenho</th>
                </tr></thead>
                <tbody>
                  {rows.map(g => (
                    <tr key={g.id} onClick={() => setDetail(g)} style={{ cursor: 'pointer' }}>
                      <td>{g.name}{!!g.currently_playing && <span className="have"> ✱ jogando</span>}</td>
                      <td>{g.platform}</td><td>{g.genre}</td>
                      <td className="n"><span className="dot">{g.expected_hours}</span> h</td>
                      <td className="n"><span className="dot">{g.desire_level}</span>/5</td>
                      <td className="n">{g.owned ? <span className="have">✓</span> : <span className="nohave">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Win>
        <Win hot title="Próximo a jogar" i={1}>
          {next ? (
            <div className="next">
              <div className="shelf" style={{ gridTemplateColumns: 'minmax(0,150px)', justifyContent: 'center' }}>
                <Box3D title={next.name} cover={next.cover_url} tag="Game" platform={next.platform} onClick={() => setDetail(next)} />
              </div>
              <h3>{next.name}</h3>
              <p className="note">{next.platform} · {next.genre} · cerca de <span className="dot">{next.expected_hours}</span> h · vontade {desireLabels[next.desire_level]}</p>
              {nextToPlay.length > 1 && (
                <table style={{ textAlign: 'left', marginTop: 8 }}><tbody>
                  {nextToPlay.slice(1).map((g, k) => (
                    <tr key={g.id} onClick={() => setDetail(g)} style={{ cursor: 'pointer' }}><td className="dot" style={{ color: 'var(--faint)', width: 28 }}>{k + 2}</td><td>{g.name}</td><td className="n"><span className="dot">{g.expected_hours}</span> h</td></tr>
                  ))}
                </tbody></table>
              )}
            </div>
          ) : (
            <Empty title="Fila vazia" text="Quando houver jogos no backlog, o próximo da fila aparece aqui." />
          )}
        </Win>
      </div>

      <DetailDialog
        open={!!detail}
        kind="Backlog"
        media="game"
        platform={detail?.platform}
        extra={detail?.currently_playing ? 'jogando' : undefined}
        title={detail?.name || ''}
        cover={detail?.cover_url}
        rows={detail ? [
          ['Plataforma', detail.platform],
          ['Gênero', detail.genre],
          ['Horas', <span className="dot">~{detail.expected_hours} h</span>],
          ['Vontade', <span><span className="dot">{detail.desire_level}/5</span> {desireLabels[detail.desire_level]}</span>],
          ['Tenho', detail.owned ? 'Sim' : 'Ainda não'],
        ] : []}
        onClose={() => setDetail(null)}
        onEdit={() => { const d = detail!; setDetail(null); openEdit(d); }}
        onDelete={() => { const d = detail!; setDetail(null); setDeleteTarget(d); }}
      >
        {detail && <div style={{ marginTop: 10 }}><Pg value={(detail.desire_level / 5) * 100} /></div>}
      </DetailDialog>

      {/* Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Backlog' : 'Adicionar ao Backlog'}
      >
        <div className="space-y-4">
          <div>
            <ApiSearchBox
              value={formData.name}
              onChange={name => setFormData(f => ({ ...f, name }))}
              placeholder="Ex: Celeste, Hollow Knight..."
              label="Nome do Jogo"
              onSearch={async (query) => {
                const results = await window.api.search.games(query);
                return results.map((r: any) => ({
                  id: r.id,
                  title: r.name,
                  subtitle: `${r.released || 'N/A'} • ${r.genres.join(', ')}${r.playtime ? ` • ~${r.playtime}h` : ''}`,
                  cover_url: r.cover_url,
                }));
              }}
              onSelect={async (result) => {
                setFormData(f => ({ ...f, name: result.title, cover_url: result.cover_url }));
                const details = await window.api.search.gameDetails(String(result.id));
                if (details) {
                  const matchedGenre = details.genres
                    .map((g: string) => GAME_GENRE_MAP[g])
                    .find((g: string | undefined) => g && GAME_GENRES.includes(g)) || formData.genre;
                  setFormData(f => ({
                    ...f,
                    name: details.name,
                    cover_url: details.cover_url,
                    description: details.description,
                    genre: matchedGenre,
                    expected_hours: details.playtime && details.playtime > 0 ? details.playtime : f.expected_hours,
                  }));
                }
              }}
            />
          </div>

          {/* Cover Preview */}
          {formData.cover_url && (
            <div className="flex items-start gap-4 px-3 py-3 bg-dark-700/30 rounded-xl">
              <img src={formData.cover_url} alt="" className="w-16 h-22 object-cover rounded-lg shrink-0 bg-dark-700" />
              <div className="min-w-0 flex-1">
                {formData.description && (
                  <p className="text-xs text-dark-400 line-clamp-4 leading-relaxed">{formData.description}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Gênero</label>
              <select
                value={formData.genre}
                onChange={e => setFormData(f => ({ ...f, genre: e.target.value }))}
                className="select-field"
              >
                {GAME_GENRES.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Plataforma</label>
              <select
                value={formData.platform}
                onChange={e => setFormData(f => ({ ...f, platform: e.target.value }))}
                className="select-field"
              >
                {CONSOLES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">
                Horas Estimadas: {formData.expected_hours}h
              </label>
              <input
                type="number"
                min={1}
                value={formData.expected_hours}
                onChange={e => setFormData(f => ({ ...f, expected_hours: parseInt(e.target.value) || 1 }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">
                Vontade de jogar: {formData.desire_level}/5 ({desireLabels[formData.desire_level]})
              </label>
              <input
                type="range"
                min={1}
                max={5}
                value={formData.desire_level}
                onChange={e => setFormData(f => ({ ...f, desire_level: parseInt(e.target.value) }))}
                className="w-full accent-accent-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.owned}
                onChange={e => setFormData(f => ({ ...f, owned: e.target.checked }))}
                className="accent-blue-400 w-4 h-4"
              />
              <span className="text-sm text-dark-200">Tenho o jogo</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.currently_playing}
                onChange={e => setFormData(f => ({ ...f, currently_playing: e.target.checked }))}
                className="accent-green-400 w-4 h-4"
              />
              <span className="text-sm text-dark-200">Jogando no momento</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-dark-600">
          <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
          <button onClick={save} className="btn-primary">
            {editing ? 'Salvar' : 'Adicionar'}
          </button>
        </div>
      </Modal>

      {/* Roulette Modal */}
      <Modal isOpen={rouletteOpen} onClose={() => setRouletteOpen(false)} title="O que jogar agora?" width="max-w-lg">
        <div className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Gênero</label>
              <select
                value={rouletteGenre}
                onChange={e => setRouletteGenre(e.target.value)}
                className="select-field"
              >
                <option value="">Todos</option>
                {GAME_GENRES.map(g => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Máx. horas (0 = sem limite)</label>
              <input
                type="number"
                min={0}
                value={rouletteMaxHours}
                onChange={e => setRouletteMaxHours(parseInt(e.target.value) || 0)}
                className="input-field"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">
                Vontade mínima: {rouletteMinDesire}/5
              </label>
              <input
                type="range"
                min={1}
                max={5}
                value={rouletteMinDesire}
                onChange={e => setRouletteMinDesire(parseInt(e.target.value))}
                className="w-full accent-accent-500"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer self-end pb-1">
              <input
                type="checkbox"
                checked={rouletteOwnedOnly}
                onChange={e => setRouletteOwnedOnly(e.target.checked)}
                className="accent-blue-400 w-4 h-4"
              />
              <span className="text-sm text-dark-200">Só jogos que tenho</span>
            </label>
          </div>

          {/* Spin Button */}
          <div className="text-center pt-2">
            <button
              onClick={spinRoulette}
              disabled={rouletteSpinning}
              className="btn"
            >
              {rouletteSpinning ? <><span className="spin" aria-hidden="true" />Girando…</> : 'Girar a roleta'}
            </button>
          </div>

          {/* Result */}
          {rouletteResult && (
            <div className="lcd one" style={{ marginTop: 16 }}><div className="k">
              <span style={{ marginTop: 0 }}>{rouletteSpinning ? 'Selecionando…' : 'Você deve jogar'}</span>
              <b style={{ fontSize: 22, marginTop: 6, fontFamily: '"M PLUS Rounded 1c", sans-serif', fontWeight: 800 }}>{rouletteResult.name}</b>
              <i>{rouletteResult.genre} · {rouletteResult.platform} · ~{rouletteResult.expected_hours} h · vontade {rouletteResult.desire_level}/5</i>
            </div></div>
          )}

          {rouletteResult === null && !rouletteSpinning && (
            <p className="text-xs text-dark-500 text-center py-2">
              Escolha os filtros e gire a roleta.
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteItem}
        title="Excluir do Backlog"
        message={`Tem certeza que deseja remover "${deleteTarget?.name}" do backlog?`}
      />
    </Page>
  );
}
