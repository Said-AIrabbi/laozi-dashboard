import type { StoreMonthly } from '@laozi/shared';
import { mockStoreDetails } from './storeDetails.js';

/** 月摘要由月報 mock 派生，確保兩者數字一致 */
export const mockMonthly: StoreMonthly[] = Object.values(mockStoreDetails).flatMap((byStore) =>
  Object.values(byStore).map((d) => ({
    storeId: d.storeId,
    period: d.period,
    revenue: d.revenue,
    target: d.target,
    guests: d.guests,
    avgSpend: d.avgSpend,
    foodCostPct: d.foodCostPct,
    laborCostPct: d.laborCostPct,
    memberSpendPct: d.memberSpendPct,
    lastYearRevenue: d.lastYearRevenue,
  })),
);
