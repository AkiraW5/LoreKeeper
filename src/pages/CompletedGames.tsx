import React, { useEffect, useState, useMemo } from 'react';
import { PageHead, Tabs, Win, Box3D, Shelf, Empty, Page, N, fmt } from '../components/aero';
import DetailDialog from '../components/aero/DetailDialog';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ApiSearchBox from '../components/ApiSearchBox';
import {
  CompletedGame, GAME_GENRES, CONSOLES,
  RATING_LABELS, DIFFICULTY_LABELS,
} from '../types';
import {
  generateId, formatDateBR, parseTimeToSeconds,
} from '../lib/utils';

const defaultGame: Omit<CompletedGame, 'id' | 'created_at' | 'updated_at'> = {
  name: '',
  console: 'PC',
  genre: 'Ação',
  type: '',
  completion_date: new Date().toISOString().split('T')[0],
  play_time: '0:00:00',
  rating: 7,
  difficulty: 'B',
  completion_condition: 'Termine o jogo',
  is_gold: false,
  mission_complete: false,
  mission_id: '',
  notes: '',
  cover_url: '',
  description: '',
  developer: '',
};

const RAWG_GAME_GENRE_MAP: Record<string, string> = {
  Action: 'Ação',
  RPG: 'RPG',
  Platformer: 'Plataforma',
  Shooter: 'Shooter',
  Strategy: 'Estratégia',
  Adventure: 'Adventure',
  Puzzle: 'Puzzle',
  Racing: 'Corrida',
  Fighting: 'Luta',
  Sports: 'Esporte',
  Simulation: 'Simulação',
  Indie: 'Ação',
  Casual: 'Outro',
  Arcade: 'Ação',
  'Board Games': 'Mesa',
  Card: 'Card Game',
  Educational: 'Outro',
  Family: 'Outro',
  'Massively Multiplayer': 'RPG',
};

const CONSOLE_PRIORITY = [
  'PS2', 'PS3', 'PS1', 'PS4', 'PS5', 'PSP', 'PS Vita',
  'Xbox', 'Xbox 360', 'Xbox One', 'Xbox Series',
  'Switch', 'Wii U', 'Wii',
  'N64', 'SNES', 'NES', 'GameCube',
  'Dreamcast', 'Saturn', 'Mega Drive',
  'Arcade', 'PC', 'Mobile/Java',
];

