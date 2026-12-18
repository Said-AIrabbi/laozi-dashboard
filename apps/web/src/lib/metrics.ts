import type { StoreDetail } from '../types';

/** 作廢發票張數 / 金額（由作廢發票紀錄表彙總） */
export function voidSummary(d: StoreDetail): { count: number; amount: number } {
  return {
    count: d.other.voids.length,
    amount: d.other.voids.reduce((s, v) => s + v.amount, 0),
  };
}

/** 其他支出（雜支）合計 */
export function expenseTotal(d: StoreDetail): number {
  return d.other.expenses.reduce((s, e) => s + e.amount, 0);
}

/** 活動商品總份數 */
export function activityTotal(d: StoreDetail): number {
  return d.activities.reduce((s, a) => s + a.qty, 0);
}

/** 'YYYY-MM' → 'YYYY 年 M 月' */
export function fmtPeriod(p: string): string {
  const [y, m] = p.split('-');
  return `${y} 年 ${parseInt(m, 10)} 月`;
}

/** 上一個月份：'2026-01' → '2025-12' */
export function prevPeriod(p: string): string {
  const [y, m] = p.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
