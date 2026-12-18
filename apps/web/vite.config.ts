import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages 部署在 /<repo 名稱>/ 子路徑下（Actions 內建 GITHUB_REPOSITORY = "owner/repo"），
// 同一份程式可部署至 laozi-dashboard 與 hotpot-dashboard；本地開發維持根路徑
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'hotpot-dashboard'

export default defineConfig({
  base: process.env.GITHUB_PAGES ? `/${repoName}/` : '/',
  plugins: [react()],
})
