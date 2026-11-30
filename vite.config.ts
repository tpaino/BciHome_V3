import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.VITE_BASE || '/BciHome_V3/',
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
  },
});

