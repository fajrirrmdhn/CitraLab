import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' membuat aset tetap ditemukan saat di-deploy ke sub-path GitHub Pages.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
});
