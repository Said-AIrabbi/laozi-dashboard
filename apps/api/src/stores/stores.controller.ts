import { Controller, Get, Param } from '@nestjs/common';
import type { AuthUser, Region, Store } from '@laozi/shared';
import { CurrentUser } from '../auth/decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ScopeService } from '../scope/scope.service.js';

const storeSelect = { id: true, name: true, regionId: true, managerName: true, mallName: true } as const;

@Controller()
export class StoresController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: ScopeService,
  ) {}

  /** 看得到的門市 */
  @Get('stores')
  async list(@CurrentUser() user: AuthUser): Promise<Store[]> {
    const rows = await this.prisma.store.findMany({
      where: { AND: [{ active: true }, this.scope.storeWhere(user)] },
      select: storeSelect,
      orderBy: { id: 'asc' },
    });
    return rows.map(({ mallName, ...s }) => ({ ...s, ...(mallName && { mallName }) }));
  }

  /** 單一門市；沒有權限回 403 */
  @Get('stores/:id')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<Store> {
    await this.scope.assertStore(user, id);
    const { mallName, ...s } = await this.prisma.store.findUniqueOrThrow({ where: { id }, select: storeSelect });
    return { ...s, ...(mallName && { mallName }) };
  }

  /** 看得到的門市所屬的分區 */
  @Get('regions')
  regions(@CurrentUser() user: AuthUser): Promise<Region[]> {
    return this.prisma.region.findMany({
      where: { stores: { some: this.scope.storeWhere(user) } },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
    });
  }
}
