import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { setupApp } from './setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  // 開發時只聽本機。正式環境由安裝程式設定 HOST=0.0.0.0，讓門市電腦能連進來（PRD §20.3）。
  // 資料庫則永遠只聽本機，不受這個設定影響。
  const host = process.env.HOST ?? '127.0.0.1';
  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port, host);
  console.log(`API 已啟動：http://localhost:${port}/health`);
}
await bootstrap();
