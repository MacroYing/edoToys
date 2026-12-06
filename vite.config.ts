import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Served at https://toys.macroying.cn/notes/ in production, but at the dev
// server root so `npm run dev` keeps working on http://127.0.0.1:5173/.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/notes/' : '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/deploy/**', '**/dist/**'],
    },
  },
}))
