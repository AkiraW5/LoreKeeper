import React, { useEffect, useState } from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import { PageHead, Empty, Page, N, pad2 } from '../components/aero';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import { MainMission } from '../types';
import { generateId, formatDateBR } from '../lib/utils';

const defaultMission: Omit<MainMission, 'id' | 'created_at' | 'updated_at'> = {
  name: '',
  description: '',
  total_games: 0,
  completed_games: 0,
  target_date: '',
  cover_url: '',
};

export default function MissionsPage() {
  const [missions, setMissions] = useState<MainMission[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MainMission | null>(null);
  const [formData, setFormData] = useState(defaultMission);
  const [deleteTarget, setDeleteTarget] = useState<MainMission | null>(null);

  useEffect(() => { loadMissions(); }, []);

  async function loadMissions() {
    const data = await window.api.db.getAll('main_missions', 'created_at DESC');
    setMissions(data);
  }

  function openAdd() {
    setEditing(null);
    setFormData({ ...defaultMission });
    setModalOpen(true);
  }

  function openEdit(m: MainMission) {
    setEditing(m);
    setFormData({
      name: m.name,
      description: m.description,
      total_games: m.total_games,
      completed_games: m.completed_games,
      target_date: m.target_date,
      cover_url: (m as any).cover_url || '',
    });
    setModalOpen(true);
  }

  async function save() {
    if (!formData.name.trim()) return;
    const data = { ...formData, updated_at: new Date().toISOString() };
    if (editing) {
      await window.api.db.update('main_missions', editing.id, data);
    } else {
      await window.api.db.insert('main_missions', {
        id: generateId(),
        ...data,
        created_at: new Date().toISOString(),
      });
    }
    setModalOpen(false);
    loadMissions();
  }

  async function deleteMission() {
    if (!deleteTarget) return;
    await window.api.db.delete('main_missions', deleteTarget.id);
    setDeleteTarget(null);
    loadMissions();
  }

  async function syncFromGames(mission: MainMission) {
    // Count games linked to THIS mission and marked with mission_complete
    const result = await window.api.db.queryOne(
      'SELECT COUNT(*) as count FROM completed_games WHERE mission_id = ? AND mission_complete = 1',
      [mission.id]
    );
    const completedCount = result?.count || 0;
    await window.api.db.update('main_missions', mission.id, {
      completed_games: completedCount,
      updated_at: new Date().toISOString(),
    });
    loadMissions();
  }

  const active = missions.filter(m => m.completed_games < m.total_games || m.total_games === 0).length;
  const done = missions.length - active;
  const deadline = (raw: string) => {
    if (!raw) return <>sem prazo</>;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return <>prazo {formatDateBR(raw)}</>;
    const n = Math.ceil((d.getTime() - Date.now()) / 864e5);
    return n > 0 ? <>faltam <b className="dot">{n}</b> dias</> : <>prazo encerrado</>;
  };

  return (
    <Page>
      <PageHead
        title="Missões"
        meta={[<><N>{pad2(active)}</N> ativas</>, <><N>{pad2(done)}</N> {done === 1 ? 'cumprida' : 'cumpridas'}</>]}
        actions={<button onClick={openAdd} className="btn">Nova missão</button>}
      />

      {missions.length === 0 ? (
        <div className="card" style={{ marginTop: 22 }}><div className="pad" style={{ paddingTop: 18 }}>
          <Empty title="Nenhuma missão criada" text="Crie uma missão para acompanhar quantos jogos você quer zerar." action={<button className="btn" onClick={openAdd}>Nova missão</button>} />
        </div></div>
      ) : (
        <div className="mgrid">
          {missions.map((m, i) => {
            const isComplete = m.total_games > 0 && m.completed_games >= m.total_games;
            const cells = Math.max(1, Math.min(m.total_games || 1, 60));
            const on = m.total_games > 0 ? Math.round((Math.min(m.completed_games, m.total_games) / m.total_games) * cells) : 0;
            return (
              <div key={m.id} className={`card mis ${isComplete ? 'ok' : ''}`} style={{ ['--i' as any]: i }}>
                <div className="ct">
                  <h2>{m.name}</h2>
                  <span className="dot">{m.completed_games}/{m.total_games}</span>
                  <div className="wb" aria-hidden="true"><i /><i /><i /></div>
                </div>
                <div className="pad">
                  <div className="flex gap-3">
                    {m.cover_url && <img src={m.cover_url} alt="" className="w-12 h-16 object-cover rounded-sm shrink-0" />}
                    {m.description && <p className="note">{m.description}</p>}
                  </div>
                  <div className="cells" style={{ ['--n' as any]: cells }}>
                    {Array.from({ length: cells }, (_, k) => <i key={k} className={k < on ? 'on' : ''} style={{ ['--k' as any]: k }} />)}
                  </div>
                  <div className="mrow">
                    <span>{isComplete ? <span className="stamp">✱ missão cumprida</span> : deadline(m.target_date)}</span>
                    <span className="inline-flex items-center gap-1">
                      {!isComplete && <button type="button" className="btn ghost sm2" onClick={() => syncFromGames(m)}>Sincronizar com zerados</button>}
                      <button type="button" className="icon-btn" onClick={() => openEdit(m)} title="Editar" aria-label="Editar missão"><Edit3 size={14} /></button>
                      <button type="button" className="icon-btn" onClick={() => setDeleteTarget(m)} title="Excluir" aria-label="Excluir missão"><Trash2 size={14} /></button>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Editar Missão' : 'Nova Missão'} width="max-w-lg">
        <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Foto da Missão</label>
              <div className="flex items-center gap-3">
                <input type="text" value={formData.cover_url} onChange={e => setFormData(f => ({ ...f, cover_url: e.target.value }))} placeholder="URL da imagem (ou use Selecionar)" className="input-field" />
                <button onClick={async () => {
                  const p = await (window as any).api.settings.selectImage();
                  if (p) setFormData(f => ({ ...f, cover_url: p }));
                }} className="btn-secondary">Selecionar</button>
              </div>
            </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Nome da Missão</label>
            <input
              type="text"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              className="input-field"
              placeholder="Ex: Zerar 100 jogos em 2026"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Descrição</label>
            <textarea
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              className="input-field"
              rows={2}
              placeholder="Descrição opcional..."
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Total de Jogos (Meta)</label>
              <input
                type="number"
                value={formData.total_games}
                onChange={e => setFormData({ ...formData, total_games: Number(e.target.value) })}
                className="input-field"
                min={0}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-dark-300 mb-1">Jogos Concluídos</label>
              <input
                type="number"
                value={formData.completed_games}
                onChange={e => setFormData({ ...formData, completed_games: Number(e.target.value) })}
                className="input-field"
                min={0}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-dark-300 mb-1">Data Limite</label>
            <input
              type="date"
              value={formData.target_date}
              onChange={e => setFormData({ ...formData, target_date: e.target.value })}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={() => setModalOpen(false)} className="btn-secondary">Cancelar</button>
          <button onClick={save} className="btn-primary">{editing ? 'Salvar' : 'Criar Missão'}</button>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteMission}
        title="Excluir Missão"
        message={`Tem certeza que deseja excluir "${deleteTarget?.name}"?`}
      />
    </Page>
  );
}
