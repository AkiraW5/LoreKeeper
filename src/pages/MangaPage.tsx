import React, { useEffect, useRef, useState } from 'react';
import { Page } from '../components/aero';
import MediaShelf from '../components/aero/MediaShelf';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ApiSearchBox from '../components/ApiSearchBox';
import { Manga, MEDIA_GENRES, ratingLabel } from '../types';
import { generateId, formatDateBR } from '../lib/utils';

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


  return (
    <Page>
      <MediaShelf
        display="books"
        title="Mangás"
        tag="Mangá"
        doneLabel="concluídos"
        activeStatus="Lendo"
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
          sub: item.author || '',
          meta: item.total_volumes ? `vol. ${item.volumes_read}/${item.total_volumes}` : item.type,
          size: 180,
          progress: item.total_chapters ? item.chapters_read / item.total_chapters : undefined,
          rows: [
          ['Tipo', item.type],
          ['Gênero', item.genre],
          ['Autor', item.author],
          ['Capítulos', <span className="dot">{item.chapters_read}/{item.total_chapters || '?'}</span>],
          ['Volumes', item.total_volumes > 0 ? <span className="dot">{item.volumes_read}/{item.total_volumes}</span> : ''],
          ['Nota', item.rating ? <span className="dot">{item.rating}</span> : ''],
          ['Terminou em', item.end_date ? <span className="dot">{formatDateBR(item.end_date)}</span> : ''],
        ],
        }))}
      />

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
              {formData.author && <p className="text-xs text-dark-400">por {formData.author}</p>}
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
    </Page>
  );
}
