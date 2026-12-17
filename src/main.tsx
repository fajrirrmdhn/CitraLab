import { createRoot } from 'react-dom/client';
import App from './App';
import { ThemeProvider } from './theme';
import './index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Elemen #root tidak ditemukan.');

// Sengaja tanpa StrictMode agar pemrosesan citra berat tidak dijalankan dua kali di mode development.
createRoot(container).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>,
);
