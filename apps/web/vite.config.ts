import { defineConfig, defaultClientConditions } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages 部署在 /<repo 名稱>/ 子路徑下（Actions 內建 GITHUB_REPOSITORY = "owner/repo"），
// 同一份程式可部署至 laozi-dashboard 與 hotpot-dashboard；本地開發維持根路徑
const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'hotpot-dashboard'

export default defineConfig({
  base: process.env.GITHUB_PAGES ? `/${repoName}/` : '/',
  plugins: [react()],
  resolve: {
    // 工作區套件（@laozi/demo-data）直接讀 TypeScript 原始碼，不需先編譯
    conditions: ['@laozi/source', ...defaultClientConditions],
  },
  server: {
    // 開發時把 /api 轉給本機後端（pnpm dev:api），瀏覽器看起來是同一個網站，跟正式環境一致
    proxy: {
      '/api': 'http://127.0.0.1:3000',
      '/health': 'http://127.0.0.1:3000',
    },
  },
})
