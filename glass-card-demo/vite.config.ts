import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // host: true expone el server en la LAN para probar desde el celular.
    host: true,
    port: 5173,
  },
});
