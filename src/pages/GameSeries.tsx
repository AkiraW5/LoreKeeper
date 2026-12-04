import React, { useEffect, useState } from 'react';
import { Trash2, Edit3, Link2, Unlink } from 'lucide-react';
import { PageHead, Win, Empty, Page, N, pad2 } from '../components/aero';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ApiSearchBox from '../components/ApiSearchBox';
import { GameSeries, GameSeriesEntry, CompletedGame } from '../types';
import { generateId, formatDateBR } from '../lib/utils';

export default function GameSeriesPage() {
  const [seriesList, setSeriesList] = useState<GameSeries[]>([]);
  const [search, setSearch] = useState('');
  const [expandedSeries, setExpandedSeries] = useState<Set<string>>(new Set());
  const [addSeriesModal, setAddSeriesModal] = useState(false);
  const [addEntryModal, setAddEntryModal] = useState<string | null>(null);
  const [editEntryModal, setEditEntryModal] = useState<GameSeriesEntry | null>(null);
  const [linkModal, setLinkModal] = useState<GameSeriesEntry | null>(null);
  const [newSeriesName, setNewSeriesName] = useState('');
  const [newEntryName, setNewEntryName] = useState('');
  const [newEntryCoverUrl, setNewEntryCoverUrl] = useState('');
  const [newEntryIsMain, setNewEntryIsMain] = useState(true);
  const [editEntryName, setEditEntryName] = useState('');
  const [editEntryCoverUrl, setEditEntryCoverUrl] = useState('');
  const [editEntryDate, setEditEntryDate] = useState('');
  const [editEntryCompleted, setEditEntryCompleted] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'series' | 'entry'; id: string; name: string } | null>(null);
  const [completedGames, setCompletedGames] = useState<CompletedGame[]>([]);
  const [linkSearch, setLinkSearch] = useState('');

  useEffect(() => {
    loadSeries();
  }, []);

  async function loadSeries() {
    const series = await window.api.db.getAll('game_series', 'name ASC');
    // Load all completed games once to map linked entries
    const completed = await window.api.db.getAll('completed_games', 'name ASC');
    const completedMap: Record<string, any> = {};
    for (const g of completed) completedMap[g.id] = g;

    const withEntries = await Promise.all(
      series.map(async (s: any) => {
        const entries = await window.api.db.query(
          'SELECT gse.*, gsel.completed_game_id as linked_game_id FROM game_series_entries gse LEFT JOIN game_series_entries_link gsel ON gsel.entry_id = gse.id WHERE gse.series_id = ? ORDER BY gse.sort_order ASC, gse.name ASC',
          [s.id]
        );
        // Attach linked game object if present
        const enhanced = entries.map((e: any) => ({
          ...e,
          linked_game: e.linked_game_id ? completedMap[e.linked_game_id] : null,
        }));
        const mainEntries = enhanced.filter((e: any) => e.is_main);
        const spinoffEntries = enhanced.filter((e: any) => !e.is_main);
        return {
          ...s,
          entries: enhanced,
          totalCount: enhanced.length,
          completedCount: enhanced.filter((e: any) => e.is_completed).length,
          mainCount: mainEntries.length,
          mainCompleted: mainEntries.filter((e: any) => e.is_completed).length,
          spinoffCount: spinoffEntries.length,
          spinoffCompleted: spinoffEntries.filter((e: any) => e.is_completed).length,
        };
      })
    );
    setSeriesList(withEntries);
  }

  function toggleExpand(id: string) {
    setExpandedSeries(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function addSeries() {
    if (!newSeriesName.trim()) return;
    await window.api.db.insert('game_series', {
      id: generateId(),
      name: newSeriesName.trim(),
      created_at: new Date().toISOString(),
    });
    setNewSeriesName('');
    setAddSeriesModal(false);
    loadSeries();
  }

  async function addEntry() {
    if (!newEntryName.trim() || !addEntryModal) return;
    const entries = await window.api.db.query(
      'SELECT MAX(sort_order) as maxOrder FROM game_series_entries WHERE series_id = ?',
      [addEntryModal]
    );
    const nextOrder = ((entries[0] as any)?.maxOrder || 0) + 1;

    await window.api.db.insert('game_series_entries', {
      id: generateId(),
      series_id: addEntryModal,
      name: newEntryName.trim(),
      cover_url: newEntryCoverUrl || '',
      is_main: newEntryIsMain ? 1 : 0,
      is_completed: 0,
      completion_date: '',
      sort_order: nextOrder,
      created_at: new Date().toISOString(),
    });
    setNewEntryName('');
    setNewEntryCoverUrl('');
    setNewEntryIsMain(true);
    setAddEntryModal(null);
    loadSeries();
  }

  async function toggleEntryCompletion(entry: GameSeriesEntry) {
    await window.api.db.update('game_series_entries', entry.id, {
      is_completed: entry.is_completed ? 0 : 1,
      completion_date: entry.is_completed ? '' : new Date().toISOString().split('T')[0],
    });
    loadSeries();
  }

  function openEditEntry(entry: GameSeriesEntry) {
    setEditEntryModal(entry);
    setEditEntryName(entry.name || '');
    setEditEntryCoverUrl((entry as any).cover_url || '');
    setEditEntryDate(entry.completion_date || '');
    setEditEntryCompleted(!!entry.is_completed);
  }

  async function saveEntryEdit() {
    if (!editEntryModal) return;
    await window.api.db.update('game_series_entries', editEntryModal.id, {
      name: editEntryName.trim() || editEntryModal.name,
      cover_url: editEntryCoverUrl || '',
      is_completed: editEntryCompleted ? 1 : 0,
      completion_date: editEntryDate,
    });
    setEditEntryModal(null);
    setEditEntryName('');
    setEditEntryCoverUrl('');
    loadSeries();
  }

  async function openLinkModal(entry: GameSeriesEntry) {
    const games = await window.api.db.getAll('completed_games', 'name ASC');
    setCompletedGames(games);
    setLinkModal(entry);
    setLinkSearch('');
  }

  async function linkGame(entry: GameSeriesEntry, gameId: string) {
    await window.api.db.run('DELETE FROM game_series_entries_link WHERE entry_id = ?', [entry.id]);
    await window.api.db.run(
      'INSERT INTO game_series_entries_link (entry_id, completed_game_id) VALUES (?, ?)',
      [entry.id, gameId]
    );
    const game = completedGames.find(g => g.id === gameId);
    if (game) {
      await window.api.db.update('game_series_entries', entry.id, {
        is_completed: 1,
        completion_date: game.completion_date || new Date().toISOString().split('T')[0],
      });
    }
    setLinkModal(null);
    loadSeries();
  }

  async function unlinkGame(entry: GameSeriesEntry) {
    await window.api.db.run('DELETE FROM game_series_entries_link WHERE entry_id = ?', [entry.id]);
    loadSeries();
  }

  async function autoLinkAll(seriesId: string) {
    const entries = await window.api.db.query(
      'SELECT gse.*, gsel.completed_game_id as linked_game_id FROM game_series_entries gse LEFT JOIN game_series_entries_link gsel ON gsel.entry_id = gse.id WHERE gse.series_id = ?',
      [seriesId]
    );
    const games = await window.api.db.getAll('completed_games', 'name ASC');
    // Prevent assigning the same completed game to multiple entries
    const usedGameIds = new Set<string>();

    const normalize = (s: string) => (s || '').toLowerCase().replace(/[^a-z0-9\s]+/g, '').replace(/\s+/g, ' ').trim();
    const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    for (const entry of entries) {
      if ((entry as any).linked_game_id) continue;
      const entryName = (entry as any).name || '';
      const entryNorm = normalize(entryName);
      if (!entryNorm) continue;

      // 1) Prefer exact normalized name matches
      let match = games.find((g: any) => !usedGameIds.has(g.id) && normalize(g.name) === entryNorm);

      // 2) Then prefer whole-word match (e.g. "Chronicles" matching whole word in game name)
      if (!match) {
        const re = new RegExp('\\b' + escapeRegExp(entryNorm).replace(/\s+/g, '\\s+') + '\\b');
        match = games.find((g: any) => !usedGameIds.has(g.id) && re.test(normalize(g.name)));
      }

      // 3) Fallback: substring match but only for reasonably long names and unused games
      if (!match && entryNorm.length > 3) {
        match = games.find((g: any) => {
          if (usedGameIds.has(g.id)) return false;
          const gNorm = normalize(g.name);
          return gNorm.includes(entryNorm) || entryNorm.includes(gNorm);
        });
      }

      if (match) {
        usedGameIds.add(match.id);
        await window.api.db.run(
          'INSERT OR IGNORE INTO game_series_entries_link (entry_id, completed_game_id) VALUES (?, ?)',
          [entry.id, match.id]
        );
        await window.api.db.update('game_series_entries', entry.id, {
          is_completed: 1,
          completion_date: match.completion_date || new Date().toISOString().split('T')[0],
        });
      }
    }
    loadSeries();
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'series') {
      await window.api.db.run('DELETE FROM game_series_entries_link WHERE entry_id IN (SELECT id FROM game_series_entries WHERE series_id = ?)', [deleteTarget.id]);
      await window.api.db.run('DELETE FROM game_series_entries WHERE series_id = ?', [deleteTarget.id]);
      await window.api.db.delete('game_series', deleteTarget.id);
    } else {
      await window.api.db.run('DELETE FROM game_series_entries_link WHERE entry_id = ?', [deleteTarget.id]);
      await window.api.db.delete('game_series_entries', deleteTarget.id);
    }
    setDeleteTarget(null);
    loadSeries();
  }

  const filtered = seriesList.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  const filteredGames = completedGames.filter(g =>
    g.name.toLowerCase().includes(linkSearch.toLowerCase())
  );

  const completeCount = seriesList.filter((sr: any) => sr.mainCount > 0 && sr.mainCompleted === sr.mainCount).length;
  const abbr = (name: string, series: string) => {
    let n = name.startsWith(series) ? name.slice(series.length).replace(/^[:\s-]+/, '') : name;
    if (!n) n = name;
    return n.length <= 4 ? n : n.split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  };

  return (
    <Page>
      <PageHead
        title="Séries de jogos"
        meta={[<><N>{pad2(seriesList.length)}</N> séries</>, <><N>{pad2(completeCount)}</N> completas</>]}
        actions={<button onClick={() => setAddSeriesModal(true)} className="btn">Nova série</button>}
      />

      <div style={{ marginTop: 22 }}>
        <Win title="Suas séries" meta={`${pad2(filtered.length)} de ${pad2(seriesList.length)}`}>
          <div className="tool"><input className="inp" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar série..." aria-label="Buscar série" style={{ maxWidth: 320 }} /></div>
          {filtered.length === 0 && (
            <Empty title={seriesList.length ? 'Nenhuma série encontrada' : 'Nenhuma série ainda'} text={seriesList.length ? 'Tente outro nome.' : 'Crie uma série e acompanhe quais jogos dela você já zerou.'} action={!seriesList.length && <button className="btn" onClick={() => setAddSeriesModal(true)}>Nova série</button>} />
          )}
          <div className="sagas">
            {filtered.map((series: any) => {
              const isExpanded = expandedSeries.has(series.id);
              const entries = series.entries || [];
              const mainEntries = entries.filter((e: any) => e.is_main);
              const spinoffEntries = entries.filter((e: any) => !e.is_main);
              const full = series.mainCount > 0 && series.mainCompleted === series.mainCount;
              const row = (entry: any, r: number) => (
                <tr key={entry.id} style={{ ['--r' as any]: r }}>
                  <td>
                    <button type="button" className="lnk" style={{ textDecoration: 'none', color: 'var(--ink)', fontWeight: 400, fontSize: 15 }} onClick={() => toggleEntryCompletion(entry)} title={entry.is_completed ? 'Marcar como não concluído' : 'Marcar como concluído'}>
                      {entry.name}
                    </button>
                    {entry.linked_game && <span className="note" style={{ marginLeft: 8, fontSize: 12 }}>vinculado</span>}
                  </td>
                  <td className="n dot">{entry.completion_date ? formatDateBR(entry.completion_date) : '—'}</td>
                  <td className="n">
                    <button type="button" className="lnk" style={{ textDecoration: 'none' }} onClick={() => toggleEntryCompletion(entry)}>
                      {entry.is_completed ? <span className="have">✓ zerado</span> : <span className="nohave">pendente</span>}
                    </button>
                  </td>
                  <td className="n" style={{ width: 96 }}>
                    <span className="inline-flex gap-1">
                      <button type="button" className="icon-btn" onClick={() => openEditEntry(entry)} title="Editar" aria-label="Editar entrada"><Edit3 size={13} /></button>
                      <button type="button" className="icon-btn" onClick={() => (entry.linked_game ? unlinkGame(entry) : openLinkModal(entry))} title={entry.linked_game ? 'Desvincular' : 'Vincular com jogo zerado'} aria-label={entry.linked_game ? 'Desvincular' : 'Vincular'}>{entry.linked_game ? <Unlink size={13} /> : <Link2 size={13} />}</button>
                      <button type="button" className="icon-btn" onClick={() => setDeleteTarget({ type: 'entry', id: entry.id, name: entry.name })} title="Excluir" aria-label="Excluir entrada"><Trash2 size={13} /></button>
                    </span>
                  </td>
                </tr>
              );
              return (
                <div key={series.id} className={`saga ${isExpanded ? 'open' : ''}`}>
                  <button className="sh" type="button" aria-expanded={isExpanded} onClick={() => toggleExpand(series.id)}>
                    <b>{series.name}</b>
                    <span className="strk">
                      {(mainEntries.length ? mainEntries : entries).map((e: any) => (
                        <span key={e.id} className={`ce ${e.is_completed ? 'on' : ''}`} title={`${e.name}${e.is_completed ? ', concluído' : ''}`}><i>{abbr(e.name, series.name)}</i></span>
                      ))}
                      {!entries.length && <span className="ce"><i>vazia</i></span>}
                    </span>
                    <span className="dot sc">{series.completedCount}/{series.totalCount}</span>
                    {full && <span className="stamp">✱ série principal completa</span>}
                    <span className="chev" aria-hidden="true">›</span>
                  </button>
                  <div className="sb" inert={!isExpanded}><div className="sbi">
                    {(
                      <>
                        <table>
                          <thead><tr><th>Entrada</th><th className="n">Data</th><th className="n">Status</th><th className="n" /></tr></thead>
                          <tbody>
                            {mainEntries.map(row)}
                            {spinoffEntries.length > 0 && <tr><td colSpan={4} className="sub">Spin-offs</td></tr>}
                            {spinoffEntries.map((e: any, k: number) => row(e, mainEntries.length + k))}
                            {!entries.length && <tr><td colSpan={4} className="note">Nenhum jogo nessa série.</td></tr>}
                          </tbody>
                        </table>
                        <div className="flex flex-wrap gap-2" style={{ padding: '10px 0 14px' }}>
                          <button type="button" className="btn ghost btn-sm" onClick={() => setAddEntryModal(series.id)}>Adicionar jogo</button>
                          <button type="button" className="btn ghost btn-sm" onClick={() => autoLinkAll(series.id)}>Vincular com zerados</button>
                          <button type="button" className="btn ghost btn-sm" onClick={() => setDeleteTarget({ type: 'series', id: series.id, name: series.name })}>Excluir série</button>
                        </div>
                      </>
                    )}
                  </div></div>
                </div>
              );
            })}
          </div>
        </Win>
      </div>

      {/* Add Series Modal */}
      <Modal isOpen={addSeriesModal} onClose={() => setAddSeriesModal(false)} title="Nova Série" width="max-w-md">
        <div>
          <label className="block text-xs font-medium text-dark-300 mb-1">Nome da Série</label>
          <input
            type="text"
            value={newSeriesName}
            onChange={e => setNewSeriesName(e.target.value)}
            className="input-field"
            placeholder="Ex: Final Fantasy"
            onKeyDown={e => e.key === 'Enter' && addSeries()}
          />
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={() => setAddSeriesModal(false)} className="btn-secondary">Cancelar</button>
          <button onClick={addSeries} className="btn-primary">Criar Série</button>
        </div>
      </Modal>

      {/* Add Entry Modal */}
      <Modal isOpen={!!addEntryModal} onClose={() => setAddEntryModal(null)} title="Adicionar Jogo à Série" width="max-w-md">
        <div className="space-y-4">
          <div>
            <ApiSearchBox
              value={newEntryName}
              onChange={setNewEntryName}
              placeholder="Ex: Final Fantasy VII Remake"
              label="Nome do Jogo"
              onSearch={async (query) => {
                const results = await window.api.search.games(query);
                return results.map((r: any) => ({
                  id: r.id,
                  title: r.name,
                  subtitle: `${r.released || 'N/A'} • ${r.genres.join(', ')}`,
                  cover_url: r.cover_url,
                }));
              }}
              onSelect={async (result) => {
                setNewEntryName(result.title);
                setNewEntryCoverUrl(result.cover_url || '');
              }}
            />
          </div>
          {newEntryCoverUrl && (
            <div className="px-3 py-3 bg-dark-700/30 rounded-xl flex items-center gap-3">
              <img src={newEntryCoverUrl} alt="" className="w-14 h-20 object-cover rounded-sm bg-dark-700" />
              <p className="text-xs text-dark-400">Capa será salva junto com a entrada da série.</p>
            </div>
          )}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={newEntryIsMain}
              onChange={e => setNewEntryIsMain(e.target.checked)}
              className="accent-accent-500 w-4 h-4"
            />
            <span className="text-sm text-dark-200">Série Principal (desmarque para Spin-off)</span>
          </label>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={() => {
            setAddEntryModal(null);
            setNewEntryName('');
            setNewEntryCoverUrl('');
            setNewEntryIsMain(true);
          }} className="btn-secondary">Cancelar</button>
          <button onClick={addEntry} className="btn-primary">Adicionar</button>
        </div>
      </Modal>

      {/* Edit Entry Modal */}
      <Modal isOpen={!!editEntryModal} onClose={() => {
        setEditEntryModal(null);
        setEditEntryName('');
        setEditEntryCoverUrl('');
      }} title="Editar Jogo" width="max-w-lg">
        <div className="space-y-4">
          <ApiSearchBox
            value={editEntryName}
            onChange={setEditEntryName}
            placeholder="Ex: Castlevania III: Dracula's Curse"
            label="Nome do Jogo"
            onSearch={async (query) => {
              const results = await window.api.search.games(query);
              return results.map((r: any) => ({
                id: r.id,
                title: r.name,
                subtitle: `${r.released || 'N/A'} • ${r.genres.join(', ')}`,
                cover_url: r.cover_url,
              }));
            }}
            onSelect={async (result) => {
              setEditEntryName(result.title);
              setEditEntryCoverUrl(result.cover_url || '');
            }}
          />
          {editEntryCoverUrl && (
            <div className="px-3 py-3 bg-dark-700/30 rounded-xl flex items-center gap-3">
              <img src={editEntryCoverUrl} alt="" className="w-14 h-20 object-cover rounded-sm bg-dark-700" />
              <p className="text-xs text-dark-400">Capa da entrada da série.</p>
            </div>
          )}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={editEntryCompleted}
              onChange={e => {
                setEditEntryCompleted(e.target.checked);
                if (e.target.checked && !editEntryDate) {
                  setEditEntryDate(new Date().toISOString().split('T')[0]);
                }
              }}
              className="accent-accent-500 w-4 h-4"
            />
            <span className="text-sm text-dark-200">Concluído</span>
          </label>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Data de Conclusão</label>
            <input
              type="date"
              value={editEntryDate}
              onChange={e => setEditEntryDate(e.target.value)}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={() => setEditEntryModal(null)} className="btn-secondary">Cancelar</button>
          <button onClick={saveEntryEdit} className="btn-primary">Salvar</button>
        </div>
      </Modal>

      {/* Link Game Modal */}
      <Modal isOpen={!!linkModal} onClose={() => setLinkModal(null)} title="Vincular com Jogo Zerado" width="max-w-lg">
        <div className="space-y-3">
          <p className="text-xs text-dark-400">
            Vincular <strong className="text-dark-200">{linkModal?.name}</strong> com um jogo zerado.
            A data de conclusão será preenchida automaticamente.
          </p>
          <input
            type="text"
            value={linkSearch}
            onChange={e => setLinkSearch(e.target.value)}
            className="input-field"
            placeholder="Buscar jogo zerado..."
          />
          <div className="max-h-64 overflow-auto space-y-1">
            {filteredGames.map(game => (
              <button
                key={game.id}
                onClick={() => linkModal && linkGame(linkModal, game.id)}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-dark-700/50 transition-colors flex items-center justify-between"
              >
                <div>
                  <p className="text-sm text-dark-100">{game.name}</p>
                  <p className="text-xs text-dark-400">{game.console} • {formatDateBR(game.completion_date)}</p>
                </div>
                <Link2 size={14} className="text-dark-500" />
              </button>
            ))}
            {filteredGames.length === 0 && (
              <p className="text-xs text-dark-500 text-center py-4">Nenhum jogo encontrado</p>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget?.type === 'series' ? 'Excluir Série' : 'Excluir Jogo'}
        message={`Tem certeza que deseja excluir "${deleteTarget?.name}"?${
          deleteTarget?.type === 'series' ? ' Todos os jogos da série serão removidos.' : ''
        }`}
      />
    </Page>
  );
}

