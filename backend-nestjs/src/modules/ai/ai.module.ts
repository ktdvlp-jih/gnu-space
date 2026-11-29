import { Module } from '@nestjs/common';
import { AiClient } from './ai.client';
import { AiController } from './ai.controller';

@Module({
  controllers: [AiController],
  providers: [AiClient],
  exports: [AiClient],
})
export class AiModule {}
