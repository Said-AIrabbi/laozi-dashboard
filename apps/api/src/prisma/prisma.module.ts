import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// @Global：其他模組不用各自 import PrismaModule 就能注入 PrismaService
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
