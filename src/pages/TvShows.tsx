import React, { useEffect, useState } from 'react';
import { Page } from '../components/aero';
import MediaShelf from '../components/aero/MediaShelf';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ApiSearchBox from '../components/ApiSearchBox';
import { TvShow, MEDIA_GENRES, ratingLabel } from '../types';
import { generateId, formatDateBR } from '../lib/utils';

const defaultItem: Omit<TvShow, 'id' | 'created_at' | 'updated_at'> = {
  title: '', genre: 'Drama', seasons_watched: 0, total_seasons: 1,
  episodes_watched: 0, total_episodes: 0,
  status: 'Planejado', rating: null, platform: '',
  start_date: '', end_date: '', notes: '',
  cover_url: '', overview: '',
};

const STATUS_LIST = ['Assistindo', 'Concluído', 'Dropado', 'Pausado', 'Planejado'] as const;

export default function TvShowsPage() {
  const [items, setItems] = useState<TvShow[]>([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TvShow | null>(null);
  const [formData, setFormData] = useState(defaultItem);
  const [deleteTarget, setDeleteTarget] = useState<TvShow | null>(null);

  useEffect(() => { loadItems(); }, []);
  async function loadItems() { setItems(await window.api.db.getAll('tv_shows', 'updated_at DESC')); }

  function openAdd() { setEditing(null); setFormData({ ...defaultItem }); setModalOpen(true); }
  function openEdit(item: TvShow) {
    setEditing(item);
    setFormData({
      title: item.title, genre: item.genre, seasons_watched: item.seasons_watched,
      total_seasons: item.total_seasons, episodes_watched: item.episodes_watched,
      total_episodes: item.total_episodes, status: item.status, rating: item.rating,
      platform: item.platform, start_date: item.start_date, end_date: item.end_date, notes: item.notes,
      cover_url: item.cover_url || '', overview: item.overview || '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!formData.title.trim()) return;
    const data = { ...formData, updated_at: new Date().toISOString() };
    if (editing) await window.api.db.update('tv_shows', editing.id, data);
    else await window.api.db.insert('tv_shows', { id: generateId(), ...data, created_at: new Date().toISOString() });
    setModalOpen(false); loadItems();
  }

  async function deleteItem() {
    if (!deleteTarget) return;
    await window.api.db.delete('tv_shows', deleteTarget.id);
    setDeleteTarget(null); loadItems();
  }


  return (
    <Page>
      <MediaShelf
        display="rental"
        title="Séries"
        tag="Série"
        doneLabel="concluídas"
        activeStatus="Assistindo"
        statusList={[...STATUS_LIST]}
        search={search}
        onSearch={setSearch}
        status={filterStatus}
        onStatus={setFilterStatus}
        onAdd={openAdd}
        onEdit={openEdit}
        onDelete={setDeleteTarget}
        entries={items.map(item => ({
          id: item.id,
          title: item.title,
          cover: (item as any).cover_url,
          status: item.status,
          date: item.end_date,
          rating: item.rating ?? null,
          raw: item,
          sub: item.platform || '',
          meta: item.total_seasons ? `${item.total_seasons} temp.` : '',
          progress: item.total_episodes ? item.episodes_watched / item.total_episodes : undefined,
          rows: [
          ['Gênero', item.genre],
          ['Temporadas', <span className="dot">{item.seasons_watched}/{item.total_seasons}</span>],
          ['Episódios', <span className="dot">{item.episodes_watched}/{item.total_episodes || '?'}</span>],
          ['Nota', item.rating ? <span className="dot">{item.rating}</span> : ''],
          ['Onde', item.platform],
          ['Terminou em', item.end_date ? <span className="dot">{formatDateBR(item.end_date)}</span> : ''],
        ],
        }))}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Série' : 'Adicionar Série'}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <ApiSearchBox
              value={formData.title}
              onChange={title => setFormData(f => ({ ...f, title }))}
              placeholder="Ex: Breaking Bad, The Office..."
              label="Título"
              onSearch={async (query) => {
                const results = await window.api.search.tvShows(query);
                return results.map((r: any) => ({
                  id: r.tmdb_id,
                  title: r.title,
                  subtitle: `${r.year || 'N/A'}`,
                  cover_url: r.cover_url,
                }));
              }}
              onSelect={async (result) => {
                setFormData(f => ({ ...f, title: result.title, cover_url: result.cover_url }));
                const details = await window.api.search.tvShowDetails(result.id as number);
                if (details) {
                  setFormData(f => ({
                    ...f,
                    title: details.title,
                    cover_url: details.cover_url,
                    overview: details.overview,
                    total_seasons: details.total_seasons || f.total_seasons,
                    total_episodes: details.total_episodes || f.total_episodes,
                  }));
                }
              }}
            />
          </div>
          {/* Cover Preview */}
          {formData.cover_url && (
            <div className="col-span-2 flex items-start gap-4 px-3 py-3 bg-dark-700/30 rounded-xl">
              <img src={formData.cover_url} alt="" className="w-20 h-28 object-cover rounded-lg shrink-0 bg-dark-700" />
              <div className="min-w-0 flex-1">
                {formData.overview && <p className="text-xs text-dark-400 line-clamp-4 leading-relaxed">{formData.overview}</p>}
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Gênero</label>
            <select value={formData.genre} onChange={e => setFormData(f => ({ ...f, genre: e.target.value }))} className="select-field">
              {MEDIA_GENRES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Status</label>
            <select value={formData.status} onChange={e => setFormData(f => ({ ...f, status: e.target.value as any }))} className="select-field">
              {STATUS_LIST.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Temporadas Assistidas</label>
            <input type="number" min={0} value={formData.seasons_watched} onChange={e => setFormData(f => ({ ...f, seasons_watched: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Total de Temporadas</label>
            <input type="number" min={1} value={formData.total_seasons} onChange={e => setFormData(f => ({ ...f, total_seasons: parseInt(e.target.value) || 1 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Episódios Assistidos</label>
            <input type="number" min={0} value={formData.episodes_watched} onChange={e => setFormData(f => ({ ...f, episodes_watched: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Total de Episódios</label>
            <input type="number" min={0} value={formData.total_episodes} onChange={e => setFormData(f => ({ ...f, total_episodes: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">
              Nota: {formData.rating !== null ? `${formData.rating} (${ratingLabel(formData.rating, 'Série')})` : 'Sem nota'}
            </label>
            <input type="range" min={1} max={11} value={formData.rating || 7} onChange={e => setFormData(f => ({ ...f, rating: parseInt(e.target.value) }))} className="w-full accent-accent-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Plataforma</label>
            <input type="text" value={formData.platform} onChange={e => setFormData(f => ({ ...f, platform: e.target.value }))} className="input-field" placeholder="Netflix, HBO, etc." />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Data Início</label>
            <input type="date" value={formData.start_date} onChange={e => setFormData(f => ({ ...f, start_date: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Data Fim</label>
            <input type="date" value={formData.end_date} onChange={e => setFormData(f => ({ ...f, end_date: e.target.value }))} className="input-field" />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-dark-600">
          <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
          <button onClick={save} className="btn-primary">{editing ? 'Salvar' : 'Adicionar'}</button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={deleteItem} title="Excluir Série" message={`Excluir "${deleteTarget?.title}"?`} />
    </Page>
  );
}
