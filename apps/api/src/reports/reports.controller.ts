import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import type { AuthUser, PeriodsResponse, StoreDetail, StoreMonthly } from '@laozi/shared';
import { CurrentUser } from '../auth/decorators.js';
import { ScopeService } from '../scope/scope.service.js';
import { ReportsService } from './reports.service.js';

/** ?period=2026-02 */
const PeriodQuery = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, '期間格式應為 YYYY-MM'),
});
type PeriodQuery = z.infer<typeof PeriodQuery>;

@Controller()
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly scope: ScopeService,
  ) {}

  /** 可選期間與目前開放編輯的期間 */
  @Get('periods')
  periods(): PeriodsResponse {
    return this.reports.periods();
  }

  /** 總覽：看得到的各門市當月摘要 */
  @Get('monthly')
  async monthly(@CurrentUser() user: AuthUser, @Query({ schema: PeriodQuery }) q: PeriodQuery): Promise<StoreMonthly[]> {
    return this.reports.monthly(q.period, await this.scope.visibleStoreIds(user));
  }

  /** 總覽：看得到的各門市當月完整月報（補充指標圖表、明細表用） */
  @Get('details')
  async details(@CurrentUser() user: AuthUser, @Query({ schema: PeriodQuery }) q: PeriodQuery): Promise<StoreDetail[]> {
    const ids = await this.scope.visibleStoreIds(user);
    return ids.map((id) => this.reports.detail(id, q.period)).filter((d): d is StoreDetail => d !== undefined);
  }

  /**
   * 單店月報。沒有權限回 403；有權限但該月沒有資料回 404。
   * 上月比較由前端以上個月的期間再呼叫一次。
   */
  @Get('stores/:id/detail')
  async detail(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query({ schema: PeriodQuery }) q: PeriodQuery,
  ): Promise<StoreDetail> {
    await this.scope.assertStore(user, id);
    const d = this.reports.detail(id, q.period);
    if (!d) throw new NotFoundException('該期間沒有月報資料');
    return d;
  }
}
