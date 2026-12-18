import { Injectable } from '@nestjs/common';
import type { StoreDetail, StoreMonthly } from '@laozi/shared';
import { LATEST_PERIOD, PERIODS, getMockDetail, mockMonthly } from '@laozi/demo-data';

/**
 * 報表資料來源。
 *
 * ⚠ 過渡期：目前回傳示範資料（@laozi/demo-data），讓前端先改成從 API 取資料。
 *   第 4、5 步完成報表匯入與計算引擎後，只要換掉這個檔案的內部實作，
 *   controller 與前端都不用改。
 *
 * 這裡不做權限過濾：呼叫端（controller）負責先用 ScopeService 決定能看哪些門市。
 */
@Injectable()
export class ReportsService {
  periods() {
    return { periods: PERIODS, openPeriod: LATEST_PERIOD };
  }

  isKnownPeriod(period: string) {
    return PERIODS.includes(period);
  }

  monthly(period: string, storeIds: string[]): StoreMonthly[] {
    return mockMonthly.filter((m) => m.period === period && storeIds.includes(m.storeId));
  }

  detail(storeId: string, period: string): StoreDetail | undefined {
    return getMockDetail(storeId, period);
  }
}
