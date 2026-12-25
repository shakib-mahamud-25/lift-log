import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  plugins: [react(), tailwind(), VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Lift Log', short_name: 'Lift Log', display: 'standalone' } })],
})
