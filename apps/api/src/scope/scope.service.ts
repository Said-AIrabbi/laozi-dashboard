import { ForbiddenException, Global, Injectable, Module } from '@nestjs/common';
import type { AuthUser } from '@laozi/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * 資料可視範圍（PRD §4.2、§18：「所有查詢先以 user_scope 過濾門市集合再回傳」）。
 *
 * 任何回傳門市資料的 API 都必須經過這裡：
 *   - 列表：用 storeWhere(user) 當查詢條件，只撈得到看得到的門市
 *   - 單筆：先 assertStore(user, storeId)，看不到就回 403
 */
@Injectable()
export class ScopeService {
  constructor(private readonly prisma: PrismaService) {}

  /** 這個使用者看得到的門市，給 Prisma 查詢用的條件 */
  storeWhere(user: AuthUser): Prisma.StoreWhereInput {
    switch (user.role) {
      case 'admin':
      case 'director':
        return {};
      case 'supervisor':
        return { regionId: { in: user.regionIds ?? [] } };
      case 'manager':
        return { id: { in: user.storeIds ?? [] } };
    }
  }

  async visibleStoreIds(user: AuthUser): Promise<string[]> {
    const rows = await this.prisma.store.findMany({ where: this.storeWhere(user), select: { id: true } });
    return rows.map((r) => r.id);
  }

  /** 看不到這家門市就丟出 403。門市不存在也回 403，不透露門市是否存在 */
  async assertStore(user: AuthUser, storeId: string): Promise<void> {
    const count = await this.prisma.store.count({ where: { AND: [{ id: storeId }, this.storeWhere(user)] } });
    if (count === 0) throw new ForbiddenException('沒有此門市的權限');
  }
}

@Global()
@Module({ providers: [ScopeService], exports: [ScopeService] })
export class ScopeModule {}
