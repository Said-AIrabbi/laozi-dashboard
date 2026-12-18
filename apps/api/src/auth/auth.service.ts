import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type { AuthUser, LoginResponse } from '@laozi/shared';
import { PrismaService } from '../prisma/prisma.service.js';

/** JWT 裡只放使用者 id；角色與權限範圍每次請求都從資料庫重新讀，停用帳號或改權限能立即生效 */
export interface JwtPayload {
  sub: string;
}

// 帳號不存在時也做一次比對，讓「帳號錯」和「密碼錯」花一樣久，避免被用回應時間猜出哪些帳號存在
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(username: string, password: string): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({ where: { username } });
    const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    // 不論是帳號不存在、密碼錯、或帳號停用，都回同一句話，不透露是哪一個
    if (!user || !ok || !user.active) {
      throw new UnauthorizedException('帳號或密碼錯誤');
    }
    const payload: JwtPayload = { sub: user.id };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: (await this.findAuthUser(user.id))!,
    };
  }

  /** 讀取使用者與權限範圍；帳號不存在或已停用回傳 null */
  async findAuthUser(id: string): Promise<AuthUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { scopes: true },
    });
    if (!user || !user.active) return null;
    const regionIds = user.scopes.flatMap((s) => (s.regionId ? [s.regionId] : []));
    const storeIds = user.scopes.flatMap((s) => (s.storeId ? [s.storeId] : []));
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      ...(user.role === 'supervisor' && { regionIds }),
      ...(user.role === 'manager' && { storeIds }),
    };
  }
}
