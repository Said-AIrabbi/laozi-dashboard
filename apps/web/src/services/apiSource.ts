import type { AuthUser, PeriodsResponse, Region, Store, StoreDetail, StoreMonthly } from '../types';
import { apiFetch, ApiError } from '../lib/api';
import type { DataSource } from './dataSource';

const q = (period: string) => `period=${encodeURIComponent(period)}`;

export const apiSource: DataSource = {
  getPeriods: () => apiFetch<PeriodsResponse>('/periods'),
  getRegions: () => apiFetch<Region[]>('/regions'),
  getStores: () => apiFetch<Store[]>('/stores'),
  getMonthly: (_user, period) => apiFetch<StoreMonthly[]>(`/monthly?${q(period)}`),
  getDetails: (_user, period) => apiFetch<StoreDetail[]>(`/details?${q(period)}`),
  async getStoreDetail(_user, storeId, period) {
    try {
      return await apiFetch<StoreDetail>(`/stores/${encodeURIComponent(storeId)}/detail?${q(period)}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return undefined;
      throw e;
    }
  },
  async getUsers() {
    const users = await apiFetch<AuthUser[]>('/users');
    return users.map((u) => ({ ...u, password: '' }));
  },
  getStoresForImportCheck: () => apiFetch<Store[]>('/stores'),
};
