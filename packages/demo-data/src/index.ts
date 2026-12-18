/**
 * 示範資料（mock）：與客戶 Excel 對得上的假資料產生器。
 *
 * 使用者：
 *   - 後端：真正的計算引擎（第 5 步）完成前，API 先回傳這份資料
 *   - 前端：GitHub Pages 展示站（VITE_USE_MOCK=1）直接使用，不需後端
 *   - 後端種子資料：分區、門市、demo 帳號
 *
 * ⚠ users 含公開的 demo 密碼，客戶正式版前端不可打包進來（前端以動態 import 載入，只在 mock 模式）。
 */
export { mockRegions } from './regions.js';
export { mockStores } from './stores.js';
export { mockUsers } from './users.js';
export { mockMonthly } from './monthly.js';
export { mockStoreDetails, getMockDetail, prevPeriod, PERIODS, LATEST_PERIOD } from './storeDetails.js';
