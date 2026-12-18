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
import { mockRegions, mockStores, mockUsers } from '@laozi/demo-data';
import { PrismaClient } from '../src/generated/prisma/client.js';

if (process.env.NODE_ENV === 'production') {
  console.error('正式環境不可執行開發用種子資料');
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

// 與前端展示站共用同一份示範資料
const regions = mockRegions;
const stores = mockStores;
const users = mockUsers;

async function main() {
  for (const r of regions) {
    await prisma.region.upsert({ where: { id: r.id }, update: r, create: r });
  }
  for (const s of stores) {
    const data = { ...s, mallName: s.mallName ?? null };
    await prisma.store.upsert({ where: { id: s.id }, update: data, create: data });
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
