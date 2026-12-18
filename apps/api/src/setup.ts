import type { INestApplication } from '@nestjs/common';

/** main.ts 與測試共用的設定，確保測試環境跟實際執行一致 */
export function setupApp(app: INestApplication) {
  // 所有 API 放在 /api 底下：正式環境由同一個服務提供前端網頁（PRD §20.3），
  // 這樣 /store/s-pz 這類前端網址不會和 API 撞名。/health 例外，給安裝程式和監控用。
  app.setGlobalPrefix('api', { exclude: ['health'] });
}
