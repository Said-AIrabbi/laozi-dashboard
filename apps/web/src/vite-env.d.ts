/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' = 使用 mock 假資料（GitHub Pages 展示站），否則呼叫後端 API */
  readonly VITE_USE_MOCK?: string;
}
