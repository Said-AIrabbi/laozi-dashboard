# 荖子鍋營運 BI Dashboard — 規格書

> 版本：v1.6　最後更新：2026-12-18（對齊 PRD v2.7）

---

## 目錄

1. [專案概述](#1-專案概述)
2. [技術堆疊](#2-技術堆疊)
3. [目錄結構](#3-目錄結構)
4. [角色與權限系統](#4-角色與權限系統)
5. [資料模型](#5-資料模型)
6. [頁面規格](#6-頁面規格)
7. [共用元件](#7-共用元件)
8. [Context 狀態管理](#8-context-狀態管理)
9. [服務層](#9-服務層)
10. [匯出功能](#10-匯出功能)
11. [設計系統](#11-設計系統)
12. [路由規則](#12-路由規則)
13. [報表上傳（Import）](#13-報表上傳import)

---

## 1. 專案概述

**系統名稱：** 荖子鍋 · 營運 BI Dashboard  
**目的：** 提供荖子鍋連鎖火鍋餐廳各層級管理者即時查閱分店營業數據、控管成本指標、以及月結報告的內部管理工具。  
**使用對象：** 系統管理員（admin）、總監（director）、分區督導（supervisor）、門市店長（manager）  
**目前門市：** 6 間（桃園區 4 間、新竹區 2 間）  
**Demo 期間：** 2026 年 2 月（最新）、2026 年 1 月、2025 年 12 月

---

## 2. 技術堆疊

| 類別 | 套件 | 版本 |
|---|---|---|
| 框架 | React | 18.3 |
| 語言 | TypeScript | 5.6（strict 模式） |
| 建置工具 | Vite | 6.0 |
| UI 元件庫 | Ant Design | 5.22 |
| 圖表 | ECharts + echarts-for-react | 5.5 / 3.0 |
| 路由 | React Router DOM | 6.27 |
| Excel 匯出 | ExcelJS | 4.4 |
| 備援試算表 | xlsx (SheetJS) | 0.18 |

---

## 3. 目錄結構

本 repo 為 pnpm workspaces monorepo：

```
laozi-dashboard/
├── package.json               # workspace 根：dev / build / typecheck 指令
├── pnpm-workspace.yaml
├── apps/
│   ├── web/                   # 前端（本規格書描述的對象，以下 src/ 皆指 apps/web/src/）
│   └── api/                   # 後端（NestJS + Prisma + PostgreSQL）
├── packages/
│   ├── shared/src/index.ts    # 前後端共用的型別與常數（原 src/types）
│   └── demo-data/src/         # 示範假資料（原 src/mock）：展示站與後端過渡期共用
└── docs/PRD.md
```

常用指令（在 repo 根目錄執行）：`pnpm install`、`pnpm dev`、`pnpm build`、`pnpm typecheck`。

```
src/
├── App.tsx                    # 路由根元件、Provider 包覆
├── main.tsx                   # 進入點
├── index.css                  # 全域樣式
│
├── types/
│   └── index.ts               # 轉出 @laozi/shared 的型別（實際定義在 packages/shared）
│
├── context/
│   ├── RoleContext.tsx         # 登入狀態、使用者清單
│   ├── SettingsContext.tsx     # 可調整門檻值（食材/人事占比）
│   └── ImportContext.tsx       # 報表匯入記錄（in-memory）
│
├── lib/
│   ├── colors.ts              # 語意色彩常數與工具函式
│   ├── format.ts              # 數字格式化工具
│   ├── metrics.ts             # 衍生指標（作廢彙總、其他支出合計、期間格式）
│   ├── permissions.ts         # 角色過濾邏輯
│   └── exportExcel.ts         # Excel 匯出實作（ExcelJS）
│
├── services/
│   ├── dataSource.ts          # 資料來源介面（全部非同步）
│   ├── apiSource.ts           # 實作：呼叫後端 /api/*
│   ├── mockSource.ts          # 實作：@laozi/demo-data（僅 mock 模式動態載入）
│   └── dashboardService.ts    # dataSource()：依 VITE_USE_MOCK 回傳其中一個
│
├── pages/
│   ├── Login.tsx              # 登入頁
│   ├── Overview.tsx           # 全店總覽
│   ├── StoreDetail.tsx        # 分店月報
│   ├── AdminUsers.tsx         # 使用者管理（管理者限定）
│   └── ImportData.tsx         # 報表上傳（店長限定）
│
└── components/
    ├── AppHeader.tsx
    ├── RoleSwitcher.tsx
    ├── KpiCard.tsx
    ├── ChartLegend.tsx
    ├── RevenueBarChart.tsx
    ├── GuestsBarChart.tsx
    ├── RatioBarChart.tsx
    ├── DetailBarChart.tsx
    ├── DualAxisChart.tsx
    ├── TrendChart.tsx
    ├── FoodCategoryChart.tsx
    ├── MallPieChart.tsx
    ├── MallTrendChart.tsx
    └── OverviewMetricsTable.tsx
```

---

## 4. 角色與權限系統

### 4.1 角色定義

| 角色 | 代碼 | 說明 |
|---|---|---|
| 系統管理 | `admin` | 總部，可看所有分店、管理帳號（含後台）、調整系統設定 |
| 總監 | `director` | 全區檢視，資料權限等同 admin，但**不可進入後台（/admin/users）** |
| 分區督導 | `supervisor` | 鎖定於指定分區（`regionIds[]`），只能看該區門市 |
| 店長 | `manager` | 鎖定於指定門市（`storeIds[]`），支援管理多店 |

角色層級：`admin` → `director` → `supervisor` → `manager`

### 4.2 資料可視範圍

```
admin       → 所有分店（不限區域）
director    → 所有分店（不限區域，同 admin）
supervisor  → storeIds ⊆ regionIds 對應的分店
manager     → storeIds[] 指定的分店
```

### 4.3 頁面存取矩陣

| 頁面 | admin | director | supervisor | manager |
|---|:---:|:---:|:---:|:---:|
| 登入 | ✅ | ✅ | ✅ | ✅ |
| 全店總覽 `/` | ✅ | ✅ | ✅ | ✅（多店時） |
| 分店月報 `/store/:id` | ✅ | ✅ | ✅（區內） | ✅（自己的店） |
| 使用者管理 `/admin/users` | ✅ | ❌ | ❌ | ❌ |
| 報表上傳 `/import` | ❌ | ❌ | ❌ | ✅ |

### 4.4 登入後重導向規則

- **Manager（單店）：** 自動跳轉至 `/store/:storeId`，不顯示返回總覽按鈕；僅在根路徑 `/` 時觸發重導向，不干擾其他頁面導航
- **Manager（多店）：** 停在總覽，僅顯示自己負責的門市，顯示返回按鈕
- **Supervisor / Director / Admin：** 停在總覽

### 4.5 匯出權限

| 功能 | admin | director | supervisor | manager |
|---|:---:|:---:|:---:|:---:|
| 全店匯出（總覽頁） | ✅ | ✅ | ✅（區內） | ❌ |
| 單店匯出（月報頁） | ✅ | ✅ | ✅（區內） | ✅（自己的店） |

### 4.6 Demo 帳號

| 帳號 | 密碼 | 角色 | 對應分店／分區 |
|---|---|---|---|
| `admin` | `admin123` | 系統管理 | — |
| `director` | `dir123` | 總監 | 全區檢視 |
| `supervisor` | `sup123` | 分區督導 | 桃園區 |
| `manager` | `mgr123` | 店長 | 平鎮店 |

---

## 5. 資料模型

### 5.1 Region

```typescript
interface Region {
  id: string;      // 'r-ty', 'r-hc'
  name: string;    // '桃園區', '新竹區'
}
```

### 5.2 Store

```typescript
interface Store {
  id: string;          // 's-pz', 's-ty', ...
  name: string;        // '平鎮店'
  regionId: string;    // 關聯 Region.id
  managerName: string; // 門市店長姓名
  mallName?: string;   // 所屬商場名稱（無商場則省略）
}
```

**現有門市（6 間）：**

| id | 名稱 | 分區 | 店長 | 所屬商場 |
|---|---|---|---|---|
| s-ty | 桃園店 | 桃園區 | 林志明 | 台茂購物中心 |
| s-zl | 中壢店 | 桃園區 | 陳怡君 | 大江購物中心 |
| s-bd | 八德店 | 桃園區 | 吳家瑋 | 八德廣豐商場 |
| s-pz | 平鎮店 | 桃園區 | 王小明 | 遠東巨城 |
| s-zb | 竹北店 | 新竹區 | 黃建宏 | 環球購物中心 |
| s-hc | 新竹店 | 新竹區 | 張雅婷 | 新竹大遠百 |

### 5.3 User

```typescript
interface User {
  id: string;
  name: string;
  role: 'admin' | 'director' | 'supervisor' | 'manager';
  regionIds?: string[];  // supervisor 指定分區（可複選）
  storeIds?: string[];   // manager 指定門市（可複選）
}
```

### 5.4 StoreMonthly（月摘要）

```typescript
interface StoreMonthly {
  storeId: string;
  period: string;          // 'YYYY-MM'
  revenue: number;         // 實際營業額
  target: number;          // 目標營業額
  guests: number;          // 來客數
  avgSpend: number;        // 客單價
  foodCostPct: number;     // 食材占比 %
  laborCostPct: number;    // 人事占比 %
  memberSpendPct: number;  // 會員消費占比 %
  lastYearRevenue?: number; // 去年同月營業額；首年無資料時省略（UI 顯示「—」）
}
```

### 5.5 StoreDetail（月報完整資料）

繼承 `StoreMonthly`，另含：

```typescript
interface StoreDetail extends StoreMonthly {
  trend: TrendPoint[];          // 近 6 個月趨勢
  analysis: MetricCompare[];    // 指標比較表
  member: MemberStats;          // 會員分析
  activities: ActivityItem[];   // 活動商品品項 × 份數
  coupons: CouponDiscount[];    // 券別折讓（固定 8 種；不呈現於活動商品分析，保留供原始還原）
  other: OtherItems;            // 其他支出（雜支）＋作廢發票紀錄
  offPeakRevenue: number;       // 離峰營收 = 總營業額 − 尖峰（午 11–14、晚 17–20）營業額
  offPeakPct: number;           // 離峰占比 %
  invoiceCount: number;         // 發票數量
  bonusForecast: number | null; // 2 標獎金預估業績（計算規則待客戶提供 → null，UI 顯示「—」）
  googleReviews: GoogleReviews; // Google 評論數
  foodCategories: FoodCategoryPct[];  // 食材品項占比
  qualitative: QualitativeReport;     // 店長填報
  mall: MallData;               // 商場競爭分析資料
}

interface GoogleReviews {
  total: number;     // 累計評論數
  newCount: number;  // 本月新增
}
```

#### MallData / MallCompetitor / MallTrendPoint

```typescript
interface MallCompetitor {
  name: string;      // 競爭品牌名稱
  revenue: number;   // 當月營收（店長手動輸入，單位：元）
}

interface MallTrendPoint {
  label: string;     // 月份標籤（'9月'…'2月'）
  sharePct: number;  // 本店商場占比 %（0 = 無資料）
}

interface MallData {
  competitors: MallCompetitor[];  // 同商場競爭者清單（無資料時為空陣列）
  trend: MallTrendPoint[];        // 近 6 個月本店商場占比趨勢
}
```

- 無商場資料的門市使用 `ZERO_MALL`（competitors 空陣列，trend 全為 0%），UI 顯示佔位提示
- 店長可在分店月報頁編輯 `competitors`，其他角色唯讀

#### MetricCompare

```typescript
interface MetricCompare {
  label: string;
  current: number | string;  // 本月
  prevMonth?: number | string;  // 上月
  lastYear?: number | string;   // 去年同期
  original?: number | string;   // 原始（不含活動）
}
```

現有指標：`營業額`、`食材占比`、`客單價`、`人事占比`、`離峰營收`、`離峰占比`（離峰兩列無「原始」欄）

> 「原始（不含活動）」口徑（PRD §16.1a）：8 種券別以商品原價還原；原始人事占比 = 人事費用 ÷ 原始營業額。正式版 Phase 2 實作，prototype 為示意值。

#### MemberStats

```typescript
interface MemberStats {
  total: number;       // 會員總人數
  newCount: number;    // 本月新增
  growthPct: number;   // 成長率 %
  spend: number;       // 會員消費金額
  spendPct: number;    // 會員消費占比 %
}
```

#### ActivityItem（活動商品分析）

```typescript
interface ActivityItem {
  name: string;   // 活動商品品項（如「藍蟹」「龍王鍋」「A5 極上和牛」）
  qty: number;    // 售出份數
}
```

- 現有品項：藍蟹、龍王鍋、A5 極上和牛、A5 特選和牛、紅蝦蝦滑鍋、蝦蝦干貝鍋
- 品項清單可能隨檔期變動（是否固定待客戶確認）；Excel 匯出最多 8 項（2 列 × 4 欄）

#### CouponDiscount（券別折讓）

```typescript
interface CouponDiscount {
  name: string;    // 券別名稱（如「95折」、「線上票券」）
  qty: number;     // 使用張數
  amount: number;  // 折讓金額
}
```

固定 8 種。**不在畫面呈現**，資料保留供「原始（不含活動）」還原計算使用。

#### OtherItems（其他支出 + 作廢發票）

```typescript
interface ExpenseItem {
  name: string;    // SGS、地墊/消毒、公司菜、雞蛋、茶包、糖漿、濾心、制服溢支、其他雜支
  amount: number;
}

interface VoidInvoice {
  date: string;    // 'YYYY-MM-DD'
  voidNo: string;  // 作廢號碼
  amount: number;
  newNo?: string;  // 新開號碼（未重開則省略）
  reason: string;
  handler: string; // 經手人
}

interface OtherItems {
  expenses: ExpenseItem[];
  voids: VoidInvoice[];
}
```

- 作廢張數 / 金額由 `voids` 彙總（`lib/metrics.ts` → `voidSummary()`）；其他支出合計見 `expenseTotal()`
- 舊版碎肉（豬/牛）、員工餐、損耗蔬菜已移除（客戶 2026-11-30 裁示以新版範本為主）

#### QualitativeReport

```typescript
interface QualitativeReport {
  auditScore: number;        // SGS稽核分數（0-100）
  improvementPlan: string;   // 改善方案
  staffing: string;          // 人員配置說明
  equipment: string;         // 設備回報
  performanceNote: string;   // 本月業績分析
}
```

---

## 6. 頁面規格

### 6.1 Login（登入頁）`/login`

**路徑：** `src/pages/Login.tsx`

**功能：**
- 帳號密碼表單驗證
- Demo 快速登入按鈕（列出所有 Mock 使用者；僅 mock 模式顯示）
- 角色標籤色彩顯示（管理者=深藍、督導=中藍、店長=綠）
- 登入後依角色重導向

**登入後重導向：**
```
manager + 單店 → /store/:storeId
其他 → /
```

---

### 6.2 Overview（全店總覽）`/`

**路徑：** `src/pages/Overview.tsx`

**篩選器（Filter Bar）：**
- 期間選擇（Select）：可選月份，預設最新月（2026-02）；切換後所有圖表與明細表改用該期資料
- 分區篩選（Select）：督導鎖定自己的區，管理者可選「全部」
- 點擊直條／店名進入分店月報時帶入目前期間（`/store/:id?period=YYYY-MM`）

**上半部：4 個主要直條圖**

| 圖表 | 元件 | 說明 |
|---|---|---|
| 各店營業額 | `RevenueBarChart` | 顏色依達成率；含達成率標籤 |
| 各店來客數 | `GuestsBarChart` | 藍色直條 |
| 各店食材占比 | `RatioBarChart` | 顏色依門檻帶；含 min/max markLine |
| 各店人事占比 | `RatioBarChart` | 同上 |

- 所有直條圖按數值**由高到低**排序
- 點擊直條跳轉至對應分店月報
- 圖高 = `Math.max(240, 店數 × 28)` px

**下半部：補充指標（3 個 Card + Tabs）**

**Card 1** — 費用 · 客單 · 離峰

| Tab | 圖表類型 |
|---|---|
| 食材 & 人事費用 | CostGroupBarChart（顏色依門檻帶） |
| 客單價（元） | DetailBarChart |
| 離峰營收 & 占比（%） | DualAxisChart（左軸離峰營收/右軸%）|

> 離峰：尖峰＝午餐 11:00–14:00 ＋ 晚餐 17:00–20:00，其餘營業時間為離峰。取代舊版「午間鍋數 / 估比」。

**Card 2** — 會員

| Tab | 圖表類型 |
|---|---|
| 會員人數 | DetailBarChart |
| 本月新增會員 | DetailBarChart |
| 會員消費金額 & 估比（%） | DualAxisChart |

**Card 3** — 發票 · 其他支出 · 評論

| Tab | 圖表類型 |
|---|---|
| 發票數量 | DetailBarChart |
| （發票）作廢金額 | DetailBarChart |
| （發票）作廢張數 | DetailBarChart |
| 其他支出合計 | DetailBarChart |
| Google 評論數 & 本月新增 | DualAxisChart（左軸累計/右軸新增） |

**商場競爭分析 Section（Card 4，位於會員 Card 與發票 Card 之間）**

- Card 標題右側有下拉選單，可選擇要檢視的門市
- 選擇不同門市時，兩個圖表以 `key` prop 強制重新掛載（觸發 ECharts 入場動畫）
- 兩欄並排：左欄 MallTrendChart、右欄 MallPieChart
- 呈現方式與 StoreDetail 商場競爭分析一致（非聚合，單店視角）

**全店數據明細表（最底部）**

- 24 欄（門市 + 23 個可排序欄位）：
  - 業績分析：目標、實際營業額、達成率、去年同期
  - 食材：食材費用、本月食材%、上月食材%
  - 人事：人事費用、本月人事%、上月人事%
  - 來客：來客數、客單價、上月客單價
  - 離峰：離峰營收、離峰占比
  - 會員：會員人數、本月新增、消費金額、消費估比
  - 其他：發票數量、作廢張數、作廢金額、其他支出
- 合計列：加總類欄位（目標、營業額、去年同期〔全店皆有資料時〕、費用、來客、離峰營收、會員消費、發票、作廢、其他支出）顯示合計；占比類以合計值重算
- 預設排序：筆畫少→多（`Intl.Collator('zh-u-co-stroke')`）
- **三段式排序：** 點一次=由高到低 ↓、點兩次=由低到高 ↑、點三次=回預設
- 色彩：食材/人事占比依門檻帶著色；達成率依達成情況著色
- 超標列整列標示背景色
- 匯出按鈕：僅 admin / supervisor 顯示（manager 隱藏）

---

### 6.3 StoreDetail（分店月報）`/store/:storeId?period=YYYY-MM`

**路徑：** `src/pages/StoreDetail.tsx`

**頁面頂部：**
- 麵包屑返回（admin/supervisor 永遠顯示；多店 manager 顯示；單店 manager 隱藏）
- 標題：`{店名} · 月會議報表`
- **期間選擇器**（Select）：切換月份檢視歷史月報；選擇寫入 URL `?period=`（無效或未帶時用最新月）
- 過往月份（已月結）顯示「🔒 已月結 · 唯讀」標籤
- 副標：店長姓名
- 右側：**匯出 Excel** 按鈕（匯出所選期間）

**編輯權限：** 店長僅能編輯**未月結的當月**（`getPeriods().openPeriod`）之商場競爭與店長填報；過往月份所有角色唯讀。切換期間時以 `key` 重新掛載，未儲存的編輯內容會重置。

**A 區：KPI 卡片（6 格）**

| 指標 | 格式 | 參照 |
|---|---|---|
| 營業額 | NT$ 萬 | 達成率子標題 |
| 達成率 | % | 顏色依達成情況 |
| 食材占比 | % | 顏色依門檻帶；vs 上月 delta |
| 人事占比 | % | 顏色依門檻帶；vs 上月 delta |
| 來客數 | 人 | vs 上月 delta |
| 客單價 | NT$ | vs 上月 delta |
| 會員消費佔比 | % | vs 上月 delta |

所有「vs 上月」delta 皆取上一個月份的實際月報計算（`getStoreDetail(user, storeId, prevPeriod(period))`）。

**B 區：兩欄並排**

| 左欄 | 右欄 |
|---|---|
| 近 6 個月營業額趨勢（TrendChart，高 220px） | 食材類別占比圓餅圖（FoodCategoryChart，高 220px） |

食材占比：以**佔食材總成本的比例**顯示（= 品項佔營業額 ÷ 食材占比 × 100）

**C 區：兩欄並排**

| 左欄（lg:12） | 右欄（lg:12） |
|---|---|
| 營業分析比較表 | 其他數據分析（Tabs） |

**營業分析比較表**：比較 本月 / 上月 / 去年同期 / 原始（不含活動）

**其他數據分析（Tab 頁籤）：**

| Tab | 內容 |
|---|---|
| 會員分析 | 會員人數、新增、成長率、消費金額、消費占比 |
| 活動商品分析 | 活動商品品項 × 份數（含合計列） |
| 其他支出 | 雜支項目 × 金額（SGS、地墊/消毒、公司菜、雞蛋、茶包、糖漿、濾心、制服溢支、其他雜支；含合計列） |
| 作廢發票（N） | 作廢發票紀錄表：日期、作廢號碼、金額、新開號碼、原因、經手人（超過 8 筆分頁）；上方顯示張數與金額合計 |
| 其他指標 | 發票數量、2 標獎金預估業績（規則待確認，顯示「—」）、Google 評論數（累計／本月新增） |

**H 區：商場競爭分析（`xs:24` 全寬，在質化報告之前）**

- 標題顯示商場名稱（若有）
- 兩欄並排：左欄折線圖、右欄圓餅圖

| 左欄（MallTrendChart） | 右欄（MallPieChart） |
|---|---|
| 本店近 6 個月商場占比趨勢折線圖 | 本月商場各品牌營收圓餅圖 |

- 圓餅圖：本店用品牌色，競爭者用灰色系；圓心顯示「本店占比 X.X%」
- 折線圖：Y 軸為 %；無資料時顯示灰色虛線（全為 0）
- **店長（manager）：** 當月（未月結）可編輯競爭者名稱與營收（新增 / 刪除列）
- **其他角色／過往月份：** 唯讀，競爭者列表不顯示操作欄
- 無商場競爭資料時（competitors 為空），圓餅圖顯示「尚無商場競爭資料」佔位

**D 區：店長填報（`xs:24` 全寬）**

- SGS 稽核分數（0–100）：店長可直接輸入，督導/管理者唯讀
- 四個文字欄位（textarea）：改善方案、人員配置、設備回報、本月業績分析
- 店長於當月（未月結）可編輯；其他角色及過往月份唯讀
- 儲存按鈕（店長且當月才顯示）

---

### 6.4 AdminUsers（使用者管理）`/admin/users`

**路徑：** `src/pages/AdminUsers.tsx`  
**存取限制：** 僅 `admin` 可進入（其他角色不顯示連結）

**使用者列表欄位：**

| 欄位 | 說明 |
|---|---|
| 姓名 | 顯示名稱 |
| 角色 | Tag 標籤（顏色對應角色） |
| 負責分區 | 督導顯示分區，其他留空 |
| 負責門市 | 店長顯示門市（多店用「、」分隔） |
| 操作 | 編輯 / 刪除（無法刪除自己） |

**新增 / 編輯 Modal 表單：**

- 姓名（必填）
- 角色（Select：管理者 / 分區督導 / 店長）
- 督導：勾選負責分區（Checkbox.Group，可複選）
- 店長：
  - **第一步**：勾選負責分區（Checkbox.Group）
  - **第二步**：由第一步過濾後的門市選擇（Select，mode="multiple"）
  - 切換分區時自動清空已選門市

**占比門檻設定（管理者限定，同頁面底部）：**

- 食材占比門檻：最低 `InputNumber` / 最高 `InputNumber`（步進 0.5%）
- 人事占比門檻：最低 / 最高
- 儲存後即時反映於全站所有圖表色彩與報表標題
- 預設值：食材 30%–33%，人事 14%–17%

---

## 7. 共用元件

### AppHeader

```
位置：所有認證頁面頂部
內容：
  左：🍲 荖子鍋 · 營運 BI Dashboard
  右：RoleSwitcher（僅 mock 模式）| 報表上傳（manager only）| 使用者管理（admin only）| 登出
樣式：背景 #1F4E5F，白字
```

### KpiCard

```
Props:
  title: string
  value: string
  subtitle?: string
  subtitleColor?: string
  delta?: number          // vs 上月差值
  positiveIsGood?: boolean // delta 的語意方向
```

### RevenueBarChart

```
Props: details, stores, onBarClick
功能:
  - 依達成率著色（綠/橘/紅）
  - 顯示達成率 % 於條頂
  - 按營業額降冪排序
  - 動態高度
```

### RatioBarChart

```
Props: details, stores, getValue, band, title, onBarClick
功能:
  - 顯示 markLine（門檻最小/最大值）
  - 依門檻帶著色（綠=達標/橘=偏低/紅=超標）
  - 按值降冪排序
```

### DetailBarChart

```
Props:
  details, stores
  getValue(d): number
  formatLabel(v): string
  formatTooltip(v): string
  getColor(d): string
  yAxisFormatter(v): string
  onBarClick?(storeId): void
功能: 通用直條圖，排序依 getValue 降冪
```

### DualAxisChart

```
Props:
  details, stores
  getBar(d): number      // 左軸直條值
  barLabel: string
  formatBar(v): string
  barColor: string
  getLine(d): number     // 右軸折線值
  lineLabel: string
  formatLine(v): string
  lineColor: string
  rightAxisUnit: string
  onBarClick?(storeId): void
功能: 左 Y 軸直條 + 右 Y 軸折線；按直條值降冪排序
```

### FoodCategoryChart

```
Props: data: FoodCategoryPct[], foodCostPct: number
功能:
  - 環形圓餅圖（radius: 38%–70%）
  - 數值換算：品項值 / 食材占比 × 100 → 佔食材比例
  - 圖例靠右
  - Tooltip 顯示「佔食材 X%」
高度: 220px
```

### TrendChart

```
Props: data: TrendPoint[]
功能:
  - 直條圖顯示近 6 個月營業額
  - 本月（最後一筆）= 深藍色 #1F4E5F，標籤加粗
  - 其他月份 = 淺綠色 #9FE1CB
  - Y 軸以萬為單位
高度: 220px
```

### OverviewMetricsTable

```
功能:
  - 固定表頭，可橫向捲動
  - 23 個可排序欄位（欄位清單見 §6.2）
  - 排序循環：預設（筆畫）→ 降冪 ↓ → 升冪 ↑ → 預設
  - 食材/人事占比欄依門檻著色
  - 超標列整列背景標示
  - 店名可點擊跳轉
  - 預設按中文筆畫（Intl.Collator zh-u-co-stroke）排序
```

### MallPieChart

```
Props:
  ownLabel: string         // 本店名稱（如「平鎮店」）
  ownRevenue: number       // 本店月營收
  competitors: MallCompetitor[]
  mallName?: string        // 商場名稱（無資料時顯示）

功能:
  - 環形圓餅圖（radius: 36%–60%）
  - 本店用品牌色 primaryMid，競爭者用灰色系 palette
  - 圓心文字：「本店占比」+ 百分比
  - Tooltip：顯示各品牌名稱、營收（萬）、占比 %
  - 無資料時（competitors 空）顯示佔位提示「尚無商場競爭資料」
高度: max(260, 品牌數 × 40 + 80) px
```

### MallTrendChart

```
Props:
  series: Array<{ name: string; trend: MallTrendPoint[]; color?: string }>

功能:
  - 平滑折線圖，Y 軸為 %
  - 最後一個月數值顯示於線末 label
  - 全為 0 的 series 顯示灰色虛線
  - series.length > 1 時顯示圖例（底部）
  - Tooltip：觸發 axis，顯示各 series 佔比
高度: 260px
```

---

## 8. Context 狀態管理

### RoleContext

```typescript
// 提供：
currentUser: AuthUser | null   // 不含密碼（AuthUser = Omit<User,'password'>）
isLoggedIn: boolean
restoring: boolean             // 重新整理後以已存通行證向後端確認身分中
login(username, password): Promise<AuthUser>   // 失敗丟出 ApiError
logout(): void                 // 清除通行證
allUsers: User[]               // 帳號管理仍用 mock（後端第 6 步改接 API）
updateUser(user): void         // 更新使用者並同步當前登入者
```

**資料來源模式**（`src/lib/api.ts`）：建置時 `VITE_USE_MOCK=1` 使用 mock（GitHub Pages 展示站、`pnpm dev:mock`）；否則呼叫後端 `/api/*`（`pnpm dev` 需同時執行 `pnpm dev:api`，Vite 會把 `/api` 轉給 `127.0.0.1:3000`）。

- API 模式：`POST /api/auth/login` 取得 JWT，存於 `sessionStorage`（重新整理保持登入、關閉分頁即登出）；啟動時以 `GET /api/auth/me` 恢復登入；任何 API 回 401 即登出。
- Demo 快速登入：僅 mock 模式顯示；接後端時（本機開發、正式版）一律手動輸入帳密。
- RoleSwitcher（免密碼切換身分）：僅 mock 模式顯示。

### SettingsContext

```typescript
// 提供：
thresholds: {
  food:  { min: number; max: number }   // 預設 30–33
  labor: { min: number; max: number }   // 預設 14–17
}
setThresholds(t: Thresholds): void
```

### ImportContext

```typescript
// 提供：
records: ImportRecord[]
addRecord(r: Omit<ImportRecord, 'id'>): string   // 回傳新 id
updateRecord(id: string, patch: Partial<ImportRecord>): void
removeRecord(id: string): void
```

- 純 in-memory，重新整理後重置
- 初始化時載入 7 筆 seed 記錄，涵蓋：匯入成功、門市不符、期間不符、失敗等狀態
- 由 `ImportProvider` 包覆全 App（位於 `SettingsProvider` 內層）

門檻值影響範圍：
- 全站所有 RatioBarChart 的 markLine 位置
- DetailBarChart 食材/人事費用的條色
- OverviewMetricsTable 的占比欄著色與超標列
- StoreDetail KPI 卡片顏色
- Overview 圖表卡片標題文字

---

## 9. 服務層

頁面以 `const ds = await dataSource()` 取得資料來源，所有方法皆回傳 Promise；頁面分成「路由元件（以 `useAsync` 載入、顯示 `PageLoading`／`PageError`）」與「View 元件（接收已載入的資料）」兩層。

**`DataSource`（`src/services/dataSource.ts`）**

| 方法 | 對應後端 API | 說明 |
|---|---|---|
| `getPeriods()` | `GET /api/periods` | `{ periods, openPeriod }`：可選月份（新 → 舊）與未月結期間 |
| `getRegions(user)` | `GET /api/regions` | 看得到的分區 |
| `getStores(user)` | `GET /api/stores` | 看得到的門市 |
| `getMonthly(user, period)` | `GET /api/monthly?period=` | 看得到的門市當月摘要 |
| `getDetails(user, period)` | `GET /api/details?period=` | 看得到的門市當月完整月報 |
| `getStoreDetail(user, storeId, period)` | `GET /api/stores/:id/detail?period=` | 單店月報；無資料回 `undefined`、無權限丟 `ApiError(403)`；上月比較以 `prevPeriod(period)` 再取一次 |
| `getUsers()` | `GET /api/users` | 帳號列表（admin；API 模式不含密碼） |
| `getStoresForImportCheck(user)` | `GET /api/stores` | 上傳頁「門市不符」示意檢查用（第 4 步改由後端判斷） |

API 模式下權限由後端依通行證過濾（`user` 參數不使用）；mock 模式在前端以 `getVisibleStores` 過濾。

**Mock 資料（`packages/demo-data/src/storeDetails.ts`）：** 以門市設定＋季節係數產生 2025-01～2026-02 時間軸，任一月份皆可產出完整 `StoreDetail`（決定性雜訊，切換期間數字不跳動）。平鎮店 2026-02／2026-01／2025-02 等數字依客戶原始月會議 Excel 覆寫。2025-12 無去年同期資料，用於驗證「首年顯示 —」。`monthly.ts` 由月報派生，兩者數字一致。

**`src/lib/metrics.ts`：** `voidSummary()`（作廢張數/金額）、`expenseTotal()`（其他支出合計）、`activityTotal()`、`fmtPeriod()`、`prevPeriod()`（上一個月份）。

**`src/lib/permissions.ts`**

```typescript
getVisibleStores(user, allStores): Store[]
// admin, director → 全部
// supervisor → regionIds 篩選
// manager → storeIds 篩選

getLockedRegionIds(user): string[]
// supervisor → 回傳 regionIds（用於鎖定篩選器）
// 其他（含 director）→ []
```

---

## 10. 匯出功能

**`src/lib/exportExcel.ts`**（使用 ExcelJS）

### exportStoreDetailExcel(store, detail, period)

輸出：`荖子鍋_{門市}_{期間}_{日期}.xlsx`  
格式：**月報表格式**，單一工作表，各區塊色彩區分：

| 區塊 | 列 | 背景色 | 內容 |
|---|---|---|---|
| 標題列 | R1 | 白底深藍字 | `{期間}　{門市}店營運報告` |
| 營業分析 | R2–R6 | 綠色系 | 目標/實收/達成率/去年同期；食材/來客/人事各欄；原始食材%/客單價/人事%（不含活動）；離峰營收/離峰占比/發票數量/Google 評論數 |
| 會員分析 | R7–R8 | 粉紅系 | 總人數/新增/成長率/消費估比/消費金額 |
| 活動商品 | R9–R10 | 黃色系 | 活動商品品項 × 份數（2 列 × 4 欄，最多 8 項） |
| 其他 | R11–R13 | 藍色系 | 9 項其他支出、其他支出合計、作廢發票張數/金額、2 標獎金預估業績 |
| 作廢發票紀錄表 | R15– | 藍色標題 + 白底 | 日期/作廢號碼/金額/新開號碼/原因/經手人，逐筆列出 |

欄位寬度設定：A=7、B/D/F/H=20、C/E/G/I=13

### exportOverviewExcel(details, stores, period)

輸出：`荖子鍋_全店月報_{期間}_{日期}.xlsx`  
格式：**每間門市一個工作表**，格式同 exportStoreDetailExcel

---

## 11. 設計系統

### 品牌色票

| 名稱 | 色碼 | 用途 |
|---|---|---|
| primaryDark | `#1F4E5F` | Header 背景、主要強調、當月趨勢 |
| primaryMid | `#2E6E8E` | 次要強調 |
| green | `#1D9E75` | 達標、正向 |
| orange | `#EF9F27` | 接近門檻、警示 |
| red | `#E24B4A` | 超標、未達標、負向 |
| blue | `#378ADD` | 一般資料直條 |
| lightGreen | `#9FE1CB` | 趨勢圖歷史月份 |

### 語意色彩規則

**達成率（revenue / target）：**
- ≥ 100% → 綠
- ≥ 95% → 橘
- < 95% → 紅

**成本占比（相對門檻帶）：**
- 在區間內 [min, max] → 綠
- 低於 min → 橘（偏低，非必然不好）
- 高於 max → 紅（超標）

**Delta（vs 上月）：**
- `positiveIsGood=true`（如營業額）：正 → 綠，負 → 紅
- `positiveIsGood=false`（如成本）：正 → 紅，負 → 綠

### 可設定門檻

| 指標 | 預設下限 | 預設上限 | 設定入口 |
|---|---|---|---|
| 食材占比 | 30% | 33% | 使用者管理頁 |
| 人事占比 | 14% | 17% | 使用者管理頁 |

---

## 12. 路由規則

```
/login          → Login.tsx          （公開，未登入才可進入）
/               → Overview.tsx       （需登入）
/store/:storeId → StoreDetail.tsx    （需登入，角色過濾）
/admin/users    → AdminUsers.tsx     （需登入，admin 守衛）
/import         → ImportData.tsx     （需登入，manager 守衛）
*               → 重導向 /
```

**RequireAuth：** 未登入時重導向至 `/login`，附帶 `from` state 供登入後返回。

**角色守衛：** `AdminUsers` 和 `ImportData` 在元件頂層各自做角色檢查，非允許角色直接 `<Navigate to="/" replace />`，防止直接輸入 URL 繞過。

---

---

## 13. 報表上傳（Import）

**路徑：** `src/pages/ImportData.tsx`  
**存取限制：** 僅 `manager` 可進入（其他角色自動重導向至 `/`）  
**入口：** AppHeader 右側「報表上傳」按鈕（僅 manager 可見）  
**性質：** Prototype 示範介面，不解析檔案內容、不寫入後端、不影響儀表板現有數字

> 頁面頂部顯示說明橫幅：「目前為示範介面，實際解析與數據更新將於正式版實作。」

### 版面（三區塊由上而下：A 上傳表單 → B 到齊狀況 → C 匯入紀錄；卡片標題帶 A/B/C 標號）

#### 區塊 A — 上傳表單

| 欄位 | 元件 | 說明 |
|---|---|---|
| 門市 | Select | `getVisibleStores` 過濾；單店 manager 自動填入並 disable |
| 期間 | DatePicker `picker="month"` | 預設 2026-02 |
| 報表類型 | Select | 10 種固定清單（見下表） |
| 檔案 | Upload.Dragger | `accept=".xlsx,.xls,.csv"`，可一次選多檔 |
| 開始匯入 | Button primary | 驗證後觸發匯入流程 |

**匯入流程：**
1. 驗證門市、期間、報表類型、檔案皆已選取
2. 檢查是否已有「相同 門市＋期間＋報表類型」的 `success` 記錄 → 有則跳 Modal 確認覆蓋
3. 覆蓋確認後：移除舊 success 記錄，加入新 `parsing` 記錄，1.5 秒後更新為 `success`

#### 區塊 B — 本期報表到齊狀況

- 依表單所選門市＋期間過濾 `success` 記錄，列出 10 種報表的 ✅ / ⬜ 狀態
- 必要報表未上傳 → 紅字標示
- 彙整句：「尚缺 N 份必要報表：…」或「必要報表已全數到齊，可進行月結。」

#### 區塊 C — 匯入紀錄表

欄位：門市、期間、報表類型、檔名、上傳時間、狀態 Tag、操作（重新匯入 / 刪除）

| 狀態 | 色彩 | 說明 |
|---|---|---|
| 匯入成功 | 綠 `#1D9E75` | 解析完成 |
| 解析中 | 藍 `#378ADD` + 轉圈 | 處理中 |
| 門市不符 | 橘 `#EF9F27` | 檔案門市與所選不符（seed 示意） |
| 期間不符 | 橘 `#EF9F27` | 檔案期間與所選不符（seed 示意） |
| 重複 | 灰 | 同門市＋期間＋類型已存在 |
| 失敗 | 紅 `#E24B4A` | 解析失敗 |

- `parsing` 中的記錄：重新匯入與刪除按鈕皆 disable
- 頁面頂部（標題上方）有「← 返回門市業績頁」link 按鈕，導向 `/store/:storeId`

### 報表類型清單（10 種）

| key | 顯示名稱 | 必要 |
|---|---|:---:|
| `pos_daily` | POS 營業帳務日報表 | ✅ |
| `product_txn` | 商品銷售明細 | ✅ |
| `product_summary` | 商品銷售統計表 | |
| `purchase` | 採購入庫清單 | ✅ |
| `crm_store` | CRM 分店版（儀表板） | ✅ |
| `crm_group` | CRM 總店版（會員招募） | |
| `customer_analysis` | 顧客消費分析 | |
| `labor` | 工時表 | ✅ |
| `other_items` | 其他項目表單 | ✅ |
| `target` | 營業目標表 | ✅ |

### 相關型別

```typescript
type ReportType = 'pos_daily' | 'product_txn' | 'product_summary' | 'purchase'
  | 'crm_store' | 'crm_group' | 'customer_analysis'
  | 'labor' | 'other_items' | 'target';

type ImportStatus = 'success' | 'parsing' | 'store_mismatch'
  | 'period_mismatch' | 'duplicate' | 'failed';

interface ImportRecord {
  id: string;
  storeId: string;
  period: string;       // 'YYYY-MM'
  reportType: ReportType;
  fileName: string;
  uploadedAt: string;   // ISO
  status: ImportStatus;
}
```

---

## 版本紀錄

| 版本 | 日期 | 變更摘要 |
|---|---|---|
| v1.0 | 2026-06-23 | 初版：基礎 BI Dashboard，3 角色（admin/supervisor/manager） |
| v1.1 | 2026-06-29 | 新增 director 角色；商場競爭分析功能（MallPieChart + MallTrendChart）；Overview 商場單店下拉選單；Store 新增 mallName；StoreDetail 新增 mall 資料；SGS稽核分數更名 |
| v1.2 | 2026-06-29 | 新增報表上傳頁（ImportData）與 ImportContext；限定 manager 角色存取；AppHeader 加入入口按鈕；修正單店 manager 初始導向邏輯（僅在根路徑 `/` 觸發）；加入返回門市業績頁按鈕 |
| v1.3 | 2026-11-30 | 對齊 PRD v2.6：活動商品分析改為品項 × 份數（券別折讓改存 `coupons` 不呈現）；午間鍋改為離峰營收/占比；其他項目改為其他支出（雜支）＋作廢發票紀錄表，移除碎肉/員工餐/損耗蔬菜；新增發票數量、2 標獎金預估業績（待規則）、Google 評論數；StoreMonthly 新增 `lastYearRevenue`；StoreDetail 新增期間選擇器（`?period=`），過往月份唯讀；KPI 較上月改為實算；mock 依期間產生；全店明細表調整為 23 個可排序欄位；報表上傳頁區塊標號 A/B/C；Excel 匯出同步新版欄位 |
| v1.4 | 2026-12-18 | 改為 pnpm workspaces monorepo：前端移至 `apps/web`，型別移至 `packages/shared`（`@laozi/shared`），為後端 `apps/api` 預留位置；補宣告 `@ant-design/icons`、`dayjs` 依賴；GitHub Pages 部署改用 pnpm 並從 `apps/web/dist` 發布 |
| v1.5 | 2026-12-18 | 登入改接後端（JWT，存 sessionStorage，重新整理以 `/api/auth/me` 恢復）；新增 `VITE_USE_MOCK` 資料來源模式（Pages 展示站為 mock）；Demo 快速登入僅 mock 模式顯示；RoleSwitcher 僅 mock 模式；`currentUser` 型別改為不含密碼的 `AuthUser` |
| v1.6 | 2026-12-18 | 資料改由後端 API 提供（第 3 步，後端暫回示範資料）：服務層改為非同步 `DataSource`（apiSource／mockSource），頁面加入載入中與錯誤／無權限頁；mock 資料移至 `packages/demo-data`，僅 mock 模式動態載入，正式版建置不含假資料與 demo 密碼 |

*本規格書依程式碼狀態同步更新，如有後續功能迭代請同步維護。*
