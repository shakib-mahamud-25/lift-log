import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  plugins: [react(), tailwind(), VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Lift Log', short_name: 'Lift Log', display: 'standalone', theme_color: '#426B53', background_color: '#F4F3EE', icons: [192, 512].map(n => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' })) } })],
})
