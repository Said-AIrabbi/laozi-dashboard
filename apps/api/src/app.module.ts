import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard, RolesGuard } from './auth/guards.js';
import { HealthController } from './health/health.controller.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ReportsController } from './reports/reports.controller.js';
import { ReportsService } from './reports/reports.service.js';
import { ScopeModule } from './scope/scope.service.js';
import { StoresController } from './stores/stores.controller.js';
import { UsersController } from './users/users.controller.js';

@Module({
  imports: [
    // 讀取 .env，之後各處用 ConfigService 取設定值
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    ScopeModule,
  ],
  controllers: [HealthController, StoresController, UsersController, ReportsController],
  providers: [
    ReportsService,
    // 所有 API 依序經過：先驗 JWT（401）→ 再驗角色（403）
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // 有 { schema } 的參數自動驗證格式，不符回 400
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
  ],
})
export class AppModule {}
