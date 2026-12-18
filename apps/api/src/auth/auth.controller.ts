import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { z } from 'zod';
import type { AuthUser, LoginResponse } from '@laozi/shared';
import { AuthService } from './auth.service.js';
import { CurrentUser, Public } from './decorators.js';

const LoginBody = z.object({
  username: z.string().trim().min(1, '請輸入帳號').max(100),
  password: z.string().min(1, '請輸入密碼').max(200),
});

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** 登入：成功回傳 JWT 與使用者資訊 */
  @Public()
  @Post('login')
  @HttpCode(200)
  // 防暴力破解：同一個 IP 每分鐘最多試 10 次，超過回 429
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  login(@Body({ schema: LoginBody }) body: z.infer<typeof LoginBody>): Promise<LoginResponse> {
    return this.auth.login(body.username, body.password);
  }

  /** 目前登入的使用者：前端重新整理頁面後用它恢復登入狀態 */
  @Get('me')
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
