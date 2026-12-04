import React, { useEffect, useState, useMemo } from 'react';
import { Plus, Trash2, Edit3, Trophy, ArrowUpDown } from 'lucide-react';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import SearchBar from '../components/SearchBar';
import ApiSearchBox from '../components/ApiSearchBox';
import {
  CompletedGame, GAME_GENRES, CONSOLES,
  RATING_LABELS, DIFFICULTY_LABELS,
} from '../types';
import {
  generateId, formatDateBR, getRatingColor, getDifficultyColor,
  parseTimeToSeconds, secondsToTimeStr,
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

  const totalTime = secondsToTimeStr(items.reduce((s, i) => s + parseTimeToSeconds(i.play_time), 0));
  const avgRating = items.length > 0 ? (items.reduce((s, i) => s + i.rating, 0) / items.length).toFixed(1) : '0';
  const usedGenres = [...new Set(items.map(i => i.genre))].sort();
  const usedConsoles = [...new Set(items.map(i => i.console))].sort();

  return (
    <div className="p-6 flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-100 flex items-center gap-2">
            <Trophy size={24} className="text-yellow-400" />
            Jogos Zerados
          </h1>
          <p className="text-sm text-dark-400 mt-1">
            {items.length} jogos • Tempo total: {totalTime} • Média: {avgRating}/11
          </p>
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Adicionar Jogo
        </button>
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="w-64">
          <SearchBar value={search} onChange={setSearch} placeholder="Buscar jogo..." />
        </div>
        <select value={filterGenre} onChange={e => setFilterGenre(e.target.value)} className="select-field w-36 text-sm py-2">
          <option value="">Gênero</option>
          {usedGenres.map(g => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={filterConsole} onChange={e => setFilterConsole(e.target.value)} className="select-field w-36 text-sm py-2">
          <option value="">Plataforma</option>
          {usedConsoles.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <select
          value={sortField}
          onChange={e => setSortField(e.target.value as SortField)}
          className="select-field w-36 text-sm py-2"
        >
          <option value="completion_date">Ordenar: Data</option>
          <option value="name">Ordenar: Nome</option>
          <option value="play_time">Ordenar: Tempo</option>
          <option value="rating">Ordenar: Nota</option>
        </select>
        <button onClick={() => setSortAsc(v => !v)} className="btn-secondary text-sm py-2 px-3 flex items-center gap-2">
          <ArrowUpDown size={14} /> {sortAsc ? 'Crescente' : 'Decrescente'}
        </button>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {sorted.map(item => (
            <article key={item.id} className="group bg-dark-800/50 border border-dark-700/50 rounded-xl overflow-hidden hover:border-accent-500/40 transition-all duration-200">
              <div className="aspect-2/3 bg-dark-700 overflow-hidden relative">
                {item.cover_url ? (
                  <img src={item.cover_url} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-dark-500 text-xs">Sem capa</div>
                )}
                <div className="absolute top-2 left-2 flex gap-1">
                  {!!item.is_gold && <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-dark-950/90 border border-dark-500/60 shadow-md text-yellow-400">🏆</span>}
                  {!!(item as any).mission_complete && !!(item as any).mission_id && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-dark-950/90 border border-dark-500/60 shadow-md text-green-400">🎯</span>
                  )}
                </div>
                <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-dark-950/90 border border-dark-500/60 shadow-md text-xs font-bold">
                  <span className={getRatingColor(item.rating)}>{item.rating}</span>
                </div>
              </div>
              <div className="p-3">
                <h3 className="font-semibold text-dark-100 line-clamp-1" title={item.name}>{item.name}</h3>
                <p className="text-xs text-dark-400 mt-1 line-clamp-1">{item.console} • {item.genre}</p>
                <p className="text-xs text-dark-500 mt-1 line-clamp-1" title={item.completion_condition}>{item.completion_condition}</p>
                <div className="mt-2 text-[11px] text-dark-400 flex items-center justify-between">
                  <span className="font-mono">{formatDateBR(item.completion_date)}</span>
                  <span className="font-mono">{item.play_time}</span>
                </div>
                <div className="mt-1 text-[11px] text-dark-400">Dificuldade: <span className={getDifficultyColor(item.difficulty)}>{item.difficulty}</span></div>
                <div className="mt-2 flex items-center justify-end gap-1">
                  <button onClick={() => openEdit(item)} className="p-1.5 rounded-sm hover:bg-dark-700" title="Editar">
                    <Edit3 size={14} className="text-dark-400 hover:text-accent-400" />
                  </button>
                  <button onClick={() => setDeleteTarget(item)} className="p-1.5 rounded-sm hover:bg-dark-700" title="Excluir">
                    <Trash2 size={14} className="text-dark-400 hover:text-red-400" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
        {sorted.length === 0 && (
          <div className="text-center text-dark-400 py-12">Nenhum jogo encontrado</div>
        )}
      </div>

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
                  <p className="text-xs text-dark-400 mb-1">🏢 {formData.developer}</p>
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
              <span className="text-sm text-dark-200">🏆 Gold / Platina</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.mission_complete}
                disabled={!(formData as any).mission_id}
                onChange={e => setFormData(f => ({ ...f, mission_complete: e.target.checked }))}
                className="accent-green-400 w-4 h-4 disabled:opacity-50"
              />
              <span className="text-sm text-dark-200">✔ Missão Completa</span>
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
    </div>
  );
}
