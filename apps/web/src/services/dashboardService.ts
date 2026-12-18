import type { Region, Store, StoreMonthly, StoreDetail, AuthUser } from '../types';
import { mockRegions } from '../mock/regions';
import { mockStores } from '../mock/stores';
import { mockMonthly } from '../mock/monthly';
import {
  mockStoreDetails,
  getMockDetail,
  prevPeriod,
  PERIODS,
  LATEST_PERIOD,
} from '../mock/storeDetails';
import { getVisibleStores } from '../lib/permissions';

export const dashboardService = {
  getRegions(): Region[] {
    return mockRegions;
  },

  getAllStores(): Store[] {
    return mockStores;
  },

  getVisibleStores(user: AuthUser): Store[] {
    return getVisibleStores(user, mockStores);
  },

  getMonthlyData(period: string, user: AuthUser): StoreMonthly[] {
    const visible = getVisibleStores(user, mockStores).map((s) => s.id);
    return mockMonthly.filter(
      (m) => m.period === period && visible.includes(m.storeId),
    );
  },

  getStoreDetail(storeId: string, period: string = LATEST_PERIOD): StoreDetail | undefined {
    return mockStoreDetails[period]?.[storeId];
  },

  /** 上月月報（供 KPI 較上月 delta）；無資料回傳 undefined */
  getPrevStoreDetail(storeId: string, period: string): StoreDetail | undefined {
    return getMockDetail(storeId, prevPeriod(period));
  },

  getStore(storeId: string): Store | undefined {
    return mockStores.find((s) => s.id === storeId);
  },

  /** 可選期間（新 → 舊） */
  getPeriods(): string[] {
    return PERIODS;
  },

  /** 目前未月結、可編輯的期間（月結後的過往月份唯讀） */
  getOpenPeriod(): string {
    return LATEST_PERIOD;
  },

  /** Returns full StoreDetail for every store visible to the user in the given period */
  getVisibleDetails(user: AuthUser, period: string = LATEST_PERIOD): StoreDetail[] {
    return getVisibleStores(user, mockStores)
      .map((s) => mockStoreDetails[period]?.[s.id])
      .filter((d): d is StoreDetail => d !== undefined);
  },
};
