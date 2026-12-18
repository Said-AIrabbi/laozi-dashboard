import type {
  StoreDetail,
  MallCompetitor,
  ActivityItem,
  CouponDiscount,
  ExpenseItem,
  VoidInvoice,
  QualitativeReport,
} from '@laozi/shared';

/* ═══════════════════════════════════════════════════════════════════
 * Mock 月報產生器
 *
 * 內部時間軸：2025-01 ～ 2026-02（14 個月），可對任一月份產生完整 StoreDetail：
 *   - 近 6 個月趨勢、上月比較、去年同期（超出時間軸 → 視為首年無資料，顯示「—」）
 *   - 對外可選期間見 PERIODS（dashboardService.getPeriods）
 * 所有隨機數皆為決定性（依門市 + 月份），切換期間不會跳動。
 * ═══════════════════════════════════════════════════════════════════ */

const TIMELINE: string[] = Array.from({ length: 14 }, (_, i) =>
  `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`,
);
const LAST = TIMELINE.length - 1;          // 2026-02

/** 對外可選期間（新 → 舊） */
export const PERIODS = ['2026-02', '2026-01', '2025-12'];
export const LATEST_PERIOD = PERIODS[0];

/** 季節係數（相對 2026-02） */
const SEASON = [1.02, 0.93, 0.88, 0.86, 0.87, 0.85, 0.84, 0.86, 0.86, 0.90, 0.95, 1.06, 0.97, 1.00];

