import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUser } from '@laozi/shared';
import { AuthService, type JwtPayload } from './auth.service.js';

/**
 * Passport 的 JWT 驗證策略：
 * 1. 從 Authorization: Bearer <token> 取出通行證
 * 2. 用 JWT_SECRET 檢查簽章（被竄改就失敗）與到期時間
 * 3. 通過後呼叫 validate()，回傳值會掛在 request.user
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly auth: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.auth.findAuthUser(payload.sub);
    if (!user) throw new UnauthorizedException('帳號已停用，請重新登入');
    return user;
  }
}
