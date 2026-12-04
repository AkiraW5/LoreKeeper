import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/m-plus-rounded-1c/latin-500.css';
import '@fontsource/m-plus-rounded-1c/latin-800.css';
import '@fontsource/hind/latin-400.css';
import '@fontsource/hind/latin-500.css';
import '@fontsource/hind/latin-600.css';
import '@fontsource/doto/latin-900.css';
import App from './App';
import { applyTheme, getTheme } from './lib/theme';
import './index.css';
import './aero.css';
import './aero-app.css';

// Aplica o modo antes do primeiro desenho para não piscar
applyTheme(getTheme());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
