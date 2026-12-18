import { Controller, Get } from '@nestjs/common';
import type { AuthUser } from '@laozi/shared';
import { Roles } from '../auth/decorators.js';
import { AuthService } from '../auth/auth.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** 帳號管理（PRD §4.3：僅 admin）。第 2 步先提供查詢，新增／修改在第 6 步 */
@Controller('users')
@Roles('admin')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  async list(): Promise<AuthUser[]> {
    const users = await this.prisma.user.findMany({ where: { active: true }, select: { id: true }, orderBy: { createdAt: 'asc' } });
    const result = await Promise.all(users.map((u) => this.auth.findAuthUser(u.id)));
    return result.filter((u): u is AuthUser => u !== null);
  }
}
