import React, { useEffect, useState } from 'react';
import { Page } from '../components/aero';
import MediaShelf from '../components/aero/MediaShelf';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ApiSearchBox from '../components/ApiSearchBox';
import { Movie, MEDIA_GENRES, ratingLabel } from '../types';
import { generateId, formatDateBR } from '../lib/utils';

const defaultMovie: Omit<Movie, 'id' | 'created_at' | 'updated_at'> = {
  title: '',
  genre: 'Ação',
  director: '',
  year: new Date().getFullYear(),
  status: 'Planejado',
  watch_date: '',
  duration_min: 120,
  rating: 7,
  platform: '',
  notes: '',
  cover_url: '',
  overview: '',
};

const STATUS_LIST = ['Assistindo', 'Concluído', 'Dropado', 'Pausado', 'Planejado'] as const;

const MOVIE_GENRE_MAP: Record<string, string> = {
  'Ação': 'Ação', 'Aventura': 'Aventura', 'Animação': 'Animação', 'Comédia': 'Comédia',
  'Crime': 'Crime', 'Documentário': 'Documentário', 'Drama': 'Drama',
  'Família': 'Família', 'Fantasia': 'Fantasia', 'História': 'História',
  'Terror': 'Terror', 'Música': 'Música', 'Mistério': 'Mistério',
  'Romance': 'Romance', 'Ficção científica': 'Ficção', 'Cinema TV': 'Drama',
  'Thriller': 'Thriller', 'Guerra': 'Guerra', 'Faroeste': 'Western',
  'Action': 'Ação', 'Adventure': 'Aventura', 'Animation': 'Animação', 'Comedy': 'Comédia',
  'Documentary': 'Documentário', 'Family': 'Família', 'Fantasy': 'Fantasia',
  'History': 'História', 'Horror': 'Terror', 'Music': 'Música', 'Mystery': 'Mistério',
  'Science Fiction': 'Ficção', 'War': 'Guerra', 'Western': 'Western',
};

export default function MoviesPage() {
  const [items, setItems] = useState<Movie[]>([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Movie | null>(null);
  const [formData, setFormData] = useState(defaultMovie);
  const [deleteTarget, setDeleteTarget] = useState<Movie | null>(null);

  useEffect(() => { loadItems(); }, []);

  async function loadItems() {
    setItems(await window.api.db.getAll('movies', 'updated_at DESC'));
  }

  function openAdd() { setEditing(null); setFormData({ ...defaultMovie }); setModalOpen(true); }

  function openEdit(item: Movie) {
    setEditing(item);
    setFormData({
      title: item.title, genre: item.genre, director: item.director, year: item.year,
      status: item.status || 'Concluído',
      watch_date: item.watch_date, duration_min: item.duration_min, rating: item.rating,
      platform: item.platform, notes: item.notes,
      cover_url: item.cover_url || '', overview: item.overview || '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!formData.title.trim()) return;
    const data = { ...formData, updated_at: new Date().toISOString() };
    if (editing) {
      await window.api.db.update('movies', editing.id, data);
    } else {
      await window.api.db.insert('movies', { id: generateId(), ...data, created_at: new Date().toISOString() });
    }
    setModalOpen(false);
    loadItems();
  }

  async function deleteItem() {
    if (!deleteTarget) return;
    await window.api.db.delete('movies', deleteTarget.id);
    setDeleteTarget(null);
    loadItems();
  }


  return (
    <Page>
      <MediaShelf
        display="rental"
        title="Filmes"
        tag="Filme"
        doneLabel="assistidos"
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
          date: item.watch_date,
          rating: item.rating ?? null,
          raw: item,
          year: item.year,
          sub: [item.year || '', item.director].filter(Boolean).join(' · '),
          meta: item.duration_min ? `${item.duration_min} min` : '',
          rows: [
          ['Gênero', item.genre],
          ['Ano', item.year ? <span className="dot">{item.year}</span> : ''],
          ['Direção', item.director],
          ['Assistido em', item.watch_date ? <span className="dot">{formatDateBR(item.watch_date)}</span> : ''],
          ['Duração', <span className="dot">{item.duration_min} min</span>],
          ['Nota', item.rating ? <span className="dot">{item.rating}</span> : ''],
          ['Onde', item.platform],
        ],
        }))}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Filme' : 'Adicionar Filme'}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <ApiSearchBox
              value={formData.title}
              onChange={title => setFormData(f => ({ ...f, title }))}
              placeholder="Ex: Interestelar, Matrix..."
              label="Título"
              onSearch={async (query) => {
                const results = await window.api.search.movies(query);
                return results.map((r: any) => ({
                  id: r.tmdb_id,
                  title: r.title,
                  subtitle: `${r.year || 'N/A'}`,
                  cover_url: r.cover_url,
                }));
              }}
              onSelect={async (result) => {
                setFormData(f => ({ ...f, title: result.title, cover_url: result.cover_url }));
                const details = await window.api.search.movieDetails(result.id as number);
                if (details) {
                  const matchedGenre = details.genres
                    .map((g: string) => MOVIE_GENRE_MAP[g])
                    .find((g: string | undefined) => g && MEDIA_GENRES.includes(g)) || formData.genre;
                  setFormData(f => ({
                    ...f,
                    title: details.title,
                    cover_url: details.cover_url,
                    overview: details.overview,
                    year: details.year || f.year,
                    director: details.director || f.director,
                    duration_min: details.duration_min || f.duration_min,
                    genre: matchedGenre,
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
                {formData.director && <p className="text-xs text-dark-400 mb-1">Direção: {formData.director}</p>}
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
            <label className="block text-xs font-medium text-dark-300 mb-1">Diretor</label>
            <input type="text" value={formData.director} onChange={e => setFormData(f => ({ ...f, director: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Ano</label>
            <input type="number" value={formData.year} onChange={e => setFormData(f => ({ ...f, year: parseInt(e.target.value) || 2024 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Status</label>
            <select value={formData.status} onChange={e => setFormData(f => ({ ...f, status: e.target.value as Movie['status'] }))} className="select-field">
              {STATUS_LIST.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">{formData.status === 'Concluído' ? 'Data que Assistiu' : 'Data (opcional)'}</label>
            <input type="date" value={formData.watch_date} onChange={e => setFormData(f => ({ ...f, watch_date: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Duração (minutos)</label>
            <input type="number" value={formData.duration_min} onChange={e => setFormData(f => ({ ...f, duration_min: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Nota: {formData.rating} ({ratingLabel(formData.rating, 'Filme')})</label>
            <input type="range" min={1} max={11} value={formData.rating} onChange={e => setFormData(f => ({ ...f, rating: parseInt(e.target.value) }))} className="w-full accent-accent-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Plataforma</label>
            <input type="text" value={formData.platform} onChange={e => setFormData(f => ({ ...f, platform: e.target.value }))} className="input-field" placeholder="Netflix, Cinema, etc." />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-medium text-dark-300 mb-1">Notas</label>
            <textarea value={formData.notes} onChange={e => setFormData(f => ({ ...f, notes: e.target.value }))} className="input-field resize-none h-20" />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-dark-600">
          <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
          <button onClick={save} className="btn-primary">{editing ? 'Salvar' : 'Adicionar'}</button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={deleteItem} title="Excluir Filme" message={`Excluir "${deleteTarget?.title}"?`} />
    </Page>
  );
}
