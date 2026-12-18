// Prisma CLI 設定（migrate、generate、seed 都會讀這個檔）
// Prisma 7 不會自動讀 .env，所以這裡先載入
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // `pnpm db:seed` 或 `prisma migrate reset` 時執行
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
  },
});
