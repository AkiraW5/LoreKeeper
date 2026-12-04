import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { Achievement } from '../types';
import { getAchievementRarity, rarityMeta, TrophyRarity } from '../lib/achievements';

export const SOUND_KEY = 'lk:achievementSound';
const SHOW_MS = 5000;

// Arpejo curto gerado na hora (sem arquivo de áudio); raridades maiores ganham mais notas.
const NOTES: Record<TrophyRarity, number[]> = {
  bronze: [659.25, 987.77],
  silver: [587.33, 880, 1174.66],
  gold: [523.25, 783.99, 1046.5, 1567.98],
  platinum: [523.25, 659.25, 783.99, 1046.5, 1567.98],
};

let audio: AudioContext | null = null;

function playChime(rarity: TrophyRarity) {
  if (localStorage.getItem(SOUND_KEY) === 'off') return;
  try {
    audio ??= new AudioContext();
    const now = audio.currentTime;
    NOTES[rarity].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = audio!.createOscillator();
      const gain = audio!.createGain();
      osc.type = i === NOTES[rarity].length - 1 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(audio!.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  } catch { /* sem áudio disponível */ }
}

export default function AchievementToast({ onOpen }: { onOpen: () => void }) {
  const [queue, setQueue] = useState<Achievement[]>([]);
  const current = queue[0];

  useEffect(() => {
    const onUnlocked = (e: Event) => setQueue(q => [...q, ...(e as CustomEvent<Achievement[]>).detail]);
    window.addEventListener('achievements:unlocked', onUnlocked);
    return () => window.removeEventListener('achievements:unlocked', onUnlocked);
  }, []);

  useEffect(() => {
    if (!current) return;
    playChime(getAchievementRarity(current));
    const t = setTimeout(() => setQueue(q => q.slice(1)), SHOW_MS);
    return () => clearTimeout(t);
  }, [current]);

  if (!current) return null;

  const rarity = getAchievementRarity(current);
  const meta = rarityMeta(rarity);

  return (
    <div className="toast show" role="status" aria-live="polite" key={current.id}>
      <button type="button" onClick={() => { setQueue([]); onOpen(); }} className="block w-full text-left" style={{ all: 'unset', display: 'block', width: '100%', cursor: 'pointer' }}>
        <div className="card hot">
          <div className="ct">
            <h2>Conquista{queue.length > 1 ? ` · +${queue.length - 1}` : ''}</h2>
            <span className="dot">+{current.xp} XP</span>
            <div className="wb" aria-hidden="true"><i /><i /><i /></div>
          </div>
          <div className="pad">
            <div className="tb">
              <div className={`medal medal-${rarity}`}><Trophy size={20} strokeWidth={2.4} /></div>
              <div className="min-w-0">
                <b className="truncate">{current.name}</b>
                <p className="truncate">{current.description}</p>
                <p style={{ fontSize: 12 }}>{meta.label}</p>
              </div>
            </div>
          </div>
          <div className="bar"><i style={{ animationDuration: `${SHOW_MS}ms` }} /></div>
        </div>
      </button>
    </div>
  );
}
