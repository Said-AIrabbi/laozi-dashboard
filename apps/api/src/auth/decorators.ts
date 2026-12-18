import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AuthUser, Role } from '@laozi/shared';

/**
 * 預設所有 API 都要登入。加上 @Public() 的才開放不登入存取（例如登入本身、健康檢查）。
 * 「預設關閉、明確開放」比「預設開放、記得關閉」安全：忘了加裝飾器時，結果是打不開，而不是資料外洩。
 */
export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** 限定角色，例如 @Roles('admin')。沒加的 API 只要登入就能用（但資料仍依權限範圍過濾） */
export const ROLES = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** 在 controller 參數取得目前登入的使用者：handler(@CurrentUser() user: AuthUser) */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
