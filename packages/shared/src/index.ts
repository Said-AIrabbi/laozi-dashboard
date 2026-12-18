export type Role = 'admin' | 'director' | 'supervisor' | 'manager';

export interface MallCompetitor {
  name: string;
  revenue: number;
}

export interface MallTrendPoint {
  label: string;
  sharePct: number;
}

export interface MallData {
  competitors: MallCompetitor[];
  trend: MallTrendPoint[];
}

export interface Region {
  id: string;
  name: string;
}

export interface Store {
  id: string;
  name: string;
  regionId: string;
  managerName: string;
  mallName?: string;
}

export interface User {
  id: string;
  name: string;
  username: string;   // unique login identifier
  password: string;   // plaintext (demo only, no real auth)
  role: Role;
  regionIds?: string[];  // supervisor only
  storeIds?: string[];   // manager only (can manage multiple stores)
}

export interface StoreMonthly {
  storeId: string;
  period: string;        // '2026-02'
  revenue: number;
  target: number;
  guests: number;
  avgSpend: number;
  foodCostPct: number;
  laborCostPct: number;
  memberSpendPct: number;
  lastYearRevenue?: number;  // 去年同月營業額；首年無資料時省略
}

export interface MetricCompare {
  label: string;
  current: number | string;
  prevMonth?: number | string;
  lastYear?: number | string;
  original?: number | string;
}

export interface MemberStats {
  total: number;
  newCount: number;
  growthPct: number;
  spend: number;
  spendPct: number;
}

/** 活動商品分析：特定活動商品品項的售出份數（品項清單可能隨檔期變動） */
export interface ActivityItem {
  name: string;   // 品項名稱（如「藍蟹」「A5 極上和牛」）
  qty: number;    // 售出份數
}

/** 券別折讓（固定 8 種）。不再於「活動商品分析」呈現，保留供原始（不含活動）還原使用 */
export interface CouponDiscount {
  name: string;
  qty: number;
  amount: number;  // 折讓金額
}

/** 其他支出（雜支）單項 */
export interface ExpenseItem {
  name: string;    // SGS、地墊/消毒、公司菜、雞蛋、茶包、糖漿、濾心、制服溢支、其他雜支
  amount: number;
}

/** 作廢發票紀錄 */
export interface VoidInvoice {
  date: string;      // 'YYYY-MM-DD'
  voidNo: string;    // 作廢號碼
  amount: number;
  newNo?: string;    // 新開號碼（未重開則省略）
  reason: string;
  handler: string;   // 經手人
}

export interface OtherItems {
  expenses: ExpenseItem[];
  voids: VoidInvoice[];
}

export interface GoogleReviews {
  total: number;     // 累計評論數
  newCount: number;  // 本月新增
}

export interface FoodCategoryPct {
  category: string;
  pct: number;
}

export interface TrendPoint {
  label: string;
  revenue: number;
}

export interface QualitativeReport {
  auditScore: number;
  improvementPlan: string;
  staffing: string;
  equipment: string;
  performanceNote: string;
}

export interface StoreDetail extends StoreMonthly {
  trend: TrendPoint[];
  analysis: MetricCompare[];
  member: MemberStats;
  activities: ActivityItem[];
  coupons: CouponDiscount[];
  other: OtherItems;
  /** 離峰營收：總營業額 − 尖峰（午 11–14、晚 17–20）營業額 */
  offPeakRevenue: number;
  offPeakPct: number;        // 離峰營收 ÷ 營業額 %
  invoiceCount: number;      // 發票數量
  bonusForecast: number | null;  // 2 標獎金預估業績（計算規則待客戶提供 → null）
  googleReviews: GoogleReviews;
  foodCategories: FoodCategoryPct[];
  qualitative: QualitativeReport;
  mall: MallData;
}

export const THRESHOLDS = {
  food: { min: 30, max: 33 },
  labor: { min: 14, max: 17 },
} as const;

export type ReportType =
  | 'pos_daily' | 'product_txn' | 'product_summary' | 'purchase'
  | 'crm_store' | 'crm_group' | 'customer_analysis'
  | 'labor' | 'other_items' | 'target';

export type ImportStatus =
  | 'success' | 'parsing' | 'store_mismatch'
  | 'period_mismatch' | 'duplicate' | 'failed';

export interface ImportRecord {
  id: string;
  storeId: string;
  period: string;       // 'YYYY-MM'
  reportType: ReportType;
  fileName: string;
  uploadedAt: string;   // ISO
  status: ImportStatus;
  failReason?: string;  // one-line reason shown when status isn't 'success'
}

// ─── 登入（後端 API 與前端共用）────────────────────────────

/** 登入後的使用者資訊：不含密碼。regionIds / storeIds 來自後端 user_scope 表 */
export type AuthUser = Omit<User, 'password'>;

/** POST /api/auth/login 的回應 */
export interface LoginResponse {
  /** JWT 通行證：之後每個請求放在 Authorization: Bearer <token> */
  accessToken: string;
  user: AuthUser;
}

// ─── 報表 API ────────────────────────────────────────────

/** GET /api/periods 的回應 */
export interface PeriodsResponse {
  /** 可選期間，新 → 舊，格式 YYYY-MM */
  periods: string[];
  /** 尚未月結、可編輯的期間；其他期間唯讀 */
  openPeriod: string;
}
