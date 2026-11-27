import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages: https://firstund.github.io/song-maker/
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/song-maker/',
  plugins: [react()],
  test: { environment: 'node' },
} as any)