const monthLabel = (idx: number) => `${parseInt(TIMELINE[idx].split('-')[1], 10)}月`;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** 決定性雜訊：回傳 [-1, 1] */
function noise(seed: string, idx: number, salt = 0): number {
  let h = 2166136261;
  const s = `${seed}|${idx}|${salt}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 2001) / 1000 - 1;
}

/* ── 固定清單 ─────────────────────────────────────────────────────── */

/** 活動商品品項（依檔期可變動；此為 115/11 範本所列） */
const ACTIVITY_ITEMS: { name: string; ratio: number }[] = [
  { name: '藍蟹',         ratio: 0.070 },
  { name: '龍王鍋',       ratio: 0.055 },
  { name: 'A5 極上和牛',  ratio: 0.030 },
  { name: 'A5 特選和牛',  ratio: 0.042 },
  { name: '紅蝦蝦滑鍋',   ratio: 0.048 },
  { name: '蝦蝦干貝鍋',   ratio: 0.036 },
];

/** 券別（固定 8 種）：qty 對來客比、amount 對營收比 */
const COUPONS: { name: string; qty: number; amt: number }[] = [
  { name: '95折',             qty: 0.080, amt: 0.025 },
  { name: '員工券500折250',   qty: 0.040, amt: 0.018 },
  { name: '公關券500抵用卷',  qty: 0.012, amt: 0.010 },
  { name: '實體券500折50',    qty: 0.060, amt: 0.009 },
  { name: '小白單600折100',   qty: 0.030, amt: 0.008 },
  { name: 'Ocard500折50',     qty: 0.050, amt: 0.007 },
  { name: 'Ocard(肉品五選一)', qty: 0.020, amt: 0.006 },
  { name: '線上票券',          qty: 0.070, amt: 0.055 },
];

/** 其他支出（雜支）：fixed 為固定月費，ratio 為對營收比 */
const EXPENSES: { name: string; fixed?: number; ratio?: number }[] = [
  { name: 'SGS',      fixed: 3500 },
  { name: '地墊/消毒', fixed: 2800 },
  { name: '公司菜',    ratio: 0.0060 },
  { name: '雞蛋',      ratio: 0.0042 },
  { name: '茶包',      ratio: 0.0018 },
  { name: '糖漿',      ratio: 0.0012 },
  { name: '濾心',      fixed: 1200 },
  { name: '制服溢支',  fixed: 0 },
  { name: '其他雜支',  ratio: 0.0030 },
];

const VOID_REASONS = ['統編輸入錯誤', '客人要求改開', '品項輸入錯誤', '載具未掃描', '金額輸入錯誤', '重複列印'];

/* ── 門市設定 ─────────────────────────────────────────────────────── */

interface Core {
  revenue: number;
  target: number;
  guests: number;
  avgSpend: number;
  foodCostPct: number;
  laborCostPct: number;
  memberSpendPct: number;
}

interface StoreCfg {
  id: string;
  managerName: string;
  invoicePrefix: string;
  /** 2026-02 基準值 */
  base: Omit<Core, 'avgSpend'>;
  offPeakPct: number;
  googleReviewBase: number;
  /** 2026-02 的同商場競爭者（無商場資料 → 空陣列） */
  competitors: MallCompetitor[];
  /** 2026-02 本店商場占比；無資料 → 0 */
  mallShare: number;
  /** 指定月份覆寫（例：平鎮店依客戶原始 Excel 數字） */
  overrides?: Record<string, Partial<Core>>;
  /** 2026-02「原始（不含活動）」欄覆寫 */
  originalOverride?: { revenue: number; foodCostPct: number; avgSpend: number; laborCostPct: number };
  qualitative?: QualitativeReport;
  voidTotal?: { count: number; amount: number };
}

const CFGS: StoreCfg[] = [
  {
    // 平鎮店：2026-02 / 2026-01 / 2025-02 依客戶原始月會議 Excel 數字
    id: 's-pz', managerName: '王小明', invoicePrefix: 'PZ',
    base: { revenue: 312734, target: 330000, guests: 668, foodCostPct: 35.6, laborCostPct: 16.9, memberSpendPct: 63.4 },
    offPeakPct: 34.2, googleReviewBase: 1268,
    competitors: [
      { name: '鬍鬚張魯肉飯', revenue: 298000 },
      { name: '品川拉麵',     revenue: 245000 },
      { name: '漢來美食',     revenue: 322000 },
      { name: '肯德基',       revenue: 267000 },
    ],
    mallShare: 21.6,
    overrides: {
      '2025-02': { revenue: 298500, foodCostPct: 32.8, avgSpend: 455, laborCostPct: 15.8 },
      '2025-09': { revenue: 288000 },
      '2025-10': { revenue: 296000 },
      '2025-11': { revenue: 305200 },
      '2025-12': { revenue: 331000 },
      '2026-01': { revenue: 305200, foodCostPct: 34.1, avgSpend: 471, laborCostPct: 16.2 },
      '2026-02': { avgSpend: 468 },
    },
    originalOverride: { revenue: 324000, foodCostPct: 33.2, avgSpend: 482, laborCostPct: 16.5 },
    qualitative: {
      auditScore: 92,
      improvementPlan: '2 月情人節活動肉品贈送比例偏高致食材超標，3 月起調整贈品結構並控管備料。',
      staffing: '現有 外場6/內場5；目標 外場6/內場6；預計招募 內場1',
      equipment: '二號冷藏櫃溫度偏高，已報修。',
      performanceNote: '淡季來客微降，會員回購與線上票券撐住客單；下月以平日下午茶時段拉抬離峰營收。',
    },
    voidTotal: { count: 14, amount: 6820 },
  },
  {
    id: 's-ty', managerName: '林志明', invoicePrefix: 'TY',
    base: { revenue: 521800, target: 483000, guests: 1045, foodCostPct: 30.5, laborCostPct: 14.9, memberSpendPct: 61.0 },
    offPeakPct: 31.5, googleReviewBase: 2315,
    competitors: [
      { name: '爭鮮壽司',   revenue: 485000 },
      { name: '瓦城泰料理', revenue: 392000 },
      { name: '漢來海港',   revenue: 341000 },
      { name: '麥當勞',     revenue: 628000 },
      { name: '鼎泰豐',     revenue: 512000 },
    ],
    mallShare: 18.1,
  },
  {
    id: 's-zl', managerName: '陳怡君', invoicePrefix: 'ZL',
    base: { revenue: 458200, target: 440000, guests: 935, foodCostPct: 31.2, laborCostPct: 15.8, memberSpendPct: 60.5 },
    offPeakPct: 33.0, googleReviewBase: 1870,
    competitors: [
      { name: '八方雲集', revenue: 320000 },
      { name: '王品牛排', revenue: 445000 },
      { name: '西堤牛排', revenue: 398000 },
      { name: '星巴克',   revenue: 286000 },
    ],
    mallShare: 24.0,
  },
  {
    id: 's-zb', managerName: '黃建宏', invoicePrefix: 'ZB',
    base: { revenue: 433100, target: 437000, guests: 905, foodCostPct: 33.1, laborCostPct: 15.6, memberSpendPct: 58.8 },
    offPeakPct: 29.8, googleReviewBase: 1544,
    competitors: [
      { name: '海壽司',       revenue: 362000 },
      { name: '漢堡王',       revenue: 275000 },
      { name: '牛角日式燒肉', revenue: 389000 },
      { name: '莫凡彼',       revenue: 198000 },
    ],
    mallShare: 26.1,
  },
  {
    id: 's-bd', managerName: '吳家瑋', invoicePrefix: 'BD',
    base: { revenue: 389500, target: 386000, guests: 812, foodCostPct: 32.8, laborCostPct: 16.1, memberSpendPct: 59.4 },
    offPeakPct: 36.4, googleReviewBase: 1102,
    competitors: [
      { name: '麥當勞', revenue: 287000 },
      { name: '薩莉亞', revenue: 231000 },
    ],
    mallShare: 42.9,
  },
  {
    id: 's-hc', managerName: '張雅婷', invoicePrefix: 'HC',
    base: { revenue: 276400, target: 314000, guests: 590, foodCostPct: 36.9, laborCostPct: 18.2, memberSpendPct: 57.2 },
    offPeakPct: 38.1, googleReviewBase: 846,
    competitors: [],
    mallShare: 0,
  },
];

/* ── 計算 ─────────────────────────────────────────────────────────── */

function coreAt(cfg: StoreCfg, idx: number): Core {
  const f = SEASON[idx];
  const isBase = idx === LAST;
  const revenue = Math.round(cfg.base.revenue * f * (isBase ? 1 : 1 + 0.01 * noise(cfg.id, idx, 1)));
  const guests  = Math.round(cfg.base.guests * f * (isBase ? 1 : 1 + 0.015 * noise(cfg.id, idx, 2)));
  const core: Core = {
    revenue,
    target: Math.round((cfg.base.target * f) / 1000) * 1000,
    guests,
    avgSpend: Math.round(revenue / guests),
    foodCostPct:    isBase ? cfg.base.foodCostPct    : round1(cfg.base.foodCostPct    + 0.8 * noise(cfg.id, idx, 3)),
    laborCostPct:   isBase ? cfg.base.laborCostPct   : round1(cfg.base.laborCostPct   + 0.5 * noise(cfg.id, idx, 4)),
    memberSpendPct: isBase ? cfg.base.memberSpendPct : round1(cfg.base.memberSpendPct + 1.5 * noise(cfg.id, idx, 5)),
  };
  const ov = cfg.overrides?.[TIMELINE[idx]];
  if (ov) {
    Object.assign(core, ov);
    if (ov.avgSpend !== undefined) core.guests = Math.round(core.revenue / core.avgSpend);
    else if (ov.revenue !== undefined) core.avgSpend = Math.round(core.revenue / core.guests);
  }
  return core;
}

function offPeakPctAt(cfg: StoreCfg, idx: number) {
  return idx === LAST ? cfg.offPeakPct : round1(cfg.offPeakPct + 1.2 * noise(cfg.id, idx, 6));
}

function buildVoids(cfg: StoreCfg, idx: number, core: Core): VoidInvoice[] {
  const period = TIMELINE[idx];
  const [y, m] = period.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const useFixed = idx === LAST && cfg.voidTotal;
  const count  = useFixed ? cfg.voidTotal!.count  : Math.max(3, Math.round(core.guests * 0.018));
  const target = useFixed ? cfg.voidTotal!.amount : Math.round(core.revenue * 0.016);

  const weights = Array.from({ length: count }, (_, i) => 1 + 0.8 * noise(cfg.id, idx, 100 + i));
  const wSum = weights.reduce((s, w) => s + w, 0);
  const amounts = weights.map((w) => Math.round((target * w) / wSum / 10) * 10);
  amounts[count - 1] += target - amounts.reduce((s, a) => s + a, 0);

  const invBase = 10000000 + Math.round((noise(cfg.id, idx, 7) + 1) * 40000000);
  return amounts.map((amount, i) => {
    const day = 1 + Math.floor(((i + 0.5) / count) * daysInMonth);
    const voidNo = `${cfg.invoicePrefix}-${invBase + i * 137}`;
    const reissue = noise(cfg.id, idx, 200 + i) > -0.6;
    return {
      date: `${period}-${String(day).padStart(2, '0')}`,
      voidNo,
      amount,
      newNo: reissue ? `${cfg.invoicePrefix}-${invBase + i * 137 + 1}` : undefined,
      reason: VOID_REASONS[Math.abs(Math.round(noise(cfg.id, idx, 300 + i) * 10)) % VOID_REASONS.length],
      handler: noise(cfg.id, idx, 400 + i) > 0 ? cfg.managerName : '值班領班',
    };
  });
}

function buildDetail(cfg: StoreCfg, idx: number): StoreDetail {
  const cur  = coreAt(cfg, idx);
  const prev = idx > 0 ? coreAt(cfg, idx - 1) : undefined;
  const ly   = idx >= 12 ? coreAt(cfg, idx - 12) : undefined;

  const offPeakPct     = offPeakPctAt(cfg, idx);
  const prevOffPeakPct = idx > 0 ? offPeakPctAt(cfg, idx - 1) : undefined;
  const lyOffPeakPct   = idx >= 12 ? offPeakPctAt(cfg, idx - 12) : undefined;
  const offPeakRevenue = Math.round((cur.revenue * offPeakPct) / 100);

  // 原始（不含活動）：以商品原價還原營收；人事費用不變、分母改用原始營業額（§16.1a）
  const origOv  = idx === LAST ? cfg.originalOverride : undefined;
  const origRev = origOv?.revenue ?? Math.round(cur.revenue * 1.03);
  const original = origOv ?? {
    revenue: origRev,
    foodCostPct: round1(cur.foodCostPct * 0.97 * (cur.revenue / origRev)),
    avgSpend: Math.round(origRev / cur.guests),
    laborCostPct: round1((cur.laborCostPct * cur.revenue) / origRev),
  };

  const pct = (v: number | undefined) => (v === undefined ? '—' : `${v.toFixed(1)}%`);
  const num = (v: number | undefined) => (v === undefined ? '—' : v);

  // 近 6 個月趨勢（不足 6 個月時從時間軸起點開始）
  const trendIdx = Array.from({ length: 6 }, (_, i) => idx - 5 + i).filter((i) => i >= 0);
  const mallSeries = (i: number) =>
    cfg.mallShare === 0 ? 0 : round1(cfg.mallShare * (1 - 0.006 * (idx - i)) + 0.3 * noise(cfg.id, i, 8));

  const activities: ActivityItem[] = ACTIVITY_ITEMS.map((a, i) => ({
    name: a.name,
    qty: Math.round(cur.guests * a.ratio * (1 + 0.15 * noise(cfg.id, idx, 10 + i))),
  }));
  const coupons: CouponDiscount[] = COUPONS.map((c) => ({
    name: c.name,
    qty: Math.round(cur.guests * c.qty),
    amount: Math.round(cur.revenue * c.amt),
  }));
  const expenses: ExpenseItem[] = EXPENSES.map((e, i) => ({
    name: e.name,
    amount:
      e.fixed !== undefined
        ? e.name === '制服溢支'
          ? (noise(cfg.id, idx, 20) > 0.4 ? 1800 : 0)
          : e.fixed
        : Math.round((cur.revenue * (e.ratio ?? 0) * (1 + 0.1 * noise(cfg.id, idx, 30 + i))) / 10) * 10,
  }));

  const memberTotal = Math.round(cfg.base.guests * 7.1 * (1 - 0.025 * (LAST - idx)));
  const memberNew   = Math.round(cur.guests * 0.19 * (1 + 0.1 * noise(cfg.id, idx, 40)));
  const reviewTotal = Math.round(cfg.googleReviewBase * (1 - 0.018 * (LAST - idx)));
  const reviewNew   = Math.round(cfg.googleReviewBase * 0.018 * (1 + 0.3 * noise(cfg.id, idx, 50)));

  const mallScale = 1 + 0.02 * noise(cfg.id, idx, 60);
  const isPz = cfg.id === 's-pz' && idx === LAST;

  return {
    storeId: cfg.id,
    period: TIMELINE[idx],
    ...cur,
    lastYearRevenue: ly?.revenue,
    trend: trendIdx.map((i) => ({ label: monthLabel(i), revenue: coreAt(cfg, i).revenue })),
    analysis: [
      { label: '營業額',   current: cur.revenue,          prevMonth: num(prev?.revenue),       lastYear: num(ly?.revenue),       original: original.revenue },
      { label: '食材占比', current: `${cur.foodCostPct.toFixed(1)}%`, prevMonth: pct(prev?.foodCostPct),   lastYear: pct(ly?.foodCostPct),   original: `${original.foodCostPct.toFixed(1)}%` },
      { label: '客單價',   current: cur.avgSpend,         prevMonth: num(prev?.avgSpend),      lastYear: num(ly?.avgSpend),      original: original.avgSpend },
      { label: '人事占比', current: `${cur.laborCostPct.toFixed(1)}%`, prevMonth: pct(prev?.laborCostPct), lastYear: pct(ly?.laborCostPct),  original: `${original.laborCostPct.toFixed(1)}%` },
      {
        label: '離峰營收', current: offPeakRevenue,
        prevMonth: prev && prevOffPeakPct !== undefined ? Math.round((prev.revenue * prevOffPeakPct) / 100) : '—',
        lastYear:  ly && lyOffPeakPct !== undefined ? Math.round((ly.revenue * lyOffPeakPct) / 100) : '—',
      },
      { label: '離峰占比', current: `${offPeakPct.toFixed(1)}%`, prevMonth: pct(prevOffPeakPct), lastYear: pct(lyOffPeakPct) },
    ],
    foodCategories: isPz
      ? [
          { category: '肉類',     pct: 12.8 },
          { category: '蔬菜',     pct: 7.9 },
          { category: '海鮮',     pct: 5.1 },
          { category: '火鍋料',   pct: 4.3 },
          { category: '南北雜貨', pct: 3.2 },
          { category: '飲料',     pct: 2.3 },
        ]
      : [
          { category: '肉類',     pct: round1(cur.foodCostPct * 0.36) },
          { category: '蔬菜',     pct: round1(cur.foodCostPct * 0.22) },
          { category: '海鮮',     pct: round1(cur.foodCostPct * 0.14) },
          { category: '火鍋料',   pct: round1(cur.foodCostPct * 0.12) },
          { category: '南北雜貨', pct: round1(cur.foodCostPct * 0.09) },
          { category: '飲料',     pct: round1(cur.foodCostPct * 0.07) },
        ],
    member: isPz
      ? { total: 4820, newCount: 132, growthPct: 2.8, spend: 198300, spendPct: 63.4 }
      : {
          total: memberTotal,
          newCount: memberNew,
          growthPct: round1((memberNew / Math.max(1, memberTotal - memberNew)) * 100),
          spend: Math.round((cur.revenue * cur.memberSpendPct) / 100),
          spendPct: cur.memberSpendPct,
        },
    activities,
    coupons,
    other: { expenses, voids: buildVoids(cfg, idx, cur) },
    offPeakRevenue,
    offPeakPct,
    invoiceCount: Math.round(cur.guests / 2.4),
    bonusForecast: null,
    googleReviews: { total: reviewTotal, newCount: reviewNew },
    qualitative: (idx === LAST ? cfg.qualitative : undefined) ?? {
      auditScore: Math.round(88 + 6 * noise(cfg.id, idx, 70)),
      improvementPlan: '持續監控食材備量，優化採購頻率以降低損耗率，目標降至合理區間。',
      staffing: `現有 外場6/內場5；目標 外場6/內場6；${cfg.managerName} 負責班表調度`,
      equipment: '設備運作正常，例行保養已完成，冷藏設備溫度穩定。',
      performanceNote: '本月業績穩健，會員活動帶動客單提升，持續推動平日離峰時段促銷。',
    },
    mall: {
      competitors: cfg.competitors.map((c) => ({
        name: c.name,
        revenue: idx === LAST ? c.revenue : Math.round((c.revenue * SEASON[idx] * mallScale) / 1000) * 1000,
      })),
      trend: trendIdx.map((i) => ({ label: monthLabel(i), sharePct: mallSeries(i) })),
    },
  };
}

/** mockStoreDetails[period][storeId]（僅含對外可選期間） */
export const mockStoreDetails: Record<string, Record<string, StoreDetail>> = Object.fromEntries(
  PERIODS.map((p) => {
    const idx = TIMELINE.indexOf(p);
    return [p, Object.fromEntries(CFGS.map((cfg) => [cfg.id, buildDetail(cfg, idx)]))];
  }),
);

/** 取得任一時間軸內月份的單店月報（供上月比較等） */
export function getMockDetail(storeId: string, period: string): StoreDetail | undefined {
  const cached = mockStoreDetails[period]?.[storeId];
  if (cached) return cached;
  const idx = TIMELINE.indexOf(period);
  const cfg = CFGS.find((c) => c.id === storeId);
  return idx >= 0 && cfg ? buildDetail(cfg, idx) : undefined;
}

/** 上一個月 'YYYY-MM' */
export function prevPeriod(period: string): string {
  const [y, m] = period.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
