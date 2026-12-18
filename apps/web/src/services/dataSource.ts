import type { AuthUser, PeriodsResponse, Region, Store, StoreDetail, StoreMonthly, User } from '../types';

/**
 * 資料來源介面：頁面只認這個介面，不管資料是從後端來還是假資料。
 *   - apiSource：呼叫後端（權限由後端依通行證過濾，user 參數不使用）
 *   - mockSource：GitHub Pages 展示站用的假資料（在前端依 user 過濾）
 */
export interface DataSource {
  getPeriods(): Promise<PeriodsResponse>;
  /** 看得到的分區 */
  getRegions(user: AuthUser): Promise<Region[]>;
  /** 看得到的門市 */
  getStores(user: AuthUser): Promise<Store[]>;
  getMonthly(user: AuthUser, period: string): Promise<StoreMonthly[]>;
  getDetails(user: AuthUser, period: string): Promise<StoreDetail[]>;
  /** 沒有資料回傳 undefined；沒有權限丟出 ApiError(403) */
  getStoreDetail(user: AuthUser, storeId: string, period: string): Promise<StoreDetail | undefined>;
  /** 帳號管理（admin）。API 模式不含密碼（password 為空字串） */
  getUsers(): Promise<User[]>;
  /**
   * 報表上傳頁「門市不符」示意檢查用的門市清單（第 4 步改由後端解析檔案內容後判斷）。
   * mock：全部門市；API：看得到的門市。
   */
  getStoresForImportCheck(user: AuthUser): Promise<Store[]>;
}
