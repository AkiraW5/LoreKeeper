import React, { useEffect, useState } from 'react';
import { getTheme, onThemeChange, setTheme, isSplashEnabled, setSplashEnabled, type ThemeMode } from '../lib/theme';
import { version } from '../../package.json';
import { SOUND_KEY } from '../components/AchievementToast';
import { PageHead, Win, Switch, Seg, Page, N } from '../components/aero';

const UPDATE_MESSAGES: Record<UpdateCheckResult['status'], string> = {
  latest: 'Você está na versão mais recente.',
  available: '',
  unsupported: 'Atualização automática só funciona no app instalado (não no portable nem no modo dev).',
  error: 'Não foi possível procurar atualizações agora.',
};

type Config = Record<string, string | undefined>;
type Led = 'on' | 'fb' | 'off';
const LED_TEXT: Record<Led, string> = { on: 'Ativo', fb: 'Reserva', off: 'Sem chave' };

/** Campo de chave: oculto por padrão, com o link "Mostrar" da prévia. */
function KeyField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className="flex flex-1 min-w-0 items-center gap-2.5">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="input-field font-mono text-xs flex-1 min-w-0"
        placeholder={placeholder}
        aria-label={placeholder}
        spellCheck={false}
      />
      <button type="button" className="lnk" onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Mostrar'}</button>
    </span>
  );
}

function Source({ led, name, kind, text, children }: {
  led: Led; name: string; kind: string; text: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <div className="src">
      <span className={`led ${led}`} aria-hidden="true" />
      <div><b>{name} <span>{kind}</span></b><p>{text}</p></div>
      <span className="st">{LED_TEXT[led]}</span>
      {children && <div className="key flex-wrap mt-1.5">{children}</div>}
    </div>
  );
}

