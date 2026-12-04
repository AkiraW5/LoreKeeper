// Modo Dia/Noite e preferências de aparência, guardados no próprio navegador do app.
export type ThemeMode = 'day' | 'night';

const THEME_KEY = 'lk-theme';
const SPLASH_KEY = 'lk-splash-off';

export function getTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_KEY) === 'day' ? 'day' : 'night';
  } catch {
    return 'night';
  }
}

export function applyTheme(mode: ThemeMode) {
  document.documentElement.classList.toggle('night', mode === 'night');
}

const listeners = new Set<(m: ThemeMode) => void>();

export function onThemeChange(cb: (m: ThemeMode) => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/** Troca o modo com a varredura de CRT (a troca acontece no meio da passada). */
export function setTheme(mode: ThemeMode) {
  if (getTheme() === mode && document.documentElement.classList.contains('night') === (mode === 'night')) return;
  try { localStorage.setItem(THEME_KEY, mode); } catch { /* sem armazenamento */ }
  const done = () => { applyTheme(mode); listeners.forEach(cb => cb(mode)); };
  if (prefersReducedMotion()) { done(); return; }
  const scan = document.createElement('div');
  scan.className = 'theme-scan';
  document.body.appendChild(scan);
  setTimeout(done, 260);
  setTimeout(() => scan.remove(), 760);
}

export function isSplashEnabled() {
  try { return localStorage.getItem(SPLASH_KEY) !== '1'; } catch { return true; }
}

export function setSplashEnabled(on: boolean) {
  try { localStorage.setItem(SPLASH_KEY, on ? '' : '1'); } catch { /* sem armazenamento */ }
}
