import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE vaut "/nom-du-depot/" sur GitHub Pages (réglé par le workflow).
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  // La bibliothèque d'icônes (chargée à la demande) dépasse volontairement 500 ko
  build: { chunkSizeWarningLimit: 800 },
});