function normalizePlatform(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mapRawgPlatformToConsole(rawPlatform: string): string | null {
  const p = normalizePlatform(rawPlatform);

  if (p.includes('playstation vita') || p.includes('ps vita') || p === 'vita') return 'PS Vita';
  if (p.includes('playstation portable') || p === 'psp') return 'PSP';
  if (p.includes('playstation 5') || p === 'ps5') return 'PS5';
  if (p.includes('playstation 4') || p === 'ps4') return 'PS4';
  if (p.includes('playstation 3') || p === 'ps3') return 'PS3';
  if (p.includes('playstation 2') || p === 'ps2') return 'PS2';
  if (p.includes('playstation') || p === 'ps1') return 'PS1';

  if (p.includes('xbox series')) return 'Xbox Series';
  if (p.includes('xbox one')) return 'Xbox One';
  if (p.includes('xbox 360')) return 'Xbox 360';
  if (p.includes('xbox')) return 'Xbox';

  if (p.includes('nintendo switch') || p === 'switch') return 'Switch';
  if (p.includes('wii u')) return 'Wii U';
  if (p === 'wii') return 'Wii';
  if (p.includes('gamecube')) return 'GameCube';
  if (p.includes('nintendo 64') || p === 'n64') return 'N64';
  if (p.includes('super nintendo') || p === 'snes') return 'SNES';
  if (p === 'nes' || p.includes('nintendo entertainment system')) return 'NES';
  if (p.includes('nintendo 3ds') || p === '3ds') return '3DS';
  if (p.includes('nintendo ds') || p === 'nds') return 'NDS';
  if (p.includes('game boy advance') || p === 'gba') return 'GBA';
  if (p.includes('game boy color') || p === 'gbc' || p === 'game boy') return 'GB/GBC';

  if (p.includes('dreamcast')) return 'Dreamcast';
  if (p.includes('saturn')) return 'Saturn';
  if (p.includes('genesis') || p.includes('mega drive')) return 'Mega Drive';
  if (p.includes('sega cd')) return 'Sega CD';
  if (p.includes('game gear')) return 'Game Gear';

  if (p.includes('arcade')) return 'Arcade';
  if (p.includes('android') || p.includes('ios') || p.includes('mobile')) return 'Mobile/Java';
  if (p.includes('windows') || p.includes('linux') || p.includes('mac') || p === 'pc') return 'PC';

  return null;
}

function pickBestConsole(rawPlatforms: string[], fallback: string): string {
  const mapped = (rawPlatforms || [])
    .map(mapRawgPlatformToConsole)
    .filter((consoleName): consoleName is string => !!consoleName && CONSOLES.includes(consoleName));

  if (mapped.length === 0) return fallback;

  for (const preferred of CONSOLE_PRIORITY) {
    if (mapped.includes(preferred)) return preferred;
  }

  return mapped[0];
}

type SortField = 'name' | 'completion_date' | 'play_time' | 'rating';

export default function CompletedGamesPage() {
  const [items, setItems] = useState<CompletedGame[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompletedGame | null>(null);
  const [formData, setFormData] = useState(defaultGame);
  const [deleteTarget, setDeleteTarget] = useState<CompletedGame | null>(null);
  const [sortField, setSortField] = useState<SortField>('completion_date');
  const [sortAsc, setSortAsc] = useState(false);
  const [filterGenre, setFilterGenre] = useState('');
  const [filterConsole, setFilterConsole] = useState('');
  const [missionsList, setMissionsList] = useState<any[]>([]);
  const [view, setView] = useState<'boxes' | 'list'>('boxes');
  const [detail, setDetail] = useState<CompletedGame | null>(null);

  useEffect(() => { loadItems(); }, []);

  async function recalcMissionCompletedCount(missionId: string) {
    if (!missionId) return;
    await window.api.db.run(
      'UPDATE main_missions SET completed_games = (SELECT COUNT(*) FROM completed_games WHERE mission_id = ? AND mission_complete = 1) WHERE id = ?',
      [missionId, missionId]
    );
  }

  async function loadItems() {
    setItems(await window.api.db.getAll('completed_games', 'completion_date DESC'));
    setMissionsList(await window.api.db.getAll('main_missions', 'created_at DESC'));
  }

  function openAdd() { setEditing(null); setFormData({ ...defaultGame }); setModalOpen(true); }

  function openEdit(item: CompletedGame) {
    setEditing(item);
    setFormData({
      name: item.name, console: item.console, genre: item.genre, type: item.type,
      completion_date: item.completion_date, play_time: item.play_time, rating: item.rating,
      difficulty: item.difficulty as any, completion_condition: item.completion_condition,
      is_gold: !!item.is_gold, mission_complete: !!item.mission_complete, mission_id: (item as any).mission_id || '', notes: item.notes,
      cover_url: item.cover_url || '', description: item.description || '', developer: item.developer || '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!formData.name.trim()) return;
    const normalizedMissionComplete = formData.mission_id ? formData.mission_complete : false;
    const data = {
      ...formData,
      is_gold: formData.is_gold ? 1 : 0,
      mission_complete: normalizedMissionComplete ? 1 : 0,
      updated_at: new Date().toISOString(),
    };
    if (editing) {
      const previousMissionId = (editing as any).mission_id || '';
      await window.api.db.update('completed_games', editing.id, data);
      const nextMissionId = (data as any).mission_id || '';
      await recalcMissionCompletedCount(previousMissionId);
      if (nextMissionId !== previousMissionId) {
        await recalcMissionCompletedCount(nextMissionId);
      }
    } else {
      await window.api.db.insert('completed_games', { id: generateId(), ...data, created_at: new Date().toISOString() });
      await recalcMissionCompletedCount((data as any).mission_id || '');
    }
    setModalOpen(false);
    loadItems();
  }

  async function deleteItem() {
    if (!deleteTarget) return;
    const missionId = (deleteTarget as any).mission_id || '';
    await window.api.db.delete('completed_games', deleteTarget.id);
    await recalcMissionCompletedCount(missionId);
    setDeleteTarget(null);
    loadItems();
  }

  const sorted = useMemo(() => {
    let list = [...items];
    if (search) list = list.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));
    if (filterGenre) list = list.filter(i => i.genre === filterGenre);
    if (filterConsole) list = list.filter(i => i.console === filterConsole);

    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name': cmp = a.name.localeCompare(b.name); break;
        case 'completion_date': cmp = new Date(a.completion_date).getTime() - new Date(b.completion_date).getTime(); break;
        case 'play_time': cmp = parseTimeToSeconds(a.play_time) - parseTimeToSeconds(b.play_time); break;
        case 'rating': cmp = a.rating - b.rating; break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [items, search, filterGenre, filterConsole, sortField, sortAsc]);

  const avgRating = items.length > 0 ? (items.reduce((s, i) => s + i.rating, 0) / items.length).toFixed(1) : '0';
  const usedGenres = [...new Set(items.map(i => i.genre))].sort();
  const usedConsoles = [...new Set(items.map(i => i.console))].sort();

  const totalHours = Math.round(items.reduce((s, i) => s + parseTimeToSeconds(i.play_time), 0) / 3600);

  return (
    <Page>
      <PageHead
        title="Zerados"
        meta={[
          <><N>{items.length}</N> jogos</>,
          <><N>{fmt(totalHours)}</N> horas</>,
          <>nota média <N>{avgRating.replace('.', ',')}</N></>,
        ]}
        tabs={
          <Tabs
            label="Ordenar"
            value={sortField}
            onChange={f => { if (f === sortField) setSortAsc(v => !v); else { setSortField(f); setSortAsc(f === 'name'); } }}
            items={[
              { key: 'completion_date', label: 'Data' }, { key: 'name', label: 'Nome' },
              { key: 'rating', label: 'Nota' }, { key: 'play_time', label: 'Tempo' },
            ]}
          />
        }
        actions={
          <div className="segw">
            <Tabs label="Visualização" value={view} onChange={setView} items={[{ key: 'boxes', label: 'Caixas' }, { key: 'list', label: 'Lista' }]} />
            <button onClick={openAdd} className="btn">Adicionar jogo</button>
          </div>
        }
      />

      <div style={{ marginTop: 22 }}>
        <Win title="Estante" meta={`${sorted.length} de ${items.length}`}>
          <div className="tool flex flex-wrap gap-2 items-center">
            <input className="inp" style={{ maxWidth: 280 }} type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar jogo..." aria-label="Buscar jogo" />
            <select value={filterGenre} onChange={e => setFilterGenre(e.target.value)} className="inp" style={{ width: 'auto' }} aria-label="Gênero">
              <option value="">Todos os gêneros</option>
              {usedGenres.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
            <select value={filterConsole} onChange={e => setFilterConsole(e.target.value)} className="inp" style={{ width: 'auto' }} aria-label="Plataforma">
              <option value="">Todas as plataformas</option>
              {usedConsoles.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <button type="button" className="btn ghost btn-sm" onClick={() => setSortAsc(v => !v)} aria-label="Inverter ordem">{sortAsc ? '▲ crescente' : '▼ decrescente'}</button>
          </div>
          {sorted.length === 0 ? (
            <Empty title={items.length ? 'Nenhum jogo encontrado' : 'Sua estante ainda está vazia'} text={items.length ? 'Tente outro nome ou limpe os filtros.' : 'Adicione o primeiro jogo que você zerou e ele aparece aqui como uma caixa.'} action={!items.length && <button className="btn" onClick={openAdd}>Adicionar jogo</button>} />
          ) : view === 'boxes' ? (
            <Shelf>
              {sorted.map((item, c) => (
                <Box3D key={item.id} c={Math.min(c, 12)} title={item.name} cover={item.cover_url} tag="Game" platform={item.console} label={item.name} sub={formatDateBR(item.completion_date).slice(0, 5)} onClick={() => setDetail(item)} />
              ))}
            </Shelf>
          ) : (
            <div className="scroll">
              <table>
                <thead><tr><th>Jogo</th><th>Plataforma</th><th>Gênero</th><th className="n">Tempo</th><th className="n">Nota</th><th className="n">Dif.</th><th className="n">Data</th></tr></thead>
                <tbody>
                  {sorted.map(item => (
                    <tr key={item.id} onClick={() => setDetail(item)} style={{ cursor: 'pointer' }}>
                      <td>{item.name}{!!item.is_gold && <span className="have"> ✱</span>}</td><td>{item.console}</td><td>{item.genre}</td>
                      <td className="n dot">{item.play_time}</td><td className="n dot">{item.rating}</td><td className="n dot">{item.difficulty}</td><td className="n dot">{formatDateBR(item.completion_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Win>
      </div>

      <DetailDialog
        open={!!detail}
        kind="Jogo zerado"
        media="game"
        platform={detail?.console}
        extra={detail ? formatDateBR(detail.completion_date) : undefined}
        title={detail?.name || ''}
        cover={detail?.cover_url}
        rows={detail ? [
          ['Plataforma', detail.console],
          ['Gênero', detail.genre],
          ['Tempo', <span className="dot">{detail.play_time}</span>],
          ['Nota', <span className="dot">{detail.rating} <small style={{ font: '500 13px Hind,sans-serif', color: 'var(--mute)' }}>{RATING_LABELS[detail.rating]}</small></span>],
          ['Dificuldade', <span className="dot">{detail.difficulty}</span>],
          ['Condição', detail.completion_condition],
          ['Platina', detail.is_gold ? 'Sim, gold / platina' : ''],
          ['Missão', (detail as any).mission_complete && (detail as any).mission_id ? 'Missão completa' : ''],
        ] : []}
        onClose={() => setDetail(null)}
        onEdit={() => { const d = detail!; setDetail(null); openEdit(d); }}
        onDelete={() => { const d = detail!; setDetail(null); setDeleteTarget(d); }}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Jogo' : 'Novo Jogo Zerado'} width="max-w-3xl">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <ApiSearchBox
              value={formData.name}
              onChange={name => setFormData(f => ({ ...f, name }))}
              placeholder="Ex: Celeste, Metal Slug..."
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
                setFormData(f => ({ ...f, name: result.title, cover_url: result.cover_url }));
                // Fetch full details
                const details = await window.api.search.gameDetails(String(result.id));
                if (details) {
                  setFormData(f => ({
                    ...f,
                    ...(() => {
                      const matchedGenre = details.genres
                        .map((g: string) => RAWG_GAME_GENRE_MAP[g])
                        .find((g: string | undefined) => g && GAME_GENRES.includes(g)) || f.genre;

                      const matchedConsole = pickBestConsole(details.platforms || [], f.console);

                      return {
                        name: details.name,
                        cover_url: details.cover_url,
                        description: details.description,
                        developer: details.developer,
                        genre: matchedGenre,
                        console: matchedConsole,
                      };
                    })(),
                  }));
                }
              }}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Missão (opcional)</label>
            <select value={(formData as any).mission_id || ''} onChange={e => setFormData(f => ({ ...f, mission_id: e.target.value, mission_complete: e.target.value ? f.mission_complete : false }))} className="select-field">
              <option value="">Nenhuma</option>
              {missionsList.map(m => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>

          {/* Cover Preview */}
          {formData.cover_url && (
            <div className="col-span-2 flex items-start gap-4 px-3 py-3 bg-dark-700/30 rounded-xl">
              <img src={formData.cover_url} alt="" className="w-20 h-28 object-cover rounded-lg shrink-0 bg-dark-700" />
              <div className="min-w-0 flex-1">
                {formData.developer && (
                  <p className="text-xs text-dark-400 mb-1">{formData.developer}</p>
                )}
                {formData.description && (
                  <p className="text-xs text-dark-400 line-clamp-4 leading-relaxed">{formData.description}</p>
                )}
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Console</label>
            <select value={formData.console} onChange={e => setFormData(f => ({ ...f, console: e.target.value }))} className="select-field">
              {CONSOLES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Gênero</label>
            <select value={formData.genre} onChange={e => setFormData(f => ({ ...f, genre: e.target.value }))} className="select-field">
              {GAME_GENRES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Data de Conclusão</label>
            <input type="date" value={formData.completion_date} onChange={e => setFormData(f => ({ ...f, completion_date: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Tempo de Jogo (HH:MM:SS)</label>
            <input type="text" value={formData.play_time} onChange={e => setFormData(f => ({ ...f, play_time: e.target.value }))} className="input-field font-mono" placeholder="10:30:00" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Nota: {formData.rating} ({RATING_LABELS[formData.rating]})</label>
            <input type="range" min={1} max={11} value={formData.rating} onChange={e => setFormData(f => ({ ...f, rating: parseInt(e.target.value) }))} className="w-full accent-accent-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Dificuldade</label>
            <select value={formData.difficulty} onChange={e => setFormData(f => ({ ...f, difficulty: e.target.value as any }))} className="select-field">
              {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Condição de Zeramento</label>
            <input type="text" value={formData.completion_condition} onChange={e => setFormData(f => ({ ...f, completion_condition: e.target.value }))} className="input-field" placeholder="Termine o jogo" />
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={formData.is_gold} onChange={e => setFormData(f => ({ ...f, is_gold: e.target.checked }))} className="accent-yellow-400 w-4 h-4" />
              <span className="text-sm text-dark-200">Gold / Platina</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.mission_complete}
                disabled={!(formData as any).mission_id}
                onChange={e => setFormData(f => ({ ...f, mission_complete: e.target.checked }))}
                className="accent-green-400 w-4 h-4 disabled:opacity-50"
              />
              <span className="text-sm text-dark-200">Missão completa</span>
            </label>
            {!(formData as any).mission_id && (
              <span className="text-xs text-dark-400">Selecione uma missão para habilitar esse marcador.</span>
            )}
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-dark-600">
          <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
          <button onClick={save} className="btn-primary">{editing ? 'Salvar' : 'Adicionar'}</button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={deleteItem} title="Excluir Jogo" message={`Excluir "${deleteTarget?.name}"?`} />
    </Page>
  );
}
