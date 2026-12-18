/**
 * 開發用種子資料：把前端 mock 的分區、門市、4 個 demo 帳號寫進資料庫。
 * 執行：pnpm db:seed（可重複執行，已存在的資料會更新而不是重複新增）
 *
 * ⚠ 只給開發環境用。demo 密碼是公開的（PRD §4.6），
 *   客戶主機的管理者帳號由安裝精靈建立（PRD §20.3），不會跑這支程式。
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Role } from '../src/generated/prisma/client.js';

if (process.env.NODE_ENV === 'production') {
  console.error('正式環境不可執行開發用種子資料');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const regions = [
  { id: 'r-ty', name: '桃園區' },
  { id: 'r-hc', name: '新竹區' },
];

const stores = [
  { id: 's-ty', name: '桃園店', regionId: 'r-ty', managerName: '林志明', mallName: '台茂購物中心' },
  { id: 's-zl', name: '中壢店', regionId: 'r-ty', managerName: '陳怡君', mallName: '大江購物中心' },
  { id: 's-zb', name: '竹北店', regionId: 'r-hc', managerName: '黃建宏', mallName: '遠東巨城' },
  { id: 's-bd', name: '八德店', regionId: 'r-ty', managerName: '吳家瑋', mallName: '八德廣豐商場' },
  { id: 's-pz', name: '平鎮店', regionId: 'r-ty', managerName: '王小明', mallName: '環球購物中心' },
  { id: 's-hc', name: '新竹店', regionId: 'r-hc', managerName: '張雅婷', mallName: '新竹大遠百' },
];

const users: {
  id: string;
  username: string;
  password: string;
  name: string;
  role: Role;
  regionIds?: string[];
  storeIds?: string[];
}[] = [
  { id: 'u-admin', username: 'admin', password: 'admin123', name: '系統管理員', role: 'admin' },
  { id: 'u-director', username: 'director', password: 'dir123', name: '林總監', role: 'director' },
  { id: 'u-sup', username: 'supervisor', password: 'sup123', name: '周督導', role: 'supervisor', regionIds: ['r-ty'] },
  { id: 'u-mgr', username: 'manager', password: 'mgr123', name: '王小明', role: 'manager', storeIds: ['s-pz'] },
];

async function main() {
  for (const r of regions) {
    await prisma.region.upsert({ where: { id: r.id }, update: r, create: r });
  }
  for (const s of stores) {
    await prisma.store.upsert({ where: { id: s.id }, update: s, create: s });
  }

  for (const { password, regionIds = [], storeIds = [], ...u } of users) {
    // 10 是 bcrypt 的運算強度：數字越大越難暴力破解，但登入也越慢
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.upsert({
      where: { id: u.id },
      update: { ...u, passwordHash },
      create: { ...u, passwordHash },
    });
    // 範圍整批重設，確保跟上面的設定一致
    await prisma.userScope.deleteMany({ where: { userId: u.id } });
    await prisma.userScope.createMany({
      data: [
        ...regionIds.map((regionId) => ({ userId: u.id, regionId })),
        ...storeIds.map((storeId) => ({ userId: u.id, storeId })),
      ],
    });
  }

  const counts = {
    分區: await prisma.region.count(),
    門市: await prisma.store.count(),
    帳號: await prisma.user.count(),
    權限範圍: await prisma.userScope.count(),
  };
  console.log('種子資料完成：', counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
