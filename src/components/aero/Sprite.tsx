import { ACH_SYMBOLS } from './achMeta';

// Sprite com os ícones de ladrilho do menu (portados da prévia).
const SPRITE = `<linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ad9ff"/><stop offset=".5" stop-color="#2a9fea"/><stop offset="1" stop-color="#0b62b3"/></linearGradient>
<symbol id="tile" viewBox="0 0 22 22"><rect x=".5" y=".5" width="21" height="21" rx="5" fill="url(#gl)" stroke="#08487f"/><path d="M2.5 7c0-2.5 1.5-4.5 4-4.5h9c2.5 0 4 2 4 4.5v1.5h-17z" fill="#fff" opacity=".45"/></symbol>
<symbol id="i-game" viewBox="0 0 22 22"><use href="#tile"/><path d="M5 9.5h12a2 2 0 0 1 2 2V15a1.6 1.6 0 0 1-2.8 1L14 14H8l-2.2 2A1.6 1.6 0 0 1 3 15v-3.5a2 2 0 0 1 2-2z" fill="#fff"/><path d="M6.5 11v3M5 12.5h3" stroke="#0b62b3" stroke-width="1.2"/><circle cx="15" cy="12" r="1" fill="#0b62b3"/></symbol>
<symbol id="i-film" viewBox="0 0 22 22"><use href="#tile"/><rect x="5" y="6" width="12" height="11" rx="1" fill="#fff"/><path d="M6.5 7.5h1M6.5 10h1M6.5 12.5h1M6.5 15h1M14.5 7.5h1M14.5 10h1M14.5 12.5h1M14.5 15h1" stroke="#0b62b3" stroke-width="1.2"/></symbol>
<symbol id="i-tv" viewBox="0 0 22 22"><use href="#tile"/><path d="M8 6l3 3 3-3" stroke="#fff" stroke-width="1.3" fill="none"/><rect x="4.5" y="9" width="13" height="8.5" rx="1.5" fill="#fff"/><rect x="6" y="10.5" width="8" height="5.5" rx="1" fill="#1683d8"/></symbol>
<symbol id="i-play" viewBox="0 0 22 22"><use href="#tile"/><circle cx="11" cy="12" r="6" fill="#fff"/><path d="M9.5 9.3v5.4l4.3-2.7z" fill="#1683d8"/></symbol>
<symbol id="i-manga" viewBox="0 0 22 22"><use href="#tile"/><path d="M4 8c2.5-1 5-1 7 .5 2-1.5 4.5-1.5 7-.5v9c-2.5-1-5-1-7 .5-2-1.5-4.5-1.5-7-.5z" fill="#fff"/><path d="M11 8.5v9" stroke="#1683d8" stroke-width="1.2"/></symbol>
<symbol id="i-book" viewBox="0 0 22 22"><use href="#tile"/><rect x="6" y="5.5" width="10" height="12.5" rx="1" fill="#fff"/><rect x="6" y="5.5" width="2.2" height="12.5" fill="#8ad9ff"/><path d="M10 9h4" stroke="#1683d8" stroke-width="1.2"/></symbol>
<symbol id="i-panel" viewBox="0 0 22 22"><use href="#tile"/><rect x="5" y="5" width="5.5" height="5.5" rx="1" fill="#fff"/><rect x="11.5" y="5" width="5.5" height="5.5" rx="1" fill="#8ad9ff"/><rect x="5" y="11.5" width="5.5" height="5.5" rx="1" fill="#fff"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1" fill="#fff"/></symbol>
<symbol id="i-prog" viewBox="0 0 22 22"><use href="#tile"/><circle cx="11" cy="11.5" r="6.3" fill="#fff"/><path d="M11 11.5V5.2a6.3 6.3 0 1 1-6.3 6.3z" fill="#1683d8"/><circle cx="11" cy="11.5" r="2.2" fill="#fff"/></symbol>
<symbol id="i-stats" viewBox="0 0 22 22"><use href="#tile"/><rect x="5" y="11" width="3" height="6.5" rx=".6" fill="#fff"/><rect x="9.5" y="6.5" width="3" height="11" rx=".6" fill="#fff"/><rect x="14" y="9" width="3" height="8.5" rx=".6" fill="#8ad9ff"/></symbol>
<symbol id="i-radar" viewBox="0 0 22 22"><use href="#tile"/><circle cx="11" cy="11.5" r="6.5" fill="#fff"/><circle cx="11" cy="11.5" r="3.6" fill="none" stroke="#8ad9ff" stroke-width="1"/><path d="M11 11.5L15.6 6.9" stroke="#0b62b3" stroke-width="1.4" stroke-linecap="round"/><circle cx="13.6" cy="13.4" r="1" fill="#1683d8"/></symbol>
<symbol id="i-backlog" viewBox="0 0 22 22"><use href="#tile"/><rect x="6.5" y="4.8" width="9" height="3" rx=".8" fill="#8ad9ff"/><rect x="5.5" y="8.6" width="11" height="3.4" rx=".8" fill="#fff"/><rect x="4.5" y="12.8" width="13" height="4.6" rx=".9" fill="#fff"/><path d="M7 15.1h4" stroke="#1683d8" stroke-width="1.2"/></symbol>
<symbol id="i-saga" viewBox="0 0 22 22"><use href="#tile"/><rect x="4.5" y="7.5" width="7" height="10" rx="1" fill="#fff"/><rect x="10.5" y="4.5" width="7" height="10" rx="1" fill="#fff" stroke="#0b62b3" stroke-width=".9"/><path d="M6 9.5h4" stroke="#1683d8" stroke-width="1.2"/></symbol>
<symbol id="i-mission" viewBox="0 0 22 22"><use href="#tile"/><circle cx="11" cy="11.5" r="6.5" fill="#fff"/><circle cx="11" cy="11.5" r="4" fill="#1683d8"/><circle cx="11" cy="11.5" r="1.8" fill="#fff"/></symbol>
<symbol id="i-challenge" viewBox="0 0 22 22"><use href="#tile"/><rect x="4.5" y="6" width="13" height="11.5" rx="1.5" fill="#fff"/><path d="M4.5 7.5a1.5 1.5 0 0 1 1.5-1.5h10a1.5 1.5 0 0 1 1.5 1.5V9h-13z" fill="#8ad9ff"/><path d="M8 4.5v3M14 4.5v3" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/><path d="M11 10.3l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="#1683d8"/></symbol>
<symbol id="i-trophy" viewBox="0 0 22 22"><use href="#tile"/><path d="M7 5h8v3.5a4 4 0 0 1-8 0z" fill="#fff"/><path d="M7 6.3H5.2a2 2 0 0 0 2.1 3.1M15 6.3h1.8a2 2 0 0 1-2.1 3.1" stroke="#fff" stroke-width="1.2" fill="none"/><rect x="10" y="12" width="2" height="2.6" fill="#fff"/><rect x="7.5" y="14.5" width="7" height="2.6" rx=".8" fill="#fff"/></symbol>
<symbol id="i-tokens" viewBox="0 0 22 22"><use href="#tile"/><rect x="4.5" y="5" width="4" height="12" rx="1" fill="#fff"/><rect x="9" y="5" width="4" height="12" rx="1" fill="#8ad9ff"/><rect x="13.5" y="5" width="4" height="12" rx="1" fill="#0b62b3" stroke="#fff" stroke-width=".8"/></symbol>
<symbol id="i-gear" viewBox="0 0 22 22"><use href="#tile"/><circle cx="11" cy="11.5" r="5.4" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray="2.12 2.12"/><circle cx="11" cy="11.5" r="4.3" fill="#fff"/><circle cx="11" cy="11.5" r="1.7" fill="#1683d8"/></symbol>`;

export default function AeroSprite() {
  return <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true"><defs dangerouslySetInnerHTML={{ __html: SPRITE + ACH_SYMBOLS }} /></svg>;
}

export function TileIcon({ id }: { id: string }) {
  return <svg className="ico" aria-hidden="true"><use href={`#${id}`} /></svg>;
}
