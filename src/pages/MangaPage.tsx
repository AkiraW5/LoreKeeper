import React, { useEffect, useRef, useState } from 'react';
import { Plus, Trash2, Edit3, BookOpen } from 'lucide-react';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import SearchBar from '../components/SearchBar';
import ApiSearchBox from '../components/ApiSearchBox';
import { Manga, MEDIA_GENRES, ratingLabel } from '../types';
import { generateId, getRatingColor, getStatusColor } from '../lib/utils';

const defaultItem: Omit<Manga, 'id' | 'created_at' | 'updated_at'> = {
  title: '', genre: 'Ação', type: 'Mangá',
  chapters_read: 0, total_chapters: 0,
  volumes_read: 0, total_volumes: 0,
  status: 'Planejado', rating: null, author: '',
  start_date: '', end_date: '', notes: '',
  cover_url: '',
};

const STATUS_LIST = ['Lendo', 'Concluído', 'Dropado', 'Pausado', 'Planejado'] as const;
const MANGA_TYPES = ['Mangá', 'Manhwa', 'Manhua', 'Webtoon'] as const;

export default function MangaPage() {
  const [items, setItems] = useState<Manga[]>([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Manga | null>(null);
  const [formData, setFormData] = useState(defaultItem);
  const searchResults = useRef<any[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Manga | null>(null);

  useEffect(() => { loadItems(); }, []);
  async function loadItems() { setItems(await window.api.db.getAll('manga', 'updated_at DESC')); }

  function openAdd() { setEditing(null); setFormData({ ...defaultItem }); setModalOpen(true); }
  function openEdit(item: Manga) {
    setEditing(item);
    setFormData({
      title: item.title, genre: item.genre, type: item.type,
      chapters_read: item.chapters_read, total_chapters: item.total_chapters,
      volumes_read: item.volumes_read, total_volumes: item.total_volumes,
      status: item.status, rating: item.rating, author: item.author,
      start_date: item.start_date, end_date: item.end_date, notes: item.notes,
      cover_url: item.cover_url || '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!formData.title.trim()) return;
    const data = { ...formData, updated_at: new Date().toISOString() };
    if (editing) await window.api.db.update('manga', editing.id, data);
    else await window.api.db.insert('manga', { id: generateId(), ...data, created_at: new Date().toISOString() });
    setModalOpen(false); loadItems();
  }

  async function deleteItem() {
    if (!deleteTarget) return;
    await window.api.db.delete('manga', deleteTarget.id);
    setDeleteTarget(null); loadItems();
  }

  const filtered = items.filter(i => {
    const matchSearch = i.title.toLowerCase().includes(search.toLowerCase());
    const matchStatus = !filterStatus || i.status === filterStatus;
    return matchSearch && matchStatus;
  });

  return (
    <div className="p-6 flex flex-col h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-100 flex items-center gap-2">
            <BookOpen size={24} className="text-orange-400" /> Mangás / Manhwas
          </h1>
          <p className="text-sm text-dark-400 mt-1">{items.length} títulos rastreados</p>
        </div>
        <button onClick={openAdd} className="btn-primary flex items-center gap-2"><Plus size={16} /> Adicionar</button>
      </div>

      <div className="flex items-center gap-3 mb-4">
        <div className="w-64"><SearchBar value={search} onChange={setSearch} placeholder="Buscar..." /></div>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="select-field w-36 text-sm py-2">
          <option value="">Status</option>
          {STATUS_LIST.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map(item => (
            <article key={item.id} className="group bg-dark-800/50 border border-dark-700/50 rounded-xl overflow-hidden hover:border-accent-500/40 transition-all duration-200">
              <div className="aspect-2/3 bg-dark-700 overflow-hidden relative">
                {item.cover_url ? (
                  <img src={item.cover_url} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-dark-500 text-xs">Sem capa</div>
                )}
                <span className={`badge border text-[10px] absolute top-2 left-2 ${getStatusColor(item.status)} bg-dark-950/85 border-dark-500/70 shadow-md backdrop-blur-xs`}>{item.status}</span>
                {item.rating && (
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-dark-950/90 border border-dark-500/60 shadow-md text-xs font-bold">
                    <span className={getRatingColor(item.rating)}>{item.rating}</span>
                  </div>
                )}
              </div>

              <div className="p-3">
                <h3 className="font-semibold text-dark-100 line-clamp-1" title={item.title}>{item.title}</h3>
                <p className="text-xs text-dark-400 mt-1 line-clamp-1">{item.type} • {item.genre} {item.author && `• ${item.author}`}</p>

                <div className="mt-2 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-dark-400">Capítulos</span>
                    <span className="text-dark-200">{item.chapters_read} / {item.total_chapters || '?'}</span>
                  </div>
                  <div className="w-full h-1.5 bg-dark-700 rounded-full overflow-hidden">
                    <div className="h-full bg-orange-500 rounded-full" style={{
                      width: `${item.total_chapters > 0 ? (item.chapters_read / item.total_chapters) * 100 : 0}%`
                    }} />
                  </div>
                </div>

                {item.total_volumes > 0 && (
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-dark-400">Volumes</span>
                    <span className="text-dark-200">{item.volumes_read} / {item.total_volumes}</span>
                  </div>
                )}
                {item.rating && (
                  <div className="text-[11px] text-dark-400 mt-2">
                    Nota: <span className={`font-bold ${getRatingColor(item.rating)}`}>{item.rating} ({ratingLabel(item.rating, 'Mangá')})</span>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-end gap-1">
                  <button onClick={() => openEdit(item)} className="p-1.5 rounded-sm hover:bg-dark-700" title="Editar"><Edit3 size={13} className="text-dark-400 hover:text-accent-400" /></button>
                  <button onClick={() => setDeleteTarget(item)} className="p-1.5 rounded-sm hover:bg-dark-700" title="Excluir"><Trash2 size={13} className="text-dark-400 hover:text-red-400" /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
        {filtered.length === 0 && <div className="text-center text-dark-400 py-12">Nenhum título encontrado</div>}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar' : 'Adicionar'}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <ApiSearchBox
              value={formData.title}
              onChange={title => setFormData(f => ({ ...f, title }))}
              placeholder="Ex: One Piece, Solo Leveling..."
              label="Título"
              onSearch={async (query) => {
                const results = await window.api.search.manga(query);
                searchResults.current = results;
                return results.map((r: any, i: number) => ({
                  id: i,
                  title: r.title,
                  subtitle: [r.type, r.author, r.total_chapters ? `${r.total_chapters} caps` : ''].filter(Boolean).join(' • '),
                  cover_url: r.cover_url,
                }));
              }}
              onSelect={(result) => {
                const match = searchResults.current[result.id as number];
                if (!match) return;
                setFormData(f => ({
                  ...f,
                  title: match.title,
                  author: match.author || f.author,
                  cover_url: match.cover_url,
                  genre: match.genre || f.genre,
                  type: match.type || f.type,
                  total_chapters: match.total_chapters || f.total_chapters,
                  total_volumes: match.total_volumes || f.total_volumes,
                }));
              }}
            />
          </div>
          {/* Cover Preview */}
          {formData.cover_url && (
            <div className="col-span-2 flex items-center gap-4 px-3 py-3 bg-dark-700/30 rounded-xl">
              <img src={formData.cover_url} alt="" className="w-20 h-28 object-cover rounded-lg shrink-0 bg-dark-700" />
              {formData.author && <p className="text-xs text-dark-400">✍️ {formData.author}</p>}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Tipo</label>
            <select value={formData.type} onChange={e => setFormData(f => ({ ...f, type: e.target.value as any }))} className="select-field">
              {MANGA_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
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
            <label className="block text-xs font-medium text-dark-300 mb-1">Autor</label>
            <input type="text" value={formData.author} onChange={e => setFormData(f => ({ ...f, author: e.target.value }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Capítulos Lidos</label>
            <input type="number" min={0} value={formData.chapters_read} onChange={e => setFormData(f => ({ ...f, chapters_read: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Total de Capítulos</label>
            <input type="number" min={0} value={formData.total_chapters} onChange={e => setFormData(f => ({ ...f, total_chapters: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Volumes Lidos</label>
            <input type="number" min={0} value={formData.volumes_read} onChange={e => setFormData(f => ({ ...f, volumes_read: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Total de Volumes</label>
            <input type="number" min={0} value={formData.total_volumes} onChange={e => setFormData(f => ({ ...f, total_volumes: parseInt(e.target.value) || 0 }))} className="input-field" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">
              Nota: {formData.rating !== null ? `${formData.rating} (${ratingLabel(formData.rating, 'Mangá')})` : 'Sem nota'}
            </label>
            <input type="range" min={1} max={11} value={formData.rating || 7} onChange={e => setFormData(f => ({ ...f, rating: parseInt(e.target.value) }))} className="w-full accent-accent-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Data Início</label>
            <input type="date" value={formData.start_date} onChange={e => setFormData(f => ({ ...f, start_date: e.target.value }))} className="input-field" />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-dark-600">
          <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
          <button onClick={save} className="btn-primary">{editing ? 'Salvar' : 'Adicionar'}</button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={deleteItem} title="Excluir" message={`Excluir "${deleteTarget?.title}"?`} />
    </div>
  );
}
