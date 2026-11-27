import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { appConfigFrom } from '../../config/configuration';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [
    // registerAsync + ConfigService: 모듈 옵션에서 process.env 를 직접 읽으면
    // ConfigModule 검증 전에 평가되어 undefined 가 될 수 있다.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const { secret, expirationMs } = appConfigFrom(config).jwt;
        return {
          secret,
          // 기존 gnuspace.jwt.expiration-ms 와 동일한 만료 시간 (ms → s)
          signOptions: { expiresIn: Math.floor(expirationMs / 1000) },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard],
  exports: [AuthService, JwtAuthGuard],
})
export class AuthModule {}
