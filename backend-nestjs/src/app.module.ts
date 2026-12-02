import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { loadAppConfig } from './config/configuration';
import { DatabaseModule } from './database/database.module';
import { AiModule } from './modules/ai/ai.module';
import { AuthModule } from './modules/auth/auth.module';
import { BuildingsModule } from './modules/buildings/buildings.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { HealthModule } from './modules/health/health.module';
import { RoutesModule } from './modules/routes/routes.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [loadAppConfig] }),
    DatabaseModule,
    AuthModule,
    AiModule,
    BuildingsModule,
    RoutesModule,
    HealthModule,
  ],
  providers: [
    // Pipe·Filter·Guard 를 main.ts 가 아니라 프로바이더로 등록한다.
    // 테스트 앱은 main.ts 를 실행하지 않으므로, main.ts 에서 useGlobalPipes 로
    // 등록하면 e2e 테스트에서 검증·오류 매핑이 빠진 앱을 테스트하게 된다.
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        transform: true,
        whitelist: true,
        // 쿼리 파라미터는 문자열로 도착한다. DTO 의 @Type(() => Number) 가 변환한다.
        transformOptions: { enableImplicitConversion: false },
      }),
    },
    // 기존 Spring ApiExceptionHandler 와 동일한 {status, error, message} 본문 유지
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // 기존 SecurityConfig 는 anyRequest().authenticated() 로 기본 차단이었다.
    // 동일한 기본 차단 태세를 유지하고, 공개 엔드포인트만 @Public() 으로 허용한다.
    //
    // useExisting 을 쓰는 이유: useClass 로 등록한 전역 Guard 는 테스트에서
    // overrideProvider / overrideGuard 로 교체할 수 없다.
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
  ],
})
export class AppModule {}
