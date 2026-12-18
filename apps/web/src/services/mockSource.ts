import {
  getMockDetail,
  LATEST_PERIOD,
  mockMonthly,
  mockRegions,
  mockStores,
  mockUsers,
  PERIODS,
} from '@laozi/demo-data';
import type { StoreDetail } from '../types';
import { ApiError } from '../lib/api';
import { getVisibleStores } from '../lib/permissions';
import type { DataSource } from './dataSource';

/**
 * 展示站用的假資料來源。
 * 只會被 dashboardService 以動態 import 載入（VITE_USE_MOCK=1 時），客戶正式版不會打包進來。
 */
export const mockSource: DataSource = {
  getPeriods: async () => ({ periods: PERIODS, openPeriod: LATEST_PERIOD }),
  getRegions: async (user) => {
    const regionIds = new Set(getVisibleStores(user, mockStores).map((s) => s.regionId));
    return mockRegions.filter((r) => regionIds.has(r.id));
  },
  getStores: async (user) => getVisibleStores(user, mockStores),
  getMonthly: async (user, period) => {
    const visible = getVisibleStores(user, mockStores).map((s) => s.id);
    return mockMonthly.filter((m) => m.period === period && visible.includes(m.storeId));
  },
  getDetails: async (user, period) =>
    getVisibleStores(user, mockStores)
      .map((s) => getMockDetail(s.id, period))
      .filter((d): d is StoreDetail => d !== undefined),
  getStoreDetail: async (user, storeId, period) => {
    if (!getVisibleStores(user, mockStores).some((s) => s.id === storeId)) {
      throw new ApiError(403, '沒有此門市的權限');
    }
    return PERIODS.includes(period) ? getMockDetail(storeId, period) : undefined;
  },
  getUsers: async () => mockUsers,
  getStoresForImportCheck: async () => mockStores,
};

/** 展示站登入頁的 demo 帳號清單 */
export { mockUsers };
