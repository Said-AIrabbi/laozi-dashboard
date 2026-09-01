import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages 部署在 /hotpot-dashboard/ 子路徑下，本地開發維持根路徑
export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/hotpot-dashboard/' : '/',
  plugins: [react()],
})