export default function SettingsPage() {
  const [dbPath, setDbPath] = useState('');
  const [customFolder, setCustomFolder] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [saved, setSaved] = useState<Config>({});
  const [draft, setDraft] = useState<Config>({});
  const [justSaved, setJustSaved] = useState<string | null>(null);
  const [updateCheck, setUpdateCheck] = useState<UpdateCheckResult | 'checking' | null>(null);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off');
  const [theme, setThemeState] = useState<ThemeMode>(getTheme);
  const [splashOn, setSplashOn] = useState(isSplashEnabled);

  useEffect(() => onThemeChange(setThemeState), []);
  useEffect(() => {
    const sync = () => setSoundOn(localStorage.getItem(SOUND_KEY) !== 'off');
    window.addEventListener('lk-sound', sync);
    return () => window.removeEventListener('lk-sound', sync);
  }, []);
  useEffect(() => { loadSettings(); }, []);

  async function loadSettings() {
    const [path, config] = await Promise.all([
      window.api.settings.getDbPath(),
      window.api.settings.getConfig(),
    ]);
    setDbPath(path);
    setCustomFolder(config.dbFolder || null);
    setSaved(config);
    setDraft(config);
  }

  async function selectFolder() {
    const folder = await window.api.settings.selectDbFolder();
    if (!folder) return;
    setLoading(true);
    setMessage(null);
    try {
      const result = await window.api.settings.setDbFolder(folder);
      if (result.success) {
        setCustomFolder(folder);
        setDbPath(result.newPath);
        setMessage({ text: 'Pasta alterada com sucesso! O banco de dados foi movido.', type: 'success' });
      }
    } catch (err: any) {
      setMessage({ text: `Erro ao alterar pasta: ${err.message}`, type: 'error' });
    }
    setLoading(false);
  }

  async function resetToDefault() {
    setLoading(true);
    setMessage(null);
    try {
      const result = await window.api.settings.setDbFolder(null);
      if (result.success) {
        setCustomFolder(null);
        setDbPath(result.newPath);
        setMessage({ text: 'Restaurado para a pasta padrão.', type: 'success' });
      }
    } catch (err: any) {
      setMessage({ text: `Erro: ${err.message}`, type: 'error' });
    }
    setLoading(false);
  }

  async function saveKeys(group: string, keys: string[]) {
    for (const k of keys) await window.api.config.set(k, (draft[k] || '').trim());
    setSaved(s => ({ ...s, ...Object.fromEntries(keys.map(k => [k, (draft[k] || '').trim()])) }));
    setJustSaved(group);
    setTimeout(() => setJustSaved(null), 2000);
  }

  async function checkForUpdates() {
    setUpdateCheck('checking');
    setUpdateCheck(await window.api.updates.check());
  }

  function toggleSound(on: boolean) {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    setSoundOn(on);
    window.dispatchEvent(new Event('lk-sound'));
  }

  function toggleSplash(on: boolean) {
    setSplashEnabled(on);
    setSplashOn(on);
  }

  const field = (key: string) => ({
    value: draft[key] || '',
    onChange: (v: string) => setDraft(d => ({ ...d, [key]: v })),
  });
  const dirty = (keys: string[]) => keys.some(k => (draft[k] || '').trim() !== (saved[k] || ''));
  const SaveBtn = ({ group, keys }: { group: string; keys: string[] }) => (
    <button type="button" className="btn-primary btn-sm" onClick={() => saveKeys(group, keys)} disabled={!dirty(keys)}>
      {justSaved === group ? 'Salvo' : 'Salvar'}
    </button>
  );

  const igdbOn = !!(saved.igdbClientId && saved.igdbClientSecret);
  const rawgOn = !!saved.rawgApiKey;
  const tmdbOn = !!saved.tmdbApiKey;
  const activeSources = [igdbOn || rawgOn, tmdbOn, true].filter(Boolean).length;

  return (
    <Page>
      <PageHead title="Configurações" meta={['Seu LoreKeeper, do seu jeito', <><N>{activeSources}</N> de <N>3</N> fontes ativas</>]} />

      <div className="cols" style={{ marginTop: 22 }}>
        <div>
          <Win title="Banco de dados" meta={customFolder ? 'pasta própria' : 'padrão'}>
            <p className="note">Onde seus dados ficam</p>
            <div className="path">{dbPath || 'Carregando…'}</div>
            {customFolder && (
              <p className="note">Sincronizando com a pasta <span className="dot">{customFolder}</span></p>
            )}
            <div className="flex flex-wrap gap-2.5 mt-2">
              {customFolder && (
                <button type="button" className="btn-secondary" onClick={resetToDefault} disabled={loading}>Restaurar padrão</button>
              )}
              <button type="button" className="btn-primary" onClick={selectFolder} disabled={loading}>
                {customFolder ? 'Alterar pasta' : 'Usar pasta na nuvem'}
              </button>
            </div>
            {message && <p className={`note mt-3 ${message.type === 'error' ? 'warn' : ''}`} role="status">{message.text}</p>}
            <p className="note mt-3">
              Escolha uma pasta do Google Drive, OneDrive ou Dropbox para abrir seus dados em qualquer computador.
            </p>
          </Win>

          <Win title="Fontes de metadados" meta="04" i={1}>
            <div className="srcs">
              <Source led={igdbOn ? 'on' : 'off'} name="IGDB" kind="Jogos" text={<>Capas, gêneros e plataformas. Usado primeiro na busca. Crie um app em <span className="font-mono">dev.twitch.tv/console</span> (redirect <span className="font-mono">http://localhost</span>).</>}>
                <KeyField {...field('igdbClientId')} placeholder="Client ID" />
                <KeyField {...field('igdbClientSecret')} placeholder="Client Secret" />
                <SaveBtn group="igdb" keys={['igdbClientId', 'igdbClientSecret']} />
              </Source>
              <Source led={rawgOn ? (igdbOn ? 'fb' : 'on') : 'off'} name="RAWG.io" kind="Jogos" text={<>{igdbOn ? 'Reserva quando o IGDB não acha.' : 'Usado na busca de jogos enquanto o IGDB não estiver configurado.'} Chave grátis em <span className="font-mono">rawg.io/apidocs</span>.</>}>
                <KeyField {...field('rawgApiKey')} placeholder="API key do RAWG" />
                <SaveBtn group="rawg" keys={['rawgApiKey']} />
              </Source>
              <Source led={tmdbOn ? 'on' : 'off'} name="TMDB" kind="Filmes, séries e animes" text={<>Pôsteres, sinopses e elenco em português. Chave em <span className="font-mono">themoviedb.org</span>, Settings, API.</>}>
                <KeyField {...field('tmdbApiKey')} placeholder="API key do TMDB" />
                <SaveBtn group="tmdb" keys={['tmdbApiKey']} />
              </Source>
              <Source led="on" name="Google Books" kind="Livros" text="Funciona sem chave, com limite diário." />
            </div>
          </Win>
        </div>

        <div>
          <Win title="Preferências" hot i={2}>
            <div className="prefs">
              <div className="pref">
                <span><b>Som de conquista</b><small>Toca um aviso curto ao desbloquear</small></span>
                <Switch on={soundOn} onChange={toggleSound} label="Som de conquista" />
              </div>
              <div className="pref">
                <span><b>Tela de abertura</b><small>Mostrar ao iniciar o app</small></span>
                <Switch on={splashOn} onChange={toggleSplash} label="Tela de abertura" />
              </div>
              <div className="pref">
                <span><b>Tema</b><small>Dia ou Noite</small></span>
                <Seg items={[{ key: 'day', label: 'Dia' }, { key: 'night', label: 'Noite' }]} value={theme} onChange={setTheme} label="Tema" />
              </div>
            </div>
          </Win>

          <Win title="Sobre" meta={`v${version}`} i={3}>
            <p className="note">LoreKeeper, feito no Brasil, 100% offline. Jogos, filmes, séries, animes, mangás e livros.</p>
            <div className="flex flex-wrap gap-2.5 mt-2">
              <button type="button" className="btn-secondary" onClick={() => window.api.updates.openNotes(version)}>Novidades</button>
              <button type="button" className="btn-primary" onClick={checkForUpdates} disabled={updateCheck === 'checking'}>
                {updateCheck === 'checking' ? <><span className="spin" aria-hidden="true" />Procurando…</> : 'Procurar atualizações'}
              </button>
            </div>
            {updateCheck && updateCheck !== 'checking' && (
              <p className="note mt-3" aria-live="polite">
                {updateCheck.status === 'available'
                  ? <>Versão <span className="dot">v{updateCheck.version}</span> disponível. Use o aviso no canto da tela para atualizar.</>
                  : UPDATE_MESSAGES[updateCheck.status]}
              </p>
            )}
          </Win>
        </div>
      </div>
    </Page>
  );
}
